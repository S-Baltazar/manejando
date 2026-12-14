import React, { Component, Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, Sky, Stars } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import TaunusCar from './TaunusCar';
import ArgentineRoad from './ArgentineRoad';
import Traffic from './Traffic';
import BuenosAiresFreeRoam from './BuenosAiresFreeRoam';
import { TIME_PRESETS, useGameStore, vehicleMotion } from '../state/gameStore';

function LightingAndAtmosphere() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const preset = TIME_PRESETS[timeOfDay];
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const targetObj = useRef(new THREE.Object3D());

  useFrame(() => {
    const pz = vehicleMotion.position.z;
    if (dirLightRef.current) {
      dirLightRef.current.position.set(
        preset.sunPosition[0],
        preset.sunPosition[1],
        pz + preset.sunPosition[2]
      );
      targetObj.current.position.set(0, 0, pz);
      dirLightRef.current.target = targetObj.current;
    }
  });

  return (
    <>
      <color attach="background" args={[preset.fogColor]} />
      <fogExp2 attach="fog" args={[preset.fogColor, preset.fogDensity]} />

      <hemisphereLight
        args={[
          preset.ambientColor,
          preset.night ? '#111827' : '#3f3a30',
          preset.ambientIntensity * 1.15,
        ]}
      />
      <directionalLight
        ref={dirLightRef}
        position={preset.sunPosition}
        color={preset.sunColor}
        intensity={preset.sunIntensity}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={240}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-bias={-0.0004}
      />
      <primitive object={targetObj.current} />

      {!preset.night ? (
        <Sky
          distance={450000}
          sunPosition={preset.sunPosition}
          turbidity={preset.skyTurbidity}
          rayleigh={preset.skyRayleigh}
          mieCoefficient={preset.skyMie}
          mieDirectionalG={0.82}
        />
      ) : (
        <Stars radius={260} depth={60} count={2600} factor={4} saturation={0} fade speed={0.3} />
      )}

      <Environment key={timeOfDay} resolution={256} frames={1}>
        <color attach="background" args={[preset.night ? '#0f172a' : '#8cb3d9']} />
        <Lightformer
          form="ring"
          intensity={preset.night ? 0.6 : 3.0}
          color={preset.sunColor}
          position={[0, 18, -12]}
          scale={[45, 45, 1]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={preset.night ? 0.35 : 1.5}
          color={preset.ambientColor}
          position={[0, 20, 0]}
          scale={[60, 60, 1]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={preset.night ? 0.15 : 0.85}
          color="#5c5346"
          position={[0, -10, 0]}
          scale={[60, 60, 1]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
    </>
  );
}

class CanvasErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-slate-950 text-center text-slate-200 p-6">
          <div className="border border-slate-800 bg-slate-900/80 p-6 max-w-md">
            <h2 className="text-lg font-medium text-white">Error al inicializar WebGL</h2>
            <p className="mt-2 text-xs text-slate-400">
              Recargá la página para reiniciar el motor 3D.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 cursor-pointer border border-slate-600 px-4 py-1.5 text-xs uppercase tracking-wider hover:bg-white hover:text-slate-950"
            >
              Recargar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function Scene() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const gameMode = useGameStore((s) => s.gameMode);
  const preset = TIME_PRESETS[timeOfDay];

  return (
    <CanvasErrorBoundary>
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={[1, 2]}
        camera={{ position: [2.4, 2.5, 6.2], fov: 58, near: 0.3, far: 1200 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: preset.exposure,
        }}
        className="h-full w-full"
      >
        <Suspense fallback={null}>
          <LightingAndAtmosphere />

          <Physics gravity={[0, -9.81, 0]}>
            {gameMode === 'ruta2' ? (
              <>
                <ArgentineRoad />
                <Traffic />
              </>
            ) : (
              <BuenosAiresFreeRoam />
            )}
            <TaunusCar />
          </Physics>
        </Suspense>
      </Canvas>
    </CanvasErrorBoundary>
  );
}
