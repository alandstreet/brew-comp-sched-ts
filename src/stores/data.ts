/**
 * Application state: one AppData document, kept in IndexedDB automatically and optionally
 * saved to / opened from a JSON file. Replaces the REST API + Postgres of the original app.
 */
import { defineStore } from 'pinia';
import { computed, markRaw, ref, watch } from 'vue';
import {
  type AppData,
  type Beer,
  type Competition,
  type JudgingTable,
  type Person,
  DEFAULT_MAX_BEERS_PER_TABLE,
  DEFAULT_TABLE_BEER_SPREAD,
  emptyAppData,
  newId,
} from 'src/model/types';
import { parseAppData } from 'src/model/validateData';
import { idbGet, idbSet } from 'src/storage/idb';
import { type FsFileHandle, openFromFile, saveToFile, serialise } from 'src/storage/fileIO';
import type { ScheduleRequest, TableAssignment } from 'src/scheduling/types';

const DATA_KEY = 'appData';
const SELECTED_KEY = 'selectedCompetitionId';

const byTableName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true });

export type CompetitionInput = Omit<Competition, 'competitionId'>;
export type BeerInput = Pick<Beer, 'name' | 'brewerId' | 'bjcpClass' | 'number'>;

export const useDataStore = defineStore('data', () => {
  const data = ref<AppData>(emptyAppData());
  const loaded = ref(false);
  const storageError = ref<string | null>(null);
  const selectedCompetitionId = ref<string>('');

  // File state
  const fileName = ref<string | null>(null);
  const fileHandle = ref<FsFileHandle | null>(null);
  const lastFileJson = ref<string | null>(null);
  const fileSavedAt = ref<Date | null>(null);
  const currentJson = ref<string>('');
  const hasUnsavedFileChanges = computed(() => lastFileJson.value !== null && currentJson.value !== lastFileJson.value);

  // ---------- persistence ----------

  let lastPersisted = '';

  async function init() {
    try {
      const stored = await idbGet<unknown>(DATA_KEY);
      if (stored) data.value = parseAppData(stored);
      selectedCompetitionId.value = (await idbGet<string>(SELECTED_KEY)) ?? '';
    } catch (e) {
      storageError.value = e instanceof Error ? e.message : String(e);
    }
    currentJson.value = serialise(data.value);
    lastPersisted = currentJson.value;
    ensureSelection();
    loaded.value = true;

    // Write as soon as anything changes. A delay here loses the last change if the tab is
    // closed or reloaded straight after it. Changes made in the same tick are written once
    // (the watcher is batched), and the document is only a few KB.
    watch(data, persist, { deep: true });
    watch(selectedCompetitionId, (id) => idbSet(SELECTED_KEY, id).catch(() => undefined));
    // Belt and braces for closing the tab mid-write.
    window.addEventListener('pagehide', () => void persist());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void persist();
    });
  }

  async function persist() {
    const json = serialise(data.value);
    if (json === lastPersisted) return;
    lastPersisted = json;
    currentJson.value = json;
    try {
      // Store a plain copy: IndexedDB cannot clone Vue's reactive proxies.
      await idbSet(DATA_KEY, JSON.parse(json));
      storageError.value = null;
    } catch (e) {
      storageError.value = e instanceof Error ? e.message : String(e);
    }
  }

  function ensureSelection() {
    const comps = data.value.competitions;
    if (!comps.some((c) => c.competitionId === selectedCompetitionId.value)) {
      const latest = [...comps].sort((a, b) => b.competitionDate.localeCompare(a.competitionDate))[0];
      selectedCompetitionId.value = latest?.competitionId ?? '';
    }
  }

  // ---------- file save / open ----------

  /** Returns the file name saved to, or null if cancelled. */
  async function saveFile(saveAs = false): Promise<string | null> {
    const result = await saveToFile(data.value, fileHandle.value, saveAs);
    if (!result) return null;
    fileName.value = result.name;
    fileHandle.value = result.handle ? markRaw(result.handle) : null;
    lastFileJson.value = serialise(data.value);
    currentJson.value = lastFileJson.value;
    fileSavedAt.value = new Date();
    return result.name;
  }

  /** Replaces all data with the chosen file. Returns the file name, or null if cancelled. */
  async function openFile(): Promise<string | null> {
    const result = await openFromFile();
    if (!result) return null;
    replaceAll(result.data);
    fileName.value = result.name;
    fileHandle.value = result.handle ? markRaw(result.handle) : null;
    lastFileJson.value = serialise(data.value);
    currentJson.value = lastFileJson.value;
    fileSavedAt.value = null;
    return result.name;
  }

  function replaceAll(next: AppData) {
    data.value = next;
    selectedCompetitionId.value = '';
    ensureSelection();
  }

  const isEmpty = computed(
    () => data.value.people.length === 0 && data.value.competitions.length === 0 && data.value.beers.length === 0
  );

  // ---------- lookups ----------

  const people = computed(() => data.value.people);
  const competitions = computed(() => data.value.competitions);
  const personById = computed(() => new Map(data.value.people.map((p) => [p.personId, p])));
  const tableById = computed(() => new Map(data.value.tables.map((t) => [t.tableId, t])));
  const selectedCompetition = computed(() =>
    data.value.competitions.find((c) => c.competitionId === selectedCompetitionId.value)
  );

  function beersFor(competitionId: string): Beer[] {
    return data.value.beers.filter((b) => b.competitionId === competitionId);
  }

  function personName(personId: string): string {
    return personById.value.get(personId)?.name ?? 'Unknown';
  }

  // ---------- people ----------

  function addPerson(input: Omit<Person, 'personId'>): Person {
    const person: Person = { personId: newId(), ...input, isBjcp: input.isJudge && input.isBjcp };
    data.value.people.push(person);
    return person;
  }

  function updatePerson(personId: string, patch: Partial<Omit<Person, 'personId'>>) {
    const p = personById.value.get(personId);
    if (!p) return;
    Object.assign(p, patch);
    if (!p.isJudge) p.isBjcp = false;
  }

  /** Returns a reason the person cannot be deleted, or null after deleting them. */
  function deletePerson(personId: string): string | null {
    const brewed = data.value.beers.filter((b) => b.brewerId === personId).length;
    if (brewed > 0) return `They are the brewer of ${brewed} beer(s). Delete or reassign those beers first.`;
    const seated = data.value.tables.filter((t) => t.judgeIds.includes(personId)).length;
    if (seated > 0) return `They are judging at ${seated} table(s). Reschedule without them first.`;
    data.value.people = data.value.people.filter((p) => p.personId !== personId);
    for (const c of data.value.competitions) c.officialIds = c.officialIds.filter((id) => id !== personId);
    return null;
  }

  // ---------- competitions ----------

  function addCompetition(input: CompetitionInput): Competition {
    const c: Competition = { competitionId: newId(), ...input, officialIds: [...input.officialIds] };
    data.value.competitions.push(c);
    if (!selectedCompetitionId.value) selectedCompetitionId.value = c.competitionId;
    return c;
  }

  function updateCompetition(competitionId: string, input: CompetitionInput) {
    const c = data.value.competitions.find((x) => x.competitionId === competitionId);
    if (c) Object.assign(c, input, { officialIds: [...input.officialIds] });
  }

  function setGroupByCategory(competitionId: string, value: boolean) {
    const c = data.value.competitions.find((x) => x.competitionId === competitionId);
    if (c) c.groupByCategory = value;
  }

  function deleteCompetition(competitionId: string) {
    data.value.competitions = data.value.competitions.filter((c) => c.competitionId !== competitionId);
    data.value.beers = data.value.beers.filter((b) => b.competitionId !== competitionId);
    data.value.tables = data.value.tables.filter((t) => t.competitionId !== competitionId);
    ensureSelection();
  }

  // ---------- beers ----------

  function nextBeerNumber(competitionId: string): number {
    const nums = beersFor(competitionId).map((b) => b.number);
    return nums.length > 0 ? Math.max(...nums) + 1 : 1;
  }

  function addBeer(competitionId: string, input: BeerInput): Beer {
    const beer: Beer = {
      beerId: newId(),
      competitionId,
      ...input,
      received: false,
      score: null,
      tableId: null,
    };
    data.value.beers.push(beer);
    return beer;
  }

  function deleteBeer(beerId: string) {
    data.value.beers = data.value.beers.filter((b) => b.beerId !== beerId);
  }

  // ---------- schedule ----------

  function tablesFor(competitionId: string): JudgingTable[] {
    return data.value.tables.filter((t) => t.competitionId === competitionId).sort(byTableName);
  }

  /** The stored schedule for a competition, in the solver's TableAssignment shape. */
  function scheduleFor(competitionId: string): TableAssignment[] {
    const beers = beersFor(competitionId);
    return tablesFor(competitionId).map((t) => ({
      tableId: t.tableId,
      tableName: t.name,
      judges: t.judgeIds.map((id) => {
        const p = personById.value.get(id);
        return { personId: id, name: p?.name ?? 'Unknown', isBjcp: p?.isBjcp ?? false };
      }),
      beers: beers
        .filter((b) => b.tableId === t.tableId)
        .map((b) => ({
          beerId: b.beerId,
          name: b.name,
          bjcpClass: b.bjcpClass,
          number: b.number,
          brewerId: b.brewerId,
          brewerName: personName(b.brewerId),
        })),
    }));
  }

  function scheduleRequestFor(competitionId: string): ScheduleRequest {
    const c = data.value.competitions.find((x) => x.competitionId === competitionId);
    const officials = (c?.officialIds ?? [])
      .map((id) => personById.value.get(id))
      .filter((p): p is Person => !!p);
    return {
      beers: beersFor(competitionId).map(({ beerId, name, brewerId, bjcpClass, number }) => ({
        beerId,
        name,
        brewerId,
        bjcpClass,
        number,
      })),
      people: officials.map(({ personId, name, isJudge, isBjcp }) => ({ personId, name, isJudge, isBjcp })),
      maxBeersPerTable: c?.maxBeersPerTable ?? DEFAULT_MAX_BEERS_PER_TABLE,
      tableBeerSpread: c?.tableBeerSpread ?? DEFAULT_TABLE_BEER_SPREAD,
      groupByCategory: c?.groupByCategory ?? false,
    };
  }

  /**
   * Replaces a competition's schedule (tables, judges and beer placements).
   * fromSolver: a freshly generated schedule (records when); manual moves pass false.
   */
  function applySchedule(competitionId: string, tables: TableAssignment[], fromSolver = false) {
    const competition = data.value.competitions.find((c) => c.competitionId === competitionId);
    if (competition && fromSolver) competition.scheduledAt = new Date().toISOString();
    if (competition && tables.length === 0) delete competition.scheduledAt;
    data.value.tables = [
      ...data.value.tables.filter((t) => t.competitionId !== competitionId),
      ...tables.map((t) => ({
        tableId: t.tableId,
        competitionId,
        name: t.tableName,
        judgeIds: t.judges.map((j) => j.personId),
      })),
    ];
    const placement = new Map<string, string>();
    for (const t of tables) for (const b of t.beers) placement.set(b.beerId, t.tableId);
    for (const b of beersFor(competitionId)) b.tableId = placement.get(b.beerId) ?? null;
  }

  function clearSchedule(competitionId: string) {
    applySchedule(competitionId, []);
  }

  return {
    // state
    data,
    loaded,
    storageError,
    selectedCompetitionId,
    fileName,
    fileSavedAt,
    hasUnsavedFileChanges,
    isEmpty,
    // lifecycle & files
    init,
    saveFile,
    openFile,
    replaceAll,
    // lookups
    people,
    competitions,
    personById,
    tableById,
    selectedCompetition,
    beersFor,
    personName,
    // mutations
    addPerson,
    updatePerson,
    deletePerson,
    addCompetition,
    updateCompetition,
    setGroupByCategory,
    deleteCompetition,
    nextBeerNumber,
    addBeer,
    deleteBeer,
    // schedule
    tablesFor,
    scheduleFor,
    scheduleRequestFor,
    applySchedule,
    clearSchedule,
  };
});
