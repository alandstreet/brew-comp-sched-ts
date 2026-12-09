<template>
  <q-page padding>
    <div class="row items-center q-mb-md q-gutter-md no-print">
      <div class="text-h4">Schedule</div>
      <CompetitionSelect />
      <q-space />
      <q-btn flat icon="print" label="Print" :disable="schedule.length === 0" @click="print" />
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
        color="primary"
        icon="calculate"
        :label="schedule.length ? 'Reschedule' : 'Generate Schedule'"
        :disable="!competitionId"
        :loading="rescheduling"
        @click="reschedule(competitionId)"
      />
    </div>

    <div v-if="competition && schedule.length" class="q-mb-md">
      <div class="text-h6">{{ competition.name }}</div>
      <div class="text-body2 text-grey-8">
        {{ formatDate(competition.competitionDate) }}<span v-if="competition.location"> · {{ competition.location }}</span>
        · {{ schedule.length }} tables · {{ placedCount }} beers
      </div>
      <div v-if="unplacedCount" class="text-body2 text-orange-9 q-mt-xs no-print">
        {{ unplacedCount }} beer(s) are not on a table yet.
      </div>
    </div>

    <div v-if="schedule.length" class="row q-col-gutter-md">
      <div v-for="table in schedule" :key="table.tableId" class="col-12 col-md-6 table-card">
        <q-card>
          <q-card-section class="bg-primary text-white">
            <div class="text-h6">{{ table.tableName }}</div>
            <div class="text-subtitle2">{{ table.beers.length }} beers</div>
          </q-card-section>

          <q-card-section>
            <div class="text-subtitle1 q-mb-sm">Judges</div>
            <q-chip
              v-for="judge in table.judges"
              :key="judge.personId"
              :color="judge.isBjcp ? 'secondary' : 'grey'"
              text-color="white"
              icon="person"
            >
              {{ judge.name }}
              <q-badge v-if="judge.isBjcp" color="orange" class="q-ml-sm" label="BJCP" />
            </q-chip>
          </q-card-section>

          <q-separator />

          <q-card-section>
            <div class="text-subtitle1 q-mb-sm">Beers</div>
            <q-list dense>
              <q-item v-for="beer in sortedByNumber(table.beers)" :key="beer.beerId">
                <q-item-section avatar>
                  <q-badge color="primary">#{{ beer.number }}</q-badge>
                </q-item-section>
                <q-item-section>
                  <q-item-label>{{ beer.name }}</q-item-label>
                  <q-item-label caption>
                    {{ beer.bjcpClass }}<span v-if="categoryLabel(beer.bjcpClass)"> · AABC {{ categoryLabel(beer.bjcpClass) }}</span>
                    - {{ beer.brewerName }}
                  </q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
          </q-card-section>
        </q-card>
      </div>
    </div>

    <div v-else-if="!rescheduling" class="text-center q-pa-xl text-grey">
      <q-icon name="event" size="64px" />
      <div class="text-h6 q-mt-md">No schedule generated yet</div>
      <div class="q-mt-sm">
        Assign officials to the competition, add beers, then click "Generate Schedule".
      </div>
    </div>

    <ScheduleErrorDialog
      v-model="showError"
      :title="errorTitle"
      :message="errorMessage"
      :diagnostics="errorDiagnostics"
    />
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useDataStore } from 'src/stores/data';
import { useScheduling } from 'src/composables/useScheduling';
import type { BeerAssignment } from 'src/scheduling/types';
import { formatDate } from 'src/utils/format';
import { aabcCategoryFor } from 'src/data/aabc';
import CompetitionSelect from 'src/components/CompetitionSelect.vue';
import ScheduleErrorDialog from 'src/components/ScheduleErrorDialog.vue';

const store = useDataStore();
const { rescheduling, reschedule, showError, errorTitle, errorMessage, errorDiagnostics } = useScheduling();

const competitionId = computed(() => store.selectedCompetitionId);
const competition = computed(() => store.selectedCompetition);
const schedule = computed(() => (competitionId.value ? store.scheduleFor(competitionId.value) : []));
const placedCount = computed(() => schedule.value.reduce((n, t) => n + t.beers.length, 0));
const unplacedCount = computed(() =>
  competitionId.value ? store.beersFor(competitionId.value).length - placedCount.value : 0
);

function sortedByNumber(beers: BeerAssignment[]): BeerAssignment[] {
  return [...beers].sort((a, b) => a.number - b.number);
}

function categoryLabel(bjcpClass: string): string {
  const c = aabcCategoryFor(bjcpClass);
  return c ? `${c.no} ${c.name}` : '';
}

function print() {
  window.print();
}
</script>

<style scoped>
@media print {
  .table-card {
    break-inside: avoid;
  }
}
</style>
