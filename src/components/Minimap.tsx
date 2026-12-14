import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  baBuildingRegistry,
  gameStore,
  getRoadCenterX,
  trafficRegistry,
  useGameStore,
  vehicleMotion,
} from '../state/gameStore';

const MAP_SIZE = 152;
const VIEW_RADIUS = 175; // metros visibles alrededor del jugador

/**
 * Minimapa en vivo en Canvas 2D:
 * - En Modo Libre (Bs. As.): edificios OSM reales, Obelisco y orientación del vehículo.
 * - En Ruta 2: trazado curvo de la ruta, vehículos de tránsito y flecha del jugador.
 */
export default function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameMode = useGameStore((s) => s.gameMode);

  useEffect(() => {
    let rafId = 0;
    const fwd = new THREE.Vector3();

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const mode = gameStore.getState().gameMode;
          const px = vehicleMotion.position.x;
          const pz = vehicleMotion.position.z;

          fwd.set(0, 0, -1).applyQuaternion(vehicleMotion.quaternion);
          const headingAngle = Math.atan2(fwd.x, -fwd.z);

          ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);

          // Fondo oscuro semitransparente
          ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
          ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

          const scale = MAP_SIZE / (VIEW_RADIUS * 2);
          const cx = MAP_SIZE * 0.5;
          const cy = MAP_SIZE * 0.5;

          const toMap = (wx: number, wz: number): [number, number] => [
            cx + (wx - px) * scale,
            cy + (wz - pz) * scale,
          ];

          // Grilla sutil
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1;
          for (let g = -150; g <= 150; g += 50) {
            const [gx] = toMap(Math.floor(px / 50) * 50 + g, pz);
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, MAP_SIZE);
            ctx.stroke();
            const [, gz] = toMap(px, Math.floor(pz / 50) * 50 + g);
            ctx.beginPath();
            ctx.moveTo(0, gz);
            ctx.lineTo(MAP_SIZE, gz);
            ctx.stroke();
          }

          if (mode === 'libre') {
            // Edificios OSM de Buenos Aires alrededor del jugador
            ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
            for (let i = 0; i < baBuildingRegistry.length; i++) {
              const b = baBuildingRegistry[i];
              if (Math.abs(b.x - px) > VIEW_RADIUS + 40 || Math.abs(b.z - pz) > VIEW_RADIUS + 40) {
                continue;
              }
              const [mx, my] = toMap(b.x - b.halfW, b.z - b.halfD);
              ctx.fillRect(mx, my, Math.max(2, b.halfW * 2 * scale), Math.max(2, b.halfD * 2 * scale));
            }

            // Marcador del Obelisco / Plaza de la República (0, -45)
            const [ox, oy] = toMap(0, -45);
            if (ox >= -10 && ox <= MAP_SIZE + 10 && oy >= -10 && oy <= MAP_SIZE + 10) {
              ctx.fillStyle = '#fbbf24';
              ctx.beginPath();
              ctx.arc(ox, oy, 4, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // Trazado curvo de Ruta 2
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 7;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let dz = -VIEW_RADIUS - 20; dz <= VIEW_RADIUS + 20; dz += 12) {
              const wz = pz + dz;
              const wx = getRoadCenterX(wz);
              const [mx, my] = toMap(wx, wz);
              if (dz === -VIEW_RADIUS - 20) ctx.moveTo(mx, my);
              else ctx.lineTo(mx, my);
            }
            ctx.stroke();

            // Línea central amarilla
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Tránsito IA cercano
            for (let i = 0; i < trafficRegistry.length; i++) {
              const tv = trafficRegistry[i];
              if (!tv) continue;
              const [tx, ty] = toMap(tv.x, tv.z);
              if (tx < 0 || tx > MAP_SIZE || ty < 0 || ty > MAP_SIZE) continue;
              ctx.fillStyle = tv.dir === -1 ? '#38bdf8' : '#f87171';
              ctx.beginPath();
              ctx.arc(tx, ty, 2.6, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Flecha del vehículo del jugador en el centro
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(headingAngle);
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(0, -6.5);
          ctx.lineTo(4.5, 5);
          ctx.lineTo(0, 2.5);
          ctx.lineTo(-4.5, 5);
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

  return (
    <div className="pointer-events-none border border-slate-700/80 bg-slate-950/80 p-1.5 shadow-xl backdrop-blur-md">
      <div className="mb-1 flex items-center justify-between px-1 text-[9px] uppercase tracking-[0.2em] text-slate-400">
        <span>{gameMode === 'libre' ? 'Bs. As. OSM' : 'Ruta 2'}</span>
        <span className="font-mono text-amber-400">N</span>
      </div>
      <canvas ref={canvasRef} width={MAP_SIZE} height={MAP_SIZE} className="block" />
    </div>
  );
}
