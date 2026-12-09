<template>
  <AppHeader />
  <div v-if="store.storageError" class="banner">
    This browser isn't keeping your data ({{ store.storageError }}). Save to a file before closing the tab.
  </div>
  <router-view />
  <ConfirmHost />
  <CompetitionDialog />
</template>

<script setup lang="ts">
import { useDataStore } from 'src/stores/data';
import AppHeader from 'src/components/AppHeader.vue';
import ConfirmHost from 'src/components/ConfirmHost.vue';
import CompetitionDialog from 'src/components/CompetitionDialog.vue';

const store = useDataStore();
</script>
