export type ZoneId = 'profil' | 'project' | 'about' | 'kontak';

export interface BuildingZoneMeta {
  id: ZoneId;
  roofTitle: string;
  subtitle: string;
  district: string;
  accentColor: string;
  /** World coordinates of the building center [x, y, z] */
  position: [number, number, number];
  /** World coordinates where the player spawns on Fast Travel [x, y, z] */
  fastTravelPos: [number, number, number];
  /** Door sensor world coordinates [x, y, z] */
  doorPos: [number, number, number];
  /** Facing angle of building front in radians */
  rotationY: number;
}

export interface SkillItem {
  name: string;
  level: number;
  category: '3D & Graphics' | 'Frontend' | 'Backend & Cloud';
}

export interface ExperienceItem {
  period: string;
  role: string;
  company: string;
  summary: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  category: 'Web3D' | 'Fullstack' | 'UI/UX' | 'Mobile';
  year: string;
  tagline: string;
  description: string;
  tech: string[];
  metrics: string;
  accentFrom: string;
  accentTo: string;
  liveUrl: string;
  repoUrl: string;
  featured?: boolean;
}

export interface StudioValue {
  title: string;
  description: string;
  metric: string;
}

export interface SiteContent {
  brandName: string;
  brandTagline: string;
  buildings: Record<ZoneId, BuildingZoneMeta>;
  profile: {
    fullName: string;
    role: string;
    headline: string;
    bio: string;
    location: string;
    availability: string;
    yearsExperience: string;
    completedProjects: string;
    clientsSatisfied: string;
    skills: SkillItem[];
    experiences: ExperienceItem[];
  };
  projects: ProjectItem[];
  about: {
    studioName: string;
    mission: string;
    story: string;
    values: StudioValue[];
    workflow: { step: string; title: string; detail: string }[];
  };
  contact: {
    headline: string;
    subtext: string;
    email: string;
    phone: string;
    location: string;
    responseTime: string;
    socials: {
      label: string;
      handle: string;
      url: string;
    }[];
  };
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brandName: 'POWERLODIC',
  brandTagline: 'Interactive 3D Creative Engineering & Digital Architecture',
  buildings: {
    profil: {
      id: 'profil',
      roofTitle: 'PROFIL HQ',
      subtitle: 'Identitas, Keahlian & Rekam Jejak',
      district: 'North-West Financial Plaza',
      accentColor: '#f59e0b',
      position: [-20, 0, -20],
      fastTravelPos: [-11.5, 2.2, -11.5],
      doorPos: [-14.2, 1.4, -14.2],
      rotationY: Math.PI / 4,
    },
    project: {
      id: 'project',
      roofTitle: 'PROJECT TOWER',
      subtitle: 'Galeri Karya Web3D, Fullstack & Produk Digital',
      district: 'North-East Innovation Hub',
      accentColor: '#38bdf8',
      position: [20, 0, -20],
      fastTravelPos: [11.5, 2.2, -11.5],
      doorPos: [14.2, 1.4, -14.2],
      rotationY: -Math.PI / 4,
    },
    about: {
      id: 'about',
      roofTitle: 'ABOUT STUDIO',
      subtitle: 'Filosofi Desain, Proses Kerja & Budaya Riset',
      district: 'South-West Design Quarter',
      accentColor: '#a855f7',
      position: [-20, 0, 20],
      fastTravelPos: [-11.5, 2.2, 11.5],
      doorPos: [-14.2, 1.4, 14.2],
      rotationY: (3 * Math.PI) / 4,
    },
    kontak: {
      id: 'kontak',
      roofTitle: 'KONTAK LOUNGE',
      subtitle: 'Kolaborasi Proyek, Konsultasi & Media Sosial',
      district: 'South-East Waterfront',
      accentColor: '#10b981',
      position: [20, 0, 20],
      fastTravelPos: [11.5, 2.2, 11.5],
      doorPos: [14.2, 1.4, 14.2],
      rotationY: -(3 * Math.PI) / 4,
    },
  },
  profile: {
    fullName: 'Raka Pratama — Powerlodic',
    role: 'Creative Technologist & Senior Full-Stack 3D Engineer',
    headline: 'Merancang pengalaman web imersif yang memadukan presisi rekayasa dan estetika sinematik.',
    bio: 'Berfokus pada pengembangan aplikasi web modern, visualisasi 3D real-time berbasis WebGL/Three.js, serta arsitektur produk skala produksi yang cepat, responsif, dan berkesan. Setiap detail — mulai dari fisika real-time hingga tipografi UI — dibangun dengan standar kualitas tinggi.',
    location: 'Jakarta & Bali, Indonesia (Remote Global)',
    availability: 'Tersedia untuk Proyek Q1–Q2 & Kolaborasi Studio',
    yearsExperience: '7+ Tahun',
    completedProjects: '48+ Proyek',
    clientsSatisfied: '30+ Klien Global',
    skills: [
      { name: 'Three.js / React Three Fiber / GLSL', level: 96, category: '3D & Graphics' },
      { name: 'Blender PBR / Procedural Materials', level: 88, category: '3D & Graphics' },
      { name: 'React / TypeScript / Next.js / Vite', level: 97, category: 'Frontend' },
      { name: 'Tailwind CSS / Motion Design / UI Systems', level: 94, category: 'Frontend' },
      { name: 'Node.js / PostgreSQL / Cloud Architecture', level: 89, category: 'Backend & Cloud' },
      { name: 'Web Performance & GPU Optimization', level: 92, category: '3D & Graphics' },
    ],
    experiences: [
      {
        period: '2023 — Sekarang',
        role: 'Founder & Lead Creative Engineer',
        company: 'Powerlodic Interactive Studio',
        summary: 'Memimpin perancangan showroom virtual 3D, situs flagship interaktif, dan platform SaaS berkinerja tinggi untuk brand teknologi Asia & Eropa.',
      },
      {
        period: '2020 — 2023',
        role: 'Senior Frontend & WebGL Engineer',
        company: 'Nusantara Digital Labs',
        summary: 'Membangun konfigurator produk 3D real-time dengan konversi meningkat 41% dan sistem desain multi-aplikasi berbasis TypeScript.',
      },
      {
        period: '2018 — 2020',
        role: 'Full-Stack Software Engineer',
        company: 'Aether Cloud Systems',
        summary: 'Mengembangkan dashboard analitik real-time, API berlatensi rendah, dan pipeline CI/CD otomatis untuk produk enterprise.',
      },
    ],
  },
  projects: [
    {
      id: 'proj-neo-showroom',
      title: 'Aether EV 3D Configurator',
      category: 'Web3D',
      year: '2025',
      tagline: 'Showroom mobil listrik PBR real-time langsung di browser 60 FPS.',
      description: 'Konfigurator kendaraan listrik berbasis React Three Fiber dengan cat clearcoat fisik, simulasi pencahayaan HDRI dinamis, kamera sinematik otomatis, dan integrasi booking pre-order.',
      tech: ['Three.js', 'React Three Fiber', 'GLSL', 'Zustand', 'Tailwind CSS'],
      metrics: '+46% durasi interaksi • 60 FPS stabil di mobile',
      accentFrom: '#0ea5e9',
      accentTo: '#6366f1',
      liveUrl: 'https://github.com/powerlodic/Powerlodic',
      repoUrl: 'https://github.com/powerlodic/Powerlodic',
      featured: true,
    },
    {
      id: 'proj-metropolis-twin',
      title: 'Nusantara Smart City Twin',
      category: 'Web3D',
      year: '2025',
      tagline: 'Digital twin perkotaan interaktif dengan telemetri IoT live.',
      description: 'Visualisasi distrik urban skala besar untuk pemantauan energi gedung, kepadatan lalu lintas, dan simulasi cuaca real-time menggunakan instanced rendering dan Rapier physics.',
      tech: ['TypeScript', 'R3F', 'Rapier', 'WebSockets', 'Postprocessing'],
      metrics: '120k+ objek ter-instance • Latensi data < 80ms',
      accentFrom: '#f59e0b',
      accentTo: '#ef4444',
      liveUrl: 'https://github.com/powerlodic/Powerlodic',
      repoUrl: 'https://github.com/powerlodic/Powerlodic',
      featured: true,
    },
    {
      id: 'proj-pulse-commerce',
      title: 'Kinetix Commerce OS',
      category: 'Fullstack',
      year: '2024',
      tagline: 'Platform e-commerce headless dengan live inventory & analytics.',
      description: 'Arsitektur storefront super cepat dengan pencarian instan, manajemen stok multi-gudang, dan analitik performa konversi secara real-time.',
      tech: ['React 19', 'Node.js', 'PostgreSQL', 'Redis', 'Docker'],
      metrics: '99.98% uptime • Skor Lighthouse 99/100',
      accentFrom: '#10b981',
      accentTo: '#06b6d4',
      liveUrl: 'https://github.com/powerlodic/Powerlodic',
      repoUrl: 'https://github.com/powerlodic/Powerlodic',
    },
    {
      id: 'proj-vortex-design',
      title: 'Vortex Spatial UI Kit',
      category: 'UI/UX',
      year: '2024',
      tagline: 'Sistem desain glassmorphism & HUD untuk aplikasi AR/VR dan web 3D.',
      description: 'Koleksi 85+ komponen antarmuka responsif, token warna adaptif siang/malam, dan pedoman aksesibilitas WCAG AA untuk aplikasi spasial modern.',
      tech: ['Figma', 'Tailwind v4', 'React', 'Storybook', 'Motion'],
      metrics: 'Digunakan 14 tim produk • 85+ komponen modular',
      accentFrom: '#a855f7',
      accentTo: '#ec4899',
      liveUrl: 'https://github.com/powerlodic/Powerlodic',
      repoUrl: 'https://github.com/powerlodic/Powerlodic',
    },
    {
      id: 'proj-nomad-companion',
      title: 'Nomad Transit Mobile App',
      category: 'Mobile',
      year: '2024',
      tagline: 'Aplikasi navigasi urban dengan AR wayfinding & tiket nirsentuh.',
      description: 'Panduan mobilitas lintas moda transportasi dengan peta vektor offline, estimasi kedatangan presisi, dan antarmuka satu tangan yang ergonomis.',
      tech: ['React Native', 'TypeScript', 'Mapbox', 'GraphQL'],
      metrics: '180k+ unduhan • Rating 4.9/5.0',
      accentFrom: '#14b8a6',
      accentTo: '#3b82f6',
      liveUrl: 'https://github.com/powerlodic/Powerlodic',
      repoUrl: 'https://github.com/powerlodic/Powerlodic',
    },
  ],
  about: {
    studioName: 'Powerlodic Creative Lab',
    mission: 'Menjadikan web sebagai ruang eksplorasi hidup — bukan sekadar halaman statis.',
    story: 'Powerlodic lahir dari keyakinan bahwa portofolio dan produk digital seharusnya terasa seperti dunia yang bisa dijelajahi. Kami memadukan disiplin rekayasa perangkat lunak, grafis real-time ala gim AAA, dan desain antarmuka yang tetap ringan serta inklusif bagi semua perangkat.',
    values: [
      {
        title: 'Photorealistic Yet Lightweight',
        description: 'Material PBR presisi, pencahayaan ACES Filmic, dan optimasi otomatis untuk desktop kelas atas maupun smartphone.',
        metric: 'Adaptive 60 FPS',
      },
      {
        title: 'Accessible By Design',
        description: 'Selalu menyediakan alternatif navigasi cepat (Fast Travel) dan Mode Baca 2D agar informasi tetap mudah diakses semua pengunjung.',
        metric: 'Dual-Mode UX',
      },
      {
        title: 'Modular & Maintainable',
        description: 'Kode TypeScript bersih, state terpusat, serta dukungan Live Web CMS dan drop-in asset GLB tanpa perlu menulis ulang logika.',
        metric: 'Zero-Crash Loader',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Discovery & Worldbuilding',
        detail: 'Menentukan narasi brand, struktur informasi, tata letak ruang 3D, dan target performa lintas perangkat.',
      },
      {
        step: '02',
        title: 'Prototyping & Physics',
        detail: 'Menyusun blok arsitektur, kontrol karakter responsif, serta interaksi pintu/sensor dan antarmuka HUD.',
      },
      {
        step: '03',
        title: 'Lookdev PBR & Polish',
        detail: 'Kalibrasi shader, refleksi aspal, pencahayaan HDRI, Bloom terkendali, dan uji lintas layar Desktop hingga Mobile.',
      },
      {
        step: '04',
        title: 'CI/CD Launch & Live CMS',
        detail: 'Deploy otomatis ke GitHub Pages atau CDN global lengkap dengan kemudahan pembaruan konten real-time.',
      },
    ],
  },
  contact: {
    headline: 'Mari Bangun Dunia Digital Anda Berikutnya',
    subtext: 'Punya ide website 3D interaktif, aplikasi produk, atau kolaborasi kreatif? Kirim pesan langsung dari lounge ini atau hubungi kanal di bawah.',
    email: 'hello@powerlodic.dev',
    phone: '+62 812-3456-7890',
    location: 'SCBD Sudirman, Jakarta Selatan — Indonesia',
    responseTime: 'Balasan rata-rata < 24 jam kerja',
    socials: [
      { label: 'GitHub', handle: '@powerlodic', url: 'https://github.com/powerlodic' },
      { label: 'LinkedIn', handle: 'in/powerlodic', url: 'https://linkedin.com' },
      { label: 'Instagram', handle: '@powerlodic.studio', url: 'https://instagram.com' },
      { label: 'X / Twitter', handle: '@powerlodic', url: 'https://x.com' },
    ],
  },
};
