import type { ScheduleBeer, SchedulePerson, ScheduleRequest } from 'src/scheduling/types';

const person = (name: string, isJudge: boolean, isBjcp: boolean): SchedulePerson => ({
  personId: `p-${name}`,
  name,
  isJudge,
  isBjcp,
});

let beerSeq = 0;
const beer = (name: string, brewer: SchedulePerson, bjcpClass: string, number: number): ScheduleBeer => ({
  beerId: `b-${++beerSeq}`,
  name,
  brewerId: brewer.personId,
  bjcpClass,
  number,
});

/** Port of SchedulingServiceTest's sample competition: 13 people (8 judges, 2 BJCP), 30 beers. */
export function sampleCompetition(maxBeersPerTable = 8): ScheduleRequest {
  const noraQuinn = person('Nora Quinn', false, false);
  const felixHart = person('Felix Hart', true, false);
  const ivyChen = person('Ivy Chen', false, false);
  const omarHaddad = person('Omar Haddad', false, false);
  const lenaBrooks = person('Lena Brooks', true, false);
  const theoMarsh = person('Theo Marsh', false, false);
  const rubyPatel = person('Ruby Patel', false, false);
  const gusOkafor = person('Gus Okafor', true, true);
  const miaSvensson = person('Mia Svensson', true, false);
  const jonahPrice = person('Jonah Price', true, false);
  const judge6 = person('Judge 6', true, true);
  const judge7 = person('Judge 7', true, false);
  const judge8 = person('Judge 8', true, false);
  const people = [noraQuinn, felixHart, ivyChen, omarHaddad, lenaBrooks, theoMarsh, rubyPatel, gusOkafor, miaSvensson, jonahPrice, judge6, judge7, judge8];

  const beers = [
    beer('Wild Specialty Beer', noraQuinn, '28C', 30),
    beer('Australian Sparkling Ale', felixHart, '12B', 6),
    beer('Belgian Tripel', noraQuinn, '26C', 27),
    beer('Belgian Blond', ivyChen, '25A', 1),
    beer('Brett Beer', omarHaddad, '28A', 4),
    beer('Baltic Porter', felixHart, '9C', 7),
    beer('American Pale Ale', lenaBrooks, '18B', 23),
    beer('English Porter', theoMarsh, '13C', 18),
    beer('Weissbier', rubyPatel, '10A', 22),
    beer('American Pale Ale', gusOkafor, '18B', 14),
    beer('Berliner Weisse', miaSvensson, '29A', 8),
    beer('Irish Extra Stout', jonahPrice, '15C', 10),
    beer('Belgian Blond Ale', gusOkafor, '25A', 17),
    beer('Italian Pilsner', lenaBrooks, '34B', 24),
    beer('American Wheat Beer', rubyPatel, '1D', 20),
    beer('Czech Pilsner', lenaBrooks, '3B', 25),
    beer('Brett Beer', gusOkafor, '28A', 13),
    beer('Belgian Dubbel', jonahPrice, '26B', 11),
    beer('Brett Beer', noraQuinn, '28A', 26),
    beer('American IPA', felixHart, '21A', 5),
    beer('New Zealand Pilsner', gusOkafor, 'X5', 12),
    beer('American Pale Ale', miaSvensson, '18B', 9),
    beer('English Barleywine', gusOkafor, '17D', 16),
    beer('Vienna Lager', rubyPatel, '7A', 19),
    beer('Belgian Dark Strong', noraQuinn, '26D', 28),
    beer('American Pale Ale', omarHaddad, '18B', 3),
    beer('Sweet Stout', noraQuinn, '16A', 29),
    beer('American IPA', ivyChen, '21A', 2),
    beer('Belgian Dubbel', gusOkafor, '26B', 15),
    beer('Czech Pale Lager', rubyPatel, '3A', 21),
  ];
  return { beers, people, maxBeersPerTable, tableBeerSpread: 2 };
}

/** Five judges cannot staff the four tables 30 beers need. */
export function tooFewJudgesForBeers(): ScheduleRequest {
  const judges = [1, 2, 3, 4, 5].map((n) => person(`Judge ${n}`, true, false));
  const brewer = person('Brewer', false, false);
  const beers = [...Array(30).keys()].map((n) => beer(`Beer ${n + 1}`, brewer, '18B', n + 1));
  return { beers, people: [...judges, brewer], maxBeersPerTable: 8, tableBeerSpread: 2 };
}

export function oneJudgeOnly(): ScheduleRequest {
  const brewer = person('Brewer', false, false);
  const judge = person('Judge', true, false);
  return { beers: [beer('Test Beer', brewer, '18B', 1)], people: [brewer, judge], maxBeersPerTable: 6, tableBeerSpread: 2 };
}

export function noBeers(): ScheduleRequest {
  return { beers: [], people: [person('Judge 1', true, false), person('Judge 2', true, false)], maxBeersPerTable: 6, tableBeerSpread: 2 };
}

/** One table is needed, but one of its only two judges brewed a beer: infeasible. */
export function judgeOwnsBeerAtOnlyTable(): ScheduleRequest {
  const a = person('Alice', true, false);
  const b = person('Bob', true, true);
  const c = person('Carol', false, false);
  return {
    beers: [beer('Alice Ale', a, '18B', 1), beer('Carol Kolsch', c, '5B', 2)],
    people: [a, b, c],
    maxBeersPerTable: 6,
    tableBeerSpread: 2,
  };
}

/** Two tables, two BJCP judges: the objective should put one BJCP judge at each table. */
export function bjcpBalance(): ScheduleRequest {
  const judges = [person('B1', true, true), person('B2', true, true), person('N1', true, false), person('N2', true, false)];
  const brewer = person('Brewer', false, false);
  const beers = [...Array(10).keys()].map((n) => beer(`Beer ${n + 1}`, brewer, '1A', n + 1));
  return { beers, people: [...judges, brewer], maxBeersPerTable: 6, tableBeerSpread: 2 };
}

/** 13 beers, max 6 per table: 3 tables, spread 0 is impossible (13 is not divisible by 3) but 1 is fine. */
export function spread(tableBeerSpread: number): ScheduleRequest {
  const judges = [...Array(6).keys()].map((n) => person(`J${n + 1}`, true, n === 0));
  const brewer = person('Brewer', false, false);
  const beers = [...Array(13).keys()].map((n) => beer(`Beer ${n + 1}`, brewer, '1A', n + 1));
  return { beers, people: [...judges, brewer], maxBeersPerTable: 6, tableBeerSpread };
}

/** A larger, realistic competition: 100 beers, 40 officials who all also brew. */
export function large(): ScheduleRequest {
  const people = [...Array(40).keys()].map((n) => person(`Official ${n + 1}`, n < 36, n % 4 === 0));
  const beers = [...Array(100).keys()].map((n) => beer(`Beer ${n + 1}`, people[(n * 7) % 40], '21A', n + 1));
  return { beers, people, maxBeersPerTable: 6, tableBeerSpread: 2 };
}

const styled = (n: number, style: string, brewer: SchedulePerson, start: number): ScheduleBeer[] =>
  [...Array(n).keys()].map((k) => beer(`${style} ${k + 1}`, brewer, style, start + k));

/** 24 beers, six in each of four AABC categories; 8 judges, max 6 per table: 4 tables. */
export function fourCategories(groupByCategory: boolean): ScheduleRequest {
  const judges = [...Array(8).keys()].map((n) => person(`J${n + 1}`, true, n < 4));
  const brewer = person('Brewer', false, false);
  const beers = [
    ...styled(6, '5D', brewer, 1), // 2 Pale Lager
    ...styled(6, '16B', brewer, 7), // 11 Stout
    ...styled(6, '21A', brewer, 13), // 6 IPA
    ...styled(6, '23G', brewer, 19), // 16 Sour & Wild
  ];
  return { beers, people: [...judges, brewer], maxBeersPerTable: 6, tableBeerSpread: 2, groupByCategory };
}

/**
 * Categories too small to fill a table alone: light ones (Low Alcohol, Pale Lager) and dark
 * ones (Stout, Strong Stout). Similar ones should share a table.
 */
export function mixedStrengths(): ScheduleRequest {
  const judges = [...Array(6).keys()].map((n) => person(`J${n + 1}`, true, false));
  const brewer = person('Brewer', false, false);
  const beers = [
    ...styled(3, '1A', brewer, 1), // 1 Low Alcohol, intensity 1
    ...styled(3, '4A', brewer, 4), // 2 Pale Lager, intensity 2
    ...styled(3, '15B', brewer, 7), // 11 Stout, intensity 8
    ...styled(3, '20C', brewer, 10), // 12 Strong Stout, intensity 10
  ];
  return { beers, people: [...judges, brewer], maxBeersPerTable: 6, tableBeerSpread: 2, groupByCategory: true };
}

/**
 * Keeping the stouts together would seat three of the stout brewers at the other table,
 * which has only two seats. Grouping must give way rather than fail.
 */
export function groupingConflictsWithBrewers(): ScheduleRequest {
  const judges = [1, 2, 3, 4].map((n) => person(`J${n}`, true, false));
  const brewer = person('Brewer', false, false);
  const beers = [
    beer('Stout 1', judges[0], '16B', 1),
    beer('Stout 2', judges[1], '16B', 2),
    beer('Stout 3', judges[2], '16B', 3),
    ...styled(3, '16B', brewer, 4),
    ...styled(6, '5D', brewer, 7),
  ];
  return { beers, people: [...judges, brewer], maxBeersPerTable: 6, tableBeerSpread: 2, groupByCategory: true };
}

/** 100 beers over many styles, 40 officials who also brew. */
export function largeVaried(groupByCategory: boolean): ScheduleRequest {
  const styles = ['5D', '18B', '21A', '21C', '16B', '20C', '10A', '25B', '23G', '29A', '12B', '1A', '13C', '17D', '3A', '19A'];
  const people = [...Array(40).keys()].map((n) => person(`Official ${n + 1}`, n < 36, n % 4 === 0));
  const beers = [...Array(100).keys()].map((n) => beer(`Beer ${n + 1}`, people[(n * 7) % 40], styles[(n * 5) % styles.length], n + 1));
  return { beers, people, maxBeersPerTable: 6, tableBeerSpread: 2, groupByCategory };
}
