/**
 * Generating schedules and validating manual moves, shared by the Entries and Schedule pages.
 * Problems are kept per competition and shown inline on the page, never in a pop-up.
 */
import { reactive, ref } from 'vue';
import { useDataStore } from 'src/stores/data';
import { requestSchedule } from 'src/scheduling/client';
import { validateSchedule } from 'src/scheduling/validate';
import type { TableAssignment } from 'src/scheduling/types';
import { JUDGES_PER_TABLE } from 'src/model/types';
import { errorMessage } from 'src/utils/format';
import { say } from './status';

export interface Problem {
  head: string;
  details: string[];
  at: Date;
  /** For "not enough judges": the smallest max-per-table that would work with the judges available. */
  suggestMaxPerTable?: number;
}

/** Last failed run per competition (cleared by a successful run). Not persisted. */
export const scheduleProblems = reactive(new Map<string, Problem>());
/** Last rejected manual move per competition. */
export const moveProblems = reactive(new Map<string, Problem>());
export const rescheduling = ref(false);

export function useScheduling() {
  const store = useDataStore();

  async function reschedule(competitionId: string) {
    if (!competitionId || rescheduling.value) return;
    rescheduling.value = true;
    moveProblems.delete(competitionId);
    try {
      const request = store.scheduleRequestFor(competitionId);
      const response = await requestSchedule(request);
      if (!response.success) {
        const judges = request.people.filter((p) => p.isJudge).length;
        const tables = Math.floor(judges / JUDGES_PER_TABLE);
        const suggest =
          response.message?.startsWith('Not enough judges') && tables > 0
            ? Math.ceil(request.beers.length / tables)
            : undefined;
        scheduleProblems.set(competitionId, {
          head: response.message ?? 'Could not generate a valid schedule.',
          details: response.diagnostics,
          at: new Date(),
          suggestMaxPerTable: suggest,
        });
        return;
      }
      scheduleProblems.delete(competitionId);
      store.applySchedule(competitionId, response.tables, true);
      say(response.message ?? 'Schedule created', 'good');
    } catch (e) {
      scheduleProblems.set(competitionId, { head: `The solver failed: ${errorMessage(e)}`, details: [], at: new Date() });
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

    // An entry added after scheduling is not on any table yet; it can be placed directly.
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
      moveProblems.set(competitionId, {
        head: `Can't move #${stored.number} ${stored.name} to ${to.tableName}: the schedule would break the rules.`,
        details: problems,
        at: new Date(),
      });
      return false;
    }
    moveProblems.delete(competitionId);
    store.applySchedule(competitionId, tables);
    say(`#${stored.number} moved to ${to.tableName}`, 'good');
    return true;
  }

  return { rescheduling, reschedule, moveBeer };
}
