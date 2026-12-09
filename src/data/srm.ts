/**
 * Beer colour for style swatches, from the BJCP 2021 colour range (SRM) of each style.
 * The swatch shows the middle of the range. Styles whose colour depends on a base style
 * (fruit, spice, specialty, smoked, wood-aged and similar) have no entry: they get no swatch
 * rather than a misleading one.
 */
const SRM_RANGE: Record<string, [number, number]> = {
  '1A': [2, 3], '1B': [2, 4], '1C': [2.5, 5], '1D': [3, 6],
  '2A': [2, 6], '2B': [7, 14], '2C': [14, 30],
  '3A': [3, 6], '3B': [3.5, 6], '3C': [10, 16], '3D': [17, 35],
  '4A': [3, 5], '4B': [4, 6], '4C': [6, 9],
  '5A': [2, 5], '5B': [3.5, 5], '5C': [4, 6], '5D': [2, 4],
  '6A': [8, 17], '6B': [12, 22], '6C': [14, 22],
  '7A': [9, 15], '7B': [9, 17],
  '8A': [17, 28], '8B': [19, 30],
  '9A': [6, 25], '9B': [18, 30], '9C': [17, 30],
  '10A': [2, 6], '10B': [14, 23], '10C': [6, 25],
  '11A': [8, 14], '11B': [8, 16], '11C': [8, 18],
  '12A': [2, 6], '12B': [4, 7], '12C': [6, 14],
  '13A': [14, 25], '13B': [12, 22], '13C': [20, 30],
  '14A': [17, 22], '14B': [12, 20], '14C': [12, 20],
  '15A': [9, 14], '15B': [25, 40], '15C': [30, 40],
  '16A': [30, 40], '16B': [22, 40], '16C': [30, 40], '16D': [30, 40],
  '17A': [8, 22], '17B': [10, 22], '17C': [14, 25], '17D': [8, 22],
  '18A': [3, 6], '18B': [5, 10],
  '19A': [10, 17], '19B': [9, 14], '19C': [18, 35],
  '20A': [22, 40], '20B': [30, 40], '20C': [30, 40],
  '21A': [6, 14], '21C': [3, 7],
  '22A': [6, 14], '22B': [7, 18], '22C': [9, 18], '22D': [6, 14],
  '23A': [2, 3], '23B': [10, 17], '23C': [17, 22], '23D': [3, 6], '23E': [5, 6], '23G': [3, 4],
  '24A': [2, 4], '24B': [8, 14], '24C': [6, 19],
  '25A': [4, 6], '25B': [5, 22], '25C': [3, 6],
  '26A': [3, 5], '26B': [10, 17], '26C': [4.5, 7], '26D': [12, 22],
  '27B': [11, 20], '27C': [3, 6], '27D': [22, 35], '27E': [3, 6], '27F': [3, 6], '27G': [18, 30], '27H': [14, 19],
  '28D': [2, 3],
  X1: [3, 5], X2: [6, 15], X4: [2, 7], X5: [2, 6],
};

// Common SRM → sRGB approximation, SRM 1..40.
const SRM_HEX = [
  '#FFE699', '#FFD878', '#FFCA5A', '#FFBF42', '#FBB123', '#F8A600', '#F39C00', '#EA8F00', '#E58500', '#DE7C00',
  '#D77200', '#CF6900', '#CB6200', '#C35900', '#BB5100', '#B54C00', '#B04500', '#A63E00', '#A13700', '#9B3200',
  '#952D00', '#8E2900', '#882300', '#821E00', '#7B1A00', '#771900', '#701400', '#6A0E00', '#660D00', '#5E0B00',
  '#5A0A02', '#600903', '#520907', '#4C0505', '#470606', '#440607', '#3F0708', '#3B0607', '#3A070B', '#36080A',
];

/** Swatch colour for a BJCP style code, or null when the style has no fixed colour. */
export function styleColour(bjcpClass: string): string | null {
  const range = SRM_RANGE[bjcpClass.trim().toUpperCase()];
  if (!range) return null;
  const srm = Math.round((range[0] + range[1]) / 2);
  return SRM_HEX[Math.min(Math.max(srm, 1), 40) - 1];
}
