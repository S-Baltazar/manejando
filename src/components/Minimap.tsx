import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Crosshair, Maximize2, Minimize2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  BA_MCDONALDS_STORES,
  BA_YPF_STATIONS,
  baBuildingRegistry,
  baRoadRegistry,
  vehicleMotion,
} from '../state/gameStore';

const COMPACT_SIZE = 152;
const EXPANDED_SIZE = 480;
const COMPACT_RADIUS = 175;
const DEFAULT_EXPANDED_RADIUS = 850;

/**
 * Minimapa interactivo en vivo en Canvas 2D:
 * - Clic o tecla [M] para expandir/contraer el mapa de Buenos Aires.
 * - Cuando está expandido se puede arrastrar (pan), hacer zoom y centrar en el auto.
 */
export default function Minimap() {
  const [expanded, setExpanded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;

  const panRef = useRef({ x: 0, z: 0 });
  const radiusRef = useRef(DEFAULT_EXPANDED_RADIUS);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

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
        setExpanded((prev) => {
          if (!prev) {
            panRef.current = { x: 0, z: 0 };
            radiusRef.current = DEFAULT_EXPANDED_RADIUS;
          }
          return !prev;
        });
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
          const viewRadius = isExp ? radiusRef.current : COMPACT_RADIUS;

          if (canvas.width !== mapSize || canvas.height !== mapSize) {
            canvas.width = mapSize;
            canvas.height = mapSize;
          }

          const px = vehicleMotion.position.x;
          const pz = vehicleMotion.position.z;
          const camX = isExp ? px + panRef.current.x : px;
          const camZ = isExp ? pz + panRef.current.z : pz;

          fwd.set(0, 0, -1).applyQuaternion(vehicleMotion.quaternion);
          const headingAngle = Math.atan2(fwd.x, -fwd.z);

          ctx.clearRect(0, 0, mapSize, mapSize);
          ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
          ctx.fillRect(0, 0, mapSize, mapSize);

          const scale = mapSize / (viewRadius * 2);
          const cx = mapSize * 0.5;
          const cy = mapSize * 0.5;

          const toMap = (wx: number, wz: number): [number, number] => [
            cx + (wx - camX) * scale,
            cy + (wz - camZ) * scale,
          ];

          // Grilla sutil
          const gridStep = isExp ? 200 : 50;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1;
          for (let g = -viewRadius; g <= viewRadius; g += gridStep) {
            const [gx] = toMap(Math.floor(camX / gridStep) * gridStep + g, camZ);
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, mapSize);
            ctx.stroke();
            const [, gz] = toMap(camX, Math.floor(camZ / gridStep) * gridStep + g);
            ctx.beginPath();
            ctx.moveTo(0, gz);
            ctx.lineTo(mapSize, gz);
            ctx.stroke();
          }

          // Calles y avenidas OSM de Buenos Aires
          ctx.lineCap = 'round';
          for (let i = 0; i < baRoadRegistry.length; i++) {
            const r = baRoadRegistry[i];
            if (
              Math.max(r.x1, r.x2) < camX - viewRadius - 60 ||
              Math.min(r.x1, r.x2) > camX + viewRadius + 60 ||
              Math.max(r.z1, r.z2) < camZ - viewRadius - 60 ||
              Math.min(r.z1, r.z2) > camZ + viewRadius + 60
            ) {
              continue;
            }
            const [rx1, ry1] = toMap(r.x1, r.z1);
            const [rx2, ry2] = toMap(r.x2, r.z2);
            ctx.strokeStyle = r.isAvenue ? '#475569' : '#334155';
            ctx.lineWidth = Math.max(1.5, (r.isAvenue ? 9 : 5) * scale);
            ctx.beginPath();
            ctx.moveTo(rx1, ry1);
            ctx.lineTo(rx2, ry2);
            ctx.stroke();
          }

          // Edificios OSM de Buenos Aires
          ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.22)';
          ctx.lineWidth = 0.75;
          for (let i = 0; i < baBuildingRegistry.length; i++) {
            const b = baBuildingRegistry[i];
            if (Math.abs(b.x - camX) > viewRadius + 100 || Math.abs(b.z - camZ) > viewRadius + 100) {
              continue;
            }
            const [mx, my] = toMap(b.x - b.halfW, b.z - b.halfD);
            const w = Math.max(2, b.halfW * 2 * scale);
            const h = Math.max(2, b.halfD * 2 * scale);
            ctx.fillRect(mx, my, w, h);
            if (!isExp || scale > 0.3) ctx.strokeRect(mx, my, w, h);
          }

          // Obelisco / Plaza de la República (0, -45)
          const [ox, oy] = toMap(0, -45);
          if (ox >= -16 && ox <= mapSize + 16 && oy >= -16 && oy <= mapSize + 16) {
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
            if (yx < -14 || yx > mapSize + 14 || yy < -14 || yy > mapSize + 14) continue;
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
            if (mx < -14 || mx > mapSize + 14 || my < -14 || my > mapSize + 14) continue;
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

          // Flecha del vehículo del jugador (en posición real respecto a camX/camZ)
          const [vx, vy] = toMap(px, pz);
          ctx.save();
          ctx.translate(vx, vy);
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
    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      const rect = e.currentTarget.getBoundingClientRect();
      const worldPerPx = (radiusRef.current * 2) / Math.max(rect.width, 1);
      panRef.current.x -= dx * worldPerPx;
      panRef.current.z -= dy * worldPerPx;
    };

    const handlePointerUp = () => {
      dragRef.current.active = false;
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.15 : 0.87;
      radiusRef.current = Math.min(1800, Math.max(220, radiusRef.current * factor));
    };

    return (
      <div
        className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        onClick={() => setExpanded(false)}
      >
        <div
          className="flex flex-col border border-slate-700 bg-slate-950/95 p-3 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3 px-1 text-[10px] uppercase tracking-[0.18em] text-slate-300">
            <span className="font-semibold text-amber-400">
              Mapa Buenos Aires · Arrastrar para mover
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  radiusRef.current = Math.max(220, radiusRef.current * 0.8);
                }}
                title="Acercar"
                className="cursor-pointer rounded border border-slate-700 p-1 text-slate-200 hover:bg-slate-800"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  radiusRef.current = Math.min(1800, radiusRef.current * 1.25);
                }}
                title="Alejar"
                className="cursor-pointer rounded border border-slate-700 p-1 text-slate-200 hover:bg-slate-800"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  panRef.current = { x: 0, z: 0 };
                }}
                title="Centrar en el auto"
                className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-slate-800"
              >
                <Crosshair className="h-3 w-3 text-amber-400" />
                <span>Centrar</span>
              </button>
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
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className="block max-h-[75dvh] max-w-[88vw] aspect-square cursor-grab active:cursor-grabbing border border-slate-800 touch-none"
          />
          <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-slate-400">
            <span>
              <span className="text-amber-400">●</span> Obelisco ·{' '}
              <span className="text-sky-400">■</span> YPF ·{' '}
              <span className="text-rose-400">●</span> McDonald&apos;s
            </span>
            <span>Rueda del mouse: zoom · Esc / M: cerrar</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        panRef.current = { x: 0, z: 0 };
        radiusRef.current = DEFAULT_EXPANDED_RADIUS;
        setExpanded(true);
      }}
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
