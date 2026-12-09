import { bjcpDeviation, buildModel, diagnose, extractTables, precheck, styleStats, toLp, type BuildOptions } from './model';
import { validateSchedule } from './validate';
import type { ScheduleRequest, ScheduleResponse, TableAssignment } from './types';

/** The part of the highs-js API this module uses. */
export interface HighsSolution {
  Status: string;
  Columns: Record<string, { Primal?: number }>;
  ObjectiveValue?: number;
}
type Options = Record<string, string | number | boolean>;

/** The persistent-model API of highs-js (1.10+), used to warm-start the second stage. */
export interface HighsModelLike {
  options: { set(values: Options): unknown };
  getColByName(name: string): number;
  setSolution(start: { indices: number[]; values: number[] }): unknown;
  run(): unknown;
  getSolution(): { colValue: ArrayLike<number> };
  dispose(): void;
}

export interface HighsLike {
  solve(lp: string, options?: Options): HighsSolution;
  createModel?(source: { format: 'lp'; data: string }): HighsModelLike;
}

const DEFAULT_TIME_LIMIT_SECONDS = 30;
/** Upper limit for the colour/strength polishing stage when grouping by category. */
const COLOUR_STAGE_SECONDS = 6;

/**
 * Builds and solves the schedule. Pure apart from the solver call, so it runs the same
 * in the Web Worker and in the Node test suite.
 *
 * With groupByCategory the solve has two stages: (1) judge balance and fewest category
 * splits, which HiGHS solves to optimality quickly; (2) with those fixed, the smallest
 * colour/strength ranges within a short time budget. Stage 2 only ever replaces the stage 1
 * schedule with a better one.
 */
export function solveSchedule(
  req: ScheduleRequest,
  highs: HighsLike,
  newTableId: () => string = () => crypto.randomUUID()
): ScheduleResponse {
  const pre = precheck(req);
  if (!pre.ok) return pre.response;
  const { judges, numTables } = pre;
  const started = Date.now();
  const budget = req.timeLimitSeconds ?? DEFAULT_TIME_LIMIT_SECONDS;
  const allBeerIds = req.beers.map((b) => b.beerId);
  const validate = (tables: TableAssignment[]) =>
    validateSchedule(tables, { maxBeersPerTable: req.maxBeersPerTable, tableBeerSpread: req.tableBeerSpread, allBeerIds });

  const options = (timeLimit: number): Options => ({ time_limit: Math.max(1, timeLimit), output_flag: false });

  const run = (opts: BuildOptions, timeLimit: number) => {
    const solution = highs.solve(toLp(buildModel(req, judges, numTables, opts)), options(timeLimit));
    const value = (name: string) => solution.Columns[name]?.Primal ?? 0;
    const tables = extractTables(req, judges, numTables, value, newTableId);
    const values = Object.fromEntries(Object.entries(solution.Columns).map(([k, c]) => [k, c.Primal ?? 0]));
    return { status: solution.Status, tables, values };
  };

  /**
   * Runs a model starting from a known solution, so the solver spends its time improving it
   * rather than finding a valid schedule again. Returns null if this highs-js build has no
   * persistent API, or if no solution came back.
   */
  const runFrom = (opts: BuildOptions, timeLimit: number, start: Record<string, number>) => {
    if (!highs.createModel) return null;
    const model = highs.createModel({ format: 'lp', data: toLp(buildModel(req, judges, numTables, opts)) });
    try {
      model.options.set(options(timeLimit));
      const index = new Map<string, number>();
      const col = (name: string) => {
        if (!index.has(name)) {
          let j = -1;
          try {
            j = model.getColByName(name);
          } catch {
            // not a column of this model
          }
          index.set(name, j);
        }
        return index.get(name)!;
      };
      const indices: number[] = [];
      const values: number[] = [];
      for (const [name, v] of Object.entries(start)) {
        const j = col(name);
        if (j >= 0) {
          indices.push(j);
          values.push(Math.round(v));
        }
      }
      model.setSolution({ indices, values });
      model.run();
      const x = model.getSolution().colValue; // throws if there is no solution
      return extractTables(req, judges, numTables, (name) => (col(name) >= 0 ? x[col(name)] : 0), newTableId);
    } catch {
      return null;
    } finally {
      model.dispose();
    }
  };

  const infeasible = (): ScheduleResponse => ({
    tables: [],
    success: false,
    message: 'Could not find a valid schedule. Check diagnostics for likely causes.',
    diagnostics: diagnose(req, judges, numTables),
  });

  // Stage 1 (the only stage in variety mode)
  const first = run(req.groupByCategory ? { stage: 'groups' } : {}, budget);
  if (/infeasible/i.test(first.status)) return infeasible();

  // Never trust a result blindly: a time-limited run may return no usable solution.
  const problems = validate(first.tables);
  if (problems.length > 0) {
    if (first.status === 'Optimal') {
      // Should not happen; surface it rather than saving a broken schedule.
      return { tables: [], success: false, message: 'The solver returned an inconsistent schedule.', diagnostics: problems };
    }
    const timed = /time limit/i.test(first.status);
    return {
      ...infeasible(),
      message: timed
        ? 'No valid schedule was found within the time limit. Check diagnostics for likely causes.'
        : `The solver stopped without a valid schedule (${first.status}).`,
    };
  }

  let tables = first.tables;

  // Stage 2: improve the colour/strength mix where categories have to share tables.
  if (req.groupByCategory) {
    const before = styleStats(tables);
    const remaining = budget - (Date.now() - started) / 1000;
    if (before.colourRange > 0 && remaining >= 1) {
      const opts: BuildOptions = { stage: 'colour', maxGroupPairs: before.groupPairs, maxBjcpDeviation: bjcpDeviation(tables) };
      const limit = Math.min(COLOUR_STAGE_SECONDS, remaining);
      const candidate = runFrom(opts, limit, first.values) ?? run(opts, limit).tables;
      if (validate(candidate).length === 0 && bjcpDeviation(candidate) <= bjcpDeviation(tables)) {
        const after = styleStats(candidate);
        if (after.groupPairs <= before.groupPairs && after.colourRange < before.colourRange) tables = candidate;
      }
    }
  }

  const note = first.status === 'Optimal' ? '' : ' (best found within the time limit)';
  let styleNote = '';
  if (req.groupByCategory) {
    const { split } = styleStats(tables);
    styleNote =
      split.length === 0
        ? ' Every AABC category is on a single table.'
        : ` ${split.length} AABC categor${split.length === 1 ? 'y is' : 'ies are'} split across tables: ${split.join(', ')}.`;
  }
  return {
    tables,
    success: true,
    message: `Schedule created successfully with ${tables.length} tables${note}.${styleNote}`,
    diagnostics: [],
  };
}
