import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const OUTPUT_GLB = path.join(rootDir, 'public/models/gta-city.glb');

// ============================================================================
// 1. PURE NODE.JS PNG ENCODER (ZERO EXTERNAL DEPENDENCIES)
// ============================================================================
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Encodes an RGBA Uint8Array (width * height * 4) into a valid PNG Buffer.
 */
function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOff = y * (stride + 1);
    raw[rowOff] = 0; // filter none
    const srcOff = y * stride;
    raw.set(rgba.subarray(srcOff, srcOff + stride), rowOff + 1);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function setPixel(buf, w, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= w || y >= w) return;
  const idx = (y * w + x) * 4;
  buf[idx] = clampByte(r);
  buf[idx + 1] = clampByte(g);
  buf[idx + 2] = clampByte(b);
  buf[idx + 3] = clampByte(a);
}

function blendPixel(buf, w, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= w || y >= w || a <= 0) return;
  const idx = (y * w + x) * 4;
  const alpha = a / 255;
  const inv = 1 - alpha;
  buf[idx] = clampByte(r * alpha + buf[idx] * inv);
  buf[idx + 1] = clampByte(g * alpha + buf[idx + 1] * inv);
  buf[idx + 2] = clampByte(b * alpha + buf[idx + 2] * inv);
  buf[idx + 3] = clampByte(Math.min(255, buf[idx + 3] + a));
}

function fillRect(buf, w, x0, y0, rw, rh, r, g, b, a = 255) {
  const xEnd = Math.min(w, Math.round(x0 + rw));
  const yEnd = Math.min(w, Math.round(y0 + rh));
  for (let y = Math.max(0, Math.round(y0)); y < yEnd; y++) {
    for (let x = Math.max(0, Math.round(x0)); x < xEnd; x++) {
      setPixel(buf, w, x, y, r, g, b, a);
    }
  }
}

function drawEllipse(buf, w, cx, cy, rx, ry, angle, r, g, b, a = 255) {
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const bound = Math.ceil(Math.max(rx, ry)) + 2;
  const minX = Math.max(0, Math.floor(cx - bound));
  const maxX = Math.min(w - 1, Math.ceil(cx + bound));
  const minY = Math.max(0, Math.floor(cy - bound));
  const maxY = Math.min(w - 1, Math.ceil(cy + bound));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const d = (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry);
      if (d <= 1.0) {
        const shade = 0.85 + 0.25 * (1 - d);
        setPixel(buf, w, x, y, r * shade, g * shade, b * shade, a);
      }
    }
  }
}

// ============================================================================
// 2. PROCEDURAL PHOTOREALISTIC PBR TEXTURE GENERATORS
// ============================================================================
function generateTextures() {
  const textures = {};

  // A. Wet Asphalt Albedo + MetallicRoughness (glTF: G = roughness, B = metallic)
  {
    const S = 256;
    const rand = mulberry32(1001);
    const albedo = new Uint8Array(S * S * 4);
    const mr = new Uint8Array(S * S * 4);

    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const grain = (rand() - 0.5) * 24;
        const base = 30 + grain;
        setPixel(albedo, S, x, y, base, base + 2, base + 5, 255);
        // Default dry-damp asphalt roughness = 0.68, metalness = 0.08
        const rough = clampByte(174 + (rand() - 0.5) * 32);
        setPixel(mr, S, x, y, 0, rough, 22, 255);
      }
    }
    // Glossy wet puddle zones
    for (let p = 0; p < 10; p++) {
      const px = rand() * S;
      const py = rand() * S;
      const rad = 22 + rand() * 38;
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          let dx = Math.abs(x - px);
          let dy = Math.abs(y - py);
          if (dx > S / 2) dx = S - dx;
          if (dy > S / 2) dy = S - dy;
          const dist = Math.hypot(dx, dy);
          if (dist < rad) {
            const f = Math.pow(1 - dist / rad, 1.6);
            const idx = (y * S + x) * 4;
            mr[idx + 1] = clampByte(mr[idx + 1] * (1 - f * 0.8) + 32 * (f * 0.8)); // wet mirror roughness
            mr[idx + 2] = clampByte(mr[idx + 2] + 55 * f); // slight wet specular boost
            albedo[idx] = clampByte(albedo[idx] * (1 - f * 0.25));
            albedo[idx + 1] = clampByte(albedo[idx + 1] * (1 - f * 0.25));
            albedo[idx + 2] = clampByte(albedo[idx + 2] * (1 - f * 0.2));
          }
        }
      }
    }
    textures.asphaltAlbedo = encodePNG(S, S, albedo);
    textures.asphaltMR = encodePNG(S, S, mr);
  }

  // B. Concrete Sidewalk Paving Tiles
  {
    const S = 256;
    const rand = mulberry32(2002);
    const buf = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const n = (rand() - 0.5) * 18;
        const v = 96 + n;
        const isSeam = x % 64 < 2 || y % 64 < 2;
        if (isSeam) {
          setPixel(buf, S, x, y, 48, 52, 60, 255);
        } else {
          setPixel(buf, S, x, y, v, v + 3, v + 7, 255);
        }
      }
    }
    textures.sidewalk = encodePNG(S, S, buf);
  }

  // C. Glass Curtain-Wall Skyscraper Facades (Warm & Cool variants + Emissive)
  function buildGlassFacade(seed, warmTint) {
    const S = 256;
    const rand = mulberry32(seed);
    const albedo = new Uint8Array(S * S * 4);
    const emissive = new Uint8Array(S * S * 4);
    fillRect(albedo, S, 0, 0, S, S, 18, 24, 36, 255);
    fillRect(emissive, S, 0, 0, S, S, 0, 0, 0, 255);

    const cols = 8;
    const rows = 12;
    const cw = S / cols;
    const ch = S / rows;

    for (let r = 0; r < rows; r++) {
      // Spandrel floor beam
      fillRect(albedo, S, 0, r * ch, S, 4, 24, 32, 46, 255);
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 3;
        const y = r * ch + 5;
        const w = cw - 6;
        const h = ch - 7;
        const lit = rand() > 0.48;
        const baseR = warmTint ? 28 : 22;
        const baseG = warmTint ? 42 : 46;
        const baseB = warmTint ? 60 : 72;

        for (let py = Math.floor(y); py < Math.floor(y + h); py++) {
          const grad = (py - y) / h;
          for (let px = Math.floor(x); px < Math.floor(x + w); px++) {
            setPixel(
              albedo,
              S,
              px,
              py,
              baseR + grad * 16,
              baseG + grad * 20,
              baseB + grad * 28,
              255
            );
            if (lit && py > y + 2 && py < y + h - 2) {
              const eFade = 1 - grad * 0.55;
              if (warmTint) {
                setPixel(emissive, S, px, py, 235 * eFade, 178 * eFade, 108 * eFade, 255);
              } else {
                setPixel(emissive, S, px, py, 145 * eFade, 205 * eFade, 245 * eFade, 255);
              }
            }
          }
        }
      }
    }
    return { albedo: encodePNG(S, S, albedo), emissive: encodePNG(S, S, emissive) };
  }

  const glassWarm = buildGlassFacade(3003, true);
  const glassCool = buildGlassFacade(4004, false);
  textures.glassWarmAlbedo = glassWarm.albedo;
  textures.glassWarmEmissive = glassWarm.emissive;
  textures.glassCoolAlbedo = glassCool.albedo;
  textures.glassCoolEmissive = glassCool.emissive;

  // D. Precast Concrete Architectural Mid-Rise Facade
  {
    const S = 256;
    const rand = mulberry32(5005);
    const albedo = new Uint8Array(S * S * 4);
    const emissive = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const n = (rand() - 0.5) * 14;
        setPixel(albedo, S, x, y, 128 + n, 126 + n, 122 + n, 255);
        setPixel(emissive, S, x, y, 0, 0, 0, 255);
      }
    }
    // Recessed horizontal window ribbons
    const floors = 8;
    const fh = S / floors;
    for (let f = 0; f < floors; f++) {
      const wy = f * fh + 9;
      const wh = fh * 0.5;
      for (let c = 0; c < 6; c++) {
        const wx = c * (S / 6) + 5;
        const ww = S / 6 - 10;
        fillRect(albedo, S, wx - 2, wy - 2, ww + 4, wh + 4, 34, 40, 50, 255);
        fillRect(albedo, S, wx, wy, ww, wh, 26, 38, 54, 255);
        if (rand() > 0.55) {
          fillRect(emissive, S, wx + 2, wy + 2, ww - 4, wh - 4, 215, 165, 95, 255);
        }
      }
    }
    textures.concreteFacadeAlbedo = encodePNG(S, S, albedo);
    textures.concreteFacadeEmissive = encodePNG(S, S, emissive);
  }

  // E. Warm Stone/Terracotta Downtown Masonry Facade
  {
    const S = 256;
    const rand = mulberry32(6006);
    const albedo = new Uint8Array(S * S * 4);
    const emissive = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) {
      const row = Math.floor(y / 12);
      const mortarY = y % 12 === 0;
      for (let x = 0; x < S; x++) {
        const offsetX = (row % 2) * 16;
        const mortarX = (x + offsetX) % 32 === 0;
        if (mortarY || mortarX) {
          setPixel(albedo, S, x, y, 86, 80, 74, 255);
        } else {
          const n = (rand() - 0.5) * 18;
          setPixel(albedo, S, x, y, 134 + n, 88 + n * 0.7, 68 + n * 0.6, 255);
        }
        setPixel(emissive, S, x, y, 0, 0, 0, 255);
      }
    }
    // Warm architectural window bays
    for (let f = 0; f < 6; f++) {
      const wy = f * (S / 6) + 8;
      for (let c = 0; c < 4; c++) {
        const wx = c * 64 + 12;
        fillRect(albedo, S, wx - 2, wy - 2, 44, 28, 30, 34, 42, 255);
        fillRect(albedo, S, wx, wy, 40, 24, 22, 32, 46, 255);
        if (rand() > 0.45) {
          fillRect(emissive, S, wx + 2, wy + 2, 36, 20, 228, 172, 92, 255);
        }
      }
    }
    textures.masonryAlbedo = encodePNG(S, S, albedo);
    textures.masonryEmissive = encodePNG(S, S, emissive);
  }

  // F. Urban Park Lawn Grass
  {
    const S = 256;
    const rand = mulberry32(7007);
    const buf = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const n = (rand() - 0.5) * 26;
        setPixel(buf, S, x, y, 42 + n * 0.6, 78 + n, 38 + n * 0.5, 255);
      }
    }
    textures.grass = encodePNG(S, S, buf);
  }

  // G. Natural Tree & Palm Bark
  {
    const S = 128;
    const rand = mulberry32(8008);
    const buf = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) {
      const ring = Math.sin(y * 0.65) * 14;
      for (let x = 0; x < S; x++) {
        const furrow = Math.sin(x * 0.35 + Math.sin(y * 0.12) * 2) * 10;
        const n = (rand() - 0.5) * 14;
        const base = 78 + ring + furrow + n;
        setPixel(buf, S, x, y, base, base * 0.84, base * 0.68, 255);
      }
    }
    textures.bark = encodePNG(S, S, buf);
  }

  // H. Alpha-Cutout Botanical Palm Frond (Realistic Serrated Leaflets — NO Balls!)
  {
    const S = 256;
    const buf = new Uint8Array(S * S * 4); // transparent by default
    // Central rachis stem (bottom y=250 to tip y=12)
    for (let y = 14; y < 252; y++) {
      const t = (y - 14) / 238; // 0 = tip, 1 = base
      const halfW = 1.5 + t * 4.5;
      for (let x = Math.floor(128 - halfW); x <= Math.ceil(128 + halfW); x++) {
        setPixel(buf, S, x, y, 74 + t * 24, 114 + t * 14, 46, 255);
      }
    }
    // 26 pairs of feathered narrow pointed leaflets radiating smoothly from the stem
    const pairs = 26;
    for (let i = 0; i < pairs; i++) {
      const t = i / (pairs - 1); // 0 = near tip, 1 = near base
      const stemY = 22 + t * 218;
      // Enveloped frond silhouette (wide in middle, tapering cleanly at tip & base)
      const len = Math.sin(Math.pow(t, 0.72) * Math.PI) * 108 + 18;
      const bladeW = 4.2 + (1 - Math.abs(t - 0.5)) * 2.2;

      for (const side of [-1, 1]) {
        const steps = Math.ceil(len * 1.6);
        for (let s = 0; s <= steps; s++) {
          const u = s / steps; // 0 = stem, 1 = leaflet tip
          const px = 128 + side * u * len;
          // Leaflets sweep forward toward tip and gently droop outward
          const py = stemY - u * (24 * (1 - t * 0.45)) + u * u * 16;
          const wHere = bladeW * Math.sin(Math.pow(u, 0.55) * Math.PI);
          const shade = 0.78 + 0.34 * (1 - u * 0.5) + (side > 0 ? 0.06 : -0.05);
          const r = 46 * shade;
          const g = 104 * shade;
          const b = 42 * shade;

          for (let dy = -Math.ceil(wHere); dy <= Math.ceil(wHere); dy++) {
            setPixel(buf, S, Math.round(px), Math.round(py + dy), r, g, b, 255);
          }
        }
      }
    }
    textures.palmFrond = encodePNG(S, S, buf);
  }

  // I. Alpha-Cutout Botanical Deciduous Leaf-Cluster Sprig (Realistic Foliage Cards!)
  {
    const S = 256;
    const rand = mulberry32(9009);
    const buf = new Uint8Array(S * S * 4);

    // Draw woody twigs radiating from center-bottom
    const drawTwig = (x0, y0, x1, y1, thickness) => {
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = x0 + (x1 - x0) * u;
        const y = y0 + (y1 - y0) * u;
        const rad = Math.max(1, thickness * (1 - u * 0.5));
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            setPixel(buf, S, Math.round(x + dx), Math.round(y + dy), 66, 52, 38, 255);
          }
        }
      }
    };

    drawTwig(128, 232, 128, 56, 3.2);
    drawTwig(128, 175, 58, 92, 2.2);
    drawTwig(128, 165, 198, 88, 2.2);
    drawTwig(128, 120, 74, 58, 1.8);
    drawTwig(128, 118, 184, 54, 1.8);

    // Scatter 68 crisp overlapping organic oval/pointed leaves in natural olive & forest greens
    for (let i = 0; i < 68; i++) {
      const angle = rand() * Math.PI * 2;
      const rad = Math.pow(rand(), 0.62) * 92;
      const cx = 128 + Math.cos(angle) * rad;
      const cy = 124 + Math.sin(angle) * rad * 0.9;
      const rx = 11 + rand() * 11;
      const ry = 5.5 + rand() * 5.5;
      const leafRot = angle + (rand() - 0.5) * 1.2;
      const tone = rand();
      const r = 34 + tone * 34;
      const g = 74 + tone * 46;
      const b = 30 + tone * 22;
      drawEllipse(buf, S, cx, cy, rx, ry, leafRot, r, g, b, 255);
    }

    // Add subtle shadow/highlight leaf accents so canopy catches light organically
    for (let i = 0; i < 24; i++) {
      const cx = 64 + rand() * 128;
      const cy = 54 + rand() * 116;
      drawEllipse(buf, S, cx, cy, 9 + rand() * 7, 4.5 + rand() * 3.5, rand() * Math.PI, 68, 118, 48, 255);
    }

    // Keep edges cleanly transparent for alpha mask
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (x < 4 || x > S - 5 || y < 4 || y > S - 5) {
          blendPixel(buf, S, x, y, 0, 0, 0, 0);
          setPixel(buf, S, x, y, 0, 0, 0, 0);
        }
      }
    }

    textures.leafCluster = encodePNG(S, S, buf);
  }

  return textures;
}

// ============================================================================
// 3. GEOMETRY BUCKET COLLECTOR (AUTO-NORMALIZED & MERGED PER MATERIAL)
// ============================================================================
const buckets = new Map();

function pushGeo(materialKey, geo, matrix) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Keep only position, normal, uv so mergeGeometries never mismatches attributes
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  if (!buckets.has(materialKey)) buckets.set(materialKey, []);
  buckets.get(materialKey).push(g);
}

function addBox(mat, x, y, z, w, h, d, rotY = 0, uvScaleX = 1, uvScaleY = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (uvScaleX !== 1 || uvScaleY !== 1) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uvScaleX, uv.getY(i) * uvScaleY);
    }
  }
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
    new THREE.Vector3(1, 1, 1)
  );
  pushGeo(mat, g, m);
  g.dispose();
}

function addPlaneXZ(mat, x, y, z, w, d, repeatX = 1, repeatZ = 1) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  if (repeatX !== 1 || repeatZ !== 1) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatZ);
    }
  }
  const m = new THREE.Matrix4().makeTranslation(x, y, z);
  pushGeo(mat, g, m);
  g.dispose();
}

function addCylinder(mat, x, y, z, rt, rb, h, segs = 10, rotX = 0, rotY = 0, rotZ = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ)),
    new THREE.Vector3(1, 1, 1)
  );
  pushGeo(mat, g, m);
  g.dispose();
}

// ============================================================================
// 4. REALISTIC BOTANICAL BUILDERS (ZERO CARTOON SPHERES!)
// ============================================================================

/**
 * Iconic GTA Los Santos Curved Palm Tree with 12 Arching Sculpted Fronds.
 */
function addPalmTree(x, y, z, height = 8.5, leanAngle = 0, leanAmt = 0.9) {
  const segments = 6;
  const segH = height / segments;
  let curX = x;
  let curY = y;
  let curZ = z;

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const rb = 0.28 * (1 - t0 * 0.45);
    const rt = 0.28 * (1 - t1 * 0.45);
    const bend = Math.sin(t1 * Math.PI * 0.65) * leanAmt * 0.25;
    const nx = curX + Math.cos(leanAngle) * bend;
    const nz = curZ + Math.sin(leanAngle) * bend;
    const ny = curY + segH;

    const midX = (curX + nx) * 0.5;
    const midY = (curY + ny) * 0.5;
    const midZ = (curZ + nz) * 0.5;

    const dir = new THREE.Vector3(nx - curX, ny - curY, nz - curZ).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const g = new THREE.CylinderGeometry(rt, rb, segH * 1.06, 8);
    const mat4 = new THREE.Matrix4().compose(
      new THREE.Vector3(midX, midY, midZ),
      quat,
      new THREE.Vector3(1, 1, 1)
    );
    pushGeo('tree_bark', g, mat4);
    g.dispose();

    curX = nx;
    curY = ny;
    curZ = nz;
  }

  // Crown base
  addCylinder('tree_bark', curX, curY - 0.1, curZ, 0.22, 0.15, 0.5, 8);

  // 12 Arching Palm Fronds in 2 natural tiers (upper sunlit + lower sweeping)
  const buildFrondGeo = (length, width, archDrop) => {
    const segs = 5;
    const g = new THREE.PlaneGeometry(width, length, 2, segs);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i) + length / 2; // 0 at crown base -> length at tip
      const u = ly / length;
      // Graceful parabolic arch outward along +Z and drooping at tip
      const outZ = ly;
      const archY = Math.sin(u * Math.PI * 0.72) * (length * 0.28) - u * u * archDrop;
      // Slight V-fold along frond center rib
      const vFold = -Math.abs(lx) * 0.18;
      pos.setXYZ(i, lx, archY + vFold, outZ);
    }
    g.computeVertexNormals();
    return g;
  };

  const upperFrond = buildFrondGeo(3.2, 1.45, 0.85);
  const lowerFrond = buildFrondGeo(3.6, 1.55, 1.55);

  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2 + leanAngle;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, yaw, 0, 'YXZ'));
    pushGeo(
      'palm_frond',
      upperFrond,
      new THREE.Matrix4().compose(new THREE.Vector3(curX, curY + 0.15, curZ), q, new THREE.Vector3(1, 1, 1))
    );
  }
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + leanAngle + 0.45;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, yaw, 0, 'YXZ'));
    pushGeo(
      'palm_frond',
      lowerFrond,
      new THREE.Matrix4().compose(new THREE.Vector3(curX, curY - 0.05, curZ), q, new THREE.Vector3(1, 1, 1))
    );
  }

  upperFrond.dispose();
  lowerFrond.dispose();
}

/**
 * Realistic Multi-Branching Urban Deciduous Tree with Layered Alpha-Cutout Leaf-Sprig Cards.
 */
function addBranchingTree(x, y, z, scale = 1.0, seed = 1) {
  const rand = mulberry32(seed);
  const trunkH = 3.1 * scale;

  // Main tapered bark trunk
  addCylinder('tree_bark', x, y + trunkH * 0.5, z, 0.16 * scale, 0.28 * scale, trunkH, 8);

  // 5 Primary angled branches radiating outward from upper trunk
  const branchTips = [];
  const branchCount = 5;
  for (let b = 0; b < branchCount; b++) {
    const yaw = (b / branchCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const bLen = (1.8 + rand() * 0.9) * scale;
    const tilt = 0.52 + rand() * 0.28;
    const startY = y + trunkH * (0.78 + rand() * 0.18);

    const dir = new THREE.Vector3(
      Math.cos(yaw) * Math.sin(tilt),
      Math.cos(tilt),
      Math.sin(yaw) * Math.sin(tilt)
    ).normalize();

    const endPos = new THREE.Vector3(x, startY, z).addScaledVector(dir, bLen);
    const midPos = new THREE.Vector3(x, startY, z).addScaledVector(dir, bLen * 0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    const bGeo = new THREE.CylinderGeometry(0.06 * scale, 0.13 * scale, bLen, 6);
    pushGeo('tree_bark', bGeo, new THREE.Matrix4().compose(midPos, quat, new THREE.Vector3(1, 1, 1)));
    bGeo.dispose();

    branchTips.push(endPos);
  }
  // Crown apex tip
  branchTips.push(new THREE.Vector3(x, y + trunkH + 1.55 * scale, z));

  // Surround every branch tip with crossed, tilted alpha-cutout botanical leaf-sprig cards
  const cardGeo = new THREE.PlaneGeometry(2.3 * scale, 2.3 * scale);
  for (const tip of branchTips) {
    for (let c = 0; c < 4; c++) {
      const ox = (rand() - 0.5) * 1.15 * scale;
      const oy = (rand() - 0.35) * 0.95 * scale;
      const oz = (rand() - 0.5) * 1.15 * scale;
      const rx = (rand() - 0.5) * 0.95;
      const ry = (c / 4) * Math.PI + rand() * 0.6;
      const rz = (rand() - 0.5) * 0.7;
      const s = 0.8 + rand() * 0.45;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(tip.x + ox, tip.y + oy, tip.z + oz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(s, s, s)
      );
      pushGeo('leaf_cluster', cardGeo, m);
    }
  }
  cardGeo.dispose();
}

/**
 * Architectural Concrete Sidewalk Planter with Sculpted Radiating Agave / Ornamental Grass Blades
 * & Leafy Shrub Sprigs.
 */
function addArchitecturalPlanter(x, y, z, width = 2.2, depth = 1.0, rotY = 0, seed = 10) {
  const rand = mulberry32(seed);
  // Granite planter box
  addBox('curb_granite', x, y + 0.28, z, width, 0.56, depth, rotY);
  // Soil/grass bed inside
  addBox('grass_park', x, y + 0.56, z, width - 0.22, 0.04, depth - 0.22, rotY);

  // Sculpted radiating agave / fern leaf blades (sharp pointed curved blades)
  const bladeGeo = new THREE.ConeGeometry(0.08, 0.72, 4);
  bladeGeo.translate(0, 0.36, 0);

  const clusters = Math.max(1, Math.round(width / 1.1));
  for (let c = 0; c < clusters; c++) {
    const localX = clusters === 1 ? 0 : ((c / (clusters - 1)) - 0.5) * (width - 0.75);
    const cx = x + Math.cos(rotY) * localX;
    const cz = z - Math.sin(rotY) * localX;

    // 9 radiating spiky agave leaves per rosette
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + rand() * 0.3;
      const tilt = 0.35 + (k % 3) * 0.22;
      const sc = 0.75 + rand() * 0.45;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, a, 0, 'YXZ'));
      pushGeo(
        'agave_foliage',
        bladeGeo,
        new THREE.Matrix4().compose(new THREE.Vector3(cx, y + 0.56, cz), q, new THREE.Vector3(sc, sc, sc))
      );
    }

    // Add 2 crossed leafy sprig cards for lush botanical fullness
    const sprigGeo = new THREE.PlaneGeometry(0.95, 0.78);
    for (let s = 0; s < 2; s++) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY + s * 1.45 + rand() * 0.4, 0));
      pushGeo(
        'leaf_cluster',
        sprigGeo,
        new THREE.Matrix4().compose(new THREE.Vector3(cx, y + 0.88, cz), q, new THREE.Vector3(1, 1, 1))
      );
    }
    sprigGeo.dispose();
  }
  bladeGeo.dispose();
}

// ============================================================================
// 5. ARCHITECTURAL BUILDINGS & URBAN STREETSCAPE BUILDERS
// ============================================================================

function addGlassSkyscraper(x, z, w, d, height, glassMat, accentMat = 'emissive_accent_cyan') {
  const podiumH = 4.2;
  // Dark steel/granite podium
  addBox('dark_steel', x, podiumH * 0.5, z, w + 0.9, podiumH, d + 0.9);

  // Lower main glass tower
  const lowerH = height * 0.65;
  addBox(glassMat, x, podiumH + lowerH * 0.5, z, w, lowerH, d, 0, Math.round(w / 6), Math.round(lowerH / 10));

  // Upper setback tier (modern stepped skyline silhouette)
  const upperH = height * 0.35;
  const uw = w * 0.76;
  const ud = d * 0.76;
  addBox(
    glassMat,
    x,
    podiumH + lowerH + upperH * 0.5,
    z,
    uw,
    upperH,
    ud,
    0,
    Math.round(uw / 6),
    Math.round(upperH / 10)
  );

  // Structural corner steel columns
  const colH = podiumH + lowerH + 0.3;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox('dark_steel', x + sx * (w / 2 + 0.1), colH * 0.5, z + sz * (d / 2 + 0.1), 0.55, colH, 0.55);
    }
  }

  // Horizontal setback mechanical band
  addBox('dark_steel', x, podiumH + lowerH + 0.35, z, w + 0.5, 0.7, d + 0.5);

  // Rooftop crown, parapet, HVAC chillers & spire
  const topY = podiumH + lowerH + upperH;
  addBox('dark_steel', x, topY + 0.5, z, uw + 0.4, 1.0, ud + 0.4);
  addBox(accentMat, x, topY + 1.08, z, uw + 0.5, 0.18, ud + 0.5);
  addBox('dark_steel', x - uw * 0.2, topY + 1.8, z + ud * 0.15, uw * 0.38, 1.5, ud * 0.38);
  addCylinder('dark_steel', x + uw * 0.2, topY + 4.2, z - ud * 0.15, 0.06, 0.18, 6.2, 8);
}

function addCommercialMidRise(x, z, w, d, height, facadeMat, rotY = 0) {
  // Ground-floor dark glazed retail storefront
  addBox('dark_steel', x, 1.9, z, w + 0.2, 3.8, d + 0.2, rotY);
  // Warm storefront window glow strip
  addBox('emissive_lamp_warm', x, 1.8, z, w + 0.26, 1.4, d * 0.72, rotY);
  // Awning band
  addBox('dark_steel', x, 3.65, z, w + 1.0, 0.22, d + 1.0, rotY);
  // Upper architectural floors
  const upperH = height - 3.8;
  addBox(
    facadeMat,
    x,
    3.8 + upperH * 0.5,
    z,
    w,
    upperH,
    d,
    rotY,
    Math.max(1, Math.round(w / 7)),
    Math.max(1, Math.round(upperH / 8))
  );
  // Roof parapet & AC units
  addBox('dark_steel', x, height + 0.35, z, w + 0.3, 0.7, d + 0.3, rotY);
  addBox('dark_steel', x, height + 1.05, z, w * 0.32, 0.85, d * 0.32, rotY);
}

function addStreetLamp(x, z, rotY = 0) {
  addCylinder('dark_steel', x, 3.2, z, 0.07, 0.11, 6.4, 8);
  const armDx = Math.cos(rotY) * 0.8;
  const armDz = -Math.sin(rotY) * 0.8;
  addBox('dark_steel', x + armDx, 6.3, z + armDz, 1.65, 0.1, 0.12, rotY);
  const headDx = Math.cos(rotY) * 1.45;
  const headDz = -Math.sin(rotY) * 1.45;
  addBox('emissive_lamp_warm', x + headDx, 6.2, z + headDz, 0.55, 0.1, 0.24, rotY);
}

function addTrafficSignalGantry(x, z, rotY = 0) {
  // Vertical mast
  addCylinder('dark_steel', x, 3.5, z, 0.12, 0.16, 7.0, 8);
  // Horizontal cantilever arm reaching over the lane
  const armDx = Math.cos(rotY) * 2.6;
  const armDz = -Math.sin(rotY) * 2.6;
  addBox('dark_steel', x + armDx, 6.65, z + armDz, 5.2, 0.16, 0.16, rotY);
  // Signal housing + Red/Green lenses
  const sigDx = Math.cos(rotY) * 4.2;
  const sigDz = -Math.sin(rotY) * 4.2;
  addBox('dark_steel', x + sigDx, 6.2, z + sigDz, 0.42, 1.1, 0.38, rotY);
  addBox('emissive_signal_red', x + sigDx, 6.48, z + sigDz, 0.22, 0.22, 0.42, rotY);
  addBox('emissive_signal_green', x + sigDx, 5.92, z + sigDz, 0.22, 0.22, 0.42, rotY);
}

function addBusShelter(x, z, rotY = 0) {
  addBox('dark_steel', x, 2.55, z, 3.8, 0.14, 1.6, rotY);
  addBox('dark_steel', x, 1.28, z, 3.6, 2.4, 0.12, rotY);
  addBox('emissive_lamp_warm', x, 1.35, z, 1.1, 1.6, 0.18, rotY);
  addBox('curb_granite', x, 0.45, z, 2.6, 0.14, 0.55, rotY);
}

// ============================================================================
// 6. ASSEMBLE THE ENTIRE 140m x 140m DOWNTOWN GTA CITY
// ============================================================================
function buildCityGeometry() {
  // 1) Wet Reflective Asphalt Road Network Base (Y = 0.0)
  addPlaneXZ('asphalt_wet', 0, 0, 0, 152, 152, 18, 18);

  // 2) Road Markings (4-Lane Main Cross-Boulevards + Outer Ring Road)
  // North-South & East-West Double Yellow Centerlines
  for (const offset of [-0.14, 0.14]) {
    addPlaneXZ('road_markings_yellow', offset, 0.014, -39, 0.12, 56);
    addPlaneXZ('road_markings_yellow', offset, 0.014, 39, 0.12, 56);
    addPlaneXZ('road_markings_yellow', -39, 0.014, offset, 56, 0.12);
    addPlaneXZ('road_markings_yellow', 39, 0.014, offset, 56, 0.12);
  }

  // White Dashed 4-Lane Dividers
  for (const lane of [-4.5, 4.5]) {
    for (let pos = -62; pos <= 62; pos += 6.5) {
      if (Math.abs(pos) < 11) continue;
      addPlaneXZ('road_markings_white', lane, 0.014, pos, 0.13, 2.8);
      addPlaneXZ('road_markings_white', pos, 0.014, lane, 2.8, 0.13);
    }
  }

  // Outer Ring Road Yellow Centerlines (±44m loop)
  for (const side of [-44, 44]) {
    addPlaneXZ('road_markings_yellow', side, 0.014, -23.5, 0.12, 26);
    addPlaneXZ('road_markings_yellow', side, 0.014, 23.5, 0.12, 26);
    addPlaneXZ('road_markings_yellow', -23.5, 0.014, side, 26, 0.12);
    addPlaneXZ('road_markings_yellow', 23.5, 0.014, side, 26, 0.12);
  }

  // Zebra Crosswalks around Central Intersection
  for (const edge of [-10.2, 10.2]) {
    for (let s = -7.2; s <= 7.2; s += 1.6) {
      addPlaneXZ('road_markings_white', s, 0.015, edge, 0.72, 2.4);
      addPlaneXZ('road_markings_white', edge, 0.015, s, 2.4, 0.72);
    }
  }

  // 3) 4 Downtown City Blocks (x,z in ±[9..38]) with Open Corner Forecourts for Website Zones
  const quadrants = [
    { sx: -1, sz: -1, glass: 'glass_tower_warm', h: 34, mid1: 'concrete_facade', mid2: 'terracotta_masonry', accent: 'emissive_lamp_warm' },
    { sx: 1, sz: -1, glass: 'glass_tower_cool', h: 42, mid1: 'terracotta_masonry', mid2: 'concrete_facade', accent: 'emissive_accent_cyan' },
    { sx: -1, sz: 1, glass: 'glass_tower_cool', h: 30, mid1: 'terracotta_masonry', mid2: 'concrete_facade', accent: 'emissive_accent_cyan' },
    { sx: 1, sz: 1, glass: 'glass_tower_warm', h: 37, mid1: 'concrete_facade', mid2: 'terracotta_masonry', accent: 'emissive_lamp_warm' },
  ];

  let treeSeed = 100;

  for (const q of quadrants) {
    const { sx, sz } = q;

    // Raised Sidewalk Block Base (28m x 28m, slightly inset from roads, leaving corner forecourt flush!)
    // Main L-shaped sidewalk around the forecourt + outer half
    addBox('sidewalk_concrete', sx * 23.5, 0.06, sz * 28.0, 28, 0.12, 19, 0, 5, 3);
    addBox('sidewalk_concrete', sx * 28.0, 0.06, sz * 14.0, 19, 0.12, 9.5, 0, 3, 2);
    // Flush Granite Forecourt Plaza at [±14, ±14] (y = 0.012) so holographic rings at y = 0.03 sit cleanly on top!
    addPlaneXZ('sidewalk_concrete', sx * 13.8, 0.012, sz * 13.8, 9.4, 9.4, 2, 2);

    // Flagship Modern Glass Skyscraper behind the forecourt
    addGlassSkyscraper(sx * 24.5, sz * 24.5, 13.5, 13.5, q.h, q.glass, q.accent);

    // 2 Mid-Rise Commercial / Retail Buildings flanking the side streets
    addCommercialMidRise(sx * 32.8, sz * 14.5, 8.8, 9.5, 14 + (sx > 0 ? 4 : 0), q.mid1, 0);
    addCommercialMidRise(sx * 14.5, sz * 32.8, 9.5, 8.8, 16 + (sz > 0 ? 3 : 0), q.mid2, 0);

    // Corner Pocket Park on outer block corner [±34, ±34] with grass bed & branching deciduous trees
    addBox('curb_granite', sx * 34.0, 0.18, sz * 34.0, 7.6, 0.24, 7.6);
    addPlaneXZ('grass_park', sx * 34.0, 0.31, sz * 34.0, 7.0, 7.0, 2, 2);
    addBranchingTree(sx * 33.8, 0.3, sz * 33.8, 1.15, treeSeed++);
    addBranchingTree(sx * 35.8, 0.3, sz * 31.8, 0.85, treeSeed++);
    addArchitecturalPlanter(sx * 31.0, 0.12, sz * 36.2, 2.6, 0.9, 0, treeSeed++);

    // Sidewalk Planters framing the open forecourt plaza (never blocking [±14.2, ±14.2])
    addArchitecturalPlanter(sx * 18.8, 0.12, sz * 10.6, 2.4, 0.9, 0, treeSeed++);
    addArchitecturalPlanter(sx * 10.6, 0.12, sz * 18.8, 0.9, 2.4, 0, treeSeed++);
    addArchitecturalPlanter(sx * 25.0, 0.12, sz * 10.4, 2.2, 0.9, 0, treeSeed++);
    addArchitecturalPlanter(sx * 10.4, 0.12, sz * 25.0, 0.9, 2.2, 0, treeSeed++);
    addArchitecturalPlanter(sx * 36.8, 0.12, sz * 22.0, 0.9, 2.4, 0, treeSeed++);
    addArchitecturalPlanter(sx * 22.0, 0.12, sz * 36.8, 2.4, 0.9, 0, treeSeed++);

    // Iconic GTA Los Santos Palm Trees lining the main cross-boulevards!
    addPalmTree(sx * 10.2, 0.12, sz * 21.5, 9.2, sx * 0.5, 0.8);
    addPalmTree(sx * 10.2, 0.12, sz * 31.5, 8.6, -sx * 0.4, 0.7);
    addPalmTree(sx * 21.5, 0.12, sz * 10.2, 9.4, sz * 0.6, 0.85);
    addPalmTree(sx * 31.5, 0.12, sz * 10.2, 8.8, -sz * 0.5, 0.75);

    // Branching Deciduous Street Trees along the outer ring road sidewalks
    addBranchingTree(sx * 37.0, 0.12, sz * 15.0, 0.95, treeSeed++);
    addBranchingTree(sx * 37.0, 0.12, sz * 26.5, 1.05, treeSeed++);
    addBranchingTree(sx * 15.0, 0.12, sz * 37.0, 0.95, treeSeed++);
    addBranchingTree(sx * 26.5, 0.12, sz * 37.0, 1.05, treeSeed++);

    // Traffic Signal Gantry at central intersection corner
    const gantryRot = sx < 0 ? (sz < 0 ? 0 : 0) : Math.PI;
    addTrafficSignalGantry(sx * 9.5, sz * 9.5, gantryRot);

    // Modern LED Street Lamps along main avenue & ring road
    addStreetLamp(sx * 9.6, sz * 16.5, sx < 0 ? 0 : Math.PI);
    addStreetLamp(sx * 9.6, sz * 28.5, sx < 0 ? 0 : Math.PI);
    addStreetLamp(sx * 16.5, sz * 9.6, sz < 0 ? -Math.PI / 2 : Math.PI / 2);
    addStreetLamp(sx * 28.5, sz * 9.6, sz < 0 ? -Math.PI / 2 : Math.PI / 2);
    addStreetLamp(sx * 37.5, sz * 20.0, sx < 0 ? Math.PI : 0);
    addStreetLamp(sx * 20.0, sz * 37.5, sz < 0 ? Math.PI / 2 : -Math.PI / 2);

    // Modern Glass Bus Shelter on outer avenue
    addBusShelter(sx * 23.0, sz * 36.8, 0);

    // Sidewalk steel safety bollards along corner curb
    for (let b = 0; b < 3; b++) {
      addCylinder('dark_steel', sx * (11.2 + b * 2.2), 0.45, sz * 9.4, 0.08, 0.09, 0.85, 8);
    }
  }

  // 4) Outer Perimeter Downtown Skyline (Beyond Ring Road |x| > 50 or |z| > 50)
  // Creates a dense, uninterrupted GTA metropolis horizon on all 4 sides!
  const outerBlocks = [
    // North Skyline
    { x: -58, z: -58, w: 14, d: 14, h: 38, type: 'glass_tower_cool' },
    { x: -30, z: -59, w: 15, d: 13, h: 46, type: 'glass_tower_warm' },
    { x: -14, z: -59, w: 11, d: 12, h: 24, type: 'concrete_facade' },
    { x: 14, z: -59, w: 12, d: 12, h: 28, type: 'terracotta_masonry' },
    { x: 32, z: -59, w: 15, d: 13, h: 52, type: 'glass_tower_cool' },
    { x: 58, z: -58, w: 14, d: 14, h: 40, type: 'glass_tower_warm' },
    // South Skyline
    { x: -58, z: 58, w: 14, d: 14, h: 36, type: 'glass_tower_warm' },
    { x: -30, z: 59, w: 15, d: 13, h: 44, type: 'glass_tower_cool' },
    { x: -14, z: 59, w: 11, d: 12, h: 22, type: 'terracotta_masonry' },
    { x: 14, z: 59, w: 12, d: 12, h: 26, type: 'concrete_facade' },
    { x: 32, z: 59, w: 15, d: 13, h: 48, type: 'glass_tower_warm' },
    { x: 58, z: 58, w: 14, d: 14, h: 39, type: 'glass_tower_cool' },
    // West Skyline
    { x: -59, z: -30, w: 13, d: 15, h: 42, type: 'glass_tower_warm' },
    { x: -59, z: -14, w: 12, d: 11, h: 20, type: 'concrete_facade' },
    { x: -59, z: 14, w: 12, d: 11, h: 22, type: 'terracotta_masonry' },
    { x: -59, z: 30, w: 13, d: 15, h: 45, type: 'glass_tower_cool' },
    // East Skyline
    { x: 59, z: -30, w: 13, d: 15, h: 47, type: 'glass_tower_cool' },
    { x: 59, z: -14, w: 12, d: 11, h: 23, type: 'terracotta_masonry' },
    { x: 59, z: 14, w: 12, d: 11, h: 25, type: 'concrete_facade' },
    { x: 59, z: 30, w: 13, d: 15, h: 43, type: 'glass_tower_warm' },
  ];

  // Outer perimeter sidewalks & palm boulevards
  addBox('sidewalk_concrete', 0, 0.06, -59, 140, 0.12, 18, 0, 18, 3);
  addBox('sidewalk_concrete', 0, 0.06, 59, 140, 0.12, 18, 0, 18, 3);
  addBox('sidewalk_concrete', -59, 0.06, 0, 18, 0.12, 100, 0, 3, 14);
  addBox('sidewalk_concrete', 59, 0.06, 0, 18, 0.12, 100, 0, 3, 14);

  for (const b of outerBlocks) {
    if (b.type === 'glass_tower_warm' || b.type === 'glass_tower_cool') {
      addGlassSkyscraper(b.x, b.z, b.w, b.d, b.h, b.type);
    } else {
      addCommercialMidRise(b.x, b.z, b.w, b.d, b.h, b.type);
    }
  }

  // Outer Ring Road Palm Trees & Green Park Strips (16 more palms + 8 branching trees!)
  for (const pos of [-38, -22, 22, 38]) {
    addPalmTree(pos, 0.12, -51.2, 9.6, 0.4, 0.9);
    addPalmTree(pos, 0.12, 51.2, 9.2, -0.5, 0.85);
    addPalmTree(-51.2, 0.12, pos, 9.4, 1.1, 0.85);
    addPalmTree(51.2, 0.12, pos, 9.0, -1.2, 0.8);
  }
  for (const pos of [-44, 44]) {
    addBranchingTree(pos, 0.12, -52.5, 1.15, treeSeed++);
    addBranchingTree(pos, 0.12, 52.5, 1.15, treeSeed++);
    addBranchingTree(-52.5, 0.12, pos, 1.15, treeSeed++);
    addBranchingTree(52.5, 0.12, pos, 1.15, treeSeed++);
  }
}

// ============================================================================
// 7. GLTF 2.0 BINARY (.GLB) PACKER WITH EMBEDDED PBR TEXTURES
// ============================================================================
function buildGLB(textures) {
  const binChunks = [];
  let binOffset = 0;

  function appendBinary(buf) {
    // Align to 4-byte boundary per glTF 2.0 spec
    const pad = (4 - (binOffset % 4)) % 4;
    if (pad > 0) {
      binChunks.push(Buffer.alloc(pad));
      binOffset += pad;
    }
    const start = binOffset;
    binChunks.push(buf);
    binOffset += buf.length;
    return { byteOffset: start, byteLength: buf.length };
  }

  const bufferViews = [];
  const accessors = [];
  const images = [];
  const texturesJson = [];
  const samplers = [
    {
      magFilter: 9729, // LINEAR
      minFilter: 9987, // LINEAR_MIPMAP_LINEAR
      wrapS: 10497, // REPEAT
      wrapT: 10497, // REPEAT
    },
    {
      magFilter: 9729,
      minFilter: 9987,
      wrapS: 33071, // CLAMP_TO_EDGE for foliage cards
      wrapT: 33071,
    },
  ];

  function addImageTexture(pngBuf, samplerIndex = 0) {
    const view = appendBinary(pngBuf);
    const bvIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset: view.byteOffset,
      byteLength: view.byteLength,
    });
    const imgIndex = images.length;
    images.push({
      bufferView: bvIndex,
      mimeType: 'image/png',
    });
    const texIndex = texturesJson.length;
    texturesJson.push({
      sampler: samplerIndex,
      source: imgIndex,
    });
    return texIndex;
  }

  // Pack all PNG textures into binary buffer
  const texIdx = {
    asphaltAlbedo: addImageTexture(textures.asphaltAlbedo, 0),
    asphaltMR: addImageTexture(textures.asphaltMR, 0),
    sidewalk: addImageTexture(textures.sidewalk, 0),
    glassWarmAlbedo: addImageTexture(textures.glassWarmAlbedo, 0),
    glassWarmEmissive: addImageTexture(textures.glassWarmEmissive, 0),
    glassCoolAlbedo: addImageTexture(textures.glassCoolAlbedo, 0),
    glassCoolEmissive: addImageTexture(textures.glassCoolEmissive, 0),
    concreteFacadeAlbedo: addImageTexture(textures.concreteFacadeAlbedo, 0),
    concreteFacadeEmissive: addImageTexture(textures.concreteFacadeEmissive, 0),
    masonryAlbedo: addImageTexture(textures.masonryAlbedo, 0),
    masonryEmissive: addImageTexture(textures.masonryEmissive, 0),
    grass: addImageTexture(textures.grass, 0),
    bark: addImageTexture(textures.bark, 0),
    palmFrond: addImageTexture(textures.palmFrond, 1),
    leafCluster: addImageTexture(textures.leafCluster, 1),
  };

  // PBR Material definitions
  const materialDefs = {
    asphalt_wet: {
      name: 'Asphalt_Wet_PBR',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.asphaltAlbedo },
        metallicRoughnessTexture: { index: texIdx.asphaltMR },
        metallicFactor: 1.0,
        roughnessFactor: 1.0,
      },
    },
    road_markings_white: {
      name: 'Road_Markings_White',
      pbrMetallicRoughness: {
        baseColorFactor: [0.88, 0.9, 0.94, 1.0],
        metallicFactor: 0.05,
        roughnessFactor: 0.55,
      },
    },
    road_markings_yellow: {
      name: 'Road_Markings_Yellow',
      pbrMetallicRoughness: {
        baseColorFactor: [0.95, 0.68, 0.12, 1.0],
        metallicFactor: 0.05,
        roughnessFactor: 0.5,
      },
    },
    sidewalk_concrete: {
      name: 'Sidewalk_Concrete_PBR',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.sidewalk },
        metallicFactor: 0.08,
        roughnessFactor: 0.78,
      },
    },
    curb_granite: {
      name: 'Curb_Granite',
      pbrMetallicRoughness: {
        baseColorFactor: [0.24, 0.27, 0.33, 1.0],
        metallicFactor: 0.15,
        roughnessFactor: 0.65,
      },
    },
    glass_tower_warm: {
      name: 'Glass_Skyscraper_Warm',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.glassWarmAlbedo },
        metallicFactor: 0.82,
        roughnessFactor: 0.14,
      },
      emissiveTexture: { index: texIdx.glassWarmEmissive },
      emissiveFactor: [0.75, 0.65, 0.5],
    },
    glass_tower_cool: {
      name: 'Glass_Skyscraper_Cool',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.glassCoolAlbedo },
        metallicFactor: 0.86,
        roughnessFactor: 0.12,
      },
      emissiveTexture: { index: texIdx.glassCoolEmissive },
      emissiveFactor: [0.55, 0.72, 0.9],
    },
    concrete_facade: {
      name: 'Commercial_Concrete_Facade',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.concreteFacadeAlbedo },
        metallicFactor: 0.12,
        roughnessFactor: 0.72,
      },
      emissiveTexture: { index: texIdx.concreteFacadeEmissive },
      emissiveFactor: [0.5, 0.42, 0.3],
    },
    terracotta_masonry: {
      name: 'Downtown_Masonry_Facade',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.masonryAlbedo },
        metallicFactor: 0.08,
        roughnessFactor: 0.8,
      },
      emissiveTexture: { index: texIdx.masonryEmissive },
      emissiveFactor: [0.55, 0.45, 0.3],
    },
    dark_steel: {
      name: 'Architectural_Dark_Steel',
      pbrMetallicRoughness: {
        baseColorFactor: [0.11, 0.14, 0.19, 1.0],
        metallicFactor: 0.78,
        roughnessFactor: 0.34,
      },
    },
    emissive_lamp_warm: {
      name: 'Emissive_LED_Warm',
      pbrMetallicRoughness: {
        baseColorFactor: [1.0, 0.92, 0.76, 1.0],
        metallicFactor: 0.0,
        roughnessFactor: 0.3,
      },
      emissiveFactor: [1.0, 0.84, 0.56],
    },
    emissive_accent_cyan: {
      name: 'Emissive_Accent_Cyan',
      pbrMetallicRoughness: {
        baseColorFactor: [0.35, 0.82, 1.0, 1.0],
        metallicFactor: 0.1,
        roughnessFactor: 0.25,
      },
      emissiveFactor: [0.3, 0.78, 1.0],
    },
    emissive_signal_red: {
      name: 'Traffic_Signal_Red',
      pbrMetallicRoughness: {
        baseColorFactor: [1.0, 0.16, 0.16, 1.0],
        metallicFactor: 0.0,
        roughnessFactor: 0.25,
      },
      emissiveFactor: [1.0, 0.12, 0.12],
    },
    emissive_signal_green: {
      name: 'Traffic_Signal_Green',
      pbrMetallicRoughness: {
        baseColorFactor: [0.14, 0.95, 0.45, 1.0],
        metallicFactor: 0.0,
        roughnessFactor: 0.25,
      },
      emissiveFactor: [0.12, 0.95, 0.42],
    },
    grass_park: {
      name: 'Park_Grass_PBR',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.grass },
        metallicFactor: 0.02,
        roughnessFactor: 0.92,
      },
    },
    tree_bark: {
      name: 'Tree_Bark_PBR',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.bark },
        metallicFactor: 0.02,
        roughnessFactor: 0.92,
      },
    },
    palm_frond: {
      name: 'Palm_Frond_Foliage',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.palmFrond },
        metallicFactor: 0.04,
        roughnessFactor: 0.68,
      },
      alphaMode: 'MASK',
      alphaCutoff: 0.42,
      doubleSided: true,
    },
    leaf_cluster: {
      name: 'Deciduous_Leaf_Clusters',
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx.leafCluster },
        metallicFactor: 0.02,
        roughnessFactor: 0.76,
      },
      alphaMode: 'MASK',
      alphaCutoff: 0.42,
      doubleSided: true,
    },
    agave_foliage: {
      name: 'Agave_Ornamental_Blades',
      pbrMetallicRoughness: {
        baseColorFactor: [0.18, 0.42, 0.22, 1.0],
        metallicFactor: 0.06,
        roughnessFactor: 0.56,
      },
      doubleSided: true,
    },
  };

  const materialKeys = Object.keys(materialDefs);
  const materials = materialKeys.map((k) => materialDefs[k]);
  const meshes = [];
  const nodes = [];

  for (let matIndex = 0; matIndex < materialKeys.length; matIndex++) {
    const key = materialKeys[matIndex];
    const geos = buckets.get(key);
    if (!geos || geos.length === 0) continue;

    const merged = mergeGeometries(geos, false);
    if (!merged) continue;

    const posArr = new Float32Array(merged.attributes.position.array);
    const normArr = new Float32Array(merged.attributes.normal.array);
    const uvArr = new Float32Array(merged.attributes.uv.array);
    const vertCount = posArr.length / 3;

    // Compute exact min/max for POSITION accessor (required by glTF 2.0 spec)
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < vertCount; i++) {
      const px = posArr[i * 3];
      const py = posArr[i * 3 + 1];
      const pz = posArr[i * 3 + 2];
      if (px < min[0]) min[0] = px;
      if (py < min[1]) min[1] = py;
      if (pz < min[2]) min[2] = pz;
      if (px > max[0]) max[0] = px;
      if (py > max[1]) max[1] = py;
      if (pz > max[2]) max[2] = pz;
    }

    const posView = appendBinary(Buffer.from(posArr.buffer, posArr.byteOffset, posArr.byteLength));
    const posBvIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: posView.byteOffset, byteLength: posView.byteLength, target: 34962 });
    const posAccIdx = accessors.length;
    accessors.push({ bufferView: posBvIdx, componentType: 5126, count: vertCount, type: 'VEC3', min, max });

    const normView = appendBinary(Buffer.from(normArr.buffer, normArr.byteOffset, normArr.byteLength));
    const normBvIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: normView.byteOffset, byteLength: normView.byteLength, target: 34962 });
    const normAccIdx = accessors.length;
    accessors.push({ bufferView: normBvIdx, componentType: 5126, count: vertCount, type: 'VEC3' });

    const uvView = appendBinary(Buffer.from(uvArr.buffer, uvArr.byteOffset, uvArr.byteLength));
    const uvBvIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: uvView.byteOffset, byteLength: uvView.byteLength, target: 34962 });
    const uvAccIdx = accessors.length;
    accessors.push({ bufferView: uvBvIdx, componentType: 5126, count: vertCount, type: 'VEC2' });

    const meshIdx = meshes.length;
    meshes.push({
      name: `city_${key}`,
      primitives: [
        {
          attributes: {
            POSITION: posAccIdx,
            NORMAL: normAccIdx,
            TEXCOORD_0: uvAccIdx,
          },
          material: matIndex,
          mode: 4, // TRIANGLES
        },
      ],
    });

    nodes.push({
      name: `city_${key}`,
      mesh: meshIdx,
    });

    merged.dispose();
    geos.forEach((g) => g.dispose());
  }

  // Pad final binary buffer to 4-byte boundary
  const binPad = (4 - (binOffset % 4)) % 4;
  if (binPad > 0) {
    binChunks.push(Buffer.alloc(binPad));
    binOffset += binPad;
  }
  const binBuffer = Buffer.concat(binChunks);

  const gltf = {
    asset: { version: '2.0', generator: 'Powerlodic GTA City Generator' },
    scene: 0,
    scenes: [{ name: 'GTA_Downtown_City', nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    textures: texturesJson,
    images,
    samplers,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuffer.length }],
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad > 0) {
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]); // space-padded per glTF spec
  }

  const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuffer.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4); // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonChunkHeader = Buffer.alloc(8);
  jsonChunkHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonChunkHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binChunkHeader = Buffer.alloc(8);
  binChunkHeader.writeUInt32LE(binBuffer.length, 0);
  binChunkHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  return Buffer.concat([header, jsonChunkHeader, jsonBuf, binChunkHeader, binBuffer]);
}

async function main() {
  console.log('Generating photorealistic PBR textures & botanical foliage...');
  const textures = generateTextures();

  console.log('Building 140m x 140m GTA downtown city, palm avenues, branching trees & plants...');
  buildCityGeometry();

  console.log('Packing glTF 2.0 binary (.glb)...');
  const glb = buildGLB(textures);

  await fs.mkdir(path.dirname(OUTPUT_GLB), { recursive: true });
  await fs.writeFile(OUTPUT_GLB, glb);

  console.log(
    `✓ Created ${path.relative(rootDir, OUTPUT_GLB)} (${(glb.length / (1024 * 1024)).toFixed(2)} MB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
