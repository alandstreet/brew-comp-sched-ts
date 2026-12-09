<template>
  <q-page padding>
    <div class="row items-center q-mb-md q-gutter-md">
      <div class="text-h4">Beers</div>
      <CompetitionSelect />
      <q-space />
      <q-checkbox
        :model-value="store.selectedCompetition?.groupByCategory ?? false"
        :disable="!competitionId"
        label="AABC Categories"
        @update:model-value="(v: boolean) => store.setGroupByCategory(competitionId, v)"
      >
        <q-tooltip max-width="320px">
          Ticked: keep each AABC category on one table where possible, and mix only categories of
          similar colour and strength. Unticked: give each table a range of styles. Either way this
          is a preference; it never stops a schedule being made.
        </q-tooltip>
      </q-checkbox>
      <q-btn
        color="secondary"
        icon="refresh"
        label="Reschedule"
        :disable="!competitionId"
        :loading="rescheduling"
        @click="reschedule(competitionId)"
      />
      <q-btn color="primary" icon="add" label="Add Beer" :disable="!competitionId" @click="openAddDialog" />
    </div>

    <q-banner v-if="!competitionId" class="bg-grey-2 q-mb-md" rounded>
      Create a competition on the Competitions page first.
    </q-banner>
    <q-banner v-else-if="unplacedCount > 0 && tableOptions.length > 0" class="bg-orange-1 q-mb-md" rounded>
      <template #avatar><q-icon name="warning" color="orange" /></template>
      {{ unplacedCount }} beer(s) are not on a table. Pick a table for them below, or reschedule.
    </q-banner>

    <q-table :rows="sortedBeers" :columns="columns" row-key="beerId" :pagination="{ rowsPerPage: 100 }" dense>
      <template #header="props">
        <q-tr :props="props">
          <q-th v-for="col in props.cols" :key="col.name">
            <span class="cursor-pointer" @click="sortBy(col.name)">
              {{ col.label }}
              <q-icon v-if="sortColumn === col.name" :name="sortAsc ? 'arrow_upward' : 'arrow_downward'" size="xs" />
            </span>
          </q-th>
          <q-th>Actions</q-th>
        </q-tr>
      </template>

      <template #body="props">
        <q-tr :props="props">
          <q-td key="number" :props="props">
            <q-input
              v-model.number="props.row.number"
              type="number"
              dense
              borderless
              input-class="text-center"
              style="max-width: 60px"
              :disable="props.row.received"
              @blur="tidyNumber(props.row)"
              @keyup.enter="($event.target as HTMLInputElement).blur()"
            />
          </q-td>
          <q-td key="received" :props="props">
            <q-checkbox v-model="props.row.received" dense />
          </q-td>
          <q-td key="name" :props="props">
            <q-input
              v-model="props.row.name"
              dense
              borderless
              style="min-width: 150px"
              @keyup.enter="($event.target as HTMLInputElement).blur()"
            />
          </q-td>
          <q-td key="bjcpClass" :props="props">
            <q-select
              v-model="props.row.bjcpClass"
              :options="styleOptions"
              emit-value
              map-options
              dense
              borderless
              style="min-width: 120px"
              use-input
              input-debounce="0"
              @filter="filterStyles"
            >
              <template #selected>
                <q-badge
                  :style="{ backgroundColor: getBeerColor(props.row.bjcpClass), color: getTextColor(props.row.bjcpClass) }"
                >
                  {{ props.row.bjcpClass }}
                  <q-tooltip v-if="aabcCategoryFor(props.row.bjcpClass)">
                    AABC {{ aabcCategoryFor(props.row.bjcpClass)!.no }} {{ aabcCategoryFor(props.row.bjcpClass)!.name }}
                  </q-tooltip>
                </q-badge>
              </template>
            </q-select>
          </q-td>
          <q-td key="brewer" :props="props">
            <q-select
              v-model="props.row.brewerId"
              :options="brewerOptions"
              emit-value
              map-options
              dense
              borderless
              style="min-width: 120px"
            >
              <template #selected>
                <q-chip dense :style="{ backgroundColor: getPersonColor(props.row.brewerId), color: '#000000' }">
                  {{ store.personName(props.row.brewerId) }}
                </q-chip>
              </template>
            </q-select>
          </q-td>
          <q-td key="table" :props="props">
            <q-select
              v-if="tableOptions.length > 0"
              :model-value="props.row.tableId"
              :options="tableOptions"
              emit-value
              map-options
              dense
              borderless
              style="min-width: 90px"
              :display-value="tableName(props.row) || '—'"
              @update:model-value="(id: string) => moveBeer(competitionId, props.row.beerId, id)"
            />
            <span v-else>-</span>
          </q-td>
          <q-td key="judges" :props="props">
            <template v-if="judgesFor(props.row).length">
              <q-chip
                v-for="judge in judgesFor(props.row)"
                :key="judge.personId"
                dense
                size="sm"
                :style="{ backgroundColor: getPersonColor(judge.personId), color: '#000000' }"
              >
                {{ judge.name }}
              </q-chip>
            </template>
            <span v-else>-</span>
          </q-td>
          <q-td key="score" :props="props">
            <q-input
              :model-value="props.row.score ?? ''"
              type="number"
              dense
              borderless
              input-class="text-center"
              style="max-width: 80px"
              placeholder="–"
              @update:model-value="(v: string | number | null) => setScore(props.row, v)"
              @keyup.enter="($event.target as HTMLInputElement).blur()"
            />
          </q-td>
          <q-td>
            <q-btn flat round dense icon="delete" color="negative" @click="deleteBeer(props.row)" />
          </q-td>
        </q-tr>
      </template>
    </q-table>

    <q-dialog v-model="showAddDialog">
      <q-card style="min-width: min(400px, 90vw)">
        <q-card-section>
          <div class="text-h6">Add Beer</div>
        </q-card-section>

        <q-card-section class="q-pt-none q-gutter-md">
          <q-input v-model.number="newBeer.number" label="Entry Number" type="number" />
          <q-input v-model="newBeer.name" label="Beer Name" autofocus />
          <q-select
            v-model="newBeer.bjcpClass"
            :options="styleOptions"
            label="BJCP Style"
            emit-value
            map-options
            use-input
            input-debounce="0"
            @filter="filterStyles"
          >
            <template #no-option>
              <q-item><q-item-section class="text-grey">No results</q-item-section></q-item>
            </template>
          </q-select>
          <q-select v-model="newBeer.brewerId" :options="brewerOptions" label="Brewer" emit-value map-options>
            <template #no-option>
              <q-item><q-item-section class="text-grey">Add people on the People page first</q-item-section></q-item>
            </template>
          </q-select>
        </q-card-section>

        <q-card-actions align="right" class="text-primary">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn
            flat
            label="Add"
            :disable="!newBeer.name || !newBeer.brewerId || !newBeer.bjcpClass"
            @click="addBeer"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <ScheduleErrorDialog
      v-model="showError"
      :title="errorTitle"
      :message="errorMessage"
      :diagnostics="errorDiagnostics"
    />
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useQuasar } from 'quasar';
import { useDataStore } from 'src/stores/data';
import { useScheduling } from 'src/composables/useScheduling';
import type { Beer } from 'src/model/types';
import { allStyleOptions, filterStyleOptions } from 'src/data/bjcp';
import { aabcCategoryFor } from 'src/data/aabc';
import { getBeerColor, getTextColor, getPersonColor } from 'src/utils/colors';
import CompetitionSelect from 'src/components/CompetitionSelect.vue';
import ScheduleErrorDialog from 'src/components/ScheduleErrorDialog.vue';

const $q = useQuasar();
const store = useDataStore();
const { rescheduling, reschedule, moveBeer, showError, errorTitle, errorMessage, errorDiagnostics } = useScheduling();

const competitionId = computed(() => store.selectedCompetitionId);
const showAddDialog = ref(false);
const sortColumn = ref('number');
const sortAsc = ref(true);
const styleOptions = ref(allStyleOptions());
const newBeer = ref({ number: 1, name: '', bjcpClass: '', brewerId: '' });

const columns = [
  { name: 'number', label: '#', field: 'number', align: 'left' as const },
  { name: 'received', label: 'Rcvd', field: 'received', align: 'left' as const },
  { name: 'name', label: 'Name', field: 'name', align: 'left' as const },
  { name: 'bjcpClass', label: 'BJCP Class', field: 'bjcpClass', align: 'left' as const },
  { name: 'brewer', label: 'Brewer', field: 'brewerId', align: 'left' as const },
  { name: 'table', label: 'Table', field: 'tableId', align: 'left' as const },
  { name: 'judges', label: 'Judges', field: 'tableId', align: 'left' as const },
  { name: 'score', label: 'Score', field: 'score', align: 'left' as const },
];

const beers = computed(() => (competitionId.value ? store.beersFor(competitionId.value) : []));
const tables = computed(() => (competitionId.value ? store.tablesFor(competitionId.value) : []));
const tableOptions = computed(() => tables.value.map((t) => ({ label: t.name, value: t.tableId })));
const unplacedCount = computed(() => beers.value.filter((b) => !b.tableId).length);

const brewerOptions = computed(() =>
  [...store.people].sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ label: p.name, value: p.personId }))
);

function tableName(beer: Beer): string {
  return (beer.tableId && store.tableById.get(beer.tableId)?.name) || '';
}

function judgesFor(beer: Beer) {
  const table = beer.tableId ? store.tableById.get(beer.tableId) : undefined;
  return (table?.judgeIds ?? []).map((id) => ({ personId: id, name: store.personName(id) }));
}

const sortedBeers = computed(() =>
  [...beers.value].sort((a, b) => {
    let aVal: string | number;
    let bVal: string | number;
    switch (sortColumn.value) {
      case 'brewer':
        aVal = store.personName(a.brewerId);
        bVal = store.personName(b.brewerId);
        break;
      case 'table':
        aVal = tableName(a);
        bVal = tableName(b);
        break;
      case 'judges':
        aVal = judgesFor(a).map((j) => j.name).join(', ');
        bVal = judgesFor(b).map((j) => j.name).join(', ');
        break;
      case 'score':
        aVal = a.score ?? -1;
        bVal = b.score ?? -1;
        break;
      case 'received':
        aVal = Number(a.received);
        bVal = Number(b.received);
        break;
      default:
        aVal = a[sortColumn.value as keyof Beer] as string | number;
        bVal = b[sortColumn.value as keyof Beer] as string | number;
    }
    let cmp = 0;
    if (typeof aVal === 'string' && typeof bVal === 'string') cmp = aVal.localeCompare(bVal, undefined, { numeric: true });
    else if (typeof aVal === 'number' && typeof bVal === 'number') cmp = aVal - bVal;
    return sortAsc.value ? cmp : -cmp;
  })
);

function sortBy(column: string) {
  if (sortColumn.value === column) sortAsc.value = !sortAsc.value;
  else {
    sortColumn.value = column;
    sortAsc.value = true;
  }
}

function filterStyles(val: string, update: (fn: () => void) => void) {
  update(() => {
    styleOptions.value = filterStyleOptions(val);
  });
}

function tidyNumber(beer: Beer) {
  if (!Number.isFinite(beer.number)) beer.number = 0;
}

function setScore(beer: Beer, v: string | number | null) {
  const n = v === '' || v === null ? NaN : Number(v);
  beer.score = Number.isFinite(n) ? n : null;
}

function openAddDialog() {
  newBeer.value.number = store.nextBeerNumber(competitionId.value);
  showAddDialog.value = true;
}

function addBeer() {
  store.addBeer(competitionId.value, { ...newBeer.value, name: newBeer.value.name.trim() });
  showAddDialog.value = false;
  // Keep the brewer selected: entries usually arrive in batches per brewer.
  newBeer.value = { number: store.nextBeerNumber(competitionId.value), name: '', bjcpClass: '', brewerId: newBeer.value.brewerId };
  $q.notify({ type: 'positive', message: 'Beer added' });
}

function deleteBeer(beer: Beer) {
  $q.dialog({
    title: 'Confirm',
    message: `Delete ${beer.name}?`,
    cancel: true,
    ok: { label: 'Delete', color: 'negative' },
  }).onOk(() => {
    store.deleteBeer(beer.beerId);
    $q.notify({ type: 'positive', message: 'Beer deleted' });
  });
}
</script>
