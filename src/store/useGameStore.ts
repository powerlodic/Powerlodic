import { create } from 'zustand';
import {
  DEFAULT_SITE_CONTENT,
  type ProjectItem,
  type SiteContent,
  type ZoneId,
} from '../data/siteContent';

export type AtmosphereMode = 'sunset' | 'night-rain' | 'clear-day';
export type QualityMode = 'ultra' | 'mobile';

const STORAGE_KEY = 'powerlodic_3d_portfolio_cms_v1';

/**
 * High-frequency telemetry updated every animation frame by PlayerController or active DrivableCar
 * and read by the circular HUD minimap without causing React re-renders.
 */
export const playerTelemetry = {
  x: 0,
  y: 1.5,
  z: 7,
  yaw: 0,
  speed: 0,
  isGrounded: true,
};

/**
 * High-frequency mobile/tablet touch driving input read directly by DrivableCar inside useFrame.
 */
export const vehicleTouchInput = {
  throttle: false,
  brake: false,
  steerLeft: false,
  steerRight: false,
  handbrake: false,
};

export function resetVehicleTouchInput(): void {
  vehicleTouchInput.throttle = false;
  vehicleTouchInput.brake = false;
  vehicleTouchInput.steerLeft = false;
  vehicleTouchInput.steerRight = false;
  vehicleTouchInput.handbrake = false;
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

function detectInitialQuality(): QualityMode {
  if (typeof window === 'undefined') return 'ultra';
  const isTouch = detectTouchDevice();
  const isSmall = window.innerWidth < 768;
  return isTouch && isSmall ? 'mobile' : 'ultra';
}

function loadPersistedContent(): SiteContent {
  if (typeof window === 'undefined') return DEFAULT_SITE_CONTENT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SITE_CONTENT;
    const parsed = JSON.parse(raw) as Partial<SiteContent>;
    return {
      ...DEFAULT_SITE_CONTENT,
      ...parsed,
      buildings: {
        profil: { ...DEFAULT_SITE_CONTENT.buildings.profil, ...parsed.buildings?.profil },
        project: { ...DEFAULT_SITE_CONTENT.buildings.project, ...parsed.buildings?.project },
        about: { ...DEFAULT_SITE_CONTENT.buildings.about, ...parsed.buildings?.about },
        kontak: { ...DEFAULT_SITE_CONTENT.buildings.kontak, ...parsed.buildings?.kontak },
      },
      profile: {
        ...DEFAULT_SITE_CONTENT.profile,
        ...parsed.profile,
      },
      projects: Array.isArray(parsed.projects) ? parsed.projects : DEFAULT_SITE_CONTENT.projects,
      about: {
        ...DEFAULT_SITE_CONTENT.about,
        ...parsed.about,
      },
      contact: {
        ...DEFAULT_SITE_CONTENT.contact,
        ...parsed.contact,
      },
    };
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}

function persistContent(content: SiteContent): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export interface TeleportRequest {
  position: [number, number, number];
  label: string;
  id: number;
}

interface GameState {
  activeZone: ZoneId | null;
  openModalZone: ZoneId | null;
  liveEditorOpen: boolean;
  atmosphere: AtmosphereMode;
  quality: QualityMode;
  mode2D: boolean;
  touchUI: boolean;
  worldReady: boolean;
  teleportRequest: TeleportRequest | null;
  siteContent: SiteContent;

  // Vehicle / GTA Driving State
  nearbyCarId: string | null;
  drivingCarId: string | null;
  vehicleSpeed: number;
  exitPosition: [number, number, number] | null;
  exitCarSignal: number;

  // World & UI Actions
  setActiveZone: (zone: ZoneId | null) => void;
  openBuildingModal: (zone: ZoneId) => void;
  closeBuildingModal: () => void;
  setLiveEditorOpen: (open: boolean) => void;
  setAtmosphere: (mode: AtmosphereMode) => void;
  setQuality: (quality: QualityMode) => void;
  toggleQuality: () => void;
  setMode2D: (enabled: boolean) => void;
  toggleMode2D: () => void;
  setTouchUI: (enabled: boolean) => void;
  toggleTouchUI: () => void;
  setWorldReady: (ready: boolean) => void;
  fastTravelToZone: (zone: ZoneId | 'plaza') => void;
  clearTeleportRequest: () => void;

  // Vehicle Actions
  setNearbyCarId: (carId: string | null) => void;
  enterCar: (carId: string) => void;
  requestExitCar: () => void;
  exitCar: (spawnPos: [number, number, number]) => void;
  clearExitPosition: () => void;
  setVehicleSpeed: (speed: number) => void;

  // CMS Actions
  updateBuildingMeta: (zone: ZoneId, updates: { roofTitle?: string; subtitle?: string }) => void;
  updateProfile: (updates: Partial<SiteContent['profile']>) => void;
  updateBrand: (updates: { brandName?: string; brandTagline?: string }) => void;
  addProject: (project: ProjectItem) => void;
  updateProject: (id: string, updates: Partial<ProjectItem>) => void;
  deleteProject: (id: string) => void;
  updateAbout: (updates: Partial<SiteContent['about']>) => void;
  updateContact: (updates: Partial<SiteContent['contact']>) => void;
  importSiteContent: (content: SiteContent) => void;
  resetDefaultContent: () => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  activeZone: null,
  openModalZone: null,
  liveEditorOpen: false,
  atmosphere: 'sunset',
  quality: detectInitialQuality(),
  mode2D: false,
  touchUI: detectTouchDevice(),
  worldReady: false,
  teleportRequest: null,
  siteContent: loadPersistedContent(),

  // Vehicle defaults
  nearbyCarId: null,
  drivingCarId: null,
  vehicleSpeed: 0,
  exitPosition: null,
  exitCarSignal: 0,

  setActiveZone: (zone) => set({ activeZone: zone }),

  openBuildingModal: (zone) =>
    set({
      openModalZone: zone,
      liveEditorOpen: false,
    }),

  closeBuildingModal: () => set({ openModalZone: null }),

  setLiveEditorOpen: (open) =>
    set({
      liveEditorOpen: open,
      openModalZone: open ? null : get().openModalZone,
    }),

  setAtmosphere: (atmosphere) => set({ atmosphere }),

  setQuality: (quality) => set({ quality }),

  toggleQuality: () =>
    set((state) => ({
      quality: state.quality === 'ultra' ? 'mobile' : 'ultra',
    })),

  setMode2D: (mode2D) =>
    set({
      mode2D,
      openModalZone: mode2D ? null : get().openModalZone,
    }),

  toggleMode2D: () =>
    set((state) => ({
      mode2D: !state.mode2D,
      openModalZone: !state.mode2D ? null : state.openModalZone,
    })),

  setTouchUI: (touchUI) => set({ touchUI }),

  toggleTouchUI: () => set((state) => ({ touchUI: !state.touchUI })),

  setWorldReady: (worldReady) => set({ worldReady }),

  fastTravelToZone: (target) => {
    const content = get().siteContent;
    const position: [number, number, number] =
      target === 'plaza' ? [0, 1.8, 7.2] : content.buildings[target].fastTravelPos;
    const label = target === 'plaza' ? 'Central Boulevard' : content.buildings[target].roofTitle;
    resetVehicleTouchInput();
    set({
      drivingCarId: null,
      nearbyCarId: null,
      vehicleSpeed: 0,
      exitPosition: null,
      openModalZone: null,
      mode2D: false,
      teleportRequest: {
        position,
        label,
        id: Date.now(),
      },
    });
  },

  clearTeleportRequest: () => set({ teleportRequest: null }),

  setNearbyCarId: (nearbyCarId) => set({ nearbyCarId }),

  enterCar: (carId) => {
    resetVehicleTouchInput();
    set({
      drivingCarId: carId,
      nearbyCarId: null,
      exitPosition: null,
      vehicleSpeed: 0,
      openModalZone: null,
    });
  },

  requestExitCar: () =>
    set((state) => (state.drivingCarId ? { exitCarSignal: state.exitCarSignal + 1 } : state)),

  exitCar: (spawnPos) => {
    resetVehicleTouchInput();
    set({
      drivingCarId: null,
      vehicleSpeed: 0,
      exitPosition: spawnPos,
    });
  },

  clearExitPosition: () => set({ exitPosition: null }),

  setVehicleSpeed: (vehicleSpeed) => set({ vehicleSpeed }),

  updateBuildingMeta: (zone, updates) =>
    set((state) => {
      const next: SiteContent = {
        ...state.siteContent,
        buildings: {
          ...state.siteContent.buildings,
          [zone]: {
            ...state.siteContent.buildings[zone],
            ...updates,
          },
        },
      };
      persistContent(next);
      return { siteContent: next };
    }),

  updateBrand: (updates) =>
    set((state) => {
      const next: SiteContent = {
        ...state.siteContent,
        ...updates,
      };
      persistContent(next);
      return { siteContent: next };
    }),

  updateProfile: (updates) =>
    set((state) => {
      const next: SiteContent = {
        ...state.siteContent,
        profile: {
          ...state.siteContent.profile,
          ...updates,
        },
      };
      persistContent(next);
      return { siteContent: next };
    }),

  addProject: (project) =>
    set((state) => {
      const next: SiteContent = {
        ...state.siteContent,
        projects: [project, ...state.siteContent.projects],
      };
      persistContent(next);
      return { siteContent: next };
    }),

  updateProject: (id, updates) =>
    set((state) => {
      const next: SiteContent = {
        ...state.siteContent,
        projects: state.siteContent.projects.map((p) => (p.id === id ? { ...p, ...updates } : p)),
      };
      persistContent(next);
      return { siteContent: next };
    }),

  deleteProject: (id) =>
    set((state) => {
      const next: SiteContent = {
        ...state.siteContent,
        projects: state.siteContent.projects.filter((p) => p.id !== id),
      };
      persistContent(next);
      return { siteContent: next };
    }),

  updateAbout: (updates) =>
    set((state) => {
      const next: SiteContent = {
        ...state.siteContent,
        about: {
          ...state.siteContent.about,
          ...updates,
        },
      };
      persistContent(next);
      return { siteContent: next };
    }),

  updateContact: (updates) =>
    set((state) => {
      const next: SiteContent = {
        ...state.siteContent,
        contact: {
          ...state.siteContent.contact,
          ...updates,
        },
      };
      persistContent(next);
      return { siteContent: next };
    }),

  importSiteContent: (content) => {
    persistContent(content);
    set({ siteContent: content });
  },

  resetDefaultContent: () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    set({ siteContent: DEFAULT_SITE_CONTENT });
  },
}));
