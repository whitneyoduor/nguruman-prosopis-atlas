import fs from 'fs';
import path from 'path';
import { fromFile } from 'geotiff';
import proj4 from 'proj4';
import { PNG } from 'pngjs';
import * as shapefile from 'shapefile';

const STAGEC_PATH = 'C:\\Users\\HP\\Downloads\\KajiadoWest_Prosopis_StageC_FINAL_2tile_mosaic_10m.tif';
const SHP_DIR = 'C:\\Users\\HP\\Downloads\\shapefiles\\shapefiles';
const ROOT = process.cwd();
const OUT_LAYERS = path.join(ROOT, 'public', 'layers');
const DATA_DIR = path.join(ROOT, 'src', 'data');

const UTM36S = '+proj=utm +zone=36 +south +datum=WGS84 +units=m +no_defs';
const WGS84 = 'EPSG:4326';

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
    for (let i = 1; i < geom.coordinates.length; i++) if (pointInRing(pt, geom.coordinates[i])) return false;
    return true;
  }
  if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates) {
      if (pointInRing(pt, poly[0])) {
        let inHole = false;
        for (let i = 1; i < poly.length; i++) if (pointInRing(pt, poly[i])) { inHole = true; break; }
        if (!inHole) return true;
      }
    }
  }
  return false;
}

function geomBBox(geom) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const scan = (c) => {
    if (typeof c[0] === 'number') {
      if (c[0] < minX) minX = c[0]; if (c[0] > maxX) maxX = c[0];
      if (c[1] < minY) minY = c[1]; if (c[1] > maxY) maxY = c[1];
    } else for (const s of c) scan(s);
  };
  scan(geom.coordinates);
  return [minX, minY, maxX, maxY];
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

console.log('Reading Stage-C 10m mosaic metadata...');
const tiff = await fromFile(STAGEC_PATH);
const img = await tiff.getImage();
const srcW = img.getWidth();
const srcH = img.getHeight();
const utmBBox = img.getBoundingBox(); // [minE, minN, maxE, maxN]

// Project 4 corners to WGS84
const corners = [
  proj4(UTM36S, WGS84, [utmBBox[0], utmBBox[1]]),
  proj4(UTM36S, WGS84, [utmBBox[2], utmBBox[1]]),
  proj4(UTM36S, WGS84, [utmBBox[0], utmBBox[3]]),
  proj4(UTM36S, WGS84, [utmBBox[2], utmBBox[3]]),
];
const minLon = Math.min(...corners.map(c => c[0]));
const maxLon = Math.max(...corners.map(c => c[0]));
const minLat = Math.min(...corners.map(c => c[1]));
const maxLat = Math.max(...corners.map(c => c[1]));
console.log('WGS84 extent:', [minLon, minLat, maxLon, maxLat].map(n => Number(n.toFixed(6))));

// Read only the 6 bands we need at ~1100 x 2100 resolution for fast web PNG & accurate stats
const rW = 1100;
const rH = 2100;
console.log(`Reading bands [0, 1, 2, 5, 6, 8] at ${rW}x${rH}...`);
const rasters = await img.readRasters({
  samples: [0, 1, 2, 5, 6, 8],
  width: rW,
  height: rH,
});
const [bProb, bClass, bInDom, bVote, bHighUnc, bApp] = rasters;

// Load wards for stats & masking
const kwFeats = await readAllFeatures(path.join(SHP_DIR, 'Level2_Kajiado_west_subcounty', 'Kajiado_West_subcounty.shp'));
const ken3Feats = await readAllFeatures(path.join(SHP_DIR, 'Kenya_all_shapefile', 'KEN_adm3.shp'));
const kwWards = ken3Feats.filter(f => f.properties.NAME_2 === 'Kajiado West');
const wardEntries = kwWards.map((w, i) => ({
  idx: i + 1,
  name: w.properties.NAME_3,
  geom: w.geometry,
  bbox: geomBBox(w.geometry),
}));
const kwGeom = kwFeats[0].geometry;

// Output WGS84 PNG grid dimensions
const outW = 900;
const outH = Math.round(outW * ((maxLat - minLat) / (maxLon - minLon)));
const dxOut = (maxLon - minLon) / outW;
const dyOut = (maxLat - minLat) / outH;
const dxUtm = (utmBBox[2] - utmBBox[0]) / rW;
const dyUtm = (utmBBox[3] - utmBBox[1]) / rH;

const kmPerDegLat = 110.574;
const kmPerDegLon = 111.320 * Math.cos((-1.7 * Math.PI) / 180);
const pixKm2 = (dxOut * kmPerDegLon) * (dyOut * kmPerDegLat);

// Precompute source index + ward index for each output WGS84 pixel
console.log(`Reprojecting onto ${outW}x${outH} WGS84 grid...`);
const srcIdxGrid = new Int32Array(outW * outH).fill(-1);
const wardIdxGrid = new Uint8Array(outW * outH);

for (let row = 0; row < outH; row++) {
  const lat = maxLat - (row + 0.5) * dyOut;
  for (let col = 0; col < outW; col++) {
    const lon = minLon + (col + 0.5) * dxOut;
    const pIdx = row * outW + col;

    // Check ward membership
    let wIdx = 0;
    for (const w of wardEntries) {
      if (lon >= w.bbox[0] && lon <= w.bbox[2] && lat >= w.bbox[1] && lat <= w.bbox[3] && pointInGeom([lon, lat], w.geom)) {
        wIdx = w.idx;
        break;
      }
    }
    if (!wIdx && pointInGeom([lon, lat], kwGeom)) wIdx = 255;
    if (wIdx === 0) continue;

    const [easting, northing] = proj4(WGS84, UTM36S, [lon, lat]);
    const sc = Math.floor((easting - utmBBox[0]) / dxUtm);
    const sr = Math.floor((utmBBox[3] - northing) / dyUtm);
    if (sc < 0 || sc >= rW || sr < 0 || sr >= rH) continue;

    const sIdx = sr * rW + sc;
    if (!Number.isFinite(bProb[sIdx])) continue;

    srcIdxGrid[pIdx] = sIdx;
    wardIdxGrid[pIdx] = wIdx;
  }
}

const hexToRgba = (hex, a = 235) => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
};

function lerp(c1, c2, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k),
    Math.round(c1[3] + (c2[3] - c1[3]) * k),
  ];
}

const STAGEC_CONFIGS = [
  {
    id: 'stagec_prosopis_class',
    title: 'Prosopis Presence — Stage-C Final Ensemble (10m)',
    shortTitle: 'Prosopis Distribution (Stage-C 10m)',
    category: 'distribution',
    era: '2016–2025 (Stage-C)',
    resolutionLabel: '10 m (Sentinel-2 Mosaic)',
    description: 'Final Stage-C two-tile Sentinel-2 (T36MZC + T36MZD) 10m Prosopis juliflora distribution derived from a 6-model ensemble (RF, XGB, HGB, Stacked Logit, MLP, TabPFN_V2) at calibrated decision threshold 0.615, stratified by training domain applicability.',
    type: 'categorical',
    legend: [
      { value: 2, label: 'Prosopis Present — In Training Domain (2)', color: '#059669' },
      { value: 1, label: 'Prosopis Present — Extrapolated / Out-of-Domain (1)', color: '#f59e0b' },
      { value: 0, label: 'Non-Prosopis / Background (0)', color: 'transparent' },
    ],
    evalPixel: (sIdx) => {
      const cls = bClass[sIdx];
      const app = bApp[sIdx];
      if (cls === 1 && app === 1) return 2;
      if (cls === 1) return 1;
      return 0;
    },
    colorFn: (v) => v === 2 ? hexToRgba('#059669', 240) : v === 1 ? hexToRgba('#f59e0b', 230) : [0, 0, 0, 0],
  },
  {
    id: 'stagec_prosopis_prob',
    title: 'Prosopis Calibrated Probability Surface (Stage-C 10m)',
    shortTitle: 'Prosopis Probability (10m)',
    category: 'distribution',
    era: '2016–2025 (Stage-C)',
    resolutionLabel: '10 m (Sentinel-2 Mosaic)',
    description: 'Continuous calibrated ensemble consensus probability (0.03–0.92; classification threshold 0.615). Reveals dense invasion cores along Nguruman floodplains and transitional colonization fronts.',
    type: 'continuous',
    legend: [
      { value: 0.75, label: 'High Probability (≥ 0.75)', color: '#065f46' },
      { value: 0.615, label: 'Decision Threshold (0.615–0.75)', color: '#10b981' },
      { value: 0.45, label: 'Moderate / Transitional (0.45–0.615)', color: '#fbbf24' },
      { value: 0.25, label: 'Low Probability (< 0.45)', color: '#cbd5e1' },
    ],
    evalPixel: (sIdx) => bProb[sIdx],
    colorFn: (v) => {
      if (v < 0.30) return [0, 0, 0, 0];
      if (v < 0.48) return lerp([226, 232, 240, 110], [251, 191, 36, 195], (v - 0.30) / 0.18);
      if (v < 0.615) return lerp([251, 191, 36, 195], [16, 185, 129, 230], (v - 0.48) / 0.135);
      return lerp([16, 185, 129, 230], [6, 95, 70, 248], (v - 0.615) / 0.28);
    },
  },
  {
    id: 'stagec_vote_fraction',
    title: 'Ensemble Positive Vote Fraction (Stage-C 10m)',
    shortTitle: 'Ensemble Model Votes (10m)',
    category: 'distribution',
    era: '2016–2025 (Stage-C)',
    resolutionLabel: '10 m (Sentinel-2 Mosaic)',
    description: 'Fraction of deployment models (RF, XGB, HGB, MLP, etc.) voting positive for Prosopis presence (0%, 20%, 40%, 60%, 80%, 100%).',
    type: 'categorical',
    legend: [
      { value: 100, label: '100% Model Agreement (1.0)', color: '#065f46' },
      { value: 80, label: '80% Model Agreement (0.8)', color: '#10b981' },
      { value: 60, label: '60% Model Agreement (0.6)', color: '#38bdf8' },
      { value: 40, label: '40% Vote Fraction (0.4)', color: '#fbbf24' },
      { value: 20, label: '20% Vote Fraction (0.2)', color: '#e2e8f0' },
    ],
    evalPixel: (sIdx) => Math.round(bVote[sIdx] * 100),
    colorFn: (v) => {
      if (v >= 100) return hexToRgba('#065f46', 245);
      if (v >= 80) return hexToRgba('#10b981', 235);
      if (v >= 60) return hexToRgba('#38bdf8', 225);
      if (v >= 40) return hexToRgba('#fbbf24', 195);
      return [0, 0, 0, 0];
    },
  },
  {
    id: 'stagec_applicability',
    title: 'Stage-C Area of Applicability & Uncertainty (10m)',
    shortTitle: 'Stage-C Applicability & QA (10m)',
    category: 'quality',
    era: '2016–2025 (Stage-C)',
    resolutionLabel: '10 m (Sentinel-2 Mosaic)',
    description: 'Combines training domain applicability (Band 9) and high-uncertainty flag (Band 7) across the two-tile Sentinel-2 mosaic.',
    type: 'categorical',
    legend: [
      { value: 2, label: 'In-Domain & High Confidence (2)', color: '#0d9488' },
      { value: 1, label: 'In-Domain & High Uncertainty (1)', color: '#f59e0b' },
      { value: 0, label: 'Outside Training Domain (0)', color: '#64748b' },
    ],
    evalPixel: (sIdx) => {
      if (bApp[sIdx] === 0) return 0;
      return bHighUnc[sIdx] === 1 ? 1 : 2;
    },
    colorFn: (v) => v === 2 ? hexToRgba('#0d9488', 165) : v === 1 ? hexToRgba('#f59e0b', 220) : hexToRgba('#64748b', 160),
  },
];

const stagecLayers = [];
const fileSizeMB = Number((fs.statSync(STAGEC_PATH).size / 1048576).toFixed(2));

for (const cfg of STAGEC_CONFIGS) {
  const png = new PNG({ width: outW, height: outH });
  const kwStat = { total: 0, counts: {}, sum: 0, min: Infinity, max: -Infinity };
  const wardStats = {};
  for (const w of wardEntries) wardStats[w.name] = { total: 0, counts: {}, sum: 0, min: Infinity, max: -Infinity };

  for (let pIdx = 0; pIdx < outW * outH; pIdx++) {
    const sIdx = srcIdxGrid[pIdx];
    const pixByte = pIdx * 4;
    if (sIdx < 0) {
      png.data[pixByte] = 0; png.data[pixByte + 1] = 0; png.data[pixByte + 2] = 0; png.data[pixByte + 3] = 0;
      continue;
    }

    const val = cfg.evalPixel(sIdx);
    const [r, g, b, a] = cfg.colorFn(val);
    png.data[pixByte] = r; png.data[pixByte + 1] = g; png.data[pixByte + 2] = b; png.data[pixByte + 3] = a;

    kwStat.total++;
    if (cfg.type === 'continuous') {
      kwStat.sum += val;
      if (val < kwStat.min) kwStat.min = val;
      if (val > kwStat.max) kwStat.max = val;
    } else {
      const k = String(val);
      kwStat.counts[k] = (kwStat.counts[k] || 0) + 1;
    }

    const wIdx = wardIdxGrid[pIdx];
    if (wIdx >= 1 && wIdx <= wardEntries.length) {
      const ws = wardStats[wardEntries[wIdx - 1].name];
      ws.total++;
      if (cfg.type === 'continuous') {
        ws.sum += val;
        if (val < ws.min) ws.min = val;
        if (val > ws.max) ws.max = val;
      } else {
        const k = String(val);
        ws.counts[k] = (ws.counts[k] || 0) + 1;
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
    return { areaKm2: Number((st.total * pixKm2).toFixed(1)), classes };
  };

  const formattedWards = {};
  for (const w of wardEntries) formattedWards[w.name] = formatStat(wardStats[w.name]);

  const statsObj = { kajiadoWest: formatStat(kwStat), wards: formattedWards };
  stagecLayers.push({
    id: cfg.id,
    file: 'KajiadoWest_Prosopis_StageC_FINAL_2tile_mosaic_10m.tif',
    pngPath: `/layers/${outPngName}`,
    title: cfg.title,
    shortTitle: cfg.shortTitle,
    category: cfg.category,
    era: cfg.era,
    resolutionLabel: cfg.resolutionLabel,
    description: cfg.description,
    type: cfg.type,
    bounds: [[Number(minLat.toFixed(6)), Number(minLon.toFixed(6))], [Number(maxLat.toFixed(6)), Number(maxLon.toFixed(6))]],
    nativeSize: `${srcW} × ${srcH} (16 bands)`,
    fileSizeMB,
    legend: cfg.legend,
    stats: statsObj,
  });
  console.log(`   Rendered ${outPngName}: Magadi=${JSON.stringify(formattedWards['Magadi'])}`);
}

// Merge Stage-C layers to the TOP of src/data/layers.json and src/data/stats.json
const existingLayers = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'layers.json'), 'utf8'))
  .filter(l => !l.id.startsWith('stagec_'));
const mergedLayers = [...stagecLayers, ...existingLayers];
fs.writeFileSync(path.join(DATA_DIR, 'layers.json'), JSON.stringify(mergedLayers, null, 2));

const existingStats = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'stats.json'), 'utf8'));
for (const l of stagecLayers) existingStats[l.id] = l.stats;
fs.writeFileSync(path.join(DATA_DIR, 'stats.json'), JSON.stringify(existingStats, null, 2));

console.log('Stage-C integration complete!');
