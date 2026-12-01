'use client';

import React, { useEffect, useRef, useState } from 'react';
import type L from 'leaflet';
import { Layers, MapPin, Maximize2, Compass, Download, Eye, EyeOff } from 'lucide-react';
import type { LayerMetadata, CategoricalStat, ContinuousStat } from '@/types/atlas';
import { NGURUMAN_LANDMARKS } from '@/types/atlas';

interface Props {
  layers: LayerMetadata[];
  activeLayerId: string;
  onSelectLayer: (id: string) => void;
}

type BasemapKey = 'satellite' | 'topo' | 'voyager' | 'dark';

const BASEMAPS: Record<BasemapKey, { label: string; url: string; attribution: string }> = {
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics',
  },
  topo: {
    label: 'Terrain',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors, SRTM | Style: &copy; OpenTopoMap',
  },
  voyager: {
    label: 'Streets',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  dark: {
    label: 'Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
};

export default function DistributionMap({ layers, activeLayerId, onSelectLayer }: Props) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const rasterOverlayRef = useRef<L.ImageOverlay | null>(null);
  const wardLayerRef = useRef<L.GeoJSON | null>(null);
  const magadiLayerRef = useRef<L.GeoJSON | null>(null);
  const kwLayerRef = useRef<L.GeoJSON | null>(null);
  const landmarkGroupRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapKey>('satellite');
  const [opacity, setOpacity] = useState<number>(0.86);
  const [showMagadi, setShowMagadi] = useState(true);
  const [showWards, setShowWards] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<'core' | 'dynamics' | 'quality' | 'all'>('core');
  const [cursorCoords, setCursorCoords] = useState<string>('1.88° S, 36.12° E');
  const [focusedWard, setFocusedWard] = useState<string>('Magadi');

  const CORE_IDS = new Set([
    'stagec_prosopis_class',
    'stagec_prosopis_prob',
    'stagec_vote_fraction',
    'agreement_ndvi_rue',
    'ecoclusters',
    'hotspots',
  ]);

  const activeLayer = layers.find((l) => l.id === activeLayerId) || layers[0];

  useEffect(() => {
    if (activeLayerId && !CORE_IDS.has(activeLayerId) && selectedCategory === 'core') {
      setSelectedCategory('all');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLayerId]);

  const filteredLayers = layers.filter((l) => {
    if (selectedCategory === 'core') return CORE_IDS.has(l.id);
    if (selectedCategory === 'all') return true;
    return l.category === selectedCategory;
  });

  // Initialize Leaflet map once
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const Lmod = await import('leaflet');
      if (cancelled || !mapContainerRef.current || mapRef.current) return;
      leafletRef.current = Lmod;

      const map = Lmod.map(mapContainerRef.current, {
        center: [-1.88, 36.22],
        zoom: 10,
        minZoom: 7,
        maxZoom: 16,
        zoomControl: true,
      });
      mapRef.current = map;

      Lmod.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);

      const bm = BASEMAPS[basemap];
      baseLayerRef.current = Lmod.tileLayer(bm.url, { attribution: bm.attribution, maxZoom: 18 }).addTo(map);

      map.on('mousemove', (e: L.LeafletMouseEvent) => {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;
        setCursorCoords(
          `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`
        );
      });

      // Load vector boundaries
      const [kwRes, wardsRes, magadiRes] = await Promise.all([
        fetch('/geo/kajiado_west.geojson').then((r) => r.json()),
        fetch('/geo/kajiado_west_wards.geojson').then((r) => r.json()),
        fetch('/geo/magadi_ward.geojson').then((r) => r.json()),
      ]);
      if (cancelled) return;

      kwLayerRef.current = Lmod.geoJSON(kwRes, {
        style: {
          color: '#f8fafc',
          weight: 2,
          fillOpacity: 0,
          dashArray: '4 4',
        },
        interactive: false,
      }).addTo(map);

      wardLayerRef.current = Lmod.geoJSON(wardsRes, {
        style: (feat) => {
          const isMagadi = feat?.properties?.NAME_3 === 'Magadi';
          return {
            color: isMagadi ? '#fbbf24' : '#94a3b8',
            weight: isMagadi ? 2.5 : 1.2,
            fillColor: '#ffffff',
            fillOpacity: 0.02,
          };
        },
        onEachFeature: (feat, layer) => {
          const name = feat?.properties?.NAME_3 || 'Ward';
          layer.bindTooltip(`${name} Ward`, { sticky: true });
          layer.on('click', () => {
            setFocusedWard(name);
          });
        },
      }).addTo(map);

      magadiLayerRef.current = Lmod.geoJSON(magadiRes, {
        style: {
          color: '#f59e0b',
          weight: 3,
          fillOpacity: 0,
        },
        interactive: false,
      }).addTo(map);

      const lg = Lmod.layerGroup();
      for (const lm of NGURUMAN_LANDMARKS) {
        const marker = Lmod.circleMarker(lm.coords, {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: '#10b981',
          fillOpacity: 0.95,
        });
        marker.bindPopup(
          `<div style="min-width:210px;font-family:system-ui,sans-serif;">
            <div style="font-weight:700;font-size:13px;color:#0f241d;margin-bottom:2px;">${lm.name}</div>
            <div style="font-size:11px;font-weight:600;color:#059669;margin-bottom:6px;">${lm.subtitle}</div>
            <div style="font-size:12px;color:#334155;line-height:1.45;">${lm.detail}</div>
          </div>`
        );
        marker.addTo(lg);
      }
      lg.addTo(map);
      landmarkGroupRef.current = lg;
    }

    init();
    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update Basemap
  useEffect(() => {
    const map = mapRef.current;
    const Lmod = leafletRef.current;
    if (!map || !Lmod) return;
    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }
    const bm = BASEMAPS[basemap];
    baseLayerRef.current = Lmod.tileLayer(bm.url, { attribution: bm.attribution, maxZoom: 18 }).addTo(map);
    baseLayerRef.current.bringToBack();
  }, [basemap]);

  // Update Raster Overlay
  useEffect(() => {
    const map = mapRef.current;
    const Lmod = leafletRef.current;
    if (!map || !Lmod || !activeLayer) return;

    if (rasterOverlayRef.current) {
      map.removeLayer(rasterOverlayRef.current);
    }
    const overlay = Lmod.imageOverlay(activeLayer.pngPath, activeLayer.bounds, {
      opacity,
      interactive: false,
      zIndex: 350,
    }).addTo(map);
    rasterOverlayRef.current = overlay;
  }, [activeLayer, opacity]);

  // Update Boundary Toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (wardLayerRef.current) {
      if (showWards) wardLayerRef.current.addTo(map);
      else map.removeLayer(wardLayerRef.current);
    }
    if (magadiLayerRef.current) {
      if (showMagadi) magadiLayerRef.current.addTo(map);
      else map.removeLayer(magadiLayerRef.current);
    }
    if (landmarkGroupRef.current) {
      if (showLandmarks) landmarkGroupRef.current.addTo(map);
      else map.removeLayer(landmarkGroupRef.current);
    }
  }, [showWards, showMagadi, showLandmarks]);

  const zoomToTarget = (target: 'nguruman' | 'magadi' | 'kajiado') => {
    const map = mapRef.current;
    if (!map) return;
    if (target === 'nguruman') {
      map.flyTo([-1.84, 36.09], 12, { duration: 0.8 });
      setFocusedWard('Magadi');
    } else if (target === 'magadi') {
      map.fitBounds([[-2.233, 35.996], [-1.598, 36.426]], { padding: [24, 24] });
      setFocusedWard('Magadi');
    } else {
      map.fitBounds([[-2.360, 35.996], [-1.041, 36.839]], { padding: [24, 24] });
    }
  };

  const wardStat = activeLayer?.stats?.wards?.[focusedWard];

  return (
    <div className="map-shell">
      {/* Left Control Sidebar */}
      <aside className="map-sidebar">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontWeight: 700, fontSize: '0.92rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Layers size={16} /> Spatial Layers ({filteredLayers.length})
            </span>
          </div>
          <div className="pill-group" style={{ width: '100%', justifyContent: 'space-between' }}>
            {(['core', 'dynamics', 'quality', 'all'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`pill-btn ${selectedCategory === cat ? 'active' : ''}`}
                style={{ flex: 1, padding: '6px 6px', fontSize: '0.74rem' }}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat === 'core' ? 'Core (6)' : cat === 'dynamics' ? 'Historical' : cat === 'quality' ? 'QA' : 'All (19)'}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 8 }}>
          {filteredLayers.map((layer) => (
            <button
              key={layer.id}
              type="button"
              className={`layer-item ${layer.id === activeLayer?.id ? 'active' : ''}`}
              onClick={() => onSelectLayer(layer.id)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--ink-primary)' }}>
                  {layer.shortTitle}
                </span>
                <span className="badge badge-slate" style={{ fontSize: '0.68rem' }}>
                  {layer.resolutionLabel.split(' ')[0]} {layer.resolutionLabel.split(' ')[1] || ''}
                </span>
              </div>
              <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                {layer.era} · {layer.fileSizeMB} MB
              </div>
            </button>
          ))}
        </div>

        {/* Opacity & Quick Download */}
        {activeLayer && (
          <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 14 }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
              <span>Layer Opacity</span>
              <span className="font-mono">{Math.round(opacity * 100)}%</span>
            </label>
            <input
              type="range"
              min={15}
              max={100}
              value={Math.round(opacity * 100)}
              onChange={(e) => setOpacity(Number(e.target.value) / 100)}
              style={{ width: '100%', accentColor: '#102a1e' }}
            />

            <p style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)', margin: '10px 0 12px', lineHeight: 1.5 }}>
              {activeLayer.description}
            </p>

            {/* Focused Ward Statistics Box */}
            <div style={{ background: 'var(--bg-page)', border: '1px solid var(--border-hairline)', borderRadius: 2, padding: '10px 12px', marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="font-mono" style={{ fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--forest-700)' }}>
                  Ward: {focusedWard}
                </span>
                <select
                  aria-label="Select Ward"
                  value={focusedWard}
                  onChange={(e) => setFocusedWard(e.target.value)}
                  style={{ fontSize: '0.73rem', padding: '2px 6px', borderRadius: 2, border: '1px solid var(--border-strong)', background: '#fff' }}
                >
                  {Object.keys(activeLayer.stats.wards).map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>

              {wardStat && activeLayer.type === 'categorical' && (
                <div style={{ display: 'grid', gap: 4, fontSize: '0.76rem' }}>
                  {activeLayer.legend
                    .filter((item) => (wardStat as CategoricalStat).classes[String(item.value)])
                    .map((item) => {
                      const cls = (wardStat as CategoricalStat).classes[String(item.value)];
                      return (
                        <div key={item.value} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--ink-secondary)' }}>
                            <span
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 1,
                                background: item.color === 'transparent' ? '#e2e8f0' : item.color,
                                border: '1px solid rgba(0,0,0,0.18)',
                                flexShrink: 0,
                              }}
                            />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>
                              {item.label.split('(')[0].trim()}
                            </span>
                          </span>
                          <span className="font-mono" style={{ fontWeight: 600 }}>
                            {cls.pct}% ({cls.km2} km²)
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}

              {wardStat && activeLayer.type === 'continuous' && (
                <div className="font-mono" style={{ fontSize: '0.76rem', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Min: {(wardStat as ContinuousStat).min}</span>
                  <span>Mean: {(wardStat as ContinuousStat).mean}</span>
                  <span>Max: {(wardStat as ContinuousStat).max}</span>
                </div>
              )}
            </div>

            <a
              href={`/api/download/raster?file=${encodeURIComponent(activeLayer.file)}`}
              className="btn-dl btn-dl-primary"
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <Download size={14} /> Download GeoTIFF ({activeLayer.fileSizeMB} MB)
            </a>
          </div>
        )}
      </aside>

      {/* Main Map Stage */}
      <div className="map-stage">
        <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

        {/* Top Right Interactive Controls */}
        <div className="map-overlay-toolbar">
          <div className="pill-group" style={{ background: 'rgba(255,255,255,0.94)', backdropFilter: 'blur(8px)' }}>
            {(Object.keys(BASEMAPS) as BasemapKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`pill-btn ${basemap === key ? 'active' : ''}`}
                style={{ fontSize: '0.76rem', padding: '5px 9px' }}
                onClick={() => setBasemap(key)}
              >
                {BASEMAPS[key].label}
              </button>
            ))}
          </div>

          <button type="button" className="map-chip" onClick={() => zoomToTarget('nguruman')}>
            <Compass size={14} /> Nguruman Plain
          </button>
          <button type="button" className="map-chip" onClick={() => zoomToTarget('magadi')}>
            <Maximize2 size={14} /> Magadi Ward
          </button>
          <button type="button" className="map-chip" onClick={() => zoomToTarget('kajiado')}>
            Kajiado West
          </button>

          <button
            type="button"
            className={`map-chip ${showMagadi ? 'active' : ''}`}
            onClick={() => setShowMagadi((v) => !v)}
          >
            {showMagadi ? <Eye size={13} /> : <EyeOff size={13} />} Magadi Border
          </button>
          <button
            type="button"
            className={`map-chip ${showWards ? 'active' : ''}`}
            onClick={() => setShowWards((v) => !v)}
          >
            All Wards
          </button>
          <button
            type="button"
            className={`map-chip ${showLandmarks ? 'active' : ''}`}
            onClick={() => setShowLandmarks((v) => !v)}
          >
            <MapPin size={13} /> Landmarks
          </button>
        </div>

        {/* Floating Legend */}
        {activeLayer && (
          <div className="map-legend-float">
            <div style={{ fontWeight: 700, fontSize: '0.8rem', marginBottom: 6, color: 'var(--ink-primary)' }}>
              {activeLayer.title}
            </div>
            <div style={{ display: 'grid', gap: 4 }}>
              {activeLayer.legend.map((item) => (
                <div key={item.value} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 1,
                      background: item.color === 'transparent' ? 'repeating-linear-gradient(45deg,#e2e8f0,#e2e8f0 3px,#fff 3px,#fff 6px)' : item.color,
                      border: '1px solid rgba(15,23,42,0.22)',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Coordinates Readout */}
        <div className="map-coords-float">{cursorCoords} · EPSG:4326</div>
      </div>
    </div>
  );
}
