import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '../../store/useGameStore';

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
  phase: number;
  shadeIndex: number;
}

interface ShrubPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
  phase: number;
  shadeIndex: number;
}

const TREE_GREENS = ['#1a4d34', '#236645', '#2f7a4d', '#3a8851', '#1e5b3a'];
const SHRUB_GREENS = ['#226b44', '#2d8250', '#3d995c', '#1c5938', '#4ca363'];

/**
 * 24 Lush Urban Trees arranged along the 4-lane boulevard sidewalks, park corners, and residential yards.
 */
const TREE_COORDS: [number, number, number][] = [
  // North-West avenue & Profil park
  [-11.4, 0.14, -18.0],
  [-11.4, 0.14, -27.5],
  [-18.5, 0.14, -11.4],
  [-28.0, 0.14, -11.4],
  [-30.5, 0.14, -28.0],
  [-41.5, 0.14, -24.5],
  // North-East avenue & Landmark park
  [11.4, 0.14, -18.5],
  [11.4, 0.14, -29.0],
  [18.5, 0.14, -11.4],
  [29.5, 0.14, -11.4],
  [31.5, 0.14, -29.5],
  [41.5, 0.14, -24.5],
  // South-West avenue & About park
  [-11.4, 0.14, 18.0],
  [-11.4, 0.14, 27.5],
  [-18.5, 0.14, 11.4],
  [-28.0, 0.14, 11.4],
  [-30.5, 0.14, 28.0],
  [-41.5, 0.14, 24.5],
  // South-East avenue & Kontak park
  [11.4, 0.14, 18.0],
  [11.4, 0.14, 27.5],
  [18.5, 0.14, 11.4],
  [28.0, 0.14, 11.4],
  [30.5, 0.14, 28.0],
  [41.5, 0.14, 24.5],
];

/**
 * 40 Ornamental Shrubs & Sidewalk Potted Plants flanking building lobbies, plaza edges, and house terraces.
 */
const SHRUB_COORDS: [number, number, number][] = [
  // Around Profil HQ lobby & sidewalk (8)
  [-13.0, 0.14, -18.8],
  [-18.8, 0.14, -13.0],
  [-11.0, 0.14, -13.5],
  [-13.5, 0.14, -11.0],
  [-26.2, 0.14, -15.0],
  [-26.2, 0.14, -24.5],
  [-15.0, 0.14, -26.2],
  [-24.5, 0.14, -26.2],
  // Around Project Landmark Plaza (8)
  [13.0, 0.14, -18.8],
  [18.8, 0.14, -13.0],
  [11.0, 0.14, -13.5],
  [13.5, 0.14, -11.0],
  [29.0, 0.14, -14.5],
  [29.0, 0.14, -26.5],
  [14.5, 0.14, -29.0],
  [26.5, 0.14, -29.0],
  // Around About Studio lobby & sidewalk (8)
  [-13.0, 0.14, 18.8],
  [-18.8, 0.14, 13.0],
  [-11.0, 0.14, 13.5],
  [-13.5, 0.14, 11.0],
  [-26.2, 0.14, 15.0],
  [-26.2, 0.14, 24.5],
  [-15.0, 0.14, 26.2],
  [-24.5, 0.14, 26.2],
  // Around Kontak Lounge lobby & sidewalk (8)
  [13.0, 0.14, 18.8],
  [18.8, 0.14, 13.0],
  [11.0, 0.14, 13.5],
  [13.5, 0.14, 11.0],
  [26.2, 0.14, 15.0],
  [26.2, 0.14, 24.5],
  [15.0, 0.14, 26.2],
  [24.5, 0.14, 26.2],
  // Flanking the 4 Modern 2-Story Brick Houses (8)
  [-32.2, 0.05, -15.2],
  [-32.2, 0.05, -20.8],
  [-32.2, 0.05, 15.2],
  [-32.2, 0.05, 20.8],
  [32.2, 0.05, -15.2],
  [32.2, 0.05, -20.8],
  [32.2, 0.05, 15.2],
  [32.2, 0.05, 20.8],
];

/**
 * High-performance InstancedMesh Urban Foliage:
 * - 24 Lush Multi-Layered City Trees with branching trunks
 * - 40 Ornamental Potted Shrubs & Sidewalk Planters
 * - Real-time gentle wind sway animation in useFrame
 */
export function NatureFoliage() {
  const atmosphere = useGameStore((s) => s.atmosphere);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const branchLRef = useRef<THREE.InstancedMesh>(null);
  const branchRRef = useRef<THREE.InstancedMesh>(null);
  const canopyMainRef = useRef<THREE.InstancedMesh>(null);
  const canopyTopRef = useRef<THREE.InstancedMesh>(null);
  const canopySideRef = useRef<THREE.InstancedMesh>(null);

  const planterRef = useRef<THREE.InstancedMesh>(null);
  const shrubMainRef = useRef<THREE.InstancedMesh>(null);
  const shrubTopRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const trees = useMemo<TreePlacement[]>(() => {
    return TREE_COORDS.map(([x, y, z], idx) => ({
      x,
      y,
      z,
      scale: 0.88 + ((idx * 37) % 10) * 0.036,
      yaw: ((idx * 1.73) % (Math.PI * 2)),
      phase: idx * 0.72,
      shadeIndex: idx % TREE_GREENS.length,
    }));
  }, []);

  const shrubs = useMemo<ShrubPlacement[]>(() => {
    return SHRUB_COORDS.map(([x, y, z], idx) => ({
      x,
      y,
      z,
      scale: 0.85 + ((idx * 23) % 8) * 0.045,
      yaw: ((idx * 1.19) % (Math.PI * 2)),
      phase: idx * 0.55,
      shadeIndex: idx % SHRUB_GREENS.length,
    }));
  }, []);

  // Initialize static trunks, branches, planters, and per-instance natural leaf color variations
  useEffect(() => {
    const color = new THREE.Color();

    trees.forEach((tree, i) => {
      const s = tree.scale;

      // Trunk
      if (trunkRef.current) {
        dummy.position.set(tree.x, tree.y + 1.5 * s, tree.z);
        dummy.rotation.set(0, tree.yaw, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunkRef.current.setMatrixAt(i, dummy.matrix);
      }

      // Left angled branch
      if (branchLRef.current) {
        const bx = tree.x + Math.cos(tree.yaw) * 0.36 * s;
        const bz = tree.z + Math.sin(tree.yaw) * 0.36 * s;
        dummy.position.set(bx, tree.y + 2.35 * s, bz);
        dummy.rotation.set(0.45, tree.yaw, -0.55);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        branchLRef.current.setMatrixAt(i, dummy.matrix);
      }

      // Right angled branch
      if (branchRRef.current) {
        const bx = tree.x - Math.cos(tree.yaw) * 0.32 * s;
        const bz = tree.z - Math.sin(tree.yaw) * 0.32 * s;
        dummy.position.set(bx, tree.y + 2.55 * s, bz);
        dummy.rotation.set(-0.35, tree.yaw, 0.52);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        branchRRef.current.setMatrixAt(i, dummy.matrix);
      }

      // Natural leaf tint per tree layer
      color.set(TREE_GREENS[tree.shadeIndex]);
      canopyMainRef.current?.setColorAt(i, color);
      color.set(TREE_GREENS[(tree.shadeIndex + 1) % TREE_GREENS.length]);
      canopyTopRef.current?.setColorAt(i, color);
      color.set(TREE_GREENS[(tree.shadeIndex + 2) % TREE_GREENS.length]);
      canopySideRef.current?.setColorAt(i, color);
    });

    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (branchLRef.current) branchLRef.current.instanceMatrix.needsUpdate = true;
    if (branchRRef.current) branchRRef.current.instanceMatrix.needsUpdate = true;
    if (canopyMainRef.current?.instanceColor) canopyMainRef.current.instanceColor.needsUpdate = true;
    if (canopyTopRef.current?.instanceColor) canopyTopRef.current.instanceColor.needsUpdate = true;
    if (canopySideRef.current?.instanceColor) canopySideRef.current.instanceColor.needsUpdate = true;

    shrubs.forEach((shrub, i) => {
      const s = shrub.scale;
      if (planterRef.current) {
        dummy.position.set(shrub.x, shrub.y + 0.24 * s, shrub.z);
        dummy.rotation.set(0, shrub.yaw, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        planterRef.current.setMatrixAt(i, dummy.matrix);
      }

      color.set(SHRUB_GREENS[shrub.shadeIndex]);
      shrubMainRef.current?.setColorAt(i, color);
      color.set(SHRUB_GREENS[(shrub.shadeIndex + 2) % SHRUB_GREENS.length]);
      shrubTopRef.current?.setColorAt(i, color);
    });

    if (planterRef.current) planterRef.current.instanceMatrix.needsUpdate = true;
    if (shrubMainRef.current?.instanceColor) shrubMainRef.current.instanceColor.needsUpdate = true;
    if (shrubTopRef.current?.instanceColor) shrubTopRef.current.instanceColor.needsUpdate = true;
  }, [dummy, shrubs, trees]);

  // Smooth realistic wind-sway animation on tree canopies & ornamental shrubs
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const windStrength = atmosphere === 'night-rain' ? 0.085 : 0.045;
    const windSpeed = atmosphere === 'night-rain' ? 2.4 : 1.35;

    // Animate 24 tree canopy layers
    for (let i = 0; i < trees.length; i++) {
      const tree = trees[i];
      const s = tree.scale;
      const swayX = Math.sin(t * windSpeed + tree.phase) * windStrength;
      const swayZ = Math.cos(t * (windSpeed * 0.85) + tree.phase * 1.3) * windStrength * 0.7;

      if (canopyMainRef.current) {
        dummy.position.set(tree.x + swayX * 1.4, tree.y + 3.45 * s, tree.z + swayZ * 1.4);
        dummy.rotation.set(swayZ, tree.yaw, -swayX);
        dummy.scale.set(s * 1.08, s * 0.96, s * 1.08);
        dummy.updateMatrix();
        canopyMainRef.current.setMatrixAt(i, dummy.matrix);
      }

      if (canopyTopRef.current) {
        dummy.position.set(
          tree.x + Math.cos(tree.yaw) * 0.45 * s + swayX * 1.9,
          tree.y + 4.35 * s,
          tree.z + Math.sin(tree.yaw) * 0.45 * s + swayZ * 1.9
        );
        dummy.rotation.set(swayZ * 1.2, tree.yaw + 0.6, -swayX * 1.2);
        dummy.scale.set(s * 0.82, s * 0.78, s * 0.82);
        dummy.updateMatrix();
        canopyTopRef.current.setMatrixAt(i, dummy.matrix);
      }

      if (canopySideRef.current) {
        dummy.position.set(
          tree.x - Math.cos(tree.yaw) * 0.65 * s + swayX * 1.5,
          tree.y + 3.2 * s,
          tree.z - Math.sin(tree.yaw) * 0.65 * s + swayZ * 1.5
        );
        dummy.rotation.set(swayZ, tree.yaw - 0.8, -swayX);
        dummy.scale.set(s * 0.78, s * 0.72, s * 0.78);
        dummy.updateMatrix();
        canopySideRef.current.setMatrixAt(i, dummy.matrix);
      }
    }

    if (canopyMainRef.current) canopyMainRef.current.instanceMatrix.needsUpdate = true;
    if (canopyTopRef.current) canopyTopRef.current.instanceMatrix.needsUpdate = true;
    if (canopySideRef.current) canopySideRef.current.instanceMatrix.needsUpdate = true;

    // Animate 40 ornamental shrubs
    for (let i = 0; i < shrubs.length; i++) {
      const shrub = shrubs[i];
      const s = shrub.scale;
      const sway = Math.sin(t * (windSpeed * 1.2) + shrub.phase) * (windStrength * 0.85);

      if (shrubMainRef.current) {
        dummy.position.set(shrub.x + sway * 0.3, shrub.y + 0.72 * s, shrub.z);
        dummy.rotation.set(sway * 0.6, shrub.yaw, -sway);
        dummy.scale.set(s * 1.05, s * 0.85, s * 1.05);
        dummy.updateMatrix();
        shrubMainRef.current.setMatrixAt(i, dummy.matrix);
      }

      if (shrubTopRef.current) {
        dummy.position.set(shrub.x + sway * 0.5, shrub.y + 1.02 * s, shrub.z + sway * 0.25);
        dummy.rotation.set(sway * 0.8, shrub.yaw + 0.9, -sway * 1.1);
        dummy.scale.set(s * 0.68, s * 0.62, s * 0.68);
        dummy.updateMatrix();
        shrubTopRef.current.setMatrixAt(i, dummy.matrix);
      }
    }

    if (shrubMainRef.current) shrubMainRef.current.instanceMatrix.needsUpdate = true;
    if (shrubTopRef.current) shrubTopRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* 24 Tree Trunks */}
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.16, 0.27, 3.0, 9]} />
        <meshStandardMaterial color="#4f3824" roughness={0.92} metalness={0.04} />
      </instancedMesh>

      {/* 24 Tree Left & Right Branches */}
      <instancedMesh ref={branchLRef} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[0.07, 0.12, 1.25, 7]} />
        <meshStandardMaterial color="#573e28" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={branchRRef} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[0.065, 0.11, 1.15, 7]} />
        <meshStandardMaterial color="#573e28" roughness={0.92} />
      </instancedMesh>

      {/* 24 Tree Multi-Layered Canopies (Wind Animated) */}
      <instancedMesh
        ref={canopyMainRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[1.45, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.82} metalness={0.04} />
      </instancedMesh>
      <instancedMesh
        ref={canopyTopRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[1.2, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.8} metalness={0.04} />
      </instancedMesh>
      <instancedMesh
        ref={canopySideRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.82} metalness={0.04} />
      </instancedMesh>

      {/* 40 Architectural Sidewalk Planter Pots */}
      <instancedMesh
        ref={planterRef}
        args={[undefined, undefined, shrubs.length]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.48, 0.38, 0.48, 12]} />
        <meshStandardMaterial color="#334155" roughness={0.68} metalness={0.2} />
      </instancedMesh>

      {/* 40 Ornamental Shrubs (Wind Animated) */}
      <instancedMesh
        ref={shrubMainRef}
        args={[undefined, undefined, shrubs.length]}
        castShadow
        receiveShadow
      >
        <icosahedronGeometry args={[0.56, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.84} metalness={0.04} />
      </instancedMesh>
      <instancedMesh
        ref={shrubTopRef}
        args={[undefined, undefined, shrubs.length]}
        castShadow
        receiveShadow
      >
        <icosahedronGeometry args={[0.44, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.82} metalness={0.04} />
      </instancedMesh>
    </group>
  );
}
