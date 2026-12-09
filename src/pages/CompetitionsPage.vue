<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="text-h4">Competitions</div>
      <q-space />
      <q-btn color="primary" icon="add" label="Add Competition" @click="openAdd" />
    </div>

    <q-card v-if="store.isEmpty" flat bordered class="q-mb-md">
      <q-card-section class="row items-center q-gutter-md">
        <q-icon name="sports_bar" size="48px" color="primary" />
        <div class="col">
          <div class="text-h6">Welcome to BrewCompSched</div>
          <div class="text-body2 text-grey-8">
            Add a competition, people and beers to get started, open a file you saved earlier, or load a demo
            competition to try the scheduler.
          </div>
        </div>
        <q-btn outline color="primary" icon="science" label="Load demo data" @click="loadDemo" />
      </q-card-section>
    </q-card>

    <q-table
      :rows="sortedCompetitions"
      :columns="columns"
      row-key="competitionId"
      :pagination="{ rowsPerPage: 10 }"
    >
      <template #header="props">
        <q-tr :props="props">
          <q-th v-for="col in props.cols" :key="col.name" :props="props">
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
          <q-td key="name" :props="props">
            <span class="text-weight-medium">{{ props.row.name }}</span>
          </q-td>
          <q-td key="competitionDate" :props="props">
            <q-badge color="primary">{{ formatDate(props.row.competitionDate) }}</q-badge>
          </q-td>
          <q-td key="location" :props="props">
            <q-icon name="location_on" size="xs" class="q-mr-xs" />
            {{ props.row.location }}
          </q-td>
          <q-td key="officials" :props="props">{{ props.row.officialIds.length }}</q-td>
          <q-td key="maxBeersPerTable" :props="props">{{ props.row.maxBeersPerTable }}</q-td>
          <q-td key="tableBeerSpread" :props="props">{{ props.row.tableBeerSpread }}</q-td>
          <q-td>
            <q-btn flat round dense icon="edit" color="primary" @click="editCompetition(props.row)" />
            <q-btn flat round dense icon="delete" color="negative" @click="deleteCompetition(props.row)" />
          </q-td>
        </q-tr>
      </template>
    </q-table>

    <q-dialog v-model="showDialog" @hide="resetForm">
      <q-card style="min-width: min(400px, 90vw)">
        <q-card-section>
          <div class="text-h6">{{ editingId ? 'Edit Competition' : 'Add Competition' }}</div>
        </q-card-section>

        <q-card-section class="q-pt-none q-gutter-md">
          <q-input v-model="form.name" label="Competition Name" autofocus />
          <q-input v-model="form.competitionDate" label="Date" type="date" stack-label />
          <q-input v-model="form.location" label="Location" />
          <q-input v-model.number="form.maxBeersPerTable" label="Max Beers Per Table" type="number" min="1" />
          <q-input v-model.number="form.tableBeerSpread" label="Table Beer Spread" type="number" min="0" />
          <q-select
            v-model="form.officialIds"
            :options="peopleOptions"
            label="Competition Officials"
            hint="People who can judge at this competition"
            multiple
            emit-value
            map-options
            use-chips
            stack-label
            outlined
          >
            <template #after-options>
              <q-item v-if="peopleOptions.length === 0">
                <q-item-section class="text-grey">Add people on the People page first</q-item-section>
              </q-item>
            </template>
          </q-select>
          <div class="row q-gutter-sm">
            <q-btn flat dense size="sm" color="primary" label="Select all judges" @click="selectAllJudges" />
            <q-btn flat dense size="sm" color="grey-7" label="Clear" @click="form.officialIds = []" />
          </div>
        </q-card-section>

        <q-card-actions align="right" class="text-primary">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn flat :label="editingId ? 'Save' : 'Add'" :disable="!formValid" @click="saveCompetition" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useQuasar } from 'quasar';
import { useDataStore, type CompetitionInput } from 'src/stores/data';
import type { Competition } from 'src/model/types';
import { DEFAULT_MAX_BEERS_PER_TABLE, DEFAULT_TABLE_BEER_SPREAD } from 'src/model/types';
import { demoData } from 'src/model/demoData';
import { formatDate, todayIso } from 'src/utils/format';

const $q = useQuasar();
const store = useDataStore();

const showDialog = ref(false);
const sortColumn = ref('competitionDate');
const sortAsc = ref(false);
const editingId = ref<string | null>(null);

const blankForm = (): CompetitionInput => ({
  name: '',
  competitionDate: todayIso(),
  location: '',
  maxBeersPerTable: DEFAULT_MAX_BEERS_PER_TABLE,
  tableBeerSpread: DEFAULT_TABLE_BEER_SPREAD,
  groupByCategory: false,
  officialIds: [],
});
const form = ref<CompetitionInput>(blankForm());

const formValid = computed(
  () =>
    !!form.value.name &&
    !!form.value.competitionDate &&
    Number.isInteger(form.value.maxBeersPerTable) &&
    form.value.maxBeersPerTable >= 1 &&
    Number.isInteger(form.value.tableBeerSpread) &&
    form.value.tableBeerSpread >= 0
);

const columns = [
  { name: 'name', label: 'Name', field: 'name', align: 'left' as const },
  { name: 'competitionDate', label: 'Date', field: 'competitionDate', align: 'left' as const },
  { name: 'location', label: 'Location', field: 'location', align: 'left' as const },
  { name: 'officials', label: 'Officials', field: (c: Competition) => c.officialIds.length, align: 'left' as const },
  { name: 'maxBeersPerTable', label: 'Max Beers/Table', field: 'maxBeersPerTable', align: 'left' as const },
  { name: 'tableBeerSpread', label: 'Beer Spread', field: 'tableBeerSpread', align: 'left' as const },
];

const peopleOptions = computed(() =>
  [...store.people]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({ label: p.isJudge ? `${p.name}${p.isBjcp ? ' (BJCP)' : ''}` : `${p.name} (not a judge)`, value: p.personId }))
);

const sortedCompetitions = computed(() =>
  [...store.competitions].sort((a, b) => {
    const key = sortColumn.value;
    const aVal = key === 'officials' ? a.officialIds.length : a[key as keyof Competition];
    const bVal = key === 'officials' ? b.officialIds.length : b[key as keyof Competition];
    let cmp = 0;
    if (typeof aVal === 'string' && typeof bVal === 'string') cmp = aVal.localeCompare(bVal);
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

function resetForm() {
  form.value = blankForm();
  editingId.value = null;
}

function openAdd() {
  resetForm();
  showDialog.value = true;
}

function selectAllJudges() {
  form.value.officialIds = store.people.filter((p) => p.isJudge).map((p) => p.personId);
}

function saveCompetition() {
  if (editingId.value) {
    store.updateCompetition(editingId.value, form.value);
    $q.notify({ type: 'positive', message: 'Competition updated' });
  } else {
    store.addCompetition(form.value);
    $q.notify({ type: 'positive', message: 'Competition added' });
  }
  showDialog.value = false;
}

function editCompetition(c: Competition) {
  editingId.value = c.competitionId;
  form.value = {
    name: c.name,
    competitionDate: c.competitionDate,
    location: c.location,
    maxBeersPerTable: c.maxBeersPerTable,
    tableBeerSpread: c.tableBeerSpread,
    groupByCategory: c.groupByCategory,
    officialIds: [...c.officialIds],
  };
  showDialog.value = true;
}

function deleteCompetition(c: Competition) {
  const beerCount = store.beersFor(c.competitionId).length;
  $q.dialog({
    title: 'Confirm',
    message: `Delete "${c.name}"${beerCount ? ` and its ${beerCount} beer(s) and schedule` : ''}?`,
    cancel: true,
    ok: { label: 'Delete', color: 'negative' },
  }).onOk(() => {
    store.deleteCompetition(c.competitionId);
    $q.notify({ type: 'positive', message: 'Competition deleted' });
  });
}

function loadDemo() {
  store.replaceAll(demoData());
  $q.notify({ type: 'positive', message: 'Demo competition loaded. Open the Beers page and press Reschedule.' });
}
</script>
