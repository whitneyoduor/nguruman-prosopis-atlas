export interface LegendItem {
  value: number;
  label: string;
  color: string;
}

export interface CategoricalStat {
  areaKm2: number;
  classes: Record<string, { pct: number; km2: number }>;
}

export interface ContinuousStat {
  areaKm2: number;
  min: number | null;
  max: number | null;
  mean: number | null;
}

export type RegionStat = CategoricalStat | ContinuousStat;

export interface LayerMetadata {
  id: string;
  file: string;
  pngPath: string;
  title: string;
  shortTitle: string;
  category: 'distribution' | 'dynamics' | 'quality';
  era: string;
  resolutionLabel: string;
  description: string;
  type: 'categorical' | 'continuous';
  bounds: [[number, number], [number, number]];
  nativeSize: string;
  fileSizeMB: number;
  legend: LegendItem[];
  stats: {
    kajiadoWest: RegionStat;
    wards: Record<string, RegionStat>;
  };
}

export interface Landmark {
  name: string;
  coords: [number, number];
  subtitle: string;
  detail: string;
}

export const NGURUMAN_LANDMARKS: Landmark[] = [
  {
    name: 'Nguruman Escarpment & Irrigation Zone',
    coords: [-1.775, 36.058],
    subtitle: 'Western Rift Escarpment Footslopes',
    detail: 'Alluvial fans and riverine irrigation corridors along the Oloibortoto & Entasopia streams—primary Prosopis juliflora invasion focal zone.',
  },
  {
    name: 'Ewaso Ng’iro South Floodplain',
    coords: [-1.885, 36.105],
    subtitle: 'Riparian & Seasonal Wetland Corridor',
    detail: 'Deep-rooted Prosopis thickets access alluvial groundwater here, driving strong dry-season NDVI and positive RUE decoupling.',
  },
  {
    name: 'Shompole / Olkiramatian Rangelands',
    coords: [-2.055, 36.115],
    subtitle: 'Southern Magadi Pastoral Commons',
    detail: 'Maasai group ranch grazing lands experiencing woody thickening and localized herbaceous carrying-capacity loss.',
  },
  {
    name: 'Lake Magadi Basin',
    coords: [-1.905, 36.265],
    subtitle: 'Alkaline Rift Floor',
    detail: 'Saline lacustrine flats (EcoCluster 0) bordered by sparse arid scrub and invasion margins along inflow channels.',
  },
];
