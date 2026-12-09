<template>
  <main>
    <div class="pagehead">
      <h1>People</h1>
      <span class="summary">
        <b>{{ people.length }}</b> {{ people.length === 1 ? 'person' : 'people' }} ·
        <b>{{ judgeCount }}</b> judges, <b>{{ bjcpCount }}</b> BJCP · shared by all competitions
      </span>
      <div class="actions"><button class="btn" @click="focusAdd">Add person</button></div>
    </div>

    <table class="data" style="max-width: 960px">
      <colgroup>
        <col style="width: 30%" />
        <col style="width: 64px" />
        <col style="width: 64px" />
        <col style="width: 26%" />
        <col />
        <col style="width: 24px" />
      </colgroup>
      <thead>
        <tr>
          <th v-for="c in columns" :key="c.key" class="sortable" :class="{ sorted: sortKey === c.key }" @click="sortBy(c.key)">
            {{ c.label }}<span v-if="sortKey === c.key" class="faint">{{ sortAsc ? ' ↑' : ' ↓' }}</span>
          </th>
          <th><span class="sr-only">Delete</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="p in sorted" :key="p.personId">
          <td>
            <input :value="p.name" class="inline" :aria-label="`Name of ${p.name}`" @change="rename(p, ($event.target as HTMLInputElement).value)" @keyup.enter="blur" />
          </td>
          <td>
            <button class="tick" :class="{ off: !p.isJudge }" :aria-pressed="p.isJudge" :aria-label="`${p.name} is a judge`" @click="store.updatePerson(p.personId, { isJudge: !p.isJudge })">✓</button>
          </td>
          <td>
            <button v-if="p.isJudge" class="tick" :class="{ off: !p.isBjcp }" :aria-pressed="p.isBjcp" :aria-label="`${p.name} is BJCP certified`" @click="store.updatePerson(p.personId, { isBjcp: !p.isBjcp })">✓</button>
          </td>
          <td>
            <template v-if="entries(p.personId)">
              <span class="bar" :style="{ width: `${(entries(p.personId) / maxEntries) * 90}px` }"></span>{{ entries(p.personId) }}
            </template>
            <span v-else class="faint">–</span>
          </td>
          <td class="muted">{{ officialIn(p.personId) || '–' }}</td>
          <td><button class="x hover-only" :aria-label="`Delete ${p.name}`" title="Delete person" @click="remove(p)">×</button></td>
        </tr>
      </tbody>
      <tbody>
        <tr class="addrow">
          <td><input ref="addName" v-model="draft.name" class="inline" placeholder="New person's name" aria-label="New person's name" @keyup.enter="add" /></td>
          <td><button class="tick" :class="{ off: !draft.isJudge }" :aria-pressed="draft.isJudge" aria-label="New person is a judge" @click="draft.isJudge = !draft.isJudge">✓</button></td>
          <td><button v-if="draft.isJudge" class="tick" :class="{ off: !draft.isBjcp }" :aria-pressed="draft.isBjcp" aria-label="New person is BJCP certified" @click="draft.isBjcp = !draft.isBjcp">✓</button></td>
          <td colspan="3"><button class="btn" :disabled="!draft.name.trim()" @click="add">Add</button></td>
        </tr>
      </tbody>
    </table>
    <p class="faint" style="margin-top: 14px">Click ✓ cells to change judge and BJCP status. Entries counts are for {{ comp ? comp.name : 'the open competition' }}.</p>
  </main>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useDataStore } from 'src/stores/data';
import { confirm } from 'src/composables/confirm';
import { say } from 'src/composables/status';
import type { Person } from 'src/model/types';

const store = useDataStore();
const comp = computed(() => store.selectedCompetition);
const people = computed(() => store.people);
const judgeCount = computed(() => people.value.filter((p) => p.isJudge).length);
const bjcpCount = computed(() => people.value.filter((p) => p.isJudge && p.isBjcp).length);

const entryCounts = computed(() => {
  const m = new Map<string, number>();
  if (comp.value) for (const b of store.beersFor(comp.value.competitionId)) m.set(b.brewerId, (m.get(b.brewerId) ?? 0) + 1);
  return m;
});
const entries = (id: string) => entryCounts.value.get(id) ?? 0;
const maxEntries = computed(() => Math.max(1, ...entryCounts.value.values()));
const officialIn = (id: string) =>
  [...store.competitions]
    .filter((c) => c.officialIds.includes(id))
    .sort((a, b) => b.competitionDate.localeCompare(a.competitionDate))
    .map((c) => c.name)
    .join(', ');

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'judge', label: 'Judge' },
  { key: 'bjcp', label: 'BJCP' },
  { key: 'entries', label: 'Entries in this competition' },
  { key: 'official', label: 'Official in' },
];
const sortKey = ref('name');
const sortAsc = ref(true);
function sortBy(key: string) {
  if (sortKey.value === key) sortAsc.value = !sortAsc.value;
  else {
    sortKey.value = key;
    sortAsc.value = key === 'name' || key === 'official';
  }
}
const value = (p: Person): string | number => {
  switch (sortKey.value) {
    case 'judge': return Number(p.isJudge);
    case 'bjcp': return Number(p.isBjcp);
    case 'entries': return entries(p.personId);
    case 'official': return officialIn(p.personId);
    default: return p.name.toLowerCase();
  }
};
const sorted = computed(() =>
  [...people.value].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return (sortAsc.value ? c : -c) || a.name.localeCompare(b.name);
  })
);

const blur = (e: Event) => (e.target as HTMLElement).blur();
function rename(p: Person, name: string) {
  const trimmed = name.trim();
  if (trimmed && trimmed !== p.name) store.updatePerson(p.personId, { name: trimmed });
}
async function remove(p: Person) {
  const ok = await confirm({ title: 'Delete person', message: `Delete ${p.name}?`, okLabel: 'Delete', danger: true });
  if (!ok) return;
  const reason = store.deletePerson(p.personId);
  say(reason ? `Can't delete ${p.name}. ${reason}` : `Deleted ${p.name}`, reason ? 'bad' : 'info', reason ? 8000 : 5000);
}

const addName = ref<HTMLInputElement | null>(null);
const draft = ref({ name: '', isJudge: false, isBjcp: false });
async function focusAdd() {
  await nextTick();
  addName.value?.scrollIntoView({ block: 'center' });
  addName.value?.focus();
}
function add() {
  const name = draft.value.name.trim();
  if (!name) return;
  store.addPerson({ ...draft.value, name });
  say(`Added ${name}`, 'good');
  draft.value = { name: '', isJudge: draft.value.isJudge, isBjcp: false };
  focusAdd();
}
</script>
