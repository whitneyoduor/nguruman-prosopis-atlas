'use client';

import React, { useState } from 'react';
import { Download, FolderOpen, FileArchive, Map as MapIcon, Copy, Check, Search } from 'lucide-react';
import { RASTER_DATASETS, SHAPEFILE_DATASETS, SOURCE_PATHS } from '@/data/datasets';

interface Props {
  onPreviewLayer: (layerId: string) => void;
}

export default function DownloadsSection({ onPreviewLayer }: Props) {
  const [tab, setTab] = useState<'rasters' | 'shapefiles'>('rasters');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyPath = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const rasterCategories = ['All', 'Stage-C Final Mosaic', 'NDVI Trends', 'RUE Trends', 'Degradation & Clusters', 'Validation & Diagnostics'];

  const filteredRasters = RASTER_DATASETS.filter((r) => {
    const matchCat = catFilter === 'All' || r.category === catFilter;
    const matchQuery =
      !query.trim() ||
      r.title.toLowerCase().includes(query.toLowerCase()) ||
      r.fileName.toLowerCase().includes(query.toLowerCase()) ||
      r.notes.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQuery;
  });

  const filteredShapes = SHAPEFILE_DATASETS.filter((s) => {
    return (
      !query.trim() ||
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.baseName.toLowerCase().includes(query.toLowerCase()) ||
      s.description.toLowerCase().includes(query.toLowerCase())
    );
  });

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      {/* Local Source Directory Cards */}
      <div className="grid-3">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '3px solid var(--forest-900)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-emerald">
              <FolderOpen size={12} /> Stage-C 10 m Mosaic
            </span>
            <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              3.29 GB · 16 Bands
            </span>
          </div>
          <div
            className="font-mono"
            style={{
              background: 'var(--bg-subtle)',
              padding: '8px 10px',
              borderRadius: 2,
              fontSize: '0.74rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              wordBreak: 'break-all',
            }}
          >
            <span>{SOURCE_PATHS.stageCMosaic}</span>
            <button
              type="button"
              className="btn-dl"
              style={{ padding: '4px 8px', fontSize: '0.72rem', flexShrink: 0 }}
              onClick={() => copyPath('stagec', SOURCE_PATHS.stageCMosaic)}
            >
              {copiedKey === 'stagec' ? <Check size={12} /> : <Copy size={12} />}
              {copiedKey === 'stagec' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
            <button type="button" className="btn-dl" onClick={() => onPreviewLayer('stagec_prosopis_class')}>
              <MapIcon size={13} /> Inspect Layer
            </button>
            <a
              href="/api/download/raster?file=KajiadoWest_Prosopis_StageC_FINAL_2tile_mosaic_10m.tif"
              className="btn-dl btn-dl-primary"
            >
              <Download size={13} /> Download .TIF
            </a>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '3px solid var(--slate-blue)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-sky">
              <FolderOpen size={12} /> Processed_Data Archive
            </span>
            <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              16 GeoTIFFs (.tif)
            </span>
          </div>
          <div
            className="font-mono"
            style={{
              background: 'var(--bg-subtle)',
              padding: '8px 10px',
              borderRadius: 2,
              fontSize: '0.74rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              wordBreak: 'break-all',
            }}
          >
            <span>{SOURCE_PATHS.processedData}</span>
            <button
              type="button"
              className="btn-dl"
              style={{ padding: '4px 8px', fontSize: '0.72rem', flexShrink: 0 }}
              onClick={() => copyPath('proc', SOURCE_PATHS.processedData)}
            >
              {copiedKey === 'proc' ? <Check size={12} /> : <Copy size={12} />}
              {copiedKey === 'proc' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
            <a href="/api/download/raster?all=1" className="btn-dl btn-dl-primary">
              <FileArchive size={14} /> Download Archive (.zip)
            </a>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '3px solid var(--ochre-700)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-amber">
              <FolderOpen size={12} /> Administrative Shapefiles
            </span>
            <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              8 Shapefile Bundles
            </span>
          </div>
          <div
            className="font-mono"
            style={{
              background: 'var(--bg-subtle)',
              padding: '8px 10px',
              borderRadius: 2,
              fontSize: '0.74rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              wordBreak: 'break-all',
            }}
          >
            <span>{SOURCE_PATHS.shapefiles}</span>
            <button
              type="button"
              className="btn-dl"
              style={{ padding: '4px 8px', fontSize: '0.72rem', flexShrink: 0 }}
              onClick={() => copyPath('shp', SOURCE_PATHS.shapefiles)}
            >
              {copiedKey === 'shp' ? <Check size={12} /> : <Copy size={12} />}
              {copiedKey === 'shp' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
            <a href="/api/download/shapefile?all=1" className="btn-dl btn-dl-primary">
              <FileArchive size={14} /> Download Archive (.zip)
            </a>
          </div>
        </div>
      </div>

      {/* Filter & Tab Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="pill-group">
          <button
            type="button"
            className={`pill-btn ${tab === 'rasters' ? 'active' : ''}`}
            onClick={() => setTab('rasters')}
          >
            Processed GeoTIFF Rasters ({RASTER_DATASETS.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'shapefiles' ? 'active' : ''}`}
            onClick={() => setTab('shapefiles')}
          >
            Administrative Shapefiles ({SHAPEFILE_DATASETS.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {tab === 'rasters' && (
            <select
              aria-label="Filter raster category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              style={{
                padding: '7px 11px',
                borderRadius: 3,
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-surface)',
                fontSize: '0.82rem',
              }}
            >
              {rasterCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}

          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
            <input
              type="text"
              placeholder="Filter datasets..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                padding: '7px 11px 7px 30px',
                borderRadius: 3,
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-surface)',
                fontSize: '0.82rem',
                minWidth: 220,
              }}
            />
          </div>
        </div>
      </div>

      {/* Raster Table */}
      {tab === 'rasters' && (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Dataset &amp; File Name</th>
                <th>Category</th>
                <th>Resolution</th>
                <th>Size</th>
                <th>Description</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRasters.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.title}</div>
                    <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                      {r.fileName}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-slate">{r.category}</span>
                  </td>
                  <td className="font-mono">{r.resolution}</td>
                  <td className="font-mono">{r.sizeMB} MB</td>
                  <td style={{ maxWidth: 320, fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>{r.notes}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 8 }}>
                      {r.layerId && (
                        <button
                          type="button"
                          className="btn-dl"
                          onClick={() => onPreviewLayer(r.layerId!)}
                        >
                          <MapIcon size={14} /> View on Map
                        </button>
                      )}
                      <a
                        href={`/api/download/raster?file=${encodeURIComponent(r.fileName)}`}
                        className="btn-dl btn-dl-primary"
                      >
                        <Download size={14} /> .TIF
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Shapefiles Table */}
      {tab === 'shapefiles' && (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Boundary Dataset</th>
                <th>Admin Level</th>
                <th>Features</th>
                <th>CRS</th>
                <th>Source Subfolder</th>
                <th style={{ textAlign: 'right' }}>Downloads</th>
              </tr>
            </thead>
            <tbody>
              {filteredShapes.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{s.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {s.description}
                    </div>
                  </td>
                  <td><span className="badge badge-amber">{s.level}</span></td>
                  <td className="font-mono">{s.featureCount}</td>
                  <td className="font-mono">{s.crs}</td>
                  <td className="font-mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', maxWidth: 220, wordBreak: 'break-all' }}>
                    {s.relativeDir}\{s.baseName}.shp
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 8 }}>
                      {s.geojsonUrl && (
                        <a href={s.geojsonUrl} download className="btn-dl">
                          <Download size={14} /> GeoJSON
                        </a>
                      )}
                      <a
                        href={`/api/download/shapefile?id=${encodeURIComponent(s.id)}`}
                        className="btn-dl btn-dl-primary"
                      >
                        <FileArchive size={14} /> Shapefile (.zip)
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
