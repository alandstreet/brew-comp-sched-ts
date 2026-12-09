/**
 * Domain model. Mirrors the tables of the original Postgres schema, but held as one
 * JSON document (AppData) that is kept in IndexedDB and can be saved to / opened from a file.
 */

export interface Person {
  personId: string;
  name: string;
  isJudge: boolean;
  isBjcp: boolean;
}

export interface Competition {
  competitionId: string;
  name: string;
  /** ISO date, yyyy-mm-dd */
  competitionDate: string;
  location: string;
  maxBeersPerTable: number;
  tableBeerSpread: number;
  /**
   * true: keep AABC categories together, mixing only similar colour/strength.
   * false: spread categories so each table gets a range of styles.
   */
  groupByCategory: boolean;
  /** People acting as officials (potential judges) for this competition. */
  officialIds: string[];
}

export interface Beer {
  beerId: string;
  competitionId: string;
  name: string;
  brewerId: string;
  bjcpClass: string;
  number: number;
  received: boolean;
  score: number | null;
  tableId: string | null;
}

export interface JudgingTable {
  tableId: string;
  competitionId: string;
  name: string;
  judgeIds: string[];
}

export const DATA_FORMAT = 'brewcompsched';
export const DATA_VERSION = 1;

export interface AppData {
  format: typeof DATA_FORMAT;
  version: typeof DATA_VERSION;
  people: Person[];
  competitions: Competition[];
  beers: Beer[];
  tables: JudgingTable[];
}

export const DEFAULT_MAX_BEERS_PER_TABLE = 6;
export const DEFAULT_TABLE_BEER_SPREAD = 2;
export const JUDGES_PER_TABLE = 2;

export function emptyAppData(): AppData {
  return { format: DATA_FORMAT, version: DATA_VERSION, people: [], competitions: [], beers: [], tables: [] };
}

export function newId(): string {
  return crypto.randomUUID();
}
