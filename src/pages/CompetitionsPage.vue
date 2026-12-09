<template>
  <main>
    <div class="pagehead">
      <h1>Competitions</h1>
      <span class="summary"><b>{{ rows.length }}</b> {{ rows.length === 1 ? 'competition' : 'competitions' }}<template v-if="rows.length"> · newest first</template></span>
      <div class="actions"><button class="btn" @click="editCompetition(null)">New competition</button></div>
    </div>

    <div v-if="store.isEmpty" class="empty-state">
      <p>Nothing here yet. Start with a competition, then add people and their entries.</p>
      <p>
        <button class="link" @click="editCompetition(null)">New competition</button> ·
        <button class="link" @click="loadDemo">Load a demo competition</button> ·
        <span class="muted">or <b>Open…</b> a file you saved earlier</span>
      </p>
    </div>

    <table v-if="rows.length" class="data">
      <thead>
        <tr>
          <th>Date</th>
          <th>Name</th>
          <th>Location</th>
          <th class="num">Entries</th>
          <th class="num">Received</th>
          <th class="num">Officials</th>
          <th class="num">Judges</th>
          <th class="num">BJCP</th>
          <th class="num">Tables</th>
          <th class="num">Max / table</th>
          <th class="num">Spread</th>
          <th>Styles</th>
          <th><span class="sr-only">Edit</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.c.competitionId">
          <td class="nowrap">{{ formatDate(r.c.competitionDate) }}</td>
          <td>
            <template v-if="r.c.competitionId === store.selectedCompetitionId"><b>{{ r.c.name }}</b> <span class="faint">open</span></template>
            <button v-else class="link" :title="`Work on ${r.c.name}`" @click="openComp(r.c.competitionId)">{{ r.c.name }}</button>
          </td>
          <td class="muted">{{ r.c.location }}</td>
          <td class="num"><span v-if="r.entries">{{ r.entries }}</span><span v-else class="faint">–</span></td>
          <td class="num">
            <span v-if="!r.entries" class="faint">–</span>
            <template v-else-if="r.received === r.entries">all</template>
            <span v-else :class="{ warn: r.received < r.entries }">{{ r.received }}</span>
          </td>
          <td class="num">{{ r.c.officialIds.length }}</td>
          <td class="num">{{ r.judges }}</td>
          <td class="num">{{ r.bjcp }}</td>
          <td class="num"><span v-if="r.tables">{{ r.tables }}</span><span v-else class="faint">–</span></td>
          <td class="num">{{ r.c.maxBeersPerTable }}</td>
          <td class="num">{{ r.c.tableBeerSpread }}</td>
          <td class="muted">{{ r.c.groupByCategory ? 'By category' : 'Variety' }}</td>
          <td class="num"><button class="link hover-only" @click="editCompetition(r.c.competitionId)">Edit</button></td>
        </tr>
      </tbody>
    </table>
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useDataStore } from 'src/stores/data';
import { editCompetition } from 'src/composables/competitionEditor';
import { say } from 'src/composables/status';
import { demoData } from 'src/model/demoData';
import { formatDate } from 'src/utils/format';

const store = useDataStore();
const router = useRouter();

const rows = computed(() =>
  [...store.competitions]
    .sort((a, b) => b.competitionDate.localeCompare(a.competitionDate))
    .map((c) => {
      const beers = store.beersFor(c.competitionId);
      const officials = c.officialIds.map((id) => store.personById.get(id)).filter((p) => p !== undefined);
      return {
        c,
        entries: beers.length,
        received: beers.filter((b) => b.received).length,
        judges: officials.filter((p) => p.isJudge).length,
        bjcp: officials.filter((p) => p.isJudge && p.isBjcp).length,
        tables: store.tablesFor(c.competitionId).length,
      };
    })
);

function openComp(id: string) {
  store.selectedCompetitionId = id;
  router.push('/entries');
}

function loadDemo() {
  store.replaceAll(demoData());
  say('Demo competition loaded. Open Schedule and press Schedule.', 'good', 8000);
  router.push('/entries');
}
</script>
