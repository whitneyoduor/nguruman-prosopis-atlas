'use client';

import React, { useEffect, useRef, useState } from 'react';
import type L from 'leaflet';
import { Play, Pause, SplitSquareHorizontal, Clock, ArrowRight } from 'lucide-react';
import type { LayerMetadata, CategoricalStat } from '@/types/atlas';

interface Props {
  layers: LayerMetadata[];
}

type TrajectoryKey = 'ndvi' | 'rue' | 'degradation';

interface TrajectoryConfig {
  label: string;
  subtitle: string;
  layerIds: string[];
  leftSwipeId: string;
  rightSwipeId: string;
  leftLabel: string;
  rightLabel: string;
}

const TRAJECTORIES: Record<TrajectoryKey, TrajectoryConfig> = {
  ndvi: {
    label: 'Prosopis / NDVI Expansion',
    subtitle: 'Historical Baseline (2000–2015) → 2016 Breakpoint → Recent Monitoring (2016–2025)',
    layerIds: ['ndvi_base', 'ndvi_step_2016', 'ndvi_mon_30m', 'ndvi_mon_10m'],
    leftSwipeId: 'ndvi_base',
    rightSwipeId: 'ndvi_mon_10m',
    leftLabel: 'Historical Baseline (2000–2015)',
    rightLabel: 'Recent Monitoring (2016–2025, 10m)',
  },
  rue: {
    label: 'Rain-Use Efficiency (RUE)',
    subtitle: 'Historical Baseline (2000–2015) → Recent Monitoring (2016–2025)',
    layerIds: ['rue_base', 'rue_mon_60m', 'rue_mon_10m'],
    leftSwipeId: 'rue_base',
    rightSwipeId: 'rue_mon_10m',
    leftLabel: 'Historical RUE (2000–2015)',
    rightLabel: 'Recent RUE (2016–2025, 10m)',
  },
  degradation: {
    label: 'Rangeland Degradation',
    subtitle: 'Historical LCC Degradation (2000–2015) → Recent Degradation (2015–2022)',
    layerIds: ['lcc_deg_2000_2015', 'deg_2015_2022'],
    leftSwipeId: 'lcc_deg_2000_2015',
    rightSwipeId: 'deg_2015_2022',
    leftLabel: 'Historical Degradation (2000–2015)',
    rightLabel: 'Recent Degradation (2015–2022)',
  },
};

export default function InvasionDynamicsMap({ layers }: Props) {
  const [mode, setMode] = useState<'swipe' | 'timeline'>('swipe');
  const [trajectory, setTrajectory] = useState<TrajectoryKey>('ndvi');
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [swipePct, setSwipePct] = useState<number>(50);

  const leftContainerRef = useRef<HTMLDivElement | null>(null);
  const rightContainerRef = useRef<HTMLDivElement | null>(null);
  const leftMapRef = useRef<L.Map | null>(null);
  const rightMapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const leftOverlayRef = useRef<L.ImageOverlay | null>(null);
  const rightOverlayRef = useRef<L.ImageOverlay | null>(null);
  const syncingRef = useRef(false);
  const swipeBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const cfg = TRAJECTORIES[trajectory];
  const stepLayers = cfg.layerIds.map((id) => layers.find((l) => l.id === id)).filter(Boolean) as LayerMetadata[];
  const currentStepLayer = stepLayers[Math.min(stepIdx, stepLayers.length - 1)] || stepLayers[0];
  const leftLayer = layers.find((l) => l.id === cfg.leftSwipeId) || stepLayers[0];
  const rightLayer = layers.find((l) => l.id === cfg.rightSwipeId) || stepLayers[stepLayers.length - 1];

  // Auto-advance timeline
  useEffect(() => {
    if (!playing || mode !== 'timeline') return;
    const timer = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % stepLayers.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [playing, mode, stepLayers.length]);

  useEffect(() => {
    setStepIdx(0);
  }, [trajectory]);

  // Initialize synchronized dual Leaflet maps
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const Lmod = await import('leaflet');
      if (cancelled || !leftContainerRef.current || !rightContainerRef.current) return;
      leafletRef.current = Lmod;

      const commonOpts: L.MapOptions = {
        center: [-1.88, 36.14],
        zoom: 11,
        minZoom: 8,
        maxZoom: 15,
      };

      const leftMap = Lmod.map(leftContainerRef.current, { ...commonOpts, zoomControl: true });
      const rightMap = Lmod.map(rightContainerRef.current, { ...commonOpts, zoomControl: false, attributionControl: false });
      leftMapRef.current = leftMap;
      rightMapRef.current = rightMap;

      const tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      Lmod.tileLayer(tileUrl, { attribution: 'Esri World Imagery' }).addTo(leftMap);
      Lmod.tileLayer(tileUrl).addTo(rightMap);

      const magadi = await fetch('/geo/magadi_ward.geojson').then((r) => r.json());
      if (cancelled) return;
      const boundaryStyle = { color: '#fbbf24', weight: 2.2, fillOpacity: 0, dashArray: '5 4' };
      Lmod.geoJSON(magadi, { style: boundaryStyle, interactive: false }).addTo(leftMap);
      Lmod.geoJSON(magadi, { style: boundaryStyle, interactive: false }).addTo(rightMap);

      const sync = (src: L.Map, dst: L.Map) => {
        if (syncingRef.current) return;
        syncingRef.current = true;
        dst.setView(src.getCenter(), src.getZoom(), { animate: false });
        syncingRef.current = false;
      };
      leftMap.on('move', () => sync(leftMap, rightMap));
      rightMap.on('move', () => sync(rightMap, leftMap));
    }

    init();
    return () => {
      cancelled = true;
      leftMapRef.current?.remove();
      rightMapRef.current?.remove();
      leftMapRef.current = null;
      rightMapRef.current = null;
    };
  }, []);

  // Update overlays whenever mode/trajectory/step changes
  useEffect(() => {
    const Lmod = leafletRef.current;
    const leftMap = leftMapRef.current;
    const rightMap = rightMapRef.current;
    if (!Lmod || !leftMap || !rightMap) return;

    if (leftOverlayRef.current) leftMap.removeLayer(leftOverlayRef.current);
    if (rightOverlayRef.current) rightMap.removeLayer(rightOverlayRef.current);

    if (mode === 'swipe') {
      if (leftLayer) {
        leftOverlayRef.current = Lmod.imageOverlay(leftLayer.pngPath, leftLayer.bounds, { opacity: 0.9 }).addTo(leftMap);
      }
      if (rightLayer) {
        rightOverlayRef.current = Lmod.imageOverlay(rightLayer.pngPath, rightLayer.bounds, { opacity: 0.9 }).addTo(rightMap);
      }
    } else if (currentStepLayer) {
      leftOverlayRef.current = Lmod.imageOverlay(currentStepLayer.pngPath, currentStepLayer.bounds, { opacity: 0.9 }).addTo(leftMap);
    }
  }, [mode, leftLayer, rightLayer, currentStepLayer]);

  // Swipe pointer handlers
  useEffect(() => {
    const onMove = (clientX: number) => {
      if (!draggingRef.current || !swipeBoxRef.current) return;
      const rect = swipeBoxRef.current.getBoundingClientRect();
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setSwipePct(Math.max(5, Math.min(95, pct)));
    };
    const handleMouseMove = (e: MouseEvent) => onMove(e.clientX);
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) onMove(e.touches[0].clientX);
    };
    const stopDrag = () => {
      draggingRef.current = false;
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('mouseup', stopDrag);
    window.addEventListener('touchend', stopDrag);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('mouseup', stopDrag);
      window.removeEventListener('touchend', stopDrag);
    };
  }, []);

  const focusNgurumanCorridor = () => {
    leftMapRef.current?.flyTo([-1.85, 36.11], 11, { duration: 0.7 });
  };

  const getPositiveKm2 = (l?: LayerMetadata, region: 'kajiadoWest' | 'Magadi' = 'Magadi') => {
    if (!l || l.type !== 'categorical') return null;
    const st = (region === 'kajiadoWest' ? l.stats.kajiadoWest : l.stats.wards['Magadi']) as CategoricalStat | undefined;
    if (!st) return null;
    return st.classes['1'] || st.classes['-1'] ? st : null;
  };

  const leftMag = getPositiveKm2(leftLayer, 'Magadi');
  const rightMag = getPositiveKm2(rightLayer, 'Magadi');

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Controls Bar */}
      <div className="card" style={{ padding: '16px 20px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div className="pill-group">
            <button
              type="button"
              className={`pill-btn ${mode === 'swipe' ? 'active' : ''}`}
              onClick={() => { setPlaying(false); setMode('swipe'); }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <SplitSquareHorizontal size={15} /> Side-by-Side Swipe
            </button>
            <button
              type="button"
              className={`pill-btn ${mode === 'timeline' ? 'active' : ''}`}
              onClick={() => setMode('timeline')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Clock size={15} /> Temporal Timeline
            </button>
          </div>

          <div className="pill-group">
            {(Object.keys(TRAJECTORIES) as TrajectoryKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`pill-btn ${trajectory === key ? 'active' : ''}`}
                onClick={() => setTrajectory(key)}
              >
                {TRAJECTORIES[key].label}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="map-chip" onClick={focusNgurumanCorridor}>
          Zoom to Nguruman / Ewaso Ng’iro
        </button>
      </div>

      {/* Timeline Player Bar */}
      {mode === 'timeline' && (
        <div className="card" style={{ padding: '14px 20px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '8px 14px', fontSize: '0.84rem' }}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing ? 'Pause' : 'Play Era Sequence'}
          </button>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: 1 }}>
            {stepLayers.map((sl, i) => (
              <button
                key={sl.id}
                type="button"
                className={`map-chip ${i === stepIdx ? 'active' : ''}`}
                onClick={() => { setPlaying(false); setStepIdx(i); }}
              >
                <span className="font-mono" style={{ opacity: 0.75 }}>{sl.era}</span>
                <span>{sl.shortTitle}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Map Canvas (Swipe or Single Timeline) */}
      <div ref={swipeBoxRef} className="swipe-container">
        {/* Bottom / Left Map */}
        <div ref={leftContainerRef} style={{ position: 'absolute', inset: 0, zIndex: 1 }} />

        {/* Top / Right Clipped Map (only visible in swipe mode) */}
        <div
          ref={rightContainerRef}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            pointerEvents: mode === 'swipe' ? 'auto' : 'none',
            opacity: mode === 'swipe' ? 1 : 0,
            clipPath: `inset(0 0 0 ${swipePct}%)`,
          }}
        />

        {/* Swipe Labels & Draggable Handle */}
        {mode === 'swipe' && (
          <>
            <div
              className="font-mono"
              style={{
                position: 'absolute',
                top: 12,
                left: 54,
                zIndex: 650,
                background: 'rgba(21, 33, 28, 0.92)',
                color: '#fcfbf7',
                padding: '5px 10px',
                borderRadius: 2,
                fontSize: '0.74rem',
                fontWeight: 600,
                borderLeft: '3px solid var(--ochre-500)',
              }}
            >
              LEFT · {cfg.leftLabel}
            </div>
            <div
              className="font-mono"
              style={{
                position: 'absolute',
                top: 12,
                right: 14,
                zIndex: 650,
                background: 'rgba(19, 56, 44, 0.94)',
                color: '#fcfbf7',
                padding: '5px 10px',
                borderRadius: 2,
                fontSize: '0.74rem',
                fontWeight: 600,
                borderLeft: '3px solid #6ee7b7',
              }}
            >
              RIGHT · {cfg.rightLabel}
            </div>

            {/* Interactive Hit Zone for Divider */}
            <div
              role="slider"
              aria-label="Swipe comparison divider"
              aria-valuemin={5}
              aria-valuemax={95}
              aria-valuenow={Math.round(swipePct)}
              tabIndex={0}
              onMouseDown={() => { draggingRef.current = true; }}
              onTouchStart={() => { draggingRef.current = true; }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') setSwipePct((p) => Math.max(5, p - 4));
                if (e.key === 'ArrowRight') setSwipePct((p) => Math.min(95, p + 4));
              }}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `calc(${swipePct}% - 18px)`,
                width: 36,
                zIndex: 750,
                cursor: 'ew-resize',
              }}
            >
              <div className="swipe-divider" style={{ left: 17 }}>
                <div className="swipe-handle">⇄</div>
              </div>
            </div>
          </>
        )}

        {mode === 'timeline' && currentStepLayer && (
          <div
            style={{
              position: 'absolute',
              top: 14,
              left: 56,
              zIndex: 650,
              background: 'rgba(14,36,29,0.92)',
              color: '#fff',
              padding: '8px 14px',
              borderRadius: 10,
              fontSize: '0.84rem',
              fontWeight: 600,
            }}
          >
            {currentStepLayer.era} · {currentStepLayer.title}
          </div>
        )}
      </div>

      {/* Quantitative Before -> After Strip for Magadi Ward */}
      {leftMag && rightMag && (
        <div className="grid-3">
          <div className="card" style={{ padding: 16 }}>
            <div className="font-mono" style={{ fontSize: '0.71rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
              {cfg.leftLabel} · Magadi Ward
            </div>
            <div className="font-serif tabular" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 6, color: 'var(--ink-primary)' }}>
              {trajectory === 'degradation'
                ? `${leftMag.classes['-1']?.km2 ?? 0} km² (${leftMag.classes['-1']?.pct ?? 0}%)`
                : `${leftMag.classes['1']?.km2 ?? 0} km² (${leftMag.classes['1']?.pct ?? 0}%)`}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
              {trajectory === 'degradation' ? 'Baseline degraded area (-1)' : 'Baseline positive trend (+1) extent'}
            </div>
          </div>

          <div className="card" style={{ padding: 16, borderTop: '3px solid var(--forest-700)' }}>
            <div className="font-mono" style={{ fontSize: '0.71rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--forest-700)' }}>
              {cfg.rightLabel} · Magadi Ward
            </div>
            <div className="font-serif tabular" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 6, color: 'var(--ink-primary)' }}>
              {trajectory === 'degradation'
                ? `${rightMag.classes['-1']?.km2 ?? 0} km² (${rightMag.classes['-1']?.pct ?? 0}%)`
                : `${rightMag.classes['1']?.km2 ?? 0} km² (${rightMag.classes['1']?.pct ?? 0}%)`}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
              {trajectory === 'degradation' ? 'Monitoring degraded area (-1)' : 'Monitoring positive trend (+1) extent'}
            </div>
          </div>

          <div className="card" style={{ padding: 16, background: 'var(--forest-900)', color: '#f8fafc', borderColor: 'var(--forest-900)' }}>
            <div className="font-mono" style={{ fontSize: '0.71rem', fontWeight: 600, textTransform: 'uppercase', color: '#b7d4c4' }}>
              Relative Expansion Factor
            </div>
            <div className="font-serif tabular" style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              {(() => {
                const key = trajectory === 'degradation' ? '-1' : '1';
                const a = leftMag.classes[key]?.km2 || 0;
                const b = rightMag.classes[key]?.km2 || 0;
                const ratio = a > 0 ? (b / a).toFixed(2) : '—';
                return (
                  <>
                    <span>{ratio}×</span>
                    <ArrowRight size={17} color="#b7d4c4" />
                    <span className="font-mono" style={{ fontSize: '0.95rem', fontWeight: 500, color: '#dce8e1' }}>
                      +{(b - a).toFixed(1)} km²
                    </span>
                  </>
                );
              })()}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#b7d4c4', marginTop: 4 }}>
              Net spatial change inside Magadi Ward
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
