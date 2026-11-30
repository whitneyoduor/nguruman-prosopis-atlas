'use client';

import React, { useState } from 'react';
import {
  Compass,
  MapPin,
  TrendingUp,
  Layers,
  Download,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  Sprout,
} from 'lucide-react';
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
      {/* Sticky Navigation */}
      <header className="top-nav">
        <div className="container nav-inner">
          <a href="#overview" className="nav-brand">
            <div className="nav-badge">
              <Sprout size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', lineHeight: 1.15 }}>
                Nguruman Prosopis Observatory
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                Magadi Ward · Kajiado West, Kenya
              </div>
            </div>
          </a>

          <nav className="nav-links" aria-label="Primary navigation">
            <a href="#overview" className="nav-link">Overview</a>
            <a href="#findings" className="nav-link">Findings &amp; Results</a>
            <a href="#distribution" className="nav-link">Distribution Map</a>
            <a href="#dynamics" className="nav-link">Invasion Dynamics</a>
            <a href="#downloads" className="nav-link">Datasets</a>
          </nav>

          <a href="#downloads" className="nav-cta">
            <Download size={14} /> Spatial Data
          </a>
        </div>
      </header>

      {/* Hero & Introduction */}
      <section id="overview" className="hero">
        <div className="container">
          <div className="hero-grid">
            <div>
              <div className="hero-eyebrow">
                <MapPin size={13} /> Nguruman Escarpment &amp; Magadi Basin · 2000–2025
              </div>
              <h1>
                Mapping <em>Prosopis juliflora</em> Invasion &amp; Rangeland Dynamics in Nguruman
              </h1>
              <p className="hero-lead">
                The Nguruman landscape in Magadi Ward (Kajiado West Subcounty, southern Kenya) sits at the
                intersection of steep Rift Valley escarpment catchments, the Ewaso Ng’iro South alluvial
                floodplain, and semi-arid Maasai pastoral rangelands. Originally introduced to drylands for
                woodfuel and stabilization, invasive <em>Prosopis juliflora</em> (<em>Mathenge</em>) has
                aggressively colonized riverine corridors and grazing plains—replacing palatable native grasses
                while remaining evergreen through prolonged dry seasons.
              </p>

              <div className="hero-actions">
                <a href="#distribution" className="btn-primary">
                  <Compass size={17} /> Explore Distribution Map
                </a>
                <a href="#dynamics" className="btn-secondary">
                  <TrendingUp size={17} /> View 2000–2025 Spread
                </a>
                <a href="#downloads" className="btn-secondary">
                  <Download size={17} /> Download GeoTIFFs &amp; Shapefiles
                </a>
              </div>
            </div>

            <div className="hero-card">
              <h3>Project Scope &amp; Remote Sensing Framework</h3>
              <ul className="study-meta-list">
                <li>
                  <span>Focal Landscape</span>
                  <strong>Nguruman / Magadi Ward (2,385 km²)</strong>
                </li>
                <li>
                  <span>Subcounty Extent</span>
                  <strong>Kajiado West (7,941 km², 5 Wards)</strong>
                </li>
                <li>
                  <span>Stage-C 10m Mosaic</span>
                  <strong>T36MZC + T36MZD (6-Model Ensemble)</strong>
                </li>
                <li>
                  <span>Ensemble Models</span>
                  <strong>RF, XGB, HGB, Logit, MLP, TabPFN_V2</strong>
                </li>
                <li>
                  <span>Decision Threshold</span>
                  <strong className="font-mono">0.615 (Calibrated)</strong>
                </li>
                <li>
                  <span>Temporal Span</span>
                  <strong>2000–2015 Baseline → 2016–2025</strong>
                </li>
                <li>
                  <span>Coordinate Reference</span>
                  <strong className="font-mono">EPSG:32736 &amp; EPSG:4326</strong>
                </li>
              </ul>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="kpi-strip">
            <div className="kpi-card">
              <div className="kpi-label">Stage-C Mapped Prosopis (10m)</div>
              <div className="kpi-val">{kwStageCTotalKm2} km²</div>
              <div className="kpi-sub">
                {kwStageCTotalPct}% of mosaic · {magStageCTotalKm2} km² in Magadi Ward
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Greening / Woody Expansion</div>
              <div className="kpi-val">
                {kwNdviBase?.pct ?? 1.7}% → {kwNdviMon10?.pct ?? 8.7}%
              </div>
              <div className="kpi-sub">
                {kwNdviBase?.km2 ?? 137} km² (2000–15) to {kwNdviMon10?.km2 ?? 692} km² (2016–25, 10m)
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Dual-Decline Hotspots</div>
              <div className="kpi-val">
                {magHot?.km2 ?? 4.0} / {kwHot?.km2 ?? 4.3} km²
              </div>
              <div className="kpi-sub">
                93% of concurrent NDVI &amp; RUE decline hotspots sit in Magadi Ward
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Multi-Scale Validation</div>
              <div className="kpi-val">{agr10v60?.pct ?? 95.4}%</div>
              <div className="kpi-sub">
                10m vs. 60m agreement · {relMask?.pct ?? 80.2}% reliability coverage
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Research Findings & Results */}
      <section id="findings" className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Empirical Synthesis</div>
              <h2 className="section-title">Research Findings &amp; Landscape Results</h2>
              <p className="section-desc">
                Integrating 25 years of harmonized NDVI, Rain-Use Efficiency (RUE), and land-cover degradation
                surfaces reveals a clear ecological divergence between deep-rooted woody invasion and herbaceous
                rangeland decline across Nguruman and Kajiado West.
              </p>
            </div>
          </div>

          <div className="grid-3" style={{ marginBottom: 26 }}>
            <div className="card">
              <div style={{ display: 'inline-flex', padding: 9, borderRadius: 10, background: '#d1fae5', color: '#065f46', marginBottom: 12 }}>
                <TrendingUp size={20} />
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.12rem' }}>1. Fivefold Woody Greening Surge</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                During 2000–2015, positive NDVI trends covered just <strong>1.73% (137.3 km²)</strong> of Kajiado
                West—over half inside Magadi Ward (72.0 km²). In 2016–2025, positive greening expanded nearly{' '}
                <strong>5×</strong> to <strong>692.4 km² (8.72%)</strong> at 10m resolution, with{' '}
                <strong>209.8 km²</strong> concentrated across Magadi’s riverine and floodplain corridors.
              </p>
            </div>

            <div className="card">
              <div style={{ display: 'inline-flex', padding: 9, borderRadius: 10, background: '#e0f2fe', color: '#075985', marginBottom: 12 }}>
                <BarChart3 size={20} />
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.12rem' }}>2. RUE Decoupling via Deep Roots</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                Baseline RUE (2000–2015) was dominated by decline (<strong>255.1 km²</strong>). In 2016–2025,
                positive RUE jumped to <strong>20.85% (1,655.6 km²)</strong> subcounty-wide and{' '}
                <strong>326.6 km²</strong> in Magadi. Because <em>Prosopis</em> taps deep alluvial moisture,
                canopy NDVI stays elevated during dry spells—artificially inflating RUE while suppressing pasture grasses.
              </p>
            </div>

            <div className="card">
              <div style={{ display: 'inline-flex', padding: 9, borderRadius: 10, background: '#fee2e2', color: '#991b1b', marginBottom: 12 }}>
                <AlertTriangle size={20} />
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.12rem' }}>3. Intensified Degradation in Magadi</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                Rangeland degradation in Magadi Ward rose from <strong>7.64% (182.3 km²)</strong> in 2000–2015 to{' '}
                <strong>11.27% (268.7 km²)</strong> in 2015–2022—the highest ward rate in Kajiado West. Moreover,{' '}
                <strong>93%</strong> of all concurrent NDVI &amp; RUE decline hotspots (4.0 of 4.3 km²) are located
                within Magadi Ward.
              </p>
            </div>
          </div>

          <FindingsSection layers={layers} />
        </div>
      </section>

      {/* Interactive Distribution Map */}
      <section id="distribution" className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Interactive Web GIS</div>
              <h2 className="section-title">
                <em>Prosopis</em> Distribution, Agreement &amp; Ecological Clusters
              </h2>
              <p className="section-desc">
                Zoom, pan, and inspect all processed raster surfaces against Magadi Ward (Nguruman), all 5 Kajiado
                West wards, and field landmarks. Switch between satellite imagery, topographic terrain, and street
                basemaps.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="pill-btn"
                style={{ border: '1px solid var(--border-strong)', background: activeLayerId === 'stagec_prosopis_class' ? '#0e241d' : '#fff', color: activeLayerId === 'stagec_prosopis_class' ? '#fff' : 'inherit' }}
                onClick={() => setActiveLayerId('stagec_prosopis_class')}
              >
                <Layers size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                Stage-C Prosopis (10m)
              </button>
              <button
                type="button"
                className="pill-btn"
                style={{ border: '1px solid var(--border-strong)', background: activeLayerId === 'stagec_prosopis_prob' ? '#0e241d' : '#fff', color: activeLayerId === 'stagec_prosopis_prob' ? '#fff' : 'inherit' }}
                onClick={() => setActiveLayerId('stagec_prosopis_prob')}
              >
                Stage-C Probability
              </button>
              <button
                type="button"
                className="pill-btn"
                style={{ border: '1px solid var(--border-strong)', background: activeLayerId === 'agreement_ndvi_rue' ? '#0e241d' : '#fff', color: activeLayerId === 'agreement_ndvi_rue' ? '#fff' : 'inherit' }}
                onClick={() => setActiveLayerId('agreement_ndvi_rue')}
              >
                NDVI vs. RUE Agreement
              </button>
              <button
                type="button"
                className="pill-btn"
                style={{ border: '1px solid var(--border-strong)', background: activeLayerId === 'ecoclusters' ? '#0e241d' : '#fff', color: activeLayerId === 'ecoclusters' ? '#fff' : 'inherit' }}
                onClick={() => setActiveLayerId('ecoclusters')}
              >
                EcoClusters
              </button>
              <button
                type="button"
                className="pill-btn"
                style={{ border: '1px solid var(--border-strong)', background: activeLayerId === 'hotspots' ? '#0e241d' : '#fff', color: activeLayerId === 'hotspots' ? '#fff' : 'inherit' }}
                onClick={() => setActiveLayerId('hotspots')}
              >
                Decline Hotspots
              </button>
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
              <div className="section-kicker">Spatiotemporal Trajectory</div>
              <h2 className="section-title">Invasion Dynamics: How Spread Evolved (2000–2025)</h2>
              <p className="section-desc">
                Drag the split-screen divider to directly compare the <strong>2000–2015 Baseline</strong> (left)
                against the <strong>2016–2025 Monitoring</strong> surface (right), or switch to Timeline mode to
                animate step-changes across eras. Both panels zoom and pan in lockstep.
              </p>
            </div>
          </div>

          <InvasionDynamicsMap layers={layers} />
        </div>
      </section>

      {/* Datasets & Downloads */}
      <section id="downloads" className="section" style={{ borderBottom: 'none' }}>
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Open Spatial Repository</div>
              <h2 className="section-title">Spatial Datasets &amp; Direct Downloads</h2>
              <p className="section-desc">
                Download the original GeoTIFF rasters from <code className="font-mono">Proccessed_Data</code> and
                complete Shapefile bundles (or GeoJSONs) from <code className="font-mono">shapefiles</code>. Every
                button below streams directly from the local dataset directories.
              </p>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', color: '#065f46', fontWeight: 600 }}>
              <CheckCircle2 size={16} /> WGS 84 (EPSG:4326) · Ready for QGIS &amp; ArcGIS
            </div>
          </div>

          <DownloadsSection onPreviewLayer={handlePreviewLayer} />
        </div>
      </section>

      {/* Footer */}
      <footer style={{ background: '#0e241d', color: '#cbd5e1', padding: '32px 0', fontSize: '0.84rem' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <strong style={{ color: '#fff' }}>Nguruman Prosopis Invasion &amp; Rangeland Observatory</strong>
            <div style={{ color: '#94a3b8', marginTop: 4 }}>
              Magadi Ward &amp; Kajiado West Subcounty · Harmonized Landsat / Sentinel-2 / MODIS Analysis (2000–2025)
            </div>
          </div>
          <div className="font-mono" style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
            Data Sources: C:\Users\HP\Downloads\Proccessed_Data &amp; C:\Users\HP\Downloads\shapefiles
          </div>
        </div>
      </footer>
    </div>
  );
}
