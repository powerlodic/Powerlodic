import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF, useKeyboardControls } from '@react-three/drei';
import {
  CuboidCollider,
  RigidBody,
  type IntersectionEnterPayload,
  type IntersectionExitPayload,
  type RapierRigidBody,
} from '@react-three/rapier';
import {
  playerTelemetry,
  useGameStore,
  vehicleTouchInput,
} from '../../store/useGameStore';

const DRACO_PATH = './draco/';
const FERRARI_URL = './models/ferrari.glb';

useGLTF.setDecoderPath(DRACO_PATH);

const MAX_FORWARD_SPEED = 85 / 3.6; // ~23.61 m/s (85 KM/H)
const MAX_REVERSE_SPEED = 9.5; // ~34 KM/H
const WHEEL_RADIUS = 0.36;

export interface DrivableCarProps {
  id: string;
  initialPosition: [number, number, number];
  initialRotation?: [number, number, number];
  color: string;
}

function isPlayerPayload(payload: IntersectionEnterPayload | IntersectionExitPayload): boolean {
  const rbUserData = payload.other.rigidBodyObject?.userData as { isPlayer?: boolean } | undefined;
  const rbName = payload.other.rigidBodyObject?.name;
  return Boolean(rbUserData?.isPlayer || rbName === 'player-character');
}

/**
 * GTA-style Drivable Ferrari Sports Car with Rapier dynamic physics, lateral grip damping,
 * wheel rolling + front steering animation, body roll/pitch suspension, chase camera with
 * speed-reactive FOV, door sensor, and safe driver-side exit calculation.
 */
export function DrivableCar({
  id,
  initialPosition,
  initialRotation = [0, 0, 0],
  color,
}: DrivableCarProps) {
  const carBodyRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);

  const { scene } = useGLTF(FERRARI_URL, DRACO_PATH);
  const { camera } = useThree();
  const [, getKeys] = useKeyboardControls();

  const drivingCarId = useGameStore((s) => s.drivingCarId);
  const openModalZone = useGameStore((s) => s.openModalZone);
  const liveEditorOpen = useGameStore((s) => s.liveEditorOpen);
  const mode2D = useGameStore((s) => s.mode2D);
  const exitCarSignal = useGameStore((s) => s.exitCarSignal);
  const atmosphere = useGameStore((s) => s.atmosphere);

  const setNearbyCarId = useGameStore((s) => s.setNearbyCarId);
  const exitCar = useGameStore((s) => s.exitCar);
  const setVehicleSpeed = useGameStore((s) => s.setVehicleSpeed);

  const isDrivingThis = drivingCarId === id;
  const controlsLocked = openModalZone !== null || liveEditorOpen || mode2D;

  // Reusable math objects (zero allocations in useFrame)
  const quatRef = useRef(new THREE.Quaternion());
  const posRef = useRef(new THREE.Vector3());
  const forwardRef = useRef(new THREE.Vector3());
  const rightRef = useRef(new THREE.Vector3());
  const leftRef = useRef(new THREE.Vector3());
  const velRef = useRef(new THREE.Vector3());
  const camTargetPosRef = useRef(new THREE.Vector3());
  const camLookAtRef = useRef(new THREE.Vector3());
  const smoothLookAtRef = useRef(new THREE.Vector3(...initialPosition));
  const camOffsetRef = useRef(new THREE.Vector3(0, 3.2, 7.5));
  const lookOffsetRef = useRef(new THREE.Vector3(0, 1.15, -4.2));

  // Animation state refs
  const wheelSpinRef = useRef(0);
  const steerVisualRef = useRef(0);
  const bodyRollRef = useRef(0);
  const bodyPitchRef = useRef(0);
  const lastReportedKmhRef = useRef(-1);
  const prevExitSignalRef = useRef(exitCarSignal);
  const justEnteredRef = useRef(false);

  // Clone Ferrari GLB safely per instance & capture wheel references
  const { carScene, groundOffsetY, frontWheels, rearWheels } = useMemo(() => {
    const clone = scene.clone(true);

    const paintMat = new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.88,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.45,
    });

    const headlightGlow = atmosphere === 'clear-day' ? 0.65 : 2.2;
    const taillightGlow = atmosphere === 'clear-day' ? 0.45 : 2.0;

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (mat?.name === 'Body_Color') {
          mesh.material = paintMat;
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
        } else if (mat && 'envMapIntensity' in mat) {
          const clonedMat = mat.clone();
          clonedMat.envMapIntensity = 1.25;
          mesh.material = clonedMat;
        }
      }
    });

    // Find wheel pivot groups (ferrari.glb exact names: wheel_fl, wheel_fr, wheel_rl, wheel_rr)
    const wheelFL = clone.getObjectByName('wheel_fl');
    const wheelFR = clone.getObjectByName('wheel_fr');
    const wheelRL = clone.getObjectByName('wheel_rl');
    const wheelRR = clone.getObjectByName('wheel_rr');

    const detectedFront: THREE.Object3D[] = [];
    const detectedRear: THREE.Object3D[] = [];

    if (wheelFL) detectedFront.push(wheelFL);
    if (wheelFR) detectedFront.push(wheelFR);
    if (wheelRL) detectedRear.push(wheelRL);
    if (wheelRR) detectedRear.push(wheelRR);

    // Fallback scan if a custom car GLB uses different wheel naming
    if (detectedFront.length === 0 && detectedRear.length === 0) {
      clone.traverse((obj) => {
        const lower = obj.name.toLowerCase();
        if (lower.includes('wheel') && obj.children.length > 0) {
          if (obj.position.z < 0) detectedFront.push(obj);
          else detectedRear.push(obj);
        }
      });
    }

    // Use YXZ rotation order on front wheels so steering (Y) + rolling (X) combine cleanly
    detectedFront.forEach((w) => {
      w.rotation.order = 'YXZ';
    });

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);

    return {
      carScene: clone,
      groundOffsetY: -box.min.y,
      frontWheels: detectedFront,
      rearWheels: detectedRear,
    };
  }, [atmosphere, color, scene]);

  // Snap chase lookAt on entry so camera transitions smoothly without jerking from world origin
  useEffect(() => {
    if (isDrivingThis) {
      justEnteredRef.current = true;
      const body = carBodyRef.current;
      if (body) {
        const t = body.translation();
        smoothLookAtRef.current.set(t.x, t.y + 1.15, t.z);
      }
    }
  }, [isDrivingThis]);

  // Handle Exit Car signal (KeyF or Touch KELUAR button)
  useEffect(() => {
    if (exitCarSignal === prevExitSignalRef.current) return;
    prevExitSignalRef.current = exitCarSignal;

    if (!isDrivingThis || !carBodyRef.current) return;

    const body = carBodyRef.current;
    const t = body.translation();
    const r = body.rotation();
    quatRef.current.set(r.x, r.y, r.z, r.w);

    // Driver door is on Ferrari's local -X side -> spawn player 2.3m to the left
    leftRef.current.set(-1, 0, 0).applyQuaternion(quatRef.current).normalize();
    const exitPos: [number, number, number] = [
      t.x + leftRef.current.x * 2.3,
      Math.max(0.9, t.y + 1.0),
      t.z + leftRef.current.z * 2.3,
    ];

    // Engage parking brake
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    lastReportedKmhRef.current = 0;
    setVehicleSpeed(0);

    // Restore standard camera FOV before handing control back to PlayerController
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const pCam = camera as THREE.PerspectiveCamera;
      pCam.fov = 50;
      pCam.updateProjectionMatrix();
    }

    exitCar(exitPos);
  }, [camera, exitCar, exitCarSignal, isDrivingThis, setVehicleSpeed]);

  // Arcade-Realistic Vehicle Physics + Wheel/Suspension Animation + Chase Camera
  useFrame((_, rawDelta) => {
    const body = carBodyRef.current;
    if (!body) return;
    const delta = Math.min(rawDelta, 0.05);

    const t = body.translation();
    const r = body.rotation();
    const lv = body.linvel();

    posRef.current.set(t.x, t.y, t.z);
    quatRef.current.set(r.x, r.y, r.z, r.w);
    velRef.current.set(lv.x, lv.y, lv.z);

    // ferrari.glb faces local -Z; right side is +X
    forwardRef.current.set(0, 0, -1).applyQuaternion(quatRef.current).normalize();
    rightRef.current.set(1, 0, 0).applyQuaternion(quatRef.current).normalize();

    let vFwd = velRef.current.dot(forwardRef.current);
    const vLat = velRef.current.dot(rightRef.current);

    let steerInput = 0;
    let accelNorm = 0;

    if (isDrivingThis && !controlsLocked) {
      const keys = getKeys() as {
        forward?: boolean;
        backward?: boolean;
        leftward?: boolean;
        rightward?: boolean;
        jump?: boolean;
      };

      const throttle = Boolean(keys.forward || vehicleTouchInput.throttle);
      const brakeOrReverse = Boolean(keys.backward || vehicleTouchInput.brake);
      const steerLeft = Boolean(keys.leftward || vehicleTouchInput.steerLeft);
      const steerRight = Boolean(keys.rightward || vehicleTouchInput.steerRight);
      const handbrake = Boolean(keys.jump || vehicleTouchInput.handbrake);

      steerInput = (steerLeft ? 1 : 0) - (steerRight ? 1 : 0);

      // 1. Longitudinal thrust / braking
      if (handbrake) {
        const decel = 28 * delta;
        vFwd = Math.abs(vFwd) <= decel ? 0 : vFwd - Math.sign(vFwd) * decel;
        accelNorm = -Math.sign(vFwd) * 0.9;
      } else if (throttle) {
        if (vFwd < -0.4) {
          vFwd += 26 * delta;
          accelNorm = 0.8;
        } else {
          const speedRatio = Math.max(0, vFwd) / MAX_FORWARD_SPEED;
          const accel = 17.5 * (1 - 0.42 * speedRatio);
          vFwd = Math.min(MAX_FORWARD_SPEED, vFwd + accel * delta);
          accelNorm = 1.0 - 0.4 * speedRatio;
        }
      } else if (brakeOrReverse) {
        if (vFwd > 0.5) {
          vFwd = Math.max(0, vFwd - 26 * delta);
          accelNorm = -1.0;
        } else {
          vFwd = Math.max(-MAX_REVERSE_SPEED, vFwd - 11.5 * delta);
          accelNorm = -0.5;
        }
      } else {
        // Natural rolling resistance / engine coasting
        vFwd *= Math.exp(-0.9 * delta);
        if (Math.abs(vFwd) < 0.05) vFwd = 0;
      }

      // 2. Lateral Friction Damping (tire grip against sideways sliding)
      const lateralGrip = handbrake ? 3.2 : 11.5;
      const nextLat = vLat * Math.exp(-lateralGrip * delta);

      const nextVx = forwardRef.current.x * vFwd + rightRef.current.x * nextLat;
      const nextVz = forwardRef.current.z * vFwd + rightRef.current.z * nextLat;
      body.setLinvel({ x: nextVx, y: lv.y, z: nextVz }, true);

      // 3. Speed-proportional Yaw Steering (reverses automatically when backing up)
      const absSpeed = Math.abs(vFwd);
      let targetYawVel = 0;
      if (absSpeed > 0.35 && steerInput !== 0) {
        const speedFactor = THREE.MathUtils.clamp(absSpeed / 6.0, 0.15, 1.0);
        const highSpeedDamp = 1 - 0.32 * THREE.MathUtils.clamp(absSpeed / MAX_FORWARD_SPEED, 0, 1);
        const reverseFlip = vFwd >= -0.15 ? 1 : -1;
        targetYawVel = steerInput * 2.15 * speedFactor * highSpeedDamp * reverseFlip;
      }
      body.setAngvel({ x: 0, y: targetYawVel, z: 0 }, true);

      // Keep car safely inside map if ever pushed below ground
      if (t.y < -6) {
        body.setTranslation({ x: initialPosition[0], y: 1.0, z: initialPosition[2] }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }

      // Update HUD Speedometer (KM/H) only when rounded integer changes
      const kmh = Math.min(85, Math.round(absSpeed * 3.6));
      if (kmh !== lastReportedKmhRef.current) {
        lastReportedKmhRef.current = kmh;
        setVehicleSpeed(kmh);
      }

      // Update GTA Radar Minimap telemetry with car position & heading
      playerTelemetry.x = t.x;
      playerTelemetry.y = t.y;
      playerTelemetry.z = t.z;
      playerTelemetry.speed = absSpeed;
      playerTelemetry.yaw = Math.atan2(forwardRef.current.x, forwardRef.current.z);

      // 4. Third-Person Chase Camera (strictly behind Ferrari's rear bumper +Z)
      const desiredOffset = camOffsetRef.current
        .set(0, 3.2, 7.5)
        .applyQuaternion(quatRef.current);
      camTargetPosRef.current.copy(posRef.current).add(desiredOffset);
      camTargetPosRef.current.y = Math.max(1.2, camTargetPosRef.current.y);

      const desiredLook = lookOffsetRef.current
        .set(0, 1.15, -4.2)
        .applyQuaternion(quatRef.current);
      camLookAtRef.current.copy(posRef.current).add(desiredLook);

      if (justEnteredRef.current) {
        justEnteredRef.current = false;
        camera.position.lerp(camTargetPosRef.current, 0.35);
        smoothLookAtRef.current.copy(camLookAtRef.current);
      } else {
        camera.position.lerp(camTargetPosRef.current, 1 - Math.exp(-6.5 * delta));
        smoothLookAtRef.current.lerp(camLookAtRef.current, 1 - Math.exp(-10.0 * delta));
      }
      camera.lookAt(smoothLookAtRef.current);

      // Speed-reactive FOV (50 -> 62 at max speed)
      if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
        const pCam = camera as THREE.PerspectiveCamera;
        const speedNorm = THREE.MathUtils.clamp(absSpeed / MAX_FORWARD_SPEED, 0, 1);
        const targetFov = THREE.MathUtils.lerp(50, 62, speedNorm);
        if (Math.abs(pCam.fov - targetFov) > 0.05) {
          pCam.fov = THREE.MathUtils.lerp(pCam.fov, targetFov, 1 - Math.exp(-5 * delta));
          pCam.updateProjectionMatrix();
        }
      }
    } else if (!isDrivingThis) {
      // Gently bring unoccupied rolling car to a standstill
      if (Math.abs(lv.x) > 0.05 || Math.abs(lv.z) > 0.05) {
        const damp = Math.exp(-3.5 * delta);
        body.setLinvel({ x: lv.x * damp, y: lv.y, z: lv.z * damp }, true);
      }

      // Reliable proximity sync complementing the Rapier door CuboidCollider sensor
      const state = useGameStore.getState();
      if (state.drivingCarId === null) {
        const dx = playerTelemetry.x - t.x;
        const dz = playerTelemetry.z - t.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < 13.5) {
          if (state.nearbyCarId !== id) setNearbyCarId(id);
        } else if (state.nearbyCarId === id) {
          setNearbyCarId(null);
        }
      }
    }

    // 5. Visual Wheel Spinning, Front Wheel Steering & Body Roll/Pitch Suspension
    wheelSpinRef.current -= (vFwd / WHEEL_RADIUS) * delta;
    const targetSteerAngle = steerInput * 0.44;
    steerVisualRef.current = THREE.MathUtils.lerp(
      steerVisualRef.current,
      targetSteerAngle,
      1 - Math.exp(-12 * delta)
    );

    for (let i = 0; i < frontWheels.length; i++) {
      frontWheels[i].rotation.y = steerVisualRef.current;
      frontWheels[i].rotation.x = wheelSpinRef.current;
    }
    for (let i = 0; i < rearWheels.length; i++) {
      rearWheels[i].rotation.x = wheelSpinRef.current;
    }

    // Subtle suspension body roll when turning & nose pitch on throttle/brake
    const speedFactorForRoll = THREE.MathUtils.clamp(Math.abs(vFwd) / 14, 0, 1);
    const targetRoll = -steerInput * 0.04 * speedFactorForRoll;
    const targetPitch = accelNorm * 0.022;
    bodyRollRef.current = THREE.MathUtils.lerp(
      bodyRollRef.current,
      targetRoll,
      1 - Math.exp(-8 * delta)
    );
    bodyPitchRef.current = THREE.MathUtils.lerp(
      bodyPitchRef.current,
      targetPitch,
      1 - Math.exp(-8 * delta)
    );

    if (visualGroupRef.current) {
      visualGroupRef.current.rotation.z = bodyRollRef.current;
      visualGroupRef.current.rotation.x = bodyPitchRef.current;
    }
  });

  return (
    <RigidBody
      ref={carBodyRef}
      type="dynamic"
      mass={1200}
      position={initialPosition}
      rotation={initialRotation}
      enabledRotations={[false, true, false]}
      linearDamping={1.2}
      angularDamping={4.5}
      colliders={false}
      name={`drivable-car-${id}`}
      userData={{ isVehicle: true, carId: id }}
    >
      {/* Solid Vehicle Chassis Collider */}
      <CuboidCollider args={[1.05, 0.56, 2.26]} position={[0, 0.58, 0]} friction={0.4} restitution={0.05} />

      {/* Door Interaction Sensor */}
      <CuboidCollider
        args={[2.2, 1.2, 3.2]}
        position={[0, 1.0, 0]}
        sensor
        onIntersectionEnter={(payload) => {
          if (!isPlayerPayload(payload)) return;
          if (useGameStore.getState().drivingCarId === null) {
            setNearbyCarId(id);
          }
        }}
        onIntersectionExit={(payload) => {
          if (!isPlayerPayload(payload)) return;
          if (useGameStore.getState().nearbyCarId === id) {
            setNearbyCarId(null);
          }
        }}
      />

      {/* Ferrari 3D Visual Model */}
      <group ref={visualGroupRef} position={[0, groundOffsetY, 0]}>
        <primitive object={carScene} />
      </group>
    </RigidBody>
  );
}

useGLTF.preload(FERRARI_URL, DRACO_PATH);
