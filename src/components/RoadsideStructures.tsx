import React, { Suspense, useMemo } from 'react';
import { useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';

const CONCRETE_BUILDING_URL = '/models/concrete_building.glb';
const CHALET_MARDEL_URL = '/models/chalet_mardel.glb';
const APARTMENT_BUILDING_URL = '/models/apartment_building.glb';
const SUBURBAN_HOUSE_URL = '/models/suburban_house.glb';
const CITY_STREET_URL = '/models/city_street_buildings.glb';
const DRACO_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

useGLTF.preload(CONCRETE_BUILDING_URL);
useGLTF.preload(CHALET_MARDEL_URL);
useGLTF.preload(APARTMENT_BUILDING_URL);
useGLTF.preload(SUBURBAN_HOUSE_URL);
useGLTF.preload(CITY_STREET_URL, DRACO_URL);

function useSRGBTexture(url: string) {
  const tex = useTexture(url);
  useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
  }, [tex]);
  return tex;
}

function Building3D({
  position,
  side,
  width,
  height,
  depth,
  facadeUrl,
  wallColor = '#334155',
  roofColor = '#1e293b',
  padDepth = 8.5,
}: {
  position: [number, number, number];
  side: 'left' | 'right';
  width: number;
  height: number;
  depth: number;
  facadeUrl: string;
  wallColor?: string;
  roofColor?: string;
  padDepth?: number;
}) {
  const tex = useSRGBTexture(facadeUrl);
  const rotY = side === 'right' ? -Math.PI / 2 : Math.PI / 2;

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Playón de hormigón hacia la ruta */}
      <mesh position={[0, 0.015, depth / 2 + padDepth / 2 - 0.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width + 6, padDepth]} />
        <meshStandardMaterial color="#3b364f" roughness={0.9} />
      </mesh>

      {/* Volumen 3D del edificio */}
      <mesh position={[0, height / 2, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color={wallColor} roughness={0.85} />
      </mesh>

      {/* Techo */}
      <mesh position={[0, height + 0.14, 0.35]} castShadow>
        <boxGeometry args={[width + 0.8, 0.28, depth + 1.1]} />
        <meshStandardMaterial color={roofColor} roughness={0.6} />
      </mesh>

      {/* Fachada frontal orientada hacia la ruta */}
      <mesh position={[0, height / 2, depth / 2 + 0.02]} castShadow receiveShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial map={tex} roughness={0.65} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Totem3D({
  position,
  width,
  height,
  url,
}: {
  position: [number, number, number];
  width: number;
  height: number;
  url: string;
}) {
  const tex = useSRGBTexture(url);
  return (
    <group position={position}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[width * 0.65, 0.24, 0.55]} />
        <meshStandardMaterial color="#64748b" roughness={0.85} />
      </mesh>
      <mesh position={[0, height / 2 + 0.1, 0.04]} castShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial map={tex} transparent alphaTest={0.38} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, height / 2 + 0.1, -0.04]} rotation={[0, Math.PI, 0]} castShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial map={tex} transparent alphaTest={0.38} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * Estación YPF completa con tienda Full, marquesina, tótem, islas de surtidores 3D
 * y camino asfaltado de entrada/salida desde la ruta principal.
 */
export function YpfStation3D({ position }: { position: [number, number, number] }) {
  const canopyTex = useSRGBTexture('/textures/props/ypf_canopy.png');
  const pumpsTex = useSRGBTexture('/textures/props/ypf_pumps_island.png');

  return (
    <group>
      {/* Camino de acceso asfaltado (entrada desde la ruta, playa de maniobra y salida) */}
      <mesh position={[11.2, 0.012, position[2]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[13.5, 34]} />
        <meshStandardMaterial color="#2a2c31" roughness={0.86} />
      </mesh>
      {/* Líneas amarillas guía de acceso */}
      {[-14, 14].map((dz, idx) => (
        <mesh key={idx} position={[10.5, 0.018, position[2] + dz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[11.5, 0.22]} />
          <meshStandardMaterial color="#facc15" roughness={0.6} />
        </mesh>
      ))}

      {/* Edificio YPF Full */}
      <Building3D
        position={position}
        side="right"
        width={14.5}
        height={3.4}
        depth={6.0}
        facadeUrl="/textures/props/ypf_full.png"
        wallColor="#cbd5e1"
        roofColor="#0c4a6e"
        padDepth={10.5}
      />

      {/* Marquesina YPF y 2 islas de surtidores de referencias/ */}
      <group position={position} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 4.4, 7.2]} castShadow>
          <boxGeometry args={[15.4, 1.05, 6.2]} />
          <meshStandardMaterial color="#0c4a6e" roughness={0.4} />
        </mesh>
        <mesh position={[0, 4.4, 10.33]}>
          <planeGeometry args={[15.0, 1.0]} />
          <meshStandardMaterial map={canopyTex} roughness={0.45} />
        </mesh>
        {[-5.4, 5.4].map((cx, i) => (
          <mesh key={i} position={[cx, 2.2, 7.2]} castShadow>
            <boxGeometry args={[0.42, 4.4, 0.42]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
          </mesh>
        ))}

        {/* 2 Islas con surtidores YPF Infinia/Super de referencias */}
        {[-3.4, 3.4].map((ix, i) => (
          <group key={i} position={[ix, 0, 7.2]}>
            {/* Cordón hormigón isla */}
            <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.35, 0.2, 4.4]} />
              <meshStandardMaterial color="#64748b" roughness={0.88} />
            </mesh>
            {/* Surtidores 3D doble cara */}
            <mesh position={[0, 1.35, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
              <planeGeometry args={[4.4, 2.5]} />
              <meshStandardMaterial
                map={pumpsTex}
                transparent
                alphaTest={0.35}
                roughness={0.5}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Tótem de precios YPF al costado del acceso */}
      <Totem3D position={[position[0] - 7.6, 0, position[2] + 15.5]} width={2.4} height={4.9} url="/textures/props/ypf_totem.png" />
    </group>
  );
}

/**
 * Local McDonald's 24 Horas con estructura 3D, tótem y acceso asfaltado desde la ruta.
 */
export function McDonalds3D({ position }: { position: [number, number, number] }) {
  const signTex = useSRGBTexture('/textures/props/mcdonalds_sign.png');

  return (
    <group>
      {/* Camino de acceso asfaltado izquierdo */}
      <mesh position={[position[0] + 7.6, 0.012, position[2]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[13.5, 30]} />
        <meshStandardMaterial color="#2a2c31" roughness={0.86} />
      </mesh>

      <Building3D
        position={position}
        side="left"
        width={13.2}
        height={3.8}
        depth={6.8}
        facadeUrl="/textures/props/mcdonalds_store.png"
        wallColor="#44403c"
        roofColor="#292524"
        padDepth={8.5}
      />

      <group position={position} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 4.95, 3.3]} castShadow>
          <boxGeometry args={[13.4, 2.2, 0.6]} />
          <meshStandardMaterial color="#292524" roughness={0.6} />
        </mesh>
        <mesh position={[0, 4.95, 3.62]}>
          <planeGeometry args={[13.2, 2.15]} />
          <meshStandardMaterial map={signTex} roughness={0.45} />
        </mesh>
      </group>

      <Totem3D position={[position[0] + 7.6, 0, position[2] + 14.0]} width={2.5} height={6.4} url="/textures/props/mcdonalds_totem.png" />
    </group>
  );
}

function GlbStructure3D({
  url,
  position,
  rotationY = 0,
  scale = 1,
}: {
  url: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}) {
  const { scene } = useGLTF(url, DRACO_URL);
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return c;
  }, [scene]);

  return (
    <primitive
      object={cloned}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={[scale, scale, scale]}
    />
  );
}

export default function RoadsideChunkProps({ chunkIndex }: { chunkIndex: number }) {
  const slot = chunkIndex % 4;
  const isCoastal = chunkIndex >= 40;
  const isCityHub =
    chunkIndex === 0 ||
    chunkIndex === 25 ||
    chunkIndex === 55 ||
    chunkIndex === 80 ||
    chunkIndex >= 98;

  if (isCityHub) {
    return (
      <Suspense fallback={null}>
        <GlbStructure3D url={CITY_STREET_URL} position={[0, 0, -28]} scale={1.15} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={null}>
      {slot === 1 && (
        <>
          <YpfStation3D position={[18.8, 0, 0]} />
          <GlbStructure3D
            url={isCoastal ? CHALET_MARDEL_URL : SUBURBAN_HOUSE_URL}
            position={[-16.5, 0, -24]}
            rotationY={Math.PI / 2}
          />
        </>
      )}
      {slot === 2 && (
        <>
          <McDonalds3D position={[-18.8, 0, 0]} />
          <GlbStructure3D
            url={isCoastal ? APARTMENT_BUILDING_URL : CHALET_MARDEL_URL}
            position={[17.5, 0, -20]}
            rotationY={-Math.PI / 2}
          />
        </>
      )}
      {slot === 0 && (
        <>
          <GlbStructure3D url={CONCRETE_BUILDING_URL} position={[-17.5, 0, -18]} rotationY={Math.PI / 2} scale={1.1} />
          <GlbStructure3D url={CHALET_MARDEL_URL} position={[16.5, 0, -28]} rotationY={-Math.PI / 2} />
          <GlbStructure3D
            url={chunkIndex === 0 || isCoastal ? APARTMENT_BUILDING_URL : SUBURBAN_HOUSE_URL}
            position={[18.5, 0, -45]}
            rotationY={-Math.PI / 2}
          />
          {chunkIndex === 0 && (
            <GlbStructure3D url={SUBURBAN_HOUSE_URL} position={[-16.5, 0, -42]} rotationY={Math.PI / 2} />
          )}
        </>
      )}
      {slot === 3 && (
        <>
          <GlbStructure3D url={CONCRETE_BUILDING_URL} position={[17.5, 0, -16]} rotationY={-Math.PI / 2} scale={1.1} />
          <GlbStructure3D url={SUBURBAN_HOUSE_URL} position={[-16.5, 0, -22]} rotationY={Math.PI / 2} />
          <GlbStructure3D url={APARTMENT_BUILDING_URL} position={[-18.5, 0, -42]} rotationY={Math.PI / 2} />
        </>
      )}
    </Suspense>
  );
}
