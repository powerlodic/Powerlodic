import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { KeyboardControls, Loader, type KeyboardControlsEntry } from '@react-three/drei';
import {
  VirtualButton,
  useButtonStore,
  useJoystickStore,
} from 'ecctrl/input';
import { Car, ChevronLeft, ChevronRight, DoorOpen, LogOut } from 'lucide-react';
import { Experience } from './components/world/Experience';
import { HUD } from './components/ui/HUD';
import { BuildingModal } from './components/ui/BuildingModal';
import { LiveEditorModal } from './components/ui/LiveEditorModal';
import { Mode2DView } from './components/ui/Mode2DView';
import {
  resetVehicleTouchInput,
  useGameStore,
  vehicleTouchInput,
} from './store/useGameStore';

type ControlName =
  | 'forward'
  | 'backward'
  | 'leftward'
  | 'rightward'
  | 'run'
  | 'jump'
  | 'interact';

/**
 * Multi-touch-safe Virtual Trackpad / Joystick synced directly to Ecctrl's useJoystickStore.
 * Tracks individual touch/pointer IDs on window so rotating the camera with a second finger
 * or lifting the thumb outside the pad ALWAYS resets immediately to (0, 0).
 */
function MobileTrackpad({ maxRadius = 48 }: { maxRadius?: number }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const updateFromClientXY = (clientX: number, clientY: number) => {
      if (!centerRef.current || !knobRef.current) return;
      let dx = clientX - centerRef.current.x;
      let dy = clientY - centerRef.current.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      knobRef.current.style.transition = 'none';
      knobRef.current.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;

      const nx = dx / maxRadius;
      const ny = -dy / maxRadius;
      if (Math.hypot(nx, ny) < 0.08) {
        useJoystickStore.getState().resetJoystick('default');
      } else {
        useJoystickStore.getState().setJoystick(nx, ny, 'default');
      }
    };

    const releaseStick = (pointerId?: number) => {
      if (pointerId !== undefined && activePointerIdRef.current !== pointerId) return;
      activePointerIdRef.current = null;
      centerRef.current = null;
      if (knobRef.current) {
        knobRef.current.style.transition = 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)';
        knobRef.current.style.transform = 'translate(-50%, -50%)';
      }
      useJoystickStore.getState().resetJoystick('default');
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerIdRef.current === e.pointerId) {
        updateFromClientXY(e.clientX, e.clientY);
      }
    };

    const onPointerEnd = (e: PointerEvent) => {
      releaseStick(e.pointerId);
    };

    const onWindowBlur = () => releaseStick();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onPointerEnd, { passive: true });
    window.addEventListener('blur', onWindowBlur);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      window.removeEventListener('blur', onWindowBlur);
      useJoystickStore.getState().resetJoystick('default');
    };
  }, [maxRadius]);

  return (
    <div
      id="ecctrl-joystick"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (activePointerIdRef.current !== null) return;
        const rect = baseRef.current?.getBoundingClientRect();
        if (!rect || !knobRef.current) return;
        activePointerIdRef.current = e.pointerId;
        centerRef.current = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on synthetic touch events; window listeners still handle release
        }

        let dx = e.clientX - centerRef.current.x;
        let dy = e.clientY - centerRef.current.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxRadius) {
          dx = (dx / dist) * maxRadius;
          dy = (dy / dist) * maxRadius;
        }
        knobRef.current.style.transition = 'none';
        knobRef.current.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        const nx = dx / maxRadius;
        const ny = -dy / maxRadius;
        if (Math.hypot(nx, ny) >= 0.08) {
          useJoystickStore.getState().setJoystick(nx, ny, 'default');
        }
      }}
      onLostPointerCapture={(e) => {
        if (activePointerIdRef.current === e.pointerId) {
          activePointerIdRef.current = null;
          centerRef.current = null;
          if (knobRef.current) {
            knobRef.current.style.transition = 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)';
            knobRef.current.style.transform = 'translate(-50%, -50%)';
          }
          useJoystickStore.getState().resetJoystick('default');
        }
      }}
      style={{
        position: 'fixed',
        bottom: '22px',
        left: '22px',
        width: '150px',
        height: '150px',
        borderRadius: '50%',
        touchAction: 'none',
        userSelect: 'none',
        zIndex: 30,
      }}
    >
      <div
        ref={baseRef}
        id="joystick-base"
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '118px',
          height: '118px',
          borderRadius: '50%',
          background: 'rgba(15, 23, 42, 0.55)',
          border: '2px solid rgba(255, 255, 255, 0.22)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.45)',
          pointerEvents: 'none',
        }}
      >
        <div
          ref={knobRef}
          id="joystick-knob"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '50px',
            height: '50px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
            border: '2px solid rgba(255, 255, 255, 0.85)',
            boxShadow: '0 4px 18px rgba(245, 158, 11, 0.55)',
            pointerEvents: 'none',
            willChange: 'transform',
          }}
        />
      </div>
    </div>
  );
}

/**
 * Touch Device Controls Overlay:
 * - Walking mode: MobileTrackpad (bottom-left) + Jump, Sprint, Enter Building [E], and Enter Car [F] (bottom-right)
 * - Driving mode: Left/Right Steer buttons (bottom-left) + GAS, REM/MUNDUR, and KELUAR [F] (bottom-right)
 */
function TouchControlsOverlay() {
  const touchUI = useGameStore((s) => s.touchUI);
  const mode2D = useGameStore((s) => s.mode2D);
  const openModalZone = useGameStore((s) => s.openModalZone);
  const liveEditorOpen = useGameStore((s) => s.liveEditorOpen);
  const activeZone = useGameStore((s) => s.activeZone);
  const nearbyCarId = useGameStore((s) => s.nearbyCarId);
  const drivingCarId = useGameStore((s) => s.drivingCarId);
  const siteContent = useGameStore((s) => s.siteContent);

  const openBuildingModal = useGameStore((s) => s.openBuildingModal);
  const enterCar = useGameStore((s) => s.enterCar);
  const requestExitCar = useGameStore((s) => s.requestExitCar);

  // Guarantee virtual joystick & touch buttons always reset cleanly on blur, tab switch, or modal/drive change
  useEffect(() => {
    const clearAllTouchInputs = () => {
      useJoystickStore.getState().resetJoystick('default');
      useButtonStore.getState().resetAllButtons();
      resetVehicleTouchInput();
    };

    const onVisibility = () => {
      if (document.hidden) clearAllTouchInputs();
    };

    window.addEventListener('blur', clearAllTouchInputs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', clearAllTouchInputs);
      document.removeEventListener('visibilitychange', onVisibility);
      clearAllTouchInputs();
    };
  }, [drivingCarId, mode2D, openModalZone, liveEditorOpen]);

  if (!touchUI || mode2D || openModalZone || liveEditorOpen) return null;

  const isDriving = drivingCarId !== null;
  const activeMeta = activeZone ? siteContent.buildings[activeZone] : null;

  // === DRIVING MODE TOUCH UI ===
  if (isDriving) {
    return (
      <div className="touch-hud-none fixed inset-0 z-30 pointer-events-none">
        {/* Bottom-Left: Steer Left & Steer Right */}
        <div className="pointer-events-auto fixed bottom-6 left-5 flex items-center gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              vehicleTouchInput.steerLeft = true;
            }}
            onPointerUp={() => {
              vehicleTouchInput.steerLeft = false;
            }}
            onPointerCancel={() => {
              vehicleTouchInput.steerLeft = false;
            }}
            onPointerLeave={() => {
              vehicleTouchInput.steerLeft = false;
            }}
            className="w-16 h-16 rounded-2xl bg-slate-950/75 border-2 border-white/25 backdrop-blur-md text-white flex items-center justify-center active:scale-95 active:bg-sky-500/40 active:border-sky-400 shadow-xl"
            aria-label="Belok Kiri"
          >
            <ChevronLeft className="w-8 h-8" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              vehicleTouchInput.steerRight = true;
            }}
            onPointerUp={() => {
              vehicleTouchInput.steerRight = false;
            }}
            onPointerCancel={() => {
              vehicleTouchInput.steerRight = false;
            }}
            onPointerLeave={() => {
              vehicleTouchInput.steerRight = false;
            }}
            className="w-16 h-16 rounded-2xl bg-slate-950/75 border-2 border-white/25 backdrop-blur-md text-white flex items-center justify-center active:scale-95 active:bg-sky-500/40 active:border-sky-400 shadow-xl"
            aria-label="Belok Kanan"
          >
            <ChevronRight className="w-8 h-8" />
          </button>
        </div>

        {/* Bottom-Right: KELUAR [F], REM / MUNDUR (Red), GAS (Green) */}
        <div className="pointer-events-auto fixed bottom-6 right-5 flex flex-col items-end gap-3">
          <button
            type="button"
            onClick={requestExitCar}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 active:scale-95 text-slate-950 font-extrabold text-xs tracking-wide shadow-lg shadow-amber-500/30 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>KELUAR [F]</span>
          </button>

          <div className="flex items-end gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                vehicleTouchInput.brake = true;
              }}
              onPointerUp={() => {
                vehicleTouchInput.brake = false;
              }}
              onPointerCancel={() => {
                vehicleTouchInput.brake = false;
              }}
              onPointerLeave={() => {
                vehicleTouchInput.brake = false;
              }}
              className="w-20 h-16 rounded-2xl bg-rose-600/80 border-2 border-rose-300/60 backdrop-blur-md text-white font-extrabold text-[11px] tracking-wider flex flex-col items-center justify-center active:scale-95 active:bg-rose-500 shadow-xl"
            >
              <span>REM</span>
              <span className="text-[9px] font-medium text-rose-100">MUNDUR</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                vehicleTouchInput.throttle = true;
              }}
              onPointerUp={() => {
                vehicleTouchInput.throttle = false;
              }}
              onPointerCancel={() => {
                vehicleTouchInput.throttle = false;
              }}
              onPointerLeave={() => {
                vehicleTouchInput.throttle = false;
              }}
              className="w-20 h-24 rounded-2xl bg-emerald-500/85 border-2 border-emerald-200/70 backdrop-blur-md text-slate-950 font-black text-xs tracking-widest flex items-center justify-center active:scale-95 active:bg-emerald-400 shadow-xl shadow-emerald-500/30"
            >
              GAS
            </button>
          </div>
        </div>
      </div>
    );
  }

  // === WALKING MODE TOUCH UI ===
  return (
    <div className="touch-hud-none fixed inset-0 z-30 pointer-events-none">
      {/* Left Multi-Touch-Safe Virtual Trackpad */}
      <div className="pointer-events-auto">
        <MobileTrackpad maxRadius={48} />
      </div>

      {/* Right Action Buttons: Jump, Sprint, Contextual Enter Car [F], and Enter Building [E] */}
      <div className="pointer-events-auto">
        <VirtualButton
          id="jump"
          label="LOMPAT"
          buttonWrapperStyle={{
            position: 'fixed',
            bottom: '34px',
            right: '26px',
            width: '76px',
            height: '76px',
            zIndex: 30,
          }}
          buttonCapStyle={{
            width: '72px',
            height: '72px',
            borderRadius: '50%',
            background: 'rgba(15, 23, 42, 0.72)',
            border: '2px solid rgba(56, 189, 248, 0.65)',
            color: '#e0f2fe',
            fontSize: '11px',
            fontWeight: 800,
            letterSpacing: '0.06em',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
          }}
        />

        <VirtualButton
          id="sprint"
          label="LARI"
          buttonWrapperStyle={{
            position: 'fixed',
            bottom: '120px',
            right: '36px',
            width: '60px',
            height: '60px',
            zIndex: 30,
          }}
          buttonCapStyle={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            background: 'rgba(15, 23, 42, 0.7)',
            border: '2px solid rgba(245, 158, 11, 0.6)',
            color: '#fef3c7',
            fontSize: '10px',
            fontWeight: 800,
            letterSpacing: '0.06em',
            backdropFilter: 'blur(10px)',
          }}
        />

        {nearbyCarId && (
          <button
            type="button"
            onClick={() => enterCar(nearbyCarId)}
            className="fixed bottom-[118px] right-[112px] z-30 flex items-center gap-1.5 px-4 py-3.5 rounded-2xl bg-sky-400 text-slate-950 font-extrabold text-xs tracking-wide shadow-[0_0_28px_rgba(56,189,248,0.65)] active:scale-95 transition cursor-pointer"
          >
            <Car className="w-4 h-4" />
            <span>NAIK [F]</span>
          </button>
        )}

        {activeMeta && (
          <button
            type="button"
            onClick={() => openBuildingModal(activeMeta.id)}
            style={{
              backgroundColor: activeMeta.accentColor,
              boxShadow: `0 0 28px ${activeMeta.accentColor}99`,
            }}
            className="fixed bottom-[38px] right-[116px] z-30 flex items-center gap-1.5 px-4 py-3.5 rounded-2xl text-slate-950 font-extrabold text-xs tracking-wide active:scale-95 transition cursor-pointer"
          >
            <DoorOpen className="w-4 h-4" />
            <span>MASUK</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function App() {
  const quality = useGameStore((s) => s.quality);
  const mode2D = useGameStore((s) => s.mode2D);

  const keyboardMap = useMemo<KeyboardControlsEntry<ControlName>[]>(
    () => [
      { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
      { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
      { name: 'leftward', keys: ['ArrowLeft', 'KeyA'] },
      { name: 'rightward', keys: ['ArrowRight', 'KeyD'] },
      { name: 'run', keys: ['ShiftLeft', 'ShiftRight'] },
      { name: 'jump', keys: ['Space'] },
      { name: 'interact', keys: ['KeyE'] },
    ],
    []
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090d16]">
      <KeyboardControls map={keyboardMap}>
        <div
          className={`w-full h-full transition-opacity duration-300 ${
            mode2D ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <Canvas
            shadows
            dpr={quality === 'ultra' ? [1, 2] : [1, 1.25]}
            camera={{
              fov: 50,
              near: 0.1,
              far: 320,
              position: [0, 4.2, 14.5],
            }}
            gl={{
              antialias: quality === 'ultra',
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
          >
            <Suspense fallback={null}>
              <Experience />
            </Suspense>
          </Canvas>
        </div>

        {!mode2D && <HUD />}
        <TouchControlsOverlay />

        <BuildingModal />
        <LiveEditorModal />
        {mode2D && <Mode2DView />}
      </KeyboardControls>

      <Loader
        containerStyles={{
          background: 'rgba(7, 11, 22, 0.94)',
          backdropFilter: 'blur(12px)',
          zIndex: 60,
        }}
        innerStyles={{
          width: '240px',
          height: '6px',
          background: 'rgba(255, 255, 255, 0.12)',
          borderRadius: '999px',
        }}
        barStyles={{
          background: 'linear-gradient(90deg, #f59e0b, #38bdf8)',
          height: '6px',
          borderRadius: '999px',
        }}
        dataStyles={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '12px',
          color: '#e2e8f0',
          marginTop: '12px',
        }}
        dataInterpolation={(p) => `MEMUAT KOTA 3D • ${p.toFixed(0)}%`}
      />
    </div>
  );
}

export default App;
