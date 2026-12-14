import { useEffect } from 'react';
import {
  Camera,
  Cog,
  Compass,
  Moon,
  Play,
  RotateCcw,
  Sun,
  Sunset,
} from 'lucide-react';
import {
  CAMERA_MODES,
  TIME_PRESETS,
  gameStore,
  useGameStore,
  type CameraMode,
  type TimeOfDay,
} from '../state/gameStore';

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Exterior',
  interior: 'Interior 1P',
  hood: 'Capó',
  freecam: 'Cám. Libre',
};

const TIME_ICONS: Record<TimeOfDay, typeof Sun> = {
  mediodia: Sun,
  atardecer: Sunset,
  noche: Moon,
};

const CONTROL_LEGEND: ReadonlyArray<{ keys: string; label: string }> = [
  { keys: 'W A S D', label: 'Conducir' },
  { keys: 'Espacio', label: 'Freno de mano' },
  { keys: '↑', label: 'Celular Uber' },
  { keys: 'C', label: 'Cámara' },
  { keys: 'L', label: 'Luces' },
  { keys: 'R', label: 'Reiniciar' },
];

export default function PlayableMenu() {
  const {
    started,
    paused,
    timeOfDay,
    transmissionMode,
    cameraMode,
    totalOdometerKm,
  } = useGameStore();

  const isVisible = !started || paused;

  useEffect(() => {
    if (started) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      try {
        (screen.orientation as { lock?: (o: string) => Promise<void> })?.lock?.('landscape')?.catch?.(() => {});
      } catch {
        // Ignorado en navegadores sin soporte
      }
      gameStore.startGame();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [started]);

  if (!isVisible) return null;

  const timeKeys = Object.keys(TIME_PRESETS) as TimeOfDay[];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manejando · Buenos Aires"
      className="fixed inset-0 z-40 flex items-center justify-start p-4 sm:p-8 lg:p-12 pointer-events-auto"
    >
      {/* Viñeta asimétrica: oscurece suavemente la izquierda y deja libre la ciudad 3D y el Taunus */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/40 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_52%,transparent_28%,rgba(2,6,23,0.55)_100%)]"
      />

      {/* Panel principal izquierdo */}
      <div className="relative z-10 max-h-[calc(100dvh-1.5rem)] w-full max-w-[430px] overflow-y-auto rounded-2xl border border-white/12 bg-slate-950/72 p-4 sm:p-6 text-slate-100 shadow-2xl backdrop-blur-xl">
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-400/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              <Compass className="h-3 w-3" aria-hidden="true" />
              {paused ? 'Juego en pausa' : 'Ford Taunus · CABA'}
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Manejando
              <span className="block text-base sm:text-lg font-medium text-amber-300/95">
                Buenos Aires
              </span>
            </h1>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-right">
            <span className="block text-[10px] uppercase tracking-wider text-slate-400">
              Odómetro
            </span>
            <span className="font-mono text-sm font-semibold text-white">
              {totalOdometerKm.toFixed(1)} km
            </span>
          </div>
        </div>

        {/* Controles interactivos en vivo */}
        <div className="mt-4 space-y-3.5">
          {/* 1. Hora del día */}
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Hora del día
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1">
              {timeKeys.map((key) => {
                const preset = TIME_PRESETS[key];
                const Icon = TIME_ICONS[key];
                const active = timeOfDay === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => gameStore.setTimeOfDay(key)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      active
                        ? 'bg-sky-500 text-slate-950 shadow-sm font-semibold'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Transmisión */}
          <div>
            <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Cog className="h-3 w-3" aria-hidden="true" />
              Transmisión
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1">
              {(
                [
                  { id: 'auto', label: 'Automática' },
                  { id: 'manual', label: 'Manual' },
                ] as const
              ).map(({ id, label }) => {
                const active = transmissionMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (!active) gameStore.toggleTransmission();
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      active
                        ? 'bg-amber-400 text-slate-950 shadow-sm font-semibold'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Cámara */}
          <div>
            <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Camera className="h-3 w-3" aria-hidden="true" />
              Cámara
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1">
              {CAMERA_MODES.map((mode) => {
                const active = cameraMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => gameStore.setCameraMode(mode)}
                    className={`rounded-lg px-2 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      active
                        ? 'bg-white text-slate-950 shadow-sm font-semibold'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {CAMERA_LABELS[mode]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Leyenda de controles */}
        <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-3">
          <span className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Controles
          </span>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            {CONTROL_LEGEND.map(({ keys, label }) => (
              <div key={keys} className="flex items-center justify-between gap-2">
                <span className="text-slate-300 truncate">{label}</span>
                <kbd className="shrink-0 rounded border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  {keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>

        {/* Acciones principales */}
        <div className="mt-5 flex flex-col gap-2">
          {!started ? (
            <button
              type="button"
              onClick={() => gameStore.startGame()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-300 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Arrancar en Buenos Aires</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => gameStore.togglePause()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-300 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Continuar</span>
              </button>
              <button
                type="button"
                onClick={() => gameStore.triggerReset()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reiniciar posición</span>
              </button>
            </>
          )}

          {!started && (
            <p className="text-center text-[11px] text-slate-400">
              Presioná <span className="font-mono text-slate-200">Enter</span> para arrancar
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
