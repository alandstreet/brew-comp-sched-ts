<template>
  <main>
    <div v-if="!comp" class="empty-state">
      <p>There is no competition to schedule yet.</p>
      <p><router-link to="/competitions">Create a competition</router-link> first.</p>
    </div>

    <template v-else>
      <div class="pagehead">
        <h1>Schedule</h1>
        <span class="summary">
          <template v-if="schedule.length">
            <b>{{ schedule.length }}</b> tables · <b>{{ placedCount }}</b> entries
            <span v-if="unplacedCount" class="warn"> · {{ unplacedCount }} not on a table</span>
            <template v-if="comp.groupByCategory"> · {{ splitText }}</template>
          </template>
          <template v-else>
            Not scheduled · <b>{{ entryCount }}</b> entries · <b>{{ judgeCount }}</b> judges among the officials
          </template>
        </span>
        <div class="actions">
          <label class="check" title="Ticked: keep each AABC category on one table where possible, mixing only similar colour/strength. Unticked: give each table a range of styles. Never stops a schedule being made.">
            <input type="checkbox" :checked="comp.groupByCategory" @change="store.setGroupByCategory(cid, ($event.target as HTMLInputElement).checked)" />
            Group by AABC category
          </label>
          <button class="btn primary" :disabled="rescheduling || !entryCount" @click="reschedule(cid)">
            {{ rescheduling ? 'Scheduling…' : schedule.length ? 'Reschedule' : 'Schedule' }}
          </button>
          <button class="link" :disabled="!schedule.length" @click="print">Print</button>
        </div>
      </div>

      <ProblemPanel v-if="problem" :problem="problem" @dismiss="scheduleProblems.delete(cid)">
        <button class="link" @click="editCompetition(cid, 'officials')">Choose officials…</button>
        <button v-if="suggestedMax" class="link" @click="raiseMax">Raise max entries per table to {{ suggestedMax }} and schedule</button>
        <span v-if="schedule.length" class="faint">The schedule below is the previous one, unchanged.</span>
      </ProblemPanel>

      <div v-if="!schedule.length && !problem" class="empty-state">
        <p v-if="!entryCount">Add entries on the <router-link to="/entries">Entries</router-link> page, then schedule.</p>
        <p v-else>
          {{ entryCount }} entries need at least {{ minTables }} {{ minTables === 1 ? 'table' : 'tables' }} at {{ comp.maxBeersPerTable }} per table, so
          {{ minTables * 2 }} judges. The officials include {{ judgeCount }}.
        </p>
      </div>

      <div v-if="schedule.length" class="multiples">
        <section v-for="(t, ti) in schedule" :key="t.tableId" class="tbl">
          <h2>{{ t.tableName }}<span class="count">{{ t.beers.length }} entries</span></h2>
          <div class="judges">
            <template v-for="(j, i) in t.judges" :key="j.personId">
              <span v-if="i" class="sep">·</span>{{ j.name }}<span v-if="j.isBjcp" class="bjcp">BJCP</span>
            </template>
          </div>
          <div class="strip" :title="`Colour/strength of this table's AABC categories: ${stripText(t.beers)}`">
            <div class="axis"></div>
            <div class="range" :style="rangeStyle(t.beers)"></div>
            <div v-for="v in levels(t.beers)" :key="v" class="mark" :style="{ left: `calc(${pos(v)}% - 1px)` }"></div>
            <template v-if="ti === 0">
              <span class="lab" style="left: 0">light</span><span class="lab" style="right: 0">dark / strong</span>
            </template>
          </div>
          <template v-for="g in byCategory(t.beers)" :key="g.label">
            <div class="catline">{{ g.label }}</div>
            <div v-for="b in g.beers" :key="b.beerId" class="entry">
              <span class="n">{{ b.number }}</span>
              <span>
                <span class="swatch" :class="{ none: !styleColour(b.bjcpClass) }" :style="swatch(b.bjcpClass)"></span>{{ b.name }}
                <div class="meta">{{ b.bjcpClass }} · {{ b.brewerName }}</div>
              </span>
            </div>
          </template>
        </section>
      </div>

      <div v-if="schedule.length" class="footnote">
        <p>
          <template v-if="comp.scheduledAt">Scheduled {{ when(comp.scheduledAt) }} from </template><template v-else>Officials: </template>
          {{ officials.length }} officials ({{ judgeCount }} judges, {{ bjcpCount }} BJCP). Current rules: 2 judges per table, at most
          {{ comp.maxBeersPerTable }} entries, table sizes within {{ comp.tableBeerSpread }} of each other, no judge at a table with their own entry.
        </p>
        <p>
          BJCP judges: {{ bjcpTables }} of {{ schedule.length }} tables have one<template v-if="bjcpCount < schedule.length">; there {{ bjcpCount === 1 ? 'is' : 'are' }} only {{ bjcpCount }} among the officials</template>.
        </p>
        <p>Bars show each table's spread of colour/strength by AABC category (1 light … 10 dark/strong).</p>
      </div>
    </template>
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useDataStore } from 'src/stores/data';
import { useScheduling, scheduleProblems } from 'src/composables/useScheduling';
import { editCompetition } from 'src/composables/competitionEditor';
import { aabcCategoryFor, MAX_INTENSITY } from 'src/data/aabc';
import { styleColour } from 'src/data/srm';
import { styleStats } from 'src/scheduling/model';
import type { BeerAssignment } from 'src/scheduling/types';
import ProblemPanel from 'src/components/ProblemPanel.vue';

const store = useDataStore();
const { rescheduling, reschedule } = useScheduling();

const comp = computed(() => store.selectedCompetition);
const cid = computed(() => store.selectedCompetitionId);
const schedule = computed(() => (cid.value ? store.scheduleFor(cid.value) : []));
const problem = computed(() => scheduleProblems.get(cid.value));
const entryCount = computed(() => (cid.value ? store.beersFor(cid.value).length : 0));
const placedCount = computed(() => schedule.value.reduce((n, t) => n + t.beers.length, 0));
const unplacedCount = computed(() => entryCount.value - placedCount.value);
const officials = computed(() =>
  (comp.value?.officialIds ?? []).map((id) => store.personById.get(id)).filter((p) => p !== undefined)
);
const judgeCount = computed(() => officials.value.filter((p) => p.isJudge).length);
const bjcpCount = computed(() => officials.value.filter((p) => p.isJudge && p.isBjcp).length);
const bjcpTables = computed(() => schedule.value.filter((t) => t.judges.some((j) => j.isBjcp)).length);
const minTables = computed(() => Math.ceil(entryCount.value / Math.max(1, comp.value?.maxBeersPerTable ?? 1)));
const splitText = computed(() => {
  const split = styleStats(schedule.value).split;
  return split.length === 0
    ? 'every AABC category on a single table'
    : `${split.length} AABC ${split.length === 1 ? 'category' : 'categories'} split across tables`;
});

const intensity = (code: string) => aabcCategoryFor(code)?.intensity ?? MAX_INTENSITY / 2;
const levels = (beers: BeerAssignment[]) => [...new Set(beers.map((b) => intensity(b.bjcpClass)))];
const pos = (v: number) => ((v - 1) / (MAX_INTENSITY - 1)) * 100;
function rangeStyle(beers: BeerAssignment[]) {
  const ls = levels(beers);
  const lo = Math.min(...ls);
  const hi = Math.max(...ls);
  return { left: `${pos(lo)}%`, width: `${Math.max(pos(hi) - pos(lo), 0.8)}%` };
}
const stripText = (beers: BeerAssignment[]) => {
  const ls = levels(beers).sort((a, b) => a - b);
  return ls.length > 1 ? `${ls[0]} to ${ls[ls.length - 1]}` : `${ls[0]}`;
};
function byCategory(beers: BeerAssignment[]) {
  const groups = new Map<string, { label: string; order: number; beers: BeerAssignment[] }>();
  for (const b of [...beers].sort((x, y) => x.number - y.number)) {
    const c = aabcCategoryFor(b.bjcpClass);
    const label = c ? `${c.no} ${c.name}` : b.bjcpClass || 'No style';
    if (!groups.has(label)) groups.set(label, { label, order: c?.no ?? 99, beers: [] });
    groups.get(label)!.beers.push(b);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order);
}
const swatch = (code: string) => {
  const c = styleColour(code);
  return c ? { background: c } : undefined;
};
const when = (iso: string) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${date} ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
};

const suggestedMax = computed(() => {
  const n = problem.value?.suggestMaxPerTable;
  return n && comp.value && n > comp.value.maxBeersPerTable ? n : 0;
});
function raiseMax() {
  const c = comp.value;
  const n = suggestedMax.value;
  if (!c || !n) return;
  store.updateCompetition(c.competitionId, { ...c, maxBeersPerTable: n });
  reschedule(c.competitionId);
}
function print() {
  window.print();
}
</script>
