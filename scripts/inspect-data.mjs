import fs from 'fs';
import path from 'path';
import { fromFile } from 'geotiff';
import * as shapefile from 'shapefile';

const PROC_DIR = 'C:\\Users\\HP\\Downloads\\Proccessed_Data';
const SHP_DIR = 'C:\\Users\\HP\\Downloads\\shapefiles\\shapefiles';

async function inspectTifs() {
  const files = fs.readdirSync(PROC_DIR).filter(f => f.endsWith('.tif')).sort();
  console.log('=== GEOTIFF FILES ===');
  for (const file of files) {
    const fullPath = path.join(PROC_DIR, file);
    try {
      const tiff = await fromFile(fullPath);
      const image = await tiff.getImage();
      const width = image.getWidth();
      const height = image.getHeight();
      const samples = image.getSamplesPerPixel();
      const bbox = image.getBoundingBox();
      const res = image.getResolution();
      const geoKeys = image.getGeoKeys();
      const nodata = image.getGDALNoData();
      const fileDir = image.fileDirectory;
      const gdalMeta = image.getGDALMetadata();

      // Sample raster values (skip huge full read if > 20M pixels, or read strided)
      const totalPixels = width * height;
      let stats = [];
      const rasters = await image.readRasters({
        width: totalPixels > 4000000 ? Math.min(width, 1500) : width,
        height: totalPixels > 4000000 ? Math.min(height, 1500) : height,
      });

      for (let b = 0; b < rasters.length; b++) {
        const arr = rasters[b];
        let min = Infinity, max = -Infinity, sum = 0, valid = 0, zeros = 0;
        const uniq = new Map();
        for (let i = 0; i < arr.length; i++) {
          const v = arr[i];
          if (v === null || Number.isNaN(v) || (nodata !== null && v === nodata) || !Number.isFinite(v)) continue;
          valid++;
          if (v === 0) zeros++;
          if (v < min) min = v;
          if (v > max) max = v;
          sum += v;
          if (uniq.size <= 25) {
            const key = Number.isInteger(v) ? v : Number(v.toFixed(4));
            uniq.set(key, (uniq.get(key) || 0) + 1);
          }
        }
        stats.push({
          band: b + 1,
          valid,
          totalSampled: arr.length,
          zeros,
          min: valid ? Number(min.toFixed(5)) : null,
          max: valid ? Number(max.toFixed(5)) : null,
          mean: valid ? Number((sum / valid).toFixed(5)) : null,
          uniqueSample: uniq.size <= 20 ? Object.fromEntries([...uniq.entries()].sort((a, b) => a[0] - b[0])) : `>${uniq.size} unique`
        });
      }

      console.log(JSON.stringify({
        file,
        sizeMB: Number((fs.statSync(fullPath).size / 1048576).toFixed(2)),
        width,
        height,
        samples,
        bbox: bbox.map(n => Number(n.toFixed(6))),
        resolution: res.map(n => Number(n.toFixed(8))),
        nodata,
        epsg: geoKeys?.ProjectedCSTypeGeoKey || geoKeys?.GeographicTypeGeoKey || null,
        gdalMeta: gdalMeta || null,
        stats
      }));
    } catch (err) {
      console.log(JSON.stringify({ file, error: err.message }));
    }
  }
}

async function inspectShps() {
  console.log('\n=== SHAPEFILES ===');
  const walk = (dir) => {
    let results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) results = results.concat(walk(full));
      else if (entry.name.endsWith('.shp')) results.push(full);
    }
    return results;
  };

  for (const shpPath of walk(SHP_DIR)) {
    try {
      const dbfPath = shpPath.replace(/\.shp$/i, '.dbf');
      const source = await shapefile.open(shpPath, fs.existsSync(dbfPath) ? dbfPath : undefined);
      let count = 0;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const sampleProps = [];
      let geomType = null;
      while (true) {
        const res = await source.read();
        if (res.done) break;
        count++;
        const f = res.value;
        if (!geomType && f.geometry) geomType = f.geometry.type;
        if (sampleProps.length < 5) sampleProps.push(f.properties);
        const scanCoords = (c) => {
          if (!Array.isArray(c)) return;
          if (typeof c[0] === 'number') {
            if (c[0] < minX) minX = c[0];
            if (c[0] > maxX) maxX = c[0];
            if (c[1] < minY) minY = c[1];
            if (c[1] > maxY) maxY = c[1];
          } else {
            for (const sub of c) scanCoords(sub);
          }
        };
        if (f.geometry?.coordinates) scanCoords(f.geometry.coordinates);
      }
      console.log(JSON.stringify({
        file: path.relative(SHP_DIR, shpPath),
        count,
        geomType,
        bbox: [minX, minY, maxX, maxY].map(n => Number(n.toFixed(6))),
        sampleProps
      }));
    } catch (err) {
      console.log(JSON.stringify({ file: path.relative(SHP_DIR, shpPath), error: err.message }));
    }
  }
}

await inspectTifs();
await inspectShps();
