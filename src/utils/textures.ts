import * as THREE from 'three';

const texCache = new Map<string, unknown>();

function seededNoise(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function buildNormalFromHeight(heightData: Float32Array, size: number, strength = 2.4): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (heightData[y * size + xp] - heightData[y * size + xm]) * strength;
      const dy = (heightData[yp * size + x] - heightData[ym * size + x]) * strength;

      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function makeCanvasTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  pixelated = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (pixelated) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface PBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Asfalto argentino con grietas, parches de brea, líneas blancas y amarilla discontinua desgastada.
 */
export function getAsphaltPBR(repeatX = 1, repeatY = 12): PBRSet {
  const key = `asphalt-${repeatX}-${repeatY}`;
  if (texCache.has(key)) return texCache.get(key) as PBRSet;

  const size = 512;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const grain = seededNoise(x * 0.9, y * 0.9);
      const coarse = seededNoise(Math.floor(x / 5), Math.floor(y / 5));
      // Huella de rodadura en ambos carriles
      const laneWear =
        Math.exp(-Math.pow((x / size - 0.25) * 6, 2)) +
        Math.exp(-Math.pow((x / size - 0.75) * 6, 2));
      const val = 42 + grain * 24 + coarse * 10 - laneWear * 10;
      height[idx] = grain * 0.75 + coarse * 0.25;

      const p = idx * 4;
      // Asfalto realista gris oscuro desgastado
      const gray = Math.round(val);
      aImg.data[p] = gray;
      aImg.data[p + 1] = gray + 1;
      aImg.data[p + 2] = gray + 3;
      aImg.data[p + 3] = 255;

      const rVal = Math.min(255, Math.max(115, 195 + grain * 45 - laneWear * 55));
      rImg.data[p] = rVal;
      rImg.data[p + 1] = rVal;
      rImg.data[p + 2] = rVal;
      rImg.data[p + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Parches de brea y grietas longitudinales
  aCtx.strokeStyle = 'rgba(14, 15, 19, 0.65)';
  aCtx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    aCtx.beginPath();
    let cx = seededNoise(i, 11) * size;
    let cy = seededNoise(i, 22) * size;
    aCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (seededNoise(i * 7 + s, 3) - 0.5) * 48;
      cy += seededNoise(i * 7 + s, 4) * 65;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }

  // Líneas blancas laterales continuas (desgastadas)
  aCtx.fillStyle = 'rgba(235, 238, 242, 0.85)';
  aCtx.fillRect(14, 0, 10, size);
  aCtx.fillRect(size - 24, 0, 10, size);

  // Línea amarilla discontinua central
  aCtx.fillStyle = 'rgba(234, 179, 8, 0.88)';
  aCtx.fillRect(size / 2 - 5, 32, 10, 180);
  aCtx.fillRect(size / 2 - 5, 288, 10, 180);

  const normalCanvas = buildNormalFromHeight(height, size, 2.8);

  const result: PBRSet = {
    map: makeCanvasTex(aCanvas, repeatX, repeatY, true, false),
    normalMap: makeCanvasTex(normalCanvas, repeatX, repeatY, false),
    roughnessMap: makeCanvasTex(rCanvas, repeatX, repeatY, false),
  };
  texCache.set(key, result);
  return result;
}

/**
 * Asfalto urbano sin costura (sin líneas de ruta) para calles y avenidas de Buenos Aires.
 */
export function getUrbanAsphaltPBR(repeatX = 1, repeatY = 1): PBRSet {
  const key = `urban-asphalt-${repeatX}-${repeatY}`;
  if (texCache.has(key)) return texCache.get(key) as PBRSet;

  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const grain = seededNoise(x * 0.9, y * 0.9);
      const coarse = seededNoise(Math.floor(x / 4), Math.floor(y / 4));
      const val = 38 + grain * 22 + coarse * 9;
      height[idx] = grain * 0.72 + coarse * 0.28;

      const p = idx * 4;
      const gray = Math.round(val);
      aImg.data[p] = gray;
      aImg.data[p + 1] = gray + 1;
      aImg.data[p + 2] = gray + 3;
      aImg.data[p + 3] = 255;

      const rVal = Math.min(255, Math.max(145, 195 + grain * 42));
      rImg.data[p] = rVal;
      rImg.data[p + 1] = rVal;
      rImg.data[p + 2] = rVal;
      rImg.data[p + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(height, size, 2.4);
  const result: PBRSet = {
    map: makeCanvasTex(aCanvas, repeatX, repeatY, true, false),
    normalMap: makeCanvasTex(normalCanvas, repeatX, repeatY, false),
    roughnessMap: makeCanvasTex(rCanvas, repeatX, repeatY, false),
  };
  texCache.set(key, result);
  return result;
}

/**
 * Banquina de tierra / ripio y pasto pampeano-patagónico.
 */
export function getDirtGravelPBR(repeatX = 4, repeatY = 16): PBRSet {
  const key = `dirt-${repeatX}-${repeatY}`;
  if (texCache.has(key)) return texCache.get(key) as PBRSet;

  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const n1 = seededNoise(x * 0.7, y * 0.7);
      const n2 = seededNoise(Math.floor(x / 5), Math.floor(y / 5));
      const mix = n1 * 0.65 + n2 * 0.35;
      height[idx] = mix;

      const p = idx * 4;
      // Tierra seca / ripio y pasto pampeano natural
      const dryPatch = seededNoise(Math.floor(x / 12), Math.floor(y / 12)) > 0.65 ? 1 : 0;
      if (dryPatch) {
        aImg.data[p] = Math.round(98 + mix * 38);
        aImg.data[p + 1] = Math.round(86 + mix * 32);
        aImg.data[p + 2] = Math.round(62 + mix * 22);
      } else {
        aImg.data[p] = Math.round(66 + mix * 32);
        aImg.data[p + 1] = Math.round(84 + mix * 36);
        aImg.data[p + 2] = Math.round(46 + mix * 20);
      }
      aImg.data[p + 3] = 255;

      const rv = Math.round(215 + mix * 35);
      rImg.data[p] = rv;
      rImg.data[p + 1] = rv;
      rImg.data[p + 2] = rv;
      rImg.data[p + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalCanvas = buildNormalFromHeight(height, size, 3.4);

  const result: PBRSet = {
    map: makeCanvasTex(aCanvas, repeatX, repeatY, true, false),
    normalMap: makeCanvasTex(normalCanvas, repeatX, repeatY, false),
    roughnessMap: makeCanvasTex(rCanvas, repeatX, repeatY, false),
  };
  texCache.set(key, result);
  return result;
}

/**
 * Aplique símil madera del tablero del Taunus '83.
 */
export function getWoodgrainTexture(): THREE.CanvasTexture {
  const key = 'woodgrain-taunus';
  if (texCache.has(key)) return texCache.get(key) as THREE.CanvasTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c2d16';
  ctx.fillRect(0, 0, 256, 128);

  for (let y = 0; y < 128; y += 2) {
    const shade = Math.sin(y * 0.35) * 12 + seededNoise(y, 3) * 14;
    ctx.fillStyle = `rgba(${Math.round(45 + shade)}, ${Math.round(18 + shade * 0.5)}, 8, 0.45)`;
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = makeCanvasTex(canvas, 1, 1, true);
  texCache.set(key, tex);
  return tex;
}

/**
 * Tapizado negro acanalado para butacas y asiento trasero.
 */
export function getRibbedSeatTexture(): THREE.CanvasTexture {
  const key = 'ribbed-seat';
  if (texCache.has(key)) return texCache.get(key) as THREE.CanvasTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#191b1f';
  ctx.fillRect(0, 0, 128, 128);

  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = '#25282e';
    ctx.fillRect(x + 2, 0, 10, 128);
    ctx.fillStyle = '#0e1013';
    ctx.fillRect(x, 0, 2, 128);
  }

  const tex = makeCanvasTex(canvas, 2, 2, true);
  texCache.set(key, tex);
  return tex;
}

/**
 * Relojes analógicos del tablero Taunus 2.3 GT (Velocímetro 180 km/h o Tacómetro 7000 RPM).
 */
export function getGaugeDialTexture(type: 'speedo' | 'tacho'): THREE.CanvasTexture {
  const key = `dial-${type}`;
  if (texCache.has(key)) return texCache.get(key) as THREE.CanvasTexture;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b0d11';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.stroke();

  const startAngle = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;

  if (type === 'tacho') {
    // Zona roja desde 5.500 RPM
    const redStart = startAngle + sweep * (5.5 / 7);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 104, redStart, startAngle + sweep);
    ctx.stroke();
  }

  const steps = type === 'speedo' ? 9 : 7;
  ctx.font = 'bold 18px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= steps; i++) {
    const a = startAngle + (i / steps) * sweep;
    const x1 = 128 + Math.cos(a) * 108;
    const y1 = 128 + Math.sin(a) * 108;
    const x2 = 128 + Math.cos(a) * 92;
    const y2 = 128 + Math.sin(a) * 92;

    ctx.strokeStyle = type === 'tacho' && i >= 6 ? '#ef4444' : '#f1f5f9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const tx = 128 + Math.cos(a) * 72;
    const ty = 128 + Math.sin(a) * 72;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(type === 'speedo' ? String(i * 20) : String(i), tx, ty);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px Inter, Arial, sans-serif';
  ctx.fillText(type === 'speedo' ? 'KM/H' : 'RPM x1000', 128, 185);

  const tex = makeCanvasTex(canvas, 1, 1, true);
  texCache.set(key, tex);
  return tex;
}

/**
 * Carteles viales reglamentarios argentinos.
 */
export function getRoadSignTexture(
  kind: 'rn2' | 'max110' | 'noadelantar' | 'km',
  kmNumber = 0
): THREE.CanvasTexture {
  const key = `arsign-${kind}-${kind === 'km' ? kmNumber : 0}`;
  if (texCache.has(key)) return texCache.get(key) as THREE.CanvasTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'rn2') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 236, 236);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(10, 10, 236, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ARGENTINA', 128, 48);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px Inter, Arial, sans-serif';
    ctx.fillText('RUTA NAC.', 128, 120);
    ctx.font = 'bold 78px Inter, Arial, sans-serif';
    ctx.fillText('2', 128, 206);
  } else if (kind === 'max110') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 74px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('110', 128, 122);
    ctx.font = 'bold 22px Inter, Arial, sans-serif';
    ctx.fillText('MÁXIMA', 128, 178);
  } else if (kind === 'noadelantar') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(72, 105, 42, 46);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(142, 105, 42, 46);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(56, 200);
    ctx.lineTo(200, 56);
    ctx.stroke();
  } else {
    // Mojón kilométrico
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#0c5c33';
    ctx.fillRect(0, 0, 256, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RN 2', 128, 48);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px Inter, Arial, sans-serif';
    ctx.fillText('KM', 128, 125);
    ctx.font = 'bold 76px Inter, Arial, sans-serif';
    ctx.fillText(String(kmNumber), 128, 205);
  }

  const tex = makeCanvasTex(canvas, 1, 1, true);
  texCache.set(key, tex);
  return tex;
}
