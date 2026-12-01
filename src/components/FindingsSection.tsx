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
  const [view, setView] = useState<'charts' | 'table'>('charts');

  const byId = Object.fromEntries(layers.map((l) => [l.id, l]));
  const wards = Object.keys(byId.ndvi_mon_10m?.stats.wards || {});

  const comparisonRows = [
    {
      label: 'NDVI Greening (+1)',
      base: getCls(byId.ndvi_base, scope, '1').km2,
      mon: getCls(byId.ndvi_mon_30m, scope, '1').km2,
      basePct: getCls(byId.ndvi_base, scope, '1').pct,
      monPct: getCls(byId.ndvi_mon_30m, scope, '1').pct,
      colorBase: '#9ec5b0',
      colorMon: '#173d2c',
    },
    {
      label: 'NDVI Decline (-1)',
      base: getCls(byId.ndvi_base, scope, '-1').km2,
      mon: getCls(byId.ndvi_mon_30m, scope, '-1').km2,
      basePct: getCls(byId.ndvi_base, scope, '-1').pct,
      monPct: getCls(byId.ndvi_mon_30m, scope, '-1').pct,
      colorBase: '#e3a5a6',
      colorMon: '#9f1d22',
    },
    {
      label: 'RUE Positive (+1)',
      base: getCls(byId.rue_base, scope, '1').km2,
      mon: getCls(byId.rue_mon_60m, scope, '1').km2,
      basePct: getCls(byId.rue_base, scope, '1').pct,
      monPct: getCls(byId.rue_mon_60m, scope, '1').pct,
      colorBase: '#9dbbd2',
      colorMon: '#1e4b6e',
    },
    {
      label: 'RUE Decline (-1)',
      base: getCls(byId.rue_base, scope, '-1').km2,
      mon: getCls(byId.rue_mon_60m, scope, '-1').km2,
      basePct: getCls(byId.rue_base, scope, '-1').pct,
      monPct: getCls(byId.rue_mon_60m, scope, '-1').pct,
      colorBase: '#dfc19c',
      colorMon: '#8f4f12',
    },
    {
      label: 'Degradation (-1)',
      base: getCls(byId.lcc_deg_2000_2015, scope, '-1').km2,
      mon: getCls(byId.deg_2015_2022, scope, '-1').km2,
      basePct: getCls(byId.lcc_deg_2000_2015, scope, '-1').pct,
      monPct: getCls(byId.deg_2015_2022, scope, '-1').pct,
      colorBase: '#d48d8e',
      colorMon: '#7f1d1d',
    },
  ];

  const maxKm2 = Math.max(...comparisonRows.flatMap((r) => [r.base, r.mon]), 10);

  const agrClasses = [
    { key: '2', label: 'Concurrent NDVI & RUE Increase (+2 · Woody Front)', color: '#173d2c' },
    { key: '1', label: 'NDVI Gain / RUE Divergent (+1)', color: '#1e4b6e' },
    { key: '-1', label: 'NDVI Loss / RUE Divergent (-1)', color: '#8f4f12' },
    { key: '-2', label: 'Concurrent NDVI & RUE Decline (-2 · Hotspot)', color: '#9f1d22' },
  ];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Compact Controls Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="pill-group">
            <button
              type="button"
              className={`pill-btn ${view === 'charts' ? 'active' : ''}`}
              onClick={() => setView('charts')}
            >
              Analytical Figures
            </button>
            <button
              type="button"
              className={`pill-btn ${view === 'table' ? 'active' : ''}`}
              onClick={() => setView('table')}
            >
              Ward Summary Table (5 Wards)
            </button>
          </div>

          {view === 'charts' && (
            <div className="pill-group">
              <button
                type="button"
                className={`pill-btn ${scope === 'Magadi' ? 'active' : ''}`}
                onClick={() => setScope('Magadi')}
              >
                Magadi Ward (2,385 km²)
              </button>
              <button
                type="button"
                className={`pill-btn ${scope === 'kajiadoWest' ? 'active' : ''}`}
                onClick={() => setScope('kajiadoWest')}
              >
                Kajiado West (7,941 km²)
              </button>
            </div>
          )}
        </div>

        {view === 'charts' && (
          <div className="font-mono" style={{ display: 'flex', gap: 14, fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
            <span>Upper: Historical Baseline (2000–2015)</span>
            <span>Lower: Recent Monitoring (2016–2025)</span>
          </div>
        )}
      </div>

      {/* View 1: Analytical Figures */}
      {view === 'charts' && (
        <div className="grid-2">
          <div className="card">
            <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--forest-700)', fontWeight: 600, marginBottom: 4 }}>
              FIGURE 1 · HISTORICAL VS. RECENT AREA SHIFT
            </div>
            <h3 style={{ margin: '0 0 14px', fontSize: '1.08rem' }}>
              {scope === 'Magadi' ? 'Magadi Ward (Nguruman)' : 'Kajiado West Subcounty'}
            </h3>

            <div style={{ display: 'grid', gap: 13 }}>
              {comparisonRows.map((row) => (
                <div key={row.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{row.label}</span>
                    <span className="font-mono" style={{ color: 'var(--ink-secondary)' }}>
                      {row.base} km² → <strong style={{ color: 'var(--ink-primary)' }}>{row.mon} km² ({row.monPct}%)</strong>
                    </span>
                  </div>
                  <div style={{ display: 'grid', gap: 3 }}>
                    <div style={{ height: 7, background: 'var(--bg-subtle)' }}>
                      <div style={{ width: `${Math.max(1.2, (row.base / maxKm2) * 100)}%`, height: '100%', background: row.colorBase }} />
                    </div>
                    <div style={{ height: 9, background: 'var(--bg-subtle)' }}>
                      <div style={{ width: `${Math.max(1.2, (row.mon / maxKm2) * 100)}%`, height: '100%', background: row.colorMon }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--forest-700)', fontWeight: 600, marginBottom: 4 }}>
              FIGURE 2 · DIAGNOSTIC CONCORDANCE
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.08rem' }}>
              NDVI vs. RUE Trend Agreement
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Active change pixels separating woody invasion (+2) from dual rangeland decline (-2).
            </p>
            <div style={{ display: 'grid', gap: 12 }}>
              {agrClasses.map((c) => {
                const stat = getCls(byId.agreement_ndvi_rue, scope, c.key);
                return (
                  <div key={c.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 4 }}>
                      <span style={{ fontWeight: 500 }}>{c.label}</span>
                      <span className="font-mono">{stat.pct}% ({stat.km2} km²)</span>
                    </div>
                    <div style={{ height: 8, background: 'var(--bg-subtle)' }}>
                      <div style={{ width: `${Math.max(1, stat.pct)}%`, height: '100%', background: c.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* View 2: Ward Summary Table */}
      {view === 'table' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="data-table-wrap" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ward Name</th>
                  <th>Area (km²)</th>
                  <th>2025 Prosopis (10m)</th>
                  <th>Historical NDVI +1 (2000–15)</th>
                  <th>Recent NDVI +1 (10m)</th>
                  <th>Degradation (2015–22)</th>
                  <th>Decline Hotspots</th>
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
                  const deg = getCls(byId.deg_2015_2022, w, '-1');
                  const hot = getCls(byId.hotspots, w, '1');

                  return (
                    <tr key={w} style={isMagadi ? { background: 'var(--forest-100)' } : undefined}>
                      <td>
                        <strong style={{ color: isMagadi ? 'var(--forest-900)' : 'var(--ink-primary)' }}>{w}</strong>
                        {isMagadi && (
                          <span className="badge badge-emerald" style={{ marginLeft: 8 }}>Focal Ward</span>
                        )}
                      </td>
                      <td className="font-mono">{area}</td>
                      <td className="font-mono">
                        <strong>{scKm2} km²</strong> ({scPct}%)
                      </td>
                      <td className="font-mono">{nBase.km2} km² ({nBase.pct}%)</td>
                      <td className="font-mono">{nMon.km2} km² ({nMon.pct}%)</td>
                      <td className="font-mono" style={{ color: deg.pct > 10 ? 'var(--crimson-700)' : undefined }}>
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
      )}
    </div>
  );
}
