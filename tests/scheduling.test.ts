import { describe, it, expect } from 'vitest';
import highsLoader from 'highs';
import { solveSchedule, type HighsLike } from 'src/scheduling/solve';
import { validateSchedule } from 'src/scheduling/validate';
import type { ScheduleRequest, ScheduleResponse, TableAssignment } from 'src/scheduling/types';
import { aabcCategoryFor } from 'src/data/aabc';
import * as fx from './fixtures';

async function solve(req: ScheduleRequest): Promise<ScheduleResponse> {
  // A fresh instance per solve, as in the worker.
  const highs = (await highsLoader()) as unknown as HighsLike;
  return solveSchedule(req, highs);
}

function expectValid(req: ScheduleRequest, res: ScheduleResponse) {
  expect(res.success, res.message).toBe(true);
  const problems = validateSchedule(res.tables, {
    maxBeersPerTable: req.maxBeersPerTable,
    tableBeerSpread: req.tableBeerSpread,
    allBeerIds: req.beers.map((b) => b.beerId),
  });
  expect(problems).toEqual([]);
}

describe('solveSchedule', () => {
  it('schedules the sample competition (port of the Kotlin test)', async () => {
    const req = fx.sampleCompetition(8);
    const res = await solve(req);
    expectValid(req, res);
    expect(res.tables).toHaveLength(4);
    for (const t of res.tables) {
      expect(t.judges).toHaveLength(2);
      expect(t.beers.length).toBeLessThanOrEqual(8);
      const judgeIds = new Set(t.judges.map((j) => j.personId));
      for (const b of t.beers) expect(judgeIds.has(b.brewerId)).toBe(false);
    }
  });

  it('reports not enough judges for the sample competition at 6 beers per table', async () => {
    // 30 beers / 6 = 5 tables = 10 judges, but there are only 8.
    const res = await solve(fx.sampleCompetition(6));
    expect(res.success).toBe(false);
    expect(res.message).toContain('Not enough judges');
  });

  it('fails with insufficient judges for beer count', async () => {
    const res = await solve(fx.tooFewJudgesForBeers());
    expect(res.success).toBe(false);
    expect(res.message).toContain('Not enough judges');
  });

  it('fails with fewer than two judges', async () => {
    const res = await solve(fx.oneJudgeOnly());
    expect(res.success).toBe(false);
    expect(res.message).toContain('2 judges');
  });

  it('fails with no beers', async () => {
    const res = await solve(fx.noBeers());
    expect(res.success).toBe(false);
    expect(res.message).toContain('No beers');
  });

  it('explains an infeasible judge/brewer conflict', async () => {
    const res = await solve(fx.judgeOwnsBeerAtOnlyTable());
    expect(res.success).toBe(false);
    expect(res.diagnostics.some((d) => d.startsWith('CONFLICT: Alice'))).toBe(true);
  });

  it('puts one BJCP judge at each table when possible', async () => {
    const req = fx.bjcpBalance();
    const res = await solve(req);
    expectValid(req, res);
    for (const t of res.tables) expect(t.judges.filter((j) => j.isBjcp)).toHaveLength(1);
  });

  it('enforces the beer spread between tables', async () => {
    expect((await solve(fx.spread(0))).success).toBe(false);
    const req = fx.spread(1);
    const res = await solve(req);
    expectValid(req, res);
    expect(res.tables.map((t) => t.beers.length).sort()).toEqual([4, 4, 5]);
  });

  it('solves a 100-beer competition quickly', async () => {
    const req = fx.large();
    const started = Date.now();
    const res = await solve(req);
    expectValid(req, res);
    expect(res.tables).toHaveLength(17);
    expect(Date.now() - started).toBeLessThan(20000);
  });
});

/** AABC category number -> count, for one table. */
function categoryCounts(t: TableAssignment): Map<number, number> {
  const m = new Map<number, number>();
  for (const b of t.beers) {
    const no = aabcCategoryFor(b.bjcpClass)!.no;
    m.set(no, (m.get(no) ?? 0) + 1);
  }
  return m;
}

describe('AABC categories', () => {
  it('maps every style the app offers', async () => {
    const { bjcpStyles } = await import('src/data/bjcp');
    expect(bjcpStyles.filter((s) => !aabcCategoryFor(s.code)).map((s) => s.code)).toEqual([]);
  });

  it('keeps each category on one table when grouping', async () => {
    const req = fx.fourCategories(true);
    const res = await solve(req);
    expectValid(req, res);
    for (const t of res.tables) expect(categoryCounts(t).size).toBe(1);
    expect(res.message).toContain('Every AABC category is on a single table');
  });

  it('mixes categories at each table when not grouping', async () => {
    const req = fx.fourCategories(false);
    const res = await solve(req);
    expectValid(req, res);
    for (const t of res.tables) {
      expect(categoryCounts(t).size).toBeGreaterThanOrEqual(3);
      expect(Math.max(...categoryCounts(t).values())).toBeLessThanOrEqual(3);
    }
  });

  it('puts small categories of similar colour/strength together', async () => {
    const req = fx.mixedStrengths();
    const res = await solve(req);
    expectValid(req, res);
    const tableSets = res.tables.map((t) => [...categoryCounts(t).keys()].sort((a, b) => a - b).join(','));
    expect(tableSets.sort()).toEqual(['1,2', '11,12']);
  });

  it('splits a category rather than fail when the brewer rule requires it', async () => {
    const req = fx.groupingConflictsWithBrewers();
    const res = await solve(req);
    expectValid(req, res);
    expect(res.message).toContain('split across tables');
  });

  it('groups a 100-beer competition within the time budget', async () => {
    const req = fx.largeVaried(true);
    const started = Date.now();
    const res = await solve(req);
    expectValid(req, res);
    expect(Date.now() - started).toBeLessThan(25000);
  });
});

describe('validateSchedule', () => {
  const judge = (id: string, isBjcp = false) => ({ personId: id, name: id, isBjcp });
  const beer = (id: string, brewerId: string) => ({
    beerId: id,
    name: id,
    bjcpClass: '1A',
    number: 1,
    brewerId,
    brewerName: brewerId,
  });
  const table = (name: string, judges: string[], beers: [string, string][]): TableAssignment => ({
    tableId: name,
    tableName: name,
    judges: judges.map((j) => judge(j)),
    beers: beers.map(([b, brewer]) => beer(b, brewer)),
  });
  const opts = { maxBeersPerTable: 3, tableBeerSpread: 1 };

  it('accepts a valid schedule', () => {
    const tables = [table('T1', ['a', 'b'], [['x', 'z']]), table('T2', ['c', 'd'], [['y', 'z']])];
    expect(validateSchedule(tables, opts)).toEqual([]);
  });

  it('flags a judge judging their own beer', () => {
    const tables = [table('T1', ['a', 'b'], [['x', 'a']])];
    expect(validateSchedule(tables, opts)).toEqual(['T1: a cannot judge their own beer "x".']);
  });

  it('flags too many beers, an empty table and imbalance', () => {
    const tables = [
      table('T1', ['a', 'b'], [['w', 'z'], ['x', 'z'], ['y', 'z'], ['v', 'z']]),
      table('T2', ['c', 'd'], []),
    ];
    const errors = validateSchedule(tables, opts);
    expect(errors).toContain('T1 has 4 beers — max is 3.');
    expect(errors).toContain('T2 has no beers.');
    expect(errors.some((e) => e.startsWith('Beer counts are too unbalanced'))).toBe(true);
  });
});
