import React, { useState } from 'react';
import {
  Camera,
  Fuel,
  Lightbulb,
  Lock,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  GOAL_KM,
  TIME_PRESETS,
  type TimeOfDay,
  gameStore,
  touchControls,
  useGameStore,
} from '../state/gameStore';
import { engineAudio } from '../audio/EngineSound';
import Minimap from './Minimap';

const CAMERA_LABELS = {
  chase: 'Exterior',
  interior: 'Interior 1P',
  hood: 'Capó',
  freecam: 'Cám. Libre',
};

const LIGHT_LABELS = ['Apagadas', 'Bajas', 'Altas'];

const ROUTE_TOWNS = [
  { name: 'Bs. As.', km: 0 },
  { name: 'Chascomús', km: 25 },
  { name: 'Dolores', km: 55 },
  { name: 'Maipú', km: 80 },
  { name: 'Mar del Plata', km: 100 },
];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

export default function HUD() {
  const {
    speedKmh,
    rpm,
    gear,
    transmissionMode,
    gameMode,
    kmTraveled,
    fuel,
    refueling,
    tripTimeSec,
    arrived,
    paused,
    started,
    cameraMode,
    timeOfDay,
    headlightMode,
    muted,
    radioOn,
    toastMessage,
    totalOdometerKm,
    highscores,
    editorUnlocked,
    editorOpen,
    maxSpeedKmh,
    accelMultiplier,
    infiniteFuel,
    noCollisions,
  } = useGameStore();

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const tripProgress = Math.min(100, (kmTraveled / GOAL_KM) * 100);
  const nextTown =
    ROUTE_TOWNS.find((t) => t.km > kmTraveled) || ROUTE_TOWNS[ROUTE_TOWNS.length - 1];

  const speedRatio = Math.min(1, speedKmh / Math.max(170, maxSpeedKmh));
  const arcLen = 195;
  const dashOffset = arcLen * (1 - speedRatio);

  const handleToggleRadio = () => {
    const next = !radioOn;
    gameStore.toggleRadio();
    engineAudio.setRadio(next);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 text-slate-100">
      {/* Barra superior */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="border-l-2 border-red-600 bg-slate-950/65 px-4 py-2 backdrop-blur-md">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-slate-400">
            <span>
              {gameMode === 'libre'
                ? 'Buenos Aires · Modo Libre'
                : `Ruta 2 · Próximo: ${nextTown.name}`}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-slate-300">{formatTime(tripTimeSec)}</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-3 font-mono text-sm text-slate-100">
            <span>
              {gameMode === 'libre'
                ? 'Av. 9 de Julio · Obelisco'
                : `${kmTraveled.toFixed(1)} / ${GOAL_KM} km`}
            </span>
            {totalOdometerKm > 0 && (
              <span className="text-[11px] text-slate-400">
                Odómetro: {totalOdometerKm.toFixed(1)} km
              </span>
            )}
          </div>
          {/* Barra de combustible */}
          <div className="mt-1.5 flex items-center gap-2">
            <Fuel className={`h-3.5 w-3.5 ${fuel < 20 ? 'text-rose-400' : 'text-amber-400'}`} />
            <div className="h-1.5 w-28 bg-slate-800">
              <div
                className={`h-full transition-all duration-150 ${
                  refueling ? 'bg-emerald-400' : fuel < 20 ? 'bg-rose-500' : 'bg-amber-400'
                }`}
                style={{ width: `${fuel}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-slate-400">{fuel}%</span>
          </div>
        </div>

        {/* Progreso de ruta */}
        <div className="hidden md:flex flex-col items-center pt-1">
          <div className="border border-slate-800/80 bg-slate-950/65 px-5 py-2.5 backdrop-blur-md">
            <div className="relative flex w-60 items-center justify-between">
              <div className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-slate-800" />
              <div
                className="absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-amber-400"
                style={{ width: `${tripProgress}%` }}
              />
              {ROUTE_TOWNS.map((t) => (
                <div
                  key={t.name}
                  className={`relative z-10 h-2 w-2 rotate-45 border ${
                    kmTraveled >= t.km
                      ? 'border-amber-300 bg-amber-400'
                      : 'border-slate-600 bg-slate-900'
                  }`}
                  title={t.name}
                />
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[9px] uppercase tracking-widest text-slate-400">
              <span>Bs. As.</span>
              <span>Mar del Plata</span>
            </div>
          </div>
        </div>

        {/* Controles superiores */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <div className="flex items-center border border-slate-800/80 bg-slate-950/65 backdrop-blur-md">
              <button
                onClick={() => gameStore.setGameMode('ruta2')}
                className={`cursor-pointer px-3 py-1.5 text-xs transition-colors ${
                  gameMode === 'ruta2'
                    ? 'bg-amber-400 font-semibold text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                Ruta 2
              </button>
              <button
                onClick={() => gameStore.setGameMode('libre')}
                className={`cursor-pointer px-3 py-1.5 text-xs transition-colors ${
                  gameMode === 'libre'
                    ? 'bg-amber-400 font-semibold text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                Bs. As. Libre
              </button>
            </div>

            <div className="flex items-center border border-slate-800/80 bg-slate-950/65 backdrop-blur-md">
            <span className="flex items-center gap-1.5 border-r border-slate-800 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-slate-400">
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            </span>
            {(Object.keys(TIME_PRESETS) as TimeOfDay[]).map((key) => {
              const preset = TIME_PRESETS[key];
              const active = timeOfDay === key;
              return (
                <button
                  key={key}
                  onClick={() => gameStore.setTimeOfDay(key)}
                  className={`cursor-pointer px-3 py-1.5 text-xs transition-colors ${
                    active
                      ? 'bg-slate-100 font-medium text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            </div>
          </div>

          <div className="flex items-center border border-slate-800/80 bg-slate-950/65 backdrop-blur-md divide-x divide-slate-800">
            <button
              onClick={() => gameStore.cycleCamera()}
              className="flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800/70"
              title="Cambiar cámara (C)"
            >
              <Camera className="h-3.5 w-3.5 text-amber-400" />
              <span>{CAMERA_LABELS[cameraMode]}</span>
              <kbd className="ml-1 text-[10px] text-slate-500">[C]</kbd>
            </button>

            <button
              onClick={() =>
                gameStore.setCameraMode(cameraMode === 'freecam' ? 'chase' : 'freecam')
              }
              className={`flex cursor-pointer items-center gap-1 px-2.5 py-1.5 text-xs ${
                cameraMode === 'freecam'
                  ? 'bg-amber-400 font-semibold text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/70'
              }`}
              title="Explorar con cámara libre"
            >
              <span>Libre</span>
            </button>

            <button
              onClick={() => {
                gameStore.cycleHeadlights();
                engineAudio.playLightClick();
              }}
              className={`flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs ${
                headlightMode > 0 ? 'text-amber-300' : 'text-slate-400'
              } hover:bg-slate-800/70`}
              title="Luces (L)"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>{LIGHT_LABELS[headlightMode]}</span>
            </button>

            <button
              onClick={handleToggleRadio}
              className={`flex cursor-pointer items-center gap-1 px-3 py-1.5 text-xs ${
                radioOn ? 'text-emerald-400' : 'text-slate-400'
              } hover:bg-slate-800/70`}
              title="Radio FM Rutera"
            >
              <Radio className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => gameStore.toggleMute()}
              className="flex cursor-pointer items-center px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800/70"
              title="Audio"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>

            <button
              onClick={() => gameStore.togglePause()}
              className="flex cursor-pointer items-center px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800/70"
              title="Pausa (Esc)"
            >
              {paused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5" />}
            </button>

            <button
              onClick={() => gameStore.triggerReset()}
              className="flex cursor-pointer items-center gap-1 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800/70"
              title="Reiniciar en ruta (R)"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => {
                if (editorUnlocked) {
                  gameStore.toggleEditorPanel();
                } else {
                  setPinError(false);
                  setPinInput('');
                  setPinModalOpen(true);
                }
              }}
              className={`flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs ${
                editorUnlocked && editorOpen
                  ? 'bg-amber-400 font-medium text-slate-950'
                  : editorUnlocked
                  ? 'text-amber-300 hover:bg-slate-800/70'
                  : 'text-slate-300 hover:bg-slate-800/70'
              }`}
              title="Modo Editor (Clave 2904)"
            >
              {editorUnlocked ? <Wrench className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>Editor</span>
            </button>
          </div>
        </div>
      </header>

      {/* Modal de clave para Modo Editor */}
      {pinModalOpen && !editorUnlocked && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (gameStore.unlockEditor(pinInput)) {
                setPinModalOpen(false);
                setPinError(false);
              } else {
                setPinError(true);
              }
            }}
            className="w-80 border border-slate-700 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-amber-400">
                <Lock className="h-3.5 w-3.5" />
                <span>Modo Editor</span>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="cursor-pointer text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Ingresá la clave para desbloquear límites de velocidad y ajustes de ruta.
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(false);
              }}
              placeholder="Clave..."
              className="mt-4 w-full border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-amber-400"
            />
            {pinError && (
              <p className="mt-2 text-xs text-rose-400">Clave incorrecta. Intentá nuevamente.</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="cursor-pointer border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="cursor-pointer bg-amber-400 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-950 hover:bg-amber-300"
              >
                Desbloquear
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Panel flotante de Modo Editor */}
      {editorUnlocked && editorOpen && (
        <aside className="pointer-events-auto fixed right-6 top-28 z-30 w-80 border border-amber-400/40 bg-slate-950/90 p-4 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-400">
              <Wrench className="h-3.5 w-3.5" />
              <span>Modo Editor</span>
            </div>
            <button
              onClick={() => gameStore.toggleEditorPanel()}
              className="cursor-pointer text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-4 text-xs">
            {/* Velocidad máxima */}
            <div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Velocidad máxima</span>
                <span className="font-mono font-semibold text-amber-300">{maxSpeedKmh} km/h</span>
              </div>
              <input
                type="range"
                min={60}
                max={2000}
                step={10}
                value={maxSpeedKmh}
                onChange={(e) => gameStore.setMaxSpeedKmh(Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-400"
              />
              <div className="mt-1.5 grid grid-cols-5 gap-1">
                {[170, 350, 600, 1000, 2000].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => gameStore.setMaxSpeedKmh(spd)}
                    className={`cursor-pointer border py-1 font-mono text-[10px] ${
                      maxSpeedKmh === spd
                        ? 'border-amber-400 bg-amber-400 font-semibold text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {spd}
                  </button>
                ))}
              </div>
            </div>

            {/* Multiplicador de aceleración */}
            <div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Aceleración</span>
                <span className="font-mono font-semibold text-amber-300">x{accelMultiplier.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={0.5}
                value={accelMultiplier}
                onChange={(e) => gameStore.setAccelMultiplier(Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-400"
              />
            </div>

            {/* Combustible infinito */}
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Combustible infinito</span>
              <button
                onClick={() => gameStore.toggleInfiniteFuel()}
                className={`cursor-pointer border px-3 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                  infiniteFuel
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {infiniteFuel ? 'Activo' : 'Desactivado'}
              </button>
            </div>

            {/* Desactivar colisiones */}
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Colisiones</span>
              <button
                onClick={() => gameStore.toggleNoCollisions()}
                className={`cursor-pointer border px-3 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                  noCollisions
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {noCollisions ? 'Desactivadas' : 'Activas'}
              </button>
            </div>

            {/* Saltar a ciudad */}
            <div>
              <div className="mb-1.5 text-slate-300">Saltar a ciudad / zona</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: 'Bs. As. (0 km)', km: 0 },
                  { label: 'Chascomús (25)', km: 25 },
                  { label: 'Dolores (55)', km: 55 },
                  { label: 'Maipú (80)', km: 80 },
                  { label: 'Costa Arena (92)', km: 92 },
                ].map((dest) => (
                  <button
                    key={dest.km}
                    onClick={() => gameStore.teleportToKm(dest.km)}
                    className="cursor-pointer border border-slate-700 bg-slate-900 px-2 py-1 text-left text-[11px] text-slate-200 hover:border-amber-400 hover:text-amber-300"
                  >
                    {dest.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Notificaciones toast de ruta */}
      {toastMessage && (
        <div className="mx-auto border border-amber-400/40 bg-slate-950/85 px-6 py-2 text-center text-xs uppercase tracking-[0.2em] text-amber-300 backdrop-blur-md">
          {toastMessage}
        </div>
      )}

      {/* Menú de Inicio / Pausa / Llegada */}
      {(!started || paused || arrived) && (
        <div className="pointer-events-auto mx-auto w-full max-w-md border border-slate-700/80 bg-slate-950/90 p-6 text-center backdrop-blur-md">
          <p className="text-[10px] uppercase tracking-[0.25em] text-amber-400">
            Ruta 2 · Buenos Aires → Mar del Plata
          </p>
          <h2 className="mt-1 text-2xl font-light tracking-tight text-white">
            {arrived ? '¡Llegaste a Mar del Plata!' : paused ? 'Simulador en Pausa' : 'Listo para salir a la ruta'}
          </h2>
          {arrived && (
            <p className="mt-1 font-mono text-sm text-emerald-400">
              Tiempo total: {formatTime(tripTimeSec)}
            </p>
          )}
          {!arrived && (
            <p className="mt-1.5 text-xs text-slate-400">
              Cargá combustible en las estaciones YPF al costado derecho del camino.
            </p>
          )}

          {highscores.length > 0 && (
            <div className="mt-4 border-t border-slate-800 pt-3 text-left">
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400">
                Mejores Tiempos
              </div>
              <div className="mt-1.5 space-y-1 font-mono text-xs">
                {highscores.slice(0, 3).map((h, i) => (
                  <div key={i} className="flex justify-between text-slate-300">
                    <span>
                      {i + 1}. {h.driver}
                    </span>
                    <span className="text-amber-400">{formatTime(h.timeSec)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 flex justify-center gap-3">
            {!arrived && (
              <button
                onClick={() => {
                  engineAudio.resume();
                  if (!started) gameStore.startGame();
                  else gameStore.togglePause();
                }}
                className="cursor-pointer bg-amber-400 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-950 hover:bg-amber-300"
              >
                {started ? 'Continuar' : 'Arrancar'}
              </button>
            )}
            {(started || arrived) && (
              <button
                onClick={() => {
                  engineAudio.resume();
                  gameStore.triggerReset();
                }}
                className="cursor-pointer border border-slate-600 px-4 py-2 text-xs uppercase tracking-wider text-slate-200 hover:bg-slate-800"
              >
                Reiniciar [R]
              </button>
            )}
          </div>
        </div>
      )}

      {/* Barra inferior: Minimapa, Controles, Táctil móvil y Velocímetro */}
      <footer className="flex items-end justify-between gap-4">
        <div className="flex flex-col items-start gap-2.5">
          <Minimap />
          <div className="hidden md:block border-l border-slate-800 bg-slate-950/55 px-3.5 py-2 text-[11px] text-slate-400 backdrop-blur-sm">
            {cameraMode === 'freecam' ? (
              <>
                <strong className="text-amber-300">Arrastrar Mouse</strong> Mirar
                <span className="mx-2 text-slate-700">·</span>
                <strong className="text-slate-200">WASD</strong> Volar
                <span className="mx-2 text-slate-700">·</span>
                <strong className="text-slate-200">E/Q</strong> Subir/Bajar
                <span className="mx-2 text-slate-700">·</span>
                <strong className="text-slate-200">Espacio</strong> Turbo
                <span className="mx-2 text-slate-700">·</span>
                <strong className="text-slate-200">C</strong> Salir
              </>
            ) : (
              <>
                <strong className="text-slate-200">WASD</strong> Conducir
                <span className="mx-2 text-slate-700">·</span>
                <strong className="text-slate-200">Espacio</strong> Freno mano
                <span className="mx-2 text-slate-700">·</span>
                <strong className="text-slate-200">Q/E</strong> Cambios
                <span className="mx-2 text-slate-700">·</span>
                <strong className="text-slate-200">C</strong> Cámara
                <span className="mx-2 text-slate-700">·</span>
                <strong className="text-slate-200">Esc</strong> Pausa
              </>
            )}
          </div>
        </div>

        {/* Controles táctiles para móvil/tablet */}
        <div className="pointer-events-auto flex md:hidden items-center gap-2">
          <button
            onPointerDown={() => (touchControls.left = true)}
            onPointerUp={() => (touchControls.left = false)}
            onPointerLeave={() => (touchControls.left = false)}
            className="h-12 w-12 border border-slate-700 bg-slate-950/75 text-lg text-white active:bg-slate-800"
          >
            ◀
          </button>
          <button
            onPointerDown={() => (touchControls.right = true)}
            onPointerUp={() => (touchControls.right = false)}
            onPointerLeave={() => (touchControls.right = false)}
            className="h-12 w-12 border border-slate-700 bg-slate-950/75 text-lg text-white active:bg-slate-800"
          >
            ▶
          </button>
          <button
            onPointerDown={() => (touchControls.backward = true)}
            onPointerUp={() => (touchControls.backward = false)}
            onPointerLeave={() => (touchControls.backward = false)}
            className="h-12 px-3 border border-slate-700 bg-slate-950/75 text-xs uppercase text-rose-300 active:bg-slate-800"
          >
            Freno
          </button>
          <button
            onPointerDown={() => (touchControls.forward = true)}
            onPointerUp={() => (touchControls.forward = false)}
            onPointerLeave={() => (touchControls.forward = false)}
            className="h-12 px-3 border border-amber-500/60 bg-slate-950/75 text-xs uppercase text-amber-300 active:bg-slate-800"
          >
            Acel
          </button>
        </div>

        {/* Velocímetro y marcha */}
        <div className="pointer-events-auto ml-auto flex items-end gap-5 border border-slate-800/80 bg-slate-950/70 px-5 py-3 backdrop-blur-md">
          <div className="relative flex h-20 w-28 items-end justify-center">
            <svg viewBox="0 0 160 100" className="absolute inset-0 h-full w-full">
              <path
                d="M 22 90 A 58 58 0 0 1 138 90"
                fill="none"
                stroke="#1e293b"
                strokeWidth="5"
              />
              <path
                d="M 22 90 A 58 58 0 0 1 138 90"
                fill="none"
                stroke={rpm > 5600 ? '#ef4444' : '#f59e0b'}
                strokeWidth="5"
                strokeDasharray={arcLen}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="z-10 text-center leading-none">
              <div className="font-mono text-3xl font-semibold tabular-nums text-white">
                {speedKmh}
              </div>
              <div className="mt-0.5 text-[9px] uppercase tracking-[0.2em] text-slate-400">
                km/h
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end border-l border-slate-800 pl-4">
            <button
              onClick={() => gameStore.toggleTransmission()}
              className="cursor-pointer text-[10px] uppercase tracking-[0.18em] text-slate-400 hover:text-white"
            >
              {transmissionMode === 'auto' ? 'Auto' : 'Manual'}
            </button>
            <div className="font-mono text-3xl font-light leading-none text-red-500">
              {gear}
            </div>
            <div
              className={`mt-1.5 font-mono text-[10px] tabular-nums ${
                rpm > 5600 ? 'text-rose-400' : 'text-slate-400'
              }`}
            >
              {rpm} RPM
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
