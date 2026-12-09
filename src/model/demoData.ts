import { type AppData, DATA_FORMAT, DATA_VERSION, type Beer, type Person, newId } from './types';
import { todayIso } from 'src/utils/format';

/** A small sample competition so first-time visitors can try scheduling straight away. */
export function demoData(): AppData {
  const mk = (name: string, isJudge: boolean, isBjcp: boolean): Person => ({ personId: newId(), name, isJudge, isBjcp });
  const people = [
    mk('Nora Quinn', false, false),
    mk('Felix Hart', true, false),
    mk('Ivy Chen', false, false),
    mk('Omar Haddad', false, false),
    mk('Lena Brooks', true, false),
    mk('Theo Marsh', false, false),
    mk('Ruby Patel', false, false),
    mk('Gus Okafor', true, true),
    mk('Mia Svensson', true, false),
    mk('Jonah Price', true, false),
    mk('Sam Whitlock', true, true),
    mk('Priya Nair', true, false),
    mk('Lee Fong', true, false),
  ];
  const by = Object.fromEntries(people.map((p) => [p.name, p.personId]));
  const competitionId = newId();

  const entries: [string, string, string][] = [
    ['Belgian Blond', 'Ivy Chen', '25A'],
    ['American IPA', 'Ivy Chen', '21A'],
    ['American Pale Ale', 'Omar Haddad', '18B'],
    ['Brett Beer', 'Omar Haddad', '28A'],
    ['American IPA', 'Felix Hart', '21A'],
    ['Australian Sparkling Ale', 'Felix Hart', '12B'],
    ['Baltic Porter', 'Felix Hart', '9C'],
    ['Berliner Weisse', 'Mia Svensson', '23A'],
    ['American Pale Ale', 'Mia Svensson', '18B'],
    ['Irish Extra Stout', 'Jonah Price', '15C'],
    ['Belgian Dubbel', 'Jonah Price', '26B'],
    ['New Zealand Pilsner', 'Gus Okafor', 'X5'],
    ['Brett Beer', 'Gus Okafor', '28A'],
    ['American Pale Ale', 'Gus Okafor', '18B'],
    ['Belgian Dubbel', 'Gus Okafor', '26B'],
    ['English Barleywine', 'Gus Okafor', '17D'],
    ['Belgian Blond Ale', 'Gus Okafor', '25A'],
    ['English Porter', 'Theo Marsh', '13C'],
    ['Vienna Lager', 'Ruby Patel', '7A'],
    ['American Wheat Beer', 'Ruby Patel', '1D'],
    ['Czech Pale Lager', 'Ruby Patel', '3A'],
    ['Weissbier', 'Ruby Patel', '10A'],
    ['American Pale Ale', 'Lena Brooks', '18B'],
    ['Italian Pilsner', 'Lena Brooks', '34B'],
    ['Czech Pilsner', 'Lena Brooks', '3B'],
    ['Brett Beer', 'Nora Quinn', '28A'],
    ['Belgian Tripel', 'Nora Quinn', '26C'],
    ['Belgian Dark Strong', 'Nora Quinn', '26D'],
    ['Sweet Stout', 'Nora Quinn', '16A'],
    ['Wild Specialty Beer', 'Nora Quinn', '28C'],
  ];
  const beers: Beer[] = entries.map(([name, brewer, bjcpClass], i) => ({
    beerId: newId(),
    competitionId,
    name,
    brewerId: by[brewer],
    bjcpClass,
    number: i + 1,
    received: false,
    score: null,
    tableId: null,
  }));

  const today = todayIso();
  return {
    format: DATA_FORMAT,
    version: DATA_VERSION,
    people,
    competitions: [
      {
        competitionId,
        name: 'Demo Club Comp',
        competitionDate: today,
        location: 'Clubhouse',
        maxBeersPerTable: 8,
        tableBeerSpread: 2,
        groupByCategory: false,
        officialIds: people.map((p) => p.personId),
      },
    ],
    beers,
    tables: [],
  };
}
