import * as THREE from 'three';

/* ============================================================
   Procedural PBR Texture Factory
   Generates CanvasTexture map, normalMap (Sobel tangent-space),
   and roughnessMap for terrain, runway, canopy, pilot, & props.
   ============================================================ */

function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileNoise(x, y, period) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const wrap = (v) => ((v % period) + period) % period;
  const x0 = wrap(ix);
  const x1 = wrap(ix + 1);
  const y0 = wrap(iy);
  const y1 = wrap(iy + 1);
  const a = hash(x0, y0);
  const b = hash(x1, y0);
  const c = hash(x0, y1);
  const d = hash(x1, y1);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
}

function tileFbm(u, v, baseFreq = 8, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += tileNoise(u * freq, v * freq, freq) * amp;
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

/**
 * Convert a Float32Array grayscale height field (size x size) into a tangent-space normalMap CanvasTexture.
 */
function heightToNormalTexture(height, size, strength = 2.4, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const sample = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function makeCanvasTex(canvas, { srgb = false, repeat = 1, anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Procedural Terrain PBR (micro-detail map + normalMap + roughnessMap)
 */
export function createTerrainPBR(mapId, anisotropy = 4) {
  const size = 256;
  const repeat = 38;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = size;
  cMap.height = cRough.height = size;
  const ctxM = cMap.getContext('2d');
  const ctxR = cRough.getContext('2d');
  const imgM = ctxM.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = tileFbm(u, v, 8, 4);
      const n2 = tileFbm(u + 0.37, v + 0.19, 24, 3);
      let h = n1 * 0.65 + n2 * 0.35;

      if (mapId === 'desert') {
        // Wind-rippled sand pattern
        const ripple = Math.sin((u * 14 + n1 * 1.4) * Math.PI * 2) * 0.5 + 0.5;
        h = ripple * 0.45 + n2 * 0.55;
      } else if (mapId === 'snow') {
        // Wind-scoured snow crust + sparkle
        const drift = Math.sin((u * 6 + v * 3 + n1 * 1.2) * Math.PI * 2) * 0.5 + 0.5;
        h = drift * 0.38 + n1 * 0.62;
      }

      height[y * size + x] = h;
      const idx = (y * size + x) * 4;

      // Neutral-tinted detail multiplier (multiplies cleanly with vertex colors!)
      const shade = Math.round(212 + (h - 0.5) * 68);
      imgM.data[idx] = shade;
      imgM.data[idx + 1] = shade;
      imgM.data[idx + 2] = mapId === 'snow' ? Math.min(255, shade + 6) : shade;
      imgM.data[idx + 3] = 255;

      let rough = 225 - h * 35;
      if (mapId === 'snow') rough = 135 + h * 75;
      if (mapId === 'desert') rough = 205 - n2 * 40;
      const rVal = Math.round(Math.max(40, Math.min(255, rough)));
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rVal;
      imgR.data[idx + 3] = 255;
    }
  }

  ctxM.putImageData(imgM, 0, 0);
  ctxR.putImageData(imgR, 0, 0);

  return {
    map: makeCanvasTex(cMap, { srgb: true, repeat, anisotropy }),
    roughnessMap: makeCanvasTex(cRough, { srgb: false, repeat, anisotropy }),
    normalMap: heightToNormalTexture(height, size, mapId === 'snow' ? 1.8 : 2.8, repeat),
  };
}

/**
 * Weathered Runway PBR (asphalt aggregate, tire skid marks, cracks, markings)
 */
export function createRunwayPBR(cfg, anisotropy = 8) {
  const w = 512;
  const h = 1024;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = w;
  cMap.height = cRough.height = cBump.height = h;

  const ctx = cMap.getContext('2d');
  const ctxR = cRough.getContext('2d');
  const ctxB = cBump.getContext('2d');

  // Base runway color
  ctx.fillStyle = cfg.runwayBg;
  ctx.fillRect(0, 0, w, h);

  ctxR.fillStyle = 'rgb(218, 218, 218)';
  ctxR.fillRect(0, 0, w, h);

  ctxB.fillStyle = 'rgb(128, 128, 128)';
  ctxB.fillRect(0, 0, w, h);

  // Coarse aggregate speckle across albedo, roughness & bump
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const s = 1 + Math.random() * 2;
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, s, s);

    ctxR.fillStyle = bright ? 'rgba(245,245,245,0.22)' : 'rgba(175,175,175,0.22)';
    ctxR.fillRect(x, y, s, s);

    ctxB.fillStyle = bright ? 'rgba(185,185,185,0.3)' : 'rgba(72,72,72,0.3)';
    ctxB.fillRect(x, y, s, s);
  }

  // Rubber tire skid marks near approach & center touchdown zone (darker albedo, smoother/glossier roughness)
  for (let i = 0; i < 28; i++) {
    const sx = w * 0.28 + (Math.random() - 0.5) * 44 + (i % 2 === 0 ? 0 : w * 0.44 - 24);
    const sy = h * 0.14 + Math.random() * (h * 0.72);
    const len = 36 + Math.random() * 75;
    const lw = 3 + Math.random() * 5;
    ctx.fillStyle = 'rgba(12, 14, 18, 0.26)';
    ctx.fillRect(sx, sy, lw, len);
    ctxR.fillStyle = 'rgba(110, 110, 110, 0.45)';
    ctxR.fillRect(sx, sy, lw, len);
  }

  // Weathering cracks
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.42)';
  ctxB.strokeStyle = 'rgb(30, 30, 30)';
  ctx.lineWidth = 1.6;
  ctxB.lineWidth = 2.2;
  for (let c = 0; c < 18; c++) {
    let cx = 40 + Math.random() * (w - 80);
    let cy = 40 + Math.random() * (h - 80);
    ctx.beginPath();
    ctxB.beginPath();
    ctx.moveTo(cx, cy);
    ctxB.moveTo(cx, cy);
    const segs = 5 + Math.floor(Math.random() * 6);
    for (let s = 0; s < segs; s++) {
      cx += (Math.random() - 0.5) * 32;
      cy += (Math.random() - 0.5) * 36;
      ctx.lineTo(cx, cy);
      ctxB.lineTo(cx, cy);
    }
    ctx.stroke();
    ctxB.stroke();
  }

  // Crisp edge lines, piano keys, centerline & approach chevrons
  ctx.fillStyle = cfg.runwayLine;
  ctx.fillRect(22, 10, 14, h - 20);
  ctx.fillRect(w - 36, 10, 14, h - 20);

  // Painted markings are slightly smoother than raw asphalt
  ctxR.fillStyle = 'rgb(165, 165, 165)';
  ctxR.fillRect(22, 10, 14, h - 20);
  ctxR.fillRect(w - 36, 10, 14, h - 20);

  const barCount = 6;
  const barW = 28;
  const barH = 60;
  const gap = (w - 110 - barCount * barW) / (barCount - 1);
  for (let i = 0; i < barCount; i++) {
    const bx = 55 + i * (barW + gap);
    ctx.fillRect(bx, 24, barW, barH);
    ctx.fillRect(bx, h - 24 - barH, barW, barH);
  }

  for (let y = 120; y < h - 120; y += 46) {
    ctx.fillRect(w / 2 - 7, y, 14, 24);
  }

  ctx.strokeStyle = cfg.runwayLine;
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [h - 165, h - 215, h - 265]) {
    ctx.beginPath();
    ctx.moveTo(w / 2 - 64, cy + 22);
    ctx.lineTo(w / 2, cy - 8);
    ctx.lineTo(w / 2 + 64, cy + 22);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.anisotropy = anisotropy;

  return { map, roughnessMap, bumpMap };
}

/**
 * Painted Bullseye Target Pad PBR (albedo + subtle weathered roughness + bump)
 */
export function createBullseyePBR(cfg, anisotropy = 8) {
  const size = 1024;
  const c = document.createElement('canvas');
  const cR = document.createElement('canvas');
  c.width = cR.width = size;
  c.height = cR.height = size;
  const ctx = c.getContext('2d');
  const ctxR = cR.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(175, 175, 175)';
  ctxR.fillRect(0, 0, size, size);

  const ring = (radiusMeters, color) => {
    const r = (radiusMeters / 46) * maxR;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  ring(46, cfg.padOuterRim);
  const radii = [44, 35, 26, 17, 9.5, 4.8];
  cfg.padColors.forEach((col, i) => ring(radii[i], col));

  // Subtle asphalt grit & scuff marks over paint
  for (let i = 0; i < 4500; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.random() * maxR * 0.98;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
    ctxR.fillStyle = Math.random() > 0.5 ? 'rgba(220,220,220,0.28)' : 'rgba(130,130,130,0.28)';
    ctxR.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, (30 / 46) * maxR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 5;
  const innerGap = (10 / 46) * maxR;
  const outerEnd = (44 / 46) * maxR;
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * innerGap, cy + Math.sin(ang) * innerGap);
    ctx.lineTo(cx + Math.cos(ang) * outerEnd, cy + Math.sin(ang) * outerEnd);
    ctx.stroke();
  }

  // BOLD CENTER CROSS (X)
  const armLen = (8.8 / 46) * maxR;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.lineCap = 'round';
  ctx.strokeStyle = cfg.crossOutline;
  ctx.lineWidth = 54;
  ctx.beginPath();
  ctx.moveTo(-armLen, 0);
  ctx.lineTo(armLen, 0);
  ctx.moveTo(0, -armLen);
  ctx.lineTo(0, armLen);
  ctx.stroke();

  ctx.strokeStyle = cfg.crossColor;
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(-armLen, 0);
  ctx.lineTo(armLen, 0);
  ctx.moveTo(0, -armLen);
  ctx.lineTo(0, armLen);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(cR);
  roughnessMap.anisotropy = anisotropy;

  return { map, roughnessMap };
}

/**
 * Ripstop Nylon Canopy PBR (grid weave, stitched seams, normalMap, roughnessMap)
 */
export function createRipstopNylonPBR(baseHex, anisotropy = 4) {
  const size = 256;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = size;
  cMap.height = cRough.height = size;
  const ctx = cMap.getContext('2d');
  const ctxR = cRough.getContext('2d');
  const height = new Float32Array(size * size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctxR.fillStyle = 'rgb(112, 112, 112)';
  ctxR.fillRect(0, 0, size, size);

  // Ripstop grid threads every 16 px + micro-weave
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isRipX = x % 16 === 0;
      const isRipY = y % 16 === 0;
      const weave = ((x + y) % 2 === 0 ? 0.12 : 0.0);
      const rip = (isRipX || isRipY) ? 0.55 : 0;
      height[y * size + x] = Math.min(1, weave + rip);
    }
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.lineWidth = 1;
  ctxR.strokeStyle = 'rgb(155, 155, 155)';
  ctxR.lineWidth = 1;
  for (let p = 0; p < size; p += 16) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    ctxR.beginPath();
    ctxR.moveTo(p, 0);
    ctxR.lineTo(p, size);
    ctxR.moveTo(0, p);
    ctxR.lineTo(size, p);
    ctxR.stroke();
  }

  // Subtle stitched cell rib seam down center
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();
  ctx.setLineDash([]);

  return {
    map: makeCanvasTex(cMap, { srgb: true, repeat: 3, anisotropy }),
    roughnessMap: makeCanvasTex(cRough, { srgb: false, repeat: 3, anisotropy }),
    normalMap: heightToNormalTexture(height, size, 1.4, 3),
  };
}

/**
 * Flight Suit Fabric Weave, Nylon Harness Straps & Leather PBR
 */
export function createPilotPBR(anisotropy = 4) {
  const size = 128;

  // 1. Suit diagonal twill weave
  const cSuit = document.createElement('canvas');
  const cSuitR = document.createElement('canvas');
  cSuit.width = cSuitR.width = size;
  cSuit.height = cSuitR.height = size;
  const ctxS = cSuit.getContext('2d');
  const ctxSR = cSuitR.getContext('2d');
  const hSuit = new Float32Array(size * size);

  ctxS.fillStyle = '#1e293b';
  ctxS.fillRect(0, 0, size, size);
  ctxSR.fillStyle = 'rgb(185, 185, 185)';
  ctxSR.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const twill = ((x + y * 2) % 8 < 4) ? 0.45 : 0.15;
      hSuit[y * size + x] = twill + tileFbm(x / size, y / size, 16, 2) * 0.2;
      if ((x + y * 2) % 8 === 0) {
        ctxS.fillStyle = 'rgba(255,255,255,0.045)';
        ctxS.fillRect(x, y, 1, 1);
      }
    }
  }

  // 2. Harness nylon webbing strap
  const cStrap = document.createElement('canvas');
  cStrap.width = cStrap.height = size;
  const ctxSt = cStrap.getContext('2d');
  const hStrap = new Float32Array(size * size);
  ctxSt.fillStyle = '#0ea5e9';
  ctxSt.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const rib = (y % 6 < 3) ? 0.65 : 0.2;
    for (let x = 0; x < size; x++) {
      hStrap[y * size + x] = rib;
    }
    if (y % 6 === 0) {
      ctxSt.fillStyle = 'rgba(0,0,0,0.14)';
      ctxSt.fillRect(0, y, size, 1);
    }
  }

  // 3. Pebbled leather for boots & gloves
  const cLeather = document.createElement('canvas');
  cLeather.width = cLeather.height = size;
  const ctxL = cLeather.getContext('2d');
  const hLeather = new Float32Array(size * size);
  ctxL.fillStyle = '#231d19';
  ctxL.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pebble = tileFbm(x / size, y / size, 24, 3);
      hLeather[y * size + x] = pebble;
      if (pebble > 0.62) {
        ctxL.fillStyle = 'rgba(255,245,235,0.06)';
        ctxL.fillRect(x, y, 1, 1);
      }
    }
  }

  return {
    suit: {
      map: makeCanvasTex(cSuit, { srgb: true, repeat: 2, anisotropy }),
      roughnessMap: makeCanvasTex(cSuitR, { srgb: false, repeat: 2, anisotropy }),
      normalMap: heightToNormalTexture(hSuit, size, 1.6, 2),
    },
    strap: {
      map: makeCanvasTex(cStrap, { srgb: true, repeat: 2, anisotropy }),
      normalMap: heightToNormalTexture(hStrap, size, 2.0, 2),
    },
    leather: {
      map: makeCanvasTex(cLeather, { srgb: true, repeat: 2, anisotropy }),
      normalMap: heightToNormalTexture(hLeather, size, 2.2, 2),
    },
  };
}

/**
 * Bark & Rock PBR for trees, palms & desert boulders
 */
export function createPropPBR(anisotropy = 4) {
  const size = 128;

  // Bark
  const cBark = document.createElement('canvas');
  cBark.width = cBark.height = size;
  const ctxB = cBark.getContext('2d');
  const hBark = new Float32Array(size * size);
  ctxB.fillStyle = '#735036';
  ctxB.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ridge = tileFbm((x / size) * 2.5, (y / size) * 0.4, 12, 3);
      hBark[y * size + x] = ridge;
      if (ridge < 0.42) {
        ctxB.fillStyle = 'rgba(20, 12, 6, 0.25)';
        ctxB.fillRect(x, y, 1, 1);
      } else if (ridge > 0.65) {
        ctxB.fillStyle = 'rgba(255, 225, 195, 0.1)';
        ctxB.fillRect(x, y, 1, 1);
      }
    }
  }

  // Rock
  const cRock = document.createElement('canvas');
  cRock.width = cRock.height = size;
  const ctxR = cRock.getContext('2d');
  const hRock = new Float32Array(size * size);
  ctxR.fillStyle = '#d4d4d8';
  ctxR.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const strata = tileFbm(x / size, (y / size) * 1.8, 10, 4);
      hRock[y * size + x] = strata;
      const g = Math.round(185 + (strata - 0.5) * 90);
      ctxR.fillStyle = `rgb(${g},${g},${g})`;
      ctxR.fillRect(x, y, 1, 1);
    }
  }

  return {
    bark: {
      map: makeCanvasTex(cBark, { srgb: true, repeat: 1, anisotropy }),
      normalMap: heightToNormalTexture(hBark, size, 2.8, 1),
    },
    rock: {
      map: makeCanvasTex(cRock, { srgb: true, repeat: 2, anisotropy }),
      normalMap: heightToNormalTexture(hRock, size, 3.0, 2),
    },
  };
}

/**
 * Soft Volumetric Cloud Puff Sprite (directional top-lit density texture)
 */
export function createCloudPuffTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1;
      const dist = Math.hypot(nx, ny);
      if (dist >= 1) continue;

      const fbmVal = tileFbm(x / size, y / size, 5, 4);
      const radial = Math.pow(1 - dist, 1.45);
      const alpha = Math.max(0, Math.min(1, radial * (0.65 + fbmVal * 0.7)));

      // Bright sunlit upper-left/top, subtle cool shaded underside
      const topLight = Math.max(0, Math.min(1, 0.76 - ny * 0.24 + (fbmVal - 0.5) * 0.14));
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(topLight * 255);
      img.data[idx + 1] = Math.round((topLight * 0.99 + 0.01) * 255);
      img.data[idx + 2] = Math.round(Math.min(1, topLight + 0.05) * 255);
      img.data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Cordura / Ballistic Nylon Parachute Rig PBR (weave, stitched seams, AO flap edge darkening)
 */
export function createRigCorduraPBR(anisotropy = 4) {
  const size = 256;
  const makePanel = (baseHex, accentHex) => {
    const cMap = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cMap.width = cRough.width = cBump.width = size;
    cMap.height = cRough.height = cBump.height = size;
    const ctx = cMap.getContext('2d');
    const ctxR = cRough.getContext('2d');
    const ctxB = cBump.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    ctxR.fillStyle = 'rgb(214, 214, 214)'; // ~0.84 roughness
    ctxR.fillRect(0, 0, size, size);
    ctxB.fillStyle = 'rgb(128, 128, 128)';
    ctxB.fillRect(0, 0, size, size);

    // Ballistic cordura micro-weave
    const img = ctx.getImageData(0, 0, size, size);
    const imgB = ctxB.getImageData(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const weave = ((x >> 1) + (y >> 1)) % 2 === 0 ? 5 : -5;
        const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const micro = ((h - Math.floor(h)) - 0.5) * 6;
        img.data[idx] = Math.max(0, Math.min(255, img.data[idx] + weave + micro));
        img.data[idx + 1] = Math.max(0, Math.min(255, img.data[idx + 1] + weave + micro));
        img.data[idx + 2] = Math.max(0, Math.min(255, img.data[idx + 2] + weave + micro));
        const bVal = Math.max(0, Math.min(255, 128 + weave * 3));
        imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bVal;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctxB.putImageData(imgB, 0, 0);

    // Subtle AO darkening around panel edges
    const edgeGrad = ctx.createLinearGradient(0, 0, 0, size);
    edgeGrad.addColorStop(0, 'rgba(0,0,0,0.34)');
    edgeGrad.addColorStop(0.12, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(0.88, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, size, size);

    // Double-stitched seam lines & reinforced binding trim
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, size - 16, size - 16);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(16, 16, size - 32, size - 32);
    ctx.setLineDash([]);

    ctxB.strokeStyle = 'rgb(220, 220, 220)';
    ctxB.lineWidth = 2;
    ctxB.setLineDash([7, 5]);
    ctxB.strokeRect(16, 16, size - 32, size - 32);
    ctxB.setLineDash([]);

    return {
      map: makeCanvasTex(cMap, { srgb: true, repeat: 1, anisotropy }),
      roughnessMap: makeCanvasTex(cRough, { srgb: false, repeat: 1, anisotropy }),
      bumpMap: makeCanvasTex(cBump, { srgb: false, repeat: 1, anisotropy }),
    };
  };

  return {
    main: makePanel('#28313e', 'rgba(203, 213, 225, 0.35)'),
    flap: makePanel('#1e3a5f', 'rgba(147, 197, 253, 0.38)'),
  };
}
