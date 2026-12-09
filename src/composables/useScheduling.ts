import { ref } from 'vue';
import { useQuasar } from 'quasar';
import { useDataStore } from 'src/stores/data';
import { requestSchedule } from 'src/scheduling/client';
import { validateSchedule } from 'src/scheduling/validate';
import type { TableAssignment } from 'src/scheduling/types';
import { errorMessage } from 'src/utils/format';

/** Generating schedules and validating manual moves, shared by the Beers and Schedule pages. */
export function useScheduling() {
  const $q = useQuasar();
  const store = useDataStore();

  const rescheduling = ref(false);
  const showError = ref(false);
  const errorTitle = ref('Scheduling Failed');
  const errorMessageText = ref('');
  const errorDiagnostics = ref<string[]>([]);

  function showProblem(title: string, message: string, diagnostics: string[]) {
    errorTitle.value = title;
    errorMessageText.value = message;
    errorDiagnostics.value = diagnostics;
    showError.value = true;
  }

  async function reschedule(competitionId: string) {
    if (!competitionId) return;
    rescheduling.value = true;
    try {
      const response = await requestSchedule(store.scheduleRequestFor(competitionId));
      if (!response.success) {
        showProblem('Scheduling Failed', response.message ?? 'Could not generate a valid schedule.', response.diagnostics);
        return;
      }
      store.applySchedule(competitionId, response.tables);
      $q.notify({ type: 'positive', message: response.message ?? 'Schedule created', timeout: 3000 });
    } catch (e) {
      showProblem('Scheduling Failed', `The solver failed: ${errorMessage(e)}`, []);
    } finally {
      rescheduling.value = false;
    }
  }

  /** Moves a beer to another table if the result is still a valid schedule. Returns true if moved. */
  function moveBeer(competitionId: string, beerId: string, newTableId: string): boolean {
    const competition = store.competitions.find((c) => c.competitionId === competitionId);
    const tables: TableAssignment[] = store.scheduleFor(competitionId);
    const from = tables.find((t) => t.beers.some((b) => b.beerId === beerId));
    const to = tables.find((t) => t.tableId === newTableId);
    const stored = store.beersFor(competitionId).find((b) => b.beerId === beerId);
    if (!competition || !to || !stored || from === to) return false;

    // A beer added after scheduling is not on any table yet; it can be placed directly.
    if (from) from.beers = from.beers.filter((b) => b.beerId !== beerId);
    to.beers.push({
      beerId,
      name: stored.name,
      bjcpClass: stored.bjcpClass,
      number: stored.number,
      brewerId: stored.brewerId,
      brewerName: store.personName(stored.brewerId),
    });

    const problems = validateSchedule(tables, {
      maxBeersPerTable: competition.maxBeersPerTable,
      tableBeerSpread: competition.tableBeerSpread,
    });
    if (problems.length > 0) {
      showProblem('Move Not Allowed', 'Schedule is not valid.', problems);
      return false;
    }
    store.applySchedule(competitionId, tables);
    $q.notify({ type: 'positive', message: `Beer moved to ${to.tableName}`, timeout: 1500 });
    return true;
  }

  return {
    rescheduling,
    reschedule,
    moveBeer,
    showError,
    errorTitle,
    errorMessage: errorMessageText,
    errorDiagnostics,
  };
}
