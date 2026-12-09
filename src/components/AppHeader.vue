<template>
  <header class="app">
    <span class="brand">Brew Comp Scheduler</span>

    <select
      v-if="competitionOptions.length"
      v-model="store.selectedCompetitionId"
      class="bare"
      aria-label="Competition"
      title="Competition you are working on"
    >
      <option v-for="o in competitionOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <span v-else class="faint">No competition yet</span>

    <nav class="tabs">
      <router-link to="/entries">Entries</router-link>
      <router-link to="/schedule">Schedule</router-link>
      <router-link to="/people">People</router-link>
      <router-link to="/competitions">Competitions</router-link>
    </nav>

    <span class="status" :class="status.kind" role="status" aria-live="polite">
      {{ status.text }}
      <button v-if="status.action" class="link" style="margin-left: 6px" @click="status.action?.run()">
        {{ status.action?.label }}
      </button>
    </span>

    <div class="file">
      <span v-if="store.fileName">
        <span class="name">{{ store.fileName }}</span> ·
        <span v-if="store.hasUnsavedFileChanges" class="warn">changes not saved to file</span>
        <span v-else-if="savedTime">saved {{ savedTime }}</span>
        <span v-else>opened</span>
      </span>
      <span v-else-if="!store.isEmpty" class="faint">not saved to a file</span>
      <button class="link" @click="open">Open…</button>
      <button class="link" :disabled="store.isEmpty" @click="save(false)">Save</button>
      <button v-if="canSaveAs" class="link" :disabled="store.isEmpty" @click="save(true)">Save as…</button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useDataStore } from 'src/stores/data';
import { status, say } from 'src/composables/status';
import { confirm } from 'src/composables/confirm';
import { supportsFileHandles } from 'src/storage/fileIO';
import { errorMessage, formatDate } from 'src/utils/format';

const store = useDataStore();
const canSaveAs = supportsFileHandles();

const competitionOptions = computed(() =>
  [...store.competitions]
    .sort((a, b) => b.competitionDate.localeCompare(a.competitionDate))
    .map((c) => ({ value: c.competitionId, label: `${c.name}, ${formatDate(c.competitionDate)}` }))
);

const savedTime = computed(() => store.fileSavedAt?.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) ?? '');

async function save(saveAs: boolean) {
  try {
    const name = await store.saveFile(saveAs);
    if (name) say(`Saved to ${name}`, 'good');
  } catch (e) {
    say(`Could not save: ${errorMessage(e)}`, 'bad', 0);
  }
}

async function open() {
  if (!store.isEmpty) {
    const ok = await confirm({
      title: 'Open a file',
      message:
        'Opening a file replaces every competition, person and entry in this browser. ' +
        (store.hasUnsavedFileChanges || !store.fileName ? 'Your current data is not saved to a file. ' : '') +
        'Continue?',
      okLabel: 'Choose file…',
    });
    if (!ok) return;
  }
  try {
    const name = await store.openFile();
    if (name) say(`Opened ${name}`, 'good');
  } catch (e) {
    say(`Could not open the file: ${errorMessage(e)}`, 'bad', 0);
  }
}
</script>
