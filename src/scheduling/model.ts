/**
 * The scheduling model, written as a mixed-integer linear program (MILP).
 *
 * This is a port of the OR-Tools CP-SAT model in the original Kotlin SchedulingService.
 * Every constraint there is linear, so the same model is solved here with HiGHS.
 *
 * Variables
 *   b{i}_{t}  binary  beer i is at table t
 *   j{k}_{t}  binary  judge k sits at table t
 *   mn, mx    cont.   lower / upper envelope of beers per table (load balancing)
 *   d{t}      cont.   |BJCP judges at table t - 1|  (objective)
 *
 * Constraints
 *   1. every beer at exactly one table
 *   2. every judge at no more than one table
 *   3. exactly JUDGES_PER_TABLE judges per table
 *   4. 1 <= beers per table <= maxBeersPerTable
 *   5. a judge never sits at a table holding a beer they brewed
 *   6. max beers per table - min beers per table <= tableBeerSpread
 * Objective (in strict priority order)
 *   1. minimise the total deviation from one BJCP judge per table
 *   2. style preference, depending on req.groupByCategory (see src/data/aabc.ts):
 *      grouping - keep each AABC category on as few tables as possible (y{g}_{t}),
 *                 then minimise each table's colour/strength range (rhi{t} - rlo{t}).
 *                 Solved in two stages, see BuildOptions and solve.ts.
 *      variety  - minimise repeats of a category at the same table (z{g}_{t})
 *   Style preferences are objective terms only, so they never make a schedule infeasible.
 */
import { JUDGES_PER_TABLE } from 'src/model/types';
import { aabcCategoryFor, MAX_INTENSITY } from 'src/data/aabc';
import type {
  BeerAssignment,
  JudgeAssignment,
  ScheduleBeer,
  SchedulePerson,
  ScheduleRequest,
  ScheduleResponse,
  TableAssignment,
} from './types';

export interface Term {
  v: string;
  c: number;
}

export interface Constraint {
  name: string;
  terms: Term[];
  sense: '<=' | '>=' | '=';
  rhs: number;
}

export interface MilpModel {
  objective: Term[];
  constraints: Constraint[];
  binaries: string[];
  /** Continuous variables with explicit bounds (others default to [0, +inf)). */
  bounds: { v: string; lo: number; hi: number }[];
}

export const beerVar = (i: number, t: number) => `b${i}_${t}`;
export const judgeVar = (k: number, t: number) => `j${k}_${t}`;

export type PrecheckResult =
  | { ok: true; judges: SchedulePerson[]; numTables: number }
  | { ok: false; response: ScheduleResponse };

function fail(message: string): PrecheckResult {
  return { ok: false, response: { tables: [], success: false, message, diagnostics: [] } };
}

/** Quick checks that give a clear message before the solver is involved. Same wording as the Kotlin service. */
export function precheck(req: ScheduleRequest): PrecheckResult {
  const { beers, people, maxBeersPerTable } = req;
  const judges = people.filter((p) => p.isJudge);

  if (people.length === 0) {
    return fail(
      'No officials are assigned to this competition. Add officials on the Competitions page before scheduling.'
    );
  }
  if (judges.length === 0) {
    return fail(
      `None of the ${people.length} competition official(s) are marked as judges ` +
        `(${people.map((p) => p.name).join(', ')}). ` +
        `Mark at least ${JUDGES_PER_TABLE} as judges on the People page.`
    );
  }
  if (judges.length < JUDGES_PER_TABLE) {
    return fail(
      `Only ${judges.length} judge(s) assigned. Need at least ${JUDGES_PER_TABLE} judges to form a table.`
    );
  }
  if (beers.length === 0) {
    return fail('No beers are registered for this competition.');
  }
  if (!Number.isInteger(maxBeersPerTable) || maxBeersPerTable < 1) {
    return fail('Max beers per table must be a whole number of at least 1. Check the competition settings.');
  }
  if (!Number.isInteger(req.tableBeerSpread) || req.tableBeerSpread < 0) {
    return fail('Table beer spread must be a whole number of 0 or more. Check the competition settings.');
  }

  const tablesForBeers = Math.ceil(beers.length / maxBeersPerTable);
  const tablesFromJudges = Math.floor(judges.length / JUDGES_PER_TABLE);
  if (tablesFromJudges < tablesForBeers) {
    const judgesNeeded = tablesForBeers * JUDGES_PER_TABLE;
    return fail(
      `Not enough judges: ${judges.length} judge(s) can staff ${tablesFromJudges} table(s), ` +
        `but ${beers.length} beer(s) require ${tablesForBeers} table(s) ` +
        `(max ${maxBeersPerTable} beers/table). Add ${judgesNeeded - judges.length} more judge(s).`
    );
  }

  // Use the minimum number of tables the beers need.
  return { ok: true, judges, numTables: tablesForBeers };
}

/**
 * How the objective is built when grouping by category (see solve.ts):
 *  - 'groups': BJCP balance, then fewest category/table pairs. Solves fast and to optimality.
 *  - 'colour': keeps the 'groups' result as limits and minimises the colour/strength ranges.
 * Variety mode (groupByCategory false) always uses a single stage.
 */
export interface BuildOptions {
  stage?: 'groups' | 'colour';
  /** 'colour' stage only: keep the number of category/table pairs at or below this. */
  maxGroupPairs?: number;
  /** 'colour' stage only: keep the total BJCP deviation at or below this. */
  maxBjcpDeviation?: number;
}

export function buildModel(
  req: ScheduleRequest,
  judges: SchedulePerson[],
  numTables: number,
  opts: BuildOptions = {}
): MilpModel {
  const { beers, maxBeersPerTable, tableBeerSpread } = req;
  const colourStage = !!req.groupByCategory && opts.stage === 'colour';
  const constraints: Constraint[] = [];
  const binaries: string[] = [];
  const bounds: MilpModel['bounds'] = [];
  const tables = [...Array(numTables).keys()];

  beers.forEach((_, i) => tables.forEach((t) => binaries.push(beerVar(i, t))));
  judges.forEach((_, k) => tables.forEach((t) => binaries.push(judgeVar(k, t))));

  // 1. Each beer at exactly one table
  beers.forEach((_, i) =>
    constraints.push({ name: `beer_once_${i}`, terms: tables.map((t) => ({ v: beerVar(i, t), c: 1 })), sense: '=', rhs: 1 })
  );

  // 2. Each judge at no more than one table (allows spare judges)
  judges.forEach((_, k) =>
    constraints.push({
      name: `judge_once_${k}`,
      terms: tables.map((t) => ({ v: judgeVar(k, t), c: 1 })),
      sense: '<=',
      rhs: 1,
    })
  );

  for (const t of tables) {
    // 3. Exactly JUDGES_PER_TABLE judges per table
    constraints.push({
      name: `judges_at_${t}`,
      terms: judges.map((_, k) => ({ v: judgeVar(k, t), c: 1 })),
      sense: '=',
      rhs: JUDGES_PER_TABLE,
    });
    // 4. Between 1 and maxBeersPerTable beers per table
    const beerTerms = beers.map((_, i) => ({ v: beerVar(i, t), c: 1 }));
    constraints.push({ name: `beers_min_${t}`, terms: beerTerms, sense: '>=', rhs: 1 });
    constraints.push({ name: `beers_max_${t}`, terms: beerTerms, sense: '<=', rhs: maxBeersPerTable });
  }

  // 5. A judge cannot judge a beer they brewed
  beers.forEach((beer, i) => {
    const k = judges.findIndex((j) => j.personId === beer.brewerId);
    if (k < 0) return;
    for (const t of tables) {
      constraints.push({
        name: `own_beer_${i}_${t}`,
        terms: [
          { v: beerVar(i, t), c: 1 },
          { v: judgeVar(k, t), c: 1 },
        ],
        sense: '<=',
        rhs: 1,
      });
    }
  });

  // 6. Load balancing: mn <= beers(t) <= mx for every table, and mx - mn <= spread
  if (numTables > 1) {
    bounds.push({ v: 'mn', lo: 0, hi: maxBeersPerTable }, { v: 'mx', lo: 0, hi: maxBeersPerTable });
    for (const t of tables) {
      const beerTerms = beers.map((_, i) => ({ v: beerVar(i, t), c: 1 }));
      constraints.push({ name: `env_lo_${t}`, terms: [...beerTerms, { v: 'mn', c: -1 }], sense: '>=', rhs: 0 });
      constraints.push({ name: `env_hi_${t}`, terms: [...beerTerms, { v: 'mx', c: -1 }], sense: '<=', rhs: 0 });
    }
    constraints.push({
      name: 'spread',
      terms: [
        { v: 'mx', c: 1 },
        { v: 'mn', c: -1 },
      ],
      sense: '<=',
      rhs: tableBeerSpread,
    });
  }

  // Symmetry breaking (no effect on which schedules are possible): tables are interchangeable,
  // so number them by their lowest-indexed beer. Beer i may then only sit at tables 0..i.
  beers.forEach((_, i) => {
    if (i + 1 >= numTables) return;
    constraints.push({
      name: `sym_${i}`,
      terms: tables.slice(i + 1).map((t) => ({ v: beerVar(i, t), c: 1 })),
      sense: '=',
      rhs: 0,
    });
  });

  // ----- Soft style preferences (objective only, so they can never make the model infeasible) -----
  const styleObjective: Term[] = [];
  const groups = categoryGroups(beers);
  // Largest value the style objective can take; used to keep the BJCP preference on top.
  let styleMax = 0;

  if (req.groupByCategory) {
    // y{g}_{t} = 1 if any beer of category g is at table t. Minimising the y's keeps each
    // category on as few tables as possible. y >= b (b is 0/1) and minimisation make y 0/1
    // at the optimum, so it can be a continuous variable, which keeps the search small.
    groups.forEach((g, gi) => {
      for (const t of tables) {
        bounds.push({ v: groupVar(gi, t), lo: 0, hi: 1 });
        for (const i of g.members) {
          constraints.push({
            name: `grp_${i}_${t}`,
            terms: [
              { v: beerVar(i, t), c: 1 },
              { v: groupVar(gi, t), c: -1 },
            ],
            sense: '<=',
            rhs: 0,
          });
        }
        // Valid tightening for the solver's bounds (no effect on which schedules are allowed):
        // a table holds at most maxBeersPerTable beers of a category that is present there.
        constraints.push({
          name: `grpcap_${gi}_${t}`,
          terms: [...g.members.map((i) => ({ v: beerVar(i, t), c: 1 })), { v: groupVar(gi, t), c: -maxBeersPerTable }],
          sense: '<=',
          rhs: 0,
        });
      }
      // ...so a category needs at least ceil(size / maxBeersPerTable) tables.
      constraints.push({
        name: `grpmin_${gi}`,
        terms: tables.map((t) => ({ v: groupVar(gi, t), c: 1 })),
        sense: '>=',
        rhs: Math.ceil(g.members.length / maxBeersPerTable),
      });
    });

    // Colour/strength range of the categories present at each table: rhi_t - rlo_t.
    // Only in the 'colour' stage: proving these ranges optimal is slow, so it is done last
    // with the category split and judge balance already fixed.
    for (const t of colourStage ? tables : []) {
      const hi = `rhi${t}`;
      const lo = `rlo${t}`;
      bounds.push({ v: hi, lo: 0, hi: MAX_INTENSITY }, { v: lo, lo: 0, hi: MAX_INTENSITY });
      groups.forEach((g, gi) => {
        // hi >= intensity when the category is present
        constraints.push({
          name: `rh_${gi}_${t}`,
          terms: [
            { v: hi, c: 1 },
            { v: groupVar(gi, t), c: -g.intensity },
          ],
          sense: '>=',
          rhs: 0,
        });
        // lo <= intensity when present:  lo + MAX*y <= intensity + MAX
        constraints.push({
          name: `rl_${gi}_${t}`,
          terms: [
            { v: lo, c: 1 },
            { v: groupVar(gi, t), c: MAX_INTENSITY },
          ],
          sense: '<=',
          rhs: g.intensity + MAX_INTENSITY,
        });
      });
    }

    const pairTerms = groups.flatMap((_, gi) => tables.map((t) => ({ v: groupVar(gi, t), c: 1 })));
    if (colourStage) {
      // Keep the stage-1 result, then minimise the colour/strength ranges.
      if (opts.maxGroupPairs !== undefined) {
        constraints.push({ name: 'keep_pairs', terms: pairTerms, sense: '<=', rhs: opts.maxGroupPairs });
      }
      for (const t of tables) styleObjective.push({ v: `rhi${t}`, c: 1 }, { v: `rlo${t}`, c: -1 });
      styleMax = MAX_INTENSITY * numTables;
    } else {
      // Fewest category/table pairs.
      styleObjective.push(...pairTerms);
      styleMax = groups.length * numTables;
    }
  } else {
    // Variety: penalise every extra beer of the same category at one table.
    // z{g}_{t} >= (beers of g at t) - 1
    groups.forEach((g, gi) => {
      if (g.members.length < 2) return;
      for (const t of tables) {
        const z = `z${gi}_${t}`;
        bounds.push({ v: z, lo: 0, hi: g.members.length });
        constraints.push({
          name: `dup_${gi}_${t}`,
          terms: [...g.members.map((i) => ({ v: beerVar(i, t), c: 1 })), { v: z, c: -1 }],
          sense: '<=',
          rhs: 1,
        });
        styleObjective.push({ v: z, c: 1 });
      }
    });
    styleMax = beers.length;
  }

  // Objective: prefer exactly one BJCP judge per table. d_t >= |bjcp(t) - 1|
  // Weighted above every style preference, so the judge balance is never traded for styles.
  const wBjcp = styleMax + 1;
  const objective: Term[] = [...styleObjective];
  const bjcpIdx = judges.map((j, k) => (j.isBjcp ? k : -1)).filter((k) => k >= 0);
  if (bjcpIdx.length > 0) {
    if (colourStage && opts.maxBjcpDeviation !== undefined) {
      constraints.push({
        name: 'keep_bjcp',
        terms: tables.map((t) => ({ v: `d${t}`, c: 1 })),
        sense: '<=',
        rhs: opts.maxBjcpDeviation,
      });
    }
    for (const t of tables) {
      const d = `d${t}`;
      const bjcpTerms = bjcpIdx.map((k) => ({ v: judgeVar(k, t), c: 1 }));
      bounds.push({ v: d, lo: 0, hi: JUDGES_PER_TABLE });
      // d - bjcp >= -1   (d >= bjcp - 1)
      constraints.push({ name: `dev_a_${t}`, terms: [{ v: d, c: 1 }, ...bjcpTerms.map((x) => ({ ...x, c: -1 }))], sense: '>=', rhs: -1 });
      // d + bjcp >= 1    (d >= 1 - bjcp)
      constraints.push({ name: `dev_b_${t}`, terms: [{ v: d, c: 1 }, ...bjcpTerms], sense: '>=', rhs: 1 });
      objective.push({ v: d, c: wBjcp });
    }
  }

  return { objective, constraints, binaries, bounds };
}

export const groupVar = (g: number, t: number) => `y${g}_${t}`;

export interface CategoryGroup {
  key: string;
  label: string;
  intensity: number;
  /** Indexes into req.beers */
  members: number[];
}

/** The grouping key, label and colour/strength of a style. Unknown codes form their own group. */
export function categoryOf(bjcpClass: string): { key: string; label: string; intensity: number } {
  const cat = aabcCategoryFor(bjcpClass);
  return cat
    ? { key: `aabc${cat.no}`, label: `${cat.no} ${cat.name}`, intensity: cat.intensity }
    : { key: `style:${bjcpClass}`, label: bjcpClass || 'No style', intensity: MAX_INTENSITY / 2 };
}

/** Groups beers by AABC category. */
export function categoryGroups(beers: ScheduleBeer[]): CategoryGroup[] {
  const byKey = new Map<string, CategoryGroup>();
  beers.forEach((b, i) => {
    const c = categoryOf(b.bjcpClass);
    let g = byKey.get(c.key);
    if (!g) {
      g = { key: c.key, label: c.label, intensity: c.intensity, members: [] };
      byKey.set(c.key, g);
    }
    g.members.push(i);
  });
  return [...byKey.values()];
}

/** Style measures of a finished schedule, used to compare solver results. */
export function styleStats(tables: TableAssignment[]) {
  const tablesByCategory = new Map<string, { label: string; tables: Set<string> }>();
  let groupPairs = 0;
  let colourRange = 0;
  for (const t of tables) {
    const present = new Map(t.beers.map((b) => [categoryOf(b.bjcpClass).key, categoryOf(b.bjcpClass)]));
    groupPairs += present.size;
    const levels = [...present.values()].map((c) => c.intensity);
    if (levels.length) colourRange += Math.max(...levels) - Math.min(...levels);
    for (const [key, c] of present) {
      if (!tablesByCategory.has(key)) tablesByCategory.set(key, { label: c.label, tables: new Set() });
      tablesByCategory.get(key)!.tables.add(t.tableId);
    }
  }
  const split = [...tablesByCategory.values()].filter((x) => x.tables.size > 1).map((x) => x.label);
  return { groupPairs, colourRange, split };
}

/** Total deviation from one BJCP judge per table. */
export function bjcpDeviation(tables: TableAssignment[]): number {
  return tables.reduce((sum, t) => sum + Math.abs(t.judges.filter((j) => j.isBjcp).length - 1), 0);
}

function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(+n.toPrecision(12));
}

function fmtTerms(terms: Term[]): string {
  const parts = terms.map(({ v, c }) => {
    const sign = c < 0 ? '-' : '+';
    const abs = Math.abs(c);
    return abs === 1 ? `${sign} ${v}` : `${sign} ${fmtNum(abs)} ${v}`;
  });
  // Keep lines short; LP format allows an expression to continue on the next line.
  const lines: string[] = [];
  for (let i = 0; i < parts.length; i += 10) lines.push(parts.slice(i, i + 10).join(' '));
  return lines.join('\n   ');
}

/** Writes the model in CPLEX LP format, which HiGHS reads. */
export function toLp(model: MilpModel): string {
  const out: string[] = ['Minimize'];
  // An objective of 0 still needs a term for the parser.
  const obj = model.objective.length > 0 ? fmtTerms(model.objective) : `0 ${model.binaries[0]}`;
  out.push(` obj: ${obj}`);
  out.push('Subject To');
  for (const c of model.constraints) {
    out.push(` ${c.name}: ${fmtTerms(c.terms)} ${c.sense} ${fmtNum(c.rhs)}`);
  }
  if (model.bounds.length > 0) {
    out.push('Bounds');
    for (const b of model.bounds) out.push(` ${fmtNum(b.lo)} <= ${b.v} <= ${fmtNum(b.hi)}`);
  }
  out.push('Binary');
  for (let i = 0; i < model.binaries.length; i += 20) out.push(' ' + model.binaries.slice(i, i + 20).join(' '));
  out.push('End');
  return out.join('\n') + '\n';
}

/** Turns solver values back into tables. `value(name)` returns a variable's solved value. */
export function extractTables(
  req: ScheduleRequest,
  judges: SchedulePerson[],
  numTables: number,
  value: (name: string) => number,
  newTableId: () => string
): TableAssignment[] {
  const nameOf = new Map(req.people.map((p) => [p.personId, p.name]));
  return [...Array(numTables).keys()].map((t) => {
    const tableJudges: JudgeAssignment[] = judges
      .filter((_, k) => value(judgeVar(k, t)) > 0.5)
      .map((j) => ({ personId: j.personId, name: j.name, isBjcp: j.isBjcp }));
    const tableBeers: BeerAssignment[] = req.beers
      .filter((_, i) => value(beerVar(i, t)) > 0.5)
      .map((b: ScheduleBeer) => ({
        beerId: b.beerId,
        name: b.name,
        bjcpClass: b.bjcpClass,
        number: b.number,
        brewerId: b.brewerId,
        brewerName: nameOf.get(b.brewerId) ?? 'Unknown',
      }));
    return { tableId: newTableId(), tableName: `Table ${t + 1}`, judges: tableJudges, beers: tableBeers };
  });
}

/** Human-readable reasons a schedule might be impossible. Port of SchedulingService.diagnose. */
export function diagnose(req: ScheduleRequest, judges: SchedulePerson[], numTables: number): string[] {
  const { beers, maxBeersPerTable, tableBeerSpread } = req;
  const issues: string[] = [];

  const brewerJudges = judges
    .map((judge) => ({ judge, theirBeers: beers.filter((b) => b.brewerId === judge.personId) }))
    .filter((x) => x.theirBeers.length > 0);

  for (const { judge, theirBeers } of brewerJudges) {
    const maxBeersElsewhere = (numTables - 1) * maxBeersPerTable;
    const beerNames = theirBeers.map((b) => `"${b.name}"`).join(', ');
    if (theirBeers.length > maxBeersElsewhere) {
      issues.push(
        `CONFLICT: ${judge.name} is both a judge and a brewer with ${theirBeers.length} beer(s) (${beerNames}). ` +
          `With ${numTables} table(s) and max ${maxBeersPerTable} beers per table, their beers can only be placed ` +
          `across ${numTables - 1} other table(s) (capacity: ${maxBeersElsewhere}), but they have ${theirBeers.length}. ` +
          'Fix: add more judges to allow more tables, reduce their entries, or remove them as a judge.'
      );
    } else {
      issues.push(
        `NOTE: ${judge.name} is both a judge and brewer with ${theirBeers.length} beer(s) (${beerNames}). ` +
          'Their beer(s) must be placed at a table they are not judging.'
      );
    }
  }

  const bjcpCount = judges.filter((j) => j.isBjcp).length;
  if (bjcpCount === 0) {
    issues.push('NOTE: No BJCP-certified judges are assigned. Ideally each table has at least 1 BJCP judge.');
  } else if (bjcpCount < numTables) {
    issues.push(
      `NOTE: Only ${bjcpCount} BJCP judge(s) for ${numTables} tables — ${numTables - bjcpCount} table(s) will have no BJCP judge.`
    );
  }

  if (brewerJudges.length > 0) {
    issues.push(
      `NOTE: The load-balancing constraint (tables within ${tableBeerSpread} beers of each other) combined with ` +
        'self-judging exclusions may be causing the conflict. ' +
        'If removing brewer-judges does not help, consider relaxing the constraints.'
    );
  }

  issues.push(
    `Summary: ${beers.length} beer(s), ${numTables} table(s), ${judges.length} judge(s) ` +
      `(${bjcpCount} BJCP), ${brewerJudges.length} judge(s) also entered beer(s).`
  );
  return issues;
}
