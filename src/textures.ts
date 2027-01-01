import * as THREE from "three";

// Procedural canvas textures — the repo's no-assets idiom (NOTES: every mesh
// procedural). All maps are LIGHT on purpose: they multiply against
// material.color, so the material keeps driving hue and the map adds grain.
// Seeded PRNG = the look is stable across reloads (feedback must match what
// Frank saw). rockMaps() hands out map+bump from ONE canvas — the bump twin
// is a second CanvasTexture off the same pixels with no colorspace tag.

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

function canvas2d(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d") as CanvasRenderingContext2D];
}

function tex(c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---- ROCK: granite mottle — mineral blotches, speckle, faint cracks ----
let rockPair: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;

export function rockMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (rockPair) return rockPair;
  const [c, ctx] = canvas2d(256, 256);
  const rnd = mulberry32(20261230);
  ctx.fillStyle = "#f0ece4";
  ctx.fillRect(0, 0, 256, 256);
  // mineral blotches: half dark, half light
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 8 + rnd() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() > 0.5;
    g.addColorStop(0, dark ? "rgba(112,102,88,0.32)" : "rgba(255,255,255,0.30)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // mineral cracks
  for (let i = 0; i < 7; i++) {
    ctx.strokeStyle = "rgba(96,88,76,0.16)";
    ctx.lineWidth = 1 + rnd() * 1.5;
    ctx.beginPath();
    let x = rnd() * 256, y = rnd() * 256;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rnd() - 0.5) * 70;
      y += (rnd() - 0.5) * 70;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // fine speckle
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.18)" : "rgba(90,82,72,0.16)";
    ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  rockPair = { map: tex(c, true), bump: tex(c, false) };
  return rockPair;
}

// ---- LEAF: mottle + faint veins, one tone family (material.color tints) ----
let leafTex: THREE.CanvasTexture | null = null;

export function leafTexture(): THREE.CanvasTexture {
  if (leafTex) return leafTex;
  const [c, ctx] = canvas2d(256, 256);
  const rnd = mulberry32(20261231);
  ctx.fillStyle = "#f2f4ec";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 30;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() > 0.45;
    g.addColorStop(0, dark ? "rgba(120,138,92,0.30)" : "rgba(255,255,255,0.32)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // faint veins — short light strokes, low alpha
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1 + rnd();
    ctx.beginPath();
    const x = rnd() * 256, y = rnd() * 256;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 60);
    ctx.stroke();
  }
  // speckle
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.14)" : "rgba(70,86,54,0.14)";
    ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  leafTex = tex(c, true);
  return leafTex;
}

// ---- WATERFALL: layered streaks (broad bands / mid / bright threads) ----
let fallTex: THREE.CanvasTexture | null = null;

export function cliffFaceTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas2d(256, 256);
  const rnd = mulberry32(1712);
  // light base — the material color carries the tan, the map adds the geology
  ctx.fillStyle = "#d9d2c8";
  ctx.fillRect(0, 0, 256, 256);
  // horizontal strata bands — wavy sediment layers
  for (let y = 0; y < 256;) {
    const h = 11 + rnd() * 25;
    const v = Math.round(217 * (0.68 + rnd() * 0.5));
    ctx.fillStyle = "rgb(" + v + "," + Math.round(v * 0.96) + "," + Math.round(v * 0.9) + ")";
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + rnd() * 6) * 4);
    ctx.lineTo(256, y + h);
    for (let x = 256; x >= 0; x -= 16) ctx.lineTo(x, y + h + Math.sin(x * 0.04 + rnd() * 6) * 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(60,48,38,0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke(); // layer boundary — sediment seam, not smooth mud
    y += h;
  }
  // vertical erosion streaks (kept faint — strata leads, not wood grain)
  for (let i = 0; i < 12; i++) {
    const x = rnd() * 256;
    const y0 = rnd() * 180;
    ctx.strokeStyle = rnd() > 0.5 ? "rgba(70,58,46,0.05)" : "rgba(255,246,230,0.035)";
    ctx.lineWidth = 1 + rnd() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.bezierCurveTo(x + (rnd() - 0.5) * 10, y0 + 30, x + (rnd() - 0.5) * 10, y0 + 60, x + (rnd() - 0.5) * 14, Math.min(256, y0 + 60 + rnd() * 60));
    ctx.stroke();
  }
  // speckle
  for (let i = 0; i < 900; i++) {
    const v2 = rnd() > 0.5 ? 255 : 60;
    ctx.fillStyle = "rgba(" + v2 + "," + v2 + "," + v2 + "," + (0.02 + rnd() * 0.05).toFixed(3) + ")";
    ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // mirrored repeat: adjacent tiles meet continuously — plain repeat showed
  // hairline tile seams across the big cliff faces (Frank 2026-12-31)
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  return tex;
}

export function fallTexture(): THREE.CanvasTexture {
  if (fallTex) return fallTex;
  const [c, ctx] = canvas2d(128, 512);
  const rnd = mulberry32(4320701);
  ctx.clearRect(0, 0, 128, 512);
  const layers: Array<{ n: number; alpha: number; w: number[] }> = [
    { n: 26, alpha: 0.14, w: [10, 26] }, // broad soft bands
    { n: 44, alpha: 0.30, w: [4, 12] }, // mid streaks
    { n: 60, alpha: 0.55, w: [1, 4] }, // bright threads
  ];
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const x = rnd() * 128;
      const y0 = rnd() * 512;
      const h = 60 + rnd() * 220;
      const w = L.w[0] + rnd() * (L.w[1] - L.w[0]);
      const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, `rgba(255,255,255,${L.alpha})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x, y0, w, h);
    }
  }
  // horizontal shimmer bands crossing the fall
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = `rgba(255,255,255,${(0.04 + rnd() * 0.05).toFixed(3)})`;
    ctx.fillRect(0, rnd() * 512, 128, 2 + rnd() * 5);
  }
  fallTex = tex(c, true);
  return fallTex;
}