import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { vehicleMotion } from '../state/gameStore';
import {
  getGaugeDialTexture,
  getRibbedSeatTexture,
  getWoodgrainTexture,
} from '../utils/textures';

const DRACO_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';
useGLTF.preload('/models/player_car.glb', DRACO_URL);

class GLBErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    console.error('PLAYER_GLB_ERROR:', error);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function useTaunusGLBAvailable(url: string) {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(url, { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (active && res.ok && !ct.includes('text/html')) {
          setAvailable(true);
        }
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [url]);

  return available;
}

/**
 * Carga /models/taunus.glb, aplica pintura rojo carmesí PBR (#9E1418) con barniz
 * y conecta sus ruedas y volante en tiempo real a las físicas del vehículo.
 */
function ExternalTaunusGLB({
  url,
  crimsonPaint,
  headlightMode,
  isBraking,
}: {
  url: string;
  crimsonPaint: THREE.MeshPhysicalMaterial;
  headlightMode: 0 | 1 | 2;
  isBraking: boolean;
}) {
  const { scene } = useGLTF(url, DRACO_URL);
  const wheelSpinRef = useRef(0);

  const parts = useMemo(() => {
    const copy = scene.clone(true);
    const nodes: {
      wheelFL: THREE.Object3D | null;
      wheelFR: THREE.Object3D | null;
      wheelRL: THREE.Object3D | null;
      wheelRR: THREE.Object3D | null;
      steering: THREE.Object3D | null;
    } = {
      wheelFL: null,
      wheelFR: null,
      wheelRL: null,
      wheelRR: null,
      steering: null,
    };
    const tailMats: THREE.MeshStandardMaterial[] = [];
    const headMats: THREE.MeshStandardMaterial[] = [];

    copy.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const meshName = mesh.name.toLowerCase();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          const mName = std?.name?.toLowerCase() || '';
          if (m && 'envMapIntensity' in m) {
            std.envMapIntensity = 1.25;
          }
          if (
            meshName.includes('.124') ||
            mName.includes('.124') ||
            mName.includes('glass')
          ) {
            std.transparent = true;
            std.opacity = 0.14;
            std.roughness = 0.05;
            std.metalness = 0.1;
            std.depthWrite = false;
            std.color.set('#dbeafe');
            std.needsUpdate = true;
          }
        }
      }
    });

    return { copy, ...nodes, tailMats, headMats };
  }, [scene, crimsonPaint]);

  const cockpitSteerRef = useRef<THREE.Group>(null);
  const cockpitSpeedNeedleRef = useRef<THREE.Group>(null);
  const cockpitRpmNeedleRef = useRef<THREE.Group>(null);
  const brakeGlowRef = useRef<THREE.PointLight>(null);
  const sharedTailMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#7f1d1d',
        emissive: '#ef4444',
        emissiveIntensity: 0.15,
        roughness: 0.2,
      }),
    []
  );

  const dialTextures = useMemo(
    () => ({
      speedo: getGaugeDialTexture('speedo'),
      tacho: getGaugeDialTexture('tacho'),
      wood: getWoodgrainTexture(),
    }),
    []
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    wheelSpinRef.current -= vehicleMotion.speedMs * dt * 3.1;
    const steer = vehicleMotion.steerAngle;
    const brakingNow = vehicleMotion.isBraking;

    [parts.wheelFL, parts.wheelFR].forEach((w) => {
      if (!w) return;
      w.rotation.order = 'YXZ';
      w.rotation.y = steer;
      w.rotation.x = wheelSpinRef.current;
    });
    [parts.wheelRL, parts.wheelRR].forEach((w) => {
      if (!w) return;
      w.rotation.x = wheelSpinRef.current;
    });
    if (parts.steering) {
      parts.steering.rotation.y = -steer * 2.4;
    }

    // Volante y agujas funcionales en cabina 1ra persona
    if (cockpitSteerRef.current) {
      cockpitSteerRef.current.rotation.z = steer * 2.6;
    }
    if (cockpitSpeedNeedleRef.current) {
      cockpitSpeedNeedleRef.current.rotation.z =
        2.35 - Math.min(1, vehicleMotion.speedKmh / 180) * 4.7;
    }
    if (cockpitRpmNeedleRef.current) {
      cockpitRpmNeedleRef.current.rotation.z =
        2.35 - Math.min(1, vehicleMotion.rpm / 7000) * 4.7;
    }

    // Luces traseras (posición al prender luces + freno intenso al frenar)
    const tailIntensity = brakingNow ? 5.2 : headlightMode > 0 ? 1.8 : 0.12;
    sharedTailMat.emissiveIntensity = tailIntensity;
    sharedTailMat.color.set(brakingNow ? '#ff2424' : '#7f1d1d');
    if (brakeGlowRef.current) {
      brakeGlowRef.current.intensity = brakingNow ? 3.5 : headlightMode > 0 ? 0.6 : 0;
    }

    for (const m of parts.tailMats) {
      m.emissiveIntensity = tailIntensity;
    }
    for (const m of parts.headMats) {
      m.emissiveIntensity = headlightMode === 2 ? 4.4 : headlightMode === 1 ? 2.4 : 0;
    }
  });

  return (
    <group>
      <primitive object={parts.copy} rotation={[0, Math.PI, 0]} />
      <pointLight ref={brakeGlowRef} position={[0, 0.6, 2.2]} color="#ff1e1e" distance={7} intensity={0} />
    </group>
  );
}

/**
 * Llanta de aleación multirrayo de 13" esculpida en 3D con LatheGeometry + 12 rayos + 4 tuercas.
 */
export function SculptedTaunusWheel({
  wheelRef,
  isLeft,
}: {
  wheelRef: React.RefObject<THREE.Group | null>;
  isLeft: boolean;
}) {
  const { tireGeo, rimGeo } = useMemo(() => {
    // Perfil redondeado realista del neumático (LatheGeometry alrededor de Y, luego rotado a X)
    const tirePts = [
      new THREE.Vector2(0.195, -0.095),
      new THREE.Vector2(0.265, -0.105),
      new THREE.Vector2(0.305, -0.088),
      new THREE.Vector2(0.312, 0.0),
      new THREE.Vector2(0.305, 0.088),
      new THREE.Vector2(0.265, 0.105),
      new THREE.Vector2(0.195, 0.095),
    ];
    const tGeo = new THREE.LatheGeometry(tirePts, 32);
    tGeo.rotateZ(Math.PI / 2);

    // Aro escalonado de la llanta de 13"
    const rimPts = [
      new THREE.Vector2(0.05, -0.085),
      new THREE.Vector2(0.175, -0.085),
      new THREE.Vector2(0.198, -0.095),
      new THREE.Vector2(0.198, 0.095),
      new THREE.Vector2(0.175, 0.082),
      new THREE.Vector2(0.155, 0.065),
      new THREE.Vector2(0.05, 0.065),
    ];
    const rGeo = new THREE.LatheGeometry(rimPts, 28);
    rGeo.rotateZ(Math.PI / 2);

    return { tireGeo: tGeo, rimGeo: rGeo };
  }, []);

  const sideSign = isLeft ? -1 : 1;

  return (
    <group ref={wheelRef}>
      {/* Neumático perfilado */}
      <mesh geometry={tireGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#15171c" roughness={0.88} metalness={0.05} />
      </mesh>

      {/* Aro de aleación */}
      <mesh geometry={rimGeo} castShadow>
        <meshStandardMaterial color="#cfd5de" metalness={0.88} roughness={0.2} />
      </mesh>

      {/* 12 rayos radiales esculpidos + centro con 4 tuercas */}
      <group position={[sideSign * 0.072, 0, 0]}>
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i * Math.PI * 2) / 12;
          return (
            <mesh
              key={i}
              position={[0, Math.sin(angle) * 0.105, Math.cos(angle) * 0.105]}
              rotation={[angle, 0, 0]}
            >
              <boxGeometry args={[0.022, 0.018, 0.135]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
            </mesh>
          );
        })}

        {/* Tapa central */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.052, 0.056, 0.028, 18]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
        </mesh>

        {/* 4 tuercas cromadas */}
        {[0, 1, 2, 3].map((n) => {
          const a = (n * Math.PI) / 2 + Math.PI / 4;
          return (
            <mesh
              key={n}
              position={[sideSign * 0.012, Math.sin(a) * 0.036, Math.cos(a) * 0.036]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.008, 0.008, 0.016, 6]} />
              <meshStandardMaterial color="#f1f5f9" metalness={0.95} roughness={0.1} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

export interface TaunusMeshProps {
  headlightMode: 0 | 1 | 2;
  isBraking: boolean;
  isReversing: boolean;
  steeringWheelRef: React.RefObject<THREE.Group | null>;
  shifterRef: React.RefObject<THREE.Group | null>;
  speedNeedleRef: React.RefObject<THREE.Group | null>;
  rpmNeedleRef: React.RefObject<THREE.Group | null>;
  wheelFLRef: React.RefObject<THREE.Group | null>;
  wheelFRRef: React.RefObject<THREE.Group | null>;
  wheelRLRef: React.RefObject<THREE.Group | null>;
  wheelRRRef: React.RefObject<THREE.Group | null>;
}

/**
 * Modelo esculpido del Ford Taunus Coupé 2.3 GT (1983) usando ExtrudeGeometry
 * con pasarruedas recortados y caída fastback continua, + soporte automático para /models/taunus.glb.
 */
export default function TaunusMesh({
  headlightMode,
  isBraking,
  isReversing,
  steeringWheelRef,
  shifterRef,
  speedNeedleRef,
  rpmNeedleRef,
  wheelFLRef,
  wheelFRRef,
  wheelRLRef,
  wheelRRRef,
}: TaunusMeshProps) {
  const glbUrl = '/models/player_car.glb';
  const hasGLB = useTaunusGLBAvailable(glbUrl);

  const materials = useMemo(() => {
    const woodTex = getWoodgrainTexture();
    const ribbedTex = getRibbedSeatTexture();
    const speedoTex = getGaugeDialTexture('speedo');
    const tachoTex = getGaugeDialTexture('tacho');

    return {
      crimsonPaint: new THREE.MeshPhysicalMaterial({
        color: '#9E1418',
        metalness: 0.35,
        roughness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.45,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: '#e5e7eb',
        metalness: 0.96,
        roughness: 0.09,
      }),
      matteBlack: new THREE.MeshStandardMaterial({
        color: '#14161a',
        roughness: 0.78,
        metalness: 0.12,
      }),
      vinylDash: new THREE.MeshStandardMaterial({
        color: '#17191e',
        roughness: 0.86,
        metalness: 0.05,
      }),
      woodTrim: new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.35,
        metalness: 0.08,
      }),
      ribbedSeat: new THREE.MeshStandardMaterial({
        map: ribbedTex,
        roughness: 0.92,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: '#0b1322',
        transparent: true,
        opacity: 0.28,
        roughness: 0.05,
        metalness: 0.12,
        transmission: 0.3,
        ior: 1.5,
      }),
      speedoTex,
      tachoTex,
    };
  }, []);

  // Geometrías extruidas esculpidas de la carrocería TC3 Fastback (eje X = perfil Z/Y antes de rotar)
  const geometries = useMemo(() => {
    // 1. Flanco lateral completo con pasarruedas recortados (arco delantero en x=-1.32, trasero en x=+1.32)
    // En 2D: x representa Z del auto (-2.18 frente a +2.18 cola), y representa altura Y
    const lowerBodyShape = new THREE.Shape();
    lowerBodyShape.moveTo(-2.12, 0.34);
    lowerBodyShape.lineTo(-1.7, 0.3);
    // Pasarruedas delantero recortado
    lowerBodyShape.absarc(-1.32, 0.31, 0.365, Math.PI, 0, true);
    // Zócalo inferior entre ejes
    lowerBodyShape.lineTo(0.955, 0.28);
    // Pasarruedas trasero recortado
    lowerBodyShape.absarc(1.32, 0.31, 0.365, Math.PI, 0, true);
    lowerBodyShape.lineTo(2.12, 0.36);
    // Cola trasera y baúl
    lowerBodyShape.lineTo(2.16, 0.76);
    lowerBodyShape.lineTo(1.56, 0.82);
    // Línea de cintura hacia el frente y caída del capó
    lowerBodyShape.lineTo(-0.72, 0.84);
    lowerBodyShape.lineTo(-2.08, 0.72);
    lowerBodyShape.lineTo(-2.16, 0.56);
    lowerBodyShape.closePath();

    const flankGeo = new THREE.ExtrudeGeometry(lowerBodyShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.025,
      bevelSegments: 3,
      curveSegments: 20,
    });
    // Rotar para alinear Shape X -> +Z y Extrude Z -> +X
    flankGeo.rotateY(-Math.PI / 2);

    // 2. Capó central esculpido con nervadura
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(-2.12, 0.7);
    hoodShape.lineTo(-0.72, 0.83);
    hoodShape.lineTo(-0.72, 0.76);
    hoodShape.lineTo(-2.12, 0.62);
    hoodShape.closePath();
    const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
      depth: 1.18,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    hoodGeo.rotateY(-Math.PI / 2);
    hoodGeo.translate(0.59, 0, 0);

    // 3. Techo y caída fastback continua (pilar C + marco superior)
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.68, 0.84);
    roofShape.lineTo(-0.18, 1.24);
    roofShape.lineTo(0.66, 1.23);
    roofShape.lineTo(1.64, 0.81);
    roofShape.lineTo(1.48, 0.8);
    roofShape.lineTo(0.62, 1.16);
    roofShape.lineTo(-0.16, 1.17);
    roofShape.lineTo(-0.6, 0.84);
    roofShape.closePath();

    const pillarGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    pillarGeo.rotateY(-Math.PI / 2);

    // 4. Panel de techo sólido superior
    const topRoofShape = new THREE.Shape();
    topRoofShape.moveTo(-0.18, 1.24);
    topRoofShape.lineTo(0.66, 1.23);
    topRoofShape.lineTo(0.64, 1.18);
    topRoofShape.lineTo(-0.16, 1.19);
    topRoofShape.closePath();
    const topRoofGeo = new THREE.ExtrudeGeometry(topRoofShape, {
      depth: 1.28,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    topRoofGeo.rotateY(-Math.PI / 2);
    topRoofGeo.translate(0.64, 0, 0);

    // 5. Baúl trasero esculpido
    const trunkShape = new THREE.Shape();
    trunkShape.moveTo(1.56, 0.82);
    trunkShape.lineTo(2.15, 0.76);
    trunkShape.lineTo(2.15, 0.66);
    trunkShape.lineTo(1.56, 0.72);
    trunkShape.closePath();
    const trunkGeo = new THREE.ExtrudeGeometry(trunkShape, {
      depth: 1.18,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    trunkGeo.rotateY(-Math.PI / 2);
    trunkGeo.translate(0.59, 0, 0);

    return { flankGeo, hoodGeo, pillarGeo, topRoofGeo, trunkGeo };
  }, []);

  const proceduralTaunus = (
    <group>
      {/* Flancos izquierdo y derecho con pasarruedas recortados */}
      <mesh
        geometry={geometries.flankGeo}
        position={[-0.58, 0, 0]}
        material={materials.crimsonPaint}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geometries.flankGeo}
        position={[0.84, 0, 0]}
        material={materials.crimsonPaint}
        castShadow
        receiveShadow
      />

      {/* Capó con nervadura central */}
      <mesh geometry={geometries.hoodGeo} material={materials.crimsonPaint} castShadow receiveShadow />
      <mesh position={[0, 0.79, -1.36]} rotation={[0.08, 0, 0]} material={materials.crimsonPaint}>
        <boxGeometry args={[0.42, 0.028, 1.32]} />
      </mesh>

      {/* Pilares fastback laterales y techo continuo */}
      <mesh
        geometry={geometries.pillarGeo}
        position={[-0.61, 0, 0]}
        material={materials.crimsonPaint}
        castShadow
      />
      <mesh
        geometry={geometries.pillarGeo}
        position={[0.685, 0, 0]}
        material={materials.crimsonPaint}
        castShadow
      />
      <mesh geometry={geometries.topRoofGeo} material={materials.crimsonPaint} castShadow />
      <mesh geometry={geometries.trunkGeo} material={materials.crimsonPaint} castShadow />

      {/* Piso inferior y faldones laterales negros */}
      <mesh position={[0, 0.28, 0]} material={materials.matteBlack} castShadow>
        <boxGeometry args={[1.48, 0.12, 4.18]} />
      </mesh>
      {[-0.86, 0.86].map((x, i) => (
        <mesh key={i} position={[x, 0.31, 0]} material={materials.matteBlack}>
          <boxGeometry args={[0.04, 0.07, 1.86]} />
        </mesh>
      ))}

      {/* Moldura lateral negra + insignia "2.3 GT" en guardabarros */}
      {[-0.875, 0.875].map((x, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[x, 0.48, 0]} material={materials.matteBlack}>
            <boxGeometry args={[0.02, 0.055, 3.85]} />
          </mesh>
          <mesh position={[x, 0.56, -0.94]} material={materials.chrome}>
            <boxGeometry args={[0.015, 0.032, 0.16]} />
          </mesh>
          {/* Manija embutida de puerta */}
          <mesh position={[x, 0.74, 0.22]} material={materials.matteBlack}>
            <boxGeometry args={[0.025, 0.032, 0.14]} />
          </mesh>
          {/* Pilar B negro y branquias fastback */}
          <mesh position={[x * 0.77, 1.0, 0.18]} material={materials.matteBlack}>
            <boxGeometry args={[0.035, 0.36, 0.06]} />
          </mesh>
          <mesh position={[x * 0.79, 0.94, 1.14]} rotation={[0.98, 0, 0]} material={materials.matteBlack}>
            <boxGeometry args={[0.04, 0.32, 0.11]} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Parabrisas delantero y luneta trasera fastback con líneas térmicas */}
      <mesh position={[0, 1.01, -0.44]} rotation={[-0.78, 0, 0]} material={materials.glass}>
        <boxGeometry args={[1.24, 0.56, 0.022]} />
      </mesh>
      <mesh position={[0, 1.0, 1.14]} rotation={[1.06, 0, 0]} material={materials.glass}>
        <boxGeometry args={[1.22, 0.92, 0.022]} />
      </mesh>
      {/* Ventanillas laterales y triangulares traseras */}
      <mesh position={[-0.65, 0.98, 0.2]} material={materials.glass}>
        <boxGeometry args={[0.018, 0.34, 1.32]} />
      </mesh>
      <mesh position={[0.65, 0.98, 0.2]} material={materials.glass}>
        <boxGeometry args={[0.018, 0.34, 1.32]} />
      </mesh>

      {/* === TROMPA CARACTERÍSTICA TC3 === */}
      {/* Parrilla negro mate hundida con listones horizontales y óvalo azul Ford */}
      <mesh position={[0, 0.55, -2.14]} material={materials.matteBlack}>
        <boxGeometry args={[0.98, 0.21, 0.05]} />
      </mesh>
      {[-0.06, 0, 0.06].map((dy, i) => (
        <mesh key={i} position={[0, 0.55 + dy, -2.16]} material={materials.matteBlack}>
          <boxGeometry args={[0.94, 0.018, 0.025]} />
        </mesh>
      ))}
      <mesh position={[0, 0.55, -2.175]} scale={[1.6, 0.8, 1]}>
        <cylinderGeometry args={[0.045, 0.045, 0.015, 20]} />
        <meshStandardMaterial color="#1d4ed8" metalness={0.55} roughness={0.25} />
      </mesh>

      {/* Faros rectangulares con parábola reflectante interna, lente cristal y giros ámbar */}
      {[-0.63, 0.63].map((x, idx) => (
        <group key={idx} position={[x, 0.55, -2.13]}>
          {/* Parábola reflectante interna */}
          <mesh>
            <boxGeometry args={[0.26, 0.16, 0.03]} />
            <meshStandardMaterial
              color={headlightMode > 0 ? '#fffbeb' : '#cbd5e1'}
              emissive={headlightMode > 0 ? '#fef3c7' : '#000000'}
              emissiveIntensity={headlightMode === 2 ? 4.4 : headlightMode === 1 ? 2.5 : 0}
              metalness={0.8}
              roughness={0.15}
            />
          </mesh>
          {/* Cristal delantero transparente */}
          <mesh position={[0, 0, -0.022]} material={materials.glass}>
            <boxGeometry args={[0.27, 0.17, 0.012]} />
          </mesh>
          {/* Giro lateral ámbar envolvente */}
          <mesh position={[x > 0 ? 0.18 : -0.18, 0, 0.03]}>
            <boxGeometry args={[0.09, 0.15, 0.12]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.45} />
          </mesh>
        </group>
      ))}

      {/* Paragolpes cromados separados con topes de goma negra */}
      <mesh position={[0, 0.36, -2.23]} material={materials.chrome} castShadow>
        <boxGeometry args={[1.76, 0.12, 0.11]} />
      </mesh>
      <mesh position={[0, 0.36, -2.29]} material={materials.matteBlack}>
        <boxGeometry args={[1.72, 0.038, 0.02]} />
      </mesh>
      {[-0.42, 0.42].map((x, i) => (
        <mesh key={i} position={[x, 0.37, -2.295]} material={materials.matteBlack}>
          <boxGeometry args={[0.068, 0.17, 0.045]} />
        </mesh>
      ))}

      <mesh position={[0, 0.36, 2.23]} material={materials.chrome} castShadow>
        <boxGeometry args={[1.76, 0.12, 0.11]} />
      </mesh>
      <mesh position={[0, 0.36, 2.29]} material={materials.matteBlack}>
        <boxGeometry args={[1.72, 0.038, 0.02]} />
      </mesh>

      {/* Espejos retrovisores aerodinámicos negros */}
      <mesh position={[-0.88, 0.85, -0.44]} material={materials.matteBlack}>
        <boxGeometry args={[0.16, 0.085, 0.11]} />
      </mesh>
      <mesh position={[0.88, 0.85, -0.44]} material={materials.matteBlack}>
        <boxGeometry args={[0.16, 0.085, 0.11]} />
      </mesh>

      {/* Ópticas traseras tricolores + doble salida de escape cromada */}
      {[-0.58, 0.58].map((x, idx) => (
        <group key={idx} position={[x, 0.58, 2.16]}>
          <mesh position={[0, -0.03, 0]}>
            <boxGeometry args={[0.42, 0.08, 0.03]} />
            <meshStandardMaterial
              color={isBraking ? '#ff2424' : '#7f1d1d'}
              emissive="#ef4444"
              emissiveIntensity={isBraking ? 4.2 : headlightMode > 0 ? 1.2 : 0.2}
            />
          </mesh>
          <mesh position={[x > 0 ? 0.08 : -0.08, 0.05, 0]}>
            <boxGeometry args={[0.24, 0.07, 0.03]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.3} />
          </mesh>
          <mesh position={[x > 0 ? -0.12 : 0.12, 0.05, 0]}>
            <boxGeometry args={[0.14, 0.07, 0.03]} />
            <meshStandardMaterial
              color="#e2e8f0"
              emissive="#ffffff"
              emissiveIntensity={isReversing ? 3.5 : 0}
            />
          </mesh>
        </group>
      ))}
      {[-0.52, -0.42].map((x, idx) => (
        <mesh key={idx} position={[x, 0.22, 2.2]} rotation={[Math.PI / 2, 0, 0]} material={materials.chrome}>
          <cylinderGeometry args={[0.032, 0.032, 0.2, 12]} />
        </mesh>
      ))}

      {/* === INTERIOR DETALLADO (SEGÚN REFERENCIA INTERIOR) === */}
      <mesh position={[0, 0.72, -0.48]} material={materials.vinylDash}>
        <boxGeometry args={[1.32, 0.23, 0.4]} />
      </mesh>
      {/* Visera superior del instrumental */}
      <mesh position={[-0.34, 0.85, -0.4]} material={materials.vinylDash}>
        <boxGeometry args={[0.46, 0.04, 0.22]} />
      </mesh>
      {/* Aplique símil madera */}
      <mesh position={[0.05, 0.73, -0.275]} material={materials.woodTrim}>
        <boxGeometry args={[1.16, 0.13, 0.02]} />
      </mesh>

      {/* Velocímetro y Tacómetro con agujas funcionales */}
      <mesh position={[-0.42, 0.74, -0.26]}>
        <circleGeometry args={[0.06, 24]} />
        <meshBasicMaterial map={materials.speedoTex} />
      </mesh>
      <group ref={speedNeedleRef} position={[-0.42, 0.74, -0.256]}>
        <mesh position={[0, 0.022, 0]}>
          <boxGeometry args={[0.006, 0.046, 0.002]} />
          <meshBasicMaterial color="#ef4444" />
        </mesh>
      </group>

      <mesh position={[-0.26, 0.74, -0.26]}>
        <circleGeometry args={[0.06, 24]} />
        <meshBasicMaterial map={materials.tachoTex} />
      </mesh>
      <group ref={rpmNeedleRef} position={[-0.26, 0.74, -0.256]}>
        <mesh position={[0, 0.022, 0]}>
          <boxGeometry args={[0.006, 0.046, 0.002]} />
          <meshBasicMaterial color="#ef4444" />
        </mesh>
      </group>

      {/* Volante deportivo 3 rayos */}
      <group position={[-0.34, 0.76, -0.14]} rotation={[-0.3, 0, 0]}>
        <group ref={steeringWheelRef}>
          <mesh>
            <torusGeometry args={[0.155, 0.017, 12, 32]} />
            <meshStandardMaterial color="#111317" roughness={0.5} />
          </mesh>
          <mesh material={materials.matteBlack}>
            <boxGeometry args={[0.29, 0.028, 0.012]} />
          </mesh>
          <mesh position={[0, -0.075, 0]} material={materials.matteBlack}>
            <boxGeometry args={[0.032, 0.14, 0.012]} />
          </mesh>
          <mesh position={[0, 0, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.015, 16]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.5} roughness={0.3} />
          </mesh>
        </group>
      </group>

      {/* Consola central y palanca de 4 velocidades */}
      <mesh position={[0, 0.43, -0.05]} material={materials.vinylDash}>
        <boxGeometry args={[0.26, 0.24, 0.84]} />
      </mesh>
      <group position={[0, 0.55, -0.08]}>
        <group ref={shifterRef}>
          <mesh position={[0, 0.11, 0]} material={materials.chrome}>
            <cylinderGeometry args={[0.008, 0.01, 0.22, 8]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} material={materials.matteBlack}>
            <sphereGeometry args={[0.025, 12, 12]} />
          </mesh>
        </group>
      </group>

      {/* Espejo retrovisor interior */}
      <mesh position={[0, 1.11, -0.44]} material={materials.matteBlack}>
        <boxGeometry args={[0.2, 0.055, 0.035]} />
      </mesh>

      {/* Butacas acanaladas con apoyacabezas y asiento trasero */}
      {[-0.36, 0.36].map((x, idx) => (
        <group key={idx} position={[x, 0.45, 0.32]}>
          <mesh material={materials.ribbedSeat}>
            <boxGeometry args={[0.46, 0.12, 0.46]} />
          </mesh>
          <mesh position={[0, 0.3, 0.18]} rotation={[0.16, 0, 0]} material={materials.ribbedSeat}>
            <boxGeometry args={[0.44, 0.54, 0.12]} />
          </mesh>
          <mesh position={[0, 0.62, 0.23]} material={materials.ribbedSeat}>
            <boxGeometry args={[0.2, 0.14, 0.09]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.5, 1.08]} material={materials.ribbedSeat}>
        <boxGeometry args={[1.26, 0.38, 0.54]} />
      </mesh>
    </group>
  );

  if (!hasGLB) {
    return proceduralTaunus;
  }

  return (
    <GLBErrorBoundary fallback={proceduralTaunus}>
      <Suspense fallback={proceduralTaunus}>
        <ExternalTaunusGLB
          url={glbUrl}
          crimsonPaint={materials.crimsonPaint}
          headlightMode={headlightMode}
          isBraking={isBraking}
        />
      </Suspense>
    </GLBErrorBoundary>
  );
}
