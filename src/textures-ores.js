import {
  clamp, lerp, mkCanvas, fbm, fillNoise, normalFromHeight, wrapDraw, tex, rng,
} from './textures-util.js';

// ---------------------------------------------------------------------------
// Ore textures: one handcrafted procedural mineral per ore. Each ore has its
// own surface language (faceted nuggets, ice plates with a frost web, rusty
// corrosion with silver flecks, botryoidal nodules, pointed crystal columns,
// black glassy slag with glowing cracks) and ships three maps:
// colour (sRGB), normal map and an emissive map for the glowing parts.
// ---------------------------------------------------------------------------
export const ORE_LOOK = {
  eis: { style: 'ice', base: '#4f9fd8', mid: '#9fdcff', light: '#effbff', dark: '#0f2c52', glow: '#9fe4ff', seed: 523 },
  eisen: { style: 'iron', base: '#8a4e2c', mid: '#b87345', light: '#eed0b4', dark: '#2e160c', glow: '#ff7a30', seed: 637 },
  gold: { style: 'gold', base: '#d99a1f', mid: '#f2c13c', light: '#fff3b0', dark: '#4a2c06', glow: '#ffcf4a', seed: 411 },
  kryo: { style: 'crystal', base: '#8a5cf0', mid: '#b78cff', light: '#f2e8ff', dark: '#25105e', glow: '#d0b0ff', seed: 857, tall: 2.0, width: 14, count: 16, cap: '#d6ecff' },
  plasmit: { style: 'plasma', base: '#1a1c2c', mid: '#3a3550', light: '#ff9a3c', dark: '#05060c', glow: '#ff6a1e', seed: 1297 },
  kobalt: { style: 'cobalt', base: '#2456c8', mid: '#3f7cf0', light: '#b4d4ff', dark: '#0a1a4e', glow: '#5fa8ff', seed: 743 },
  amethyst: { style: 'crystal', base: '#8e34d8', mid: '#c078ff', light: '#f0d2ff', dark: '#2a0c5c', glow: '#d896ff', seed: 967, tall: 1.5, width: 21, count: 12, cap: '#f3e2ff' },
  smaragd: { style: 'crystal', base: '#159a55', mid: '#4be08f', light: '#d2ffe4', dark: '#063a1e', glow: '#6dffa8', seed: 1079, tall: 1.7, width: 17, count: 13, cap: '#e0fff0' },
  rubin: { style: 'crystal', base: '#c81e42', mid: '#ff5f7c', light: '#ffd2da', dark: '#4c0a1c', glow: '#ff8098', seed: 1181, tall: 2.3, width: 11, count: 18, cap: '#ffe2e8' },
};

const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (hex, a) => { const [r, g, b] = rgbOf(hex); return `rgba(${r},${g},${b},${a})`; };
const mixHex = (a, b, t) => {
  const [ar, ag, ab] = rgbOf(a), [br, bg, bb] = rgbOf(b);
  const h = (v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${h(lerp(ar, br, t))}${h(lerp(ag, bg, t))}${h(lerp(ab, bb, t))}`;
};

const SIZE = 256;

function makeCanvases() {
  const color = mkCanvas(SIZE), height = mkCanvas(SIZE), emis = mkCanvas(SIZE);
  const cctx = color.getContext('2d'), hctx = height.getContext('2d'), ectx = emis.getContext('2d');
  ectx.fillStyle = '#000'; ectx.fillRect(0, 0, SIZE, SIZE);
  return { color, height, emis, cctx, hctx, ectx };
}

// Draw one shape on several canvases with wrapping so the texture tiles.
function layer(ctxs, draw) {
  for (const ctx of ctxs) wrapDraw(ctx, SIZE, (g) => draw(g, ctx === ctxs[0] ? 'color' : ctx === ctxs[1] ? 'height' : 'emis'));
}

// ---------------------------------------------------------------------------
// Base matrix: tinted mineral rock behind the ore crystals
// ---------------------------------------------------------------------------
function paintMatrix({ color, height }, look, rough = 0.35) {
  const [dr, dg, db] = rgbOf(look.dark), [br, bg, bb] = rgbOf(look.base), [mr, mg, mb] = rgbOf(look.mid);
  fillNoise(color, height, SIZE, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 4, look.seed);
    const n2 = fbm(u * 13, v * 13, 13, 3, look.seed + 7);
    const t = clamp((n1 - 0.3) * 1.8);
    const t2 = clamp((n2 - 0.45) * 2.2);
    const g = (n2 - 0.5) * 26;
    o[0] = lerp(lerp(dr, br, t), mr, t2 * 0.4) + g;
    o[1] = lerp(lerp(dg, bg, t), mg, t2 * 0.4) + g;
    o[2] = lerp(lerp(db, bb, t), mb, t2 * 0.4) + g;
    o[3] = 0.34 + (n1 - 0.5) * rough + (n2 - 0.5) * 0.2;
  });
}

const speck = (ctxs, x, y, r, fill) => layer(ctxs, (g, kind) => {
  g.fillStyle = kind === 'height' ? 'rgba(230,230,230,0.85)' : kind === 'emis' ? fill.em : fill.c;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
});

const polyPath = (g, pts) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); };

function blobPoly(x, y, rad, n, rnd, stretch = 1.2, rot = 0) {
  const pts = [];
  const cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
    const rr = rad * (0.68 + rnd() * 0.46);
    const px = Math.cos(a) * rr * stretch, py = Math.sin(a) * rr;
    pts.push([x + px * cr - py * sr, y + px * sr + py * cr]);
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Style painters
// ---------------------------------------------------------------------------
function paintGold(c, look, rnd) {
  const ctxs = [c.cctx, c.hctx, c.ectx];
  // bright golden vein network running through dark rock
  for (let i = 0; i < 9; i++) {
    let x = rnd() * SIZE, y = rnd() * SIZE, a = rnd() * Math.PI * 2;
    const pts = [[x, y]];
    for (let k = 0; k < 7; k++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * (12 + rnd() * 16); y += Math.sin(a) * (12 + rnd() * 16); pts.push([x, y]); }
    layer(ctxs, (g, kind) => {
      g.lineCap = 'round'; g.lineJoin = 'round';
      if (kind === 'color') { g.strokeStyle = rgba(look.dark, 0.9); g.lineWidth = 7; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); g.stroke(); g.strokeStyle = look.mid; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = look.light; g.lineWidth = 1.2; g.stroke(); }
      else if (kind === 'height') { g.strokeStyle = 'rgba(60,60,60,0.8)'; g.lineWidth = 7; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); g.stroke(); g.strokeStyle = 'rgba(230,230,230,0.9)'; g.lineWidth = 3; g.stroke(); }
      else { g.strokeStyle = rgba(look.glow, 0.85); g.lineWidth = 4.2; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); g.stroke(); }
    });
  }
  // faceted gold nuggets
  for (let i = 0; i < 22; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, rad = 11 + rnd() * 17, rot = rnd() * Math.PI * 2;
    const pts = blobPoly(x, y, rad, 6 + Math.floor(rnd() * 3), rnd, 1.15, rot);
    const inner = pts.map(([px, py]) => [x + (px - x) * 0.55 - rad * 0.14, y + (py - y) * 0.55 - rad * 0.16]);
    layer(ctxs, (g, kind) => {
      if (kind === 'color') {
        const gr = g.createRadialGradient(x - rad * 0.35, y - rad * 0.4, rad * 0.05, x, y, rad * 1.2);
        gr.addColorStop(0, look.light); gr.addColorStop(0.32, look.mid); gr.addColorStop(0.78, look.base); gr.addColorStop(1, look.dark);
        polyPath(g, pts); g.fillStyle = gr; g.fill();
        polyPath(g, inner); g.fillStyle = rgba(look.light, 0.55); g.fill();
        // bright facet edge
        g.strokeStyle = rgba(look.light, 0.85); g.lineWidth = 1.6; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.lineTo(pts[2][0], pts[2][1]); g.stroke();
        polyPath(g, pts); g.strokeStyle = rgba(look.dark, 0.9); g.lineWidth = 2.4; g.stroke();
      } else if (kind === 'height') {
        const gr = g.createRadialGradient(x - rad * 0.2, y - rad * 0.2, 0, x, y, rad * 1.1);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(150,150,150,0.92)'); gr.addColorStop(1, 'rgba(30,30,30,0.9)');
        polyPath(g, pts); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(10,10,10,0.9)'; g.lineWidth = 2.6; g.stroke();
      } else {
        const gr = g.createRadialGradient(x - rad * 0.2, y - rad * 0.2, 0, x, y, rad);
        gr.addColorStop(0, rgba(look.glow, 0.5)); gr.addColorStop(0.7, rgba(look.glow, 0.16)); gr.addColorStop(1, 'rgba(0,0,0,0)');
        polyPath(g, pts); g.fillStyle = gr; g.fill();
      }
    });
  }
  // white quartz splinters
  for (let i = 0; i < 70; i++) speck(ctxs, rnd() * SIZE, rnd() * SIZE, 0.8 + rnd() * 1.6, { c: 'rgba(245,250,255,0.8)', em: 'rgba(0,0,0,0)' });
}

function paintIce(c, look, rnd) {
  const ctxs = [c.cctx, c.hctx, c.ectx];
  // flat glowing ice plates
  for (let i = 0; i < 11; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, rad = 22 + rnd() * 24, rot = rnd() * Math.PI * 2;
    const pts = blobPoly(x, y, rad, 5 + Math.floor(rnd() * 3), rnd, 1.1, rot);
    layer(ctxs, (g, kind) => {
      if (kind === 'color') {
        const gr = g.createLinearGradient(x - rad, y - rad, x + rad, y + rad);
        gr.addColorStop(0, look.light); gr.addColorStop(0.4, look.mid); gr.addColorStop(0.82, look.base); gr.addColorStop(1, look.dark);
        polyPath(g, pts); g.fillStyle = gr; g.fill();
        polyPath(g, pts); g.strokeStyle = rgba(look.light, 0.95); g.lineWidth = 2.2; g.stroke();
      } else if (kind === 'height') {
        const gr = g.createLinearGradient(x - rad, y - rad, x + rad, y + rad);
        gr.addColorStop(0, 'rgba(250,250,250,0.95)'); gr.addColorStop(0.55, 'rgba(170,170,170,0.9)'); gr.addColorStop(1, 'rgba(60,60,60,0.85)');
        polyPath(g, pts); g.fillStyle = gr; g.fill();
      } else {
        const gr = g.createRadialGradient(x, y, 2, x, y, rad);
        gr.addColorStop(0, rgba(look.glow, 0.55)); gr.addColorStop(0.6, rgba(look.glow, 0.22)); gr.addColorStop(1, 'rgba(0,0,0,0)');
        polyPath(g, pts); g.fillStyle = gr; g.fill();
      }
    });
    // white frost web across the plate
    const web = [];
    for (let k = 0; k < 5; k++) web.push([x + (rnd() - 0.5) * rad * 1.1, y + (rnd() - 0.5) * rad * 1.1]);
    layer(ctxs, (g, kind) => {
      if (kind === 'height') return;
      g.strokeStyle = kind === 'color' ? 'rgba(240,252,255,0.85)' : rgba(look.glow, 0.4);
      g.lineWidth = kind === 'color' ? 1.5 : 1.1;
      for (let k = 0; k < web.length - 1; k++) {
        g.beginPath(); g.moveTo(web[k][0], web[k][1]);
        g.lineTo((web[k][0] + web[k + 1][0]) / 2 + (rnd() - 0.5) * 6, (web[k][1] + web[k + 1][1]) / 2 + (rnd() - 0.5) * 6);
        g.lineTo(web[k + 1][0], web[k + 1][1]); g.stroke();
      }
    });
  }
  // small on-grown ice crystals (diamonds)
  for (let i = 0; i < 28; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, s = 4 + rnd() * 6, rot = rnd() * Math.PI;
    const pts = [[0, -s * 1.9], [s * 0.62, 0], [0, s * 1.1], [-s * 0.62, 0]].map(([px, py]) => [x + px * Math.cos(rot) - py * Math.sin(rot), y + px * Math.sin(rot) + py * Math.cos(rot)]);
    layer(ctxs, (g, kind) => {
      if (kind === 'color') { polyPath(g, pts); g.fillStyle = rgba(look.light, 0.92); g.fill(); g.strokeStyle = rgba(look.base, 0.9); g.lineWidth = 1.2; g.stroke(); }
      else if (kind === 'height') { polyPath(g, pts); g.fillStyle = 'rgba(250,250,250,0.95)'; g.fill(); }
      else { polyPath(g, pts); g.fillStyle = rgba(look.glow, 0.5); g.fill(); }
    });
  }
}

function paintIron(c, look, rnd) {
  const ctxs = [c.cctx, c.hctx, c.ectx];
  // porous corrosion pits
  for (let i = 0; i < 190; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, r = 1.2 + rnd() * 4.2;
    layer([c.cctx, c.hctx], (g, kind) => {
      g.fillStyle = kind === 'color' ? rgba(mixHex(look.dark, look.base, rnd() * 0.4), 0.75) : 'rgba(18,18,18,0.75)';
      g.beginPath(); g.ellipse(x, y, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, Math.PI * 2); g.fill();
    });
  }
  // corroded metal plates with silver cores
  for (let i = 0; i < 10; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, rad = 18 + rnd() * 18, rot = rnd() * Math.PI * 2;
    const pts = blobPoly(x, y, rad, 6 + Math.floor(rnd() * 2), rnd, 1.25, rot);
    layer(ctxs, (g, kind) => {
      if (kind === 'color') {
        const gr = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 1, x, y, rad * 1.15);
        gr.addColorStop(0, '#e9e6e2'); gr.addColorStop(0.35, '#b9b2ac'); gr.addColorStop(0.62, look.mid); gr.addColorStop(0.86, look.base); gr.addColorStop(1, look.dark);
        polyPath(g, pts); g.fillStyle = gr; g.fill();
        polyPath(g, pts); g.strokeStyle = rgba(look.dark, 0.85); g.lineWidth = 2.2; g.stroke();
      } else if (kind === 'height') {
        const gr = g.createRadialGradient(x, y, 1, x, y, rad);
        gr.addColorStop(0, 'rgba(240,240,240,0.9)'); gr.addColorStop(0.7, 'rgba(150,150,150,0.9)'); gr.addColorStop(1, 'rgba(50,50,50,0.9)');
        polyPath(g, pts); g.fillStyle = gr; g.fill();
      } else {
        const gr = g.createRadialGradient(x, y, 1, x, y, rad);
        gr.addColorStop(0, 'rgba(255,150,70,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        polyPath(g, pts); g.fillStyle = gr; g.fill();
      }
    });
  }
  // silver metallic flecks
  for (let i = 0; i < 260; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, r = 0.7 + rnd() * 1.7;
    const c1 = rnd() < 0.5 ? '#f4f2ef' : '#c9c6c2';
    speck(ctxs, x, y, r, { c: rgba(c1, 0.85), em: 'rgba(0,0,0,0)' });
  }
  // rusty veins
  for (let i = 0; i < 7; i++) {
    let x = rnd() * SIZE, y = rnd() * SIZE, a = rnd() * Math.PI * 2;
    const pts = [[x, y]];
    for (let k = 0; k < 6; k++) { a += (rnd() - 0.5) * 1.0; x += Math.cos(a) * (12 + rnd() * 14); y += Math.sin(a) * (12 + rnd() * 14); pts.push([x, y]); }
    layer([c.cctx, c.hctx], (g, kind) => {
      g.lineCap = 'round';
      g.strokeStyle = kind === 'color' ? rgba(look.mid, 0.8) : 'rgba(190,190,190,0.7)';
      g.lineWidth = 3.2; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); g.stroke();
    });
  }
}

function paintCobalt(c, look, rnd) {
  const ctxs = [c.cctx, c.hctx, c.ectx];
  // botryoidal blue ore nodules in clusters
  for (let cl = 0; cl < 9; cl++) {
    const cx = rnd() * SIZE, cy = rnd() * SIZE;
    const n = 4 + Math.floor(rnd() * 5);
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() - 0.5) * 46, y = cy + (rnd() - 0.5) * 46, rad = 9 + rnd() * 13;
      layer(ctxs, (g, kind) => {
        if (kind === 'color') {
          const gr = g.createRadialGradient(x - rad * 0.35, y - rad * 0.4, rad * 0.08, x, y, rad);
          gr.addColorStop(0, look.light); gr.addColorStop(0.25, look.mid); gr.addColorStop(0.7, look.base); gr.addColorStop(1, look.dark);
          g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
          g.strokeStyle = rgba(look.dark, 0.9); g.lineWidth = 2; g.stroke();
          g.fillStyle = rgba(look.light, 0.7); g.beginPath(); g.ellipse(x - rad * 0.3, y - rad * 0.34, rad * 0.26, rad * 0.13, -0.6, 0, Math.PI * 2); g.fill();
        } else if (kind === 'height') {
          const gr = g.createRadialGradient(x - rad * 0.15, y - rad * 0.15, 1, x, y, rad);
          gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(150,150,150,0.92)'); gr.addColorStop(1, 'rgba(25,25,25,0.9)');
          g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
        } else {
          const gr = g.createRadialGradient(x - rad * 0.2, y - rad * 0.2, 1, x, y, rad);
          gr.addColorStop(0, rgba(look.glow, 0.42)); gr.addColorStop(0.75, rgba(look.glow, 0.1)); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
        }
      });
    }
  }
  // mineral flecks
  for (let i = 0; i < 60; i++) speck(ctxs, rnd() * SIZE, rnd() * SIZE, 0.8 + rnd() * 1.4, { c: rgba(look.light, 0.75), em: 'rgba(0,0,0,0)' });
}

function paintCrystal(c, look, rnd) {
  const ctxs = [c.cctx, c.hctx, c.ectx];
  const { tall = 1.8, width = 16, count = 14, cap = look.light } = look;
  const wBase = width;
  for (let i = 0; i < count; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE;
    const w = wBase * (0.7 + rnd() * 0.65), l = w * tall * (1.35 + rnd() * 0.7), rot = rnd() * Math.PI * 2;
    const shoulder = 0.34 + rnd() * 0.12;
    // tapered crystal column with a pointed tip
    const local = [
      [0, -l * 0.5],
      [w * 0.44, -l * (0.5 - shoulder)],
      [w * 0.5, l * 0.36],
      [w * 0.2, l * 0.5],
      [-w * 0.2, l * 0.5],
      [-w * 0.5, l * 0.36],
      [-w * 0.44, -l * (0.5 - shoulder)],
    ];
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const pts = local.map(([px, py]) => [x + px * cr - py * sr, y + px * sr + py * cr]);
    const ridge = local[1];
    const ridgePt = [x + ridge[0] * cr - ridge[1] * sr, y + ridge[0] * sr + ridge[1] * cr];
    layer(ctxs, (g, kind) => {
      if (kind === 'color') {
        const gr = g.createLinearGradient(x - w * 0.5 * cr, y - w * 0.5 * sr, x + w * 0.5 * cr, y + w * 0.5 * sr);
        gr.addColorStop(0, look.dark); gr.addColorStop(0.22, look.base); gr.addColorStop(0.46, look.light); gr.addColorStop(0.6, look.mid); gr.addColorStop(0.84, look.base); gr.addColorStop(1, look.dark);
        polyPath(g, pts); g.fillStyle = gr; g.fill();
        // bright facet ridge
        g.strokeStyle = rgba(look.light, 0.8); g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(ridgePt[0], ridgePt[1]); g.stroke();
        polyPath(g, pts); g.strokeStyle = rgba(look.dark, 0.92); g.lineWidth = 2.2; g.stroke();
      } else if (kind === 'height') {
        const gr = g.createLinearGradient(x - w * 0.5 * cr, y - w * 0.5 * sr, x + w * 0.5 * cr, y + w * 0.5 * sr);
        gr.addColorStop(0, 'rgba(40,40,40,0.9)'); gr.addColorStop(0.46, 'rgba(255,255,255,0.98)'); gr.addColorStop(0.62, 'rgba(170,170,170,0.92)'); gr.addColorStop(1, 'rgba(25,25,25,0.9)');
        polyPath(g, pts); g.fillStyle = gr; g.fill();
        polyPath(g, pts); g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 2.4; g.stroke();
      } else {
        const gr = g.createLinearGradient(x - w * 0.5 * cr, y - w * 0.5 * sr, x + w * 0.5 * cr, y + w * 0.5 * sr);
        gr.addColorStop(0, rgba(look.glow, 0)); gr.addColorStop(0.45, rgba(look.glow, 0.55)); gr.addColorStop(0.6, rgba(look.glow, 0.28)); gr.addColorStop(1, rgba(look.glow, 0));
        polyPath(g, pts); g.fillStyle = gr; g.fill();
        g.strokeStyle = rgba(look.glow, 0.55); g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(ridgePt[0], ridgePt[1]); g.stroke();
      }
    });
    // bright crystal tip
    const tip = pts[0];
    layer(ctxs, (g, kind) => {
      if (kind === 'color') { g.fillStyle = rgba(cap, 0.9); g.beginPath(); g.arc(tip[0], tip[1], w * 0.12, 0, Math.PI * 2); g.fill(); }
      else if (kind === 'height') { g.fillStyle = 'rgba(255,255,255,0.98)'; g.beginPath(); g.arc(tip[0], tip[1], w * 0.14, 0, Math.PI * 2); g.fill(); }
      else { g.fillStyle = rgba(look.glow, 0.9); g.beginPath(); g.arc(tip[0], tip[1], w * 0.18, 0, Math.PI * 2); g.fill(); }
    });
  }
  // small crystal splinters between the big columns
  for (let i = 0; i < 26; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, s = 2 + rnd() * 4;
    layer(ctxs, (g, kind) => {
      if (kind === 'color') { g.fillStyle = rgba(rnd() < 0.5 ? look.mid : look.light, 0.85); g.beginPath(); g.moveTo(x, y - s * 1.8); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); }
      else if (kind === 'height') { g.fillStyle = 'rgba(235,235,235,0.9)'; g.beginPath(); g.moveTo(x, y - s * 1.8); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); }
      else { g.fillStyle = rgba(look.glow, 0.35); g.fillRect(x - 0.6, y - s, 1.2, s * 2); }
    });
  }
  // sparkling glints
  for (let i = 0; i < 34; i++) speck(ctxs, rnd() * SIZE, rnd() * SIZE, 0.8 + rnd() * 1.3, { c: 'rgba(255,255,255,0.9)', em: rgba(look.glow, 0.55) });
}

function paintPlasma(c, look, rnd) {
  const ctxs = [c.cctx, c.hctx, c.ectx];
  // glassy conchoidal slag plates
  for (let i = 0; i < 12; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, rad = 26 + rnd() * 34, rot = rnd() * Math.PI * 2;
    const pts = blobPoly(x, y, rad, 5 + Math.floor(rnd() * 3), rnd, 1.15, rot);
    const tone = mixHex(look.dark, look.mid, 0.18 + rnd() * 0.3);
    layer([c.cctx, c.hctx], (g, kind) => {
      if (kind === 'color') {
        polyPath(g, pts); g.fillStyle = rgba(tone, 0.85); g.fill();
        const gr = g.createLinearGradient(x - rad, y - rad, x + rad, y + rad);
        gr.addColorStop(0, 'rgba(160,170,210,0.22)'); gr.addColorStop(0.35, 'rgba(60,60,90,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
        polyPath(g, pts); g.fillStyle = gr; g.fill();
        polyPath(g, pts); g.strokeStyle = 'rgba(5,6,12,0.9)'; g.lineWidth = 2.6; g.stroke();
      } else {
        polyPath(g, pts); g.fillStyle = 'rgba(178,178,178,0.75)'; g.fill();
        polyPath(g, pts); g.strokeStyle = 'rgba(30,30,30,0.9)'; g.lineWidth = 3; g.stroke();
      }
    });
  }
  // glowing lava cracks
  for (let i = 0; i < 15; i++) {
    let x = rnd() * SIZE, y = rnd() * SIZE, a = rnd() * Math.PI * 2;
    const pts = [[x, y]];
    for (let k = 0; k < 8; k++) { a += (rnd() - 0.5) * 1.4; x += Math.cos(a) * (10 + rnd() * 18); y += Math.sin(a) * (10 + rnd() * 18); pts.push([x, y]); }
    const trace = (g) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); };
    layer(ctxs, (g, kind) => {
      g.lineCap = 'round'; g.lineJoin = 'round';
      if (kind === 'color') {
        g.strokeStyle = 'rgba(40,4,0,0.9)'; g.lineWidth = 8; trace(g); g.stroke();
        g.strokeStyle = '#c8340a'; g.lineWidth = 4.2; trace(g); g.stroke();
        g.strokeStyle = '#ff9a3c'; g.lineWidth = 2.2; trace(g); g.stroke();
        g.strokeStyle = '#ffe6a8'; g.lineWidth = 0.9; trace(g); g.stroke();
      } else if (kind === 'height') {
        g.strokeStyle = 'rgba(8,8,8,0.95)'; g.lineWidth = 8; trace(g); g.stroke();
      } else {
        const flick = 0.55 + rnd() * 0.4;
        g.strokeStyle = rgba('#ff5a12', flick * 0.7); g.lineWidth = 7; trace(g); g.stroke();
        g.strokeStyle = rgba(look.light, flick); g.lineWidth = 2.6; trace(g); g.stroke();
      }
    });
  }
  // molten hot spots
  for (let i = 0; i < 16; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, rad = 4 + rnd() * 8;
    layer(ctxs, (g, kind) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      if (kind === 'color') { gr.addColorStop(0, '#fff1c0'); gr.addColorStop(0.35, '#ff9a3c'); gr.addColorStop(0.75, '#b02608'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); }
      else if (kind === 'height') { gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(1, 'rgba(120,120,120,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); }
      else { gr.addColorStop(0, 'rgba(255,220,150,0.95)'); gr.addColorStop(0.4, 'rgba(255,120,40,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad * 1.1, 0, Math.PI * 2); g.fill(); }
    });
  }
  // glassy highlights
  for (let i = 0; i < 40; i++) {
    const x = rnd() * SIZE, y = rnd() * SIZE, l = 4 + rnd() * 9, a = -0.6 + rnd() * 0.5;
    layer([c.cctx, c.hctx], (g, kind) => {
      g.strokeStyle = kind === 'color' ? 'rgba(190,200,235,0.4)' : 'rgba(230,230,230,0.5)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    });
  }
}

const PAINTERS = { gold: paintGold, ice: paintIce, iron: paintIron, cobalt: paintCobalt, crystal: paintCrystal, plasma: paintPlasma };

export function makeOreTexture(key, look) {
  const c = makeCanvases();
  const rnd = rng(look.seed || 100);
  paintMatrix(c, look);
  (PAINTERS[look.style] || paintGold)(c, look, rnd);
  // subtle final grain so the surface never looks flat
  const img = c.cctx.getImageData(0, 0, SIZE, SIZE);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 14;
    d[i] = clamp(d[i] + n, 0, 255); d[i + 1] = clamp(d[i + 1] + n, 0, 255); d[i + 2] = clamp(d[i + 2] + n, 0, 255);
  }
  c.cctx.putImageData(img, 0, 0);
  return {
    map: tex(c.color),
    normalMap: tex(normalFromHeight(c.height, 5.2), { srgb: false }),
    emissiveMap: tex(c.emis),
  };
}

export function makeOres() {
  const out = {};
  for (const key of Object.keys(ORE_LOOK)) out[key] = makeOreTexture(key, ORE_LOOK[key]);
  return out;
}
