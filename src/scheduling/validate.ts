import { JUDGES_PER_TABLE } from 'src/model/types';
import type { TableAssignment } from './types';

export interface ValidateOptions {
  maxBeersPerTable: number;
  tableBeerSpread: number;
  /** When given, also check that each of these beers is placed exactly once. */
  allBeerIds?: string[];
}

/**
 * Checks a schedule against the hard rules. Returns a list of problems (empty when valid).
 * Used for manual edits (port of ScheduleResource.validateAndSave) and as a safety check
 * on every solver result.
 */
export function validateSchedule(tables: TableAssignment[], opts: ValidateOptions): string[] {
  const { maxBeersPerTable, tableBeerSpread } = opts;
  const errors: string[] = [];

  for (const table of tables) {
    if (table.judges.length !== JUDGES_PER_TABLE) {
      errors.push(`${table.tableName} has ${table.judges.length} judge(s) — expected ${JUDGES_PER_TABLE}.`);
    }
    if (table.beers.length === 0) {
      errors.push(`${table.tableName} has no beers.`);
    } else if (table.beers.length > maxBeersPerTable) {
      errors.push(`${table.tableName} has ${table.beers.length} beers — max is ${maxBeersPerTable}.`);
    }
    const judgeIds = new Set(table.judges.map((j) => j.personId));
    for (const beer of table.beers) {
      if (judgeIds.has(beer.brewerId)) {
        const judgeName = table.judges.find((j) => j.personId === beer.brewerId)?.name ?? beer.brewerId;
        errors.push(`${table.tableName}: ${judgeName} cannot judge their own beer "${beer.name}".`);
      }
    }
  }

  if (tables.length > 1) {
    const counts = tables.map((t) => t.beers.length);
    const spread = Math.max(...counts) - Math.min(...counts);
    if (spread > tableBeerSpread) {
      const summary = tables.map((t) => `${t.tableName}: ${t.beers.length}`).join(', ');
      errors.push(`Beer counts are too unbalanced (${summary}). Max allowed spread is ${tableBeerSpread}.`);
    }
  }

  const seatedJudges = new Map<string, number>();
  for (const t of tables) for (const j of t.judges) seatedJudges.set(j.personId, (seatedJudges.get(j.personId) ?? 0) + 1);
  for (const t of tables) {
    for (const j of t.judges) {
      if ((seatedJudges.get(j.personId) ?? 0) > 1) {
        errors.push(`${j.name} is seated at more than one table.`);
        seatedJudges.set(j.personId, 0); // report once
      }
    }
  }

  if (opts.allBeerIds) {
    const placed = new Map<string, number>();
    for (const t of tables) for (const b of t.beers) placed.set(b.beerId, (placed.get(b.beerId) ?? 0) + 1);
    const missing = opts.allBeerIds.filter((id) => !placed.has(id)).length;
    const duplicated = [...placed.values()].filter((n) => n > 1).length;
    if (missing > 0) errors.push(`${missing} beer(s) are not placed at any table.`);
    if (duplicated > 0) errors.push(`${duplicated} beer(s) are placed at more than one table.`);
  }

  return errors;
}
