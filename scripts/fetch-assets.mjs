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
    name: 'ferrari.glb (Drivable Sports Car)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/ferrari.glb',
    dest: 'public/models/ferrari.glb',
  },
  {
    name: 'city-sky.hdr (Photographic Sky HDRI)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/equirectangular/venice_sunset_1k.hdr',
    dest: 'public/hdri/city-sky.hdr',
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
  console.log('\nAll photorealistic 3D assets, HDRI sky, and local Draco decoders are ready!');
  console.log('Optional: Place your custom realistic city model at public/models/gta-city.glb');
}

main().catch((err) => {
  console.error('Asset download failed:', err);
  process.exit(1);
});
