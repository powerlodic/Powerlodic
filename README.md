# POWERLODIC CITY — 3D Open-World GTA-Style Portfolio

Portofolio 3D open-world interaktif bergaya GTA yang dibangun dengan **Vite + React 19 + TypeScript + Tailwind CSS + React Three Fiber + Rapier Physics + Ecctrl + Postprocessing**, responsif untuk **Desktop maupun Mobile/Tablet**, dilengkapi **Live Web CMS**, **Mode Baca 2D**, dan siap auto-deploy ke **GitHub Pages**.

---

## Fitur Utama

- **Smart Asset Loader + PBR Fallback Zero-Crash**:
  - Otomatis memuat `./models/character.glb` (Mixamo/Blender dengan animasi `Idle`, `Walk`, `Run`, `Jump`, `Fall`) dan `./models/city-block.glb` jika tersedia di `public/models/`.
  - Jika file `.glb` belum ditambahkan, langsung menjalankan kota 3D PBR photorealistic bawaan (karakter urban beranimasi halus, aspal basah reflektif, 4 gedung kaca modern dengan papan nama 3D dinamis di atas atap, lampu jalan glowing, trotoar, pohon, dan mobil clearcoat) tanpa error 404.
- **Kontrol Jalan Kaki & Menyetir Ferrari (Desktop & Mobile/Tablet)**:
  - **Jalan Kaki (Desktop)**: `WASD` / Arrow Keys (jalan), `Shift` (sprint), `Space` (lompat), drag mouse (putar kamera third-person), `E` (masuk zona), `F` (naik mobil).
  - **Menyetir Ferrari (Desktop)**: `W` (gas hingga 85 KM/H), `S` (rem / mundur), `A` / `D` (setir belok kiri/kanan), `Space` (rem tangan), `F` (keluar di samping pintu kiri mobil).
  - **Mobile/Tablet**: Joystick sentuh (`EcctrlJoystick`) otomatis berganti menjadi tombol sentuh kendaraan (**Belok Kiri/Kanan**, **GAS**, **REM/MUNDUR**, dan **KELUAR [F]**) saat menyetir, plus tombol **Touch UI** di HUD untuk uji coba di desktop.
- **Visual AAA Realistis**:
  - Langit & refleksi fotografi asli dari `public/hdri/city-sky.hdr` (`<Environment files="./hdri/city-sky.hdr" background />`), kabut horizon jarak jauh (`fogExp2`), serta `EffectComposer` (`Bloom` + `ACES_FILMIC`).
  - Otomatis memuat `public/models/gta-city.glb` dengan auto-grounding `Box3` (`Y = 0`, center `[0, 0]`), `envMapIntensity = 1.2`, dan collider solid `trimesh` Rapier.
- **HUD Real-Time, Live Web CMS & Mode Baca 2D**:
  - Minimap radar melingkar 60 FPS, Speedometer Digital + bar RPM saat menyetir, tombol **Fast Travel**, modal konten lengkap (**Profil**, **Project** berfilter, **About**, **Kontak** interaktif), **Live CMS** tersimpan di `localStorage`, serta **Mode Baca 2D**.

---

## Menjalankan Secara Lokal

```bash
# 1. Install dependencies
npm install

# 2. Jalankan dev server
npm run dev

# 3. Build produksi (TypeScript check + Vite bundle)
npm run build

# 4. Preview hasil build produksi
npm run preview
```

---

## Paket Aset 3D Realistis & Decoder Draco Lokal

- `public/models/character.glb` — Karakter rigged `Soldier.glb` (`Idle`, `Walk`, `Run`)
- `public/models/ferrari.glb` — 4 unit mobil sport Ferrari clearcoat yang bisa dimasuki & disetir (`[F]`)
- `public/models/gta-city.glb` — Letakkan model peta kota realistis Anda (Blender/Sketchfab `.glb`) di sini untuk auto-grounding `Box3` + fisika `trimesh` Rapier
- `public/hdri/city-sky.hdr` — Langit & pencahayaan fotografi HDRI 360° asli
- `public/draco/` — Decoder Draco lokal (`draco_decoder.js`, `draco_decoder.wasm`, `draco_wasm_wrapper.js`)

Untuk mengunduh ulang aset bawaan (Windows/macOS/Linux):

```bash
npm run fetch-assets
```

---

## Cara Push & Auto-Deploy ke GitHub Pages

Proyek ini sudah dikonfigurasi dengan `base: './'` di `vite.config.ts` dan GitHub Actions di `.github/workflows/deploy.yml`.

```bash
git add .
git commit -m "feat: initial 3D open-world GTA portfolio"
git push -u origin main
```

Setelah di-push ke branch `main`:
1. Buka tab **Settings → Pages** di repositori GitHub Anda.
2. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
3. Workflow **Deploy to GitHub Pages** akan otomatis menjalankan `npm ci`, `npm run build`, dan menerbitkan folder `dist/` ke URL GitHub Pages Anda.
