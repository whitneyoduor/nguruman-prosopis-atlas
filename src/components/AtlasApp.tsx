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
          <span>Nguruman &amp; Kajiado West Rangeland Monitoring · Kenya</span>
          <span>Spatial Reference: EPSG:4326 · Survey: 2025 (with Historical Satellite Archive)</span>
        </div>
      </div>

      {/* Primary Navigation */}
      <header className="top-nav">
        <div className="container nav-inner">
          <a href="#overview" className="nav-brand">
            <span className="nav-title">Nguruman Prosopis Observatory</span>
            <span className="nav-subtitle">Magadi Ward &amp; Kajiado West Subcounty</span>
          </a>

          <nav className="nav-links" aria-label="Primary navigation">
            <a href="#overview" className="nav-link">Overview</a>
            <a href="#findings" className="nav-link">Findings</a>
            <a href="#distribution" className="nav-link">Distribution Map</a>
            <a href="#dynamics" className="nav-link">Invasion Dynamics</a>
            <a href="#downloads" className="nav-link">Datasets</a>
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
                Nguruman Escarpment &amp; Magadi Ward · 2025 Assessment
              </div>
              <h1>
                <em>Prosopis juliflora</em> Distribution and Rangeland Dynamics in Nguruman
              </h1>
              <p className="hero-lead">
                Located in Magadi Ward (Kajiado West Subcounty), the Nguruman floodplain and escarpment
                footslopes face rapid encroachment by invasive <em>Prosopis juliflora</em> (<em>Mathenge</em>),
                which replaces native pastoral grasses along riparian corridors while maintaining dry-season
                canopy greenness. Combining <strong>2025 field data and 10 m Sentinel-2 ensemble mapping</strong>{' '}
                with a <strong>historical satellite archive (2000–2015 baseline &amp; 2016–2025 trends)</strong>,
                this portal maps current invasion extent, historical spread, and downloadable spatial datasets.
              </p>

              <div className="hero-actions">
                <a href="#distribution" className="btn-primary">
                  Explore Distribution Map
                </a>
                <a href="#dynamics" className="btn-secondary">
                  View Invasion Dynamics
                </a>
                <a href="#downloads" className="btn-secondary">
                  Download Datasets
                </a>
              </div>
            </div>

            <aside className="spec-panel" aria-label="Technical specifications">
              <h2 className="spec-panel-title">Study Specifications</h2>
              <ul className="study-meta-list">
                <li>
                  <span>Focal Area</span>
                  <strong>Magadi Ward / Nguruman (2,384.7 km²)</strong>
                </li>
                <li>
                  <span>Subcounty Extent</span>
                  <strong>Kajiado West (7,940.5 km² · 5 Wards)</strong>
                </li>
                <li>
                  <span>2025 Ensemble Product</span>
                  <strong>Stage-C 10 m Mosaic (p ≥ 0.615)</strong>
                </li>
                <li>
                  <span>Historical Archive</span>
                  <strong>2000–2015 Baseline &amp; 2016–2025 Trends</strong>
                </li>
                <li>
                  <span>Spatial Reference</span>
                  <strong className="font-mono">EPSG:4326 (WGS 84)</strong>
                </li>
              </ul>
            </aside>
          </div>

          {/* Institutional Partner Logos */}
          <div className="partner-strip" aria-label="Partner Institutions">
            <div className="partner-strip-logos">
              <img
                src="/logos/uhh.svg"
                alt="Universität Hamburg"
                className="partner-logo"
                style={{ height: 42 }}
              />
              <img
                src="/logos/icipe.png"
                alt="icipe — International Centre of Insect Physiology and Ecology"
                className="partner-logo"
                style={{ height: 40 }}
              />
              <img
                src="/logos/eoafrica.png"
                alt="EO AFRICA"
                className="partner-logo"
                style={{ height: 46 }}
              />
              <img
                src="/logos/esa.svg"
                alt="European Space Agency (ESA)"
                className="partner-logo"
                style={{ height: 34 }}
              />
            </div>
          </div>

          {/* Architectural Summary Metrics */}
          <div className="kpi-strip">
            <div className="kpi-card">
              <div className="kpi-label">2025 Mapped Prosopis (10 m)</div>
              <div className="kpi-val">{kwStageCTotalKm2} km²</div>
              <div className="kpi-sub">
                {kwStageCTotalPct}% of mosaic · {magStageCTotalKm2} km² in Magadi Ward
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Historical Greening Shift</div>
              <div className="kpi-val">
                {kwNdviBase?.pct ?? 1.7}% → {kwNdviMon10?.pct ?? 8.7}%
              </div>
              <div className="kpi-sub">
                {kwNdviBase?.km2 ?? 137} km² (2000–15) to {kwNdviMon10?.km2 ?? 692} km² (recent 10 m)
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Dual-Decline Hotspots</div>
              <div className="kpi-val">
                {magHot?.km2 ?? 4.0} / {kwHot?.km2 ?? 4.3} km²
              </div>
              <div className="kpi-sub">
                93.0% concentrated inside Magadi Ward
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Cross-Scale Concordance</div>
              <div className="kpi-val">{agr10v60?.pct ?? 95.4}%</div>
              <div className="kpi-sub">
                10 m vs. 60 m agreement · {relMask?.pct ?? 80.2}% reliable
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
              <div className="section-kicker">Section 01 · Research Findings</div>
              <h2 className="section-title">Key Findings &amp; Ward Synthesis</h2>
              <p className="section-desc">
                Empirical results integrating the 2025 10 m Stage-C <em>Prosopis</em> classification with
                historical satellite baseline (2000–2015) and monitoring trajectories.
              </p>
            </div>
          </div>

          <div className="finding-grid">
            <div className="finding-cell">
              <div className="finding-num">01 · DISTRIBUTION</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>Concentrated Floodplain Invasion</h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                The 2025 Stage-C ensemble maps <strong>565.0 km²</strong> of <em>Prosopis</em> across the
                mosaic, with <strong>227.5 km² (9.5% of ward area)</strong> concentrated in Magadi Ward.
              </p>
            </div>

            <div className="finding-cell">
              <div className="finding-num">02 · ECOHYDROLOGY</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>RUE Decoupling from Rainfall</h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                Historical positive RUE rose from <strong>42.7 km²</strong> (2000–2015) to{' '}
                <strong>1,655.6 km²</strong> recently, reflecting deep-rooted thickets accessing groundwater
                independent of seasonal rains.
              </p>
            </div>

            <div className="finding-cell">
              <div className="finding-num">03 · DEGRADATION</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>Magadi Hotspot Concentration</h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                Rangeland degradation in Magadi climbed from <strong>7.6%</strong> to <strong>11.3%</strong>,
                and <strong>93.0%</strong> of concurrent NDVI &amp; RUE decline hotspots lie within the ward.
              </p>
            </div>
          </div>

          <FindingsSection layers={layers} />
        </div>
      </section>

      {/* Interactive Distribution Map */}
      <section id="distribution" className="section section-mist">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Section 02 · Interactive Distribution Atlas</div>
              <h2 className="section-title">
                <em>Prosopis</em> Distribution &amp; Diagnostic Surfaces
              </h2>
              <p className="section-desc">
                Zoom, pan, and explore the 2025 10 m Stage-C <em>Prosopis</em> map alongside diagnostic
                agreement, ecological clusters, and decline hotspots in <code className="font-mono">EPSG:4326</code>.
              </p>
            </div>
            <div className="pill-group">
              {[
                { id: 'stagec_prosopis_class', label: '2025 Prosopis (10m)' },
                { id: 'stagec_prosopis_prob', label: 'Probability' },
                { id: 'agreement_ndvi_rue', label: 'NDVI vs. RUE' },
                { id: 'ecoclusters', label: 'EcoClusters' },
                { id: 'hotspots', label: 'Hotspots' },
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
      <section id="dynamics" className="section section-sand">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Section 03 · Historical Invasion Dynamics</div>
              <h2 className="section-title">Spread Over Time (Historical Archive)</h2>
              <p className="section-desc">
                Compare the <strong>Historical Baseline (2000–2015)</strong> against{' '}
                <strong>Recent Monitoring (2016–2025)</strong> using the synchronized split-screen divider
                or temporal sequence player.
              </p>
            </div>
          </div>

          <InvasionDynamicsMap layers={layers} />
        </div>
      </section>

      {/* Spatial Datasets & Downloads */}
      <section id="downloads" className="section" style={{ borderBottom: 'none' }}>
        <div className="container">
          <div className="section-header">
            <div>
              <div className="section-kicker">Section 04 · Spatial Data Repository</div>
              <h2 className="section-title">Datasets &amp; Downloads</h2>
              <p className="section-desc">
                Download the 2025 Stage-C 10 m mosaic, historical GeoTIFF rasters (<code className="font-mono">Proccessed_Data</code>),
                and administrative boundaries (<code className="font-mono">shapefiles</code>).
              </p>
            </div>
            <span className="badge badge-emerald" style={{ padding: '5px 10px' }}>
              EPSG:4326 · Direct Download
            </span>
          </div>

          <DownloadsSection onPreviewLayer={handlePreviewLayer} />
        </div>
      </section>

      {/* Institutional Footer */}
      <footer style={{ background: 'var(--forest-900)', color: '#dce5df', padding: '26px 0', fontSize: '0.8rem', borderTop: '3px solid var(--ochre-500)' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <strong style={{ color: '#fcfbf7', fontFamily: 'var(--font-serif)', fontSize: '0.96rem' }}>
              Nguruman Prosopis Observatory
            </strong>
            <span style={{ color: '#b7c7be', marginLeft: 12 }}>
              Magadi Ward &amp; Kajiado West · 2025 Assessment &amp; Historical Satellite Archive
            </span>
          </div>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: '#e6c8a8' }}>
            Spatial Reference: EPSG:4326
          </div>
        </div>
      </footer>
    </div>
  );
}
