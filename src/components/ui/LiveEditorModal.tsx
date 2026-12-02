import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Download,
  FolderKanban,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { ProjectItem, SiteContent, ZoneId } from '../../data/siteContent';
import { useGameStore } from '../../store/useGameStore';

type EditorTab = 'buildings' | 'profile' | 'projects';

const ZONES: ZoneId[] = ['profil', 'project', 'about', 'kontak'];

export function LiveEditorModal() {
  const liveEditorOpen = useGameStore((s) => s.liveEditorOpen);
  const setLiveEditorOpen = useGameStore((s) => s.setLiveEditorOpen);
  const siteContent = useGameStore((s) => s.siteContent);
  const updateBuildingMeta = useGameStore((s) => s.updateBuildingMeta);
  const updateBrand = useGameStore((s) => s.updateBrand);
  const updateProfile = useGameStore((s) => s.updateProfile);
  const updateContact = useGameStore((s) => s.updateContact);
  const addProject = useGameStore((s) => s.addProject);
  const updateProject = useGameStore((s) => s.updateProject);
  const deleteProject = useGameStore((s) => s.deleteProject);
  const importSiteContent = useGameStore((s) => s.importSiteContent);
  const resetDefaultContent = useGameStore((s) => s.resetDefaultContent);

  const [tab, setTab] = useState<EditorTab>('buildings');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!liveEditorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLiveEditorOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [liveEditorOpen, setLiveEditorOpen]);

  if (!liveEditorOpen) return null;

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2600);
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(siteContent, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'powerlodic-site-content.json';
    link.click();
    URL.revokeObjectURL(url);
    flashStatus('JSON berhasil di-export!');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as SiteContent;
        if (parsed && parsed.buildings && parsed.profile && Array.isArray(parsed.projects)) {
          importSiteContent(parsed);
          flashStatus('JSON berhasil dimuat!');
        } else {
          flashStatus('Format JSON tidak sesuai.');
        }
      } catch {
        flashStatus('Gagal membaca file JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddProject = () => {
    const newProj: ProjectItem = {
      id: `proj-${Date.now()}`,
      title: 'New Interactive Project',
      category: 'Web3D',
      year: String(new Date().getFullYear()),
      tagline: 'Ringkasan singkat karya terbaru Anda.',
      description: 'Deskripsi lengkap mengenai arsitektur, teknologi, dan dampak proyek ini.',
      tech: ['React', 'Three.js', 'TypeScript'],
      metrics: '60 FPS • Production Ready',
      accentFrom: '#38bdf8',
      accentTo: '#8b5cf6',
      liveUrl: 'https://github.com/powerlodic/Powerlodic',
      repoUrl: 'https://github.com/powerlodic/Powerlodic',
    };
    addProject(newProj);
    flashStatus('Project baru ditambahkan!');
  };

  const handleReset = () => {
    resetDefaultContent();
    flashStatus('Seluruh konten di-reset ke default.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/65 backdrop-blur-sm"
      onClick={() => setLiveEditorOpen(false)}
    >
      <div
        className="w-full max-w-2xl h-full bg-[#090f1e]/98 border-l border-white/15 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-white/10 bg-slate-950/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-sky-300">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-white">
                Live Web CMS Editor
              </h2>
              <p className="text-xs text-slate-400">
                Perubahan otomatis tersimpan di localStorage & langsung memperbarui kota 3D.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLiveEditorOpen(false)}
            className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 cursor-pointer"
            aria-label="Tutup CMS"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-b border-white/10 bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setTab('buildings')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'buildings' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Gedung 3D
            </button>
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'profile' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Profil & Kontak
            </button>
            <button
              type="button"
              onClick={() => setTab('projects')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'projects' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              Projects ({siteContent.projects.length})
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJSON}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-xs text-slate-200 cursor-pointer"
              title="Import JSON"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-xs font-semibold text-emerald-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-semibold text-rose-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="px-6 py-2 bg-emerald-500/15 border-b border-emerald-400/25 text-emerald-200 text-xs flex items-center gap-2 shrink-0">
            <Check className="w-3.5 h-3.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* TAB 1: 3D BUILDINGS & BRAND */}
          {tab === 'buildings' && (
            <>
              <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-mono-hud uppercase tracking-wider text-amber-300">
                  Identitas Kota & Monumen Tengah
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-300">Nama Brand (Monumen 3D)</span>
                    <input
                      type="text"
                      value={siteContent.brandName}
                      onChange={(e) => updateBrand({ brandName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-300">Tagline Utama</span>
                    <input
                      type="text"
                      value={siteContent.brandTagline}
                      onChange={(e) => updateBrand({ brandTagline: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-mono-hud uppercase tracking-wider text-slate-400">
                  Papan Nama 3D Atap Gedung (Real-Time)
                </div>
                {ZONES.map((zoneId) => {
                  const b = siteContent.buildings[zoneId];
                  return (
                    <div
                      key={zoneId}
                      className="bg-slate-900/70 border border-white/10 rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: b.accentColor }}
                        />
                        <span className="text-xs font-mono-hud uppercase text-slate-300">
                          Zona: {zoneId}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="text-xs text-slate-400">Judul 3D di Atap Gedung</span>
                          <input
                            type="text"
                            value={b.roofTitle}
                            onChange={(e) =>
                              updateBuildingMeta(zoneId, { roofTitle: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none text-sm text-white font-semibold"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs text-slate-400">Subjudul Modal</span>
                          <input
                            type="text"
                            value={b.subtitle}
                            onChange={(e) =>
                              updateBuildingMeta(zoneId, { subtitle: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none text-sm text-white"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 2: PROFILE & CONTACT */}
          {tab === 'profile' && (
            <div className="space-y-4">
              <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-mono-hud uppercase tracking-wider text-amber-300">
                  Informasi Profil
                </div>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Nama Lengkap</span>
                  <input
                    type="text"
                    value={siteContent.profile.fullName}
                    onChange={(e) => updateProfile({ fullName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Peran / Jabatan</span>
                  <input
                    type="text"
                    value={siteContent.profile.role}
                    onChange={(e) => updateProfile({ role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Headline Utama</span>
                  <input
                    type="text"
                    value={siteContent.profile.headline}
                    onChange={(e) => updateProfile({ headline: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">Biografi</span>
                  <textarea
                    rows={4}
                    value={siteContent.profile.bio}
                    onChange={(e) => updateProfile({ bio: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white resize-none"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">Lokasi</span>
                    <input
                      type="text"
                      value={siteContent.profile.location}
                      onChange={(e) => updateProfile({ location: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">Status Ketersediaan</span>
                    <input
                      type="text"
                      value={siteContent.profile.availability}
                      onChange={(e) => updateProfile({ availability: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                  </label>
                </div>
              </div>

              <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-mono-hud uppercase tracking-wider text-emerald-300">
                  Detail Kontak
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">Email</span>
                    <input
                      type="email"
                      value={siteContent.contact.email}
                      onChange={(e) => updateContact({ email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">Telepon / WhatsApp</span>
                    <input
                      type="text"
                      value={siteContent.contact.phone}
                      onChange={(e) => updateContact({ phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PROJECTS LIST */}
          {tab === 'projects' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">
                  Edit, tambah, atau hapus daftar project yang tampil di Project Tower & Mode 2D.
                </p>
                <button
                  type="button"
                  onClick={handleAddProject}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Project
                </button>
              </div>

              {siteContent.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="bg-slate-900/70 border border-white/10 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono-hud text-sky-300">{proj.id}</span>
                    <button
                      type="button"
                      onClick={() => deleteProject(proj.id)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 text-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="sm:col-span-2 block space-y-1">
                      <span className="text-[11px] text-slate-400">Judul Project</span>
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => updateProject(proj.id, { title: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none text-sm text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Kategori</span>
                      <select
                        value={proj.category}
                        onChange={(e) =>
                          updateProject(proj.id, {
                            category: e.target.value as ProjectItem['category'],
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none text-sm text-white"
                      >
                        <option value="Web3D">Web3D</option>
                        <option value="Fullstack">Fullstack</option>
                        <option value="UI/UX">UI/UX</option>
                        <option value="Mobile">Mobile</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Tagline</span>
                    <input
                      type="text"
                      value={proj.tagline}
                      onChange={(e) => updateProject(proj.id, { tagline: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none text-sm text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Deskripsi</span>
                    <textarea
                      rows={2}
                      value={proj.description}
                      onChange={(e) => updateProject(proj.id, { description: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none text-xs text-white resize-none"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Tech Stack (pisahkan koma)</span>
                      <input
                        type="text"
                        value={proj.tech.join(', ')}
                        onChange={(e) =>
                          updateProject(proj.id, {
                            tech: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Metrik Hasil</span>
                      <input
                        type="text"
                        value={proj.metrics}
                        onChange={(e) => updateProject(proj.id, { metrics: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none text-xs text-white"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
