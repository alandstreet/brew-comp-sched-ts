export interface ScheduleBeer {
  beerId: string;
  name: string;
  brewerId: string;
  bjcpClass: string;
  number: number;
}

export interface SchedulePerson {
  personId: string;
  name: string;
  isJudge: boolean;
  isBjcp: boolean;
}

export interface ScheduleRequest {
  beers: ScheduleBeer[];
  /** Competition officials. Only those with isJudge are seated at tables. */
  people: SchedulePerson[];
  maxBeersPerTable: number;
  tableBeerSpread: number;
  /**
   * true: try to keep each AABC category on one table, and mix only categories of similar
   * colour/strength. false/omitted: prefer a range of categories at each table.
   * Either way this is a preference, never a reason for a schedule to fail.
   */
  groupByCategory?: boolean;
  timeLimitSeconds?: number;
}

export interface JudgeAssignment {
  personId: string;
  name: string;
  isBjcp: boolean;
}

export interface BeerAssignment {
  beerId: string;
  name: string;
  bjcpClass: string;
  number: number;
  brewerId: string;
  brewerName: string;
}

export interface TableAssignment {
  tableId: string;
  tableName: string;
  judges: JudgeAssignment[];
  beers: BeerAssignment[];
}

export interface ScheduleResponse {
  tables: TableAssignment[];
  success: boolean;
  message?: string;
  diagnostics: string[];
}
