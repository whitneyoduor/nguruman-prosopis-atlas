'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import type { LayerMetadata, CategoricalStat } from '@/types/atlas';
import DistributionMap from './DistributionMap';
import InvasionDynamicsMap from './InvasionDynamicsMap';
import FindingsSection from './FindingsSection';
import DownloadsSection from './DownloadsSection';

interface Props {
  layers: LayerMetadata[];
}

export default function AtlasApp({ layers }: Props) {
  const [activeLayerId, setActiveLayerId] = useState<string>('stagec_prosopis_class');

  const byId = Object.fromEntries(layers.map((l) => [l.id, l]));
  const kwStageCIn = (byId.stagec_prosopis_class?.stats.kajiadoWest as CategoricalStat)?.classes?.['2'];
  const kwStageCOut = (byId.stagec_prosopis_class?.stats.kajiadoWest as CategoricalStat)?.classes?.['1'];
  const kwStageCTotalKm2 = Number(((kwStageCIn?.km2 ?? 391.4) + (kwStageCOut?.km2 ?? 173.6)).toFixed(1));
  const kwStageCTotalPct = Number(((kwStageCIn?.pct ?? 5.29) + (kwStageCOut?.pct ?? 2.34)).toFixed(2));
  const magStageCIn = (byId.stagec_prosopis_class?.stats.wards?.['Magadi'] as CategoricalStat)?.classes?.['2'];
  const magStageCOut = (byId.stagec_prosopis_class?.stats.wards?.['Magadi'] as CategoricalStat)?.classes?.['1'];
  const magStageCTotalKm2 = Number(((magStageCIn?.km2 ?? 172.6) + (magStageCOut?.km2 ?? 54.9)).toFixed(1));

  const kwNdviBase = (byId.ndvi_base?.stats.kajiadoWest as CategoricalStat)?.classes?.['1'];
  const kwNdviMon10 = (byId.ndvi_mon_10m?.stats.kajiadoWest as CategoricalStat)?.classes?.['1'];
  const kwHot = (byId.hotspots?.stats.kajiadoWest as CategoricalStat)?.classes?.['1'];
  const magHot = (byId.hotspots?.stats.wards?.['Magadi'] as CategoricalStat)?.classes?.['1'];
  const agr10v60 = (byId.agreement_10m_60m?.stats.kajiadoWest as CategoricalStat)?.classes?.['1'];
  const relMask = (byId.reliability_mask?.stats.kajiadoWest as CategoricalStat)?.classes?.['1'];

  const handlePreviewLayer = (layerId: string) => {
    setActiveLayerId(layerId);
    const el = document.getElementById('distribution');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      {/* Institutional Classification Strip */}
      <div className="masthead-strip">
        <div className="container masthead-strip-inner font-mono">
          <span>Kajiado West Rangeland Monitoring Program · Nguruman Escarpment &amp; Magadi Basin</span>
          <span>Spatial Reference: EPSG:32736 / EPSG:4326 · Observation Window: 2000–2025</span>
        </div>
      </div>

      {/* Primary Navigation */}
      <header className="top-nav">
        <div className="container nav-inner">
          <a href="#overview" className="nav-brand">
            <span className="nav-title">Nguruman Prosopis Observatory</span>
            <span className="nav-subtitle">Geospatial Invasion Dynamics &amp; Rangeland Assessment</span>
          </a>

          <nav className="nav-links" aria-label="Primary navigation">
            <a href="#overview" className="nav-link">Project Overview</a>
            <a href="#findings" className="nav-link">Research Findings</a>
            <a href="#distribution" className="nav-link">Distribution Atlas</a>
            <a href="#dynamics" className="nav-link">Invasion Dynamics</a>
            <a href="#downloads" className="nav-link">Spatial Repository</a>
          </nav>

          <a href="#downloads" className="nav-cta">
            <Download size={14} /> Data Archive
          </a>
        </div>
      </header>

      {/* Editorial Introduction & Study Specifications */}
      <section id="overview" className="hero">
        <div className="container">
          <div className="hero-grid">
            <div>
              <div className="hero-kicker">
                Magadi Ward · Kajiado West Subcounty, Kenya
              </div>
              <h1>
                <em>Prosopis juliflora</em> Distribution and Multi-Decadal Rangeland Dynamics in Nguruman
              </h1>
              <p className="hero-lead">
                The Nguruman landscape occupies the western floor and footslopes of the southern Kenyan Rift
                Valley within Magadi Ward, linking the Nguruman Escarpment catchments and the Ewaso Ng’iro
                South alluvial floodplain to semi-arid pastoral commons. Following dryland introductions of{' '}
                <em>Prosopis juliflora</em> (<em>Mathenge</em>), deep-rooted evergreen thickets have
                progressively colonized riparian corridors and grazing lands, suppressing native herbaceous
                forage while decoupling canopy greenness from seasonal rainfall variability.
              </p>
              <p className="hero-lead" style={{ marginBottom: 24 }}>
                This portal integrates a <strong>10 m Stage-C multi-model ensemble classification</strong>{' '}
                (Sentinel-2 tiles T36MZC and T36MZD) with a harmonized <strong>25-year time series</strong>{' '}
                (2000–2015 Landsat baseline and 2016–2025 Sentinel-2 / MODIS monitoring) of Normalized Difference
                Vegetation Index (NDVI), Rain-Use Efficiency (RUE), and land-cover degradation surfaces.
              </p>

              <div className="hero-actions">
                <a href="#distribution" className="btn-primary">
                  Explore Distribution Maps
                </a>
                <a href="#dynamics" className="btn-secondary">
                  Examine Temporal Spread (2000–2025)
                </a>
                <a href="#downloads" className="btn-secondary">
                  Access GeoTIFF &amp; Shapefile Archive
                </a>
              </div>
            </div>

            <aside className="spec-panel" aria-label="Technical specifications">
              <h2 className="spec-panel-title">Technical Study Specifications</h2>
              <ul className="study-meta-list">
                <li>
                  <span>Focal Study Ward</span>
                  <strong>Magadi Ward / Nguruman (2,384.7 km²)</strong>
                </li>
                <li>
                  <span>Subcounty Domain</span>
                  <strong>Kajiado West (7,940.5 km² · 5 Wards)</strong>
                </li>
                <li>
                  <span>Stage-C 10 m Mosaic</span>
                  <strong>Sentinel-2 Union (T36MZC + T36MZD)</strong>
                </li>
                <li>
                  <span>Ensemble Architecture</span>
                  <strong>RF, XGB, HGB, Stacked Logit, MLP, TabPFN_V2</strong>
                </li>
                <li>
                  <span>Calibrated Threshold</span>
                  <strong className="font-mono">p ≥ 0.615 (16-Band Output)</strong>
                </li>
                <li>
                  <span>Time-Series Epochs</span>
                  <strong>2000–2015 Baseline · 2016–2025 Monitoring</strong>
                </li>
                <li>
                  <span>Spatial Reference</span>
                  <strong className="font-mono">EPSG:32736 &amp; EPSG:4326</strong>
                </li>
              </ul>
            </aside>
          </div>

          {/* Architectural Summary Metrics */}
          <div className="kpi-strip">
            <div className="kpi-card">
              <div className="kpi-label">Stage-C Mapped Prosopis (10 m)</div>
              <div className="kpi-val">{kwStageCTotalKm2} km²</div>
              <div className="kpi-sub">
                {kwStageCTotalPct}% of two-tile mosaic · {magStageCTotalKm2} km² in Magadi Ward
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Positive NDVI Trend Acceleration</div>
              <div className="kpi-val">
                {kwNdviBase?.pct ?? 1.7}% → {kwNdviMon10?.pct ?? 8.7}%
              </div>
              <div className="kpi-sub">
                {kwNdviBase?.km2 ?? 137} km² (2000–15) to {kwNdviMon10?.km2 ?? 692} km² (2016–25)
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Dual-Decline Hotspot Concentration</div>
              <div className="kpi-val">
                {magHot?.km2 ?? 4.0} / {kwHot?.km2 ?? 4.3} km²
              </div>
              <div className="kpi-sub">
                93.0% of concurrent NDVI &amp; RUE decline lies in Magadi Ward
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Cross-Scale Concordance</div>
              <div className="kpi-val">{agr10v60?.pct ?? 95.4}%</div>
              <div className="kpi-sub">
                10 m vs. 60 m agreement · {relMask?.pct ?? 80.2}% reliability mask
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Research Findings & Empirical Synthesis */}
      <section id="findings" className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Section 01 · Empirical Synthesis</div>
              <h2 className="section-title">Research Findings &amp; Landscape Results</h2>
              <p className="section-desc">
                Quantitative synthesis across Kajiado West’s five administrative wards contrasting baseline
                (2000–2015) and monitoring (2016–2025) vegetation trajectories with the 10 m Stage-C ensemble
                classification.
              </p>
            </div>
          </div>

          <div className="finding-grid">
            <div className="finding-cell">
              <div className="finding-num">FINDING 01 · CANOPY EXPANSION</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.12rem' }}>Fivefold Surge in Persistent Greening</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                During 2000–2015, significant positive NDVI trends occupied <strong>1.73% (137.3 km²)</strong>{' '}
                of Kajiado West, with <strong>52.4% (72.0 km²)</strong> concentrated in Magadi Ward. By
                2016–2025, positive NDVI trends expanded to <strong>692.4 km² (8.72%)</strong> at 10 m,
                closely matching the <strong>565.0 km²</strong> mapped by the Stage-C <em>Prosopis</em>{' '}
                ensemble (<strong>227.5 km²</strong> in Magadi Ward alone).
              </p>
            </div>

            <div className="finding-cell">
              <div className="finding-num">FINDING 02 · ECOHYDROLOGICAL SHIFT</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.12rem' }}>RUE Decoupling via Phreatophytic Roots</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Baseline Rain-Use Efficiency (2000–2015) was dominated by decline (<strong>255.1 km²</strong>{' '}
                vs. 42.7 km² positive). In 2016–2025, positive RUE trends expanded to{' '}
                <strong>1,655.6 km² (20.85%)</strong> subcounty-wide and <strong>326.6 km²</strong> in
                Magadi—reflecting deep-rooted woody thickets tapping alluvial groundwater and maintaining dry-season
                greenness independent of rainfall.
              </p>
            </div>

            <div className="finding-cell">
              <div className="finding-num">FINDING 03 · RANGELAND DEGRADATION</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.12rem' }}>Localized Grazing Loss in Magadi Ward</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Rangeland degradation in Magadi Ward intensified from <strong>7.64% (182.3 km²)</strong> in
                2000–2015 to <strong>11.27% (268.7 km²)</strong> in 2015–2022, the highest proportion of any
                ward in Kajiado West. Furthermore, <strong>93.0%</strong> of concurrent NDVI and RUE decline
                hotspots (<strong>4.0 of 4.3 km²</strong>) are located inside Magadi Ward.
              </p>
            </div>
          </div>

          <FindingsSection layers={layers} />
        </div>
      </section>

      {/* Interactive Distribution Map */}
      <section id="distribution" className="section section-alt">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Section 02 · Interactive Cartography (Map 1)</div>
              <h2 className="section-title">
                <em>Prosopis</em> Distribution, Probability &amp; Ecological Stratification
              </h2>
              <p className="section-desc">
                Pan, zoom, and inspect the 10 m Stage-C ensemble outputs alongside NDVI–RUE agreement, baseline
                ecological clusters, and quality masks overlaid on Magadi Ward and Kajiado West boundaries.
              </p>
            </div>
            <div className="pill-group">
              {[
                { id: 'stagec_prosopis_class', label: 'Stage-C Prosopis (10m)' },
                { id: 'stagec_prosopis_prob', label: 'Calibrated Probability' },
                { id: 'agreement_ndvi_rue', label: 'NDVI vs. RUE' },
                { id: 'ecoclusters', label: 'EcoClusters' },
                { id: 'hotspots', label: 'Decline Hotspots' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  className={`pill-btn ${activeLayerId === btn.id ? 'active' : ''}`}
                  onClick={() => setActiveLayerId(btn.id)}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          <DistributionMap
            layers={layers}
            activeLayerId={activeLayerId}
            onSelectLayer={setActiveLayerId}
          />
        </div>
      </section>

      {/* Invasion Dynamics Over Time */}
      <section id="dynamics" className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Section 03 · Spatiotemporal Trajectory (Map 2)</div>
              <h2 className="section-title">Invasion Dynamics: Temporal Expansion (2000–2025)</h2>
              <p className="section-desc">
                Compare the <strong>2000–2015 Baseline</strong> (left) directly against{' '}
                <strong>2016–2025 Monitoring</strong> (right) using the synchronized split-screen divider, or
                step through the multi-epoch timeline sequence.
              </p>
            </div>
          </div>

          <InvasionDynamicsMap layers={layers} />
        </div>
      </section>

      {/* Spatial Datasets & Downloads */}
      <section id="downloads" className="section section-alt" style={{ borderBottom: 'none' }}>
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Section 04 · Open Data Repository</div>
              <h2 className="section-title">Spatial Datasets &amp; Archive Downloads</h2>
              <p className="section-desc">
                Direct repository links to the Stage-C 10 m mosaic, processed GeoTIFF time-series layers
                (<code className="font-mono">Proccessed_Data</code>), and administrative Shapefiles
                (<code className="font-mono">shapefiles</code>). Compatible with QGIS, ArcGIS Pro, and Python/GDAL.
              </p>
            </div>
            <span className="badge badge-emerald" style={{ padding: '5px 10px' }}>
              EPSG:32736 &amp; EPSG:4326 · Direct Stream
            </span>
          </div>

          <DownloadsSection onPreviewLayer={handlePreviewLayer} />
        </div>
      </section>

      {/* Institutional Footer */}
      <footer style={{ background: 'var(--forest-900)', color: '#cbd5cf', padding: '28px 0', fontSize: '0.82rem' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '0.98rem', color: '#ffffff' }}>
              Nguruman Prosopis Observatory
            </div>
            <div style={{ color: '#9ca8a1', marginTop: 3 }}>
              Magadi Ward &amp; Kajiado West Subcounty · Landsat, Sentinel-2 &amp; MODIS Multi-Sensor Archive (2000–2025)
            </div>
          </div>
          <div className="font-mono" style={{ fontSize: '0.73rem', color: '#9ca8a1', textAlign: 'right' }}>
            <div>Datasets: Proccessed_Data · shapefiles · KajiadoWest_Prosopis_StageC_FINAL_2tile_mosaic_10m.tif</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
