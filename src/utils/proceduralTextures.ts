import * as THREE from 'three';

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let cachedTextures: {
  snowAlbedo: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  iceAlbedo: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  plazaAlbedo: THREE.CanvasTexture;
  brickSnowBump: THREE.CanvasTexture;
} | null = null;

export function getProceduralTextures() {
  if (cachedTextures) return cachedTextures;

  // 1. Soft Animal Crossing sparkling snow albedo + gentle drift bump
  const [snowC, snowCtx] = makeCanvas(256);
  snowCtx.fillStyle = '#f8fbff';
  snowCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 18 + Math.random() * 44;
    const g = snowCtx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(222, 238, 252, 0.34)' : 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    snowCtx.fillStyle = g;
    snowCtx.beginPath();
    snowCtx.arc(x, y, r, 0, Math.PI * 2);
    snowCtx.fill();
  }
  // Tiny subtle snow crystal glints
  for (let i = 0; i < 220; i++) {
    snowCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(210,232,250,0.45)';
    snowCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  const [bumpC, bumpCtx] = makeCanvas(256);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 30;
    const g = bumpCtx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(205,205,205,0.4)' : 'rgba(65,65,65,0.32)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bumpCtx.fillStyle = g;
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r, 0, Math.PI * 2);
    bumpCtx.fill();
  }

  // 2. Frosted pastel skating lake ice
  const [iceC, iceCtx] = makeCanvas(256);
  const iceGrad = iceCtx.createLinearGradient(0, 0, 256, 256);
  iceGrad.addColorStop(0, '#bce8ff');
  iceGrad.addColorStop(0.5, '#9edbff');
  iceGrad.addColorStop(1, '#c9f0ff');
  iceCtx.fillStyle = iceGrad;
  iceCtx.fillRect(0, 0, 256, 256);
  iceCtx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  iceCtx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    iceCtx.beginPath();
    iceCtx.moveTo(x, y);
    iceCtx.lineTo(x + 28 + Math.random() * 34, y - 16 - Math.random() * 24);
    iceCtx.stroke();
  }

  // 3. Cozy warm hand-painted wood grain (bridges, cottages, fences)
  const [woodC, woodCtx] = makeCanvas(256);
  woodCtx.fillStyle = '#c89262';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    woodCtx.fillStyle = y % 64 === 0 ? 'rgba(130, 82, 46, 0.16)' : 'rgba(255, 232, 200, 0.14)';
    woodCtx.fillRect(0, y, 256, 30);
    woodCtx.fillStyle = 'rgba(92, 56, 32, 0.25)';
    woodCtx.fillRect(0, y + 30, 256, 2);
  }

  // 4. Animal Crossing town plaza circular stone bricks
  const [plazaC, plazaCtx] = makeCanvas(256);
  plazaCtx.fillStyle = '#e7dcc8';
  plazaCtx.fillRect(0, 0, 256, 256);
  const tileColors = ['#efe5d4', '#dfd1bc', '#e9decb', '#d9c8b1'];
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      plazaCtx.fillStyle = tileColors[(row * 3 + col + 8) % tileColors.length];
      plazaCtx.beginPath();
      plazaCtx.roundRect(col * 32 + offset + 2, row * 32 + 2, 28, 28, 6);
      plazaCtx.fill();
    }
  }

  // 5. Compact snow brick frost bump
  const [brickC, brickCtx] = makeCanvas(128);
  brickCtx.fillStyle = '#909090';
  brickCtx.fillRect(0, 0, 128, 128);
  brickCtx.strokeStyle = '#606060';
  brickCtx.lineWidth = 6;
  brickCtx.strokeRect(3, 3, 122, 122);
  for (let i = 0; i < 45; i++) {
    brickCtx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.35)' : 'rgba(90,90,90,0.25)';
    brickCtx.beginPath();
    brickCtx.arc(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 8, 0, Math.PI * 2);
    brickCtx.fill();
  }

  cachedTextures = {
    snowAlbedo: finalizeTexture(snowC, 14, 14, true),
    snowBump: finalizeTexture(bumpC, 16, 16, false),
    iceAlbedo: finalizeTexture(iceC, 3, 3, true),
    woodAlbedo: finalizeTexture(woodC, 2, 2, true),
    plazaAlbedo: finalizeTexture(plazaC, 4, 4, true),
    brickSnowBump: finalizeTexture(brickC, 1, 1, false),
  };

  return cachedTextures;
}
