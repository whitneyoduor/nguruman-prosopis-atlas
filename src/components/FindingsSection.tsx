'use client';

import React, { useState } from 'react';
import type { LayerMetadata, CategoricalStat } from '@/types/atlas';

interface Props {
  layers: LayerMetadata[];
}

function getCls(layer: LayerMetadata | undefined, scope: 'kajiadoWest' | string, clsKey: string) {
  if (!layer || layer.type !== 'categorical') return { pct: 0, km2: 0 };
  const st = (scope === 'kajiadoWest' ? layer.stats.kajiadoWest : layer.stats.wards[scope]) as CategoricalStat | undefined;
  return st?.classes?.[clsKey] || { pct: 0, km2: 0 };
}

export default function FindingsSection({ layers }: Props) {
  const [scope, setScope] = useState<'Magadi' | 'kajiadoWest'>('Magadi');

  const byId = Object.fromEntries(layers.map((l) => [l.id, l]));
  const wards = Object.keys(byId.ndvi_mon_10m?.stats.wards || {});

  // Temporal Comparison Bars (2000-2015 Baseline vs 2016-2025 Monitoring)
  const comparisonRows = [
    {
      label: 'NDVI Greening (+1)',
      base: getCls(byId.ndvi_base, scope, '1').km2,
      mon: getCls(byId.ndvi_mon_30m, scope, '1').km2,
      basePct: getCls(byId.ndvi_base, scope, '1').pct,
      monPct: getCls(byId.ndvi_mon_30m, scope, '1').pct,
      colorBase: '#6ee7b7',
      colorMon: '#059669',
    },
    {
      label: 'NDVI Decline (-1)',
      base: getCls(byId.ndvi_base, scope, '-1').km2,
      mon: getCls(byId.ndvi_mon_30m, scope, '-1').km2,
      basePct: getCls(byId.ndvi_base, scope, '-1').pct,
      monPct: getCls(byId.ndvi_mon_30m, scope, '-1').pct,
      colorBase: '#fca5a5',
      colorMon: '#dc2626',
    },
    {
      label: 'RUE Positive (+1)',
      base: getCls(byId.rue_base, scope, '1').km2,
      mon: getCls(byId.rue_mon_60m, scope, '1').km2,
      basePct: getCls(byId.rue_base, scope, '1').pct,
      monPct: getCls(byId.rue_mon_60m, scope, '1').pct,
      colorBase: '#7dd3fc',
      colorMon: '#0284c7',
    },
    {
      label: 'RUE Decline (-1)',
      base: getCls(byId.rue_base, scope, '-1').km2,
      mon: getCls(byId.rue_mon_60m, scope, '-1').km2,
      basePct: getCls(byId.rue_base, scope, '-1').pct,
      monPct: getCls(byId.rue_mon_60m, scope, '-1').pct,
      colorBase: '#fdba74',
      colorMon: '#ea580c',
    },
    {
      label: 'Degradation (-1)',
      base: getCls(byId.lcc_deg_2000_2015, scope, '-1').km2,
      mon: getCls(byId.deg_2015_2022, scope, '-1').km2,
      basePct: getCls(byId.lcc_deg_2000_2015, scope, '-1').pct,
      monPct: getCls(byId.deg_2015_2022, scope, '-1').pct,
      colorBase: '#f87171',
      colorMon: '#991b1b',
    },
  ];

  const maxKm2 = Math.max(...comparisonRows.flatMap((r) => [r.base, r.mon]), 10);

  // EcoClusters breakdown
  const ecoLabels: Record<string, { name: string; color: string }> = {
    '0': { name: 'Cluster 0 · Arid Rift Basin & Flats', color: '#d97706' },
    '1': { name: 'Cluster 1 · Semi-Arid Shrubland', color: '#eab308' },
    '2': { name: 'Cluster 2 · Riparian & Floodplain', color: '#06b6d4' },
    '3': { name: 'Cluster 3 · Savanna Grazing Plains', color: '#84cc16' },
    '4': { name: 'Cluster 4 · Escarpment Woodland', color: '#15803d' },
  };

  // Agreement NDVI vs RUE
  const agrClasses = [
    { key: '2', label: 'Woody/Prosopis Expansion (+2)', color: '#059669' },
    { key: '1', label: 'NDVI Gain / RUE Divergent (+1)', color: '#38bdf8' },
    { key: '-1', label: 'NDVI Loss / RUE Divergent (-1)', color: '#f59e0b' },
    { key: '-2', label: 'Dual Decline Hotspot (-2)', color: '#dc2626' },
  ];

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      {/* Scope Switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div className="pill-group">
          <button
            type="button"
            className={`pill-btn ${scope === 'Magadi' ? 'active' : ''}`}
            onClick={() => setScope('Magadi')}
          >
            Magadi Ward · Nguruman Focus (2,385 km²)
          </button>
          <button
            type="button"
            className={`pill-btn ${scope === 'kajiadoWest' ? 'active' : ''}`}
            onClick={() => setScope('kajiadoWest')}
          >
            Kajiado West Subcounty Total (7,941 km²)
          </button>
        </div>

        <div style={{ display: 'flex', gap: 14, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          <span>Light bar: <strong>2000–2015 Baseline</strong></span>
          <span>Solid bar: <strong>2016–2025 Monitoring</strong></span>
        </div>
      </div>

      {/* Main Findings Grid */}
      <div className="grid-2">
        {/* Temporal Shift SVG Chart */}
        <div className="card">
          <h3 style={{ margin: '0 0 4px', fontSize: '1.18rem' }}>
            Baseline vs. Monitoring Area Shifts ({scope === 'Magadi' ? 'Magadi / Nguruman' : 'Kajiado West'})
          </h3>
          <p style={{ margin: '0 0 18px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Comparison of significant trend area (km²) between 2000–2015 and 2016–2025 (2015–2022 for degradation).
          </p>

          <div style={{ display: 'grid', gap: 14 }}>
            {comparisonRows.map((row) => (
              <div key={row.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{row.label}</span>
                  <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>
                    {row.base} km² ({row.basePct}%) → <strong>{row.mon} km² ({row.monPct}%)</strong>
                  </span>
                </div>
                <div style={{ display: 'grid', gap: 4 }}>
                  <div style={{ height: 10, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.max(1.5, (row.base / maxKm2) * 100)}%`,
                        height: '100%',
                        background: row.colorBase,
                        borderRadius: 6,
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                  <div style={{ height: 12, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.max(1.5, (row.mon / maxKm2) * 100)}%`,
                        height: '100%',
                        background: row.colorMon,
                        borderRadius: 6,
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ecological Clusters & NDVI-RUE Agreement */}
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="card">
            <h3 style={{ margin: '0 0 4px', fontSize: '1.15rem' }}>
              NDVI vs. RUE Diagnostic Agreement
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Active change pixels in {scope === 'Magadi' ? 'Magadi Ward' : 'Kajiado West'} separating woody thickening (+2) from rangeland degradation (-2).
            </p>
            <div style={{ display: 'grid', gap: 10 }}>
              {agrClasses.map((c) => {
                const stat = getCls(byId.agreement_ndvi_rue, scope, c.key);
                return (
                  <div key={c.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                      <span style={{ fontWeight: 600 }}>{c.label}</span>
                      <span className="font-mono">{stat.pct}% ({stat.km2} km²)</span>
                    </div>
                    <div style={{ height: 9, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(1, stat.pct)}%`, height: '100%', background: c.color, borderRadius: 6 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 4px', fontSize: '1.15rem' }}>
              Landscape Composition by EcoCluster (2000–2015)
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Baseline ecological stratification across {scope === 'Magadi' ? 'Magadi Ward' : 'Kajiado West'}.
            </p>
            <div style={{ display: 'grid', gap: 8 }}>
              {Object.entries(ecoLabels).map(([k, meta]) => {
                const stat = getCls(byId.ecoclusters, scope, k);
                return (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem' }}>
                    <span style={{ width: 11, height: 11, borderRadius: 3, background: meta.color, flexShrink: 0 }} />
                    <span style={{ flex: 1 }}>{meta.name}</span>
                    <span className="font-mono" style={{ fontWeight: 600 }}>{stat.pct}%</span>
                    <span className="font-mono" style={{ color: 'var(--text-muted)', minWidth: 68, textAlign: 'right' }}>
                      {stat.km2} km²
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Ward-by-Ward Comparison Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-light)' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: '1.15rem' }}>
            Ward-Level Spatial Summary Across Kajiado West
          </h3>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Magadi Ward (Nguruman) holds over half of the baseline 2000–2015 greening and 93% of all concurrent NDVI &amp; RUE decline hotspots.
          </p>
        </div>

        <div className="data-table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Ward Name</th>
                <th>Area (km²)</th>
                <th>Stage-C Prosopis (10m)</th>
                <th>NDVI +1 (2000–15)</th>
                <th>NDVI +1 (2016–25, 10m)</th>
                <th>RUE +1 (2016–25, 10m)</th>
                <th>Degradation (2015–22)</th>
                <th>Dual-Decline Hotspots</th>
              </tr>
            </thead>
            <tbody>
              {wards.map((w) => {
                const isMagadi = w === 'Magadi';
                const area = byId.ndvi_mon_10m?.stats.wards[w]?.areaKm2 ?? 0;
                const scIn = getCls(byId.stagec_prosopis_class, w, '2');
                const scOut = getCls(byId.stagec_prosopis_class, w, '1');
                const scKm2 = Number((scIn.km2 + scOut.km2).toFixed(1));
                const scPct = Number((scIn.pct + scOut.pct).toFixed(1));
                const nBase = getCls(byId.ndvi_base, w, '1');
                const nMon = getCls(byId.ndvi_mon_10m, w, '1');
                const rMon = getCls(byId.rue_mon_10m, w, '1');
                const deg = getCls(byId.deg_2015_2022, w, '-1');
                const hot = getCls(byId.hotspots, w, '1');

                return (
                  <tr key={w} style={isMagadi ? { background: '#ecfdf5' } : undefined}>
                    <td>
                      <strong style={{ color: isMagadi ? '#065f46' : 'var(--text-primary)' }}>{w}</strong>
                      {isMagadi && (
                        <span className="badge badge-emerald" style={{ marginLeft: 8 }}>Nguruman Study Ward</span>
                      )}
                    </td>
                    <td className="font-mono">{area}</td>
                    <td className="font-mono">
                      <strong>{scKm2} km²</strong> ({scPct}%)
                    </td>
                    <td className="font-mono">{nBase.km2} km² ({nBase.pct}%)</td>
                    <td className="font-mono">{nMon.km2} km² ({nMon.pct}%)</td>
                    <td className="font-mono">{rMon.km2} km² ({rMon.pct}%)</td>
                    <td className="font-mono" style={{ color: deg.pct > 10 ? '#b91c1c' : undefined }}>
                      {deg.km2} km² ({deg.pct}%)
                    </td>
                    <td className="font-mono">
                      <span className={`badge ${hot.km2 > 1 ? 'badge-crimson' : 'badge-slate'}`}>
                        {hot.km2} km²
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
