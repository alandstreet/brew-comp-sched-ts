/** Colour helpers, moved unchanged from the original BeersPage.vue. */

export function getBeerColor(bjcpClass: string): string {
  if (!bjcpClass) return '#1976D2'; // default blue

  const code = bjcpClass.toUpperCase();
  const category = code.substring(0, code.length - 1); // Get category number
  const subcategory = code;

  // Map BJCP codes to beer colors
  const colorMap: { [key: string]: string } = {
    // Very Light Lagers - Straw/Pale Yellow
    '1A': '#FFE66D', '1B': '#FFE873', '1C': '#F9E89F', '1D': '#F3E5AB',
    '2A': '#FFD95A', '3A': '#FFE082', '3B': '#FFD54F',

    // Golden/Light Beers
    '4A': '#FFC947', '4B': '#FFB300', '5B': '#FFD740', '5C': '#FFC400', '5D': '#FFB300',
    '12A': '#FFD740', '18A': '#FFC947', '24A': '#F9E89F',

    // Amber Lagers & Ales
    '2B': '#FF9800', '3C': '#EF6C00', '6A': '#FF8F00', '7A': '#F57C00',
    '12B': '#FF8A65', '19A': '#FF7043', '19B': '#FF6F00', '21A': '#FF9100',
    '21B': '#FFA726', '22A': '#FF6F00', '25A': '#FFB74D', '25B': '#FFA726',

    // Copper & Red Beers
    '7B': '#BF360C', '11A': '#C2410C', '11B': '#B7410E', '11C': '#A0522D',
    '12C': '#CD853F', '15A': '#8B4513', '18B': '#CD853F', '19C': '#A0522D',

    // Brown Beers
    '13A': '#795548', '13B': '#6D4C41', '13C': '#5D4037', '14A': '#8D6E63',
    '14B': '#795548', '14C': '#6D4C41', '17A': '#6D4C41', '17B': '#5D4037',
    '20A': '#4E342E', '26B': '#5D4037', '27D': '#6D4C41',

    // Dark Lagers & Ales
    '2C': '#3E2723', '3D': '#3E2723', '6C': '#4E342E', '8A': '#3E2723', '8B': '#2C1810',
    '9A': '#4E342E', '10B': '#5D4037', '10C': '#4E342E',

    // Very Dark/Black - Porters & Stouts
    '9B': '#1C0F0D', '9C': '#1C0F0D', '15B': '#0D0604', '15C': '#0D0604',
    '16A': '#0D0604', '16B': '#1C0F0D', '16C': '#0D0604', '16D': '#0D0604',
    '17C': '#2C1810', '17D': '#3E2723', '20B': '#0D0604', '20C': '#0D0604',
    '27G': '#1C0F0D',

    // Wheat Beers - Pale/Cloudy
    '10A': '#F9E89F', '23A': '#F3E5AB', '27C': '#FFE082',

    // IPAs & Pale Ales - Golden to Amber
    '21C': '#FFD54F', '22B': '#FFA726', '22C': '#FF8F00', '22D': '#FFE082',

    // Sours - Pale to Amber with tart character
    '23B': '#FF6F00', '23C': '#8B4513', '23D': '#F9E89F', '23E': '#FFE082',
    '23F': '#FFC947', '23G': '#F3E5AB',
    '28A': '#FFD740', '28B': '#FFC947', '28C': '#FFB300', '28D': '#F9E89F',

    // Belgian Ales - Golden to Dark
    '24B': '#FFD740', '24C': '#FFA726', '25C': '#FFB300',
    '26A': '#FFC947', '26C': '#FFB300', '26D': '#3E2723',

    // Bocks - Amber to Dark
    '4C': '#FFA726', '5A': '#FFE082',

    // Historical & Specialty - Various
    '27A': '#FFC947', '27B': '#FF9800', '27E': '#F9E89F', '27F': '#FFD740',
    '27H': '#FF9800', '27I': '#FFE082',

    // Fruit Beers - Often with fruit tints
    '29A': '#FF6B9D', '29B': '#FF7B9C', '29C': '#FF8FAB', '29D': '#BA68C8',

    // Smoked Beers - Amber to Dark
    '32A': '#FF8F00', '32B': '#6D4C41',

    // Wood-Aged - Often amber to dark
    '33A': '#8D6E63', '33B': '#6D4C41',

    // Spice/Herb - Various, often amber
    '30A': '#FFA726', '30B': '#FF8F00', '30C': '#795548', '30D': '#FFB300',

    // Alternative Fermentables
    '31A': '#FFD740', '31B': '#FFC947',

    // Specialty
    '34A': '#1976D2', '34B': '#1976D2', '34C': '#1976D2',
    'X1': '#FFB300', 'X2': '#FF9100', 'X3': '#BA68C8', 'X4': '#FF6B9D', 'X5': '#FFD740',
  };

  return colorMap[subcategory] || colorMap[category] || '#1976D2';
}

export function getTextColor(bjcpClass: string): string {
  if (!bjcpClass) return '#FFFFFF';

  const bgColor = getBeerColor(bjcpClass);

  // Dark colors need white text
  const darkColors = ['#0D0604', '#1C0F0D', '#2C1810', '#3E2723', '#4E342E', '#5D4037',
                      '#6D4C41', '#795548', '#8B4513', '#A0522D', '#BF360C'];

  return darkColors.includes(bgColor) ? '#FFFFFF' : '#000000';
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

export function getPersonColor(personId: string): string {
  if (!personId) return '#F5F5F5';

  // Generate a consistent pastel color from personId
  const hash = hashString(personId);

  // Pastel color palette (pale colors with good contrast for black text)
  const pastelColors = [
    '#FFE6E6', // Pale pink
    '#FFE6CC', // Pale peach
    '#FFF4CC', // Pale yellow
    '#E6F5E6', // Pale green
    '#E6F5FF', // Pale blue
    '#F0E6FF', // Pale lavender
    '#FFE6F5', // Pale magenta
    '#E6FFFF', // Pale cyan
    '#FFF0E6', // Pale orange
    '#F5E6FF', // Pale purple
    '#E6FFE6', // Pale mint
    '#FFE6EB', // Pale rose
    '#E6F0FF', // Pale sky blue
    '#FFEBE6', // Pale coral
    '#F5FFE6', // Pale lime
    '#FFE6FA', // Pale fuchsia
    '#E6FFF0', // Pale seafoam
    '#FFF5E6', // Pale cream
    '#F0FFE6', // Pale chartreuse
    '#E6EBFF', // Pale periwinkle
  ];

  return pastelColors[hash % pastelColors.length];
}
