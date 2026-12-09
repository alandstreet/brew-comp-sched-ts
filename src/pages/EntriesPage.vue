<template>
  <main>
    <div v-if="!comp" class="empty-state">
      <p>There is no competition to add entries to yet.</p>
      <p><router-link to="/competitions">Create a competition</router-link> first.</p>
    </div>

    <template v-else>
      <div class="pagehead">
        <h1>Entries</h1>
        <span class="summary">
          <b>{{ beers.length }}</b> {{ plural(beers.length, 'entry', 'entries') }}
          <template v-if="beers.length">
            in <b>{{ categoryCount }}</b> AABC {{ plural(categoryCount, 'category', 'categories') }} ·
            <b>{{ receivedCount === beers.length ? 'all' : receivedCount }}</b> received ·
            <b>{{ scoredCount }}</b> scored ·
            <template v-if="tables.length"><b>{{ tables.length }}</b> tables</template>
            <template v-else>not scheduled</template>
            <span v-if="tables.length && unplaced.length" class="warn"> · {{ unplaced.length }} not on a table</span>
          </template>
        </span>
        <div class="actions">
          <span class="faint">View</span>
          <span class="seg" role="group" aria-label="View">
            <button :aria-pressed="effectiveView === 'table'" :disabled="!tables.length" @click="view = 'table'">By table</button>
            <button :aria-pressed="effectiveView === 'number'" @click="view = 'number'">By number</button>
          </span>
          <button class="btn" @click="focusAdd">Add entry</button>
        </div>
      </div>

      <ProblemPanel v-if="moveProblem" :problem="moveProblem" @dismiss="moveProblems.delete(cid)" />

      <table class="data">
        <colgroup>
          <col style="width: 46px" />
          <col style="width: 40px" />
          <col style="width: 24%" />
          <col />
          <col style="width: 17%" />
          <col style="width: 14%" />
          <col style="width: 64px" />
          <col style="width: 96px" />
          <col style="width: 24px" />
        </colgroup>
        <thead>
          <tr>
            <th v-for="c in columns" :key="c.key" :class="[c.cls, { sortable: sortableView, sorted: sortableView && sortKey === c.key }]" @click="sortableView && sortBy(c.key)">
              {{ c.key === 'table' && effectiveView === 'table' ? '' : c.label }}<span v-if="sortableView && sortKey === c.key" class="faint">{{ sortAsc ? ' ↑' : ' ↓' }}</span>
            </th>
            <th><span class="sr-only">Delete</span></th>
          </tr>
        </thead>

        <tbody v-for="g in groups" :key="g.key">
          <tr v-if="g.title" class="group">
            <td colspan="9">
              <span class="gname" :class="{ warn: g.key === 'unplaced' }">{{ g.title }}</span>
              <span class="gmeta">
                <template v-for="(j, i) in g.judges" :key="j.personId">{{ i ? ', ' : '' }}{{ j.name }}<span v-if="j.isBjcp" class="bjcp">BJCP</span></template>
                <template v-if="g.judges.length"> · </template>{{ g.rows.length }} {{ plural(g.rows.length, 'entry', 'entries') }}<template v-if="g.cats"> · AABC {{ g.cats }}</template>
              </span>
            </td>
          </tr>
          <tr v-for="b in g.rows" :key="b.beerId">
            <td class="num">
              <input v-model.number="b.number" class="inline n" type="number" :aria-label="`Entry number for ${b.name}`" @blur="tidyNumber(b)" @keyup.enter="blur" />
            </td>
            <td>
              <button class="tick" :class="{ off: !b.received }" :aria-pressed="b.received" :aria-label="`Received: ${b.name}`" @click="b.received = !b.received">✓</button>
            </td>
            <td><input v-model="b.name" class="inline" :aria-label="`Name of entry ${b.number}`" @keyup.enter="blur" /></td>
            <td><StylePicker v-model="b.bjcpClass" /></td>
            <td class="muted">{{ categoryLabel(b.bjcpClass) }}</td>
            <td>
              <select v-model="b.brewerId" class="bare" :aria-label="`Brewer of ${b.name}`">
                <option v-for="p in brewers" :key="p.personId" :value="p.personId">{{ p.name }}</option>
              </select>
            </td>
            <td class="num">
              <input :value="b.score ?? ''" class="inline n" type="number" step="0.5" :aria-label="`Score for ${b.name}`" @change="setScore(b, ($event.target as HTMLInputElement).value)" @keyup.enter="blur" />
            </td>
            <td>
              <select
                v-if="tables.length"
                :value="b.tableId ?? ''"
                class="bare"
                :class="{ 'hover-only': effectiveView === 'table' && b.tableId }"
                :aria-label="`Table for ${b.name}`"
                @change="move(b, ($event.target as HTMLSelectElement))"
              >
                <option v-if="!b.tableId" value="" disabled>Place…</option>
                <option v-for="t in tables" :key="t.tableId" :value="t.tableId">{{ effectiveView === 'table' ? 'Move to ' : '' }}{{ t.name }}</option>
              </select>
            </td>
            <td><button class="x hover-only" :aria-label="`Delete ${b.name}`" title="Delete entry" @click="remove(b)">×</button></td>
          </tr>
        </tbody>

        <tbody>
          <tr class="addrow">
            <td class="num"><input v-model.number="draft.number" class="inline n" type="number" aria-label="New entry number" /></td>
            <td></td>
            <td>
              <input ref="addName" v-model="draft.name" class="inline" placeholder="New entry name" aria-label="New entry name" @keyup.enter="add" />
            </td>
            <td><StylePicker v-model="draft.bjcpClass" placeholder="Style…" /></td>
            <td class="muted">{{ categoryLabel(draft.bjcpClass) }}</td>
            <td>
              <select v-if="brewers.length" v-model="draft.brewerId" class="bare" aria-label="Brewer of new entry">
                <option value="" disabled>Brewer…</option>
                <option v-for="p in brewers" :key="p.personId" :value="p.personId">{{ p.name }}</option>
              </select>
              <router-link v-else to="/people">Add people first</router-link>
            </td>
            <td colspan="3">
              <button class="btn" :disabled="!draftValid" :title="draftValid ? '' : 'Needs a name, style and brewer'" @click="add">Add</button>
            </td>
          </tr>
        </tbody>
      </table>
    </template>
  </main>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useDataStore } from 'src/stores/data';
import { useScheduling, moveProblems } from 'src/composables/useScheduling';
import { confirm } from 'src/composables/confirm';
import { say } from 'src/composables/status';
import type { Beer, JudgingTable } from 'src/model/types';
import { aabcCategoryFor } from 'src/data/aabc';
import { bjcpStyles } from 'src/data/bjcp';
import StylePicker from 'src/components/StylePicker.vue';
import ProblemPanel from 'src/components/ProblemPanel.vue';

const store = useDataStore();
const { moveBeer } = useScheduling();

const comp = computed(() => store.selectedCompetition);
const cid = computed(() => store.selectedCompetitionId);
const beers = computed(() => (cid.value ? store.beersFor(cid.value) : []));
const tables = computed(() => (cid.value ? store.tablesFor(cid.value) : []));
const brewers = computed(() => [...store.people].sort((a, b) => a.name.localeCompare(b.name)));
const moveProblem = computed(() => moveProblems.get(cid.value));

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const categoryLabel = (code: string) => {
  const c = code ? aabcCategoryFor(code) : undefined;
  return c ? `${c.no} ${c.name}` : '';
};
const categoryCount = computed(() => new Set(beers.value.map((b) => aabcCategoryFor(b.bjcpClass)?.no ?? b.bjcpClass)).size);
const receivedCount = computed(() => beers.value.filter((b) => b.received).length);
const scoredCount = computed(() => beers.value.filter((b) => b.score !== null).length);
const unplaced = computed(() => beers.value.filter((b) => !b.tableId));

// ----- view & sorting -----
const view = ref<'table' | 'number'>('table');
const effectiveView = computed(() => (tables.value.length ? view.value : 'number'));
const sortableView = computed(() => effectiveView.value === 'number');
const sortKey = ref('number');
const sortAsc = ref(true);
const columns = [
  { key: 'number', label: '#', cls: 'num' },
  { key: 'received', label: 'Rcvd', cls: '' },
  { key: 'name', label: 'Entry', cls: '' },
  { key: 'style', label: 'Style', cls: '' },
  { key: 'category', label: 'AABC category', cls: '' },
  { key: 'brewer', label: 'Brewer', cls: '' },
  { key: 'score', label: 'Score', cls: 'num' },
  { key: 'table', label: 'Table', cls: '' },
];
function sortBy(key: string) {
  if (sortKey.value === key) sortAsc.value = !sortAsc.value;
  else {
    sortKey.value = key;
    sortAsc.value = key !== 'score' && key !== 'received';
  }
}
const sortValue = (b: Beer): string | number => {
  switch (sortKey.value) {
    case 'received': return Number(b.received);
    case 'name': return b.name.toLowerCase();
    case 'style': return b.bjcpClass;
    case 'category': return aabcCategoryFor(b.bjcpClass)?.no ?? 99;
    case 'brewer': return store.personName(b.brewerId).toLowerCase();
    case 'score': return b.score ?? -1;
    case 'table': return (b.tableId && store.tableById.get(b.tableId)?.name) || '~';
    default: return b.number;
  }
};
const compare = (a: Beer, b: Beer) => {
  const x = sortValue(a);
  const y = sortValue(b);
  const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
  return (sortAsc.value ? c : -c) || a.number - b.number;
};

interface Group {
  key: string;
  title: string;
  judges: { personId: string; name: string; isBjcp: boolean }[];
  cats: string;
  rows: Beer[];
}
const catList = (rows: Beer[]) =>
  [...new Set(rows.map((b) => aabcCategoryFor(b.bjcpClass)?.no).filter((n): n is number => n !== undefined))]
    .sort((a, b) => a - b)
    .join(', ');
const judgesOf = (t: JudgingTable) =>
  t.judgeIds.map((id) => {
    const p = store.personById.get(id);
    return { personId: id, name: p?.name ?? 'Unknown', isBjcp: p?.isBjcp ?? false };
  });
const groups = computed<Group[]>(() => {
  if (effectiveView.value === 'number') {
    return [{ key: 'all', title: '', judges: [], cats: '', rows: [...beers.value].sort(compare) }];
  }
  const byNumber = (a: Beer, b: Beer) => a.number - b.number;
  const out: Group[] = tables.value.map((t) => {
    const rows = beers.value.filter((b) => b.tableId === t.tableId).sort(byNumber);
    return { key: t.tableId, title: t.name, judges: judgesOf(t), cats: catList(rows), rows };
  });
  if (unplaced.value.length) {
    out.push({ key: 'unplaced', title: 'Not on a table', judges: [], cats: catList(unplaced.value), rows: [...unplaced.value].sort(byNumber) });
  }
  return out;
});

// ----- editing -----
const blur = (e: Event) => (e.target as HTMLElement).blur();
function tidyNumber(b: Beer) {
  if (!Number.isFinite(b.number)) b.number = 0;
}
function setScore(b: Beer, v: string) {
  const n = v.trim() === '' ? NaN : Number(v);
  b.score = Number.isFinite(n) ? n : null;
}
function move(b: Beer, select: HTMLSelectElement) {
  const target = select.value;
  // Keep showing the current table unless the move is accepted.
  select.value = b.tableId ?? '';
  if (target) moveBeer(cid.value, b.beerId, target);
}
async function remove(b: Beer) {
  const ok = await confirm({ title: 'Delete entry', message: `Delete #${b.number} ${b.name}?`, okLabel: 'Delete', danger: true });
  if (ok) {
    store.deleteBeer(b.beerId);
    say(`Deleted #${b.number} ${b.name}`);
  }
}

// ----- adding -----
const addName = ref<HTMLInputElement | null>(null);
const draft = ref({ number: 1, name: '', bjcpClass: '', brewerId: '' });
const draftValid = computed(() => !!draft.value.name.trim() && !!draft.value.bjcpClass && !!draft.value.brewerId);
watch(
  () => [cid.value, beers.value.length],
  () => {
    if (cid.value) draft.value.number = store.nextBeerNumber(cid.value);
  },
  { immediate: true }
);
async function focusAdd() {
  await nextTick();
  addName.value?.scrollIntoView({ block: 'center' });
  addName.value?.focus();
}
function add() {
  if (!draftValid.value || !cid.value) return;
  const style = bjcpStyles.find((s) => s.code === draft.value.bjcpClass);
  const b = store.addBeer(cid.value, { ...draft.value, name: draft.value.name.trim() || style?.name || '' });
  say(`Added #${b.number} ${b.name}`, 'good');
  // Entries usually arrive in batches per brewer, so the brewer stays selected.
  draft.value = { number: store.nextBeerNumber(cid.value), name: '', bjcpClass: '', brewerId: draft.value.brewerId };
  focusAdd();
}
</script>
