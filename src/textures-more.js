import {
  clamp, lerp, smoothstep, mkCanvas, fbm, tex,
} from './textures-util.js';

// ---------------------------------------------------------------------------
// Earth: blue marble with oceans, continents, clouds and polar caps (1024x512)
// ---------------------------------------------------------------------------
export function makeEarth() {
  const W = 1024, H = 512;
  const c = mkCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  let i = 0;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const lat = Math.abs(v - 0.5) * 2;
    for (let x = 0; x < W; x++, i += 4) {
      const u = x / W;
      const warp = fbm(u * 3 + 0.5, v * 3, 3, 4, 901) - 0.5;
      const cont = fbm(u * 4 + warp * 0.9, v * 4 + warp * 0.5, 4, 5, 911);
      const land = smoothstep(0.505, 0.56, cont);
      const moist = fbm(u * 9 + warp, v * 9, 9, 3, 925);
      // ocean
      const deep = fbm(u * 6, v * 6, 6, 3, 931);
      let r = lerp(10, 34, deep), g = lerp(38, 96, deep), b = lerp(92, 178, deep);
      const shelf = smoothstep(0.47, 0.505, cont);
      r = lerp(r, 40, shelf * 0.7); g = lerp(g, 128, shelf * 0.7); b = lerp(b, 190, shelf * 0.7);
      // land: green / tan / rock, with latitude tint
      const dry = smoothstep(0.35, 0.65, lat + (fbm(u * 5, v * 5, 5, 3, 941) - 0.5) * 0.7);
      let lr = lerp(54, 168, dry), lg = lerp(118, 136, dry), lb = lerp(58, 92, dry);
      const rock = smoothstep(0.55, 0.8, fbm(u * 12, v * 12, 12, 3, 953));
      lr = lerp(lr, 120, rock * 0.6); lg = lerp(lg, 108, rock * 0.6); lb = lerp(lb, 92, rock * 0.6);
      const desert = Math.exp(-Math.pow((lat - 0.28) / 0.16, 2)) * smoothstep(0.42, 0.6, moist);
      lr = lerp(lr, 198, desert * 0.7); lg = lerp(lg, 152, desert * 0.7); lb = lerp(lb, 96, desert * 0.7);
      r = lerp(r, lr, land); g = lerp(g, lg, land); b = lerp(b, lb, land);
      // polar ice
      const ice = smoothstep(0.78, 0.9, lat + (fbm(u * 8, v * 8, 8, 3, 967) - 0.5) * 0.14);
      r = lerp(r, 236, ice); g = lerp(g, 242, ice); b = lerp(b, 248, ice);
      // clouds
      const cw = fbm(u * 5 + 1.7, v * 5 + 0.3, 5, 5, 977);
      const cl = smoothstep(0.54, 0.72, cw + Math.exp(-Math.pow((lat - 0.22) / 0.2, 2)) * 0.05);
      r = lerp(r, 244, cl * 0.86); g = lerp(g, 247, cl * 0.86); b = lerp(b, 252, cl * 0.86);
      const sh = 0.86 + 0.14 * fbm(u * 2, v * 2, 2, 2, 983);
      d[i] = clamp(r * sh, 0, 255); d[i + 1] = clamp(g * sh, 0, 255); d[i + 2] = clamp(b * sh, 0, 255); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, { repeat: false }) };
}

// ---------------------------------------------------------------------------
// Deep space nebula band for the sky dome (1024x512)
// ---------------------------------------------------------------------------
export function makeNebula() {
  const W = 1024, H = 512;
  const c = mkCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  let i = 0;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const band = Math.exp(-Math.pow((v - 0.5) / 0.2, 2));
    for (let x = 0; x < W; x++, i += 4) {
      const u = x / W;
      const n = fbm(u * 3, v * 3, 3, 5, 1301);
      const n2 = fbm(u * 6 + 0.4, v * 6, 6, 4, 1311);
      const wisp = smoothstep(0.46, 0.78, n) * (0.35 + 0.65 * band);
      const vein = Math.pow(smoothstep(0.55, 0.85, n2), 2) * band;
      let r = 4, g = 5, b = 12;
      r += wisp * 58 + vein * 44; g += wisp * 32 + vein * 18; b += wisp * 74 + vein * 28;
      const teal = smoothstep(0.5, 0.8, fbm(u * 4 + 2.0, v * 4, 4, 4, 1321)) * band;
      g += teal * 24; b += teal * 40;
      const lane = smoothstep(0.52, 0.72, fbm(u * 8 + 1.1, v * 5, 8, 4, 1331));
      r *= 1 - lane * 0.55; g *= 1 - lane * 0.55; b *= 1 - lane * 0.55;
      d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, { repeat: false }) };
}

// ---------------------------------------------------------------------------
// Small sprite textures
// ---------------------------------------------------------------------------
export function makeGlow() {
  const S = 128;
  const c = mkCanvas(S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return tex(c, { repeat: false });
}

export function makeSun() {
  const S = 256;
  const c = mkCanvas(S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,252,235,1)');
  g.addColorStop(0.12, 'rgba(255,238,190,0.95)');
  g.addColorStop(0.3, 'rgba(255,190,110,0.4)');
  g.addColorStop(0.6, 'rgba(255,150,80,0.12)');
  g.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return tex(c, { repeat: false });
}
