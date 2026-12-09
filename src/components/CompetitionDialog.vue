<template>
  <dialog ref="el" aria-labelledby="comp-dialog-title" @cancel.prevent="close" @close="competitionEditor.open = false">
    <form @submit.prevent="save">
      <h2 id="comp-dialog-title">{{ editing ? 'Competition' : 'New competition' }}</h2>
      <div class="form">
        <label for="cd-name">Name</label>
        <input id="cd-name" ref="nameEl" v-model="form.name" type="text" required />
        <label for="cd-date">Date</label>
        <input id="cd-date" v-model="form.competitionDate" type="date" required />
        <label for="cd-loc">Location</label>
        <input id="cd-loc" v-model="form.location" type="text" />
        <label for="cd-max">Max entries per table</label>
        <span><input id="cd-max" v-model.number="form.maxBeersPerTable" type="number" min="1" step="1" required /></span>
        <label for="cd-spread">Table spread</label>
        <span>
          <input id="cd-spread" v-model.number="form.tableBeerSpread" type="number" min="0" step="1" required />
          <span class="hint">most entries a table may have beyond the smallest table</span>
        </span>
        <label>Styles</label>
        <label class="check" style="color: var(--ink)">
          <input v-model="form.groupByCategory" type="checkbox" /> Group by AABC category
          <span class="hint">otherwise each table gets a range of styles</span>
        </label>
      </div>

      <div ref="officialsEl" style="margin-top: 18px">
        <div style="display: flex; gap: 14px; align-items: baseline; margin-bottom: 6px">
          <span style="font-weight: 600">Officials</span>
          <span class="muted">{{ chosen.length }} chosen · {{ chosenJudges }} judges · {{ chosenBjcp }} BJCP</span>
          <span style="margin-left: auto; display: flex; gap: 14px">
            <button type="button" class="link" @click="selectJudges">All judges</button>
            <button type="button" class="link" @click="form.officialIds = []">None</button>
          </span>
        </div>
        <div v-if="people.length" class="checklist">
          <label v-for="p in people" :key="p.personId">
            <input v-model="form.officialIds" type="checkbox" :value="p.personId" />
            <span>
              {{ p.name }}<span v-if="p.isBjcp" class="bjcp">BJCP</span>
              <span v-if="!p.isJudge" class="faint"> not a judge</span>
            </span>
          </label>
        </div>
        <p v-else class="faint" style="margin: 0">No people yet. Add them on the People page.</p>
      </div>

      <div class="buttons">
        <button v-if="editing" type="button" class="link left bad" @click="remove">Delete competition…</button>
        <button type="button" class="btn" @click="close">Cancel</button>
        <button type="submit" class="btn primary" :disabled="!valid">{{ editing ? 'Save' : 'Create' }}</button>
      </div>
    </form>
  </dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useDataStore, type CompetitionInput } from 'src/stores/data';
import { competitionEditor } from 'src/composables/competitionEditor';
import { confirm } from 'src/composables/confirm';
import { say } from 'src/composables/status';
import { DEFAULT_MAX_BEERS_PER_TABLE, DEFAULT_TABLE_BEER_SPREAD } from 'src/model/types';
import { todayIso } from 'src/utils/format';

const store = useDataStore();
const el = ref<HTMLDialogElement | null>(null);
const nameEl = ref<HTMLInputElement | null>(null);
const officialsEl = ref<HTMLElement | null>(null);

const blank = (): CompetitionInput => ({
  name: '',
  competitionDate: todayIso(),
  location: '',
  maxBeersPerTable: DEFAULT_MAX_BEERS_PER_TABLE,
  tableBeerSpread: DEFAULT_TABLE_BEER_SPREAD,
  groupByCategory: false,
  officialIds: [],
});
const form = ref<CompetitionInput>(blank());
const editing = computed(() => competitionEditor.competitionId);

const people = computed(() => [...store.people].sort((a, b) => a.name.localeCompare(b.name)));
const chosen = computed(() => people.value.filter((p) => form.value.officialIds.includes(p.personId)));
const chosenJudges = computed(() => chosen.value.filter((p) => p.isJudge).length);
const chosenBjcp = computed(() => chosen.value.filter((p) => p.isBjcp).length);
const valid = computed(
  () =>
    form.value.name.trim() !== '' &&
    !!form.value.competitionDate &&
    Number.isInteger(form.value.maxBeersPerTable) &&
    form.value.maxBeersPerTable >= 1 &&
    Number.isInteger(form.value.tableBeerSpread) &&
    form.value.tableBeerSpread >= 0
);

watch(
  () => competitionEditor.open,
  async (open) => {
    if (!el.value) return;
    if (!open) {
      if (el.value.open) el.value.close();
      return;
    }
    const c = store.competitions.find((x) => x.competitionId === competitionEditor.competitionId);
    form.value = c
      ? {
          name: c.name,
          competitionDate: c.competitionDate,
          location: c.location,
          maxBeersPerTable: c.maxBeersPerTable,
          tableBeerSpread: c.tableBeerSpread,
          groupByCategory: c.groupByCategory,
          officialIds: [...c.officialIds],
        }
      : blank();
    el.value.showModal();
    await nextTick();
    if (competitionEditor.focus === 'officials') officialsEl.value?.scrollIntoView({ block: 'nearest' });
    else nameEl.value?.focus();
  }
);

function close() {
  competitionEditor.open = false;
}

function selectJudges() {
  form.value.officialIds = people.value.filter((p) => p.isJudge).map((p) => p.personId);
}

function save() {
  if (!valid.value) return;
  const input = { ...form.value, name: form.value.name.trim(), location: form.value.location.trim() };
  if (editing.value) {
    store.updateCompetition(editing.value, input);
    say('Competition saved', 'good');
  } else {
    const c = store.addCompetition(input);
    store.selectedCompetitionId = c.competitionId;
    say(`Created ${c.name}`, 'good');
  }
  close();
}

async function remove() {
  const id = editing.value;
  const c = store.competitions.find((x) => x.competitionId === id);
  if (!id || !c) return;
  const n = store.beersFor(id).length;
  close();
  const ok = await confirm({
    title: 'Delete competition',
    message: `Delete ${c.name}${n ? ` with its ${n} entries and schedule` : ''}? People are kept.`,
    okLabel: 'Delete',
    danger: true,
  });
  if (ok) {
    store.deleteCompetition(id);
    say(`Deleted ${c.name}`);
  }
}
</script>
