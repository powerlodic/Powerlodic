import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const DOWNLOADS = [
  {
    name: 'Soldier.glb (Character)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb',
    dest: 'public/models/character.glb',
  },
  {
    name: 'ferrari.glb (Sports Car)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/ferrari.glb',
    dest: 'public/models/ferrari.glb',
  },
  {
    name: 'LittlestTokyo.glb (City Landmark)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/LittlestTokyo.glb',
    dest: 'public/models/city-landmark.glb',
  },
  {
    name: 'brick_diffuse.jpg',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/brick_diffuse.jpg',
    dest: 'public/textures/brick_diffuse.jpg',
  },
  {
    name: 'brick_bump.jpg',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/brick_bump.jpg',
    dest: 'public/textures/brick_bump.jpg',
  },
  {
    name: 'grasslight-big.jpg',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/terrain/grasslight-big.jpg',
    dest: 'public/textures/grass.jpg',
  },
  {
    name: 'cloud.png (Volumetric Cloud Sprite)',
    url: 'https://rawcdn.githack.com/pmndrs/drei-assets/9225a9f1fbd449d9411125c2f419b843d0308c9f/cloud.png',
    dest: 'public/textures/cloud.png',
  },
];

const DRACO_FILES = [
  'draco_decoder.js',
  'draco_decoder.wasm',
  'draco_wasm_wrapper.js',
];

async function ensureDir(filePath) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
}

async function downloadFile({ name, url, dest }) {
  const fullDest = path.join(rootDir, dest);
  await ensureDir(fullDest);
  console.log(`Downloading ${name}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status} ${res.statusText}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  await fs.writeFile(fullDest, Buffer.from(arrayBuffer));
  const kb = (arrayBuffer.byteLength / 1024).toFixed(1);
  console.log(`  -> Saved ${dest} (${kb} KB)`);
}

async function copyDracoDecoders() {
  const srcDir = path.join(rootDir, 'node_modules/three/examples/jsm/libs/draco/gltf');
  const destDir = path.join(rootDir, 'public/draco');
  await fs.mkdir(destDir, { recursive: true });

  for (const file of DRACO_FILES) {
    const src = path.join(srcDir, file);
    const dest = path.join(destDir, file);
    await fs.copyFile(src, dest);
    const stat = await fs.stat(dest);
    console.log(`Copied Draco decoder: public/draco/${file} (${(stat.size / 1024).toFixed(1)} KB)`);
  }
}

async function main() {
  for (const item of DOWNLOADS) {
    await downloadFile(item);
  }
  await copyDracoDecoders();
  console.log('\nAll Three.js official 3D assets, PBR textures, and local Draco decoders are ready!');
}

main().catch((err) => {
  console.error('Asset download failed:', err);
  process.exit(1);
});
