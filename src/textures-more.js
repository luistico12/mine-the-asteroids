import {
  clamp, lerp, smoothstep, mkCanvas, fbm, tex,
} from './textures-util.js';

// ---------------------------------------------------------------------------
// Earth: blue marble with oceans, continents, deserts, mountain ranges,
// polar caps and swirling cloud bands (1280x640).
// ---------------------------------------------------------------------------
export function makeEarth() {
  const W = 1280, H = 640;
  const c = mkCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  let i = 0;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const lat = (v - 0.5) * 2;
    const alat = Math.abs(lat);
    for (let x = 0; x < W; x++, i += 4) {
      const u = x / W;
      // continental plates: warped fbm fields with ragged coast lines
      const w1 = fbm(u * 3 + 0.5, v * 3, 3, 4, 901) - 0.5;
      const w2 = fbm(u * 5 + 1.3, v * 5 + 0.2, 5, 3, 907) - 0.5;
      const cont = fbm(u * 4 + w1 * 1.15 + 0.35, v * 4 + w2 * 0.65, 4, 5, 911);
      const detail = fbm(u * 11 + w1, v * 11 + w2, 11, 4, 917);
      const elev = cont + (detail - 0.5) * 0.06;
      const land = smoothstep(0.505, 0.538, elev);
      const shore = smoothstep(0.462, 0.512, elev);
      // ocean: deep abyss blue -> open water -> turquoise shelf
      const deep = fbm(u * 5 + 0.7, v * 5, 5, 4, 931);
      const latCool = smoothstep(0.1, 0.85, alat);
      let r = lerp(5, 15, deep), g = lerp(25, 64, deep), b = lerp(72, 136, deep);
      r = lerp(r, 15, latCool * 0.35); g = lerp(g, 74, latCool * 0.3); b = lerp(b, 148, latCool * 0.25);
      r = lerp(r, 28, shore * 0.72); g = lerp(g, 136, shore * 0.72); b = lerp(b, 170, shore * 0.68);
      // land biomes
      const moist = fbm(u * 8 + w1 * 1.4 + 2.2, v * 8 + w2, 8, 4, 925);
      const mount = smoothstep(0.58, 0.78, elev) * smoothstep(0.45, 0.7, detail);
      const tropic = 1 - smoothstep(0.08, 0.34, alat);
      let lr = lerp(64, 126, smoothstep(0.35, 0.7, moist));
      let lg = lerp(102, 138, smoothstep(0.35, 0.7, moist));
      let lb = lerp(52, 80, smoothstep(0.35, 0.7, moist));
      // tropical rainforest
      lr = lerp(lr, 26, tropic * moist * 0.85); lg = lerp(lg, 94, tropic * moist * 0.85); lb = lerp(lb, 38, tropic * moist * 0.85);
      // deserts in the dry subtropics and continental interiors
      const dry = smoothstep(0.62, 0.86, (1 - moist) * 0.75 + smoothstep(0.16, 0.32, alat) * (1 - smoothstep(0.34, 0.46, alat)) * 0.75);
      lr = lerp(lr, 206, dry * 0.85); lg = lerp(lg, 172, dry * 0.85); lb = lerp(lb, 112, dry * 0.85);
      // tundra in the cold north and south
      const cold = smoothstep(0.56, 0.78, alat + (moist - 0.5) * 0.16);
      lr = lerp(lr, 138, cold * 0.7); lg = lerp(lg, 132, cold * 0.7); lb = lerp(lb, 118, cold * 0.7);
      // mountains: grey rock with snow caps
      lr = lerp(lr, 128, mount * 0.75); lg = lerp(lg, 116, mount * 0.75); lb = lerp(lb, 102, mount * 0.75);
      const snow = smoothstep(0.32, 0.6, mount + smoothstep(0.72, 0.88, alat) * 0.6);
      lr = lerp(lr, 240, snow * 0.85); lg = lerp(lg, 244, snow * 0.85); lb = lerp(lb, 250, snow * 0.85);
      r = lerp(r, lr, land); g = lerp(g, lg, land); b = lerp(b, lb, land);
      // polar caps
      const cap = smoothstep(0.8, 0.93, alat + (fbm(u * 9, v * 9, 9, 3, 967) - 0.5) * 0.22);
      r = lerp(r, 236, cap); g = lerp(g, 242, cap); b = lerp(b, 249, cap);
      // cloud layer: banded swirls + soft scattered cloud fields
      const swirl = Math.sin(v * Math.PI * 5.0 + fbm(u * 4, v * 4, 4, 3, 971) * 4.2) * 0.5 + 0.5;
      const cw = fbm(u * 7 + w1 * 1.1 + 3.1, v * 4.2 + w2 * 0.8, 7, 5, 977);
      let cl = smoothstep(0.52, 0.69, cw + (swirl - 0.5) * 0.1) * 0.9;
      cl *= 0.55 + 0.45 * smoothstep(0.15, 0.55, alat);
      cl += smoothstep(0.42, 0.68, fbm(u * 14 + 1.7, v * 9 + 0.6, 14, 3, 979)) * 0.25;
      cl = clamp(cl, 0, 0.92);
      r = lerp(r, 246, cl); g = lerp(g, 249, cl); b = lerp(b, 253, cl);
      // gentle baked shading for depth
      const sh = 0.9 + 0.1 * fbm(u * 2, v * 2, 2, 2, 983) - 0.06 * Math.pow(alat, 3);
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
