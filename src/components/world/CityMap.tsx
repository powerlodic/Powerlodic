import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Text, useAnimations, useGLTF, useTexture } from '@react-three/drei';
import {
  CuboidCollider,
  RigidBody,
  type IntersectionEnterPayload,
  type IntersectionExitPayload,
} from '@react-three/rapier';
import type { BuildingZoneMeta, ZoneId } from '../../data/siteContent';
import { useGameStore, type AtmosphereMode } from '../../store/useGameStore';
import {
  createGlassFacadeTextures,
  createSidewalkConcreteTextures,
  createWetAsphaltTextures,
} from '../../utils/pbrTextures';
import { ModelErrorBoundary } from '../../utils/useModelExists';

const DRACO_PATH = './draco/';
const LANDMARK_URL = './models/city-landmark.glb';
const FERRARI_URL = './models/ferrari.glb';
const BRICK_DIFFUSE_URL = './textures/brick_diffuse.jpg';
const BRICK_BUMP_URL = './textures/brick_bump.jpg';
const GRASS_URL = './textures/grass.jpg';

useGLTF.setDecoderPath(DRACO_PATH);

function isPlayerPayload(payload: IntersectionEnterPayload | IntersectionExitPayload): boolean {
  const rbUserData = payload.other.rigidBodyObject?.userData as { isPlayer?: boolean } | undefined;
  const rbName = payload.other.rigidBodyObject?.name;
  return Boolean(rbUserData?.isPlayer || rbName === 'player-character');
}

/**
 * Interactive Door Sensor + Glowing Holographic Entry Ring for each Building Zone.
 */
function BuildingDoorSensor({
  meta,
  isActive,
}: {
  meta: BuildingZoneMeta;
  isActive: boolean;
}) {
  const setActiveZone = useGameStore((s) => s.setActiveZone);
  const openBuildingModal = useGameStore((s) => s.openBuildingModal);
  const ringRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.6;
      const scale = isActive ? 1.12 + Math.sin(t * 5) * 0.06 : 1 + Math.sin(t * 2.2) * 0.03;
      ringRef.current.scale.set(scale, scale, 1);
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = -t * 0.9;
    }
  });

  return (
    <group position={meta.doorPos} rotation={[0, meta.rotationY, 0]}>
      <RigidBody
        type="fixed"
        colliders={false}
        sensor
        onIntersectionEnter={(payload) => {
          if (isPlayerPayload(payload)) {
            setActiveZone(meta.id);
          }
        }}
        onIntersectionExit={(payload) => {
          if (isPlayerPayload(payload)) {
            const current = useGameStore.getState().activeZone;
            if (current === meta.id) {
              setActiveZone(null);
            }
          }
        }}
      >
        <CuboidCollider args={[2.5, 2.2, 2.5]} sensor />
      </RigidBody>

      <group
        position={[0, -1.22, 0]}
        onClick={(e) => {
          e.stopPropagation();
          openBuildingModal(meta.id);
        }}
      >
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.45, 1.72, 36]} />
          <meshStandardMaterial
            color={meta.accentColor}
            emissive={meta.accentColor}
            emissiveIntensity={isActive ? 3.2 : 1.7}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <mesh ref={innerRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[0.85, 0.98, 6]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive={meta.accentColor}
            emissiveIntensity={isActive ? 2.4 : 1.1}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <circleGeometry args={[1.5, 32]} />
          <meshBasicMaterial
            color={meta.accentColor}
            transparent
            opacity={isActive ? 0.28 : 0.12}
          />
        </mesh>
      </group>

      <Text
        position={[0, 1.45, 0]}
        fontSize={0.34}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.03}
        outlineColor="#020617"
      >
        {isActive ? `[E] MASUK ${meta.roofTitle}` : meta.roofTitle}
      </Text>
    </group>
  );
}

/**
 * 1. CITY LANDMARK — Official Three.js LittlestTokyo.glb (./models/city-landmark.glb)
 * Features animated tram & spinning rooftop propeller via useAnimations, Draco local decoding,
 * Rapier cuboid physics collider, and dynamic 3D rooftop title for the PROJECT zone.
 */
function CityLandmarkModel({
  meta,
  atmosphere,
}: {
  meta: BuildingZoneMeta;
  atmosphere: AtmosphereMode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(LANDMARK_URL, DRACO_PATH);
  const { actions, names } = useAnimations(animations, groupRef);

  const scale = 0.028;

  // Configure shadows & compute exact grounding Y offset once
  const groundOffset = useMemo(() => {
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const center = new THREE.Vector3();
    box.getCenter(center);
    return {
      x: -center.x * scale,
      y: -box.min.y * scale + 0.16,
      z: -center.z * scale,
      height: (box.max.y - box.min.y) * scale,
    };
  }, [scene]);

  // Play LittlestTokyo built-in tram & propeller animation ('Take 001')
  useEffect(() => {
    const clipName = names[0];
    if (!clipName) return;
    const action = actions[clipName];
    if (action) {
      action.reset().setLoop(THREE.LoopRepeat, Infinity).play();
    }
    return () => {
      action?.stop();
    };
  }, [actions, names]);

  const neonIntensity = atmosphere === 'clear-day' ? 1.15 : 2.3;
  const signY = Math.max(15.2, groundOffset.height + 2.1);

  return (
    <group position={[meta.position[0] + 0.8, 0, meta.position[2] - 0.8]}>
      {/* Solid Rapier Cuboid Collider wrapping the landmark diorama */}
      <RigidBody type="fixed" colliders="cuboid">
        <group
          ref={groupRef}
          position={[groundOffset.x, groundOffset.y, groundOffset.z]}
          rotation={[0, meta.rotationY, 0]}
          scale={scale}
        >
          <primitive object={scene} />
        </group>
      </RigidBody>

      {/* Dynamic 3D Rooftop Signage above LittlestTokyo Landmark (Synced to Live Web CMS) */}
      <group position={[0, signY, 0]} rotation={[0, meta.rotationY, 0]}>
        <mesh position={[0, 0, -0.12]}>
          <boxGeometry args={[9.8, 2.2, 0.22]} />
          <meshStandardMaterial color="#090d16" roughness={0.35} metalness={0.75} />
        </mesh>
        <mesh position={[0, 1.08, 0.02]}>
          <boxGeometry args={[9.9, 0.1, 0.1]} />
          <meshStandardMaterial
            color={meta.accentColor}
            emissive={meta.accentColor}
            emissiveIntensity={neonIntensity}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -1.08, 0.02]}>
          <boxGeometry args={[9.9, 0.1, 0.1]} />
          <meshStandardMaterial
            color={meta.accentColor}
            emissive={meta.accentColor}
            emissiveIntensity={neonIntensity}
            toneMapped={false}
          />
        </mesh>
        <Text
          position={[0, 0.2, 0.08]}
          fontSize={1.06}
          maxWidth={9.2}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.08}
        >
          {meta.roofTitle}
          <meshStandardMaterial
            color="#ffffff"
            emissive={meta.accentColor}
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </Text>
        <Text
          position={[0, -0.58, 0.08]}
          fontSize={0.28}
          maxWidth={8.8}
          color="#cbd5e1"
          anchorX="center"
          anchorY="middle"
        >
          {meta.district.toUpperCase()}
        </Text>
      </group>
    </group>
  );
}

function CityLandmark({
  meta,
  atmosphere,
}: {
  meta: BuildingZoneMeta;
  atmosphere: AtmosphereMode;
}) {
  return (
    <ModelErrorBoundary
      fallback={<ModernSkyscraper meta={meta} height={22} seed={202} atmosphere={atmosphere} />}
    >
      <Suspense
        fallback={<ModernSkyscraper meta={meta} height={22} seed={202} atmosphere={atmosphere} />}
      >
        <CityLandmarkModel meta={meta} atmosphere={atmosphere} />
      </Suspense>
    </ModelErrorBoundary>
  );
}

/**
 * 2A. MODERN GLASS SKYSCRAPER (Profil, About, Kontak Zones)
 * Reflective glass curtain wall (metalness: 0.9, roughness: 0.1), concrete structural frame,
 * lobby terrace canopy, and glowing live-editable 3D rooftop signage.
 */
function ModernSkyscraper({
  meta,
  height,
  seed,
  atmosphere,
}: {
  meta: BuildingZoneMeta;
  height: number;
  seed: number;
  atmosphere: AtmosphereMode;
}) {
  const facade = useMemo(
    () => createGlassFacadeTextures(meta.accentColor, seed),
    [meta.accentColor, seed]
  );

  useEffect(() => {
    return () => {
      facade.map.dispose();
      facade.emissiveMap.dispose();
      facade.roughnessMap.dispose();
    };
  }, [facade]);

  const windowGlowIntensity =
    atmosphere === 'night-rain' ? 1.9 : atmosphere === 'sunset' ? 1.1 : 0.22;
  const neonIntensity = atmosphere === 'clear-day' ? 1.15 : 2.35;

  const width = 11.4;
  const depth = 11.4;

  return (
    <group position={meta.position}>
      {/* Solid Skyscraper Physics Collider */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[width / 2, height / 2, depth / 2]} position={[0, height / 2, 0]} />
      </RigidBody>

      {/* Architectural Concrete Podium & Terrace Step */}
      <mesh castShadow receiveShadow position={[0, 1.9, 0]}>
        <boxGeometry args={[width + 1.0, 3.8, depth + 1.0]} />
        <meshStandardMaterial color="#334155" roughness={0.62} metalness={0.22} />
      </mesh>

      {/* Highly Reflective Glass Curtain-Wall Tower (metalness: 0.9, roughness: 0.1) */}
      <mesh castShadow receiveShadow position={[0, height / 2 + 1.5, 0]}>
        <boxGeometry args={[width, height - 2.6, depth]} />
        <meshPhysicalMaterial
          map={facade.map}
          emissiveMap={facade.emissiveMap}
          emissive="#ffffff"
          emissiveIntensity={windowGlowIntensity}
          metalness={0.9}
          roughness={0.1}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Concrete Corner Structural Columns & Horizontal Floor Bands */}
      {[
        [-width / 2 - 0.16, -depth / 2 - 0.16],
        [width / 2 + 0.16, -depth / 2 - 0.16],
        [-width / 2 - 0.16, depth / 2 + 0.16],
        [width / 2 + 0.16, depth / 2 + 0.16],
      ].map(([px, pz], i) => (
        <mesh key={i} castShadow receiveShadow position={[px, height / 2, pz]}>
          <boxGeometry args={[0.62, height + 0.4, 0.62]} />
          <meshStandardMaterial color="#475569" roughness={0.65} metalness={0.25} />
        </mesh>
      ))}

      {/* Concrete Mid-Tower Skydeck Band */}
      <mesh castShadow receiveShadow position={[0, height * 0.52, 0]}>
        <boxGeometry args={[width + 0.55, 0.55, depth + 0.55]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.35} />
      </mesh>

      {/* Glowing Neon Crown Frame */}
      <mesh position={[0, height + 0.25, 0]}>
        <boxGeometry args={[width + 0.55, 0.26, depth + 0.55]} />
        <meshStandardMaterial
          color={meta.accentColor}
          emissive={meta.accentColor}
          emissiveIntensity={neonIntensity}
          toneMapped={false}
        />
      </mesh>

      {/* Rooftop Parapet & Mechanical Penthouse */}
      <mesh castShadow receiveShadow position={[0, height + 0.85, 0]}>
        <boxGeometry args={[width - 1.2, 1.1, depth - 1.2]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.45} />
      </mesh>
      <mesh castShadow position={[0, height + 1.85, 0]}>
        <boxGeometry args={[4.4, 1.4, 4.4]} />
        <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.6} />
      </mesh>

      {/* Dynamic 3D Rooftop Billboard Signage (Live Web Editor Synced) */}
      <group position={[0, height + 3.25, 0]} rotation={[0, meta.rotationY, 0]}>
        <mesh position={[-3.2, -1.0, -0.1]}>
          <boxGeometry args={[0.2, 2.0, 0.2]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[3.2, -1.0, -0.1]}>
          <boxGeometry args={[0.2, 2.0, 0.2]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh castShadow position={[0, 0, -0.12]}>
          <boxGeometry args={[9.4, 2.2, 0.22]} />
          <meshStandardMaterial color="#090d16" roughness={0.35} metalness={0.7} />
        </mesh>
        <mesh position={[0, 1.08, 0.02]}>
          <boxGeometry args={[9.5, 0.1, 0.1]} />
          <meshStandardMaterial
            color={meta.accentColor}
            emissive={meta.accentColor}
            emissiveIntensity={neonIntensity}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -1.08, 0.02]}>
          <boxGeometry args={[9.5, 0.1, 0.1]} />
          <meshStandardMaterial
            color={meta.accentColor}
            emissive={meta.accentColor}
            emissiveIntensity={neonIntensity}
            toneMapped={false}
          />
        </mesh>
        <Text
          position={[0, 0.18, 0.08]}
          fontSize={1.08}
          maxWidth={8.8}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.08}
        >
          {meta.roofTitle}
          <meshStandardMaterial
            color="#ffffff"
            emissive={meta.accentColor}
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </Text>
        <Text
          position={[0, -0.58, 0.08]}
          fontSize={0.28}
          maxWidth={8.4}
          color="#cbd5e1"
          anchorX="center"
          anchorY="middle"
        >
          {meta.district.toUpperCase()}
        </Text>
      </group>

      {/* Lobby Entrance Terrace, Columns & Glowing Portal */}
      <group rotation={[0, meta.rotationY, 0]}>
        <mesh castShadow receiveShadow position={[0, 3.45, 7.0]}>
          <boxGeometry args={[5.8, 0.26, 2.8]} />
          <meshPhysicalMaterial color="#1e293b" roughness={0.18} metalness={0.75} clearcoat={0.9} />
        </mesh>
        {/* Terrace Support Pillars */}
        <mesh castShadow position={[-2.5, 1.75, 8.1]}>
          <cylinderGeometry args={[0.14, 0.16, 3.3, 12]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.85} />
        </mesh>
        <mesh castShadow position={[2.5, 1.75, 8.1]}>
          <cylinderGeometry args={[0.14, 0.16, 3.3, 12]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.85} />
        </mesh>
        {/* Glowing Lobby Glass Door */}
        <mesh position={[0, 1.7, 6.22]}>
          <planeGeometry args={[4.4, 3.1]} />
          <meshStandardMaterial
            color={meta.accentColor}
            emissive={meta.accentColor}
            emissiveIntensity={atmosphere === 'clear-day' ? 0.55 : 1.4}
            transparent
            opacity={0.78}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 2B. MODERN 2-STORY BRICK HOUSE (4 Residential Units)
 * Uses official Three.js PBR brick_diffuse.jpg + brick_bump.jpg, pitched tile roof,
 * warm night-glowing glass windows, front terrace porch, and yard fence with physics colliders.
 */
function ModernBrickHouse({
  position,
  rotationY,
  roofColor,
  brickMap,
  brickBump,
  atmosphere,
}: {
  position: [number, number, number];
  rotationY: number;
  roofColor: string;
  brickMap: THREE.Texture;
  brickBump: THREE.Texture;
  atmosphere: AtmosphereMode;
}) {
  const windowGlow =
    atmosphere === 'night-rain' ? 2.15 : atmosphere === 'sunset' ? 1.35 : 0.1;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main House Physics Collider */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[3.9, 3.4, 3.5]} position={[0, 3.4, 0]} />
      </RigidBody>

      {/* Foundation Slab & Front Porch Terrace */}
      <mesh castShadow receiveShadow position={[0, 0.2, 0.5]}>
        <boxGeometry args={[8.4, 0.4, 8.2]} />
        <meshStandardMaterial color="#475569" roughness={0.78} metalness={0.1} />
      </mesh>

      {/* 2-Story Brick Exterior Walls */}
      <mesh castShadow receiveShadow position={[0, 3.15, 0]}>
        <boxGeometry args={[7.6, 5.5, 6.6]} />
        <meshStandardMaterial
          map={brickMap}
          bumpMap={brickBump}
          bumpScale={0.08}
          roughness={0.82}
          metalness={0.05}
        />
      </mesh>

      {/* White Concrete Trim Belt Between Floor 1 and Floor 2 */}
      <mesh castShadow receiveShadow position={[0, 3.05, 0]}>
        <boxGeometry args={[7.9, 0.28, 6.9]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.55} metalness={0.08} />
      </mesh>

      {/* Pitched Architectural Gable/Hip Tile Roof */}
      <mesh castShadow receiveShadow position={[0, 7.15, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[6.1, 2.6, 4]} />
        <meshStandardMaterial color={roofColor} roughness={0.62} metalness={0.18} />
      </mesh>

      {/* Modern Front Porch Canopy + Timber Pillars */}
      <mesh castShadow receiveShadow position={[0, 2.95, 4.15]}>
        <boxGeometry args={[4.6, 0.22, 1.85]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.4} />
      </mesh>
      <mesh castShadow position={[-2.05, 1.65, 4.85]}>
        <boxGeometry args={[0.18, 2.5, 0.18]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
      </mesh>
      <mesh castShadow position={[2.05, 1.65, 4.85]}>
        <boxGeometry args={[0.18, 2.5, 0.18]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
      </mesh>

      {/* Solid Teak Front Door */}
      <mesh castShadow position={[0, 1.48, 3.33]}>
        <boxGeometry args={[1.28, 2.25, 0.12]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.55} metalness={0.12} />
      </mesh>

      {/* Warm Glowing Glass Windows (Ground + 2nd Floor Front & Sides) */}
      {[
        [-2.25, 1.65, 3.34, 1.55, 1.35],
        [2.25, 1.65, 3.34, 1.55, 1.35],
        [-2.1, 4.55, 3.34, 1.75, 1.4],
        [2.1, 4.55, 3.34, 1.75, 1.4],
        [0, 4.55, 3.34, 1.25, 1.4],
      ].map(([wx, wy, wz, ww, wh], idx) => (
        <group key={`win-f-${idx}`} position={[wx, wy, wz]}>
          <mesh>
            <boxGeometry args={[ww + 0.16, wh + 0.16, 0.08]} />
            <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[ww, wh]} />
            <meshPhysicalMaterial
              color="#1e293b"
              emissive="#fbbf24"
              emissiveIntensity={windowGlow}
              roughness={0.08}
              metalness={0.75}
              clearcoat={1}
              toneMapped={windowGlow <= 1.2}
            />
          </mesh>
        </group>
      ))}

      {/* Side Windows */}
      {[-3.84, 3.84].map((sideX, sIdx) =>
        [-1.3, 1.3].map((wz, wIdx) => (
          <mesh
            key={`win-s-${sIdx}-${wIdx}`}
            position={[sideX, 4.55, wz]}
            rotation={[0, sideX > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
          >
            <planeGeometry args={[1.5, 1.3]} />
            <meshPhysicalMaterial
              color="#1e293b"
              emissive="#fde68a"
              emissiveIntensity={windowGlow * 0.9}
              roughness={0.1}
              metalness={0.7}
            />
          </mesh>
        ))
      )}

      {/* Porch Warm Wall Sconce Light */}
      <mesh position={[0.92, 2.15, 3.38]}>
        <boxGeometry args={[0.16, 0.34, 0.14]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#f59e0b"
          emissiveIntensity={atmosphere === 'clear-day' ? 0.3 : 2.5}
          toneMapped={false}
        />
      </mesh>

      {/* Perimeter Yard Fence (Left, Right, Back & Front Split Gate) */}
      <group>
        {/* Left & Right Fence Rails */}
        {[-5.2, 5.2].map((fx, i) => (
          <RigidBody key={`fence-side-${i}`} type="fixed" colliders="cuboid">
            <mesh castShadow receiveShadow position={[fx, 0.55, 0.6]}>
              <boxGeometry args={[0.18, 1.05, 11.4]} />
              <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.35} />
            </mesh>
          </RigidBody>
        ))}
        {/* Back Fence */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh castShadow receiveShadow position={[0, 0.55, -5.0]}>
            <boxGeometry args={[10.6, 1.05, 0.18]} />
            <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.35} />
          </mesh>
        </RigidBody>
        {/* Front Split Fence (Leaves open walkway to terrace) */}
        {[-3.45, 3.45].map((fx, i) => (
          <RigidBody key={`fence-front-${i}`} type="fixed" colliders="cuboid">
            <mesh castShadow receiveShadow position={[fx, 0.55, 6.2]}>
              <boxGeometry args={[3.6, 1.05, 0.18]} />
              <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.35} />
            </mesh>
          </RigidBody>
        ))}
      </group>
    </group>
  );
}

/**
 * 2. BUILDINGS AND HOUSES COMPOSITE
 * Renders the 3 reflective glass skyscrapers (Profil, About, Kontak),
 * the 4 brick PBR modern 2-story residential houses, and all 4 zone door sensors.
 */
function BuildingsAndHouses({ atmosphere }: { atmosphere: AtmosphereMode }) {
  const siteContent = useGameStore((s) => s.siteContent);
  const [brickMap, brickBump] = useTexture([BRICK_DIFFUSE_URL, BRICK_BUMP_URL]);

  useMemo(() => {
    [brickMap, brickBump].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 2.2);
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    });
    brickMap.colorSpace = THREE.SRGBColorSpace;
    brickBump.colorSpace = THREE.NoColorSpace;
  }, [brickMap, brickBump]);

  const skyscrapers: { meta: BuildingZoneMeta; height: number; seed: number }[] = [
    { meta: siteContent.buildings.profil, height: 21, seed: 101 },
    { meta: siteContent.buildings.about, height: 18.5, seed: 303 },
    { meta: siteContent.buildings.kontak, height: 22.5, seed: 404 },
  ];

  const houses: {
    pos: [number, number, number];
    rotY: number;
    roofColor: string;
  }[] = [
    { pos: [-37.5, 0, -18], rotY: Math.PI / 2, roofColor: '#7c2d12' },
    { pos: [-37.5, 0, 18], rotY: Math.PI / 2, roofColor: '#334155' },
    { pos: [37.5, 0, -18], rotY: -Math.PI / 2, roofColor: '#7c2d12' },
    { pos: [37.5, 0, 18], rotY: -Math.PI / 2, roofColor: '#1e293b' },
  ];

  return (
    <group>
      {/* 3 Modern Reflective Glass Skyscrapers */}
      {skyscrapers.map(({ meta, height, seed }) => (
        <ModernSkyscraper
          key={meta.id}
          meta={meta}
          height={height}
          seed={seed}
          atmosphere={atmosphere}
        />
      ))}

      {/* 4 Modern 2-Story Brick Houses in Residential Blocks */}
      {houses.map((house, idx) => (
        <ModernBrickHouse
          key={`house-${idx}`}
          position={house.pos}
          rotationY={house.rotY}
          roofColor={house.roofColor}
          brickMap={brickMap}
          brickBump={brickBump}
          atmosphere={atmosphere}
        />
      ))}
    </group>
  );
}

/**
 * Official Three.js Ferrari Sports Car (./models/ferrari.glb) with custom clearcoat paint & Rapier collider.
 */
function FerrariSportsCar({
  position,
  rotationY,
  paintColor,
  atmosphere,
}: {
  position: [number, number, number];
  rotationY: number;
  paintColor: string;
  atmosphere: AtmosphereMode;
}) {
  const { scene } = useGLTF(FERRARI_URL, DRACO_PATH);

  const { carScene, groundOffsetY } = useMemo(() => {
    const clone = scene.clone(true);
    const bodyPaintMat = new THREE.MeshPhysicalMaterial({
      color: paintColor,
      metalness: 0.85,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });

    const headlightGlow = atmosphere === 'clear-day' ? 0.5 : 2.6;
    const taillightGlow = atmosphere === 'clear-day' ? 0.4 : 2.4;

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (mat?.name === 'Body_Color') {
          mesh.material = bodyPaintMat;
        } else if (mat?.name === 'Taillight_Glass') {
          const tailMat = mat.clone();
          tailMat.emissive = new THREE.Color('#ff1e1e');
          tailMat.emissiveIntensity = taillightGlow;
          tailMat.toneMapped = false;
          mesh.material = tailMat;
        } else if (mat?.name === 'Projector_Glass' || mat?.name === 'Turn_Signal_LED') {
          const headMat = mat.clone();
          headMat.emissive = new THREE.Color('#e0f2fe');
          headMat.emissiveIntensity = headlightGlow;
          headMat.toneMapped = false;
          mesh.material = headMat;
        }
      }
    });

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    return {
      carScene: clone,
      groundOffsetY: -box.min.y + 0.02,
    };
  }, [atmosphere, paintColor, scene]);

  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotationY, 0]} colliders={false}>
      <CuboidCollider args={[1.08, 0.65, 2.3]} position={[0, 0.65, 0]} />
      <primitive object={carScene} position={[0, groundOffsetY, 0]} />
    </RigidBody>
  );
}

/**
 * Automatic LED Street Lamp that glows warmly in Golden Sunset & brightly in Night Rain.
 */
function StreetLamp({
  position,
  rotationY = 0,
  atmosphere,
}: {
  position: [number, number, number];
  rotationY?: number;
  atmosphere: AtmosphereMode;
}) {
  const glow = atmosphere === 'night-rain' ? 3.4 : atmosphere === 'sunset' ? 2.2 : 0.25;
  const lampColor = atmosphere === 'night-rain' ? '#bae6fd' : '#fde68a';

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh castShadow position={[0, 3.1, 0]}>
        <cylinderGeometry args={[0.075, 0.11, 6.2, 10]} />
        <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.8} />
      </mesh>
      <mesh castShadow position={[0.75, 6.08, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.055, 0.065, 1.5, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.8} />
      </mesh>
      <mesh position={[1.38, 5.98, 0]}>
        <boxGeometry args={[0.54, 0.12, 0.24]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive={lampColor}
          emissiveIntensity={glow}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Central Roundabout Plaza Monument with Orbiting Neon Halo.
 */
function CentralPlazaMonument({
  brandName,
  atmosphere,
}: {
  brandName: string;
  atmosphere: AtmosphereMode;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const accent = atmosphere === 'night-rain' ? '#38bdf8' : '#f59e0b';

  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.y = state.clock.elapsedTime * 0.45;
      ringRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.6) * 0.18;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      <RigidBody type="fixed" colliders="hull">
        <mesh receiveShadow position={[0, 0.08, 0]}>
          <cylinderGeometry args={[5.4, 5.7, 0.16, 48]} />
          <meshStandardMaterial color="#334155" roughness={0.48} metalness={0.28} />
        </mesh>
      </RigidBody>

      <mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3.4, 36]} />
        <meshPhysicalMaterial
          color="#0c4a6e"
          roughness={0.06}
          metalness={0.45}
          clearcoat={1}
          clearcoatRoughness={0.04}
        />
      </mesh>

      <RigidBody type="fixed" colliders="cuboid">
        <mesh castShadow receiveShadow position={[0, 0.72, 0]}>
          <cylinderGeometry args={[1.1, 1.45, 1.1, 24]} />
          <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.75} />
        </mesh>
      </RigidBody>

      <mesh castShadow position={[0, 2.45, 0]}>
        <octahedronGeometry args={[0.72, 0]} />
        <meshPhysicalMaterial
          color="#0f172a"
          emissive={accent}
          emissiveIntensity={1.6}
          roughness={0.1}
          metalness={0.9}
          clearcoat={1}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={ringRef} position={[0, 2.45, 0]}>
        <torusGeometry args={[1.38, 0.055, 12, 48]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>

      <Text
        position={[0, 4.3, 0]}
        fontSize={0.55}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.14}
      >
        {brandName}
        <meshStandardMaterial
          color="#ffffff"
          emissive={accent}
          emissiveIntensity={1.5}
          toneMapped={false}
        />
      </Text>
    </group>
  );
}

/**
 * 3. ROADS, SIDEWALKS, PARK LAWNS (grass.jpg), STREET LAMPS & 4 FERRARI SPORTS CARS
 */
function RoadsAndVehicles({ atmosphere }: { atmosphere: AtmosphereMode }) {
  const siteContent = useGameStore((s) => s.siteContent);
  const asphalt = useMemo(() => createWetAsphaltTextures(), []);
  const concrete = useMemo(() => createSidewalkConcreteTextures(), []);
  const grassMap = useTexture(GRASS_URL);

  useMemo(() => {
    grassMap.wrapS = THREE.RepeatWrapping;
    grassMap.wrapT = THREE.RepeatWrapping;
    grassMap.repeat.set(6, 6);
    grassMap.anisotropy = 8;
    grassMap.colorSpace = THREE.SRGBColorSpace;
    grassMap.needsUpdate = true;
  }, [grassMap]);

  useEffect(() => {
    return () => {
      asphalt.map.dispose();
      asphalt.roughnessMap.dispose();
      asphalt.bumpMap.dispose();
      concrete.map.dispose();
      concrete.roughnessMap.dispose();
    };
  }, [asphalt, concrete]);

  const asphaltRoughness =
    atmosphere === 'night-rain' ? 0.2 : atmosphere === 'sunset' ? 0.36 : 0.68;
  const asphaltMetalness =
    atmosphere === 'night-rain' ? 0.35 : atmosphere === 'sunset' ? 0.2 : 0.08;

  const sidewalkBlocks: [number, number, number][] = [
    [-20, 0.07, -20],
    [20, 0.07, -20],
    [-20, 0.07, 20],
    [20, 0.07, 20],
  ];

  // Park & residential green grass lawns using ./textures/grass.jpg
  const parkLawns: { pos: [number, number, number]; size: [number, number] }[] = [
    { pos: [-37.5, 0.03, -20], size: [14.5, 22] },
    { pos: [-37.5, 0.03, 20], size: [14.5, 22] },
    { pos: [37.5, 0.03, -20], size: [14.5, 22] },
    { pos: [37.5, 0.03, 20], size: [14.5, 22] },
    { pos: [-20, 0.03, -37.5], size: [22, 13] },
    { pos: [20, 0.03, -37.5], size: [22, 13] },
    { pos: [-20, 0.03, 37.5], size: [22, 13] },
    { pos: [20, 0.03, 37.5], size: [22, 13] },
  ];

  const streetLamps: { pos: [number, number, number]; rot: number }[] = [
    { pos: [-9.8, 0, -11], rot: 0 },
    { pos: [-9.8, 0, -26], rot: 0 },
    { pos: [9.8, 0, -11], rot: Math.PI },
    { pos: [9.8, 0, -26], rot: Math.PI },
    { pos: [-9.8, 0, 11], rot: 0 },
    { pos: [-9.8, 0, 26], rot: 0 },
    { pos: [9.8, 0, 11], rot: Math.PI },
    { pos: [9.8, 0, 26], rot: Math.PI },
    { pos: [-17, 0, -9.8], rot: -Math.PI / 2 },
    { pos: [17, 0, -9.8], rot: -Math.PI / 2 },
    { pos: [-17, 0, 9.8], rot: Math.PI / 2 },
    { pos: [17, 0, 9.8], rot: Math.PI / 2 },
  ];

  const ferraris: {
    pos: [number, number, number];
    rotY: number;
    color: string;
  }[] = [
    { pos: [-6.4, 0, -16.8], rotY: 0, color: '#dc2626' }, // Rosso Corsa Red
    { pos: [6.4, 0, -19.2], rotY: Math.PI, color: '#0284c7' }, // Blu Corsa Metallic
    { pos: [17.8, 0, -6.4], rotY: -Math.PI / 2, color: '#f59e0b' }, // Giallo Modena Gold
    { pos: [-17.8, 0, 6.4], rotY: Math.PI / 2, color: '#f1f5f9' }, // Bianco Avus Pearl
  ];

  return (
    <group>
      {/* 4-Lane Wet Reflective Asphalt Ground + Physics Floor */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[80, 0.5, 80]} position={[0, -0.5, 0]} />
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[160, 160]} />
          <meshStandardMaterial
            map={asphalt.map}
            roughnessMap={asphalt.roughnessMap}
            bumpMap={asphalt.bumpMap}
            bumpScale={0.04}
            roughness={asphaltRoughness}
            metalness={asphaltMetalness}
          />
        </mesh>
      </RigidBody>

      {/* 4-Lane Road Markings: Double Yellow Center, White Dashed Lane Dividers & Crosswalks */}
      <group position={[0, 0.016, 0]}>
        {/* North-South Double Yellow Center Lines */}
        {[-28, 28].map((zPos, i) => (
          <group key={`ns-yellow-${i}`} position={[0, 0, zPos]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.14, 0, 0]}>
              <planeGeometry args={[0.12, 34]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.5} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.14, 0, 0]}>
              <planeGeometry args={[0.12, 34]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.5} />
            </mesh>
          </group>
        ))}

        {/* East-West Double Yellow Center Lines */}
        {[-28, 28].map((xPos, i) => (
          <group key={`ew-yellow-${i}`} position={[xPos, 0, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.14]}>
              <planeGeometry args={[34, 0.12]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.5} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.14]}>
              <planeGeometry args={[34, 0.12]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.5} />
            </mesh>
          </group>
        ))}

        {/* White Dashed 4-Lane Dividers (North-South & East-West) */}
        {[-4.5, 4.5].map((laneOffset) =>
          [-38, -32, -26, -20, -14, 14, 20, 26, 32, 38].map((pos) => (
            <group key={`dash-${laneOffset}-${pos}`}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[laneOffset, 0, pos]}>
                <planeGeometry args={[0.12, 2.4]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[pos, 0, laneOffset]}>
                <planeGeometry args={[2.4, 0.12]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
              </mesh>
            </group>
          ))
        )}

        {/* Zebra Crosswalks surrounding Central Plaza */}
        {[-10.2, 10.2].map((zCross) =>
          [-6.4, -4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8, 6.4].map((xStripe) => (
            <mesh
              key={`cw-ns-${zCross}-${xStripe}`}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[xStripe, 0, zCross]}
            >
              <planeGeometry args={[0.78, 2.4]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
            </mesh>
          ))
        )}
        {[-10.2, 10.2].map((xCross) =>
          [-6.4, -4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8, 6.4].map((zStripe) => (
            <mesh
              key={`cw-ew-${xCross}-${zStripe}`}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[xCross, 0, zStripe]}
            >
              <planeGeometry args={[2.4, 0.78]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
            </mesh>
          ))
        )}
      </group>

      {/* 4 Raised Concrete Sidewalk Plazas */}
      {sidewalkBlocks.map((pos, idx) => (
        <RigidBody key={`sidewalk-${idx}`} type="fixed" colliders="cuboid">
          <mesh receiveShadow position={pos}>
            <boxGeometry args={[21, 0.14, 21]} />
            <meshStandardMaterial
              map={concrete.map}
              roughnessMap={concrete.roughnessMap}
              roughness={atmosphere === 'night-rain' ? 0.35 : 0.78}
              metalness={0.12}
            />
          </mesh>
        </RigidBody>
      ))}

      {/* Lush Urban Green Parks & Residential Lawns using ./textures/grass.jpg */}
      {parkLawns.map((lawn, idx) => (
        <mesh
          key={`park-${idx}`}
          receiveShadow
          rotation={[-Math.PI / 2, 0, 0]}
          position={lawn.pos}
        >
          <planeGeometry args={lawn.size} />
          <meshStandardMaterial
            map={grassMap}
            roughness={atmosphere === 'night-rain' ? 0.65 : 0.92}
            metalness={0.04}
          />
        </mesh>
      ))}

      {/* Central Roundabout Monument */}
      <CentralPlazaMonument brandName={siteContent.brandName} atmosphere={atmosphere} />

      {/* 12 Automatic LED Street Lamps */}
      {streetLamps.map((lamp, idx) => (
        <StreetLamp
          key={`lamp-${idx}`}
          position={lamp.pos}
          rotationY={lamp.rot}
          atmosphere={atmosphere}
        />
      ))}

      {/* 4 Official Three.js Ferrari Sports Cars with Distinct Paint Colors & Physics Colliders */}
      <Suspense fallback={null}>
        {ferraris.map((car, idx) => (
          <ModelErrorBoundary key={`ferrari-${idx}`} fallback={null}>
            <FerrariSportsCar
              position={car.pos}
              rotationY={car.rotY}
              paintColor={car.color}
              atmosphere={atmosphere}
            />
          </ModelErrorBoundary>
        ))}
      </Suspense>
    </group>
  );
}

/**
 * Distant Horizon Skyline Silhouettes for Expansive Open-World Feel.
 */
function DistantSkyline({ atmosphere }: { atmosphere: AtmosphereMode }) {
  const towers = useMemo(
    () => [
      { pos: [-62, 18, -50] as [number, number, number], size: [12, 36, 12] as [number, number, number], color: '#38bdf8' },
      { pos: [-34, 22, -62] as [number, number, number], size: [12, 44, 12] as [number, number, number], color: '#f59e0b' },
      { pos: [-4, 17, -64] as [number, number, number], size: [11, 34, 11] as [number, number, number], color: '#a855f7' },
      { pos: [26, 24, -62] as [number, number, number], size: [13, 48, 12] as [number, number, number], color: '#38bdf8' },
      { pos: [58, 19, -52] as [number, number, number], size: [12, 38, 12] as [number, number, number], color: '#10b981' },
      { pos: [66, 16, -20] as [number, number, number], size: [11, 32, 12] as [number, number, number], color: '#f59e0b' },
      { pos: [66, 22, 18] as [number, number, number], size: [12, 44, 12] as [number, number, number], color: '#38bdf8' },
      { pos: [56, 17, 56] as [number, number, number], size: [12, 34, 12] as [number, number, number], color: '#10b981' },
      { pos: [20, 20, 64] as [number, number, number], size: [13, 40, 12] as [number, number, number], color: '#a855f7' },
      { pos: [-20, 18, 64] as [number, number, number], size: [12, 36, 12] as [number, number, number], color: '#f59e0b' },
      { pos: [-56, 21, 56] as [number, number, number], size: [12, 42, 12] as [number, number, number], color: '#38bdf8' },
      { pos: [-66, 16, 18] as [number, number, number], size: [11, 32, 12] as [number, number, number], color: '#a855f7' },
      { pos: [-66, 19, -18] as [number, number, number], size: [11, 38, 12] as [number, number, number], color: '#10b981' },
    ],
    []
  );

  const glow = atmosphere === 'clear-day' ? 0.35 : 1.5;

  return (
    <group>
      {towers.map((t, idx) => (
        <group key={idx} position={t.pos}>
          <mesh>
            <boxGeometry args={t.size} />
            <meshStandardMaterial color="#0b1220" roughness={0.6} metalness={0.5} />
          </mesh>
          <mesh position={[0, t.size[1] / 2 - 0.5, 0]}>
            <boxGeometry args={[t.size[0] + 0.15, 0.35, t.size[2] + 0.15]} />
            <meshStandardMaterial
              color={t.color}
              emissive={t.color}
              emissiveIntensity={glow}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Invisible world boundary walls enclosing the open-world city block and residential district.
 */
function WorldBoundaries() {
  const limit = 49;
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[limit, 10, 1]} position={[0, 5, -limit]} />
      <CuboidCollider args={[limit, 10, 1]} position={[0, 5, limit]} />
      <CuboidCollider args={[1, 10, limit]} position={[-limit, 5, 0]} />
      <CuboidCollider args={[1, 10, limit]} position={[limit, 5, 0]} />
    </RigidBody>
  );
}

export function CityMap() {
  const siteContent = useGameStore((s) => s.siteContent);
  const atmosphere = useGameStore((s) => s.atmosphere);
  const activeZone = useGameStore((s) => s.activeZone);

  const zones: ZoneId[] = ['profil', 'project', 'about', 'kontak'];

  return (
    <group>
      {/* 1. Roads, 4-Lane Markings, Grass Parks, Street Lamps & 4 Ferrari Sports Cars */}
      <Suspense fallback={null}>
        <RoadsAndVehicles atmosphere={atmosphere} />
      </Suspense>

      {/* 2. City Landmark Diorama (LittlestTokyo.glb) for PROJECT Zone */}
      <CityLandmark meta={siteContent.buildings.project} atmosphere={atmosphere} />

      {/* 3. 3 Reflective Glass Skyscrapers + 4 Modern 2-Story Brick Houses */}
      <Suspense fallback={null}>
        <BuildingsAndHouses atmosphere={atmosphere} />
      </Suspense>

      {/* 4. Interactive Door Sensors for all 4 Portfolio Building Zones */}
      {zones.map((zoneId) => (
        <BuildingDoorSensor
          key={zoneId}
          meta={siteContent.buildings[zoneId]}
          isActive={activeZone === zoneId}
        />
      ))}

      <DistantSkyline atmosphere={atmosphere} />
      <WorldBoundaries />
    </group>
  );
}

useGLTF.preload(LANDMARK_URL, DRACO_PATH);
useGLTF.preload(FERRARI_URL, DRACO_PATH);
