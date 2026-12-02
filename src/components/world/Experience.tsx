import { Suspense } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useGameStore, type AtmosphereMode } from '../../store/useGameStore';
import { ModelErrorBoundary } from '../../utils/useModelExists';
import { CityMap } from './CityMap';
import { NatureFoliage } from './NatureFoliage';
import { SkyAndClouds } from './SkyAndClouds';
import { PlayerController } from '../player/PlayerController';

interface AtmosphereConfig {
  bg: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  envPreset: 'sunset' | 'night' | 'city';
  envIntensity: number;
  bloomIntensity: number;
}

const ATMOSPHERE_CONFIGS: Record<AtmosphereMode, AtmosphereConfig> = {
  sunset: {
    bg: '#1c1326',
    fogColor: '#25172c',
    fogNear: 34,
    fogFar: 118,
    sunPos: [-42, 18, -32],
    sunColor: '#ffad5c',
    sunIntensity: 2.8,
    hemiSky: '#f59e0b',
    hemiGround: '#1e1b4b',
    hemiIntensity: 0.72,
    envPreset: 'sunset',
    envIntensity: 0.9,
    bloomIntensity: 0.72,
  },
  'night-rain': {
    bg: '#090d16',
    fogColor: '#090d16',
    fogNear: 26,
    fogFar: 98,
    sunPos: [28, 34, -22],
    sunColor: '#7dd3fc',
    sunIntensity: 1.25,
    hemiSky: '#38bdf8',
    hemiGround: '#090d16',
    hemiIntensity: 0.45,
    envPreset: 'night',
    envIntensity: 0.7,
    bloomIntensity: 1.15,
  },
  'clear-day': {
    bg: '#7db8f0',
    fogColor: '#a6d1f7',
    fogNear: 44,
    fogFar: 138,
    sunPos: [32, 48, 24],
    sunColor: '#fffbeb',
    sunIntensity: 3.1,
    hemiSky: '#bae6fd',
    hemiGround: '#334155',
    hemiIntensity: 0.95,
    envPreset: 'city',
    envIntensity: 1.0,
    bloomIntensity: 0.4,
  },
};

/**
 * Fallback Procedural HDRI Environment using Lightformers in case offline mode blocks CDN presets.
 */
function ProceduralEnvironmentFallback({ atmosphere }: { atmosphere: AtmosphereMode }) {
  const skyTint =
    atmosphere === 'sunset'
      ? '#fb923c'
      : atmosphere === 'night-rain'
        ? '#0ea5e9'
        : '#e0f2fe';

  return (
    <Environment resolution={256} frames={1}>
      <Lightformer
        form="ring"
        intensity={2.2}
        color={skyTint}
        position={[0, 12, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={24}
      />
      <Lightformer
        form="rect"
        intensity={1.6}
        color="#ffffff"
        position={[18, 6, 12]}
        rotation={[0, -Math.PI / 3, 0]}
        scale={[12, 6, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.2}
        color="#38bdf8"
        position={[-18, 6, -12]}
        rotation={[0, Math.PI / 3, 0]}
        scale={[12, 6, 1]}
      />
    </Environment>
  );
}

export function Experience() {
  const atmosphere = useGameStore((s) => s.atmosphere);
  const quality = useGameStore((s) => s.quality);
  const mode2D = useGameStore((s) => s.mode2D);

  const cfg = ATMOSPHERE_CONFIGS[atmosphere];
  const shadowSize = quality === 'ultra' ? 2048 : 1024;

  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.fogColor, cfg.fogNear, cfg.fogFar]} />

      {/* HDRI Reflections & IBL with zero-crash fallback */}
      <ModelErrorBoundary fallback={<ProceduralEnvironmentFallback atmosphere={atmosphere} />}>
        <Suspense fallback={<ProceduralEnvironmentFallback atmosphere={atmosphere} />}>
          <Environment preset={cfg.envPreset} environmentIntensity={cfg.envIntensity} />
        </Suspense>
      </ModelErrorBoundary>

      {/* Sky Dome, 6 Volumetric Cloud Clusters, Stars & Night Rain */}
      <SkyAndClouds />

      {/* Primary Directional Sun/Moon Shadow Light */}
      <hemisphereLight args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity]} />
      <directionalLight
        castShadow
        position={cfg.sunPos}
        intensity={cfg.sunIntensity}
        color={cfg.sunColor}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-left={-52}
        shadow-camera-right={52}
        shadow-camera-top={52}
        shadow-camera-bottom={-52}
        shadow-camera-near={1}
        shadow-camera-far={145}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />

      {/* Urban Accent Fill Lights for Golden Sunset & Night Rain Depth */}
      {atmosphere !== 'clear-day' && (
        <>
          <pointLight
            position={[0, 5.5, 0]}
            color={atmosphere === 'night-rain' ? '#38bdf8' : '#f59e0b'}
            intensity={18}
            distance={32}
            decay={2}
          />
          <pointLight
            position={[-14, 5, -14]}
            color="#f59e0b"
            intensity={12}
            distance={24}
            decay={2}
          />
          <pointLight
            position={[14, 5, -14]}
            color="#38bdf8"
            intensity={14}
            distance={28}
            decay={2}
          />
        </>
      )}

      {/* Instanced 24 City Trees & 40 Ornamental Shrubs with Wind Sway */}
      <NatureFoliage />

      {/* Rapier Physics World: City Map + Soldier Character Controller */}
      <Physics gravity={[0, -20, 0]} paused={mode2D}>
        <CityMap />
        <PlayerController />
      </Physics>

      {/* Photorealistic Post-Processing (Ultra PBR mode) */}
      {quality === 'ultra' && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={1.1}
            luminanceSmoothing={0.22}
            intensity={cfg.bloomIntensity}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  );
}
