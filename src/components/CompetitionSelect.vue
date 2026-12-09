<template>
  <q-select
    v-model="store.selectedCompetitionId"
    :options="options"
    label="Competition"
    emit-value
    map-options
    style="min-width: 250px"
    outlined
    dense
  >
    <template #no-option>
      <q-item>
        <q-item-section class="text-grey">No competitions yet</q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useDataStore } from 'src/stores/data';
import { formatDate } from 'src/utils/format';

const store = useDataStore();
const options = computed(() =>
  [...store.competitions]
    .sort((a, b) => b.competitionDate.localeCompare(a.competitionDate))
    .map((c) => ({ label: `${c.name} - ${formatDate(c.competitionDate)}`, value: c.competitionId }))
);
</script>
