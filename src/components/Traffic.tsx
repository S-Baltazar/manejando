import React, { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import {
  getRoadCenterX,
  getRoadElevation,
  getRoadYaw,
  trafficRegistry,
  useGameStore,
  vehicleMotion,
} from '../state/gameStore';

type TrafficModelType = 'rs6' | 'veloster' | 'bmw5' | 'raptor' | 'supra';
type LaneId = 'carril_ida' | 'carril_vuelta';

const MODEL_URLS: Record<TrafficModelType, string> = {
  rs6: '/models/traffic_car_1.glb',
  veloster: '/models/traffic_car_2.glb',
  bmw5: '/models/traffic_car_3.glb',
  raptor: '/models/traffic_car_4.glb',
  supra: '/models/traffic_car_5.glb',
};

const DRACO_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

Object.values(MODEL_URLS).forEach((u) => useGLTF.preload(u, DRACO_URL));

interface TrafficVehicle {
  id: number;
  lane: LaneId;
  laneX: number;
  dir: 1 | -1;
  baseSpeed: number;
  currentSpeed: number;
  z: number;
  model: TrafficModelType;
}

const MIN_SPACING = 58;
const SPAWN_AHEAD_DIST = 360;
const DESPAWN_BEHIND_DIST = 125;

function TrafficCarGLB({ model }: { model: TrafficModelType }) {
  const { scene } = useGLTF(MODEL_URLS[model], DRACO_URL);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (m && 'envMapIntensity' in m) {
            std.envMapIntensity = 1.15;
          }
        }
      }
    });
    return copy;
  }, [scene]);

  return <primitive object={cloned} rotation={[0, Math.PI, 0]} />;
}

export default function Traffic() {
  const vehicles = useMemo<TrafficVehicle[]>(() => {
    const presets: Array<{ model: TrafficModelType; speed: number }> = [
      { model: 'rs6', speed: 26 },
      { model: 'veloster', speed: 24 },
      { model: 'bmw5', speed: 25 },
      { model: 'raptor', speed: 21 },
      { model: 'supra', speed: 28 },
    ];

    const list: TrafficVehicle[] = [];
    for (let i = 0; i < 5; i++) {
      const pIda = presets[i % presets.length];
      list.push({
        id: i,
        lane: 'carril_ida',
        laneX: 2.4,
        dir: -1,
        baseSpeed: pIda.speed,
        currentSpeed: pIda.speed,
        z: -70 - i * 75,
        model: pIda.model,
      });

      const pVuelta = presets[(i + 2) % presets.length];
      list.push({
        id: i + 5,
        lane: 'carril_vuelta',
        laneX: -2.4,
        dir: 1,
        baseSpeed: pVuelta.speed,
        currentSpeed: pVuelta.speed,
        z: -45 - i * 80,
        model: pVuelta.model,
      });
    }
    return list;
  }, []);

  const groupRefs = useRef<(THREE.Group | null)[]>([]);
  const rbRefs = useRef<(RapierRigidBody | null)[]>([]);
  const brakeRefs = useRef<(THREE.Mesh | null)[]>([]);

  const paused = useGameStore((s) => s.paused);
  const started = useGameStore((s) => s.started);

  useFrame((_, rawDelta) => {
    if (!started || paused) return;
    const dt = Math.min(Math.max(rawDelta, 0.001), 0.05);
    const playerZ = vehicleMotion.position.z;
    const playerX = vehicleMotion.position.x;

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      let targetSpeed = v.baseSpeed;
      let braking = false;

      const curWorldX = getRoadCenterX(v.z) + v.laneX;
      if (Math.abs(curWorldX - playerX) < 2.1) {
        const dzPlayer = (playerZ - v.z) * v.dir;
        if (dzPlayer > 0 && dzPlayer < 28) {
          targetSpeed = Math.max(0, Math.abs(vehicleMotion.speedMs) * 0.85);
          braking = true;
        }
      }

      for (let j = 0; j < vehicles.length; j++) {
        if (i === j) continue;
        const other = vehicles[j];
        if (other.lane === v.lane) {
          const dz = (other.z - v.z) * v.dir;
          if (dz > 0 && dz < MIN_SPACING * 0.65) {
            targetSpeed = Math.min(targetSpeed, other.currentSpeed * 0.92);
            braking = true;
          }
        }
      }

      v.currentSpeed = THREE.MathUtils.lerp(v.currentSpeed, targetSpeed, dt * 3.5);
      v.z += v.dir * v.currentSpeed * dt;

      if (v.z > playerZ + DESPAWN_BEHIND_DIST) {
        let minZInLane = playerZ - SPAWN_AHEAD_DIST;
        for (let j = 0; j < vehicles.length; j++) {
          if (i !== j && vehicles[j].lane === v.lane) {
            if (vehicles[j].z < minZInLane + MIN_SPACING) {
              minZInLane = vehicles[j].z - MIN_SPACING;
            }
          }
        }
        v.z = Math.min(playerZ - SPAWN_AHEAD_DIST, minZInLane);
        v.currentSpeed = v.baseSpeed;
      } else if (v.z < playerZ - SPAWN_AHEAD_DIST) {
        let maxZInLane = playerZ + DESPAWN_BEHIND_DIST;
        for (let j = 0; j < vehicles.length; j++) {
          if (i !== j && vehicles[j].lane === v.lane) {
            if (vehicles[j].z > maxZInLane - MIN_SPACING) {
              maxZInLane = vehicles[j].z + MIN_SPACING;
            }
          }
        }
        v.z = Math.max(playerZ + DESPAWN_BEHIND_DIST, maxZInLane);
        v.currentSpeed = v.baseSpeed;
      }

      const y = getRoadElevation(v.z);
      const worldX = getRoadCenterX(v.z) + v.laneX;
      const roadYaw = getRoadYaw(v.z);
      const grp = groupRefs.current[i];
      if (grp) {
        grp.position.set(worldX, y, v.z);
        grp.rotation.y = (v.dir === 1 ? Math.PI : 0) + roadYaw;
      }

      const rb = rbRefs.current[i];
      if (rb) {
        try {
          rb.setNextKinematicTranslation({ x: worldX, y, z: v.z });
        } catch {
          // noop
        }
      }

      const isRaptor = v.model === 'raptor';
      trafficRegistry[i] = {
        x: worldX,
        z: v.z,
        halfW: isRaptor ? 1.15 : 0.96,
        halfL: isRaptor ? 2.68 : 2.25,
        speedMs: v.currentSpeed,
        dir: v.dir,
      };

      if (brakeRefs.current[i]) {
        const mat = brakeRefs.current[i]!.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = braking ? 3.2 : 0.9;
      }
    }
  });

  return (
    <group>
      {vehicles.map((v, idx) => (
        <React.Fragment key={v.id}>
          <group
            ref={(el) => {
              groupRefs.current[idx] = el;
            }}
            position={[v.laneX, getRoadElevation(v.z), v.z]}
            rotation={[0, v.dir === 1 ? Math.PI : 0, 0]}
          >
            <Suspense fallback={null}>
              <TrafficCarGLB model={v.model} />
            </Suspense>

            <mesh
              ref={(el) => {
                brakeRefs.current[idx] = el;
              }}
              position={[0, 0.72, 2.25]}
            >
              <boxGeometry args={[1.4, 0.14, 0.04]} />
              <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.9} />
            </mesh>
          </group>

          <RigidBody
            ref={(el) => {
              rbRefs.current[idx] = el;
            }}
            type="kinematicPosition"
            position={[v.laneX, getRoadElevation(v.z), v.z]}
            colliders={false}
          >
            <CuboidCollider
              args={[v.model === 'raptor' ? 1.1 : 0.92, 0.65, v.model === 'raptor' ? 2.6 : 2.15]}
              position={[0, 0.75, 0]}
            />
          </RigidBody>
        </React.Fragment>
      ))}
    </group>
  );
}
