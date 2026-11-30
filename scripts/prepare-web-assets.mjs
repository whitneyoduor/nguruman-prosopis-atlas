import fs from 'fs';
import path from 'path';
import { fromFile } from 'geotiff';
import * as shapefile from 'shapefile';
import { PNG } from 'pngjs';

const PROC_DIR = 'C:\\Users\\HP\\Downloads\\Proccessed_Data';
const SHP_DIR = 'C:\\Users\\HP\\Downloads\\shapefiles\\shapefiles';
const ROOT = process.cwd();
const OUT_GEO = path.join(ROOT, 'public', 'geo');
const OUT_LAYERS = path.join(ROOT, 'public', 'layers');
const OUT_DATA = path.join(ROOT, 'src', 'data');

fs.mkdirSync(OUT_GEO, { recursive: true });
fs.mkdirSync(OUT_LAYERS, { recursive: true });
fs.mkdirSync(OUT_DATA, { recursive: true });

function pointInRing(pt, ring) {
  let inside = false;
  const [x, y] = pt;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi + 1e-15) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInGeom(pt, geom) {
  if (geom.type === 'Polygon') {
    if (!pointInRing(pt, geom.coordinates[0])) return false;
    for (let i = 1; i < geom.coordinates.length; i++) {
      if (pointInRing(pt, geom.coordinates[i])) return false;
    }
    return true;
  }
  if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates) {
      if (pointInRing(pt, poly[0])) {
        let inHole = false;
        for (let i = 1; i < poly.length; i++) {
          if (pointInRing(pt, poly[i])) { inHole = true; break; }
        }
        if (!inHole) return true;
      }
    }
  }
  return false;
}

async function readAllFeatures(shpPath) {
  const dbfPath = shpPath.replace(/\.shp$/i, '.dbf');
  const source = await shapefile.open(shpPath, fs.existsSync(dbfPath) ? dbfPath : undefined);
  const feats = [];
  while (true) {
    const r = await source.read();
    if (r.done) break;
    feats.push({ type: 'Feature', properties: r.value.properties, geometry: r.value.geometry });
  }
  return feats;
}

function writeGeoJSON(name, features) {
  fs.writeFileSync(
    path.join(OUT_GEO, name),
    JSON.stringify({ type: 'FeatureCollection', features })
  );
}

console.log('1. Exporting GeoJSON boundaries...');
const kwFeats = await readAllFeatures(path.join(SHP_DIR, 'Level2_Kajiado_west_subcounty', 'Kajiado_West_subcounty.shp'));
const magadiFeats = await readAllFeatures(path.join(SHP_DIR, 'Level3_Magadi_ward', 'Magadi_ward.shp'));
const rectFeats = await readAllFeatures(path.join(SHP_DIR, 'Level2_Kajiado_west_subcounty', 'Rectangular_Extent_Kajiado_West_subcounty.shp'));
const ken3Feats = await readAllFeatures(path.join(SHP_DIR, 'Kenya_all_shapefile', 'KEN_adm3.shp'));
const kwWards = ken3Feats.filter(f => f.properties.NAME_2 === 'Kajiado West');

writeGeoJSON('kajiado_west.geojson', kwFeats);
writeGeoJSON('magadi_ward.geojson', magadiFeats);
writeGeoJSON('study_extent.geojson', rectFeats);
writeGeoJSON('kajiado_west_wards.geojson', kwWards);
console.log(`   Exported ${kwWards.length} wards in Kajiado West.`);

// Precompute bounding boxes for each ward for fast point-in-ward lookup
function geomBBox(geom) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const scan = (c) => {
    if (typeof c[0] === 'number') {
      if (c[0] < minX) minX = c[0];
      if (c[0] > maxX) maxX = c[0];
      if (c[1] < minY) minY = c[1];
      if (c[1] > maxY) maxY = c[1];
    } else for (const s of c) scan(s);
  };
  scan(geom.coordinates);
  return [minX, minY, maxX, maxY];
}

const wardEntries = kwWards.map((w, i) => ({
  idx: i + 1,
  name: w.properties.NAME_3,
  geom: w.geometry,
  bbox: geomBBox(w.geometry),
}));
const kwGeom = kwFeats[0].geometry;

// Precompute fast O(1) ward lookup grid over Kajiado West extent
const MASK_BBOX = [35.995, -2.362, 36.841, -1.039];
const MASK_W = 1000;
const MASK_H = 1565;
const wardMask = new Uint8Array(MASK_W * MASK_H);
const maskDx = (MASK_BBOX[2] - MASK_BBOX[0]) / MASK_W;
const maskDy = (MASK_BBOX[3] - MASK_BBOX[1]) / MASK_H;

console.log('   Precomputing O(1) ward lookup grid...');
for (let r = 0; r < MASK_H; r++) {
  const lat = MASK_BBOX[3] - (r + 0.5) * maskDy;
  for (let c = 0; c < MASK_W; c++) {
    const lon = MASK_BBOX[0] + (c + 0.5) * maskDx;
    let found = 0;
    for (const w of wardEntries) {
      if (lon >= w.bbox[0] && lon <= w.bbox[2] && lat >= w.bbox[1] && lat <= w.bbox[3] && pointInGeom([lon, lat], w.geom)) {
        found = w.idx;
        break;
      }
    }
    if (!found && pointInGeom([lon, lat], kwGeom)) {
      found = 255; // inside Kajiado West edge tolerance
    }
    wardMask[r * MASK_W + c] = found;
  }
}

function lookupWardIdx(lon, lat) {
  const c = Math.floor((lon - MASK_BBOX[0]) / maskDx);
  const r = Math.floor((MASK_BBOX[3] - lat) / maskDy);
  if (c < 0 || c >= MASK_W || r < 0 || r >= MASK_H) return 0;
  return wardMask[r * MASK_W + c];
}

// Color mapping helpers
const hexToRgba = (hex, alpha = 230) => {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b, alpha];
};

function lerpColor(c1, c2, t) {
  const clamped = Math.max(0, Math.min(1, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * clamped),
    Math.round(c1[1] + (c2[1] - c1[1]) * clamped),
    Math.round(c1[2] + (c2[2] - c1[2]) * clamped),
    Math.round(c1[3] + (c2[3] - c1[3]) * clamped),
  ];
}

const LAYER_CONFIGS = [
  {
    id: 'ndvi_mon_10m',
    file: 'NDVI_Trend_Mon_2016_2025_10m.tif',
    title: 'Prosopis / Woody Greening Trend (2016–2025, 10m)',
    shortTitle: 'NDVI Trend 2016–2025 (10m)',
    category: 'distribution',
    era: '2016–2025',
    resolutionLabel: '10 m (Sentinel-2)',
    description: 'High-resolution (10m) vegetation greenness trend during the monitoring period. Positive trends (+1) trace persistent evergreen woody thickening and Prosopis juliflora corridors along floodplains and drainage lines.',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Significant Greening / Woody Expansion (+1)', color: '#10b981' },
      { value: -1, label: 'Significant Vegetation Decline (-1)', color: '#ef4444' },
      { value: 0, label: 'Stable / No Significant Trend (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#10b981', 235) : v === -1 ? hexToRgba('#ef4444', 225) : [0, 0, 0, 0],
  },
  {
    id: 'ndvi_mon_30m',
    file: 'NDVI_Trend_Mon_2016_2025.tif',
    title: 'NDVI Trend — Monitoring Era (2016–2025, 30m)',
    shortTitle: 'NDVI Trend 2016–2025 (30m)',
    category: 'dynamics',
    era: '2016–2025',
    resolutionLabel: '30 m (Harmonized)',
    description: 'Harmonized 30m NDVI trend for 2016–2025 directly comparable to the 2000–2015 baseline. Positive greening expanded nearly 5× across Kajiado West.',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Increasing Greenness / Expansion (+1)', color: '#10b981' },
      { value: -1, label: 'Declining Greenness (-1)', color: '#ef4444' },
      { value: 0, label: 'Stable (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#10b981', 230) : v === -1 ? hexToRgba('#ef4444', 225) : [0, 0, 0, 0],
  },
  {
    id: 'ndvi_base',
    file: 'NDVI_Trend_Base_2000_2015.tif',
    title: 'NDVI Trend — Baseline Era (2000–2015, 30m)',
    shortTitle: 'NDVI Trend 2000–2015 (30m)',
    category: 'dynamics',
    era: '2000–2015',
    resolutionLabel: '30 m (Landsat)',
    description: 'Historical baseline vegetation trend (2000–2015). Over 52% of all subcounty greening during this baseline era was already concentrated inside Magadi Ward (Nguruman).',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Early Greening / Invasion Seed (+1)', color: '#10b981' },
      { value: -1, label: 'Baseline Decline (-1)', color: '#ef4444' },
      { value: 0, label: 'Stable (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#10b981', 230) : v === -1 ? hexToRgba('#ef4444', 225) : [0, 0, 0, 0],
  },
  {
    id: 'agreement_ndvi_rue',
    file: 'Agreement_NDVI_vs_RUE.tif',
    title: 'NDVI vs. Rain-Use Efficiency (RUE) Agreement',
    shortTitle: 'NDVI vs. RUE Agreement',
    category: 'distribution',
    era: '2016–2025',
    resolutionLabel: '30 m',
    description: 'Cross-tabulates NDVI and RUE trends to separate woody Prosopis invasion (+2: both increasing) from rangeland degradation (-2: both declining) and decoupled areas (-1 / +1).',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 2, label: 'Both NDVI & RUE Increasing — Woody/Prosopis Front (+2)', color: '#059669' },
      { value: 1, label: 'NDVI Gain, RUE Divergent (+1)', color: '#38bdf8' },
      { value: -1, label: 'NDVI Loss, RUE Divergent (-1)', color: '#f59e0b' },
      { value: -2, label: 'Both NDVI & RUE Declining — Severe Degradation (-2)', color: '#dc2626' },
    ],
    colorFn: (v) => {
      if (v === 2) return hexToRgba('#059669', 235);
      if (v === 1) return hexToRgba('#38bdf8', 225);
      if (v === -1) return hexToRgba('#f59e0b', 225);
      if (v === -2) return hexToRgba('#dc2626', 240);
      return [0, 0, 0, 0];
    },
  },
  {
    id: 'rue_base',
    file: 'RUE_Trend_Base_2000_2015.tif',
    title: 'Rain-Use Efficiency (RUE) Trend — Baseline (2000–2015)',
    shortTitle: 'RUE Trend 2000–2015 (60m)',
    category: 'dynamics',
    era: '2000–2015',
    resolutionLabel: '60 m',
    description: 'Baseline RUE trend (2000–2015). Rangeland RUE predominantly declined (-1: 255.1 km²), while rare positive RUE (+1) clustered in Nguruman/Magadi.',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Increasing RUE (+1)', color: '#0ea5e9' },
      { value: -1, label: 'Declining RUE (-1)', color: '#f97316' },
      { value: 0, label: 'Stable (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#0ea5e9', 230) : v === -1 ? hexToRgba('#f97316', 230) : [0, 0, 0, 0],
  },
  {
    id: 'rue_mon_10m',
    file: 'RUE_Trend_Mon_2016_2025_10m.tif',
    title: 'Rain-Use Efficiency (RUE) Trend — Monitoring (2016–2025, 10m)',
    shortTitle: 'RUE Trend 2016–2025 (10m)',
    category: 'dynamics',
    era: '2016–2025',
    resolutionLabel: '10 m',
    description: 'High-resolution RUE trend (2016–2025). Extensive positive RUE (+1, 20.9% of subcounty) reflects deep-rooted woody canopies decoupling greenness from seasonal rainfall.',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Positive RUE / Rainfall Decoupling (+1)', color: '#0ea5e9' },
      { value: -1, label: 'Declining RUE (-1)', color: '#f97316' },
      { value: 0, label: 'Stable (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#0ea5e9', 225) : v === -1 ? hexToRgba('#f97316', 230) : [0, 0, 0, 0],
  },
  {
    id: 'rue_mon_60m',
    file: 'RUE_Trend_Mon_2016_2025.tif',
    title: 'Rain-Use Efficiency (RUE) Trend — Monitoring (2016–2025, 60m)',
    shortTitle: 'RUE Trend 2016–2025 (60m)',
    category: 'dynamics',
    era: '2016–2025',
    resolutionLabel: '60 m',
    description: 'Monitoring era RUE trend at 60m resolution for direct comparison against the 2000–2015 RUE baseline.',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Positive RUE (+1)', color: '#0ea5e9' },
      { value: -1, label: 'Declining RUE (-1)', color: '#f97316' },
      { value: 0, label: 'Stable (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#0ea5e9', 225) : v === -1 ? hexToRgba('#f97316', 230) : [0, 0, 0, 0],
  },
  {
    id: 'lcc_deg_2000_2015',
    file: 'KajiadoWest_LCC_Degradation_2000_2015.tif',
    title: 'Land Cover Degradation (2000–2015)',
    shortTitle: 'LCC Degradation 2000–2015',
    category: 'dynamics',
    era: '2000–2015',
    resolutionLabel: '30 m',
    description: 'Baseline land-cover change & degradation surface (2000–2015).',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Positive Cover Gain (+1)', color: '#22c55e' },
      { value: -1, label: 'Degradation / Cover Loss (-1)', color: '#dc2626' },
      { value: 0, label: 'Unchanged (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#22c55e', 225) : v === -1 ? hexToRgba('#dc2626', 225) : [0, 0, 0, 0],
  },
  {
    id: 'deg_2015_2022',
    file: 'KajiadoWest_Degradation_2015_2022.tif',
    title: 'Rangeland Degradation (2015–2022)',
    shortTitle: 'Degradation 2015–2022',
    category: 'dynamics',
    era: '2015–2022',
    resolutionLabel: '30 m',
    description: 'Recent degradation surface (2015–2022). Degradation intensified in Magadi Ward from 7.64% (2000–2015) to 11.27% (2015–2022).',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Woody / Canopy Gain (+1)', color: '#22c55e' },
      { value: -1, label: 'Rangeland Degradation (-1)', color: '#dc2626' },
      { value: 0, label: 'Unchanged (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#22c55e', 225) : v === -1 ? hexToRgba('#dc2626', 225) : [0, 0, 0, 0],
  },
  {
    id: 'hotspots',
    file: 'Hotspots_NDVI_and_RUE_decline.tif',
    title: 'Concurrent NDVI & RUE Decline Hotspots',
    shortTitle: 'Dual-Decline Hotspots',
    category: 'distribution',
    era: '2016–2025',
    resolutionLabel: '30 m',
    description: 'Critical degradation hotspots where both NDVI and RUE decline simultaneously. 93% of all subcounty hotspots (4.0 of 4.3 km²) lie in Magadi Ward.',
    type: 'categorical',
    sparsePriority: true,
    legend: [
      { value: 1, label: 'Dual-Decline Hotspot (1)', color: '#e11d48' },
      { value: 0, label: 'Non-Hotspot (0)', color: 'transparent' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#e11d48', 250) : [0, 0, 0, 0],
  },
  {
    id: 'ecoclusters',
    file: 'EcoClusters_2000_2015.tif',
    title: 'Baseline Ecological Clusters (2000–2015)',
    shortTitle: 'EcoClusters 2000–2015',
    category: 'distribution',
    era: '2000–2015',
    resolutionLabel: '200 m',
    description: 'Five ecological baseline clusters stratifying Kajiado West from arid Magadi Rift floor (Cluster 0) and riparian/floodplain corridors (Cluster 2) to upland escarpment woodlands (Cluster 4).',
    type: 'categorical',
    sparsePriority: false,
    legend: [
      { value: 0, label: 'Cluster 0 — Arid Rift Basin & Bare Flats', color: '#d97706' },
      { value: 1, label: 'Cluster 1 — Semi-Arid Open Shrubland', color: '#eab308' },
      { value: 2, label: 'Cluster 2 — Riparian & Floodplain Zone', color: '#06b6d4' },
      { value: 3, label: 'Cluster 3 — Savanna Grazing Plains', color: '#84cc16' },
      { value: 4, label: 'Cluster 4 — Escarpment & Upland Woodland', color: '#15803d' },
    ],
    colorFn: (v) => {
      const map = {
        0: hexToRgba('#d97706', 185),
        1: hexToRgba('#eab308', 185),
        2: hexToRgba('#06b6d4', 210),
        3: hexToRgba('#84cc16', 185),
        4: hexToRgba('#15803d', 195),
      };
      return map[v] || [0, 0, 0, 0];
    },
  },
  {
    id: 'ndvi_step_2016',
    file: 'NDVI_Step_2016.tif',
    title: '2016 NDVI Breakpoint Step Change',
    shortTitle: 'NDVI Step Change (2016)',
    category: 'dynamics',
    era: '2016',
    resolutionLabel: '30 m',
    description: 'Magnitude of abrupt NDVI shift at the 2016 sensor/regime transition (-0.75 to +0.51). Positive values indicate sharp canopy thickening.',
    type: 'continuous',
    sparsePriority: false,
    legend: [
      { value: 0.35, label: 'Strong Positive Step (+0.35 to +0.51)', color: '#059669' },
      { value: 0.1, label: 'Moderate Increase (+0.05 to +0.35)', color: '#6ee7b7' },
      { value: 0, label: 'Near-Zero Shift (-0.05 to +0.05)', color: '#f1f5f9' },
      { value: -0.35, label: 'Negative Step (-0.75 to -0.05)', color: '#dc2626' },
    ],
    colorFn: (v) => {
      if (Math.abs(v) < 0.04) return [0, 0, 0, 0];
      if (v >= 0.04) return lerpColor([110, 231, 183, 175], [5, 150, 105, 240], (v - 0.04) / 0.35);
      return lerpColor([252, 165, 165, 175], [220, 38, 38, 240], (-v - 0.04) / 0.35);
    },
  },
  {
    id: 'agreement_10m_60m',
    file: 'Agreement_NDVI_10m_vs_60m.tif',
    title: 'Multi-Scale Agreement (10m vs. 60m)',
    shortTitle: 'Scale Agreement (10m vs 60m)',
    category: 'quality',
    era: '2016–2025',
    resolutionLabel: '30 m',
    description: 'Spatial consistency between 10m Sentinel-2 and 60m trend detections (95.4% agreement across Kajiado West).',
    type: 'categorical',
    sparsePriority: false,
    legend: [
      { value: 1, label: 'Cross-Scale Agreement (1)', color: '#2563eb' },
      { value: 0, label: 'Scale Divergence (0)', color: '#f97316' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#2563eb', 145) : v === 0 ? hexToRgba('#f97316', 225) : [0, 0, 0, 0],
  },
  {
    id: 'reliability_mask',
    file: 'ReliabilityMask.tif',
    title: 'Pixel Reliability Mask',
    shortTitle: 'Reliability Mask',
    category: 'quality',
    era: '2000–2025',
    resolutionLabel: '30 m',
    description: 'Quality assurance mask highlighting observations with sufficient cloud-free time-series coverage (80.2% reliable in Kajiado West).',
    type: 'categorical',
    sparsePriority: false,
    legend: [
      { value: 1, label: 'Reliable Time Series (1)', color: '#0d9488' },
      { value: 0, label: 'Masked / Low Confidence (0)', color: '#94a3b8' },
    ],
    colorFn: (v) => v === 1 ? hexToRgba('#0d9488', 150) : v === 0 ? hexToRgba('#64748b', 140) : [0, 0, 0, 0],
  },
  {
    id: 'residual_bias',
    file: 'ResidualBias_MODIS_mean_2016_2025.tif',
    title: 'MODIS Mean Residual Bias (2016–2025)',
    shortTitle: 'MODIS Residual Bias',
    category: 'quality',
    era: '2016–2025',
    resolutionLabel: '250 m',
    description: 'Mean residual difference between harmonized sensors and MODIS reference (range -0.36 to +0.27, mean -0.064).',
    type: 'continuous',
    sparsePriority: false,
    legend: [
      { value: 0.25, label: 'Positive Bias (+0.05 to +0.27)', color: '#0d9488' },
      { value: 0, label: 'Near-Zero Bias (-0.05 to +0.05)', color: '#fef3c7' },
      { value: -0.35, label: 'Negative Bias (-0.36 to -0.05)', color: '#be123c' },
    ],
    colorFn: (v) => {
      if (v >= 0) return lerpColor([254, 243, 199, 175], [13, 148, 136, 225], v / 0.22);
      return lerpColor([254, 243, 199, 175], [190, 18, 60, 225], -v / 0.28);
    },
  },
];

// Build raster PNG + per-ward stats
const MAX_DIM = 1200;
const layerOutputs = [];
const wardStatsByLayer = {};

console.log('2. Rendering PNG overlays & computing ward-level statistics...');
for (const cfg of LAYER_CONFIGS) {
  const fullPath = path.join(PROC_DIR, cfg.file);
  const tiff = await fromFile(fullPath);
  const img = await tiff.getImage();
  const W = img.getWidth();
  const H = img.getHeight();
  const bbox = img.getBoundingBox(); // [minX, minY, maxX, maxY]
  const nodata = img.getGDALNoData();

  // Target PNG dimensions preserving aspect ratio
  const scale = Math.max(1, Math.max(W, H) / MAX_DIM);
  const outW = Math.round(W / scale);
  const outH = Math.round(H / scale);

  // Read at full resolution if <= 3128x4895 (~15M pixels) for crisp sparse priority downsampling!
  const readFull = (W * H) <= 16000000;
  const rW = readFull ? W : Math.min(W, outW * 2);
  const rH = readFull ? H : Math.min(H, outH * 2);
  const rasters = await img.readRasters({ width: rW, height: rH });
  const src = rasters[0];

  const png = new PNG({ width: outW, height: outH });
  const dxOut = (bbox[2] - bbox[0]) / outW;
  const dyOut = (bbox[3] - bbox[1]) / outH;

  const kmPerDegLat = 110.574;
  const kmPerDegLon = 111.320 * Math.cos((-1.7 * Math.PI) / 180);
  const pixKm2 = (dxOut * kmPerDegLon) * (dyOut * kmPerDegLat);

  const kwStat = { total: 0, counts: {}, sum: 0, min: Infinity, max: -Infinity };
  const wardStats = {};
  for (const w of wardEntries) {
    wardStats[w.name] = { total: 0, counts: {}, sum: 0, min: Infinity, max: -Infinity };
  }

  for (let row = 0; row < outH; row++) {
    const lat = bbox[3] - (row + 0.5) * dyOut;
    const srcRow0 = Math.floor((row * rH) / outH);
    const srcRow1 = Math.max(srcRow0 + 1, Math.floor(((row + 1) * rH) / outH));

    for (let col = 0; col < outW; col++) {
      const lon = bbox[0] + (col + 0.5) * dxOut;
      const idx = (row * outW + col) * 4;

      const wIdx = lookupWardIdx(lon, lat);
      if (wIdx === 0) {
        png.data[idx] = 0; png.data[idx + 1] = 0; png.data[idx + 2] = 0; png.data[idx + 3] = 0;
        continue;
      }

      const srcCol0 = Math.floor((col * rW) / outW);
      const srcCol1 = Math.max(srcCol0 + 1, Math.floor(((col + 1) * rW) / outW));

      let val = null;
      if (cfg.sparsePriority) {
        let fallback = null;
        for (let sr = srcRow0; sr < srcRow1; sr++) {
          for (let sc = srcCol0; sc < srcCol1; sc++) {
            const sv = src[sr * rW + sc];
            if (sv === null || !Number.isFinite(sv) || (nodata !== null && sv === nodata)) continue;
            if (sv !== 0) {
              if (val === null || Math.abs(sv) > Math.abs(val)) val = sv;
            } else if (fallback === null) {
              fallback = 0;
            }
          }
        }
        if (val === null) val = fallback;
      } else {
        const sr = Math.min(rH - 1, Math.floor(((row + 0.5) * rH) / outH));
        const sc = Math.min(rW - 1, Math.floor(((col + 0.5) * rW) / outW));
        const sv = src[sr * rW + sc];
        if (sv !== null && Number.isFinite(sv) && !(nodata !== null && sv === nodata)) {
          val = sv;
        }
      }

      if (val === null) {
        png.data[idx] = 0; png.data[idx + 1] = 0; png.data[idx + 2] = 0; png.data[idx + 3] = 0;
        continue;
      }

      const [r, g, b, a] = cfg.colorFn(val);
      png.data[idx] = r;
      png.data[idx + 1] = g;
      png.data[idx + 2] = b;
      png.data[idx + 3] = a;

      // Record stats on center pixel for unbiased area estimates
      const csr = Math.min(rH - 1, Math.floor(((row + 0.5) * rH) / outH));
      const csc = Math.min(rW - 1, Math.floor(((col + 0.5) * rW) / outW));
      const cval = src[csr * rW + csc];
      if (cval !== null && Number.isFinite(cval) && !(nodata !== null && cval === nodata)) {
        kwStat.total++;
        if (cfg.type === 'continuous') {
          kwStat.sum += cval;
          if (cval < kwStat.min) kwStat.min = cval;
          if (cval > kwStat.max) kwStat.max = cval;
        } else {
          const k = String(Math.round(cval));
          kwStat.counts[k] = (kwStat.counts[k] || 0) + 1;
        }

        if (wIdx >= 1 && wIdx <= wardEntries.length) {
          const ws = wardStats[wardEntries[wIdx - 1].name];
          ws.total++;
          if (cfg.type === 'continuous') {
            ws.sum += cval;
            if (cval < ws.min) ws.min = cval;
            if (cval > ws.max) ws.max = cval;
          } else {
            const k = String(Math.round(cval));
            ws.counts[k] = (ws.counts[k] || 0) + 1;
          }
        }
      }
    }
  }

  const outPngName = `${cfg.id}.png`;
  fs.writeFileSync(path.join(OUT_LAYERS, outPngName), PNG.sync.write(png));

  const formatStat = (st) => {
    if (cfg.type === 'continuous') {
      return {
        areaKm2: Number((st.total * pixKm2).toFixed(1)),
        min: st.total ? Number(st.min.toFixed(4)) : null,
        max: st.total ? Number(st.max.toFixed(4)) : null,
        mean: st.total ? Number((st.sum / st.total).toFixed(4)) : null,
      };
    }
    const classes = {};
    for (const [k, count] of Object.entries(st.counts)) {
      classes[k] = {
        pct: st.total ? Number(((count / st.total) * 100).toFixed(2)) : 0,
        km2: Number((count * pixKm2).toFixed(1)),
      };
    }
    return {
      areaKm2: Number((st.total * pixKm2).toFixed(1)),
      classes,
    };
  };

  const formattedWards = {};
  for (const w of wardEntries) {
    formattedWards[w.name] = formatStat(wardStats[w.name]);
  }
  const summaryStats = {
    kajiadoWest: formatStat(kwStat),
    wards: formattedWards,
  };
  wardStatsByLayer[cfg.id] = summaryStats;

  layerOutputs.push({
    id: cfg.id,
    file: cfg.file,
    pngPath: `/layers/${outPngName}`,
    title: cfg.title,
    shortTitle: cfg.shortTitle,
    category: cfg.category,
    era: cfg.era,
    resolutionLabel: cfg.resolutionLabel,
    description: cfg.description,
    type: cfg.type,
    bounds: [[Number(bbox[1].toFixed(6)), Number(bbox[0].toFixed(6))], [Number(bbox[3].toFixed(6)), Number(bbox[2].toFixed(6))]],
    nativeSize: `${W} × ${H}`,
    fileSizeMB: Number((fs.statSync(fullPath).size / 1048576).toFixed(2)),
    legend: cfg.legend,
    stats: summaryStats,
  });
  console.log(`   Rendered ${outPngName} (${outW}×${outH})`);
}

fs.writeFileSync(path.join(OUT_DATA, 'layers.json'), JSON.stringify(layerOutputs, null, 2));
fs.writeFileSync(path.join(OUT_DATA, 'stats.json'), JSON.stringify(wardStatsByLayer, null, 2));
console.log('Done! Generated public/geo, public/layers, src/data/layers.json & stats.json');
