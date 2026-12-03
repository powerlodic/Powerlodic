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
  visible,
}: {
  characterURL: string;
  animationSet: AnimationSetMap;
  visible: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(characterURL, DRACO_PATH);
  const { actions } = useAnimations(animations, groupRef);
  const animState = useEcctrlAnimationStore((s) => s.animationState);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);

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

  useEffect(() => {
    if (!visible) return;
    const clipName = mapEcctrlStateToClip(animState, animationSet);
    const nextAction = actions[clipName] ?? actions[animationSet.idle];
    if (!nextAction) return;

    if (activeActionRef.current && activeActionRef.current !== nextAction) {
      activeActionRef.current.fadeOut(0.18);
    }

    nextAction.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.18).play();
    activeActionRef.current = nextAction;
  }, [actions, animState, animationSet, visible]);

  return (
    <group
      ref={groupRef}
      visible={visible}
      position={[0, -0.88, 0]}
      rotation={[0, Math.PI, 0]}
      dispose={null}
    >
      <primitive object={scene} />
    </group>
  );
}

function CharacterLoadingFallback({ visible }: { visible: boolean }) {
  return (
    <group visible={visible} position={[0, -0.1, 0]}>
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
  const prevTargetRef = useRef(new THREE.Vector3(0, 1.8, 7.2));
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
  const drivingCarId = useGameStore((s) => s.drivingCarId);
  const exitPosition = useGameStore((s) => s.exitPosition);
  const teleportRequest = useGameStore((s) => s.teleportRequest);

  const clearTeleportRequest = useGameStore((s) => s.clearTeleportRequest);
  const clearExitPosition = useGameStore((s) => s.clearExitPosition);
  const setWorldReady = useGameStore((s) => s.setWorldReady);

  const isDriving = drivingCarId !== null;
  const controlsLocked = openModalZone !== null || liveEditorOpen || mode2D || isDriving;

  useEffect(() => {
    setWorldReady(true);
  }, [setWorldReady]);

  // Configure GTA-like third-person orbit camera on initial mount
  useEffect(() => {
    const camCtrl = cameraControlsRef.current;
    if (!camCtrl || initializedCamRef.current) return;
    initializedCamRef.current = true;
    void camCtrl.setLookAt(0, 4.2, 14.5, 0, 1.6, 7.2, false);
    prevTargetRef.current.set(0, 1.6, 7.2);
  }, []);

  // Freeze and stash player capsule safely out of the way while driving a car
  useEffect(() => {
    const handle = ecctrlRef.current;
    if (!handle?.body) return;

    if (isDriving) {
      handle.setMovement({
        forward: false,
        backward: false,
        leftward: false,
        rightward: false,
        run: false,
        jump: false,
        joystick: { x: 0, y: 0 },
      });
      handle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      handle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      handle.body.setTranslation({ x: 0, y: -50, z: 0 }, true);
    }
  }, [isDriving]);

  // Respawn player cleanly beside the left driver door on exiting a vehicle
  useEffect(() => {
    if (isDriving || !exitPosition) return;
    const handle = ecctrlRef.current;
    if (!handle?.body) return;

    const [ex, ey, ez] = exitPosition;
    handle.body.setTranslation({ x: ex, y: ey, z: ez }, true);
    handle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    handle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);

    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const pCam = camera as THREE.PerspectiveCamera;
      pCam.fov = 50;
      pCam.updateProjectionMatrix();
    }

    const camCtrl = cameraControlsRef.current;
    if (camCtrl) {
      const dx = camera.position.x - ex;
      const dz = camera.position.z - ez;
      const horizLen = Math.hypot(dx, dz);
      const dirX = horizLen > 0.2 ? dx / horizLen : 0;
      const dirZ = horizLen > 0.2 ? dz / horizLen : 1;
      const camX = ex + dirX * 6.4;
      const camY = Math.max(ey + 2.3, camera.position.y);
      const camZ = ez + dirZ * 6.4;
      void camCtrl.setLookAt(camX, camY, camZ, ex, ey + 0.65, ez, false);
      prevTargetRef.current.set(ex, ey + 0.65, ez);
    }

    playerTelemetry.x = ex;
    playerTelemetry.y = ey;
    playerTelemetry.z = ez;
    clearExitPosition();
  }, [camera, clearExitPosition, exitPosition, isDriving]);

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
      void camCtrl.setLookAt(camX, ty + 2.6, camZ, tx, ty + 0.8, tz, true);
      prevTargetRef.current.set(tx, ty + 0.8, tz);
    }

    playerTelemetry.x = tx;
    playerTelemetry.y = ty;
    playerTelemetry.z = tz;
    clearTeleportRequest();
  }, [teleportRequest, clearTeleportRequest]);

  // Sync Keyboard + Touch Joystick + Virtual Buttons -> Ecctrl + Follow Camera + Minimap Telemetry
  useFrame(() => {
    // While driving, DrivableCar owns camera & minimap telemetry completely
    if (isDriving) return;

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
      const rawJoyX = joystickState?.active ? joystickState.x : 0;
      const rawJoyY = joystickState?.active ? joystickState.y : 0;
      const joyMag = Math.hypot(rawJoyX, rawJoyY);
      const inDeadzone = joyMag < 0.08;
      const joyX = inDeadzone ? 0 : rawJoyX;
      const joyY = inDeadzone ? 0 : rawJoyY;

      const hasKeyboardMove = Boolean(
        keys.forward || keys.backward || keys.leftward || keys.rightward
      );
      const hasJoystickMove = joyX !== 0 || joyY !== 0;

      handle.setMovement({
        forward: Boolean(keys.forward),
        backward: Boolean(keys.backward),
        leftward: Boolean(keys.leftward),
        rightward: Boolean(keys.rightward),
        run: Boolean(keys.run || buttons['sprint'] || joyMag > 0.85),
        jump: Boolean(keys.jump || buttons['jump']),
        // Always pass an explicit vector (never undefined) so Ecctrl clears movementState.current.joystick on release
        joystick: { x: joyX, y: joyY },
      });

      // Crisp stop on release: eliminate residual coasting when neither trackpad nor WASD is held
      if (!hasKeyboardMove && !hasJoystickMove && handle.isOnGround && handle.body) {
        const lv = handle.body.linvel();
        const horizSpeed = Math.hypot(lv.x, lv.z);
        if (horizSpeed > 0.001) {
          if (horizSpeed < 0.25) {
            handle.body.setLinvel({ x: 0, y: lv.y, z: 0 }, true);
          } else {
            handle.body.setLinvel({ x: lv.x * 0.6, y: lv.y, z: lv.z * 0.6 }, true);
          }
        }
      }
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

    // Safety net if walking player falls below ground
    if (pos.y < -10 && handle.body) {
      handle.body.setTranslation({ x: 0, y: 2.0, z: 7.2 }, true);
      handle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
  });

  return (
    <>
      {/* Unmount EcctrlCameraControls while driving so camera-controls never fights DrivableCar chase camera */}
      {!isDriving && (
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
      )}

      <Ecctrl
        ref={ecctrlRef}
        type={isDriving ? 'kinematicPosition' : 'dynamic'}
        position={[0, 1.8, 7.2]}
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
        <ModelErrorBoundary fallback={<CharacterLoadingFallback visible={!isDriving} />}>
          <Suspense fallback={<CharacterLoadingFallback visible={!isDriving} />}>
            <EcctrlAnimation
              characterURL={CHARACTER_MODEL_URL}
              animationSet={SOLDIER_ANIMATION_SET}
              visible={!isDriving}
            />
          </Suspense>
        </ModelErrorBoundary>
      </Ecctrl>

      <EcctrlAnimationStateController ecctrl={ecctrlRef} enabled={!controlsLocked} />
    </>
  );
}

useGLTF.preload(CHARACTER_MODEL_URL, DRACO_PATH);
