import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Car,
  CloudRain,
  Compass,
  Cpu,
  DoorOpen,
  Gamepad2,
  Gauge,
  LogOut,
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
  isDriving,
  onFastTravel,
}: {
  compact: boolean;
  isDriving: boolean;
  onFastTravel: (zone: ZoneId | 'plaza') => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const siteContent = useGameStore((s) => s.siteContent);
  const activeZone = useGameStore((s) => s.activeZone);
  const [coords, setCoords] = useState({ x: 0, z: 7 });

  const size = compact ? 116 : 164;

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
          const worldScale = (r - 8) / 52;

          ctx.clearRect(0, 0, size, size);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.closePath();
          ctx.fillStyle = 'rgba(7, 11, 22, 0.88)';
          ctx.fill();
          ctx.clip();

          // Radar range rings
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          [0.35, 0.68].forEach((ratio) => {
            ctx.beginPath();
            ctx.arc(cx, cy, r * ratio, 0, Math.PI * 2);
            ctx.stroke();
          });

          // Main Cross Boulevard
          const roadWidth = 15 * worldScale;
          ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
          ctx.fillRect(cx - roadWidth / 2, cy - r, roadWidth, r * 2);
          ctx.fillRect(cx - r, cy - roadWidth / 2, r * 2, roadWidth);

          ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(cx, cy - r);
          ctx.lineTo(cx, cy + r);
          ctx.moveTo(cx - r, cy);
          ctx.lineTo(cx + r, cy);
          ctx.stroke();
          ctx.setLineDash([]);

          // 4 Interactive Zone Ring Beacons
          const buildings = siteContent.buildings;
          ZONE_ORDER.forEach((zoneId) => {
            const b = buildings[zoneId];
            const dx = cx + b.doorPos[0] * worldScale;
            const dz = cy + b.doorPos[2] * worldScale;

            ctx.beginPath();
            ctx.arc(dx, dz, activeZone === zoneId ? 6.5 : 5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.fill();
            ctx.lineWidth = activeZone === zoneId ? 2.4 : 1.6;
            ctx.strokeStyle = b.accentColor;
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.font = `700 ${compact ? 7 : 8}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const tag =
              zoneId === 'profil'
                ? 'P'
                : zoneId === 'project'
                  ? 'W'
                  : zoneId === 'about'
                    ? 'A'
                    : 'K';
            ctx.fillText(tag, dx, dz);
          });

          // Player / Vehicle marker & heading cone
          const px = cx + Math.max(-50, Math.min(50, playerTelemetry.x)) * worldScale;
          const pz = cy + Math.max(-50, Math.min(50, playerTelemetry.z)) * worldScale;
          const angleOnMap = Math.atan2(Math.cos(playerTelemetry.yaw), Math.sin(playerTelemetry.yaw));

          ctx.beginPath();
          ctx.moveTo(px, pz);
          ctx.arc(px, pz, 16, angleOnMap - 0.45, angleOnMap + 0.45);
          ctx.closePath();
          const coneGrad = ctx.createRadialGradient(px, pz, 2, px, pz, 16);
          coneGrad.addColorStop(
            0,
            isDriving ? 'rgba(56, 189, 248, 0.65)' : 'rgba(251, 191, 36, 0.55)'
          );
          coneGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = coneGrad;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(px, pz, isDriving ? 5 : 4.2, 0, Math.PI * 2);
          ctx.fillStyle = isDriving ? '#38bdf8' : '#ffffff';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = isDriving ? '#ffffff' : '#f59e0b';
          ctx.stroke();

          ctx.restore();

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = isDriving
            ? 'rgba(56, 189, 248, 0.48)'
            : 'rgba(248, 250, 252, 0.22)';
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
  }, [activeZone, compact, isDriving, siteContent.buildings, size]);

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      <div
        className="relative rounded-full shadow-2xl shadow-black/70 ring-1 ring-white/15 backdrop-blur-md cursor-pointer"
        style={{ width: size, height: size }}
        title="Klik untuk Fast Travel ke Central Boulevard"
        onClick={() => onFastTravel('plaza')}
      >
        <canvas ref={canvasRef} style={{ width: size, height: size }} className="rounded-full block" />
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

/**
 * GTA Digital Speedometer + RPM Gauge displayed while driving a Ferrari.
 */
function DigitalSpeedometer({
  speedKmh,
  compact,
  onExit,
}: {
  speedKmh: number;
  compact: boolean;
  onExit: () => void;
}) {
  const ratio = Math.min(1, speedKmh / 85);
  const gear =
    speedKmh === 0 ? 'N' : speedKmh < 18 ? '1' : speedKmh < 36 ? '2' : speedKmh < 54 ? '3' : speedKmh < 72 ? '4' : '5';
  const totalSegments = 16;
  const activeSegments = Math.round(ratio * totalSegments);

  return (
    <div
      className={`pointer-events-auto bg-slate-950/85 border border-white/15 backdrop-blur-xl rounded-2xl shadow-2xl ${
        compact ? 'px-3.5 py-2.5 w-48' : 'px-5 py-3.5 w-64'
      }`}
    >
      <div className="flex items-end justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono-hud font-extrabold text-3xl sm:text-4xl text-white tracking-tight leading-none tabular-nums">
            {String(speedKmh).padStart(2, '0')}
          </span>
          <span className="text-[11px] font-mono-hud font-semibold text-sky-400">KM/H</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/10 text-[11px] font-mono-hud">
            <Gauge className="w-3 h-3 text-amber-400" />
            <span className="text-slate-300">G</span>
            <span className="text-amber-300 font-bold">{gear}</span>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-[10px] font-mono-hud font-bold transition cursor-pointer"
            title="Keluar dari Mobil [F]"
          >
            <LogOut className="w-3 h-3" />
            <span>F</span>
          </button>
        </div>
      </div>

      {/* Segmented RPM Bar */}
      <div className="grid grid-cols-16 gap-1 mt-2.5">
        {Array.from({ length: totalSegments }, (_, idx) => {
          const lit = idx < activeSegments;
          const colorClass =
            idx >= 13
              ? 'bg-rose-500 shadow-[0_0_8px_#f43f5e]'
              : idx >= 9
                ? 'bg-amber-400 shadow-[0_0_6px_#f59e0b]'
                : 'bg-sky-400 shadow-[0_0_6px_#38bdf8]';
          return (
            <div
              key={idx}
              className={`h-2 rounded-sm transition-colors duration-75 ${
                lit ? colorClass : 'bg-white/10'
              }`}
            />
          );
        })}
      </div>

      {!compact && (
        <div className="mt-2.5 pt-2 border-t border-white/10 text-[10px] font-mono-hud text-slate-300 flex items-center justify-between">
          <span>[WASD] Setir</span>
          <span>•</span>
          <span>[SPACE] Rem</span>
          <span>•</span>
          <span className="text-amber-300">[F] Keluar</span>
        </div>
      )}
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

  const nearbyCarId = useGameStore((s) => s.nearbyCarId);
  const drivingCarId = useGameStore((s) => s.drivingCarId);
  const vehicleSpeed = useGameStore((s) => s.vehicleSpeed);

  const setAtmosphere = useGameStore((s) => s.setAtmosphere);
  const toggleQuality = useGameStore((s) => s.toggleQuality);
  const toggleTouchUI = useGameStore((s) => s.toggleTouchUI);
  const toggleMode2D = useGameStore((s) => s.toggleMode2D);
  const setLiveEditorOpen = useGameStore((s) => s.setLiveEditorOpen);
  const openBuildingModal = useGameStore((s) => s.openBuildingModal);
  const fastTravelToZone = useGameStore((s) => s.fastTravelToZone);
  const enterCar = useGameStore((s) => s.enterCar);
  const requestExitCar = useGameStore((s) => s.requestExitCar);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDriving = drivingCarId !== null;

  // Global keyboard shortcuts: [E] enter building zone, [F] enter/exit Ferrari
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
      if (openModalZone || liveEditorOpen) return;

      if (e.code === 'KeyE' && activeZone && !drivingCarId) {
        e.preventDefault();
        openBuildingModal(activeZone);
      } else if (e.code === 'KeyF') {
        if (drivingCarId !== null) {
          e.preventDefault();
          requestExitCar();
        } else if (nearbyCarId !== null) {
          e.preventDefault();
          enterCar(nearbyCarId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeZone,
    drivingCarId,
    enterCar,
    liveEditorOpen,
    nearbyCarId,
    openBuildingModal,
    openModalZone,
    requestExitCar,
  ]);

  const activeMeta = activeZone ? siteContent.buildings[activeZone] : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Brand Pill (+ Compact Minimap on Mobile/Touch UI) */}
        <div className="flex flex-col items-start gap-2.5">
          <div className="pointer-events-auto flex items-center gap-2.5 bg-slate-950/75 border border-white/15 backdrop-blur-xl px-3.5 py-2 rounded-2xl shadow-xl">
            <div
              className={`w-2.5 h-2.5 rounded-full ${
                isDriving
                  ? 'bg-sky-400 shadow-[0_0_12px_#38bdf8]'
                  : 'bg-amber-400 shadow-[0_0_12px_#f59e0b]'
              }`}
            />
            <div>
              <div className="font-display font-bold text-xs sm:text-sm tracking-wider text-white leading-none">
                {siteContent.brandName}{' '}
                <span className={isDriving ? 'text-sky-400' : 'text-amber-400'}>
                  {isDriving ? 'DRIVE' : 'CITY'}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono-hud mt-0.5 hidden sm:block">
                {isDriving
                  ? 'FERRARI SPORTS MODE'
                  : activeMeta
                    ? activeMeta.district
                    : 'OPEN-WORLD 3D PORTFOLIO'}
              </div>
            </div>
          </div>

          {touchUI && (
            <div className="pointer-events-auto">
              <CircularMinimap compact isDriving={isDriving} onFastTravel={fastTravelToZone} />
            </div>
          )}
        </div>

        {/* Right: Controls Cluster */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={toggleMode2D}
              className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs px-3 py-2 rounded-xl shadow-lg shadow-amber-500/20 transition cursor-pointer"
              title="Beralih ke Mode Baca 2D (Website Modern)"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Mode 2D</span>
            </button>

            <button
              type="button"
              onClick={() => setLiveEditorOpen(true)}
              className="flex items-center gap-1.5 bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-slate-100 text-xs font-medium px-3 py-2 rounded-xl backdrop-blur-xl transition cursor-pointer"
              title="Buka Live Web CMS Editor"
            >
              <Sliders className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Live CMS</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden flex items-center gap-1.5 bg-slate-950/80 border border-white/15 text-slate-100 text-xs font-medium px-2.5 py-2 rounded-xl backdrop-blur-xl cursor-pointer"
              aria-label="Pengaturan Atmosfer & Grafis"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Sparkles className="w-4 h-4 text-amber-400" />}
            </button>

            <div className="hidden lg:flex items-center gap-1.5">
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

              <button
                type="button"
                onClick={toggleTouchUI}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border backdrop-blur-xl transition cursor-pointer ${
                  touchUI
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                    : 'bg-slate-950/80 border-white/15 text-slate-300 hover:text-white'
                }`}
                title="Aktifkan/Nonaktifkan Kontrol Sentuh Mobile"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Touch UI</span>
              </button>
            </div>
          </div>

          {/* Mobile Settings Drawer */}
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

          {/* Compact Speedometer top-right while Touch UI driving is active */}
          {isDriving && touchUI && (
            <DigitalSpeedometer speedKmh={vehicleSpeed} compact onExit={requestExitCar} />
          )}
        </div>
      </div>

      {/* CENTER-LOWER INTERACTIVE PROMPTS ([F] NAIK MOBIL / [E] MASUK ZONA) */}
      <div className="self-center flex flex-col items-center gap-2 mb-2 sm:mb-4">
        {nearbyCarId && !isDriving && !openModalZone && !liveEditorOpen && (
          <button
            type="button"
            onClick={() => enterCar(nearbyCarId)}
            className="pointer-events-auto group flex items-center gap-3.5 bg-slate-950/92 hover:bg-slate-900 border border-sky-400/50 backdrop-blur-xl px-5 py-3 rounded-2xl shadow-2xl shadow-sky-500/25 transition-all hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-sky-400 font-mono-hud font-bold text-sm text-slate-950 shadow-lg">
              F
            </span>
            <div className="text-left">
              <div className="text-[10px] font-mono-hud uppercase tracking-widest text-sky-300 flex items-center gap-1">
                <Car className="w-3.5 h-3.5" />
                Kendaraan Siap — Ferrari
              </div>
              <div className="font-display font-bold text-sm sm:text-base text-white">
                Tekan [F] untuk Naik Mobil
              </div>
            </div>
          </button>
        )}

        {activeMeta && !isDriving && !openModalZone && !liveEditorOpen && (
          <button
            type="button"
            onClick={() => openBuildingModal(activeMeta.id)}
            className="pointer-events-auto group relative flex items-center gap-3.5 bg-slate-950/90 hover:bg-slate-900 border border-white/20 backdrop-blur-xl px-5 py-3 rounded-2xl shadow-2xl transition-all hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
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
        )}
      </div>

      {/* BOTTOM BAR */}
      <div className="flex items-end justify-between gap-4">
        {!touchUI ? (
          <div className="pointer-events-auto">
            <CircularMinimap compact={false} isDriving={isDriving} onFastTravel={fastTravelToZone} />
          </div>
        ) : (
          <div />
        )}

        {/* Right Bottom: Digital Speedometer (when driving) OR Desktop Controls Legend (when walking) */}
        {isDriving && !touchUI ? (
          <DigitalSpeedometer speedKmh={vehicleSpeed} compact={false} onExit={requestExitCar} />
        ) : !touchUI ? (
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
              <kbd className="px-1.5 py-0.5 bg-sky-400/20 border border-sky-400/40 rounded text-[10px] font-mono-hud text-sky-300">
                F
              </kbd>
              Naik Mobil
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/40 rounded text-[10px] font-mono-hud text-amber-300">
                E
              </kbd>
              Masuk Zona
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
