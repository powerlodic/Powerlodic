import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CloudRain,
  Compass,
  Cpu,
  DoorOpen,
  Gamepad2,
  MapPin,
  Navigation,
  Sliders,
  Sparkles,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import type { ZoneId } from '../../data/siteContent';
import {
  playerTelemetry,
  useGameStore,
  type AtmosphereMode,
} from '../../store/useGameStore';

const ZONE_ORDER: ZoneId[] = ['profil', 'project', 'about', 'kontak'];

const ATMOSPHERE_OPTIONS: {
  id: AtmosphereMode;
  label: string;
  short: string;
  icon: React.ReactNode;
}[] = [
  { id: 'sunset', label: 'Golden Sunset', short: 'Sunset', icon: <Sunset className="w-3.5 h-3.5" /> },
  { id: 'night-rain', label: 'Night Rain', short: 'Rain', icon: <CloudRain className="w-3.5 h-3.5" /> },
  { id: 'clear-day', label: 'Clear Day', short: 'Day', icon: <Sun className="w-3.5 h-3.5" /> },
];

/**
 * GTA-style Real-Time Circular Radar Minimap rendered at 60 FPS on a 2D Canvas.
 */
function CircularMinimap({
  compact,
  onFastTravel,
}: {
  compact: boolean;
  onFastTravel: (zone: ZoneId | 'plaza') => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const siteContent = useGameStore((s) => s.siteContent);
  const activeZone = useGameStore((s) => s.activeZone);
  const [coords, setCoords] = useState({ x: 0, z: 6 });

  const size = compact ? 118 : 164;

  useEffect(() => {
    let rafId = 0;
    let lastCoordTick = 0;

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(size * dpr);
        if (canvas.width !== targetW || canvas.height !== targetW) {
          canvas.width = targetW;
          canvas.height = targetW;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          const cx = size / 2;
          const cy = size / 2;
          const r = size / 2 - 4;
          const worldScale = (r - 8) / 42; // 42m world radius mapped to radar

          // Clear & circular clip
          ctx.clearRect(0, 0, size, size);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.closePath();
          ctx.fillStyle = 'rgba(7, 11, 22, 0.88)';
          ctx.fill();
          ctx.clip();

          // Subtle radar range rings
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          [0.35, 0.68].forEach((ratio) => {
            ctx.beginPath();
            ctx.arc(cx, cy, r * ratio, 0, Math.PI * 2);
            ctx.stroke();
          });

          // Cross-avenue roads
          const roadWidth = 14 * worldScale;
          ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
          ctx.fillRect(cx - roadWidth / 2, cy - r, roadWidth, r * 2);
          ctx.fillRect(cx - r, cy - roadWidth / 2, r * 2, roadWidth);

          // Center yellow stripes
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(cx, cy - r);
          ctx.lineTo(cx, cy + r);
          ctx.moveTo(cx - r, cy);
          ctx.lineTo(cx + r, cy);
          ctx.stroke();
          ctx.setLineDash([]);

          // Central plaza circle
          ctx.beginPath();
          ctx.arc(cx, cy, 5.5 * worldScale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(51, 65, 85, 0.95)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // 4 Buildings + Door Beacons
          const buildings = siteContent.buildings;
          ZONE_ORDER.forEach((zoneId) => {
            const b = buildings[zoneId];
            const bx = cx + b.position[0] * worldScale;
            const bz = cy + b.position[2] * worldScale;
            const bw = 11.4 * worldScale;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
            ctx.strokeStyle = b.accentColor;
            ctx.lineWidth = activeZone === zoneId ? 2.2 : 1.3;
            ctx.fillRect(bx - bw / 2, bz - bw / 2, bw, bw);
            ctx.strokeRect(bx - bw / 2, bz - bw / 2, bw, bw);

            // Beacon dot at door
            const dx = cx + b.doorPos[0] * worldScale;
            const dz = cy + b.doorPos[2] * worldScale;
            ctx.beginPath();
            ctx.arc(dx, dz, activeZone === zoneId ? 4 : 2.8, 0, Math.PI * 2);
            ctx.fillStyle = b.accentColor;
            ctx.fill();

            // Short label
            ctx.fillStyle = '#f8fafc';
            ctx.font = `700 ${compact ? 7 : 8}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const tag =
              zoneId === 'profil'
                ? 'PRF'
                : zoneId === 'project'
                  ? 'PRJ'
                  : zoneId === 'about'
                    ? 'ABT'
                    : 'KTK';
            ctx.fillText(tag, bx, bz);
          });

          // Player marker & camera view cone
          const px = cx + Math.max(-40, Math.min(40, playerTelemetry.x)) * worldScale;
          const pz = cy + Math.max(-40, Math.min(40, playerTelemetry.z)) * worldScale;
          // Camera yaw: atan2(camDir.x, camDir.z). On minimap +x is right, +z is down.
          const angleOnMap = Math.atan2(Math.cos(playerTelemetry.yaw), Math.sin(playerTelemetry.yaw));

          // View cone
          ctx.beginPath();
          ctx.moveTo(px, pz);
          ctx.arc(px, pz, 16, angleOnMap - 0.45, angleOnMap + 0.45);
          ctx.closePath();
          const coneGrad = ctx.createRadialGradient(px, pz, 2, px, pz, 16);
          coneGrad.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
          coneGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = coneGrad;
          ctx.fill();

          // Player white/gold arrow dot
          ctx.beginPath();
          ctx.arc(px, pz, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = '#f59e0b';
          ctx.stroke();

          ctx.restore();

          // Outer radar bezel ring
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      }

      if (now - lastCoordTick > 180) {
        lastCoordTick = now;
        setCoords({
          x: Math.round(playerTelemetry.x),
          z: Math.round(playerTelemetry.z),
        });
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [activeZone, compact, siteContent.buildings, size]);

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      <div
        className="relative rounded-full shadow-2xl shadow-black/70 ring-1 ring-white/15 backdrop-blur-md cursor-pointer group"
        style={{ width: size, height: size }}
        title="Klik untuk Fast Travel ke Central Plaza"
        onClick={() => onFastTravel('plaza')}
      >
        <canvas ref={canvasRef} style={{ width: size, height: size }} className="rounded-full block" />
        {/* North Indicator Badge */}
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-slate-950/90 border border-amber-400/50 text-amber-300 text-[9px] font-mono-hud font-bold px-1.5 py-0.2 rounded-full shadow">
          N
        </span>
      </div>
      <div className="flex items-center gap-1.5 bg-slate-950/75 border border-white/10 backdrop-blur-md px-2.5 py-0.5 rounded-full text-[10px] font-mono-hud text-slate-300">
        <Compass className="w-3 h-3 text-amber-400" />
        <span>
          X:{coords.x} Z:{coords.z}
        </span>
      </div>
    </div>
  );
}

export function HUD() {
  const activeZone = useGameStore((s) => s.activeZone);
  const openModalZone = useGameStore((s) => s.openModalZone);
  const liveEditorOpen = useGameStore((s) => s.liveEditorOpen);
  const atmosphere = useGameStore((s) => s.atmosphere);
  const quality = useGameStore((s) => s.quality);
  const touchUI = useGameStore((s) => s.touchUI);
  const siteContent = useGameStore((s) => s.siteContent);

  const setAtmosphere = useGameStore((s) => s.setAtmosphere);
  const toggleQuality = useGameStore((s) => s.toggleQuality);
  const toggleTouchUI = useGameStore((s) => s.toggleTouchUI);
  const toggleMode2D = useGameStore((s) => s.toggleMode2D);
  const setLiveEditorOpen = useGameStore((s) => s.setLiveEditorOpen);
  const openBuildingModal = useGameStore((s) => s.openBuildingModal);
  const fastTravelToZone = useGameStore((s) => s.fastTravelToZone);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Global keyboard shortcut [E] to enter active zone
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping || e.repeat) return;

      if (e.code === 'KeyE' && activeZone && !openModalZone && !liveEditorOpen) {
        e.preventDefault();
        openBuildingModal(activeZone);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeZone, liveEditorOpen, openBuildingModal, openModalZone]);

  const activeMeta = activeZone ? siteContent.buildings[activeZone] : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Brand Pill (+ Compact Minimap on Mobile/Touch UI so bottom-left stays free for Joystick) */}
        <div className="flex flex-col items-start gap-2.5">
          <div className="pointer-events-auto flex items-center gap-2.5 bg-slate-950/75 border border-white/15 backdrop-blur-xl px-3.5 py-2 rounded-2xl shadow-xl">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_12px_#f59e0b]" />
            <div>
              <div className="font-display font-bold text-xs sm:text-sm tracking-wider text-white leading-none">
                {siteContent.brandName}{' '}
                <span className="text-amber-400">CITY</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono-hud mt-0.5 hidden sm:block">
                {activeMeta ? activeMeta.district : 'OPEN-WORLD 3D PORTFOLIO'}
              </div>
            </div>
          </div>

          {/* On Touch UI / Small Screens, mount compact minimap top-left */}
          {touchUI && (
            <div className="pointer-events-auto">
              <CircularMinimap compact onFastTravel={fastTravelToZone} />
            </div>
          )}
        </div>

        {/* Right: Controls Cluster (Atmosphere, Quality, Touch UI, CMS, Mode 2D) */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {/* Mode Baca 2D — always visible */}
            <button
              type="button"
              onClick={toggleMode2D}
              className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs px-3 py-2 rounded-xl shadow-lg shadow-amber-500/20 transition cursor-pointer"
              title="Beralih ke Mode Baca 2D (Website Modern)"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Mode 2D</span>
            </button>

            {/* Live Web CMS */}
            <button
              type="button"
              onClick={() => setLiveEditorOpen(true)}
              className="flex items-center gap-1.5 bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-slate-100 text-xs font-medium px-3 py-2 rounded-xl backdrop-blur-xl transition cursor-pointer"
              title="Buka Live Web CMS Editor"
            >
              <Sliders className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Live CMS</span>
            </button>

            {/* Mobile settings drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden flex items-center gap-1.5 bg-slate-950/80 border border-white/15 text-slate-100 text-xs font-medium px-2.5 py-2 rounded-xl backdrop-blur-xl cursor-pointer"
              aria-label="Pengaturan Atmosfer & Grafis"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Sparkles className="w-4 h-4 text-amber-400" />}
            </button>

            {/* Desktop inline settings */}
            <div className="hidden lg:flex items-center gap-1.5">
              {/* Atmosphere Switcher */}
              <div className="flex items-center bg-slate-950/80 border border-white/15 backdrop-blur-xl p-1 rounded-xl">
                {ATMOSPHERE_OPTIONS.map((opt) => {
                  const active = atmosphere === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAtmosphere(opt.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'bg-white/15 text-white shadow-inner'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                      title={opt.label}
                    >
                      {opt.icon}
                      <span>{opt.short}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quality Toggle */}
              <button
                type="button"
                onClick={toggleQuality}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border backdrop-blur-xl transition cursor-pointer ${
                  quality === 'ultra'
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-slate-950/80 border-white/15 text-slate-300'
                }`}
                title="Ubah Kualitas Grafis: Ultra PBR vs Smooth Mobile"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>{quality === 'ultra' ? 'Ultra PBR' : 'Smooth Mobile'}</span>
              </button>

              {/* Touch UI Toggle */}
              <button
                type="button"
                onClick={toggleTouchUI}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border backdrop-blur-xl transition cursor-pointer ${
                  touchUI
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                    : 'bg-slate-950/80 border-white/15 text-slate-300 hover:text-white'
                }`}
                title="Aktifkan/Nonaktifkan Joystick & Tombol Layar Sentuh"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Touch UI</span>
              </button>
            </div>
          </div>

          {/* Collapsible Settings Panel for Mobile / Tablet */}
          {mobileMenuOpen && (
            <div className="lg:hidden flex flex-col gap-2 bg-slate-950/92 border border-white/15 backdrop-blur-xl p-3 rounded-2xl shadow-2xl w-64">
              <div className="text-[10px] font-mono-hud uppercase tracking-wider text-slate-400">
                Atmosfer Kota
              </div>
              <div className="grid grid-cols-3 gap-1">
                {ATMOSPHERE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAtmosphere(opt.id)}
                    className={`flex flex-col items-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                      atmosphere === opt.id
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                        : 'bg-white/5 text-slate-300 border border-transparent'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.short}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={toggleQuality}
                  className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-medium bg-white/10 text-white border border-white/10 cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{quality === 'ultra' ? 'Ultra PBR' : 'Mobile'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleTouchUI}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-medium border cursor-pointer ${
                    touchUI
                      ? 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                      : 'bg-white/10 border-white/10 text-slate-200'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>Touch UI</span>
                </button>
              </div>
            </div>
          )}

          {/* Fast Travel Bar */}
          <div className="flex flex-wrap items-center justify-end gap-1 bg-slate-950/70 border border-white/12 backdrop-blur-xl p-1 rounded-2xl shadow-lg max-w-[92vw]">
            <span className="hidden sm:flex items-center gap-1 text-[10px] font-mono-hud text-slate-400 pl-2 pr-1">
              <Navigation className="w-3 h-3 text-amber-400" />
              FAST TRAVEL
            </span>
            <button
              type="button"
              onClick={() => fastTravelToZone('plaza')}
              className="px-2.5 py-1 rounded-xl text-[11px] font-medium text-slate-200 hover:bg-white/12 transition cursor-pointer"
            >
              Plaza
            </button>
            {ZONE_ORDER.map((zoneId) => {
              const b = siteContent.buildings[zoneId];
              const isHere = activeZone === zoneId;
              return (
                <button
                  key={zoneId}
                  type="button"
                  onClick={() => fastTravelToZone(zoneId)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                    isHere
                      ? 'bg-white/20 text-white ring-1 ring-white/30'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: b.accentColor }}
                  />
                  <span className="capitalize">{zoneId}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* CENTER-LOWER INTERACTIVE DOOR PROMPT [E] */}
      {activeMeta && !openModalZone && !liveEditorOpen && (
        <div className="pointer-events-auto self-center mb-2 sm:mb-4 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <button
            type="button"
            onClick={() => openBuildingModal(activeMeta.id)}
            className="group relative flex items-center gap-3.5 bg-slate-950/90 hover:bg-slate-900 border border-white/20 backdrop-blur-xl px-5 py-3 rounded-2xl shadow-2xl transition-all hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
            style={{
              boxShadow: `0 0 36px -6px ${activeMeta.accentColor}88`,
            }}
          >
            <span
              className="flex items-center justify-center w-9 h-9 rounded-xl font-mono-hud font-bold text-sm text-slate-950 shadow-lg"
              style={{ backgroundColor: activeMeta.accentColor }}
            >
              E
            </span>
            <div className="text-left">
              <div className="text-[10px] font-mono-hud uppercase tracking-widest text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3" style={{ color: activeMeta.accentColor }} />
                Zona Aktif — Tekan [E] atau Klik
              </div>
              <div className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                <span>Masuk ke {activeMeta.roofTitle}</span>
                <DoorOpen className="w-4 h-4 text-slate-300 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </button>
        </div>
      )}

      {/* BOTTOM BAR (Desktop Minimap Left + Controls Legend Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Desktop Minimap bottom-left (moves to top-left when Touch UI is enabled) */}
        {!touchUI ? (
          <div className="pointer-events-auto">
            <CircularMinimap compact={false} onFastTravel={fastTravelToZone} />
          </div>
        ) : (
          <div />
        )}

        {/* Subtle Desktop Controls Legend */}
        {!touchUI && (
          <div className="hidden md:flex items-center gap-3 bg-slate-950/70 border border-white/12 backdrop-blur-xl px-4 py-2 rounded-2xl text-[11px] text-slate-300 shadow-lg">
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/10 rounded text-[10px] font-mono-hud text-white">
                WASD
              </kbd>
              Jalan
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/10 rounded text-[10px] font-mono-hud text-white">
                Shift
              </kbd>
              Sprint
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/10 rounded text-[10px] font-mono-hud text-white">
                Space
              </kbd>
              Lompat
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/10 rounded text-[10px] font-mono-hud text-white">
                Drag
              </kbd>
              Kamera
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/40 rounded text-[10px] font-mono-hud text-amber-300">
                E
              </kbd>
              Masuk Zona
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
