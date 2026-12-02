# POWERLODIC CITY — 3D Open-World GTA-Style Portfolio

Portofolio 3D open-world interaktif bergaya GTA yang dibangun dengan **Vite + React 19 + TypeScript + Tailwind CSS + React Three Fiber + Rapier Physics + Ecctrl + Postprocessing**, responsif untuk **Desktop maupun Mobile/Tablet**, dilengkapi **Live Web CMS**, **Mode Baca 2D**, dan siap auto-deploy ke **GitHub Pages**.

---

## Fitur Utama

- **Smart Asset Loader + PBR Fallback Zero-Crash**:
  - Otomatis memuat `./models/character.glb` (Mixamo/Blender dengan animasi `Idle`, `Walk`, `Run`, `Jump`, `Fall`) dan `./models/city-block.glb` jika tersedia di `public/models/`.
  - Jika file `.glb` belum ditambahkan, langsung menjalankan kota 3D PBR photorealistic bawaan (karakter urban beranimasi halus, aspal basah reflektif, 4 gedung kaca modern dengan papan nama 3D dinamis di atas atap, lampu jalan glowing, trotoar, pohon, dan mobil clearcoat) tanpa error 404.
- **Kontrol Lengkap Desktop & Mobile/Tablet**:
  - **Desktop**: `WASD` / Arrow Keys (jalan), `Shift` (sprint), `Space` (lompat), drag mouse (putar kamera third-person), `E` (masuk bangunan).
  - **Mobile/Tablet**: Joystick sentuh (`EcctrlJoystick`) + tombol `LOMPAT`, `LARI`, dan `MASUK` aktif otomatis pada layar sentuh, serta tombol toggle **Touch UI** di HUD untuk uji coba di desktop.
- **3 Preset Atmosfer + Optimasi Performa**:
  - **Golden Sunset**, **Night Rain** (dengan efek hujan 3D & refleksi aspal basah), dan **Clear Day**.
  - Toggle **Ultra PBR** (`dpr [1, 2]`, shadow `2048`, Bloom + ACES Filmic) vs **Smooth Mobile** (`dpr [1, 1.25]`, shadow `1024`, post-processing off).
- **HUD Real-Time, Live Web CMS & Mode Baca 2D**:
  - Minimap radar melingkar 60 FPS, tombol **Fast Travel**, modal konten lengkap (**Profil**, **Project** berfilter, **About**, **Kontak** interaktif), **Live CMS** tersimpan di `localStorage` (+ Export/Import JSON & Reset Default), serta **Mode Baca 2D**.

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

## Paket Aset 3D Resmi Three.js & Decoder Draco Lokal

Proyek ini sudah menyertakan paket aset 3D resmi dari repositori `mrdoob/three.js` beserta decoder Draco lokal di `public/draco/` agar bekerja 100% offline maupun di sub-path GitHub Pages:

- `public/models/character.glb` — Karakter rigged `Soldier.glb` (`Idle`, `Walk`, `Run`)
- `public/models/ferrari.glb` — 4 unit mobil sport Ferrari clearcoat dengan warna berbeda
- `public/models/city-landmark.glb` — Diorama kota bertingkat & trem beranimasi `LittlestTokyo.glb` (Zona **PROJECT**)
- `public/textures/brick_diffuse.jpg`, `brick_bump.jpg`, `grass.jpg`, `cloud.png` — Tekstur PBR dinding bata rumah modern, rumput taman, dan awan volumetrik
- `public/draco/` — `draco_decoder.js`, `draco_decoder.wasm`, `draco_wasm_wrapper.js`

Jika ingin mengunduh ulang seluruh aset tersebut kapan saja (Windows/macOS/Linux):

```bash
npm run fetch-assets
```

Anda juga dapat mengganti `public/models/character.glb` dengan model Mixamo/Blender kustom lainnya selama klip animasi utamanya tersedia.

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
