import { Suspense, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Cloud, Clouds, Sky, Stars } from '@react-three/drei';
import { useGameStore } from '../../store/useGameStore';

interface CloudClusterSpec {
  seed: number;
  position: [number, number, number];
  bounds: [number, number, number];
  volume: number;
  segments: number;
}

const CLOUD_CLUSTERS: CloudClusterSpec[] = [
  { seed: 11, position: [-42, 42, -38], bounds: [16, 4.5, 10], volume: 18, segments: 24 },
  { seed: 22, position: [38, 46, -44], bounds: [18, 5, 12], volume: 21, segments: 26 },
  { seed: 33, position: [-52, 50, 22], bounds: [20, 5.5, 12], volume: 22, segments: 24 },
  { seed: 44, position: [48, 44, 34], bounds: [17, 4.8, 11], volume: 19, segments: 24 },
  { seed: 55, position: [4, 54, -12], bounds: [22, 5, 14], volume: 24, segments: 28 },
  { seed: 66, position: [-10, 39, 48], bounds: [18, 4.5, 11], volume: 19, segments: 22 },
];

/**
 * Lightweight Instanced 3D Raindrop Streaks for Night Rain atmosphere.
 */
function VolumetricRainEffect({ count }: { count: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const drops = useMemo(() => {
    const arr: { x: number; y: number; z: number; speed: number }[] = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 96,
        y: Math.random() * 34,
        z: (Math.random() - 0.5) * 96,
        speed: 19 + Math.random() * 12,
      });
    }
    return arr;
  }, [count]);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const delta = Math.min(rawDelta, 0.05);

    for (let i = 0; i < drops.length; i++) {
      const drop = drops[i];
      drop.y -= drop.speed * delta;
      if (drop.y < 0.2) {
        drop.y = 30 + Math.random() * 6;
      }
      dummy.position.set(drop.x, drop.y, drop.z);
      dummy.rotation.set(0, 0, 0.055);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[0.024, 0.9, 0.024]} />
      <meshBasicMaterial color="#93c5fd" transparent opacity={0.34} depthWrite={false} />
    </instancedMesh>
  );
}

/**
 * Dynamic Sky Dome, 6 Volumetric Cloud Clusters (y: 38..55), Stars, and Night Rain particles.
 * Uses local ./textures/cloud.png for full offline & GitHub Pages compatibility.
 */
export function SkyAndClouds() {
  const atmosphere = useGameStore((s) => s.atmosphere);
  const quality = useGameStore((s) => s.quality);
  const cloudsGroupRef = useRef<THREE.Group>(null);

  const cloudColor =
    atmosphere === 'sunset'
      ? '#ffd6a5'
      : atmosphere === 'night-rain'
        ? '#334155'
        : '#ffffff';

  const cloudOpacity =
    atmosphere === 'night-rain' ? 0.62 : atmosphere === 'sunset' ? 0.72 : 0.78;

  // Gentle orbital cloud drift across the skyline
  useFrame((state) => {
    if (cloudsGroupRef.current) {
      cloudsGroupRef.current.rotation.y = state.clock.elapsedTime * 0.008;
    }
  });

  return (
    <group>
      {/* Atmosphere Sky Dome */}
      {atmosphere === 'sunset' && (
        <Sky
          distance={450000}
          sunPosition={[-42, 4.2, -32]}
          turbidity={8.8}
          rayleigh={2.8}
          mieCoefficient={0.014}
          mieDirectionalG={0.86}
        />
      )}

      {atmosphere === 'clear-day' && (
        <Sky
          distance={450000}
          sunPosition={[32, 48, 24]}
          inclination={0.52}
          azimuth={0.25}
          turbidity={3.2}
          rayleigh={0.85}
        />
      )}

      {atmosphere === 'night-rain' && (
        <>
          <Stars
            radius={105}
            depth={45}
            count={quality === 'ultra' ? 2200 : 900}
            factor={3.2}
            fade
            speed={0.8}
          />
          <VolumetricRainEffect count={quality === 'ultra' ? 480 : 200} />
        </>
      )}

      {/* 6 Volumetric Cloud Clusters */}
      <Suspense fallback={null}>
        <group ref={cloudsGroupRef}>
          <Clouds
            texture="./textures/cloud.png"
            material={THREE.MeshLambertMaterial}
            limit={quality === 'ultra' ? 220 : 120}
            frustumCulled={false}
          >
            {CLOUD_CLUSTERS.map((cluster) => (
              <Cloud
                key={cluster.seed}
                seed={cluster.seed}
                position={cluster.position}
                bounds={cluster.bounds}
                volume={cluster.volume}
                segments={quality === 'ultra' ? cluster.segments : Math.round(cluster.segments * 0.6)}
                speed={0.2}
                growth={4.5}
                opacity={cloudOpacity}
                color={cloudColor}
                fade={140}
              />
            ))}
          </Clouds>
        </group>
      </Suspense>
    </group>
  );
}
