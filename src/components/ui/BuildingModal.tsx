import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  FolderKanban,
  Mail,
  MapPin,
  Phone,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { ProjectItem, ZoneId } from '../../data/siteContent';
import { useGameStore } from '../../store/useGameStore';

const ZONE_TABS: { id: ZoneId; label: string; icon: React.ReactNode }[] = [
  { id: 'profil', label: 'Profil', icon: <User className="w-4 h-4" /> },
  { id: 'project', label: 'Project', icon: <FolderKanban className="w-4 h-4" /> },
  { id: 'about', label: 'About', icon: <Building2 className="w-4 h-4" /> },
  { id: 'kontak', label: 'Kontak', icon: <Mail className="w-4 h-4" /> },
];

const PROJECT_CATEGORIES: ('All' | ProjectItem['category'])[] = [
  'All',
  'Web3D',
  'Fullstack',
  'UI/UX',
  'Mobile',
];

export function BuildingModal() {
  const openModalZone = useGameStore((s) => s.openModalZone);
  const closeBuildingModal = useGameStore((s) => s.closeBuildingModal);
  const openBuildingModal = useGameStore((s) => s.openBuildingModal);
  const siteContent = useGameStore((s) => s.siteContent);

  const [selectedCategory, setSelectedCategory] = useState<'All' | ProjectItem['category']>('All');
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Interactive Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTopic, setContactTopic] = useState('Web 3D / Portfolio Interaktif');
  const [contactMessage, setContactMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!openModalZone) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeBuildingModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openModalZone, closeBuildingModal]);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'All') return siteContent.projects;
    return siteContent.projects.filter((p) => p.category === selectedCategory);
  }, [selectedCategory, siteContent.projects]);

  if (!openModalZone) return null;

  const zoneMeta = siteContent.buildings[openModalZone];

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(siteContent.contact.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-md"
      onClick={closeBuildingModal}
    >
      <div
        className="relative w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#0b1120]/95 border border-white/15 rounded-3xl shadow-2xl overflow-hidden"
        style={{ boxShadow: `0 25px 80px -20px ${zoneMeta.accentColor}44` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Strip */}
        <div
          className="h-1 w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${zoneMeta.accentColor}, transparent 85%)`,
          }}
        />

        {/* Modal Header + Quick Zone Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-white/10 bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <span
              className="w-3 h-3 rounded-full shrink-0 shadow-lg"
              style={{
                backgroundColor: zoneMeta.accentColor,
                boxShadow: `0 0 14px ${zoneMeta.accentColor}`,
              }}
            />
            <div>
              <h2 className="font-display font-bold text-lg sm:text-xl text-white tracking-wide">
                {zoneMeta.roofTitle}
              </h2>
              <p className="text-xs text-slate-400">{zoneMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center bg-white/5 border border-white/10 p-1 rounded-xl">
              {ZONE_TABS.map((tab) => {
                const active = tab.id === openModalZone;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => openBuildingModal(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-white/15 text-white shadow'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={closeBuildingModal}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 text-xs font-medium transition cursor-pointer"
              aria-label="Tutup modal"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Kembali ke Kota</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex md:hidden items-center gap-1 px-4 py-2 border-b border-white/10 bg-slate-950/40 overflow-x-auto shrink-0">
          {ZONE_TABS.map((tab) => {
            const active = tab.id === openModalZone;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => openBuildingModal(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition cursor-pointer ${
                  active ? 'bg-white/15 text-white' : 'text-slate-400'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-8">
          {/* === PROFIL === */}
          {openModalZone === 'profil' && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {siteContent.profile.availability}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                    {siteContent.profile.fullName}
                  </h3>
                  <p className="text-amber-300 font-medium text-sm sm:text-base">
                    {siteContent.profile.role}
                  </p>
                  <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                    {siteContent.profile.headline}
                  </p>
                  <p className="text-slate-400 text-sm leading-relaxed">
                    {siteContent.profile.bio}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => openBuildingModal('project')}
                      className="flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm px-4 py-2.5 rounded-xl transition cursor-pointer"
                    >
                      <FolderKanban className="w-4 h-4" />
                      Lihat Galeri Project
                    </button>
                    <button
                      type="button"
                      onClick={() => openBuildingModal('kontak')}
                      className="flex items-center gap-2 bg-white/8 hover:bg-white/15 border border-white/15 text-white font-medium text-sm px-4 py-2.5 rounded-xl transition cursor-pointer"
                    >
                      <Mail className="w-4 h-4" />
                      Diskusi Kolaborasi
                    </button>
                  </div>
                </div>

                {/* Stats Card */}
                <div className="bg-slate-900/75 border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono-hud text-slate-400 uppercase tracking-wider">
                      Lokasi Basis
                    </div>
                    <div className="flex items-center gap-2 text-sm text-white font-medium">
                      <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>{siteContent.profile.location}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 pt-2 border-t border-white/10">
                    <div className="bg-white/5 rounded-xl p-3">
                      <div className="font-display text-xl font-bold text-amber-400">
                        {siteContent.profile.yearsExperience}
                      </div>
                      <div className="text-xs text-slate-400">Pengalaman Rekayasa & Web3D</div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-3">
                      <div className="font-display text-xl font-bold text-sky-400">
                        {siteContent.profile.completedProjects}
                      </div>
                      <div className="text-xs text-slate-400">Produk & Pengalaman Dirilis</div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-3">
                      <div className="font-display text-xl font-bold text-emerald-400">
                        {siteContent.profile.clientsSatisfied}
                      </div>
                      <div className="text-xs text-slate-400">Mitra & Klien Internasional</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Skills Grid */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-amber-400" />
                  <h4 className="font-display font-bold text-lg text-white">
                    Keahlian Utama & Stack Teknologi
                  </h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {siteContent.profile.skills.map((skill) => (
                    <div
                      key={skill.name}
                      className="bg-slate-900/60 border border-white/10 rounded-2xl p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-white">{skill.name}</span>
                        <span className="font-mono-hud text-xs text-amber-300">
                          {skill.level}%
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-sky-400"
                          style={{ width: `${skill.level}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-400">{skill.category}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Experience Timeline */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-sky-400" />
                  <h4 className="font-display font-bold text-lg text-white">Rekam Jejak Karier</h4>
                </div>
                <div className="space-y-3">
                  {siteContent.profile.experiences.map((exp, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-900/50 border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="font-display font-bold text-white">{exp.role}</div>
                        <div className="text-xs font-medium text-amber-300">{exp.company}</div>
                        <p className="text-sm text-slate-400 pt-1 leading-relaxed">
                          {exp.summary}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono-hud text-xs px-3 py-1 rounded-full bg-white/8 text-slate-300 border border-white/10 self-start">
                        {exp.period}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* === PROJECT === */}
          {openModalZone === 'project' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Galeri Karya Unggulan
                  </h3>
                  <p className="text-sm text-slate-400">
                    Menampilkan {filteredProjects.length} dari {siteContent.projects.length} proyek
                    aktif. Bisa diedit langsung lewat tombol Live CMS.
                  </p>
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {PROJECT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-sky-400 text-slate-950 shadow-lg shadow-sky-500/25'
                          : 'bg-white/6 hover:bg-white/12 text-slate-300 border border-white/10'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredProjects.map((project) => (
                  <article
                    key={project.id}
                    className="group bg-slate-900/70 border border-white/10 hover:border-sky-400/40 rounded-2xl overflow-hidden flex flex-col transition-all hover:-translate-y-0.5"
                  >
                    {/* Visual Banner */}
                    <div
                      className="relative h-36 p-5 flex flex-col justify-between overflow-hidden"
                      style={{
                        background: `linear-gradient(135deg, ${project.accentFrom}, ${project.accentTo})`,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-950/60 backdrop-blur-md text-[11px] font-mono-hud font-semibold text-white">
                          {project.category}
                        </span>
                        <span className="text-xs font-mono-hud font-bold text-white/90 bg-slate-950/40 px-2 py-0.5 rounded-md">
                          {project.year}
                        </span>
                      </div>
                      <h4 className="font-display font-bold text-xl text-white drop-shadow-md">
                        {project.title}
                      </h4>
                    </div>

                    {/* Card Content */}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <p className="text-sm font-medium text-sky-200">{project.tagline}</p>
                        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                          {project.description}
                        </p>
                        <div className="inline-flex items-center gap-1.5 text-xs font-mono-hud text-emerald-300 bg-emerald-500/10 border border-emerald-400/20 px-2.5 py-1 rounded-lg">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{project.metrics}</span>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-1.5">
                          {project.tech.map((t) => (
                            <span
                              key={t}
                              className="px-2.5 py-0.5 rounded-md bg-white/6 border border-white/10 text-[11px] text-slate-300"
                            >
                              {t}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                          <a
                            href={project.liveUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/10 hover:bg-sky-400 hover:text-slate-950 text-white text-xs font-semibold transition"
                          >
                            <span>Preview Live</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={project.repoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/12 border border-white/10 text-slate-200 text-xs font-medium transition"
                          >
                            <span>Repo</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          {/* === ABOUT === */}
          {openModalZone === 'about' && (
            <>
              <div className="bg-gradient-to-br from-purple-500/15 via-slate-900/70 to-sky-500/10 border border-purple-400/20 rounded-2xl p-6 sm:p-7 space-y-3">
                <div className="text-xs font-mono-hud uppercase tracking-widest text-purple-300">
                  {siteContent.about.studioName}
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-snug">
                  {siteContent.about.mission}
                </h3>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
                  {siteContent.about.story}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {siteContent.about.values.map((val) => (
                  <div
                    key={val.title}
                    className="bg-slate-900/70 border border-white/10 rounded-2xl p-5 space-y-2.5"
                  >
                    <span className="inline-block font-mono-hud text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-400/25">
                      {val.metric}
                    </span>
                    <h4 className="font-display font-bold text-base text-white">{val.title}</h4>
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                      {val.description}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                <h4 className="font-display font-bold text-lg text-white">
                  Alur Kerja Produksi Studio
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {siteContent.about.workflow.map((wf) => (
                    <div
                      key={wf.step}
                      className="bg-slate-900/60 border border-white/10 rounded-2xl p-4 space-y-2"
                    >
                      <div className="font-mono-hud text-2xl font-bold text-purple-400/80">
                        {wf.step}
                      </div>
                      <div className="font-display font-bold text-sm text-white">{wf.title}</div>
                      <p className="text-xs text-slate-400 leading-relaxed">{wf.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* === KONTAK === */}
          {openModalZone === 'kontak' && (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* Left Info */}
              <div className="lg:col-span-2 space-y-5">
                <div className="space-y-2">
                  <h3 className="font-display text-2xl font-bold text-white">
                    {siteContent.contact.headline}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {siteContent.contact.subtext}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 bg-slate-900/75 border border-white/10 rounded-2xl p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-sm text-white truncate">
                        {siteContent.contact.email}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition cursor-pointer shrink-0"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-3 bg-slate-900/75 border border-white/10 rounded-2xl p-3.5 text-sm text-slate-200">
                    <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{siteContent.contact.phone}</span>
                  </div>

                  <div className="flex items-center gap-3 bg-slate-900/75 border border-white/10 rounded-2xl p-3.5 text-sm text-slate-200">
                    <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{siteContent.contact.location}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-mono-hud uppercase tracking-wider text-slate-400">
                    Kanal Sosial
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {siteContent.contact.socials.map((soc) => (
                      <a
                        key={soc.label}
                        href={soc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between bg-white/5 hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-400/35 rounded-xl px-3 py-2.5 transition"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">{soc.label}</div>
                          <div className="text-[11px] text-slate-400">{soc.handle}</div>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Interactive Form */}
              <div className="lg:col-span-3 bg-slate-900/75 border border-white/10 rounded-2xl p-5 sm:p-6">
                {submitted ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-display text-xl font-bold text-white">
                        Pesan Berhasil Dikirim!
                      </h4>
                      <p className="text-sm text-slate-400 max-w-md">
                        Terima kasih, <span className="text-white font-medium">{contactName}</span>.
                        Tim kami akan membalas ke{' '}
                        <span className="text-emerald-300">{contactEmail}</span> dalam waktu{' '}
                        {siteContent.contact.responseTime.toLowerCase()}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setContactName('');
                        setContactEmail('');
                        setContactMessage('');
                      }}
                      className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      Kirim Pesan Lain
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display font-bold text-base text-white">
                        Kirim Pesan Langsung
                      </h4>
                      <span className="text-[11px] font-mono-hud text-emerald-300">
                        {siteContent.contact.responseTime}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-slate-300">Nama Lengkap</span>
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Budi Santoso"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-slate-300">Alamat Email</span>
                        <input
                          type="email"
                          required
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="budi@perusahaan.com"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-slate-300">Topik Kolaborasi</span>
                      <select
                        value={contactTopic}
                        onChange={(e) => setContactTopic(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white"
                      >
                        <option>Web 3D / Portfolio Interaktif</option>
                        <option>Pengembangan Aplikasi Fullstack</option>
                        <option>UI/UX & Design System</option>
                        <option>Konsultasi & Speaking</option>
                      </select>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-slate-300">Ceritakan Proyek Anda</span>
                      <textarea
                        rows={4}
                        required
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        placeholder="Tuliskan tujuan proyek, estimasi timeline, atau pertanyaan Anda..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder:text-slate-500 resize-none"
                      />
                    </label>

                    <button
                      type="submit"
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20 transition cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>Kirim Pesan Sekarang</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
