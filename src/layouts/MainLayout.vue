<template>
  <q-layout view="lHh Lpr lFf">
    <q-header elevated>
      <q-toolbar>
        <q-btn flat dense round icon="menu" aria-label="Menu" @click="leftDrawerOpen = !leftDrawerOpen" />
        <q-toolbar-title>BrewCompSched</q-toolbar-title>

        <q-chip
          v-if="store.fileName"
          dense
          square
          color="white"
          text-color="primary"
          icon="description"
          class="gt-xs"
        >
          {{ store.fileName }}
          <q-badge v-if="store.hasUnsavedFileChanges" rounded color="orange" class="q-ml-xs" title="Changes not saved to file" />
        </q-chip>

        <q-btn flat dense no-caps icon="folder_open" label="Open" class="q-ml-sm" @click="openFile">
          <q-tooltip>Restore data from a file</q-tooltip>
        </q-btn>
        <q-btn-dropdown flat dense no-caps split icon="save" label="Save" class="q-ml-xs" @click="saveFile(false)">
          <q-list dense>
            <q-item clickable v-close-popup @click="saveFile(true)">
              <q-item-section>Save as…</q-item-section>
            </q-item>
          </q-list>
        </q-btn-dropdown>
      </q-toolbar>
    </q-header>

    <q-drawer v-model="leftDrawerOpen" show-if-above bordered>
      <q-list>
        <q-item clickable v-ripple to="/competitions">
          <q-item-section avatar><q-icon name="emoji_events" /></q-item-section>
          <q-item-section>Competitions</q-item-section>
        </q-item>
        <q-separator spaced />
        <q-item clickable v-ripple to="/people">
          <q-item-section avatar><q-icon name="people" /></q-item-section>
          <q-item-section>People</q-item-section>
        </q-item>
        <q-item clickable v-ripple to="/beers">
          <q-item-section avatar><q-icon name="sports_bar" /></q-item-section>
          <q-item-section>Beers</q-item-section>
        </q-item>
        <q-item clickable v-ripple to="/schedule">
          <q-item-section avatar><q-icon name="table_restaurant" /></q-item-section>
          <q-item-section>Schedule</q-item-section>
        </q-item>
      </q-list>

      <div class="q-pa-md text-caption text-grey-7">
        Your data is kept in this browser on this device. Use <b>Save</b> to keep a copy in a file, or to move
        it to another computer, and <b>Open</b> to restore it.
      </div>
    </q-drawer>

    <q-page-container>
      <q-banner v-if="store.storageError" class="bg-warning q-ma-md" rounded>
        Browser storage is unavailable ({{ store.storageError }}). Changes will be lost when you close this tab
        unless you save them to a file.
      </q-banner>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useQuasar } from 'quasar';
import { useDataStore } from 'src/stores/data';
import { errorMessage } from 'src/utils/format';

const $q = useQuasar();
const store = useDataStore();
const leftDrawerOpen = ref(false);

async function saveFile(saveAs: boolean) {
  try {
    const name = await store.saveFile(saveAs);
    if (name) $q.notify({ type: 'positive', message: `Saved to ${name}`, timeout: 2000 });
  } catch (e) {
    $q.notify({ type: 'negative', message: `Could not save: ${errorMessage(e)}` });
  }
}

function openFile() {
  const proceed = async () => {
    try {
      const name = await store.openFile();
      if (name) $q.notify({ type: 'positive', message: `Opened ${name}`, timeout: 2000 });
    } catch (e) {
      $q.notify({ type: 'negative', message: `Could not open file: ${errorMessage(e)}`, timeout: 6000 });
    }
  };
  if (store.isEmpty) {
    proceed();
    return;
  }
  $q.dialog({
    title: 'Open file',
    message:
      'Opening a file replaces all competitions, people and beers in this browser. ' +
      'Save first if you want to keep the current data.',
    cancel: true,
    ok: { label: 'Choose file', color: 'primary' },
  }).onOk(proceed);
}
</script>
