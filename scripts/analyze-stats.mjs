import fs from 'fs';
import path from 'path';
import { fromFile } from 'geotiff';
import * as shapefile from 'shapefile';

const PROC_DIR = 'C:\\Users\\HP\\Downloads\\Proccessed_Data';
const SHP_DIR = 'C:\\Users\\HP\\Downloads\\shapefiles\\shapefiles';

// Ray-casting point in polygon for [lon, lat]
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

function pointInPolygon(pt, geom) {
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
  const source = await shapefile.open(shpPath, dbfPath);
  const feats = [];
  while (true) {
    const r = await source.read();
    if (r.done) break;
    feats.push(r.value);
  }
  return feats;
}

// List all wards in Kajiado West
const ken3 = await readAllFeatures(path.join(SHP_DIR, 'Kenya_all_shapefile', 'KEN_adm3.shp'));
const kajiadoWards = ken3.filter(f => f.properties.NAME_2 === 'Kajiado West' || f.properties.NAME_1 === 'Kajiado');
console.log('Kajiado West wards:', kajiadoWards.filter(f => f.properties.NAME_2 === 'Kajiado West').map(f => f.properties.NAME_3));

const magadiFeats = await readAllFeatures(path.join(SHP_DIR, 'Level3_Magadi_ward', 'Magadi_ward.shp'));
const magadiGeom = magadiFeats[0].geometry;
const kajiadoWestFeats = await readAllFeatures(path.join(SHP_DIR, 'Level2_Kajiado_west_subcounty', 'Kajiado_West_subcounty.shp'));
const kwGeom = kajiadoWestFeats[0].geometry;

// Check Harmonization_Coeffs_a_b.tif specifically
{
  const tiff = await fromFile(path.join(PROC_DIR, 'Harmonization_Coeffs_a_b.tif'));
  const img = await tiff.getImage();
  const r = await img.readRasters({ width: 500, height: 780 });
  let b1 = [], b2 = [];
  for (let i = 0; i < r[0].length; i++) {
    if (Number.isFinite(r[0][i]) && b1.length < 10) b1.push(r[0][i]);
    if (Number.isFinite(r[1][i]) && b2.length < 10) b2.push(r[1][i]);
  }
  console.log('Harmonization sample finite:', b1.length, b2.length, 'raw sample[0..5]:', Array.from(r[0].slice(0, 5)), Array.from(r[1].slice(0, 5)));
}

// Compute pixel-area-weighted stats for key rasters inside Kajiado West & inside Magadi Ward (Nguruman)
const rastersToAnalyze = [
  'NDVI_Trend_Base_2000_2015.tif',
  'NDVI_Trend_Mon_2016_2025.tif',
  'NDVI_Trend_Mon_2016_2025_10m.tif',
  'RUE_Trend_Base_2000_2015.tif',
  'RUE_Trend_Mon_2016_2025.tif',
  'RUE_Trend_Mon_2016_2025_10m.tif',
  'KajiadoWest_LCC_Degradation_2000_2015.tif',
  'KajiadoWest_Degradation_2015_2022.tif',
  'Agreement_NDVI_vs_RUE.tif',
  'EcoClusters_2000_2015.tif',
  'Hotspots_NDVI_and_RUE_decline.tif',
  'Agreement_NDVI_10m_vs_60m.tif',
  'ReliabilityMask.tif',
  'NDVI_Step_2016.tif',
  'ResidualBias_MODIS_mean_2016_2025.tif',
];

for (const fname of rastersToAnalyze) {
  const tiff = await fromFile(path.join(PROC_DIR, fname));
  const img = await tiff.getImage();
  const W = img.getWidth();
  const H = img.getHeight();
  const bbox = img.getBoundingBox();
  const nodata = img.getGDALNoData();

  // Sample at up to ~1200px height so it runs fast & accurate
  const scale = Math.max(1, Math.ceil(H / 1200));
  const sW = Math.round(W / scale);
  const sH = Math.round(H / scale);
  const rasters = await img.readRasters({ width: sW, height: sH });
  const data = rasters[0];

  const dx = (bbox[2] - bbox[0]) / sW;
  const dy = (bbox[3] - bbox[1]) / sH;
  // Approx pixel area in km2 at center lat (-1.7 deg)
  const kmPerDegLat = 110.574;
  const kmPerDegLon = 111.320 * Math.cos((-1.7 * Math.PI) / 180);
  const pixKm2 = (dx * kmPerDegLon) * (dy * kmPerDegLat);

  const kwCounts = new Map();
  const magCounts = new Map();
  let kwTotal = 0, magTotal = 0;
  let kwSum = 0, magSum = 0, kwMin = Infinity, kwMax = -Infinity, magMin = Infinity, magMax = -Infinity;
  const isContinuous = fname === 'NDVI_Step_2016.tif' || fname === 'ResidualBias_MODIS_mean_2016_2025.tif';

  for (let row = 0; row < sH; row++) {
    const lat = bbox[3] - (row + 0.5) * dy;
    for (let col = 0; col < sW; col++) {
      const lon = bbox[0] + (col + 0.5) * dx;
      const v = data[row * sW + col];
      if (v === null || !Number.isFinite(v) || (nodata !== null && v === nodata)) continue;
      const inKW = pointInPolygon([lon, lat], kwGeom);
      if (!inKW) continue;
      kwTotal++;
      if (isContinuous) {
        kwSum += v;
        if (v < kwMin) kwMin = v;
        if (v > kwMax) kwMax = v;
      } else {
        const k = Math.round(v * 100) / 100;
        kwCounts.set(k, (kwCounts.get(k) || 0) + 1);
      }

      if (lon >= 35.99 && lon <= 36.43 && lat >= -2.24 && lat <= -1.59 && pointInPolygon([lon, lat], magadiGeom)) {
        magTotal++;
        if (isContinuous) {
          magSum += v;
          if (v < magMin) magMin = v;
          if (v > magMax) magMax = v;
        } else {
          const k = Math.round(v * 100) / 100;
          magCounts.set(k, (magCounts.get(k) || 0) + 1);
        }
      }
    }
  }

  const fmtCounts = (m, tot) => {
    const out = {};
    for (const [k, c] of [...m.entries()].sort((a, b) => a[0] - b[0])) {
      out[k] = { pct: Number(((c / tot) * 100).toFixed(2)), km2: Number((c * pixKm2).toFixed(1)) };
    }
    return out;
  };

  console.log(JSON.stringify({
    file: fname,
    kwAreaKm2: Number((kwTotal * pixKm2).toFixed(1)),
    magAreaKm2: Number((magTotal * pixKm2).toFixed(1)),
    kwStats: isContinuous
      ? { min: Number(kwMin.toFixed(4)), max: Number(kwMax.toFixed(4)), mean: Number((kwSum / kwTotal).toFixed(4)) }
      : fmtCounts(kwCounts, kwTotal),
    magStats: isContinuous
      ? { min: Number(magMin.toFixed(4)), max: Number(magMax.toFixed(4)), mean: Number((magSum / magTotal).toFixed(4)) }
      : fmtCounts(magCounts, magTotal)
  }));
}
