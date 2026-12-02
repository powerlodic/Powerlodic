import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Box,
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Send,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type { ProjectItem } from '../../data/siteContent';
import { useGameStore } from '../../store/useGameStore';

const CATEGORIES: ('All' | ProjectItem['category'])[] = [
  'All',
  'Web3D',
  'Fullstack',
  'UI/UX',
  'Mobile',
];

export function Mode2DView() {
  const siteContent = useGameStore((s) => s.siteContent);
  const setMode2D = useGameStore((s) => s.setMode2D);
  const setLiveEditorOpen = useGameStore((s) => s.setLiveEditorOpen);
  const fastTravelToZone = useGameStore((s) => s.fastTravelToZone);

  const [category, setCategory] = useState<'All' | ProjectItem['category']>('All');
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formMsg, setFormMsg] = useState('');
  const [sent, setSent] = useState(false);

  const filteredProjects = useMemo(() => {
    if (category === 'All') return siteContent.projects;
    return siteContent.projects.filter((p) => p.category === category);
  }, [category, siteContent.projects]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim() || !formMsg.trim()) return;
    setSent(true);
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#070b15] text-slate-100 overflow-y-auto scroll-smooth">
      {/* Sticky Modern Navbar */}
      <header className="sticky top-0 z-30 bg-[#070b15]/85 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_12px_#f59e0b]" />
            <span className="font-display font-bold tracking-wider text-sm sm:text-base text-white">
              {siteContent.brandName}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
            <a href="#profil-2d" className="hover:text-amber-300 transition">
              Profil
            </a>
            <a href="#project-2d" className="hover:text-sky-300 transition">
              Project
            </a>
            <a href="#about-2d" className="hover:text-purple-300 transition">
              About
            </a>
            <a href="#kontak-2d" className="hover:text-emerald-300 transition">
              Kontak
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveEditorOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Live CMS</span>
            </button>
            <button
              type="button"
              onClick={() => setMode2D(false)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition cursor-pointer"
            >
              <Box className="w-3.5 h-3.5" />
              <span>Jelajahi 3D City</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-24">
        {/* HERO / PROFIL */}
        <section id="profil-2d" className="space-y-10 scroll-mt-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {siteContent.profile.availability}
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white leading-tight">
                {siteContent.profile.fullName}
              </h1>
              <p className="text-lg text-amber-300 font-medium">{siteContent.profile.role}</p>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
                {siteContent.profile.headline}
              </p>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl">
                {siteContent.profile.bio}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMode2D(false)}
                  className="flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition cursor-pointer"
                >
                  <Box className="w-4 h-4" />
                  Masuk Dunia 3D Open-World
                </button>
                <a
                  href="#kontak-2d"
                  className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition"
                >
                  <Mail className="w-4 h-4" />
                  Hubungi Sekarang
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 grid grid-cols-1 gap-3">
              {[
                { val: siteContent.profile.yearsExperience, label: 'Pengalaman Industri', color: 'text-amber-400' },
                { val: siteContent.profile.completedProjects, label: 'Proyek Selesai', color: 'text-sky-400' },
                { val: siteContent.profile.clientsSatisfied, label: 'Klien & Partner Global', color: 'text-emerald-400' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-slate-900/75 border border-white/10 rounded-2xl p-5"
                >
                  <div className={`font-display text-2xl font-bold ${stat.color}`}>{stat.val}</div>
                  <div className="text-xs text-slate-400 mt-1">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Skills */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {siteContent.profile.skills.map((skill) => (
              <div
                key={skill.name}
                className="bg-slate-900/60 border border-white/10 rounded-2xl p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-white">{skill.name}</span>
                  <span className="font-mono-hud text-xs text-amber-300">{skill.level}%</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-sky-400 rounded-full"
                    style={{ width: `${skill.level}%` }}
                  />
                </div>
                <div className="text-xs text-slate-400">{skill.category}</div>
              </div>
            ))}
          </div>
        </section>

        {/* PROJECTS */}
        <section id="project-2d" className="space-y-8 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-mono-hud uppercase tracking-widest text-sky-400">
                {siteContent.buildings.project.roofTitle}
              </div>
              <h2 className="font-display text-3xl font-bold text-white mt-1">
                Karya & Studi Kasus
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    category === cat
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-white/6 hover:bg-white/12 text-slate-300 border border-white/10'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProjects.map((proj) => (
              <article
                key={proj.id}
                className="bg-slate-900/70 border border-white/10 rounded-2xl overflow-hidden flex flex-col"
              >
                <div
                  className="h-32 p-4 flex flex-col justify-between"
                  style={{
                    background: `linear-gradient(135deg, ${proj.accentFrom}, ${proj.accentTo})`,
                  }}
                >
                  <div className="flex items-center justify-between text-xs font-mono-hud">
                    <span className="px-2 py-0.5 rounded bg-slate-950/60 text-white">
                      {proj.category}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-950/40 text-white">
                      {proj.year}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-white">{proj.title}</h3>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-sky-200">{proj.tagline}</p>
                    <p className="text-xs text-slate-400 leading-relaxed">{proj.description}</p>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-hud text-emerald-300 bg-emerald-500/10 border border-emerald-400/20 px-2.5 py-1 rounded-lg">
                      <Sparkles className="w-3 h-3" />
                      <span>{proj.metrics}</span>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {proj.tech.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded bg-white/6 border border-white/10 text-[11px] text-slate-300"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                      <a
                        href={proj.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/10 hover:bg-sky-400 hover:text-slate-950 text-xs font-semibold transition"
                      >
                        Preview <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={proj.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/12 border border-white/10 text-xs text-slate-200 transition"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ABOUT */}
        <section id="about-2d" className="space-y-8 scroll-mt-24">
          <div className="bg-gradient-to-br from-purple-500/15 via-slate-900/75 to-sky-500/10 border border-purple-400/20 rounded-3xl p-7 sm:p-10 space-y-4">
            <div className="text-xs font-mono-hud uppercase tracking-widest text-purple-300">
              {siteContent.about.studioName}
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white max-w-3xl">
              {siteContent.about.mission}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
              {siteContent.about.story}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {siteContent.about.values.map((v) => (
              <div
                key={v.title}
                className="bg-slate-900/70 border border-white/10 rounded-2xl p-5 space-y-2"
              >
                <span className="inline-block font-mono-hud text-xs px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300">
                  {v.metric}
                </span>
                <h3 className="font-display font-bold text-white">{v.title}</h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{v.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* KONTAK */}
        <section id="kontak-2d" className="scroll-mt-24">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8">
            <div className="lg:col-span-2 space-y-5">
              <div className="text-xs font-mono-hud uppercase tracking-widest text-emerald-400">
                {siteContent.buildings.kontak.roofTitle}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {siteContent.contact.headline}
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                {siteContent.contact.subtext}
              </p>

              <div className="space-y-2.5 text-sm text-slate-200">
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-emerald-400" />
                  <span>{siteContent.contact.email}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-emerald-400" />
                  <span>{siteContent.contact.phone}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                  <span>{siteContent.contact.location}</span>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2">
                {(['profil', 'project', 'about', 'kontak'] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => fastTravelToZone(z)}
                    className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-medium capitalize cursor-pointer"
                  >
                    Teleport 3D: {z}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-3">
              {sent ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                  <h3 className="font-display text-xl font-bold text-white">Pesan Terkirim!</h3>
                  <p className="text-sm text-slate-400">
                    Terima kasih {formName}, kami akan segera menghubungi Anda.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false);
                      setFormName('');
                      setFormEmail('');
                      setFormMsg('');
                    }}
                    className="px-4 py-2 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer"
                  >
                    Kirim Pesan Baru
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Nama Lengkap"
                      className="w-full px-4 py-3 rounded-xl bg-slate-950/90 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white"
                    />
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="Email Anda"
                      className="w-full px-4 py-3 rounded-xl bg-slate-950/90 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white"
                    />
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={formMsg}
                    onChange={(e) => setFormMsg(e.target.value)}
                    placeholder="Tulis pesan atau detail proyek..."
                    className="w-full px-4 py-3 rounded-xl bg-slate-950/90 border border-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white resize-none"
                  />
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-sm transition cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Kirim Pesan
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-8 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {siteContent.brandName} — Built with Vite, React Three Fiber, Rapier & Tailwind CSS.
      </footer>
    </div>
  );
}
