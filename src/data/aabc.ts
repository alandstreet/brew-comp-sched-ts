/**
 * AABC 2025 categories (Australian Amateur Brewing Championship), mapped from the BJCP 2021
 * style codes the app stores on each beer.
 * Source: https://aabc.asn.au/docs/AABC2025CategoriesandStyleslist.pdf
 *
 * `intensity` is our own rough colour/strength scale (1 = light and low strength,
 * 10 = dark and strong). When the scheduler has to put more than one category on a table,
 * it prefers categories whose intensities are close. Adjust the numbers to taste.
 */

export interface AabcCategory {
  no: number;
  name: string;
  intensity: number;
  bjcp: string[];
}

export const aabcCategories: AabcCategory[] = [
  { no: 1, name: 'Low Alcohol', intensity: 1, bjcp: ['23A', '14A', '14B', '1A', '13A', '5A', '3A', '11A', '27D', '27E'] },
  { no: 2, name: 'Pale Lager', intensity: 2, bjcp: ['1B', '2A', '4A', '5C', '5D', '3B', 'X5', '4B', '27F'] },
  { no: 3, name: 'Amber & Dark Lager', intensity: 5, bjcp: ['2B', '3C', '2C', '8A', '7A', '6A', '3D', '8B', '6B', '27A'] },
  { no: 4, name: 'Pale Ale', intensity: 3, bjcp: ['1C', '18A', '5B', '24B', '12B', '12A', '25A'] },
  { no: 5, name: 'American Pale Ale', intensity: 4, bjcp: ['18B'] },
  { no: 6, name: 'IPA', intensity: 5, bjcp: ['12C', '21A', '22A'] },
  { no: 7, name: 'Specialty IPA', intensity: 6, bjcp: ['21C', '21B'] },
  { no: 8, name: 'Amber Ale', intensity: 6, bjcp: ['11B', '19A', '7B', '19B', '11C'] },
  { no: 9, name: 'Brown Ale', intensity: 7, bjcp: ['15A', '14C', '13B', '19C', '27B'] },
  { no: 10, name: 'Porter', intensity: 8, bjcp: ['13C', '20A', '9C', '27G'] },
  { no: 11, name: 'Stout', intensity: 8, bjcp: ['16A', '15B', '16B', '15C'] },
  { no: 12, name: 'Strong Stout', intensity: 10, bjcp: ['16C', '16D', '20B', '20C'] },
  { no: 13, name: 'Wheat & Rye Beer', intensity: 3, bjcp: ['10A', '24A', '1D', '10B', '10C', '22D', '27C', '27H'] },
  { no: 14, name: 'Belgian Ale', intensity: 7, bjcp: ['25B', '24C', '26B', '26A', '26C', '25C', '26D'] },
  { no: 15, name: 'Strong Ale & Lager', intensity: 9, bjcp: ['4C', '6C', '9A', '9B', '17C', '17A', '17B', '17D', '22B', '22C', '27I'] },
  // X4 Catharina Sour is not in the AABC list; placed here as the closest fit.
  { no: 16, name: 'Sour & Wild Ale', intensity: 4, bjcp: ['23G', '23D', '23E', '23F', '28D', '23B', '23C', '28A', '28B', '28C', 'X4'] },
  // X3 Italian Grape Ale is not in the AABC list; placed with 29D Grape Ale.
  { no: 17, name: 'Fruit & Spice Beer', intensity: 6, bjcp: ['29A', '29B', '29C', '29D', '30A', '30B', '30C', '30D', 'X3'] },
  { no: 18, name: 'Specialty Beer', intensity: 7, bjcp: ['32A', '32B', '33A', '33B', '31A', '31B', '34C', '34A', '34B'] },
  // Meads and ciders are AABC categories 19 and 20; the app's style list has no mead or cider codes yet.
  { no: 19, name: 'Mead', intensity: 5, bjcp: ['M1A', 'M1B', 'M1C', 'M2A', 'M2B', 'M2C', 'M2D', 'M2E', 'M3A', 'M3B', 'M4A', 'M4B', 'M4C'] },
  { no: 20, name: 'Cider & Perry', intensity: 3, bjcp: ['C1A', 'C1B', 'C1C', 'C1D', 'C1E', 'C2A', 'C2B', 'C2C', 'C2D', 'C3A', 'C3B', 'C3C', 'C4A', 'C4B', 'C4C', 'C4D'] },
];

// Local styles that are not in the AABC 2025 list at all. Our placements, by closest style.
const LOCAL_PLACEMENTS: Record<string, number> = {
  X1: 4, // Dorada Pampeana: golden pale ale
  X2: 7, // IPA Argenta: specialty IPA
};

export const MAX_INTENSITY = 10;

const byCode = new Map<string, AabcCategory>();
for (const c of aabcCategories) for (const code of c.bjcp) byCode.set(code, c);
for (const [code, no] of Object.entries(LOCAL_PLACEMENTS)) byCode.set(code, aabcCategories[no - 1]);

/** The AABC category for a BJCP style code, or undefined if the code is unknown. */
export function aabcCategoryFor(bjcpClass: string): AabcCategory | undefined {
  return byCode.get(bjcpClass.trim().toUpperCase());
}
