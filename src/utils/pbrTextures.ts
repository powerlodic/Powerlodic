import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deterministic pseudo-random generator for reproducible photorealistic grain.
 */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface AsphaltTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createWetAsphaltTextures(): AsphaltTextureSet {
  const size = 512;
  const rand = mulberry32(4201);

  // Albedo
  const [albedoCanvas, aCtx] = createCanvas(size);
  aCtx.fillStyle = '#1b1f27';
  aCtx.fillRect(0, 0, size, size);

  // Fine mineral aggregate noise
  for (let i = 0; i < 24000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(20 + rand() * 34);
    const s = 1 + rand() * 1.8;
    aCtx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 6})`;
    aCtx.fillRect(x, y, s, s);
  }

  // Subtle darker tire-track streaks
  const grad1 = aCtx.createLinearGradient(0, 0, size, 0);
  grad1.addColorStop(0, 'rgba(0,0,0,0)');
  grad1.addColorStop(0.28, 'rgba(5,7,11,0.32)');
  grad1.addColorStop(0.42, 'rgba(0,0,0,0)');
  grad1.addColorStop(0.65, 'rgba(5,7,11,0.28)');
  grad1.addColorStop(1, 'rgba(0,0,0,0)');
  aCtx.fillStyle = grad1;
  aCtx.fillRect(0, 0, size, size);

  // Roughness map (dark blobs = glossy wet puddles, bright areas = dry rough asphalt)
  const [roughCanvas, rCtx] = createCanvas(size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(130 + rand() * 80);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Wet reflective puddle patches
  for (let p = 0; p < 14; p++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const radius = 32 + rand() * 68;
    const g = rCtx.createRadialGradient(cx, cy, 4, cx, cy, radius);
    g.addColorStop(0, 'rgba(20, 20, 20, 0.92)');
    g.addColorStop(0.6, 'rgba(42, 42, 42, 0.65)');
    g.addColorStop(1, 'rgba(180, 180, 180, 0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Bump map
  const [bumpCanvas, bCtx] = createCanvas(size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 20000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(85 + rand() * 90);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 1.5, 1.5);
  }

  return {
    map: configureTexture(albedoCanvas, 12, 12, true),
    roughnessMap: configureTexture(roughCanvas, 12, 12, false),
    bumpMap: configureTexture(bumpCanvas, 12, 12, false),
  };
}

export interface ConcreteTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createSidewalkConcreteTextures(): ConcreteTextureSet {
  const size = 512;
  const rand = mulberry32(991);
  const [albedoCanvas, aCtx] = createCanvas(size);
  aCtx.fillStyle = '#5c6472';
  aCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 12000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(78 + rand() * 34);
    aCtx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
    aCtx.fillRect(x, y, 2, 2);
  }

  // Architectural paving joints
  aCtx.strokeStyle = 'rgba(26, 32, 44, 0.72)';
  aCtx.lineWidth = 3;
  const step = 128;
  for (let x = 0; x <= size; x += step) {
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.lineTo(x, size);
    aCtx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y);
    aCtx.stroke();
  }

  const [roughCanvas, rCtx] = createCanvas(size);
  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 6000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(140 + rand() * 75);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(x, y, 3, 3);
  }

  return {
    map: configureTexture(albedoCanvas, 4, 4, true),
    roughnessMap: configureTexture(roughCanvas, 4, 4, false),
  };
}

export interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates modern architectural glass curtain-wall textures with interior office warmth
 * and crisp aluminum mullions.
 */
export function createGlassFacadeTextures(accentHex: string, seed: number): FacadeTextureSet {
  const size = 512;
  const rand = mulberry32(seed);

  const [albedoCanvas, aCtx] = createCanvas(size);
  const [emissiveCanvas, eCtx] = createCanvas(size);
  const [roughCanvas, rCtx] = createCanvas(size);

  // Dark steel frame base
  aCtx.fillStyle = '#0f172a';
  aCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#888888';
  rCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 12;
  const cellW = size / cols;
  const cellH = size / rows;
  const padX = 5;
  const padY = 6;

  for (let r = 0; r < rows; r++) {
    // Spandrel structural floor band every floor
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + padX;
      const y = r * cellH + padY;
      const w = cellW - padX * 2;
      const h = cellH - padY * 2;

      const litChance = rand();
      const isLit = litChance > 0.42;

      // Glass tint
      const glassGrad = aCtx.createLinearGradient(x, y, x, y + h);
      glassGrad.addColorStop(0, '#1e293b');
      glassGrad.addColorStop(0.5, '#0f1d34');
      glassGrad.addColorStop(1, '#1e3a5f');
      aCtx.fillStyle = glassGrad;
      aCtx.fillRect(x, y, w, h);

      // Glossy glass roughness
      rCtx.fillStyle = '#1a1a1a';
      rCtx.fillRect(x, y, w, h);

      // Warm or accent interior glow
      if (isLit) {
        const useAccent = rand() > 0.78;
        const glowGrad = eCtx.createLinearGradient(x, y, x, y + h);
        if (useAccent) {
          glowGrad.addColorStop(0, accentHex);
          glowGrad.addColorStop(1, '#090d16');
        } else {
          const warmth = rand() > 0.5 ? '#fde68a' : '#bae6fd';
          glowGrad.addColorStop(0, warmth);
          glowGrad.addColorStop(0.65, '#334155');
          glowGrad.addColorStop(1, '#0b1120');
        }
        eCtx.fillStyle = glowGrad;
        eCtx.fillRect(x + 2, y + 2, w - 4, h - 4);
      }
    }

    // Horizontal aluminum floor slab beam
    aCtx.fillStyle = '#1e2532';
    aCtx.fillRect(0, r * cellH, size, 4);
    rCtx.fillStyle = '#9e9e9e';
    rCtx.fillRect(0, r * cellH, size, 4);
  }

  return {
    map: configureTexture(albedoCanvas, 1, 1, true),
    emissiveMap: configureTexture(emissiveCanvas, 1, 1, true),
    roughnessMap: configureTexture(roughCanvas, 1, 1, false),
  };
}
