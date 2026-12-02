import { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useAnimations, useGLTF, useKeyboardControls } from '@react-three/drei';
import {
  Ecctrl,
  EcctrlAnimationStateController,
  useEcctrlAnimationStore,
  type EcctrlAnimationState,
  type EcctrlHandle,
} from 'ecctrl';
import { EcctrlCameraControls, type EcctrlCameraControlsHandle } from 'ecctrl/camera';
import { useButtonStore, useJoystickStore } from 'ecctrl/input';
import { playerTelemetry, useGameStore } from '../../store/useGameStore';
import { ModelErrorBoundary } from '../../utils/useModelExists';

const DRACO_PATH = './draco/';
const CHARACTER_MODEL_URL = './models/character.glb';

useGLTF.setDecoderPath(DRACO_PATH);

interface AnimationSetMap {
  idle: string;
  walk: string;
  run: string;
  jump: string;
  jumpIdle: string;
  jumpLand: string;
  fall: string;
}

const SOLDIER_ANIMATION_SET: AnimationSetMap = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Run',
  jump: 'Run',
  jumpIdle: 'Idle',
  jumpLand: 'Idle',
  fall: 'Idle',
};

function mapEcctrlStateToClip(
  state: EcctrlAnimationState,
  animationSet: AnimationSetMap
): string {
  switch (state) {
    case 'WALK':
      return animationSet.walk;
    case 'RUN':
      return animationSet.run;
    case 'JUMP_START':
      return animationSet.jump;
    case 'JUMP_IDLE':
      return animationSet.jumpIdle;
    case 'JUMP_FALL':
      return animationSet.fall;
    case 'JUMP_LAND':
      return animationSet.jumpLand;
    case 'IDLE':
    default:
      return animationSet.idle;
  }
}

/**
 * EcctrlAnimation bridge for Soldier.glb (./models/character.glb).
 * Connects Ecctrl v2's animation state store to Soldier's skeletal clips (Idle, Walk, Run).
 */
function EcctrlAnimation({
  characterURL,
  animationSet,
}: {
  characterURL: string;
  animationSet: AnimationSetMap;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(characterURL, DRACO_PATH);
  const { actions } = useAnimations(animations, groupRef);
  const animState = useEcctrlAnimationStore((s) => s.animationState);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);

  // Configure castShadow, receiveShadow, and frustumCulled = false on all Soldier meshes
  useEffect(() => {
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });
  }, [scene]);

  // Smooth cross-fade between Soldier.glb animation clips
  useEffect(() => {
    const clipName = mapEcctrlStateToClip(animState, animationSet);
    const nextAction = actions[clipName] ?? actions[animationSet.idle];
    if (!nextAction) return;

    if (activeActionRef.current && activeActionRef.current !== nextAction) {
      activeActionRef.current.fadeOut(0.18);
    }

    nextAction.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.18).play();
    activeActionRef.current = nextAction;
  }, [actions, animState, animationSet]);

  return (
    <group ref={groupRef} position={[0, -0.88, 0]} rotation={[0, Math.PI, 0]} dispose={null}>
      <primitive object={scene} />
    </group>
  );
}

/**
 * Lightweight PBR placeholder rendered while Soldier.glb streams in or if WebGL fallback triggers.
 */
function CharacterLoadingFallback() {
  return (
    <group position={[0, -0.1, 0]}>
      <mesh castShadow receiveShadow>
        <capsuleGeometry args={[0.28, 0.9, 8, 16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.35} />
      </mesh>
    </group>
  );
}

export function PlayerController() {
  const ecctrlRef = useRef<EcctrlHandle>(null);
  const cameraControlsRef = useRef<EcctrlCameraControlsHandle>(null);
  const prevTargetRef = useRef(new THREE.Vector3(0, 2.2, 7.2));
  const initializedCamRef = useRef(false);
  const tempPosRef = useRef(new THREE.Vector3());
  const tempCamPosRef = useRef(new THREE.Vector3());
  const tempCamTargetRef = useRef(new THREE.Vector3());
  const camDirRef = useRef(new THREE.Vector3());

  const { camera } = useThree();
  const [, getKeys] = useKeyboardControls();

  const openModalZone = useGameStore((s) => s.openModalZone);
  const liveEditorOpen = useGameStore((s) => s.liveEditorOpen);
  const mode2D = useGameStore((s) => s.mode2D);
  const teleportRequest = useGameStore((s) => s.teleportRequest);
  const clearTeleportRequest = useGameStore((s) => s.clearTeleportRequest);
  const setWorldReady = useGameStore((s) => s.setWorldReady);

  const controlsLocked = openModalZone !== null || liveEditorOpen || mode2D;

  useEffect(() => {
    setWorldReady(true);
  }, [setWorldReady]);

  // Configure GTA-like third-person orbit camera on initial mount
  useEffect(() => {
    const camCtrl = cameraControlsRef.current;
    if (!camCtrl || initializedCamRef.current) return;
    initializedCamRef.current = true;
    void camCtrl.setLookAt(0, 4.4, 14.5, 0, 1.8, 7.2, false);
    prevTargetRef.current.set(0, 1.8, 7.2);
  }, []);

  // Handle Fast Travel teleportation smoothly
  useEffect(() => {
    if (!teleportRequest || !ecctrlRef.current) return;
    const [tx, ty, tz] = teleportRequest.position;
    const body = ecctrlRef.current.body;
    if (body) {
      body.setTranslation({ x: tx, y: ty, z: tz }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }

    const camCtrl = cameraControlsRef.current;
    if (camCtrl) {
      const dirX = tx === 0 && tz === 0 ? 0 : tx;
      const dirZ = tx === 0 && tz === 0 ? 1 : tz;
      const len = Math.hypot(dirX, dirZ) || 1;
      const camX = tx + (dirX / len) * 6.5;
      const camZ = tz + (dirZ / len) * 6.5;
      void camCtrl.setLookAt(camX, ty + 2.8, camZ, tx, ty + 0.8, tz, true);
      prevTargetRef.current.set(tx, ty + 0.8, tz);
    }

    playerTelemetry.x = tx;
    playerTelemetry.y = ty;
    playerTelemetry.z = tz;
    clearTeleportRequest();
  }, [teleportRequest, clearTeleportRequest]);

  // Sync Keyboard + Touch Joystick + Virtual Buttons -> Ecctrl + Follow Camera + Minimap Telemetry
  useFrame(() => {
    const handle = ecctrlRef.current;
    if (!handle) return;

    if (controlsLocked) {
      handle.setMovement({
        forward: false,
        backward: false,
        leftward: false,
        rightward: false,
        run: false,
        jump: false,
        joystick: { x: 0, y: 0 },
      });
    } else {
      const keys = getKeys() as {
        forward?: boolean;
        backward?: boolean;
        leftward?: boolean;
        rightward?: boolean;
        run?: boolean;
        jump?: boolean;
      };

      const joystickState = useJoystickStore.getState().joysticks['default'];
      const buttons = useButtonStore.getState().buttons;
      const joyActive = joystickState?.active ?? false;
      const joyMag = joyActive ? Math.hypot(joystickState.x, joystickState.y) : 0;

      handle.setMovement({
        forward: Boolean(keys.forward),
        backward: Boolean(keys.backward),
        leftward: Boolean(keys.leftward),
        rightward: Boolean(keys.rightward),
        run: Boolean(keys.run || buttons['sprint'] || joyMag > 0.82),
        jump: Boolean(keys.jump || buttons['jump']),
        joystick: joyActive ? { x: joystickState.x, y: joystickState.y } : undefined,
      });
    }

    const pos = handle.currPos;
    const targetY = pos.y + 0.65;
    tempPosRef.current.set(pos.x, targetY, pos.z);

    // Move third-person camera along with player while preserving user mouse/touch orbit angle
    const camCtrl = cameraControlsRef.current;
    if (camCtrl) {
      const dx = tempPosRef.current.x - prevTargetRef.current.x;
      const dy = tempPosRef.current.y - prevTargetRef.current.y;
      const dz = tempPosRef.current.z - prevTargetRef.current.z;

      if (Math.abs(dx) > 1e-5 || Math.abs(dy) > 1e-5 || Math.abs(dz) > 1e-5) {
        camCtrl.getPosition(tempCamPosRef.current);
        camCtrl.getTarget(tempCamTargetRef.current);
        const nextCamX = tempCamPosRef.current.x + dx;
        const nextCamY = Math.max(0.8, tempCamPosRef.current.y + dy);
        const nextCamZ = tempCamPosRef.current.z + dz;
        void camCtrl.setLookAt(
          nextCamX,
          nextCamY,
          nextCamZ,
          tempPosRef.current.x,
          tempPosRef.current.y,
          tempPosRef.current.z,
          false
        );
      }
      prevTargetRef.current.copy(tempPosRef.current);
    }

    // Update high-frequency minimap telemetry
    playerTelemetry.x = pos.x;
    playerTelemetry.y = pos.y;
    playerTelemetry.z = pos.z;
    playerTelemetry.speed = handle.moveSpeed;
    playerTelemetry.isGrounded = handle.isOnGround;

    camera.getWorldDirection(camDirRef.current);
    playerTelemetry.yaw = Math.atan2(camDirRef.current.x, camDirRef.current.z);

    // Safety net if player somehow falls below ground
    if (pos.y < -10 && handle.body) {
      handle.body.setTranslation({ x: 0, y: 2.2, z: 7.2 }, true);
      handle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
  });

  return (
    <>
      <EcctrlCameraControls
        ref={cameraControlsRef}
        makeDefault
        enabled={!controlsLocked}
        minDistance={3.4}
        maxDistance={15}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2 - 0.06}
        smoothTime={0.14}
        draggingSmoothTime={0.08}
        dollySpeed={0.6}
        truckSpeed={0}
      />

      <Ecctrl
        ref={ecctrlRef}
        position={[0, 2.2, 7.2]}
        name="player-character"
        capsuleHalfHeight={0.44}
        capsuleRadius={0.32}
        floatHeight={0.3}
        maxWalkVel={4.6}
        maxRunVel={8.8}
        jumpVel={5.4}
        airDragFactor={0.35}
        fallingGravityScale={2.2}
        enable={!controlsLocked}
        userData={{ isPlayer: true }}
      >
        <ModelErrorBoundary fallback={<CharacterLoadingFallback />}>
          <Suspense fallback={<CharacterLoadingFallback />}>
            <EcctrlAnimation
              characterURL={CHARACTER_MODEL_URL}
              animationSet={SOLDIER_ANIMATION_SET}
            />
          </Suspense>
        </ModelErrorBoundary>
      </Ecctrl>

      <EcctrlAnimationStateController ecctrl={ecctrlRef} enabled={!controlsLocked} />
    </>
  );
}

useGLTF.preload(CHARACTER_MODEL_URL, DRACO_PATH);
