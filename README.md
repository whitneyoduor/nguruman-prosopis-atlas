# Nguruman Prosopis Invasion & Rangeland Observatory

An interactive Web GIS atlas, empirical synthesis dashboard, and spatial dataset portal mapping ***Prosopis juliflora*** (*Mathenge*) distribution and 25-year rangeland dynamics across **Nguruman / Magadi Ward** and **Kajiado West Subcounty, Kenya** (2000–2025).

## Features

- **Project Overview & Research Findings** — Synthesis of 2000–2015 baseline vs. 2016–2025 monitoring trends (NDVI, Rain-Use Efficiency, and Land Cover Degradation) across all 5 Kajiado West wards (`Magadi`, `Ewuaso Oonkidong'I`, `Iloodokilani`, `Keekonyokie`, `Mosiro`).
- **Interactive Distribution Map (Leaflet)** — Zoom, pan, switch basemaps (Satellite, Terrain, Streets, Dark), adjust raster opacity, toggle administrative boundaries and Nguruman landmarks, and explore:
  - **Stage-C Final 10m *Prosopis* Mosaic** (`T36MZC + T36MZD`, 6-model ensemble: RF, XGB, HGB, Stacked Logit, MLP, TabPFN_V2; threshold `0.615`)
  - **Calibrated Probability, Ensemble Vote Fraction & Applicability/Uncertainty**
  - **NDVI vs. RUE Agreement, EcoClusters (2000–2015), & Dual-Decline Hotspots**
- **Invasion Dynamics (2000–2025)** — Synchronized **Side-by-Side Swipe Comparison** and **Temporal Timeline Player** comparing 2000–2015 Baseline vs. 2016 Breakpoint vs. 2016–2025 Monitoring.
- **Spatial Datasets & Downloads** — Direct streaming downloads for GeoTIFF rasters (`Proccessed_Data` and `KajiadoWest_Prosopis_StageC_FINAL_2tile_mosaic_10m.tif`), zipped Shapefile bundles (`shapefiles`), and GeoJSON exports.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm start        # serve production build
```

## Regenerating Web Overlays & Statistics

Pre-rendered PNG map layers (`public/layers/`), GeoJSON boundaries (`public/geo/`), and ward statistics (`src/data/layers.json`, `src/data/stats.json`) can be regenerated from local source GeoTIFFs and Shapefiles via:

```bash
npm run prepare:assets
node scripts/process-stagec.mjs
```
