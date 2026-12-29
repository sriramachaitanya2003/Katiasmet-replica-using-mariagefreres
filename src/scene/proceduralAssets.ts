import * as THREE from 'three';

export function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface MarblePBRSet {
  map: THREE.CanvasTexture;
  displacementMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  dispose: () => void;
}

/** Procedural Nero Marquina black marble PBR set (albedo + displacement + roughness + AO) */
export function createMarblePBR(): MarblePBRSet {
  const w = 1024;
  const h = 512;
  const rand = seededRandom(1854);

  const albedoC = document.createElement('canvas');
  const dispC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  const aoC = document.createElement('canvas');
  [albedoC, dispC, roughC, aoC].forEach((c) => {
    c.width = w;
    c.height = h;
  });

  const aCtx = albedoC.getContext('2d')!;
  const dCtx = dispC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const oCtx = aoC.getContext('2d')!;

  const baseGrad = aCtx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, '#14100d');
  baseGrad.addColorStop(0.5, '#221c17');
  baseGrad.addColorStop(1, '#120e0b');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, w, h);

  dCtx.fillStyle = '#808080';
  dCtx.fillRect(0, 0, w, h);

  // Polished stone = low roughness (~0.16), veins slightly rougher (~0.42)
  rCtx.fillStyle = '#2a2a2a';
  rCtx.fillRect(0, 0, w, h);

  // AO darkening near top/bottom seams of pedestal cylinder
  const aoGrad = oCtx.createLinearGradient(0, 0, 0, h);
  aoGrad.addColorStop(0, '#999999');
  aoGrad.addColorStop(0.18, '#ffffff');
  aoGrad.addColorStop(0.82, '#ffffff');
  aoGrad.addColorStop(1, '#707070');
  oCtx.fillStyle = aoGrad;
  oCtx.fillRect(0, 0, w, h);

  // Cloudy mineral patches
  for (let i = 0; i < 65; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 40 + rand() * 140;
    const g = aCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(74, 58, 42, ${0.07 + rand() * 0.09})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(x - r, y - r, r * 2, r * 2);

    const dg = dCtx.createRadialGradient(x, y, 0, x, y, r);
    dg.addColorStop(0, 'rgba(155,155,155,0.16)');
    dg.addColorStop(1, 'rgba(128,128,128,0)');
    dCtx.fillStyle = dg;
    dCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Carved organic ivory & gold veins across all 4 maps in sync!
  for (let i = 0; i < 30; i++) {
    const isGold = rand() > 0.38;
    let x = rand() * w;
    let y = rand() * h;
    const pts: [number, number][] = [[x, y]];
    const segs = 12 + Math.floor(rand() * 10);
    for (let s = 0; s < segs; s++) {
      x += (rand() - 0.15) * 68;
      y += (rand() - 0.5) * 44;
      pts.push([x, y]);
    }
    const lw = 0.7 + rand() * 2.0;

    [aCtx, dCtx, rCtx].forEach((ctx, ci) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.lineWidth = lw;
      if (ci === 0) {
        ctx.strokeStyle = isGold
          ? `rgba(228, 192, 118, ${0.2 + rand() * 0.25})`
          : `rgba(246, 238, 224, ${0.14 + rand() * 0.18})`;
      } else if (ci === 1) {
        ctx.strokeStyle = 'rgba(220,220,220,0.45)';
      } else {
        ctx.strokeStyle = isGold ? 'rgba(90,90,90,0.55)' : 'rgba(130,130,130,0.45)';
      }
      ctx.stroke();
    });
  }

  const map = new THREE.CanvasTexture(albedoC);
  const displacementMap = new THREE.CanvasTexture(dispC);
  const roughnessMap = new THREE.CanvasTexture(roughC);
  const aoMap = new THREE.CanvasTexture(aoC);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, displacementMap, roughnessMap, aoMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
  });

  return {
    map,
    displacementMap,
    roughnessMap,
    aoMap,
    dispose: () => [map, displacementMap, roughnessMap, aoMap].forEach((t) => t.dispose()),
  };
}

export interface TablePBRSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/** Aged Parisian walnut & inlaid stone table with TILE COLOR VARIATION, TEXTURE SPLATTING & PEELING GOLD PATINA */
export function createAgedTablePBR(): TablePBRSet {
  const w = 1024;
  const h = 512;
  const rand = seededRandom(4211);

  const aC = document.createElement('canvas');
  const bC = document.createElement('canvas');
  const rC = document.createElement('canvas');
  [aC, bC, rC].forEach((c) => {
    c.width = w;
    c.height = h;
  });

  const aCtx = aC.getContext('2d')!;
  const bCtx = bC.getContext('2d')!;
  const rCtx = rC.getContext('2d')!;

  // Base wood tile planks with tile color variation
  const tilesX = 8;
  const tw = w / tilesX;
  for (let i = 0; i < tilesX; i++) {
    const shade = (rand() - 0.5) * 18;
    const r = Math.round(52 + shade);
    const g = Math.round(34 + shade * 0.7);
    const b = Math.round(23 + shade * 0.5);
    aCtx.fillStyle = `rgb(${r},${g},${b})`;
    aCtx.fillRect(i * tw, 0, tw, h);

    // Subtle wood grain lines per plank
    for (let gLine = 0; gLine < 26; gLine++) {
      const lx = i * tw + rand() * tw;
      aCtx.strokeStyle = `rgba(22,12,6,${0.12 + rand() * 0.22})`;
      aCtx.lineWidth = 0.8 + rand() * 1.4;
      aCtx.beginPath();
      aCtx.moveTo(lx, 0);
      aCtx.bezierCurveTo(lx + (rand() - 0.5) * 18, h * 0.33, lx + (rand() - 0.5) * 18, h * 0.66, lx, h);
      aCtx.stroke();
    }

    // Tile seam groove in bump & roughness
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(i * tw, 0, 2, h);
    bCtx.fillStyle = '#8e8e8e';
    bCtx.fillRect(i * tw + 2, 0, tw - 2, h);

    const rv = 70 + Math.floor(rand() * 44);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(i * tw, 0, tw, h);
  }

  // Texture splatting: subtle dusty gold-leaf & worn peeling lacquer patina patches near corners
  for (let i = 0; i < 42; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const pr = 18 + rand() * 58;
    const isGoldLeaf = rand() > 0.62;
    const g = aCtx.createRadialGradient(px, py, 2, px, py, pr);
    if (isGoldLeaf) {
      g.addColorStop(0, 'rgba(186, 148, 82, 0.14)');
      g.addColorStop(1, 'rgba(186, 148, 82, 0)');
    } else {
      g.addColorStop(0, 'rgba(18, 12, 8, 0.26)');
      g.addColorStop(1, 'rgba(18, 12, 8, 0)');
    }
    aCtx.fillStyle = g;
    aCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

    // Flaking/peeling roughness variation
    const rg = rCtx.createRadialGradient(px, py, 1, px, py, pr);
    rg.addColorStop(0, isGoldLeaf ? 'rgba(42,42,42,0.5)' : 'rgba(185,185,185,0.45)');
    rg.addColorStop(1, 'rgba(128,128,128,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  const map = new THREE.CanvasTexture(aC);
  const bumpMap = new THREE.CanvasTexture(bC);
  const roughnessMap = new THREE.CanvasTexture(rC);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.needsUpdate = true;
  });

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => [map, bumpMap, roughnessMap].forEach((t) => t.dispose()),
  };
}

/** Alpha-masked botanical Camellia sinensis tea leaf card texture */
export function createAlphaMaskedLeafTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Glossy botanical leaf silhouette (alpha masked)
  const g = ctx.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0, '#1f361a');
  g.addColorStop(0.55, '#3b5d2b');
  g.addColorStop(1, '#688a45');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(w / 2, h - 8);
  ctx.bezierCurveTo(10, h * 0.72, 12, h * 0.28, w / 2, 10);
  ctx.bezierCurveTo(w - 12, h * 0.28, w - 10, h * 0.72, w / 2, h - 8);
  ctx.closePath();
  ctx.fill();

  // Central vein & lateral veins
  ctx.strokeStyle = 'rgba(182, 208, 122, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(w / 2, h - 10);
  ctx.lineTo(w / 2, 18);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  for (let i = 1; i <= 5; i++) {
    const y = h - i * 38;
    ctx.beginPath();
    ctx.moveTo(w / 2, y);
    ctx.quadraticCurveTo(w * 0.3, y - 14, w * 0.16, y - 26);
    ctx.moveTo(w / 2, y);
    ctx.quadraticCurveTo(w * 0.7, y - 14, w * 0.84, y - 26);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Alpha-masked delicate Camellia blossom texture */
export function createAlphaMaskedBlossomTexture(): THREE.CanvasTexture {
  const s = 192;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);
  const cx = s / 2;
  const cy = s / 2;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i / 6) * Math.PI * 2);
    const pg = ctx.createRadialGradient(0, -34, 4, 0, -40, 42);
    pg.addColorStop(0, '#fffdf7');
    pg.addColorStop(0.7, '#f7ece0');
    pg.addColorStop(1, 'rgba(242,222,210,0.92)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(0, -40, 28, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Golden stamen crown
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 10 + (i % 3) * 6;
    ctx.fillStyle = '#f2c85b';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft projected contact AO + faint filigree decal texture under the floating canister */
export function createContactDecalTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 12, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(4,2,1,0.82)');
  g.addColorStop(0.45, 'rgba(6,4,2,0.52)');
  g.addColorStop(0.78, 'rgba(10,6,3,0.14)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** RG Curl Flow Map driving smooth animated tea steam & liquid surface ripples */
export function createFlowMapTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = (x / s) * Math.PI * 2;
      const v = (y / s) * Math.PI * 2;
      const fx = Math.sin(v * 2.0 + Math.cos(u * 2.0) * 0.8) * 0.5 + 0.5;
      const fy = Math.cos(u * 2.0 + Math.sin(v * 2.0) * 0.8) * 0.5 + 0.5;
      const idx = (y * s + x) * 4;
      img.data[idx] = Math.floor(fx * 255);
      img.data[idx + 1] = Math.floor(fy * 255);
      img.data[idx + 2] = 128;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Warm brushed-metal concentric roughness texture */
export function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3d3d3d';
  ctx.fillRect(0, 0, size, size);
  const rand = seededRandom(321);
  for (let y = 0; y < size; y++) {
    const v = 46 + Math.floor(rand() * 36);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,252,240,1)');
  g.addColorStop(0.28, 'rgba(255,236,195,0.45)');
  g.addColorStop(1, 'rgba(255,236,195,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}
