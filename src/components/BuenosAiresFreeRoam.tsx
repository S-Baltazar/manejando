import React, { Suspense, useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  BA_MCDONALDS_STORES,
  BA_YPF_STATIONS,
  baBuildingRegistry,
  baRoadRegistry,
  type BuildingColliderBox,
  type RoadSegment,
  useGameStore,
} from '../state/gameStore';
import { getUrbanAsphaltPBR } from '../utils/textures';
import { McDonalds3D, YpfStation3D } from './RoadsideStructures';

const BA_OSM_URL = '/models/buenos_aires_osm.glb';
const DRACO_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

useGLTF.preload(BA_OSM_URL, DRACO_URL);

function applyWorldPlanarUVs(geo: THREE.BufferGeometry, matrixWorld: THREE.Matrix4, scale = 0.14) {
  const pos = geo.attributes.position;
  if (!pos) return;
  const uvs = new Float32Array(pos.count * 2);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(matrixWorld);
    uvs[i * 2] = v.x * scale;
    uvs[i * 2 + 1] = v.z * scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
}

function BuenosAiresOSMModel() {
  const { scene } = useGLTF(BA_OSM_URL, DRACO_URL);
  const asphalt = useMemo(() => getUrbanAsphaltPBR(1, 1), []);

  const roadMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: asphalt.map,
        normalMap: asphalt.normalMap,
        roughnessMap: asphalt.roughnessMap,
        roughness: 0.86,
        metalness: 0.04,
      }),
    [asphalt]
  );

  const sidewalkMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#9ca3af',
        normalMap: asphalt.normalMap,
        normalScale: new THREE.Vector2(0.25, 0.25),
        roughness: 0.92,
        metalness: 0.02,
      }),
    [asphalt]
  );

  const borderMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#6b7280',
        roughness: 0.88,
        metalness: 0.04,
      }),
    []
  );

  const { cloned, colliders, roads } = useMemo(() => {
    const copy = scene.clone(true);
    const boxes: BuildingColliderBox[] = [];
    const roadSegs: RoadSegment[] = [];
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    const tmpV = new THREE.Vector3();

    const mapStreetMaterial = (mat: THREE.Material): THREE.Material => {
      const mName = mat.name.toLowerCase();
      if (mName.includes('sidewalk')) return sidewalkMaterial;
      if (mName.includes('border') || mName.includes('curb')) return borderMaterial;
      return roadMaterial;
    };

    copy.updateMatrixWorld(true);
    copy.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        box.setFromObject(mesh);
        box.getSize(size);
        box.getCenter(center);

        const n = mesh.name.toLowerCase();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const hasBuildingMat = mats.some((m) => m?.name?.startsWith('BA_'));
        const hasProceduralRoadMat = mats.some((m) => {
          const mn = m?.name?.toLowerCase() ?? '';
          return mn === 'road' || mn === 'sidewalk' || mn === 'borders';
        });

        const isPark = n.includes('forest') || n.includes('park') || n.includes('grass');
        const isRoad =
          !hasBuildingMat &&
          !isPark &&
          (hasProceduralRoadMat ||
            size.y < 1.2 ||
            n.includes('avenida') ||
            n.includes('calle') ||
            n.includes('pasaje') ||
            n.includes('road') ||
            n.includes('highway') ||
            n.includes('street'));

        if (isRoad) {
          // Extraer segmentos aproximados de la calle para el minimapa antes de clonar
          const posAttr = mesh.geometry.attributes.position;
          if (posAttr && posAttr.count >= 2) {
            const isAvenue = n.includes('trunk') || n.includes('primary') || n.includes('avenida');
            const step = Math.max(4, Math.floor(posAttr.count / 10));
            let prevX = 0;
            let prevZ = 0;
            let hasPrev = false;
            for (let i = 0; i < posAttr.count; i += step) {
              tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
              if (hasPrev) {
                const dist = Math.hypot(tmpV.x - prevX, tmpV.z - prevZ);
                if (dist > 2 && dist < 120) {
                  roadSegs.push({ x1: prevX, z1: prevZ, x2: tmpV.x, z2: tmpV.z, isAvenue });
                }
              }
              prevX = tmpV.x;
              prevZ = tmpV.z;
              hasPrev = true;
            }
          }

          mesh.geometry = mesh.geometry.clone();
          applyWorldPlanarUVs(mesh.geometry, mesh.matrixWorld, 0.14);
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => (m ? mapStreetMaterial(m) : roadMaterial));
          } else if (mesh.material) {
            mesh.material = mapStreetMaterial(mesh.material);
          } else {
            mesh.material = roadMaterial;
          }
          mesh.position.y += 0.015;
          mesh.castShadow = false;
        } else if (size.y > 3.5 && size.x < 320 && size.z < 320) {
          // Registrar edificios/monumentos con referencia a su malla para colisión exacta por raycast
          boxes.push({
            x: center.x,
            z: center.z,
            halfW: size.x * 0.5,
            halfD: size.z * 0.5,
            mesh,
          });
        }
      }
    });

    return { cloned: copy, colliders: boxes, roads: roadSegs };
  }, [scene, roadMaterial, sidewalkMaterial, borderMaterial]);

  useEffect(() => {
    baBuildingRegistry.length = 0;
    baBuildingRegistry.push(...colliders);
    baRoadRegistry.length = 0;
    baRoadRegistry.push(...roads);
    return () => {
      baBuildingRegistry.length = 0;
      baRoadRegistry.length = 0;
    };
  }, [colliders, roads]);

  return <primitive object={cloned} />;
}

/**
 * Ciudad de Buenos Aires real generada con blosm (OpenStreetMap) en Blender 5.3
 * con asfalto procedural PBR en todas las calles transitables.
 */
export default function BuenosAiresFreeRoam() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const isNight = timeOfDay === 'noche';

  return (
    <group>
      {/* Suelo urbano base (veredas) debajo de las calles blosm */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[4200, 4200]} />
        <meshStandardMaterial color="#4b5563" roughness={0.94} />
      </mesh>

      <Suspense fallback={null}>
        <BuenosAiresOSMModel />
        {BA_YPF_STATIONS.map((ypf) => (
          <YpfStation3D key={ypf.label} position={[ypf.x, 0, ypf.z]} />
        ))}
        {BA_MCDONALDS_STORES.map((mc) => (
          <McDonalds3D key={mc.label} position={[mc.x, 0, mc.z]} />
        ))}
      </Suspense>

      {isNight && (
        <pointLight position={[0, 28, 0]} color="#fde68a" intensity={24} distance={140} />
      )}
    </group>
  );
}
