import * as THREE from 'three';

export interface ProceduralTextureSet {
  neroColor: THREE.CanvasTexture;
  neroBump: THREE.CanvasTexture;
  carraraColor: THREE.CanvasTexture;
  carraraBump: THREE.CanvasTexture;
  terrazzoColor: THREE.CanvasTexture;
  terrazzoBump: THREE.CanvasTexture;
  walnutColor: THREE.CanvasTexture;
  walnutBump: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  mirrorReflectionColor: THREE.CanvasTexture;
  thermalDialColor: THREE.CanvasTexture;
  floorTileColor: THREE.CanvasTexture;
  contactShadowAlpha: THREE.CanvasTexture;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Nero Marquina dark charcoal-black marble with authentic delicate crisp white/silver veins
 * matching the mockup countertop and backsplash.
 */
function createNeroMarquinaTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Rich deep charcoal-black natural stone base matching Nero Marquina in mockup
  ctx.fillStyle = '#1B1F25';
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(73109);

  // Subtle smoky dark mineral clouds for organic depth
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 30 + rand() * 105;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const bright = rand() > 0.48;
    const alpha = 0.05 + rand() * 0.08;
    grad.addColorStop(0, bright ? `rgba(60, 66, 74, ${alpha})` : `rgba(12, 14, 18, ${alpha})`);
    grad.addColorStop(1, 'rgba(27, 31, 37, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Natural fractured diagonal white & pale-silver marble veins
  for (let v = 0; v < 26; v++) {
    const isMajor = v < 7;
    let x = rand() * size;
    let y = rand() * size * 0.25;
    const dirX = (rand() > 0.5 ? 1 : -1) * (0.4 + rand() * 1.1);
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(x, y);
    bCtx.moveTo(x, y);

    const steps = 28;
    for (let s = 1; s <= steps; s++) {
      y += (size / steps) * (0.85 + rand() * 0.35);
      x += dirX * 14 + Math.sin(s * 0.7 + v) * 9 + (rand() - 0.5) * 14;
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }

    ctx.strokeStyle = isMajor
      ? `rgba(218, 222, 226, ${0.32 + rand() * 0.24})`
      : `rgba(175, 180, 186, ${0.14 + rand() * 0.16})`;
    ctx.lineWidth = isMajor ? 1.4 + rand() * 1.8 : 0.6 + rand() * 0.9;
    ctx.lineCap = 'round';
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(104, 104, 104, 0.45)';
    bCtx.lineWidth = isMajor ? 1.6 : 0.8;
    bCtx.stroke();
  }

  // Delicate secondary branching hairline veins
  for (let h = 0; h < 34; h++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (rand() - 0.45) * 26;
      y += (rand() - 0.35) * 20;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(202, 206, 212, ${0.1 + rand() * 0.14})`;
    ctx.lineWidth = 0.5 + rand() * 0.6;
    ctx.stroke();
  }

  return {
    neroColor: configureTexture(colorCanvas, true, maxAnisotropy, 3, 1),
    neroBump: configureTexture(bumpCanvas, false, maxAnisotropy, 3, 1),
  };
}

function createCarraraTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#F2F0EC';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(104729);
  for (let i = 0; i < 40; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 40 + rand() * 110;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const alpha = 0.03 + rand() * 0.05;
    grad.addColorStop(0, `rgba(176, 174, 168, ${alpha})`);
    grad.addColorStop(1, 'rgba(176, 174, 168, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let v = 0; v < 18; v++) {
    const isPrimary = v < 6;
    let x = rand() * size;
    let y = 0;
    const drift = (rand() - 0.5) * 2.4;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(x, y);
    bCtx.moveTo(x, y);
    for (let step = 0; step <= 32; step++) {
      y = (step / 32) * size;
      x += drift * 12 + Math.sin(step * 0.5 + v) * 14 + (rand() - 0.5) * 10;
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
    ctx.strokeStyle = isPrimary
      ? `rgba(138, 140, 144, ${0.18 + rand() * 0.14})`
      : `rgba(165, 166, 168, ${0.09 + rand() * 0.1})`;
    ctx.lineWidth = isPrimary ? 2.4 + rand() * 3.0 : 0.8 + rand() * 1.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(110, 110, 110, 0.35)';
    bCtx.lineWidth = isPrimary ? 2.0 : 1.0;
    bCtx.stroke();
  }

  return {
    carraraColor: configureTexture(colorCanvas, true, maxAnisotropy, 3, 1),
    carraraBump: configureTexture(bumpCanvas, false, maxAnisotropy, 3, 1),
  };
}

function createTerrazzoTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#3B3E44';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(88213);
  const chipPalette = ['#E2DFD9', '#B9B6AE', '#676B72', '#26282C', '#C4A882', '#8B8F96'];

  for (let i = 0; i < 420; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const sides = 4 + Math.floor(rand() * 4);
    const radius = 2.5 + rand() * 11;
    const color = chipPalette[Math.floor(rand() * chipPalette.length)];
    const bumpShade = Math.floor(110 + rand() * 55);

    ctx.beginPath();
    bCtx.beginPath();
    for (let s = 0; s < sides; s++) {
      const angle = (s / sides) * Math.PI * 2 + rand() * 0.45;
      const r = radius * (0.65 + rand() * 0.45);
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (s === 0) {
        ctx.moveTo(px, py);
        bCtx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
        bCtx.lineTo(px, py);
      }
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    bCtx.closePath();
    bCtx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
    bCtx.fill();
  }

  return {
    terrazzoColor: configureTexture(colorCanvas, true, maxAnisotropy, 3, 1),
    terrazzoBump: configureTexture(bumpCanvas, false, maxAnisotropy, 3, 1),
  };
}

/**
 * Rich Vertical-Grain Dark American Walnut Wood for the 3 angled under-counter modesty panels
 * seen inside the open bays of the mockup.
 */
function createWalnutTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#3C2314';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(44109);
  const planks = 7;
  const plankW = size / planks;

  // Deep roasted dark American walnut vertical planks matching the mockup under-counter panels
  for (let p = 0; p < planks; p++) {
    const shadeDelta = Math.floor((rand() - 0.5) * 14);
    ctx.fillStyle = `rgb(${64 + shadeDelta}, ${38 + Math.floor(shadeDelta * 0.65)}, ${22 + Math.floor(shadeDelta * 0.45)})`;
    ctx.fillRect(p * plankW, 0, plankW, size);

    // Subtle plank seam
    ctx.fillStyle = 'rgba(20, 10, 5, 0.35)';
    ctx.fillRect(p * plankW, 0, 1.5, size);

    // Vertical cathedral & straight walnut fibers
    for (let g = 0; g < 60; g++) {
      const xBase = p * plankW + rand() * plankW;
      const dark = rand() > 0.32;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(xBase, 0);
      bCtx.moveTo(xBase, 0);
      for (let y = 0; y <= size; y += 24) {
        const dx = Math.sin(y * 0.016 + g * 0.8) * 3.2;
        ctx.lineTo(xBase + dx, y);
        bCtx.lineTo(xBase + dx, y);
      }
      ctx.strokeStyle = dark
        ? `rgba(26, 13, 6, ${0.22 + rand() * 0.25})`
        : `rgba(98, 60, 34, ${0.14 + rand() * 0.16})`;
      ctx.lineWidth = 0.9 + rand() * 1.8;
      ctx.stroke();

      bCtx.strokeStyle = dark ? 'rgba(90,90,90,0.48)' : 'rgba(165,165,165,0.35)';
      bCtx.lineWidth = 1;
      bCtx.stroke();
    }
  }

  return {
    walnutColor: configureTexture(colorCanvas, true, maxAnisotropy, 1.5, 1),
    walnutBump: configureTexture(bumpCanvas, false, maxAnisotropy, 1.5, 1),
  };
}

function createBrushedMetalBump(maxAnisotropy: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(99123);
  for (let y = 0; y < size; y++) {
    const shade = 114 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  return configureTexture(canvas, false, maxAnisotropy, 2, 2);
}

/**
 * Clean cool-silver architectural glass reflection gradient matching the panoramic mirror
 * appearance in the user's mockup photo (works in both WebGL AND exported .glb viewers!).
 */
function createMirrorReflectionTexture(maxAnisotropy: number) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w * 0.85, h);
  grad.addColorStop(0.0, '#A8B7C4');
  grad.addColorStop(0.32, '#C7D3DC');
  grad.addColorStop(0.58, '#B8C6D1');
  grad.addColorStop(0.85, '#CFD9E2');
  grad.addColorStop(1.0, '#AFC0CD');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal architectural sheen band
  const sheen = ctx.createLinearGradient(w * 0.15, 0, w * 0.65, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.45, 'rgba(245,250,255,0.22)');
  sheen.addColorStop(0.55, 'rgba(245,250,255,0.08)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createThermalDialColor(maxAnisotropy: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D5D8DC';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.38;

  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI * 0.42, Math.PI * 0.05);
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.95, Math.PI * 1.42);
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.font = '700 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1D4ED8';
  ctx.fillText('C', cx + r * 0.65, cy - 26);
  ctx.fillStyle = '#B91C1C';
  ctx.fillText('H', cx - r * 0.65, cy - 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFloorTileColor(maxAnisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F2F1EE';
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(5512);
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(185,182,176,0.09)' : 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y, r, r);
  }

  ctx.strokeStyle = 'rgba(170, 168, 162, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  return configureTexture(canvas, true, maxAnisotropy, 6, 6);
}

function createContactShadowAlpha(maxAnisotropy: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 20, 24, 0.45)');
  grad.addColorStop(0.55, 'rgba(18, 20, 24, 0.16)');
  grad.addColorStop(1, 'rgba(18, 20, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const { neroColor, neroBump } = createNeroMarquinaTextures(maxAnisotropy);
  const { carraraColor, carraraBump } = createCarraraTextures(maxAnisotropy);
  const { terrazzoColor, terrazzoBump } = createTerrazzoTextures(maxAnisotropy);
  const { walnutColor, walnutBump } = createWalnutTextures(maxAnisotropy);
  const brushedMetalBump = createBrushedMetalBump(maxAnisotropy);
  const mirrorReflectionColor = createMirrorReflectionTexture(maxAnisotropy);
  const thermalDialColor = createThermalDialColor(maxAnisotropy);
  const floorTileColor = createFloorTileColor(maxAnisotropy);
  const contactShadowAlpha = createContactShadowAlpha(maxAnisotropy);

  return {
    neroColor,
    neroBump,
    carraraColor,
    carraraBump,
    terrazzoColor,
    terrazzoBump,
    walnutColor,
    walnutBump,
    brushedMetalBump,
    mirrorReflectionColor,
    thermalDialColor,
    floorTileColor,
    contactShadowAlpha,
    dispose: () => {
      neroColor.dispose();
      neroBump.dispose();
      carraraColor.dispose();
      carraraBump.dispose();
      terrazzoColor.dispose();
      terrazzoBump.dispose();
      walnutColor.dispose();
      walnutBump.dispose();
      brushedMetalBump.dispose();
      mirrorReflectionColor.dispose();
      thermalDialColor.dispose();
      floorTileColor.dispose();
      contactShadowAlpha.dispose();
    },
  };
}
