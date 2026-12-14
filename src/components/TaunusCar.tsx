import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import {
  BA_YPF_STATIONS,
  baBuildingRegistry,
  type Gear,
  GOAL_KM,
  gameStore,
  getRoadCenterX,
  getRoadElevation,
  getRoadYaw,
  touchControls,
  trafficRegistry,
  useGameStore,
  vehicleMotion,
} from '../state/gameStore';
import { engineAudio } from '../audio/EngineSound';
import TaunusMesh, { SculptedTaunusWheel, useTaunusGLBAvailable } from './TaunusMesh';

const GEAR_RATIOS: Record<Gear, number> = {
  R: -3.2,
  N: 0,
  1: 3.55,
  2: 2.18,
  3: 1.42,
  4: 1.0,
};
const GEAR_ORDER: Gear[] = ['R', 'N', '1', '2', '3', '4'];

const SKID_POOL_SIZE = 180;
const DUST_POOL_SIZE = 72;

// Geometría y materiales del Taunus se gestionan en TaunusMesh.tsx

export default function TaunusCar() {
  const carGroupRef = useRef<THREE.Group>(null);
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const steeringWheelRef = useRef<THREE.Group>(null);
  const shifterRef = useRef<THREE.Group>(null);
  const speedNeedleRef = useRef<THREE.Group>(null);
  const rpmNeedleRef = useRef<THREE.Group>(null);

  const wheelFLRef = useRef<THREE.Group>(null);
  const wheelFRRef = useRef<THREE.Group>(null);
  const wheelRLRef = useRef<THREE.Group>(null);
  const wheelRRRef = useRef<THREE.Group>(null);
  const frontSteerLRef = useRef<THREE.Group>(null);
  const frontSteerRRef = useRef<THREE.Group>(null);
  const suspFLRef = useRef<THREE.Group>(null);
  const suspFRRef = useRef<THREE.Group>(null);
  const suspRLRef = useRef<THREE.Group>(null);
  const suspRRRef = useRef<THREE.Group>(null);

  const spotTargetLRef = useRef(new THREE.Object3D());
  const spotTargetRRef = useRef(new THREE.Object3D());
  const spotLRef = useRef<THREE.SpotLight>(null);
  const spotRRef = useRef<THREE.SpotLight>(null);

  const skidMeshRef = useRef<THREE.InstancedMesh>(null);
  const dustMeshRef = useRef<THREE.InstancedMesh>(null);

  const { camera } = useThree();
  const hasGLB = useTaunusGLBAvailable('/models/player_car.glb');
  const cameraMode = useGameStore((s) => s.cameraMode);
  const headlightMode = useGameStore((s) => s.headlightMode);
  const resetSignal = useGameStore((s) => s.resetSignal);
  const muted = useGameStore((s) => s.muted);
  const paused = useGameStore((s) => s.paused);
  const started = useGameStore((s) => s.started);

  const keysRef = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    handbrake: false,
    up: false,
    down: false,
  });

  const freeCamRef = useRef({
    active: false,
    pos: new THREE.Vector3(0, 22, 30),
    yaw: 0,
    pitch: -0.25,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const simRef = useRef({
    pos: new THREE.Vector3(2.4, 0, 0),
    yaw: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    gearIndex: 2, // '1'
    steerAngle: 0,
    wheelSpin: 0,
    pitch: 0,
    roll: 0,
    rpm: 850,
    fuel: 100,
    tripTimeSec: 0,
    lastCheckpointKm: 0,
    collisionCooldown: 0,
    refuelChimeDone: false,
    telemetryAccumKm: 0,
    telemetryTimer: 0,
    hudTimer: 0,
    skidIndex: 0,
    skidTimer: 0,
    dustIndex: 0,
    dustTimer: 0,
    smoothCamPos: new THREE.Vector3(2.4, 2.5, 6.2),
    smoothCamLook: new THREE.Vector3(2.4, 0.9, -8),
    isBraking: false,
    isReversing: false,
  });

  const dustParticles = useMemo(
    () =>
      Array.from({ length: DUST_POOL_SIZE }, () => ({
        active: false,
        life: 0,
        maxLife: 0.7,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 0.32,
      })),
    []
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const tempCamPos = useMemo(() => new THREE.Vector3(), []);
  const tempCamLook = useMemo(() => new THREE.Vector3(), []);
  const tempMat = useMemo(() => new THREE.Matrix4(), []);
  const unitScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const tempOffset = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (spotLRef.current) spotLRef.current.target = spotTargetLRef.current;
    if (spotRRef.current) spotRRef.current.target = spotTargetRRef.current;
  }, []);

  useEffect(() => {
    if (skidMeshRef.current) {
      for (let i = 0; i < SKID_POOL_SIZE; i++) {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        skidMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      skidMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (dustMeshRef.current) {
      for (let i = 0; i < DUST_POOL_SIZE; i++) {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        dustMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      dustMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [dummy]);

  // Reinicio de posición (R)
  useEffect(() => {
    const sim = simRef.current;
    const isLibre = gameStore.getState().gameMode === 'libre';
    if (isLibre) {
      sim.pos.set(4.5, 0, 28);
      sim.smoothCamPos.set(4.5, 2.5, 34.2);
      sim.smoothCamLook.set(4.5, 0.9, 18);
    } else {
      sim.pos.set(2.4, 0, 0);
      sim.smoothCamPos.set(2.4, 2.5, 6.2);
      sim.smoothCamLook.set(2.4, 0.9, -8);
    }
    sim.yaw = 0;
    sim.forwardSpeed = 0;
    sim.lateralSpeed = 0;
    sim.gearIndex = 2; // '1'
    sim.steerAngle = 0;
    sim.rpm = 850;
    sim.fuel = 100;
    sim.tripTimeSec = 0;
    sim.lastCheckpointKm = 0;
    sim.collisionCooldown = 0;
    sim.refuelChimeDone = false;
    if (carGroupRef.current) {
      carGroupRef.current.position.copy(sim.pos);
      carGroupRef.current.rotation.set(0, 0, 0);
    }
  }, [resetSignal]);

  // Teclado
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      engineAudio.resume();
      const code = e.code;

      if (code === 'KeyW') keysRef.current.forward = true;
      if (code === 'KeyS' || code === 'ArrowDown') keysRef.current.backward = true;
      if (code === 'KeyA' || code === 'ArrowLeft') keysRef.current.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') keysRef.current.right = true;
      if (code === 'KeyE') keysRef.current.up = true;
      if (code === 'KeyQ') keysRef.current.down = true;
      if (code === 'Space') {
        e.preventDefault();
        keysRef.current.handbrake = true;
      }
      if (code === 'KeyH') {
        engineAudio.setHorn(true);
      }

      if (e.repeat) return;

      if (code === 'Escape') {
        gameStore.togglePause();
      } else if (code === 'KeyC') {
        gameStore.cycleCamera();
      } else if (code === 'KeyR') {
        gameStore.triggerReset();
      } else if (code === 'KeyL') {
        gameStore.cycleHeadlights();
        engineAudio.playLightClick();
      } else if (code === 'KeyE') {
        if (gameStore.getState().cameraMode !== 'freecam' && gameStore.getState().transmissionMode === 'manual') {
          const next = Math.min(GEAR_ORDER.length - 1, simRef.current.gearIndex + 1);
          if (next !== simRef.current.gearIndex) {
            simRef.current.gearIndex = next;
            engineAudio.playGearShift();
          }
        }
      } else if (code === 'KeyQ') {
        if (gameStore.getState().cameraMode !== 'freecam' && gameStore.getState().transmissionMode === 'manual') {
          const next = Math.max(0, simRef.current.gearIndex - 1);
          if (next !== simRef.current.gearIndex) {
            simRef.current.gearIndex = next;
            engineAudio.playGearShift();
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW') keysRef.current.forward = false;
      if (code === 'KeyS' || code === 'ArrowDown') keysRef.current.backward = false;
      if (code === 'KeyA' || code === 'ArrowLeft') keysRef.current.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') keysRef.current.right = false;
      if (code === 'Space') keysRef.current.handbrake = false;
      if (code === 'KeyE') keysRef.current.up = false;
      if (code === 'KeyQ') keysRef.current.down = false;
      if (code === 'KeyH') engineAudio.setHorn(false);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (gameStore.getState().cameraMode !== 'freecam') return;
      if ((e.target as HTMLElement)?.tagName !== 'CANVAS') return;
      freeCamRef.current.dragging = true;
      freeCamRef.current.lastX = e.clientX;
      freeCamRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!freeCamRef.current.dragging || gameStore.getState().cameraMode !== 'freecam') return;
      const dx = e.clientX - freeCamRef.current.lastX;
      const dy = e.clientY - freeCamRef.current.lastY;
      freeCamRef.current.lastX = e.clientX;
      freeCamRef.current.lastY = e.clientY;
      freeCamRef.current.yaw -= dx * 0.0045;
      freeCamRef.current.pitch = THREE.MathUtils.clamp(
        freeCamRef.current.pitch - dy * 0.0045,
        -1.45,
        1.45
      );
    };
    const onPointerUp = () => {
      freeCamRef.current.dragging = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      engineAudio.setHorn(false);
    };
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0.001), 0.05);
    const sim = simRef.current;
    const storeState = gameStore.getState();

    if (storeState.teleportKm !== null) {
      const targetZ = -storeState.teleportKm * 100;
      sim.pos.set(getRoadCenterX(targetZ) + 2.4, getRoadElevation(targetZ), targetZ);
      sim.yaw = getRoadYaw(targetZ);
      sim.forwardSpeed = 0;
      sim.lateralSpeed = 0;
      sim.steerAngle = 0;
      gameStore.setState({ teleportKm: null, kmTraveled: storeState.teleportKm });
    }

    if (!started || paused) {
      engineAudio.update({
        rpm: 850,
        speedKmh: 0,
        isDrifting: false,
        offRoad: false,
        muted,
        throttle: false,
        timeSec: state.clock.elapsedTime,
        paused: true,
      });
      return;
    }

    const isFreeCam = cameraMode === 'freecam';
    if (!isFreeCam) {
      freeCamRef.current.active = false;
    } else {
      if (!freeCamRef.current.active) {
        freeCamRef.current.active = true;
        freeCamRef.current.pos.set(sim.pos.x, sim.pos.y + 18, sim.pos.z + 24);
        freeCamRef.current.yaw = sim.yaw;
        freeCamRef.current.pitch = -0.32;
      }
      const flySpeed = keysRef.current.handbrake ? 130 : 48;
      const forwardInput = (keysRef.current.forward ? 1 : 0) - (keysRef.current.backward ? 1 : 0);
      const strafeInput = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      const vertInput = (keysRef.current.up ? 1 : 0) - (keysRef.current.down ? 1 : 0);

      const euler = new THREE.Euler(freeCamRef.current.pitch, freeCamRef.current.yaw, 0, 'YXZ');
      const camFwd = new THREE.Vector3(0, 0, -1).applyEuler(euler);
      const camRight = new THREE.Vector3(1, 0, 0).applyEuler(euler);
      freeCamRef.current.pos.addScaledVector(camFwd, forwardInput * flySpeed * dt);
      freeCamRef.current.pos.addScaledVector(camRight, strafeInput * flySpeed * dt);
      freeCamRef.current.pos.y = Math.max(1.2, freeCamRef.current.pos.y + vertInput * flySpeed * dt);

      camera.position.copy(freeCamRef.current.pos);
      camera.quaternion.setFromEuler(euler);
      const pCam = camera as THREE.PerspectiveCamera;
      if (Math.abs(pCam.fov - 68) > 0.2) {
        pCam.fov = 68;
        pCam.updateProjectionMatrix();
      }
      return;
    }

    const keys = {
      forward: keysRef.current.forward || touchControls.forward,
      backward: keysRef.current.backward || touchControls.backward,
      left: keysRef.current.left || touchControls.left,
      right: keysRef.current.right || touchControls.right,
      handbrake: keysRef.current.handbrake || touchControls.handbrake,
    };

    const speedKmh = Math.abs(sim.forwardSpeed) * 3.6;
    const isLibre = storeState.gameMode === 'libre';
    const roadCenterX = isLibre ? 0 : getRoadCenterX(sim.pos.z);
    const lateralFromRoad = sim.pos.x - roadCenterX;
    const offRoad = isLibre
      ? false
      : Math.abs(lateralFromRoad) > 4.9 && Math.abs(lateralFromRoad) < 9.2;

    // Caja automática con histéresis para evitar cambios rápidos en umbrales
    if (storeState.transmissionMode === 'auto') {
      if (keys.backward && sim.forwardSpeed < 0.7) {
        sim.gearIndex = 0; // R
      } else if (sim.gearIndex <= 1 && (keys.forward || sim.forwardSpeed > 0.8)) {
        sim.gearIndex = 2; // 1ra
      } else if (sim.gearIndex >= 2) {
        const g = sim.gearIndex;
        if (g === 2 && speedKmh > 46) sim.gearIndex = 3;
        else if (g === 3 && speedKmh > 88) sim.gearIndex = 4;
        else if (g === 4 && speedKmh > 128) sim.gearIndex = 5;
        else if (g === 5 && speedKmh < 114) sim.gearIndex = 4;
        else if (g === 4 && speedKmh < 74) sim.gearIndex = 3;
        else if (g === 3 && speedKmh < 36) sim.gearIndex = 2;
      }
    }

    const currentGear = GEAR_ORDER[sim.gearIndex];
    const ratio = GEAR_RATIOS[currentGear];

    // Dirección progresiva
    const MAX_SPEED_KMH = storeState.maxSpeedKmh;
    const MAX_SPEED_MS = MAX_SPEED_KMH / 3.6;
    const steerInput = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    const speedFactor = Math.max(0.16, 1 - speedKmh / Math.max(220, MAX_SPEED_KMH * 1.15));
    const targetSteer = steerInput * 0.52 * speedFactor;
    sim.steerAngle = THREE.MathUtils.lerp(sim.steerAngle, targetSteer, dt * 8.5);

    // Curva de torque del motor con velocidad máxima configurable (170 km/h por defecto o modo editor)
    let driveAccel = 0;
    let isBraking = false;

    if (keys.forward && (sim.fuel > 0 || storeState.infiniteFuel)) {
      if (currentGear === 'R') {
        isBraking = true;
        driveAccel = 16;
      } else if (currentGear !== 'N') {
        const rpmNorm = THREE.MathUtils.clamp((sim.rpm - 850) / 4800, 0.2, 1.0);
        const torqueCurve = 0.72 + Math.sin(rpmNorm * Math.PI) * 0.38;
        const speedPenalty = Math.max(0.15, 1 - speedKmh / (MAX_SPEED_KMH + 18));
        driveAccel = Math.abs(ratio) * 9.6 * storeState.accelMultiplier * torqueCurve * speedPenalty;
      }
    }

    if (keys.backward) {
      if (sim.forwardSpeed > 1.2) {
        isBraking = true;
        driveAccel = -28;
      } else if (currentGear === 'R' || storeState.transmissionMode === 'auto') {
        driveAccel = -9.2 * Math.max(0, 1 - speedKmh / 48);
      }
    }

    if (keys.handbrake) {
      isBraking = true;
    }

    // Resistencia aerodinámica y rodadura (escalada si se desbloquean límites altos en Modo Editor)
    const dragScale = MAX_SPEED_KMH > 200 ? Math.min(1, 170 / MAX_SPEED_KMH) : 1;
    const dragCoeff = offRoad ? 0.022 : 0.0022 * dragScale;
    const rollingDrag = (offRoad ? 2.4 : 0.45) * Math.sign(sim.forwardSpeed);
    const aeroDrag = dragCoeff * sim.forwardSpeed * Math.abs(sim.forwardSpeed);
    const handbrakeDrag = keys.handbrake ? Math.sign(sim.forwardSpeed) * 14 : 0;

    const netForwardAccel =
      driveAccel -
      (Math.abs(sim.forwardSpeed) > 0.18 ? rollingDrag : 0) -
      aeroDrag -
      handbrakeDrag;

    if (Math.abs(sim.forwardSpeed) < 0.12 && !keys.forward && !keys.backward) {
      sim.forwardSpeed = 0;
    } else {
      sim.forwardSpeed = Math.min(MAX_SPEED_MS, sim.forwardSpeed + netForwardAccel * dt);
    }

    // Sobreviraje RWD controlable (mayor en ripio o al acelerar fuerte doblando)
    const turnDir = sim.forwardSpeed >= -0.2 ? 1 : -1;
    const minSpeedToTurn = Math.min(1, Math.abs(sim.forwardSpeed) / 2.2);
    const rwdOversteer =
      (keys.forward && Math.abs(sim.steerAngle) > 0.25 && speedKmh > 45 ? 1.18 : 1.0) *
      (keys.handbrake ? 1.48 : 1.0);
    const yawRate = sim.steerAngle * 2.35 * minSpeedToTurn * turnDir * rwdOversteer;
    sim.yaw += yawRate * dt;

    const targetLateral =
      keys.handbrake || (offRoad && Math.abs(sim.steerAngle) > 0.2 && speedKmh > 40)
        ? sim.steerAngle * sim.forwardSpeed * 0.36
        : 0;
    const lateralGrip = keys.handbrake ? 2.0 : offRoad ? 3.8 : 9.8;
    sim.lateralSpeed = THREE.MathUtils.lerp(sim.lateralSpeed, targetLateral, Math.min(1, lateralGrip * dt));

    tempQuat.setFromAxisAngle(yAxis, sim.yaw);
    forwardVec.set(0, 0, -1).applyQuaternion(tempQuat).normalize();
    rightVec.set(1, 0, 0).applyQuaternion(tempQuat).normalize();

    sim.pos.addScaledVector(forwardVec, sim.forwardSpeed * dt);
    sim.pos.addScaledVector(rightVec, sim.lateralSpeed * dt);

    // Límite lateral (Ruta 2 con acceso YPF/McDonald's o grilla urbana de Buenos Aires en Modo Libre)
    const curChunk = Math.max(0, Math.round(-sim.pos.z / 100));
    const localZ = sim.pos.z + curChunk * 100;
    const inYpfZone = !isLibre && curChunk % 4 === 1 && Math.abs(localZ) < 18;
    const inMcZone = !isLibre && curChunk % 4 === 2 && Math.abs(localZ) < 16;
    const minX = inMcZone ? -15.5 : -8.2;
    const maxX = inYpfZone ? 15.5 : 8.2;
    const updatedRoadCenterX = isLibre ? 0 : getRoadCenterX(sim.pos.z);
    const lateralX = sim.pos.x - updatedRoadCenterX;

    if (isLibre) {
      sim.pos.x = THREE.MathUtils.clamp(sim.pos.x, -1450, 1450);
      sim.pos.z = THREE.MathUtils.clamp(sim.pos.z, -1450, 1450);
    } else if (!storeState.noCollisions) {
      if (lateralX < minX) {
        sim.pos.x = updatedRoadCenterX + minX;
        sim.forwardSpeed *= 0.85;
      } else if (lateralX > maxX) {
        sim.pos.x = updatedRoadCenterX + maxX;
        sim.forwardSpeed *= 0.85;
      }
    }

    // Colisiones exactas por raycast horizontal contra mallas OSM (broad-phase AABB -> narrow-phase Raycaster)
    sim.collisionCooldown = Math.max(0, sim.collisionCooldown - dt);
    if (!storeState.noCollisions) {
      const carHalfW = 0.9;
      const carHalfL = 2.15;
      if (isLibre) {
        const overlappingMeshes: THREE.Object3D[] = [];
        for (let i = 0; i < baBuildingRegistry.length; i++) {
          const b = baBuildingRegistry[i];
          if (
            Math.abs(sim.pos.x - b.x) <= b.halfW + carHalfL + 0.5 &&
            Math.abs(sim.pos.z - b.z) <= b.halfD + carHalfL + 0.5
          ) {
            if (b.mesh) overlappingMeshes.push(b.mesh);
          }
        }

        if (overlappingMeshes.length > 0) {
          const rayOrigin = new THREE.Vector3(sim.pos.x, 1.25, sim.pos.z);
          const raycaster = new THREE.Raycaster(rayOrigin, new THREE.Vector3(), 0, 2.35);
          const dirs: Array<{ dir: THREE.Vector3; radius: number }> = [
            { dir: forwardVec.clone().normalize(), radius: 2.15 },
            { dir: forwardVec.clone().negate().normalize(), radius: 2.15 },
            { dir: rightVec.clone().normalize(), radius: 0.95 },
            { dir: rightVec.clone().negate().normalize(), radius: 0.95 },
            { dir: forwardVec.clone().add(rightVec).normalize(), radius: 1.75 },
            { dir: forwardVec.clone().sub(rightVec).normalize(), radius: 1.75 },
            { dir: forwardVec.clone().negate().add(rightVec).normalize(), radius: 1.75 },
            { dir: forwardVec.clone().negate().sub(rightVec).normalize(), radius: 1.75 },
          ];

          let hitAny = false;
          for (let d = 0; d < dirs.length; d++) {
            const { dir, radius } = dirs[d];
            raycaster.ray.direction.copy(dir);
            raycaster.far = radius;
            const hits = raycaster.intersectObjects(overlappingMeshes, false);
            if (hits.length > 0 && hits[0].distance < radius) {
              const push = radius - hits[0].distance;
              sim.pos.x -= dir.x * push;
              sim.pos.z -= dir.z * push;
              hitAny = true;
            }
          }

          if (hitAny) {
            if (sim.collisionCooldown <= 0 && speedKmh > 12) {
              engineAudio.playCollision(Math.min(1.5, speedKmh / 65));
              sim.collisionCooldown = 0.55;
            }
            sim.forwardSpeed *= -0.2;
          }
        }
      } else {
        for (let i = 0; i < trafficRegistry.length; i++) {
          const tv = trafficRegistry[i];
          if (!tv) continue;
          const dx = sim.pos.x - tv.x;
          const dz = sim.pos.z - tv.z;
          const overlapX = carHalfW + tv.halfW - Math.abs(dx);
          const overlapZ = carHalfL + tv.halfL - Math.abs(dz);
          if (overlapX > 0 && overlapZ > 0) {
            if (overlapX < overlapZ) {
              sim.pos.x += Math.sign(dx || 1) * overlapX;
            } else {
              sim.pos.z += Math.sign(dz || 1) * overlapZ;
            }
            if (sim.collisionCooldown <= 0 && speedKmh > 12) {
              engineAudio.playCollision(Math.min(1.5, speedKmh / 65));
              sim.collisionCooldown = 0.55;
            }
            sim.forwardSpeed *= -0.25;
          }
        }
      }
    }

    // Consumo de combustible y recarga automática en surtidores YPF
    if (storeState.infiniteFuel) {
      sim.fuel = 100;
    } else if (keys.forward && sim.fuel > 0) {
      sim.fuel = Math.max(0, sim.fuel - dt * (0.18 + (sim.rpm / 6200) * 0.45));
    }
    const nearBaYpf =
      isLibre &&
      BA_YPF_STATIONS.some(
        (y) => Math.hypot(sim.pos.x - y.x, sim.pos.z - y.z) < 14.5
      );
    const atYpfPumps = (nearBaYpf || (inYpfZone && lateralX > 9.5)) && speedKmh < 14;
    if (atYpfPumps && sim.fuel < 99.5) {
      sim.fuel = Math.min(100, sim.fuel + dt * 28);
      if (!sim.refuelChimeDone) {
        sim.refuelChimeDone = true;
        engineAudio.playRefuelChime();
        gameStore.showToast('Cargando nafta Infinia en YPF...', 2600);
      }
    } else if (!atYpfPumps) {
      sim.refuelChimeDone = false;
    }

    // Elevación continua de la ruta (plana en Modo Libre Buenos Aires)
    sim.pos.y = isLibre ? 0 : getRoadElevation(sim.pos.z);

    // Tiempo de viaje y checkpoints
    if (!storeState.arrived) {
      sim.tripTimeSec += dt;
    }
    const kmNow = isLibre
      ? sim.pos.length() / 1000
      : Math.max(0, -sim.pos.z / 100);
    sim.telemetryAccumKm += Math.abs(sim.forwardSpeed) * dt / 100;
    sim.telemetryTimer += dt;
    if (sim.telemetryTimer >= 4 && sim.telemetryAccumKm > 0.05) {
      const deltaKm = sim.telemetryAccumKm;
      sim.telemetryAccumKm = 0;
      sim.telemetryTimer = 0;
      fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deltaKm }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && typeof d.totalKm === 'number') {
            gameStore.setState({ totalOdometerKm: d.totalKm });
          }
        })
        .catch(() => {});
    }

    if (!isLibre) {
      [25, 55, 80].forEach((cp) => {
        if (kmNow >= cp && sim.lastCheckpointKm < cp) {
          sim.lastCheckpointKm = cp;
          const name = cp === 25 ? 'Chascomús' : cp === 55 ? 'Dolores' : 'Maipú';
          gameStore.showToast(`Pasando por ${name} · KM ${cp}`, 3200);
        }
      });
    }

    if (!isLibre && kmNow >= GOAL_KM && !storeState.arrived) {
      gameStore.setState({ arrived: true });
      gameStore.showToast('¡Llegaste a Mar del Plata!', 5000);
      fetch('/api/highscores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driver: 'Mustang Ruta 2', timeSec: sim.tripTimeSec }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.highscores)) {
            gameStore.setState({ highscores: d.highscores });
          }
        })
        .catch(() => {});
    }

    if (carGroupRef.current) {
      carGroupRef.current.position.copy(sim.pos);
      carGroupRef.current.quaternion.copy(tempQuat);
    }

    if (rigidBodyRef.current) {
      try {
        rigidBodyRef.current.setNextKinematicTranslation({ x: sim.pos.x, y: 0, z: sim.pos.z });
        rigidBodyRef.current.setNextKinematicRotation({
          x: tempQuat.x,
          y: tempQuat.y,
          z: tempQuat.z,
          w: tempQuat.w,
        });
      } catch {
        // noop
      }
    }

    const isDrifting =
      (keys.handbrake && speedKmh > 22) || (Math.abs(sim.lateralSpeed) > 2.0 && speedKmh > 35);

    // RPM realistas del 2.3L OHC (ralentí 850, zona roja 5500, corte 6200)
    const targetRpm =
      currentGear === 'N'
        ? keys.forward
          ? 5600
          : 850
        : currentGear === 'R'
          ? 850 + (speedKmh / 48) * 4000
          : Math.min(6200, 850 + (speedKmh / (170 / Math.abs(ratio))) * 5100);
    sim.rpm = THREE.MathUtils.lerp(sim.rpm, targetRpm, dt * 8);

    // Animar ruedas, dirección, suspensión independiente y agujas del tablero
    sim.wheelSpin -= sim.forwardSpeed * dt * 3.1;
    [wheelFLRef, wheelFRRef, wheelRLRef, wheelRRRef].forEach((ref) => {
      if (ref.current) ref.current.rotation.x = sim.wheelSpin;
    });
    if (frontSteerLRef.current) frontSteerLRef.current.rotation.y = sim.steerAngle;
    if (frontSteerRRef.current) frontSteerRRef.current.rotation.y = sim.steerAngle;
    if (steeringWheelRef.current) steeringWheelRef.current.rotation.z = sim.steerAngle * 2.8;

    // Agujas de velocímetro (0-180 km/h) y tacómetro (0-7000 RPM)
    if (speedNeedleRef.current) {
      const sAngle = 2.35 - Math.min(1, speedKmh / 180) * 4.7;
      speedNeedleRef.current.rotation.z = sAngle;
    }
    if (rpmNeedleRef.current) {
      const rAngle = 2.35 - Math.min(1, sim.rpm / 7000) * 4.7;
      rpmNeedleRef.current.rotation.z = rAngle;
    }

    // Palanca de cambios animada según marcha
    if (shifterRef.current) {
      const tiltX = currentGear === '1' || currentGear === '3' ? -0.22 : currentGear === '2' || currentGear === '4' || currentGear === 'R' ? 0.22 : 0;
      const tiltZ = currentGear === '1' || currentGear === '2' ? 0.16 : currentGear === '3' || currentGear === '4' ? -0.05 : currentGear === 'R' ? -0.22 : 0;
      shifterRef.current.rotation.x = THREE.MathUtils.lerp(shifterRef.current.rotation.x, tiltX, dt * 14);
      shifterRef.current.rotation.z = THREE.MathUtils.lerp(shifterRef.current.rotation.z, tiltZ, dt * 14);
    }

    // Transferencia de peso (suspensión independiente visible)
    const targetPitch = THREE.MathUtils.clamp(-netForwardAccel * 0.0024, -0.055, 0.055);
    const targetRoll = THREE.MathUtils.clamp(-sim.lateralSpeed * 0.016 - sim.steerAngle * 0.065, -0.075, 0.075);
    sim.pitch = THREE.MathUtils.lerp(sim.pitch, targetPitch, dt * 7);
    sim.roll = THREE.MathUtils.lerp(sim.roll, targetRoll, dt * 7);

    const roadBump = offRoad ? Math.sin(state.clock.elapsedTime * 34) * 0.025 : Math.sin(state.clock.elapsedTime * 18) * 0.003;
    if (bodyGroupRef.current) {
      bodyGroupRef.current.rotation.x = sim.pitch;
      bodyGroupRef.current.rotation.z = sim.roll;
      bodyGroupRef.current.position.y = roadBump;
    }

    // Compresión visual por rueda
    if (suspFLRef.current) suspFLRef.current.position.y = 0.31 + sim.pitch * 0.3 - sim.roll * 0.3;
    if (suspFRRef.current) suspFRRef.current.position.y = 0.31 + sim.pitch * 0.3 + sim.roll * 0.3;
    if (suspRLRef.current) suspRLRef.current.position.y = 0.31 - sim.pitch * 0.3 - sim.roll * 0.3;
    if (suspRRRef.current) suspRRRef.current.position.y = 0.31 - sim.pitch * 0.3 + sim.roll * 0.3;

    sim.isBraking = isBraking;
    sim.isReversing = currentGear === 'R';

    // Targets de luces delanteras
    tempMat.compose(sim.pos, tempQuat, unitScale);
    const beamDist = headlightMode === 2 ? -32 : -18;
    spotTargetLRef.current.position.set(-0.62, 0.05, beamDist).applyMatrix4(tempMat);
    spotTargetRRef.current.position.set(0.62, 0.05, beamDist).applyMatrix4(tempMat);

    // Marcas de neumáticos
    sim.skidTimer += dt;
    if (isDrifting && skidMeshRef.current && sim.skidTimer > 0.03) {
      sim.skidTimer = 0;
      [-0.76, 0.76].forEach((offsetX) => {
        tempOffset.set(offsetX, 0.02, 1.28).applyQuaternion(tempQuat);
        dummy.position.copy(sim.pos).add(tempOffset);
        dummy.position.y = 0.02;
        dummy.quaternion.copy(tempQuat);
        dummy.rotateX(-Math.PI / 2);
        dummy.scale.set(0.24, 0.72, 1);
        dummy.updateMatrix();
        skidMeshRef.current!.setMatrixAt(sim.skidIndex, dummy.matrix);
        sim.skidIndex = (sim.skidIndex + 1) % SKID_POOL_SIZE;
      });
      skidMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Partículas de polvo en ripio y humo al derrapar
    sim.dustTimer += dt;
    if ((isDrifting || (offRoad && speedKmh > 12)) && dustMeshRef.current && sim.dustTimer > 0.04) {
      sim.dustTimer = 0;
      const p = dustParticles[sim.dustIndex];
      tempOffset.set((Math.random() - 0.5) * 1.3, 0.22, 1.55).applyQuaternion(tempQuat);
      p.active = true;
      p.life = 0;
      p.maxLife = 0.55 + Math.random() * 0.3;
      p.pos.copy(sim.pos).add(tempOffset);
      p.vel.set((Math.random() - 0.5) * 1.4, 1.1 + Math.random() * 0.8, (Math.random() - 0.5) * 1.4);
      p.scale = 0.34;
      sim.dustIndex = (sim.dustIndex + 1) % DUST_POOL_SIZE;
    }

    if (dustMeshRef.current) {
      let dirty = false;
      for (let i = 0; i < DUST_POOL_SIZE; i++) {
        const p = dustParticles[i];
        if (!p.active) continue;
        dirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          dummy.position.set(0, -100, 0);
          dummy.scale.set(0, 0, 0);
        } else {
          p.pos.addScaledVector(p.vel, dt);
          const progress = p.life / p.maxLife;
          const s = p.scale * (1 + progress * 2.3) * (1 - progress * 0.5);
          dummy.position.copy(p.pos);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(s, s, s);
        }
        dummy.updateMatrix();
        dustMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (dirty) dustMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    vehicleMotion.position.copy(sim.pos);
    vehicleMotion.quaternion.copy(tempQuat);
    vehicleMotion.speedMs = sim.forwardSpeed;
    vehicleMotion.speedKmh = speedKmh;
    vehicleMotion.rpm = sim.rpm;
    vehicleMotion.steerAngle = sim.steerAngle;
    vehicleMotion.gear = currentGear;
    vehicleMotion.isBraking = isBraking;
    vehicleMotion.isReversing = currentGear === 'R';
    vehicleMotion.isDrifting = isDrifting;
    vehicleMotion.offRoad = offRoad;

    engineAudio.update({
      rpm: sim.rpm,
      speedKmh,
      isDrifting,
      offRoad,
      muted,
      throttle: keys.forward,
      timeSec: state.clock.elapsedTime,
      paused,
    });

    // 3 Cámaras dinámicas con amortiguación lerp
    const pCam = camera as THREE.PerspectiveCamera;
    if (cameraMode === 'chase') {
      if (pCam.near !== 0.3) {
        pCam.near = 0.3;
        pCam.updateProjectionMatrix();
      }
      const distBack = 5.6 + (speedKmh / 180) * 1.3;
      tempCamPos.set(0, 2.05, distBack).applyQuaternion(tempQuat).add(sim.pos);
      tempCamLook.set(0, 0.95, -9).applyQuaternion(tempQuat).add(sim.pos);

      sim.smoothCamPos.lerp(tempCamPos, Math.min(1, dt * 8.5));
      sim.smoothCamLook.lerp(tempCamLook, Math.min(1, dt * 11));
      camera.position.copy(sim.smoothCamPos);
      camera.lookAt(sim.smoothCamLook);

      const targetFov = 56 + Math.min(20, (speedKmh / 180) * 20);
      if (Math.abs(pCam.fov - targetFov) > 0.15) {
        pCam.fov = THREE.MathUtils.lerp(pCam.fov, targetFov, dt * 5);
        pCam.updateProjectionMatrix();
      }
    } else if (cameraMode === 'interior') {
      // Primera persona más baja al nivel del conductor y sin atravesar el piso
      tempCamPos.set(0.0, 0.84, 0.16).applyQuaternion(tempQuat).add(sim.pos);
      tempCamLook.set(0.0, 0.80, -18).applyQuaternion(tempQuat).add(sim.pos);
      camera.position.copy(tempCamPos);
      camera.lookAt(tempCamLook);
      if (pCam.near !== 0.12 || Math.abs(pCam.fov - 80) > 0.15) {
        pCam.near = 0.12;
        pCam.fov = THREE.MathUtils.lerp(pCam.fov, 80, dt * 6);
        pCam.updateProjectionMatrix();
      }
    } else if (cameraMode === 'hood') {
      if (pCam.near !== 0.3) {
        pCam.near = 0.3;
        pCam.updateProjectionMatrix();
      }
      // Cámara cinemática centrada sobre el capó del Lamborghini Revuelto
      tempCamPos.set(0, 0.92, -0.95).applyQuaternion(tempQuat).add(sim.pos);
      tempCamLook.set(0, 0.68, -18).applyQuaternion(tempQuat).add(sim.pos);
      camera.position.copy(tempCamPos);
      camera.lookAt(tempCamLook);
      if (Math.abs(pCam.fov - 68) > 0.15) {
        pCam.fov = THREE.MathUtils.lerp(pCam.fov, 68, dt * 6);
        pCam.updateProjectionMatrix();
      }
    }

    // Sincronizar HUD a ~20Hz
    sim.hudTimer += dt;
    if (sim.hudTimer >= 0.05) {
      sim.hudTimer = 0;
      const kmTraveled = Math.max(0, -sim.pos.z / 100);
      gameStore.setState({
        speedKmh: Math.round(speedKmh),
        rpm: Math.round(sim.rpm),
        gear: currentGear,
        kmTraveled,
        fuel: Math.round(sim.fuel),
        refueling: atYpfPumps,
        tripTimeSec: sim.tripTimeSec,
        isDrifting,
        offRoad,
      });
    }
  });

  const lightsIntensity = headlightMode === 2 ? 32 : headlightMode === 1 ? 16 : 0;

  return (
    <>
      <group ref={carGroupRef} position={[2.4, 0, 0]}>
        {/* Carrocería suspendida del Ford Taunus Coupé 2.3 GT 1983 (esculpida + soporte GLB) */}
        <group ref={bodyGroupRef}>
          <TaunusMesh
            headlightMode={headlightMode}
            isBraking={simRef.current.isBraking}
            isReversing={simRef.current.isReversing}
            steeringWheelRef={steeringWheelRef}
            shifterRef={shifterRef}
            speedNeedleRef={speedNeedleRef}
            rpmNeedleRef={rpmNeedleRef}
            wheelFLRef={wheelFLRef}
            wheelFRRef={wheelFRRef}
            wheelRLRef={wheelRLRef}
            wheelRRRef={wheelRRRef}
          />
          {/* Piso sólido del habitáculo para ocultar la calle desde el interior */}
          <mesh position={[0, 0.28, 0.05]} receiveShadow>
            <boxGeometry args={[1.44, 0.05, 2.3]} />
            <meshStandardMaterial color="#111318" roughness={0.92} metalness={0.05} />
          </mesh>
        </group>

        {/* 4 Ruedas independientes esculpidas (solo cuando no se usa el GLB externo que ya incluye ruedas) */}
        {!hasGLB && (
          <>
            <group ref={suspFLRef} position={[-0.79, 0.31, -1.32]}>
              <group ref={frontSteerLRef}>
                <SculptedTaunusWheel wheelRef={wheelFLRef} isLeft />
              </group>
            </group>
            <group ref={suspFRRef} position={[0.79, 0.31, -1.32]}>
              <group ref={frontSteerRRef}>
                <SculptedTaunusWheel wheelRef={wheelFRRef} isLeft={false} />
              </group>
            </group>
            <group ref={suspRLRef} position={[-0.79, 0.31, 1.32]}>
              <SculptedTaunusWheel wheelRef={wheelRLRef} isLeft />
            </group>
            <group ref={suspRRRef} position={[0.79, 0.31, 1.32]}>
              <SculptedTaunusWheel wheelRef={wheelRRRef} isLeft={false} />
            </group>
          </>
        )}

        {/* Luces delanteras SpotLight (bajas / altas) */}
        <spotLight
          ref={spotLRef}
          position={[-0.62, 0.62, -2.2]}
          angle={headlightMode === 2 ? 0.56 : 0.44}
          penumbra={0.5}
          distance={headlightMode === 2 ? 95 : 58}
          decay={1.4}
          intensity={lightsIntensity}
          color="#fff3d1"
        />
        <spotLight
          ref={spotRRef}
          position={[0.62, 0.62, -2.2]}
          angle={headlightMode === 2 ? 0.56 : 0.44}
          penumbra={0.5}
          distance={headlightMode === 2 ? 95 : 58}
          decay={1.4}
          intensity={lightsIntensity}
          color="#fff3d1"
        />
      </group>

      {/* Collider cinemático en Rapier */}
      <RigidBody ref={rigidBodyRef} type="kinematicPosition" position={[2.4, 0, 0]} colliders={false}>
        <CuboidCollider args={[0.85, 0.52, 2.15]} position={[0, 0.65, 0]} />
      </RigidBody>

      <primitive object={spotTargetLRef.current} />
      <primitive object={spotTargetRRef.current} />

      <instancedMesh ref={skidMeshRef} args={[undefined, undefined, SKID_POOL_SIZE]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#090a0d" transparent opacity={0.6} depthWrite={false} />
      </instancedMesh>

      <instancedMesh ref={dustMeshRef} args={[undefined, undefined, DUST_POOL_SIZE]} frustumCulled={false}>
        <dodecahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color="#a69a88" transparent opacity={0.45} roughness={1} />
      </instancedMesh>
    </>
  );
}
