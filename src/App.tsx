import { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { KeyboardControls, Loader, type KeyboardControlsEntry } from '@react-three/drei';
import { Joystick as EcctrlJoystick, VirtualButton } from 'ecctrl/input';
import { Car, ChevronLeft, ChevronRight, DoorOpen, LogOut } from 'lucide-react';
import { Experience } from './components/world/Experience';
import { HUD } from './components/ui/HUD';
import { BuildingModal } from './components/ui/BuildingModal';
import { LiveEditorModal } from './components/ui/LiveEditorModal';
import { Mode2DView } from './components/ui/Mode2DView';
import { useGameStore, vehicleTouchInput } from './store/useGameStore';

type ControlName =
  | 'forward'
  | 'backward'
  | 'leftward'
  | 'rightward'
  | 'run'
  | 'jump'
  | 'interact';

/**
 * Touch Device Controls Overlay:
 * - Walking mode: EcctrlJoystick (bottom-left) + Jump, Sprint, Enter Building [E], and Enter Car [F] (bottom-right)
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
      {/* Left Virtual Analog Joystick */}
      <div className="pointer-events-auto">
        <EcctrlJoystick
          id="default"
          joystickMaxRadius={48}
          joystickWrapperStyle={{
            position: 'fixed',
            bottom: '22px',
            left: '22px',
            width: '150px',
            height: '150px',
            zIndex: 30,
          }}
          joystickBaseStyle={{
            width: '118px',
            height: '118px',
            borderRadius: '50%',
            background: 'rgba(15, 23, 42, 0.55)',
            border: '2px solid rgba(255, 255, 255, 0.22)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.45)',
          }}
          joystickKnobStyle={{
            width: '50px',
            height: '50px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
            border: '2px solid rgba(255, 255, 255, 0.85)',
            boxShadow: '0 4px 18px rgba(245, 158, 11, 0.55)',
          }}
        />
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
