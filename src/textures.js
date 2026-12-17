import {
  clamp, lerp, smoothstep, mkCanvas, fbm, fillNoise, normalFromHeight, wrapDraw, tex, rng,
} from './textures-util.js';
import { makeEarth, makeNebula, makeGlow, makeSun } from './textures-more.js';

// ---------------------------------------------------------------------------
// Procedural high-resolution textures, generated once at boot.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Asteroid ground: grey regolith with craters, dark maria, pebbles and cracks
// ---------------------------------------------------------------------------
function makeAsteroidGround() {
  const B = 1024, S = 2048;
  const baseC = mkCanvas(B), baseH = mkCanvas(B);
  fillNoise(baseC, baseH, B, (u, v, o) => {
    const n1 = fbm(u * 3, v * 3, 3, 5, 11);
    const n2 = fbm(u * 11, v * 11, 11, 4, 23);
    const n3 = fbm(u * 44, v * 44, 44, 2, 37);
    const ridge = 1 - Math.abs(fbm(u * 5, v * 5, 5, 3, 51) * 2 - 1);
    const crack = smoothstep(0.9, 0.99, ridge);
    const t = clamp((n1 - 0.3) * 1.8);
    let r = lerp(74, 150, t), g = lerp(72, 144, t), b = lerp(70, 138, t);
    const l2 = clamp((n2 - 0.38) * 1.5);
    r = lerp(r, 176, l2 * 0.42); g = lerp(g, 170, l2 * 0.42); b = lerp(b, 160, l2 * 0.42);
    const maria = smoothstep(0.6, 0.82, fbm(u * 2 + 3, v * 2, 2, 3, 67));
    r *= 1 - maria * 0.3; g *= 1 - maria * 0.31; b *= 1 - maria * 0.3;
    const grain = (n3 - 0.5) * 32;
    r += grain; g += grain; b += grain;
    r *= 1 - crack * 0.42; g *= 1 - crack * 0.42; b *= 1 - crack * 0.42;
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.5 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.35 + (n3 - 0.5) * 0.2 - crack * 0.3);
  });

  const color = mkCanvas(S), height = mkCanvas(S);
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  cctx.imageSmoothingEnabled = true; cctx.imageSmoothingQuality = 'high';
  hctx.imageSmoothingEnabled = true; hctx.imageSmoothingQuality = 'high';
  cctx.drawImage(baseC, 0, 0, S, S);
  hctx.drawImage(baseH, 0, 0, S, S);

  const rnd = rng(7331);

  // soft dust patches
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S, y = rnd() * S, r = 90 + rnd() * 260;
    const light = rnd() > 0.45;
    wrapDraw(cctx, S, (ctx) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, light ? 'rgba(214,210,202,0.14)' : 'rgba(28,28,32,0.2)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }

  // craters
  for (let i = 0; i < 34; i++) {
    const x = rnd() * S, y = rnd() * S, r = 22 + Math.pow(rnd(), 2.2) * 190;
    wrapDraw(cctx, S, (ctx) => {
      const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
      g.addColorStop(0, 'rgba(22,22,26,0.5)');
      g.addColorStop(0.55, 'rgba(38,38,42,0.3)');
      g.addColorStop(0.78, 'rgba(236,232,224,0.3)');
      g.addColorStop(0.9, 'rgba(236,232,224,0.12)');
      g.addColorStop(1, 'rgba(236,232,224,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
    wrapDraw(hctx, S, (ctx) => {
      const g = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,0.5)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.28)');
      g.addColorStop(0.8, 'rgba(255,255,255,0.34)');
      g.addColorStop(0.92, 'rgba(255,255,255,0.1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  }

  // pebbles
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * S, y = rnd() * S, r = 1.5 + Math.pow(rnd(), 2) * 9;
    const light = rnd() > 0.5;
    const rot = rnd() * Math.PI;
    const ry = r * (0.55 + rnd() * 0.3);
    wrapDraw(cctx, S, (ctx) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = light ? 'rgba(222,218,210,0.5)' : 'rgba(30,30,34,0.5)';
      ctx.beginPath(); ctx.ellipse(0, 0, r, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    wrapDraw(hctx, S, (ctx) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = light ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(0, 0, r, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  // cracks
  for (let i = 0; i < 18; i++) {
    let x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI * 2;
    const pts = [[x, y]];
    const n = 14 + Math.floor(rnd() * 26);
    for (let k = 0; k < n; k++) {
      a += (rnd() - 0.5) * 0.9;
      x += Math.cos(a) * (14 + rnd() * 22);
      y += Math.sin(a) * (14 + rnd() * 22);
      pts.push([x, y]);
    }
    const stroke = (ctx, style, w) => {
      ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.stroke();
    };
    wrapDraw(cctx, S, (ctx) => stroke(ctx, 'rgba(24,24,28,0.36)', 2.5));
    wrapDraw(hctx, S, (ctx) => stroke(ctx, 'rgba(0,0,0,0.4)', 3));
  }

  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 5.5), { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Rock: grey asteroid stone with pits and mineral flecks (1024px)
// ---------------------------------------------------------------------------
function makeRock() {
  const S = 1024;
  const color = mkCanvas(S), height = mkCanvas(S);
  fillNoise(color, height, S, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 4, 61);
    const n2 = fbm(u * 14, v * 14, 14, 3, 83);
    const n3 = fbm(u * 56, v * 56, 56, 2, 97);
    const ridge = 1 - Math.abs(fbm(u * 5, v * 5, 5, 3, 113) * 2 - 1);
    const crack = smoothstep(0.86, 0.99, ridge);
    const t = clamp((n1 - 0.28) * 1.6);
    let r = lerp(88, 168, t), g = lerp(85, 161, t), b = lerp(80, 150, t);
    const l2 = clamp((n2 - 0.38) * 1.5);
    r = lerp(r, 206, l2 * 0.5); g = lerp(g, 200, l2 * 0.5); b = lerp(b, 190, l2 * 0.5);
    const grain = (n3 - 0.5) * 40;
    r += grain; g += grain; b += grain;
    r *= 1 - crack * 0.55; g *= 1 - crack * 0.55; b *= 1 - crack * 0.55;
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.5 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.4 + (n3 - 0.5) * 0.25 - crack * 0.45);
  });
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  const rnd = rng(553);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 16;
    wrapDraw(cctx, S, (ctx) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(16,16,18,0.5)'); g.addColorStop(0.75, 'rgba(16,16,18,0.2)'); g.addColorStop(1, 'rgba(240,238,232,0.12)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
    wrapDraw(hctx, S, (ctx) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  }
  for (let i = 0; i < 220; i++) {
    const x = rnd() * S, y = rnd() * S, r = 1 + rnd() * 3.2;
    const col = rnd() > 0.78 ? 'rgba(230,180,110,0.7)' : 'rgba(206,208,212,0.6)';
    wrapDraw(cctx, S, (ctx) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  }
  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 6), { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export async function generateTextures(onProgress = () => {}) {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const out = {};
  const steps = [
    ['ground', () => makeAsteroidGround()],
    ['rock', () => makeRock()],
    ['earth', () => makeEarth()],
    ['nebula', () => makeNebula()],
    ['glow', () => ({ map: makeGlow() })],
    ['sun', () => ({ map: makeSun() })],
  ];
  for (let i = 0; i < steps.length; i++) {
    const [name, fn] = steps[i];
    onProgress(i / (steps.length + 1), `Backe Texturen … ${name}`);
    await tick();
    out[name] = fn();
  }
  onProgress(1, 'Startklar');
  return out;
}
