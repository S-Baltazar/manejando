import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Maximize2, Minimize2 } from 'lucide-react';
import {
  BA_MCDONALDS_STORES,
  BA_YPF_STATIONS,
  baBuildingRegistry,
  vehicleMotion,
} from '../state/gameStore';

const COMPACT_SIZE = 152;
const EXPANDED_SIZE = 480;
const COMPACT_RADIUS = 175;
const EXPANDED_RADIUS = 950;

/**
 * Minimapa interactivo en vivo en Canvas 2D:
 * - Clic o tecla [M] para expandir/contraer el mapa de Buenos Aires.
 * - Muestra edificios OSM, Obelisco, estaciones YPF y McDonald's.
 */
export default function Minimap() {
  const [expanded, setExpanded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'KeyM') {
        e.preventDefault();
        setExpanded((prev) => !prev);
      } else if (e.key === 'Escape' && expandedRef.current) {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let rafId = 0;
    const fwd = new THREE.Vector3();

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const isExp = expandedRef.current;
          const mapSize = isExp ? EXPANDED_SIZE : COMPACT_SIZE;
          const viewRadius = isExp ? EXPANDED_RADIUS : COMPACT_RADIUS;

          if (canvas.width !== mapSize || canvas.height !== mapSize) {
            canvas.width = mapSize;
            canvas.height = mapSize;
          }

          const px = vehicleMotion.position.x;
          const pz = vehicleMotion.position.z;

          fwd.set(0, 0, -1).applyQuaternion(vehicleMotion.quaternion);
          const headingAngle = Math.atan2(fwd.x, -fwd.z);

          ctx.clearRect(0, 0, mapSize, mapSize);
          ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
          ctx.fillRect(0, 0, mapSize, mapSize);

          const scale = mapSize / (viewRadius * 2);
          const cx = mapSize * 0.5;
          const cy = mapSize * 0.5;

          const toMap = (wx: number, wz: number): [number, number] => [
            cx + (wx - px) * scale,
            cy + (wz - pz) * scale,
          ];

          // Grilla sutil
          const gridStep = isExp ? 200 : 50;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1;
          for (let g = -viewRadius; g <= viewRadius; g += gridStep) {
            const [gx] = toMap(Math.floor(px / gridStep) * gridStep + g, pz);
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, mapSize);
            ctx.stroke();
            const [, gz] = toMap(px, Math.floor(pz / gridStep) * gridStep + g);
            ctx.beginPath();
            ctx.moveTo(0, gz);
            ctx.lineTo(mapSize, gz);
            ctx.stroke();
          }

          // Edificios OSM de Buenos Aires
          ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
          for (let i = 0; i < baBuildingRegistry.length; i++) {
            const b = baBuildingRegistry[i];
            if (Math.abs(b.x - px) > viewRadius + 80 || Math.abs(b.z - pz) > viewRadius + 80) {
              continue;
            }
            const [mx, my] = toMap(b.x - b.halfW, b.z - b.halfD);
            ctx.fillRect(
              mx,
              my,
              Math.max(1.5, b.halfW * 2 * scale),
              Math.max(1.5, b.halfD * 2 * scale)
            );
          }

          // Obelisco / Plaza de la República (0, -45)
          const [ox, oy] = toMap(0, -45);
          if (ox >= -12 && ox <= mapSize + 12 && oy >= -12 && oy <= mapSize + 12) {
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(ox, oy, isExp ? 6 : 4, 0, Math.PI * 2);
            ctx.fill();
            if (isExp) {
              ctx.font = 'bold 10px monospace';
              ctx.fillText('Obelisco', ox + 8, oy + 3);
            }
          }

          // Estaciones YPF
          for (const ypf of BA_YPF_STATIONS) {
            const [yx, yy] = toMap(ypf.x, ypf.z);
            if (yx < -10 || yx > mapSize + 10 || yy < -10 || yy > mapSize + 10) continue;
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(yx - (isExp ? 5 : 3), yy - (isExp ? 5 : 3), isExp ? 10 : 6, isExp ? 10 : 6);
            if (isExp) {
              ctx.font = 'bold 10px monospace';
              ctx.fillText('YPF', yx + 8, yy + 3);
            }
          }

          // Locales McDonald's
          for (const mc of BA_MCDONALDS_STORES) {
            const [mx, my] = toMap(mc.x, mc.z);
            if (mx < -10 || mx > mapSize + 10 || my < -10 || my > mapSize + 10) continue;
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(mx, my, isExp ? 5 : 3.2, 0, Math.PI * 2);
            ctx.fill();
            if (isExp) {
              ctx.fillStyle = '#facc15';
              ctx.font = 'bold 10px monospace';
              ctx.fillText("McDonald's", mx + 8, my + 3);
            }
          }

          // Flecha del vehículo del jugador
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(headingAngle);
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          const s = isExp ? 1.35 : 1;
          ctx.moveTo(0, -6.5 * s);
          ctx.lineTo(4.5 * s, 5 * s);
          ctx.lineTo(0, 2.5 * s);
          ctx.lineTo(-4.5 * s, 5 * s);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  if (expanded) {
    return (
      <div
        className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        onClick={() => setExpanded(false)}
      >
        <div
          className="flex flex-col border border-slate-700 bg-slate-950/95 p-3 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-2 flex items-center justify-between gap-4 px-1 text-[10px] uppercase tracking-[0.2em] text-slate-300">
            <span className="font-semibold text-amber-400">Mapa Buenos Aires · OSM</span>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-slate-400">
                <span className="text-amber-400">●</span> Obelisco ·{' '}
                <span className="text-sky-400">■</span> YPF ·{' '}
                <span className="text-rose-400">●</span> McDonald's
              </span>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-slate-800"
              >
                <Minimize2 className="h-3 w-3" />
                <span>[M]</span>
              </button>
            </div>
          </div>
          <canvas
            ref={canvasRef}
            width={EXPANDED_SIZE}
            height={EXPANDED_SIZE}
            className="block max-h-[75dvh] max-w-[88vw] aspect-square border border-slate-800"
          />
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setExpanded(true)}
      title="Expandir mapa [M]"
      className="pointer-events-auto block cursor-pointer border border-slate-700/80 bg-slate-950/80 p-1.5 text-left shadow-xl backdrop-blur-md transition hover:border-amber-400/60"
    >
      <div className="mb-1 flex items-center justify-between px-1 text-[9px] uppercase tracking-[0.2em] text-slate-400">
        <span>Bs. As. OSM</span>
        <span className="flex items-center gap-1 font-mono text-amber-400">
          <Maximize2 className="h-2.5 w-2.5" />
          [M]
        </span>
      </div>
      <canvas ref={canvasRef} width={COMPACT_SIZE} height={COMPACT_SIZE} className="block" />
    </button>
  );
}
