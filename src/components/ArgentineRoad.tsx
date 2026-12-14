import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import {
  getAsphaltPBR,
  getDirtGravelPBR,
  getRoadSignTexture,
} from '../utils/textures';
import { GOAL_KM, getRoadCenterX, getRoadElevation, getRoadYaw, vehicleMotion } from '../state/gameStore';
import RoadsideChunkProps from './RoadsideStructures';

const CHUNK_LENGTH = 100;
const CHUNK_SLOTS = 7;

const TREE_GLB_URL = '/models/tree.glb';
const MOUNTAINS_GLB_URL = '/models/mountains.glb';
const GRASS_GLB_URL = '/models/grass_tuft.glb';
const BEACH_GLB_URL = '/models/coastal_beach.glb';

useGLTF.preload(TREE_GLB_URL);
useGLTF.preload(MOUNTAINS_GLB_URL);
useGLTF.preload(GRASS_GLB_URL);
useGLTF.preload(BEACH_GLB_URL);
useTexture.preload('/textures/sand_albedo.png');
useTexture.preload('/textures/sand_normal.png');
useTexture.preload('/textures/sand_roughness.png');

function CoastalBeach3D({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const { scene } = useGLTF(BEACH_GLB_URL);
  const cloned = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={cloned} position={position} rotation={[0, rotationY, 0]} />;
}

function CoastalSandMaterial() {
  const [map, normalMap, roughnessMap] = useTexture([
    '/textures/sand_albedo.png',
    '/textures/sand_normal.png',
    '/textures/sand_roughness.png',
  ]);
  useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    [map, normalMap, roughnessMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(36, 20);
      t.anisotropy = 8;
      t.needsUpdate = true;
    });
  }, [map, normalMap, roughnessMap]);

  return (
    <meshStandardMaterial
      map={map}
      normalMap={normalMap}
      roughnessMap={roughnessMap}
      color="#f5e3c3"
      roughness={0.94}
    />
  );
}

function createElevatedPlane(width: number, length: number, zCenter: number, segsZ = 24) {
  const geo = new THREE.PlaneGeometry(width, length, 1, segsZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const localZ = pos.getZ(i);
    const worldZ = zCenter + localZ;
    pos.setX(i, pos.getX(i) + getRoadCenterX(worldZ));
    pos.setY(i, getRoadElevation(worldZ));
  }
  geo.computeVertexNormals();
  return geo;
}

function createGuardrailGeo(offsetX: number, length: number, zCenter: number, zOffset = 0, segsZ = 24) {
  const geo = new THREE.BoxGeometry(0.1, 0.22, length, 1, 1, segsZ);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const localZ = pos.getZ(i) + zOffset;
    const worldZ = zCenter + localZ;
    pos.setX(i, pos.getX(i) + offsetX + getRoadCenterX(worldZ));
    pos.setY(i, pos.getY(i) + getRoadElevation(worldZ) + 0.55);
    pos.setZ(i, localZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function InstancedBlenderGrass({ chunkIndex, zCenter }: { chunkIndex: number; zCenter: number }) {
  const { scene } = useGLTF(GRASS_GLB_URL);
  const grassCount = 45;

  const { geometry, material } = useMemo(() => {
    let geo: THREE.BufferGeometry | null = null;
    let mat: THREE.Material | null = null;
    scene.traverse((obj) => {
      if (!geo && (obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        geo = m.geometry;
        const srcMat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (srcMat) {
          srcMat.side = THREE.DoubleSide;
          srcMat.transparent = false;
          srcMat.alphaTest = 0.35;
          srcMat.depthWrite = true;
          if ('metalness' in srcMat) (srcMat as THREE.MeshStandardMaterial).metalness = 0;
          if ('roughness' in srcMat) (srcMat as THREE.MeshStandardMaterial).roughness = 0.88;
          srcMat.needsUpdate = true;
          mat = srcMat;
        }
      }
    });
    return {
      geometry: geo ?? new THREE.ConeGeometry(0.3, 0.6, 5),
      material: mat ?? new THREE.MeshStandardMaterial({ color: '#4d6130', roughness: 0.92 }),
    };
  }, [scene]);

  const grassRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (!grassRef.current) return;
    for (let i = 0; i < grassCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const seed = Math.abs(Math.sin((chunkIndex * 97 + i) * 12.9898));
      const z = (i / grassCount - 0.5) * CHUNK_LENGTH;
      const worldZ = zCenter + z;
      const x = getRoadCenterX(worldZ) + side * (9.6 + seed * 32);
      const y = getRoadElevation(worldZ);
      const sc = 0.65 + seed * 0.65;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, seed * Math.PI * 2, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      grassRef.current.setMatrixAt(i, dummy.matrix);
    }
    grassRef.current.instanceMatrix.needsUpdate = true;
  }, [chunkIndex, zCenter]);

  return <instancedMesh ref={grassRef} args={[geometry, material, grassCount]} />;
}

function InstancedBlenderKitTrees({ chunkIndex, zCenter }: { chunkIndex: number; zCenter: number }) {
  const { scene } = useGLTF(TREE_GLB_URL);
  const treeCount = 14;

  const treeMeshes = useMemo(() => {
    const list: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }> = [];
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        list.push({ geometry: m.geometry, material: mat });
      }
    });
    return list;
  }, [scene]);

  const instRefs = useRef<(THREE.InstancedMesh | null)[]>([]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    for (let mIdx = 0; mIdx < treeMeshes.length; mIdx++) {
      const im = instRefs.current[mIdx];
      if (!im) continue;
      for (let i = 0; i < treeCount; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const seed = Math.abs(Math.sin((chunkIndex * 31 + i) * 78.233));
        const z = (i / treeCount - 0.5) * CHUNK_LENGTH;
        const worldZ = zCenter + z;
        const x = getRoadCenterX(worldZ) + side * (16 + seed * 26);
        const y = getRoadElevation(worldZ);
        const sc = 1.15 + seed * 0.85;

        dummy.position.set(x, y, z);
        dummy.rotation.set(0, seed * Math.PI * 2, 0);
        dummy.scale.set(sc, sc * (0.9 + (i % 3) * 0.14), sc);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    }
  }, [chunkIndex, zCenter, treeMeshes]);

  return (
    <>
      {treeMeshes.map((tm, idx) => (
        <instancedMesh
          key={idx}
          ref={(el) => {
            instRefs.current[idx] = el;
          }}
          args={[tm.geometry, tm.material, treeCount]}
          castShadow
          receiveShadow
        />
      ))}
    </>
  );
}

function RoadSign({
  position,
  rotationY = 0,
  kind,
  kmNumber = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
  kind: 'rn2' | 'max110' | 'noadelantar' | 'km';
  kmNumber?: number;
}) {
  const tex = useMemo(() => getRoadSignTexture(kind, kmNumber), [kind, kmNumber]);
  const isMojon = kind === 'km';

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {isMojon ? (
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[0.38, 1.1, 0.14]} />
          <meshStandardMaterial map={tex} roughness={0.6} />
        </mesh>
      ) : (
        <>
          <mesh position={[0, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 3.0, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.4} />
          </mesh>
          <mesh position={[0, 2.55, 0.05]} castShadow>
            <boxGeometry args={[0.92, 0.92, 0.04]} />
            <meshStandardMaterial map={tex} roughness={0.45} />
          </mesh>
        </>
      )}
    </group>
  );
}

function RoadChunk({ chunkIndex }: { chunkIndex: number }) {
  const zCenter = -chunkIndex * CHUNK_LENGTH;
  const asphalt = useMemo(() => getAsphaltPBR(1, 10), []);
  const dirt = useMemo(() => getDirtGravelPBR(36, 20), []);

  const hasYpfAccess = chunkIndex % 4 === 1;
  const hasMcAccess = chunkIndex % 4 === 2;

  const { dirtGeo, roadGeo, guardrailGeos } = useMemo(() => {
    const d = createElevatedPlane(180, CHUNK_LENGTH, zCenter, 24);
    const r = createElevatedPlane(9.6, CHUNK_LENGTH, zCenter, 24);
    const rails: THREE.BufferGeometry[] = [];
    [-8.8, 8.8].forEach((x) => {
      const hasAccess = (x > 0 && hasYpfAccess) || (x < 0 && hasMcAccess);
      if (!hasAccess) {
        rails.push(createGuardrailGeo(x, CHUNK_LENGTH, zCenter, 0, 24));
      } else {
        rails.push(createGuardrailGeo(x, 32, zCenter, -34, 8));
        rails.push(createGuardrailGeo(x, 32, zCenter, 34, 8));
      }
    });
    return { dirtGeo: d, roadGeo: r, guardrailGeos: rails };
  }, [zCenter, hasYpfAccess, hasMcAccess]);

  const fencePostRef = useRef<THREE.InstancedMesh>(null);
  const fenceCount = 26;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (fencePostRef.current) {
      let idx = 0;
      for (let i = 0; i < fenceCount / 2; i++) {
        const z = -CHUNK_LENGTH / 2 + i * (CHUNK_LENGTH / (fenceCount / 2));
        const worldZ = zCenter + z;
        const cx = getRoadCenterX(worldZ);
        const y = getRoadElevation(worldZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);

        dummy.position.set(cx - 12.5, y + 0.7, z);
        dummy.updateMatrix();
        fencePostRef.current.setMatrixAt(idx++, dummy.matrix);

        dummy.position.set(cx + 12.5, y + 0.7, z);
        dummy.updateMatrix();
        fencePostRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      fencePostRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [chunkIndex, zCenter]);

  const signType =
    chunkIndex % 3 === 0 ? 'rn2' : chunkIndex % 3 === 1 ? 'max110' : 'noadelantar';
  const chunkY = getRoadElevation(zCenter);
  const chunkX = getRoadCenterX(zCenter);
  const chunkYaw = getRoadYaw(zCenter);
  const isCoastal = chunkIndex >= GOAL_KM - 30;
  const isSandDuneZone = chunkIndex >= 40 && !isCoastal;

  return (
    <group position={[0, 0, zCenter]}>
      <mesh geometry={dirtGeo} position={[0, -0.02, 0]} receiveShadow>
        {isCoastal ? (
          <Suspense
            fallback={
              <meshStandardMaterial
                map={dirt.map}
                normalMap={dirt.normalMap}
                roughnessMap={dirt.roughnessMap}
                roughness={0.95}
              />
            }
          >
            <CoastalSandMaterial />
          </Suspense>
        ) : (
          <meshStandardMaterial
            map={dirt.map}
            normalMap={dirt.normalMap}
            roughnessMap={dirt.roughnessMap}
            roughness={0.95}
          />
        )}
      </mesh>

      <mesh geometry={roadGeo} position={[0, 0.005, 0]} receiveShadow>
        <meshStandardMaterial
          map={asphalt.map}
          normalMap={asphalt.normalMap}
          roughnessMap={asphalt.roughnessMap}
          roughness={0.86}
          metalness={0.04}
        />
      </mesh>

      {/* Océano Atlántico, médanos 3D y playa de BlendSwap al acercarse a Mar del Plata */}
      {isCoastal && (
        <>
          <mesh position={[chunkX + 95, chunkY - 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[140, CHUNK_LENGTH]} />
            <meshStandardMaterial color="#0b4f6c" roughness={0.18} metalness={0.45} />
          </mesh>
          <Suspense fallback={null}>
            <CoastalBeach3D position={[chunkX + 26, chunkY - 0.12, 0]} rotationY={chunkYaw} />
          </Suspense>
        </>
      )}
      {isSandDuneZone && (
        <mesh position={[chunkX + 36, chunkY - 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[52, CHUNK_LENGTH]} />
          <Suspense fallback={<meshStandardMaterial color="#dfc79f" roughness={0.95} />}>
            <CoastalSandMaterial />
          </Suspense>
        </mesh>
      )}

      {guardrailGeos.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.35} />
        </mesh>
      ))}

      <Suspense fallback={null}>
        <InstancedBlenderGrass chunkIndex={chunkIndex} zCenter={zCenter} />
      </Suspense>

      <instancedMesh ref={fencePostRef} args={[undefined, undefined, fenceCount]}>
        <cylinderGeometry args={[0.07, 0.09, 1.45, 6]} />
        <meshStandardMaterial color="#4a3525" roughness={0.95} />
      </instancedMesh>

      <Suspense fallback={null}>
        <InstancedBlenderKitTrees chunkIndex={chunkIndex} zCenter={zCenter} />
      </Suspense>

      <RoadSign
        position={[getRoadCenterX(zCenter - 15) + 6.6, getRoadElevation(zCenter - 15), -15]}
        rotationY={getRoadYaw(zCenter - 15)}
        kind={signType}
      />
      <RoadSign
        position={[getRoadCenterX(zCenter + 20) + 5.6, getRoadElevation(zCenter + 20), 20]}
        rotationY={getRoadYaw(zCenter + 20)}
        kind="km"
        kmNumber={Math.max(1, chunkIndex + 1)}
      />

      <group position={[chunkX, chunkY, 0]} rotation={[0, chunkYaw, 0]}>
        <RoadsideChunkProps chunkIndex={chunkIndex} />
      </group>
    </group>
  );
}

function DistantMountains() {
  const { scene } = useGLTF(MOUNTAINS_GLB_URL);
  const cloned = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={cloned} />;
}

export default function ArgentineRoad() {
  const [baseChunk, setBaseChunk] = useState(0);
  const horizonRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const currentChunk = Math.max(0, Math.floor(-vehicleMotion.position.z / CHUNK_LENGTH));
    if (currentChunk !== baseChunk) {
      setBaseChunk(currentChunk);
    }
    if (horizonRef.current) {
      const hz = vehicleMotion.position.z - 420;
      horizonRef.current.position.x = getRoadCenterX(hz);
      horizonRef.current.position.z = hz;
    }
  });

  const chunks = useMemo(() => {
    const arr: number[] = [];
    for (let i = -1; i < CHUNK_SLOTS - 1; i++) {
      const idx = baseChunk + i;
      if (idx >= 0) arr.push(idx);
    }
    return arr;
  }, [baseChunk]);

  return (
    <group>
      {chunks.map((idx) => (
        <RoadChunk key={idx} chunkIndex={idx} />
      ))}

      <group ref={horizonRef} position={[0, 0, -420]}>
        <Suspense fallback={null}>
          <DistantMountains />
        </Suspense>
      </group>
    </group>
  );
}
