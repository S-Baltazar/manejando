import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  BatteryFull,
  Car,
  Clock,
  MapPin,
  Navigation,
  Signal,
  Smartphone,
  X,
} from 'lucide-react';

function getFormattedTime(): string {
  return new Date().toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export default function PhoneUber() {
  const [open, setOpen] = useState(false);
  const [timeStr, setTimeStr] = useState(getFormattedTime);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setTimeStr(getFormattedTime());
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <div className="pointer-events-none fixed bottom-3 right-3 z-40 flex flex-col items-end sm:bottom-4 sm:right-4">
      {/* Compact pill button when closed */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir celular"
        aria-expanded={open}
        className={`pointer-events-auto flex items-center gap-2 rounded-full border border-white/15 bg-zinc-950/85 px-3.5 py-2 text-xs font-medium text-zinc-100 shadow-lg backdrop-blur-md transition-all duration-300 hover:border-emerald-400/50 hover:bg-zinc-900 active:scale-95 ${
          open
            ? 'pointer-events-none translate-y-3 opacity-0'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
          ↑
        </span>
        <span>Celular</span>
      </button>

      {/* Smartphone frame */}
      <div
        aria-hidden={!open}
        className={`origin-bottom-right transition-all duration-300 ease-out ${
          open
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-[115%] scale-95 opacity-0'
        }`}
      >
        {/* Outer dark metallic bezel */}
        <div className="relative max-h-[calc(100dvh-1.5rem)] w-[250px] overflow-y-auto rounded-[32px] border border-zinc-700/80 bg-gradient-to-b from-zinc-800 via-zinc-900 to-zinc-950 p-[8px] shadow-[0_24px_60px_rgba(0,0,0,0.75)] ring-1 ring-black/70 sm:w-[290px] sm:rounded-[36px] sm:p-[9px]">
          {/* Side hardware buttons */}
          <div className="absolute -left-[3px] top-20 h-7 w-[3px] rounded-l bg-zinc-700" />
          <div className="absolute -left-[3px] top-32 h-11 w-[3px] rounded-l bg-zinc-700" />
          <div className="absolute -right-[3px] top-24 h-12 w-[3px] rounded-r bg-zinc-700" />

          {/* Inner OLED screen */}
          <div className="relative flex flex-col overflow-hidden rounded-[28px] bg-zinc-950 text-zinc-100">
            {/* Top speaker / Dynamic Island notch */}
            <div className="flex justify-center pt-2">
              <div className="flex h-4 w-20 items-center justify-end rounded-full bg-black px-2 ring-1 ring-white/5">
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-800 ring-1 ring-sky-900/60" />
              </div>
            </div>

            {/* Status bar */}
            <div className="flex items-center justify-between px-4 pb-2 pt-1 text-[10px] font-medium text-zinc-300">
              <span className="tracking-tight text-zinc-200">Personal 4G</span>
              <span className="font-mono text-[11px] font-semibold text-white">
                {timeStr}
              </span>
              <div className="flex items-center gap-1.5 text-zinc-300">
                <Signal className="h-3 w-3" />
                <BatteryFull className="h-3.5 w-3.5 text-emerald-400" />
              </div>
            </div>

            {/* Uber App Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-black/60 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">
                  Uber
                </span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-200">
                  Driver
                </span>
              </div>
              <div className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 ring-1 ring-emerald-500/25">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                <span>Bs. As. · CABA</span>
              </div>
            </div>

            {/* Stylized dark map / radar preview */}
            <div className="relative flex flex-col justify-between overflow-hidden bg-zinc-900/90 p-3.5">
              {/* Map grid & stylized CABA avenues */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-30"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              />
              {/* Diagonal avenue accents */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-8 top-6 h-[2px] w-80 rotate-12 bg-zinc-700/40"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-0 h-full w-[3px] -translate-x-1/2 bg-zinc-700/35"
              />

              {/* Radar / Location Pin */}
              <div className="relative z-10 flex flex-col items-center pb-4 pt-3">
                <div className="relative flex items-center justify-center">
                  <span className="absolute h-16 w-16 animate-ping rounded-full bg-emerald-400/15" />
                  <span className="absolute h-11 w-11 rounded-full border border-emerald-400/30 bg-emerald-500/10" />
                  <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 shadow-[0_0_20px_rgba(16,185,129,0.65)]">
                    <Navigation className="h-4 w-4 fill-current" />
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-1 rounded-full border border-white/10 bg-zinc-950/85 px-2.5 py-1 text-[10px] font-medium text-zinc-200 backdrop-blur-sm">
                  <MapPin className="h-3 w-3 text-emerald-400" />
                  <span>Av. 9 de Julio · Obelisco</span>
                </div>
              </div>

              {/* "Viajes próximamente" banner */}
              <div className="relative z-10 rounded-2xl border border-white/10 bg-zinc-950/90 p-3 shadow-lg backdrop-blur-md">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/30">
                    <Clock className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-tight text-white">
                      Viajes próximamente
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                      Modo remís / pasajeros en desarrollo para CABA
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom vehicle info + close hint */}
            <div className="border-t border-white/10 bg-zinc-950 px-3.5 pb-2.5 pt-2.5">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-200">
                    <Car className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-zinc-100">
                      Ford Taunus Ghia &apos;83
                    </p>
                    <div className="flex items-center gap-1 text-[10px] text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      <span>En línea</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Guardar celular"
                  className="ml-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-zinc-300 transition hover:bg-white/20 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mt-2 flex w-full items-center justify-center gap-1 text-[10px] text-zinc-400 transition hover:text-zinc-200"
              >
                <span>Presioná</span>
                <span className="inline-flex items-center rounded bg-white/10 px-1 py-0.5 font-mono text-[9px] font-semibold text-zinc-200">
                  <ArrowUp className="h-2.5 w-2.5" />
                </span>
                <span>para guardar</span>
              </button>

              {/* Home indicator */}
              <div className="mt-2 flex justify-center">
                <div className="h-1 w-20 rounded-full bg-zinc-700" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
