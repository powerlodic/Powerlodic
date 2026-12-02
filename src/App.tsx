import { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { KeyboardControls, Loader, type KeyboardControlsEntry } from '@react-three/drei';
import { Joystick as EcctrlJoystick, VirtualButton } from 'ecctrl/input';
import { DoorOpen } from 'lucide-react';
import { Experience } from './components/world/Experience';
import { HUD } from './components/ui/HUD';
import { BuildingModal } from './components/ui/BuildingModal';
import { LiveEditorModal } from './components/ui/LiveEditorModal';
import { Mode2DView } from './components/ui/Mode2DView';
import { useGameStore } from './store/useGameStore';

type ControlName =
  | 'forward'
  | 'backward'
  | 'leftward'
  | 'rightward'
  | 'run'
  | 'jump'
  | 'interact';

/**
 * Touch Device Controls Overlay: EcctrlJoystick (bottom-left) + Jump, Sprint & Enter Building buttons (bottom-right).
 */
function TouchControlsOverlay() {
  const touchUI = useGameStore((s) => s.touchUI);
  const mode2D = useGameStore((s) => s.mode2D);
  const openModalZone = useGameStore((s) => s.openModalZone);
  const liveEditorOpen = useGameStore((s) => s.liveEditorOpen);
  const activeZone = useGameStore((s) => s.activeZone);
  const openBuildingModal = useGameStore((s) => s.openBuildingModal);
  const siteContent = useGameStore((s) => s.siteContent);

  if (!touchUI || mode2D || openModalZone || liveEditorOpen) return null;

  const activeMeta = activeZone ? siteContent.buildings[activeZone] : null;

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

      {/* Right Action Buttons: Jump, Sprint, and Contextual Enter Building */}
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
        {/* 3D Open-World Viewport */}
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
              far: 260,
              position: [0, 4.4, 13.8],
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

        {/* Interactive GTA HUD & Touch Controls */}
        {!mode2D && <HUD />}
        <TouchControlsOverlay />

        {/* Modals & Mode Baca 2D */}
        <BuildingModal />
        <LiveEditorModal />
        {mode2D && <Mode2DView />}
      </KeyboardControls>

      {/* Drei Asset Loader Overlay */}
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
