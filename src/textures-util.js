import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Shared helpers for the procedural texture generators.
// ---------------------------------------------------------------------------

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function mkCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function hash2(x, y, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function vnoise(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period, x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period, y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed), c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, period, octaves, seed, gain = 0.5) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(x * freq, y * freq, period * freq, seed + o * 17);
    norm += amp; amp *= gain; freq *= 2;
  }
  return sum / norm;
}

export function fillNoise(colorCanvas, heightCanvas, size, fn) {
  const cctx = colorCanvas.getContext('2d');
  const hctx = heightCanvas.getContext('2d');
  const cimg = cctx.createImageData(size, size);
  const himg = hctx.createImageData(size, size);
  const cd = cimg.data, hd = himg.data;
  const out = [0, 0, 0, 0.5];
  let i = 0;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++, i += 4) {
      fn(x / size, v, out);
      cd[i] = out[0]; cd[i + 1] = out[1]; cd[i + 2] = out[2]; cd[i + 3] = 255;
      const h = (clamp(out[3]) * 255) | 0;
      hd[i] = h; hd[i + 1] = h; hd[i + 2] = h; hd[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  hctx.putImageData(himg, 0, 0);
}

export function normalFromHeight(hCanvas, strength) {
  const size = hCanvas.width;
  const src = hCanvas.getContext('2d').getImageData(0, 0, size, size).data;
  const out = mkCanvas(size, size);
  const octx = out.getContext('2d');
  const img = octx.createImageData(size, size);
  const d = img.data;
  const row = size * 4;
  let i = 0;
  for (let y = 0; y < size; y++) {
    const yUp = ((y - 1 + size) % size) * row;
    const yDn = ((y + 1) % size) * row;
    const yc = y * row;
    for (let x = 0; x < size; x++, i += 4) {
      const xl = ((x - 1 + size) % size) * 4;
      const xr = ((x + 1) % size) * 4;
      const dx = (src[yc + xr] - src[yc + xl]) / 255 * strength;
      const dy = (src[yDn + x * 4] - src[yUp + x * 4]) / 255 * strength;
      const nx = -dx, ny = dy;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      d[i] = (nx * inv * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
      d[i + 2] = (inv * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

export function wrapDraw(ctx, size, fn) {
  for (const ox of [-size, 0, size]) {
    for (const oy of [-size, 0, size]) {
      ctx.save();
      ctx.translate(ox, oy);
      fn(ctx);
      ctx.restore();
    }
  }
}

export function tex(canvas, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const FONT_D = '"Baloo 2", "Arial Black", Impact, sans-serif';
export const FONT_B = '"Nunito", "Arial", sans-serif';
