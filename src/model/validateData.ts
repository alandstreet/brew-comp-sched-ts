import {
  AppData,
  DATA_FORMAT,
  DATA_VERSION,
  DEFAULT_MAX_BEERS_PER_TABLE,
  DEFAULT_TABLE_BEER_SPREAD,
} from './types';

/**
 * Parses and checks data loaded from a file or from browser storage.
 * Throws an Error with a readable message if the data is not a BrewCompSched file.
 * Normalises optional fields so older or hand-edited files still load.
 */
export function parseAppData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') throw new Error('The file is not valid Brew Comp Scheduler data.');
  const d = raw as Record<string, unknown>;
  if (d.format !== DATA_FORMAT) throw new Error('The file is not a Brew Comp Scheduler data file.');
  if (typeof d.version !== 'number' || d.version > DATA_VERSION) {
    throw new Error(`Unsupported file version ${String(d.version)}. This app reads version ${DATA_VERSION}.`);
  }
  for (const key of ['people', 'competitions', 'beers', 'tables']) {
    if (!Array.isArray(d[key])) throw new Error(`The file is missing its "${key}" list.`);
  }

  const str = (v: unknown, field: string): string => {
    if (typeof v !== 'string') throw new Error(`Invalid value for ${field}.`);
    return v;
  };
  const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

  const people = (d.people as Record<string, unknown>[]).map((p) => ({
    personId: str(p.personId, 'person id'),
    name: str(p.name, 'person name'),
    isJudge: p.isJudge === true,
    isBjcp: p.isBjcp === true,
  }));
  const competitions = (d.competitions as Record<string, unknown>[]).map((c) => ({
    competitionId: str(c.competitionId, 'competition id'),
    name: str(c.name, 'competition name'),
    competitionDate: typeof c.competitionDate === 'string' ? c.competitionDate : '',
    location: typeof c.location === 'string' ? c.location : '',
    maxBeersPerTable: num(c.maxBeersPerTable, DEFAULT_MAX_BEERS_PER_TABLE),
    tableBeerSpread: num(c.tableBeerSpread, DEFAULT_TABLE_BEER_SPREAD),
    groupByCategory: c.groupByCategory === true,
    ...(typeof c.scheduledAt === 'string' ? { scheduledAt: c.scheduledAt } : {}),
    officialIds: strArr(c.officialIds),
  }));
  const beers = (d.beers as Record<string, unknown>[]).map((b) => ({
    beerId: str(b.beerId, 'beer id'),
    competitionId: str(b.competitionId, 'beer competition'),
    name: typeof b.name === 'string' ? b.name : '',
    brewerId: str(b.brewerId, 'beer brewer'),
    bjcpClass: typeof b.bjcpClass === 'string' ? b.bjcpClass : '',
    number: num(b.number, 0),
    received: b.received === true,
    score: typeof b.score === 'number' ? b.score : null,
    tableId: typeof b.tableId === 'string' ? b.tableId : null,
  }));
  const tables = (d.tables as Record<string, unknown>[]).map((t) => ({
    tableId: str(t.tableId, 'table id'),
    competitionId: str(t.competitionId, 'table competition'),
    name: typeof t.name === 'string' ? t.name : 'Table',
    judgeIds: strArr(t.judgeIds),
  }));

  return { format: DATA_FORMAT, version: DATA_VERSION, people, competitions, beers, tables };
}
