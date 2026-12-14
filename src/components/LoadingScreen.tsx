import React, { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';

const MAX_WAIT_MS = 45000;
const SETTLE_MS = 500;
const FADE_MS = 700;

function describeItem(url: string): string {
  if (!url) return 'Preparando motor…';
  const name = decodeURIComponent(url.split('?')[0].split('/').pop() ?? '');
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
  if (/buenos_aires|osm|mountains|beach|grass|sand|road/i.test(url)) return `Mapa · ${base}`;
  if (/\.(png|jpe?g|webp)$/i.test(name)) return `Texturas · ${base}`;
  return `Modelos · ${base}`;
}

export default function LoadingScreen() {
  const { progress, item, errors } = useProgress();
  const [phase, setPhase] = useState<'loading' | 'fading' | 'done'>('loading');
  const shown = useRef(0);
  const [display, setDisplay] = useState(0);

  // El porcentaje mostrado nunca retrocede (el manager de carga puede reiniciar el total).
  shown.current = Math.max(shown.current, Math.min(100, progress));

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setDisplay((d) => {
        const target = phase === 'loading' ? shown.current : 100;
        const next = d + (target - d) * 0.12;
        return Math.abs(target - next) < 0.05 ? target : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'loading') return;
    const complete = progress >= 100 || errors.length > 0;
    const t = window.setTimeout(
      () => setPhase('fading'),
      complete ? SETTLE_MS : MAX_WAIT_MS
    );
    return () => window.clearTimeout(t);
  }, [progress, errors.length, phase]);

  useEffect(() => {
    if (phase !== 'fading') return;
    const t = window.setTimeout(() => setPhase('done'), FADE_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === 'done') return null;

  const pct = Math.round(display);

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 text-slate-200"
      style={{
        opacity: phase === 'fading' ? 0 : 1,
        transition: `opacity ${FADE_MS}ms ease`,
        pointerEvents: phase === 'fading' ? 'none' : 'auto',
      }}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <p className="text-[11px] uppercase tracking-[0.4em] text-slate-500">Autovía 2</p>
      <h1 className="mt-1 text-xl font-light tracking-wide text-white">
        Buenos Aires <span className="text-amber-400">→</span> Mar del Plata
      </h1>

      <div className="loading-road relative mt-10 h-20 w-80 overflow-hidden border-y border-slate-800">
        <div className="loading-lines absolute left-0 top-1/2 h-[3px] w-[200%] -translate-y-1/2" />
        <svg
          className="loading-car absolute bottom-3 left-1/2 -ml-14"
          width="112"
          height="40"
          viewBox="0 0 112 40"
          fill="none"
        >
          <path
            d="M4 28 L10 18 Q14 12 24 11 L44 9 Q56 2 70 9 L88 12 Q102 15 106 26 L108 30 H4 Z"
            fill="#f59e0b"
          />
          <path d="M48 11 Q58 5 68 11 L72 18 H44 Z" fill="#0f172a" opacity="0.85" />
          <circle className="loading-wheel" cx="28" cy="30" r="7" fill="#020617" stroke="#94a3b8" strokeWidth="2" />
          <circle className="loading-wheel" cx="86" cy="30" r="7" fill="#020617" stroke="#94a3b8" strokeWidth="2" />
          <rect x="102" y="20" width="6" height="4" fill="#fef3c7" />
        </svg>
      </div>

      <div className="mt-8 w-80">
        <div className="h-1.5 w-full overflow-hidden bg-slate-800">
          <div
            className="h-full bg-amber-400"
            style={{ width: `${display}%`, boxShadow: '0 0 12px rgba(251,191,36,0.6)' }}
          />
        </div>
        <div className="mt-2 flex items-baseline justify-between text-xs">
          <span className="max-w-[16rem] truncate text-slate-500">{describeItem(item)}</span>
          <span className="font-mono text-lg text-white tabular-nums">{pct}%</span>
        </div>
      </div>
    </div>
  );
}
