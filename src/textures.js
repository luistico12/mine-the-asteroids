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
// Ore textures: one procedural mineral texture per ore (colour + normal map)
const ORE_LOOK = {
  eis: { base: '#5aa6d8', light: '#eaf9ff', dark: '#1d4f80', style: 'crystal' },
  eisen: { base: '#9a6038', light: '#f2b88a', dark: '#3e1f10', style: 'nugget' },
  gold: { base: '#d4961f', light: '#fff0a2', dark: '#6a3d00', style: 'nugget' },
  kryo: { base: '#8f64e6', light: '#f0e2ff', dark: '#3a1c7a', style: 'crystal' },
  plasmit: { base: '#e85e1a', light: '#ffe2a0', dark: '#6e2200', style: 'plasma' },
  kobalt: { base: '#2f6ad8', light: '#cfe4ff', dark: '#102a72', style: 'nugget' },
  amethyst: { base: '#8436d6', light: '#edd0ff', dark: '#2e0f5e', style: 'crystal' },
  smaragd: { base: '#1f9e5c', light: '#c8ffde', dark: '#0b4a28', style: 'crystal' },
  rubin: { base: '#cc2042', light: '#ffc6d1', dark: '#5e0c20', style: 'crystal' },
};

const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (hex, a) => { const [r, g, b] = rgbOf(hex); return `rgba(${r},${g},${b},${a})`; };

function makeOreTexture(look) {
  const S = 256;
  const color = mkCanvas(S), height = mkCanvas(S);
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  const [dr, dg, db] = rgbOf(look.dark), [br, bg, bb] = rgbOf(look.base);
  fillNoise(color, height, S, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 4, 101);
    const n2 = fbm(u * 15, v * 15, 15, 3, 53);
    const t = clamp((n1 - 0.32) * 1.7);
    const g = (n2 - 0.5) * 34;
    o[0] = lerp(dr * 0.7, br, t) + g;
    o[1] = lerp(dg * 0.7, bg, t) + g;
    o[2] = lerp(db * 0.7, bb, t) + g;
    o[3] = 0.34 + (n1 - 0.5) * 0.32 + (n2 - 0.5) * 0.22;
  });
  const rnd = rng(900 + look.base.charCodeAt(1) * 131 + look.base.charCodeAt(3) * 17);

  const shard = (x, y, w, l, rot) => {
    const pts = [[0, -l * 0.5], [w * 0.5, -l * (0.15 + rnd() * 0.25)], [w * 0.46, l * 0.36], [0, l * 0.5], [-w * 0.46, l * 0.36], [-w * 0.5, -l * (0.15 + rnd() * 0.25)]];
    const tip = -pts[1][1] / l;
    const trace = (ctx) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.restore(); };
    wrapDraw(cctx, S, (ctx) => {
      trace(ctx);
      const g = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      g.addColorStop(0, rgba(look.dark, 0.95)); g.addColorStop(0.28, rgba(look.light, 0.95));
      g.addColorStop(0.55, rgba(look.base, 0.96)); g.addColorStop(0.82, rgba(look.dark, 0.9)); g.addColorStop(1, rgba(look.light, 0.75));
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.strokeStyle = rgba(look.light, 0.75); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -l * 0.46); ctx.lineTo(0, l * 0.46); ctx.stroke();
      ctx.strokeStyle = rgba(look.dark, 0.55); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-w * 0.5, -l * tip); ctx.lineTo(w * 0.5, -l * tip); ctx.stroke();
      ctx.restore();
      trace(ctx); ctx.strokeStyle = rgba(look.dark, 0.8); ctx.lineWidth = 2; ctx.stroke();
    });
    wrapDraw(hctx, S, (ctx) => {
      trace(ctx);
      const g = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      g.addColorStop(0, 'rgba(110,110,110,0.9)'); g.addColorStop(0.45, 'rgba(255,255,255,0.95)'); g.addColorStop(0.8, 'rgba(130,130,130,0.85)'); g.addColorStop(1, 'rgba(230,230,230,0.8)');
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(20,20,20,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    });
  };

  const nugget = (x, y, rad, rot) => {
    const n = 6 + Math.floor(rnd() * 3);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = rad * (0.66 + rnd() * 0.5);
      pts.push([Math.cos(a) * rr * 1.2, Math.sin(a) * rr]);
    }
    const trace = (ctx) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.restore(); };
    wrapDraw(cctx, S, (ctx) => {
      trace(ctx);
      const g = ctx.createRadialGradient(-rad * 0.35, -rad * 0.35, rad * 0.05, 0, 0, rad * 1.15);
      g.addColorStop(0, rgba(look.light, 0.98)); g.addColorStop(0.35, rgba(look.base, 0.98)); g.addColorStop(0.8, rgba(look.dark, 0.95)); g.addColorStop(1, rgba(look.dark, 0.85));
      ctx.fillStyle = g; ctx.fill();
      ctx.fillStyle = rgba(look.light, 0.6);
      ctx.beginPath(); ctx.ellipse(-rad * 0.25, -rad * 0.3, rad * 0.28, rad * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();
      trace(ctx); ctx.strokeStyle = rgba(look.dark, 0.85); ctx.lineWidth = 2.2; ctx.stroke();
    });
    wrapDraw(hctx, S, (ctx) => {
      trace(ctx);
      const g = ctx.createRadialGradient(-rad * 0.2, -rad * 0.2, 0, 0, 0, rad * 1.1);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.6, 'rgba(160,160,160,0.9)'); g.addColorStop(1, 'rgba(40,40,40,0.9)');
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(20,20,20,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
    });
  };

  if (look.style === 'crystal') {
    for (let i = 0; i < 13; i++) {
      const x = rnd() * S, y = rnd() * S;
      const w = 12 + rnd() * 16, l = w * (2.1 + rnd() * 1.6);
      shard(x, y, w, l, rnd() * Math.PI * 2);
    }
  } else if (look.style === 'nugget') {
    for (let i = 0; i < 14; i++) nugget(rnd() * S, rnd() * S, 12 + rnd() * 17, rnd() * Math.PI * 2);
  } else {
    for (let i = 0; i < 10; i++) {
      const x = rnd() * S, y = rnd() * S, rad = 18 + rnd() * 26;
      wrapDraw(cctx, S, (ctx) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, rgba(look.light, 0.96)); g.addColorStop(0.3, rgba(look.base, 0.92)); g.addColorStop(0.72, rgba(look.dark, 0.75)); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      });
      wrapDraw(hctx, S, (ctx) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.6, 'rgba(120,120,120,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      });
    }
    for (let i = 0; i < 16; i++) {
      let x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI * 2;
      const pts = [[x, y]];
      for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 1.2; x += Math.cos(a) * (10 + rnd() * 14); y += Math.sin(a) * (10 + rnd() * 14); pts.push([x, y]); }
      wrapDraw(cctx, S, (ctx) => {
        ctx.strokeStyle = rgba(look.light, 0.8); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.stroke();
      });
    }
  }
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S, y = rnd() * S, r = 0.8 + rnd() * 2.2;
    wrapDraw(cctx, S, (ctx) => { ctx.fillStyle = rgba(look.light, 0.6 + rnd() * 0.3); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); });
  }
  for (let i = 0; i < 10; i++) {
    let x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI * 2;
    const pts = [[x, y]];
    for (let k = 0; k < 7; k++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * (12 + rnd() * 16); y += Math.sin(a) * (12 + rnd() * 16); pts.push([x, y]); }
    wrapDraw(cctx, S, (ctx) => {
      ctx.strokeStyle = rgba(look.dark, 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.stroke();
    });
    wrapDraw(hctx, S, (ctx) => {
      ctx.strokeStyle = 'rgba(10,10,10,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.stroke();
    });
  }
  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 4.2), { srgb: false }),
  };
}

function makeOres() {
  const out = {};
  for (const key of Object.keys(ORE_LOOK)) out[key] = makeOreTexture(ORE_LOOK[key]);
  return out;
}

// Mining target ring + bore guide textures. The ring quad spans 1.15 x the
// dig radius, so 1 R = 256 / 1.15 px in the 512 px canvas: the crisp teal-white
// ring sits at 0.88 R (DIG_EDGE) and the orange rim sits exactly at 1.0 R.
function makeMiningRing() {
  const S = 512, c = S / 2;
  const RD = c / 1.15;        // 1.0 R
  const RE = RD * 0.88;       // DIG_EDGE
  const inner = mkCanvas(S), ig = inner.getContext('2d');
  ig.lineCap = 'round';
  const ringArc = (ctx, r, lw, col, a0, a1) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(c, c, r, a0, a1); ctx.stroke();
  };
  // outer guide circle = exact dig radius
  ringArc(ig, RD, 2.2, 'rgba(150,240,255,0.5)', 0, Math.PI * 2);
  // four bright arcs at the full-speed edge
  const segs = [[0.2, 1.38], [1.77, 2.95], [3.34, 4.52], [4.91, 6.09]];
  for (const [a0, a1] of segs) {
    ringArc(ig, RE, 24, 'rgba(70,205,235,0.14)', a0, a1);
    ringArc(ig, RE, 12, 'rgba(90,225,245,0.42)', a0, a1);
    ringArc(ig, RE, 5, 'rgba(236,253,255,0.97)', a0, a1);
  }
  // inner dashed guide
  ig.save();
  ig.setLineDash([10, 16]);
  ringArc(ig, RE - 34, 2.2, 'rgba(140,240,250,0.6)', 0, Math.PI * 2);
  ig.restore();
  // cardinal ticks between the ring and the dig edge
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    ig.strokeStyle = 'rgba(226,252,255,0.95)'; ig.lineWidth = 4;
    ig.beginPath();
    ig.moveTo(c + Math.cos(a) * (RE + 10), c + Math.sin(a) * (RE + 10));
    ig.lineTo(c + Math.cos(a) * (RD + 12), c + Math.sin(a) * (RD + 12));
    ig.stroke();
  }
  // diagonal brackets just outside the dig radius
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    ig.strokeStyle = 'rgba(255,186,96,0.85)'; ig.lineWidth = 4;
    ig.beginPath();
    ig.arc(c, c, RD + 16, a - 0.1, a + 0.1);
    ig.stroke();
  }
  // centre reticle
  ig.strokeStyle = 'rgba(220,250,255,0.85)'; ig.lineWidth = 2.4;
  ig.beginPath(); ig.moveTo(c - 11, c); ig.lineTo(c - 4, c); ig.moveTo(c + 4, c); ig.lineTo(c + 11, c);
  ig.moveTo(c, c - 11); ig.lineTo(c, c - 4); ig.moveTo(c, c + 4); ig.lineTo(c, c + 11); ig.stroke();
  ig.beginPath(); ig.arc(c, c, 2.4, 0, Math.PI * 2); ig.fillStyle = 'rgba(220,250,255,0.9)'; ig.fill();

  const outer = mkCanvas(S), og = outer.getContext('2d');
  const gr = og.createRadialGradient(c, c, 0, c, c, c);
  const u0 = 0.5, r0 = (RD - 22) / c, r1 = RD / c, r2 = (RD + 10) / c, r3 = 1;
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(r0, 'rgba(255,90,30,0)');
  gr.addColorStop(r0 + 0.02, 'rgba(255,96,34,0.35)');
  gr.addColorStop(r1, 'rgba(255,140,56,0.95)');
  gr.addColorStop(r2, 'rgba(255,172,84,0.6)');
  gr.addColorStop((r2 + r3) * 0.5, 'rgba(255,96,30,0.2)');
  gr.addColorStop(r3, 'rgba(255,60,16,0)');
  og.fillStyle = gr; og.fillRect(0, 0, S, S);
  og.lineCap = 'round';
  const rr = rng(4242);
  for (let i = 0; i < 44; i++) {
    const a0 = rr() * Math.PI * 2, len = 0.12 + rr() * 0.5;
    og.strokeStyle = `rgba(255,${120 + Math.floor(rr() * 80)},${46 + Math.floor(rr() * 50)},${0.2 + rr() * 0.45})`;
    og.lineWidth = 4 + rr() * 12;
    og.beginPath(); og.arc(c, c, RD + rr() * 8, a0, a0 + len); og.stroke();
  }
  ringArc(og, RD, 4.5, 'rgba(255,226,170,0.95)', 0, Math.PI * 2);

  const fill = mkCanvas(256), fg = fill.getContext('2d');
  const fr = fg.createRadialGradient(128, 128, 0, 128, 128, 128);
  const frD = (RD / c) * 128;
  fr.addColorStop(0, 'rgba(86,214,232,0.34)');
  fr.addColorStop(0.4, 'rgba(64,186,216,0.2)');
  fr.addColorStop(0.78, 'rgba(80,206,228,0.14)');
  fr.addColorStop(frD / 128 - 0.02, 'rgba(120,230,246,0.3)');
  fr.addColorStop(frD / 128 + 0.01, 'rgba(60,170,200,0.07)');
  fr.addColorStop(1, 'rgba(0,0,0,0)');
  fg.fillStyle = fr; fg.fillRect(0, 0, 256, 256);

  // bore column: tileable energy stripes (repeat along the cylinder)
  const bore = mkCanvas(128, 256), bg = bore.getContext('2d');
  bg.clearRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x += 16) {
    const wide = (x / 16) % 2 === 0;
    const g2 = bg.createLinearGradient(x, 0, x + 16, 0);
    g2.addColorStop(0, 'rgba(90,220,250,0.0)');
    g2.addColorStop(0.5, wide ? 'rgba(170,242,255,0.5)' : 'rgba(90,220,250,0.22)');
    g2.addColorStop(1, 'rgba(90,220,250,0.0)');
    bg.fillStyle = g2; bg.fillRect(x, 0, 16, 256);
  }
  for (let y = 0; y < 256; y += 64) {
    bg.fillStyle = 'rgba(190,246,255,0.55)'; bg.fillRect(0, y, 128, 3);
    bg.fillStyle = 'rgba(255,180,90,0.5)'; bg.fillRect(0, y + 8, 128, 2);
  }
  bg.fillStyle = 'rgba(60,180,220,0.10)'; bg.fillRect(0, 0, 128, 256);

  // shockwave ring for melee hits and explosions
  const shock = mkCanvas(256), sg = shock.getContext('2d');
  const sr = 100;
  const sgr = sg.createRadialGradient(128, 128, sr - 26, 128, 128, 128);
  sgr.addColorStop(0, 'rgba(0,0,0,0)');
  sgr.addColorStop(0.55, 'rgba(255,170,80,0.2)');
  sgr.addColorStop(0.78, 'rgba(255,220,170,0.95)');
  sgr.addColorStop(0.86, 'rgba(255,150,60,0.5)');
  sgr.addColorStop(1, 'rgba(255,90,30,0)');
  sg.fillStyle = sgr; sg.fillRect(0, 0, 256, 256);

  return {
    inner: tex(inner, { repeat: false }),
    outer: tex(outer, { repeat: false }),
    fill: tex(fill, { repeat: false }),
    bore: tex(bore, { repeat: true }),
    shock: tex(shock, { repeat: false }),
  };
}

export async function generateTextures(onProgress = () => {}) {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const out = {};
  const steps = [
    ['ground', () => makeAsteroidGround()],
    ['rock', () => makeRock()],
    ['ores', () => makeOres()],
    ['ring', () => makeMiningRing()],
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
