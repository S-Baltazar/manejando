import { useSyncExternalStore } from 'react';
import * as THREE from 'three';

export type TimeOfDay = 'mediodia' | 'atardecer' | 'noche';
export type CameraMode = 'chase' | 'interior' | 'hood' | 'freecam';
export type Gear = 'R' | 'N' | '1' | '2' | '3' | '4';
export type TransmissionMode = 'auto' | 'manual';
export type GameMode = 'libre';

export const GOAL_KM = 100; // Meta en Mar del Plata (100 km escalados = 10.000 m)

export interface HighscoreEntry {
  driver: string;
  timeSec: number;
  date: string;
}

export interface TimePreset {
  id: TimeOfDay;
  label: string;
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  fogColor: string;
  fogDensity: number;
  skyTurbidity: number;
  skyRayleigh: number;
  skyMie: number;
  exposure: number;
  night: boolean;
}

export const TIME_PRESETS: Record<TimeOfDay, TimePreset> = {
  mediodia: {
    id: 'mediodia',
    label: 'Mediodía',
    sunPosition: [40, 82, -35],
    sunColor: '#fff8ec',
    sunIntensity: 2.8,
    ambientColor: '#9cc2f5',
    ambientIntensity: 0.85,
    fogColor: '#bdd6ec',
    fogDensity: 0.0014,
    skyTurbidity: 3.2,
    skyRayleigh: 1.0,
    skyMie: 0.004,
    exposure: 1.0,
    night: false,
  },
  atardecer: {
    id: 'atardecer',
    label: 'Atardecer',
    sunPosition: [-85, 11, -75],
    sunColor: '#ff8744',
    sunIntensity: 2.3,
    ambientColor: '#8d6c9f',
    ambientIntensity: 0.6,
    fogColor: '#c9825c',
    fogDensity: 0.0022,
    skyTurbidity: 9.5,
    skyRayleigh: 3.0,
    skyMie: 0.011,
    exposure: 0.94,
    night: false,
  },
  noche: {
    id: 'noche',
    label: 'Noche',
    sunPosition: [-30, -18, -50],
    sunColor: '#486599',
    sunIntensity: 0.25,
    ambientColor: '#182442',
    ambientIntensity: 0.32,
    fogColor: '#060a13',
    fogDensity: 0.0036,
    skyTurbidity: 1,
    skyRayleigh: 0.1,
    skyMie: 0.001,
    exposure: 0.85,
    night: true,
  },
};

export const CAMERA_MODES: CameraMode[] = ['chase', 'interior', 'hood', 'freecam'];

/**
 * Elevación suave y continua de lomas pampeanas a lo largo de la ruta (-Z).
 */
export function getRoadElevation(z: number): number {
  const blend = Math.min(1, Math.max(0, -z / 120));
  return (Math.sin(z * 0.005) * 1.35 + (1 - Math.cos(z * 0.0022)) * 0.85) * blend;
}

/**
 * Curvatura horizontal suave y continua de la Autovía 2 a lo largo de -Z.
 */
export function getRoadCenterX(z: number): number {
  const blend = Math.min(1, Math.max(0, -z / 120));
  return (Math.sin(z * 0.0042) * 28 + Math.sin(z * 0.0017) * 18) * blend;
}

/**
 * Ángulo de orientación (yaw en radianes) tangente a la ruta en dirección -Z.
 */
export function getRoadYaw(z: number): number {
  const eps = 0.5;
  const dxForward = getRoadCenterX(z - eps) - getRoadCenterX(z + eps);
  return Math.atan2(-dxForward, 2 * eps);
}

export interface TrafficColliderBox {
  x: number;
  z: number;
  halfW: number;
  halfL: number;
  speedMs: number;
  dir: 1 | -1;
}

export const trafficRegistry: TrafficColliderBox[] = [];

export interface BuildingColliderBox {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  mesh?: import('three').Mesh;
}

export interface UrbanLandmark {
  x: number;
  z: number;
  label: string;
}

export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  isAvenue: boolean;
}

export const baBuildingRegistry: BuildingColliderBox[] = [];
export const baRoadRegistry: RoadSegment[] = [];

export const BA_YPF_STATIONS: UrbanLandmark[] = [
  { x: -45, z: -180, label: 'YPF 9 de Julio Norte' },
  { x: -60, z: 150, label: 'YPF 9 de Julio Sur' },
];

export const BA_MCDONALDS_STORES: UrbanLandmark[] = [
  { x: -60, z: -60, label: "McDonald's Obelisco" },
  { x: -60, z: 60, label: "McDonald's Microcentro" },
];

export const touchControls = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  handbrake: false,
};

// Telemetría de alta frecuencia (60 FPS) sin re-renders
export const vehicleMotion = {
  position: new THREE.Vector3(2.4, 0, 0),
  quaternion: new THREE.Quaternion(),
  speedMs: 0,
  speedKmh: 0,
  rpm: 850,
  steerAngle: 0,
  gear: '1' as Gear,
  isBraking: false,
  isReversing: false,
  isDrifting: false,
  offRoad: false,
  suspensionCompression: [0, 0, 0, 0] as [number, number, number, number],
};

export interface GameState {
  speedKmh: number;
  rpm: number;
  gear: Gear;
  transmissionMode: TransmissionMode;
  gameMode: GameMode;
  kmTraveled: number;
  fuel: number; // 0..100
  refueling: boolean;
  tripTimeSec: number;
  arrived: boolean;
  paused: boolean;
  started: boolean;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  headlightMode: 0 | 1 | 2;
  muted: boolean;
  radioOn: boolean;
  isDrifting: boolean;
  offRoad: boolean;
  toastMessage: string | null;
  totalOdometerKm: number;
  highscores: HighscoreEntry[];
  resetSignal: number;
  editorUnlocked: boolean;
  editorOpen: boolean;
  maxSpeedKmh: number;
  accelMultiplier: number;
  infiniteFuel: boolean;
  noCollisions: boolean;
  teleportKm: number | null;
}

const initialState: GameState = {
  speedKmh: 0,
  rpm: 850,
  gear: '1',
  transmissionMode: 'auto',
  gameMode: 'libre',
  kmTraveled: 0,
  fuel: 100,
  refueling: false,
  tripTimeSec: 0,
  arrived: false,
  paused: false,
  started: false,
  cameraMode: 'chase',
  timeOfDay: 'mediodia',
  headlightMode: 1,
  muted: false,
  radioOn: false,
  isDrifting: false,
  offRoad: false,
  toastMessage: null,
  totalOdometerKm: 0,
  highscores: [],
  resetSignal: 0,
  editorUnlocked: false,
  editorOpen: false,
  maxSpeedKmh: 170,
  accelMultiplier: 1,
  infiniteFuel: false,
  noCollisions: false,
  teleportKm: null,
};

let state: GameState = { ...initialState };
const listeners = new Set<() => void>();
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  listeners.forEach((l) => l());
}

export const gameStore = {
  getState: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  setState: (partial: Partial<GameState>) => {
    state = { ...state, ...partial };
    emit();
  },
  showToast: (msg: string, durationMs = 3200) => {
    if (toastTimer) clearTimeout(toastTimer);
    state = { ...state, toastMessage: msg };
    emit();
    toastTimer = setTimeout(() => {
      state = { ...state, toastMessage: null };
      emit();
    }, durationMs);
  },
  startGame: () => {
    state = { ...state, started: true, paused: false };
    emit();
  },
  togglePause: () => {
    if (!state.started) return;
    state = { ...state, paused: !state.paused };
    emit();
  },
  cycleCamera: () => {
    const idx = CAMERA_MODES.indexOf(state.cameraMode);
    const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    state = { ...state, cameraMode: next };
    emit();
  },
  setCameraMode: (cameraMode: CameraMode) => {
    state = { ...state, cameraMode };
    emit();
  },
  setTimeOfDay: (timeOfDay: TimeOfDay) => {
    const preset = TIME_PRESETS[timeOfDay];
    state = {
      ...state,
      timeOfDay,
      headlightMode: preset.night && state.headlightMode === 0 ? 2 : state.headlightMode,
    };
    emit();
  },
  cycleHeadlights: () => {
    const next = ((state.headlightMode + 1) % 3) as 0 | 1 | 2;
    state = { ...state, headlightMode: next };
    emit();
  },
  toggleMute: () => {
    state = { ...state, muted: !state.muted };
    emit();
  },
  toggleRadio: () => {
    state = { ...state, radioOn: !state.radioOn };
    emit();
  },
  toggleTransmission: () => {
    state = {
      ...state,
      transmissionMode: state.transmissionMode === 'auto' ? 'manual' : 'auto',
    };
    emit();
  },
  setGameMode: (gameMode: GameMode) => {
    state = {
      ...state,
      gameMode,
      kmTraveled: 0,
      arrived: false,
      paused: false,
      fuel: 100,
      resetSignal: state.resetSignal + 1,
    };
    emit();
  },
  unlockEditor: (pin: string) => {
    if (pin.trim() === '2904') {
      state = { ...state, editorUnlocked: true, editorOpen: true, noCollisions: true };
      emit();
      return true;
    }
    return false;
  },
  toggleNoCollisions: () => {
    state = { ...state, noCollisions: !state.noCollisions };
    emit();
  },
  toggleEditorPanel: () => {
    state = { ...state, editorOpen: !state.editorOpen };
    emit();
  },
  setMaxSpeedKmh: (kmh: number) => {
    const clamped = Math.max(60, Math.min(2000, Math.round(kmh)));
    state = { ...state, maxSpeedKmh: clamped };
    emit();
  },
  setAccelMultiplier: (mult: number) => {
    const clamped = Math.max(0.5, Math.min(10, Number(mult.toFixed(1))));
    state = { ...state, accelMultiplier: clamped };
    emit();
  },
  toggleInfiniteFuel: () => {
    state = { ...state, infiniteFuel: !state.infiniteFuel };
    emit();
  },
  teleportToKm: (km: number) => {
    const clamped = Math.max(0, Math.min(GOAL_KM, km));
    state = { ...state, teleportKm: clamped, arrived: false };
    emit();
  },
  triggerReset: () => {
    state = {
      ...state,
      kmTraveled: 0,
      fuel: 100,
      refueling: false,
      tripTimeSec: 0,
      arrived: false,
      paused: false,
      started: true,
      resetSignal: state.resetSignal + 1,
    };
    emit();
  },
};

export function useGameStore(): GameState;
export function useGameStore<T>(selector: (s: GameState) => T): T;
export function useGameStore<T>(selector?: (s: GameState) => T) {
  const sel = selector ?? ((s: GameState) => s as unknown as T);
  return useSyncExternalStore(
    gameStore.subscribe,
    () => sel(gameStore.getState()),
    () => sel(gameStore.getState())
  );
}
