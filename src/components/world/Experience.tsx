import { Suspense } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useGameStore, type AtmosphereMode } from '../../store/useGameStore';
import { ModelErrorBoundary } from '../../utils/useModelExists';
import { CityMap } from './CityMap';
import { PlayerController } from '../player/PlayerController';

const CITY_HDRI_URL = './hdri/city-sky.hdr';

interface LightingConfig {
  fogColor: string;
  fogDensity: number;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  envIntensity: number;
  bgIntensity: number;
}

const LIGHTING_CONFIGS: Record<AtmosphereMode, LightingConfig> = {
  sunset: {
    fogColor: '#1e2430',
    fogDensity: 0.008,
    sunPos: [-45, 22, -36],
    sunColor: '#ffbd7a',
    sunIntensity: 2.6,
    hemiSky: '#fde68a',
    hemiGround: '#1e2430',
    hemiIntensity: 0.55,
    envIntensity: 1.0,
    bgIntensity: 1.0,
  },
  'night-rain': {
    fogColor: '#0b101b',
    fogDensity: 0.011,
    sunPos: [30, 38, -24],
    sunColor: '#93c5fd',
    sunIntensity: 1.15,
    hemiSky: '#38bdf8',
    hemiGround: '#090d16',
    hemiIntensity: 0.35,
    envIntensity: 0.55,
    bgIntensity: 0.28,
  },
  'clear-day': {
    fogColor: '#8aa4c2',
    fogDensity: 0.0055,
    sunPos: [36, 52, 26],
    sunColor: '#fffbeb',
    sunIntensity: 3.1,
    hemiSky: '#e0f2fe',
    hemiGround: '#334155',
    hemiIntensity: 0.85,
    envIntensity: 1.15,
    bgIntensity: 1.18,
  },
};

function ProceduralEnvironmentFallback() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer
        form="ring"
        intensity={2.0}
        color="#fb923c"
        position={[0, 14, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={28}
      />
      <Lightformer
        form="rect"
        intensity={1.5}
        color="#ffffff"
        position={[20, 8, 12]}
        rotation={[0, -Math.PI / 3, 0]}
        scale={[14, 6, 1]}
      />
    </Environment>
  );
}

export function Experience() {
  const atmosphere = useGameStore((s) => s.atmosphere);
  const quality = useGameStore((s) => s.quality);
  const mode2D = useGameStore((s) => s.mode2D);

  const cfg = LIGHTING_CONFIGS[atmosphere];
  const shadowSize = quality === 'ultra' ? 2048 : 1024;

  return (
    <>
      {/* Distant Atmospheric Horizon Fog (GTA V style) */}
      <fogExp2 attach="fog" args={[cfg.fogColor, cfg.fogDensity]} />

      {/* Real Photographic HDRI Sky & Reflections (./hdri/city-sky.hdr) */}
      <ModelErrorBoundary fallback={<ProceduralEnvironmentFallback />}>
        <Suspense fallback={<ProceduralEnvironmentFallback />}>
          <Environment
            files={CITY_HDRI_URL}
            background
            environmentIntensity={cfg.envIntensity}
            backgroundIntensity={cfg.bgIntensity}
          />
        </Suspense>
      </ModelErrorBoundary>

      {/* Cinematic Directional Sun Shadow Light */}
      <hemisphereLight args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity]} />
      <directionalLight
        castShadow
        position={cfg.sunPos}
        intensity={cfg.sunIntensity}
        color={cfg.sunColor}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-near={1}
        shadow-camera-far={160}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />

      {/* Rapier Physics World with smooth visual interpolation enabled */}
      <Physics gravity={[0, -20, 0]} interpolate={true} paused={mode2D}>
        <CityMap />
        <PlayerController />
      </Physics>

      {/* ACES Filmic ToneMapping + Controlled HDR Bloom */}
      {quality === 'ultra' && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={1.1}
            luminanceSmoothing={0.22}
            intensity={0.4}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  );
}
