export interface ProductLink {
  id: string;
  label: string;
  description: string;
  url: string;
  badge?: string;
  primary?: boolean;
}

export interface CountryConfig {
  /** ISO 3166-1 numeric code (zero-padded 3-digit string matching world-atlas) */
  isoNumeric: string;
  isoAlpha2: string;
  name: string;
  region: 'Latin America' | 'Global';
  status: 'active' | 'coming-soon';
  tagline: string;
  summary: string;
  /** Visual anchor point [lat, lon] for the floating pill & camera focus */
  anchor: [number, number];
  /** Optional GitHub Pages runs.json endpoint used to calculate live cumulative time saved */
  runsDataUrl?: string;
  products: ProductLink[];
}

/**
 * Single source of truth for active Regulatory Radar countries and products.
 * To launch a new country (e.g., Mexico, Chile, Argentina), add a new entry here.
 */
export const ACTIVE_COUNTRIES: CountryConfig[] = [
  {
    isoNumeric: '076',
    isoAlpha2: 'BR',
    name: 'Brazil',
    region: 'Latin America',
    status: 'active',
    tagline: 'iGaming & iLottery Regulatory Intelligence',
    summary:
      'Automated daily Brazil iGaming, sports betting & iLottery regulatory monitor covering SPA/MF, SIGAP, DOU, and 16+ state regulators (Lottopar, LOTERJ, ARSESP, LEMG, LOTEP, ARSP, LOTESUL, CearáPar, and more).',
    anchor: [-14.2, -51.9],
    runsDataUrl: 'https://iukekitem.github.io/Regulatory-Monitor-GoogleAPI-and-DashBoard/data/runs.json',
    products: [
      {
        id: 'br-radar',
        label: 'Open Regulatory Radar',
        description: 'Brazil iGaming & iLottery Regulatory Radar Dashboard',
        url: 'https://iukekitem.github.io/Regulatory-Monitor-GoogleAPI-and-DashBoard/',
        badge: 'Live',
        primary: true,
      },
    ],
  },
  {
    isoNumeric: '170',
    isoAlpha2: 'CO',
    name: 'Colombia',
    region: 'Latin America',
    status: 'active',
    tagline: 'iGaming, Landbased & AML/CFT Radar',
    summary:
      'Automated daily Colombia iGaming, landbased (MET/SCLM+), AML/CFT & lottery regulatory monitor covering Coljuegos, CNJSA, UIAF, Función Pública, and Diario Oficial.',
    anchor: [4.6, -74.1],
    runsDataUrl: 'https://iukekitem.github.io/Colombia-Regulatory-Monitor-Dashboard/data/runs.json',
    products: [
      {
        id: 'co-radar',
        label: 'Open Regulatory Radar',
        description: 'Colombia Regulatory Monitor Dashboard',
        url: 'https://iukekitem.github.io/Colombia-Regulatory-Monitor-Dashboard/',
        badge: 'Live',
        primary: true,
      },
    ],
  },
  {
    isoNumeric: '604',
    isoAlpha2: 'PE',
    name: 'Peru',
    region: 'Latin America',
    status: 'active',
    tagline: 'iGaming & Sports Betting Monitor (EN/ES)',
    summary:
      'Automated daily Peru iGaming & sports betting regulatory monitor covering MINCETUR, DGJCMT, El Peruano, MEF, and SUNAT.',
    anchor: [-9.2, -75.0],
    runsDataUrl: 'https://iukekitem.github.io/Peru-Regulatory-Monitor-Dashboard/data/runs.json',
    products: [
      {
        id: 'pe-radar',
        label: 'Open Regulatory Radar',
        description: 'Peru Regulatory Monitor Dashboard (Bilingual EN/ES)',
        url: 'https://iukekitem.github.io/Peru-Regulatory-Monitor-Dashboard/',
        badge: 'Live',
        primary: true,
      },
    ],
  },
];

export const ACTIVE_COUNTRY_BY_ID: Record<string, CountryConfig> = Object.fromEntries(
  ACTIVE_COUNTRIES.map((c) => [c.isoNumeric, c])
);

/**
 * Latin American ISO numeric codes so inactive LatAm countries are subtly
 * distinguished and clearly labeled in the "Coming soon" card.
 */
export const LATAM_ISO_CODES = new Set<string>([
  '032', // Argentina
  '068', // Bolivia
  '076', // Brazil
  '152', // Chile
  '170', // Colombia
  '188', // Costa Rica
  '192', // Cuba
  '214', // Dominican Republic
  '218', // Ecuador
  '222', // El Salvador
  '320', // Guatemala
  '328', // Guyana
  '332', // Haiti
  '340', // Honduras
  '484', // Mexico
  '558', // Nicaragua
  '591', // Panama
  '600', // Paraguay
  '604', // Peru
  '630', // Puerto Rico
  '740', // Suriname
  '858', // Uruguay
  '862', // Venezuela
]);

export function buildFallbackCountry(
  isoNumeric: string,
  name: string,
  anchor: [number, number]
): CountryConfig {
  const isLatam = LATAM_ISO_CODES.has(isoNumeric);
  return {
    isoNumeric,
    isoAlpha2: '',
    name,
    region: isLatam ? 'Latin America' : 'Global',
    status: 'coming-soon',
    tagline: isLatam ? 'Latin America Expansion' : 'Global Expansion',
    summary: `Regulatory Radar coverage for ${name} is planned for an upcoming release. Stay tuned as we expand regional monitoring.`,
    anchor,
    products: [],
  };
}
