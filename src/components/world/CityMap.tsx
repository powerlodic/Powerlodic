import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Text, useGLTF } from '@react-three/drei';
import {
  CuboidCollider,
  RigidBody,
  type IntersectionEnterPayload,
  type IntersectionExitPayload,
} from '@react-three/rapier';
import type { BuildingZoneMeta, ZoneId } from '../../data/siteContent';
import { useGameStore, type AtmosphereMode } from '../../store/useGameStore';
import { createWetAsphaltTextures } from '../../utils/pbrTextures';
import { ModelErrorBoundary, useModelExists } from '../../utils/useModelExists';
import { DrivableCar } from './DrivableCar';

const DRACO_PATH = './draco/';
const GTA_CITY_URL = './models/gta-city.glb';

useGLTF.setDecoderPath(DRACO_PATH);

function isPlayerPayload(payload: IntersectionEnterPayload | IntersectionExitPayload): boolean {
  const rbUserData = payload.other.rigidBodyObject?.userData as { isPlayer?: boolean } | undefined;
  const rbName = payload.other.rigidBodyObject?.name;
  return Boolean(rbUserData?.isPlayer || rbName === 'player-character');
}

/**
 * Sleek Holographic Ground-Ring Zone Marker flat on the asphalt surface.
 * Replaces boxy rooftop billboards with minimalist AAA glowing street portals.
 */
function HolographicZoneMarker({
  meta,
  isActive,
}: {
  meta: BuildingZoneMeta;
  isActive: boolean;
}) {
  const setActiveZone = useGameStore((s) => s.setActiveZone);
  const openBuildingModal = useGameStore((s) => s.openBuildingModal);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * 0.55;
      const pulse = isActive ? 1.08 + Math.sin(t * 5) * 0.04 : 1 + Math.sin(t * 2) * 0.025;
      outerRingRef.current.scale.set(pulse, pulse, 1);
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = -t * 0.85;
    }
  });

  const groundPos: [number, number, number] = [meta.doorPos[0], 0.03, meta.doorPos[2]];

  return (
    <group position={groundPos}>
      {/* Rapier Sensor Volume for walking player */}
      <RigidBody
        type="fixed"
        colliders={false}
        sensor
        onIntersectionEnter={(payload) => {
          if (isPlayerPayload(payload) && useGameStore.getState().drivingCarId === null) {
            setActiveZone(meta.id);
          }
        }}
        onIntersectionExit={(payload) => {
          if (isPlayerPayload(payload)) {
            if (useGameStore.getState().activeZone === meta.id) {
              setActiveZone(null);
            }
          }
        }}
      >
        <CuboidCollider args={[2.5, 2.2, 2.5]} position={[0, 1.1, 0]} sensor />
      </RigidBody>

      {/* Razor-thin Holographic Light Rings flush on the asphalt */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          openBuildingModal(meta.id);
        }}
      >
        <mesh ref={outerRingRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.65, 1.78, 48]} />
          <meshStandardMaterial
            color={meta.accentColor}
            emissive={meta.accentColor}
            emissiveIntensity={isActive ? 2.8 : 1.5}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <mesh ref={innerRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <ringGeometry args={[1.1, 1.18, 36]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive={meta.accentColor}
            emissiveIntensity={isActive ? 2.1 : 1.0}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]}>
          <circleGeometry args={[1.68, 40]} />
          <meshBasicMaterial
            color={meta.accentColor}
            transparent
            opacity={isActive ? 0.22 : 0.08}
            depthWrite={false}
          />
        </mesh>

        {/* Minimal Ground-Level Label */}
        <Text
          position={[0, 0.04, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.38}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.12}
        >
          {meta.roofTitle}
          <meshStandardMaterial
            color="#ffffff"
            emissive={meta.accentColor}
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </Text>
      </group>
    </group>
  );
}

/**
 * Realistic GTA City Model Loader (./models/gta-city.glb with local ./draco/).
 * Auto-centers X/Z to [0, 0], aligns lowest asphalt surface exactly to Y = 0 via Box3,
 * enables shadows & envMapIntensity = 1.2 on all meshes, and wraps with solid trimesh physics.
 */
function RealisticGTACityModel() {
  const { scene } = useGLTF(GTA_CITY_URL, DRACO_PATH);

  const { cityScene, offset } = useMemo(() => {
    const clone = scene.clone(true);

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const applyEnv = (mat: THREE.Material) => {
          if ('envMapIntensity' in mat) {
            (mat as THREE.MeshStandardMaterial).envMapIntensity = 1.2;
            mat.needsUpdate = true;
          }
        };

        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(applyEnv);
        } else if (mesh.material) {
          applyEnv(mesh.material);
        }
      }
    });

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const center = new THREE.Vector3();
    box.getCenter(center);

    return {
      cityScene: clone,
      offset: [-center.x, -box.min.y, -center.z] as [number, number, number],
    };
  }, [scene]);

  return (
    <RigidBody type="fixed" colliders="trimesh">
      <primitive object={cityScene} position={offset} />
    </RigidBody>
  );
}

/**
 * Minimal Clean Asphalt Driving Grid Fallback (zero round/cartoony shapes).
 * Automatically active only until public/models/gta-city.glb is placed in public/models/.
 */
function MinimalAsphaltFallback({ atmosphere }: { atmosphere: AtmosphereMode }) {
  const asphalt = useMemo(() => createWetAsphaltTextures(), []);

  useEffect(() => {
    return () => {
      asphalt.map.dispose();
      asphalt.roughnessMap.dispose();
      asphalt.bumpMap.dispose();
    };
  }, [asphalt]);

  const roughness = atmosphere === 'night-rain' ? 0.18 : atmosphere === 'sunset' ? 0.34 : 0.62;
  const metalness = atmosphere === 'night-rain' ? 0.36 : atmosphere === 'sunset' ? 0.22 : 0.08;

  return (
    <group>
      {/* Solid Wet-Sheen Photorealistic Asphalt Ground Plane at Y = 0 */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[120, 0.5, 120]} position={[0, -0.5, 0]} friction={1.0} />
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[240, 240]} />
          <meshStandardMaterial
            map={asphalt.map}
            roughnessMap={asphalt.roughnessMap}
            bumpMap={asphalt.bumpMap}
            bumpScale={0.04}
            roughness={roughness}
            metalness={metalness}
            envMapIntensity={1.2}
          />
        </mesh>
      </RigidBody>

      {/* Crisp Boulevard Lane Markings */}
      <group position={[0, 0.012, 0]}>
        {/* North-South Double Yellow Divider */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.14, 0, 0]}>
          <planeGeometry args={[0.12, 160]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.55} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.14, 0, 0]}>
          <planeGeometry args={[0.12, 160]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.55} />
        </mesh>

        {/* East-West Double Yellow Divider */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.14]}>
          <planeGeometry args={[160, 0.12]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.55} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.14]}>
          <planeGeometry args={[160, 0.12]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.55} />
        </mesh>

        {/* White Dashed Lane Lines */}
        {[-5.5, 5.5].map((laneOffset) =>
          Array.from({ length: 16 }, (_, idx) => (idx - 7.5) * 9).map((coord) => (
            <group key={`lane-${laneOffset}-${coord}`}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[laneOffset, 0, coord]}>
                <planeGeometry args={[0.12, 3.4]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[coord, 0, laneOffset]}>
                <planeGeometry args={[3.4, 0.12]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
              </mesh>
            </group>
          ))
        )}
      </group>
    </group>
  );
}

/**
 * Safety world perimeter boundaries so neither player nor speeding Ferrari leaves the map.
 */
function WorldBoundaries() {
  const limit = 105;
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[limit, 12, 1]} position={[0, 6, -limit]} />
      <CuboidCollider args={[limit, 12, 1]} position={[0, 6, limit]} />
      <CuboidCollider args={[1, 12, limit]} position={[-limit, 6, 0]} />
      <CuboidCollider args={[1, 12, limit]} position={[limit, 6, 0]} />
    </RigidBody>
  );
}

export function CityMap() {
  const hasRealisticCity = useModelExists(GTA_CITY_URL);
  const siteContent = useGameStore((s) => s.siteContent);
  const atmosphere = useGameStore((s) => s.atmosphere);
  const activeZone = useGameStore((s) => s.activeZone);

  const zones: ZoneId[] = ['profil', 'project', 'about', 'kontak'];

  const drivableCars: {
    id: string;
    pos: [number, number, number];
    rot: [number, number, number];
    color: string;
  }[] = [
    { id: 'ferrari-rosso', pos: [-2.8, 0.2, 5.4], rot: [0, 0, 0], color: '#dc2626' },
    { id: 'ferrari-blu', pos: [4.2, 0.2, -9.5], rot: [0, Math.PI, 0], color: '#0284c7' },
    { id: 'ferrari-giallo', pos: [14.5, 0.2, -3.8], rot: [0, Math.PI / 2, 0], color: '#f59e0b' },
    { id: 'ferrari-bianco', pos: [-14.5, 0.2, 3.8], rot: [0, -Math.PI / 2, 0], color: '#f1f5f9' },
  ];

  return (
    <group>
      {/* Realistic GTA City GLB with trimesh physics & Box3 auto-grounding (or clean wet asphalt fallback) */}
      {hasRealisticCity ? (
        <ModelErrorBoundary fallback={<MinimalAsphaltFallback atmosphere={atmosphere} />}>
          <Suspense fallback={<MinimalAsphaltFallback atmosphere={atmosphere} />}>
            <RealisticGTACityModel />
          </Suspense>
        </ModelErrorBoundary>
      ) : (
        <MinimalAsphaltFallback atmosphere={atmosphere} />
      )}

      {/* 4 Drivable GTA Ferrari Sports Cars */}
      <Suspense fallback={null}>
        {drivableCars.map((car) => (
          <ModelErrorBoundary key={car.id} fallback={null}>
            <DrivableCar
              id={car.id}
              initialPosition={car.pos}
              initialRotation={car.rot}
              color={car.color}
            />
          </ModelErrorBoundary>
        ))}
      </Suspense>

      {/* 4 Sleek Holographic Ground-Ring Website Zones along the Boulevard */}
      {zones.map((zoneId) => (
        <HolographicZoneMarker
          key={zoneId}
          meta={siteContent.buildings[zoneId]}
          isActive={activeZone === zoneId}
        />
      ))}

      <WorldBoundaries />
    </group>
  );
}
