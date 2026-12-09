<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="text-h4">People</div>
      <q-space />
      <q-btn color="primary" icon="add" label="Add Person" @click="showAddDialog = true" />
    </div>

    <q-table :rows="sortedPeople" :columns="columns" row-key="personId" :pagination="{ rowsPerPage: 20 }">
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
            <q-input
              :model-value="props.row.name"
              dense
              borderless
              style="min-width: 150px"
              @update:model-value="(v: string | number | null) => store.updatePerson(props.row.personId, { name: String(v ?? '') })"
              @blur="tidyName(props.row)"
              @keyup.enter="($event.target as HTMLInputElement).blur()"
            />
          </q-td>
          <q-td key="isJudge" :props="props">
            <q-toggle
              :model-value="props.row.isJudge"
              color="primary"
              @update:model-value="(v: boolean) => store.updatePerson(props.row.personId, { isJudge: v })"
            />
          </q-td>
          <q-td key="isBjcp" :props="props">
            <q-toggle
              :model-value="props.row.isBjcp"
              color="secondary"
              :disable="!props.row.isJudge"
              @update:model-value="(v: boolean) => store.updatePerson(props.row.personId, { isBjcp: v })"
            />
          </q-td>
          <q-td>
            <q-btn flat round dense icon="delete" color="negative" @click="deletePerson(props.row)" />
          </q-td>
        </q-tr>
      </template>
    </q-table>

    <q-dialog v-model="showAddDialog">
      <q-card style="min-width: min(350px, 90vw)">
        <q-card-section>
          <div class="text-h6">Add Person</div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-input v-model="newPerson.name" label="Name" autofocus @keyup.enter="addPerson" />
          <q-toggle v-model="newPerson.isJudge" label="Is Judge" class="q-mt-md" />
          <q-toggle v-model="newPerson.isBjcp" label="Is BJCP Certified" class="q-mt-sm" :disable="!newPerson.isJudge" />
        </q-card-section>

        <q-card-actions align="right" class="text-primary">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn flat label="Add" :disable="!newPerson.name.trim()" @click="addPerson" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useQuasar } from 'quasar';
import { useDataStore } from 'src/stores/data';
import type { Person } from 'src/model/types';

const $q = useQuasar();
const store = useDataStore();

const showAddDialog = ref(false);
const sortColumn = ref('name');
const sortAsc = ref(true);
const newPerson = ref({ name: '', isJudge: false, isBjcp: false });

const columns = [
  { name: 'name', label: 'Name', field: 'name', align: 'left' as const },
  { name: 'isJudge', label: 'Judge', field: 'isJudge', align: 'center' as const },
  { name: 'isBjcp', label: 'BJCP', field: 'isBjcp', align: 'center' as const },
];

const sortedPeople = computed(() =>
  [...store.people].sort((a, b) => {
    const aVal = a[sortColumn.value as keyof Person];
    const bVal = b[sortColumn.value as keyof Person];
    let cmp = 0;
    if (typeof aVal === 'string' && typeof bVal === 'string') cmp = aVal.localeCompare(bVal);
    else if (typeof aVal === 'boolean' && typeof bVal === 'boolean') cmp = Number(aVal) - Number(bVal);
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

function addPerson() {
  const name = newPerson.value.name.trim();
  if (!name) return;
  store.addPerson({ ...newPerson.value, name });
  showAddDialog.value = false;
  newPerson.value = { name: '', isJudge: false, isBjcp: false };
  $q.notify({ type: 'positive', message: 'Person added' });
}

function tidyName(person: Person) {
  const trimmed = person.name.trim();
  if (trimmed !== person.name || !trimmed) store.updatePerson(person.personId, { name: trimmed || 'Unnamed' });
}

function deletePerson(person: Person) {
  $q.dialog({
    title: 'Confirm',
    message: `Delete ${person.name}?`,
    cancel: true,
    ok: { label: 'Delete', color: 'negative' },
  }).onOk(() => {
    const reason = store.deletePerson(person.personId);
    if (reason) $q.notify({ type: 'warning', message: `Can't delete ${person.name}. ${reason}`, timeout: 5000 });
    else $q.notify({ type: 'positive', message: 'Person deleted' });
  });
}
</script>
