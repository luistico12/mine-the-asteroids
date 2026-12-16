import {
  clamp, lerp, smoothstep, mkCanvas, fbm, fillNoise, normalFromHeight, tex, rng, FONT_D, FONT_B,
} from './textures-util.js';

// ---------------------------------------------------------------------------
// Rocket hull: white panels, orange band, hazard base, CARGO-07 (1024px)
// ---------------------------------------------------------------------------
export function makeRocketHull() {
  const S = 1024;
  const color = mkCanvas(S), height = mkCanvas(S);
  fillNoise(color, height, S, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 3, 501);
    const n2 = fbm(u * 18, v * 18, 18, 3, 511);
    const streak = fbm(u * 28, v * 3, 28, 2, 523);
    const t = clamp((n1 - 0.3) * 1.4);
    let r = lerp(216, 238, t), g = lerp(211, 233, t), b = lerp(198, 220, t);
    const grime = clamp((streak - 0.55) * 2.4) * 0.2;
    r = lerp(r, 130, grime); g = lerp(g, 116, grime); b = lerp(b, 98, grime);
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.52 + (n1 - 0.5) * 0.08 + (n2 - 0.5) * 0.06);
  });
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  const rnd = rng(6262);

  // orange band
  cctx.fillStyle = '#e97f33'; cctx.fillRect(0, 452, S, 128);
  cctx.fillStyle = '#2c2a33'; cctx.fillRect(0, 444, S, 10); cctx.fillRect(0, 578, S, 10);
  cctx.fillStyle = 'rgba(255,220,170,0.35)'; cctx.fillRect(0, 458, S, 8);
  // worn chips on band
  for (let i = 0; i < 40; i++) {
    cctx.fillStyle = `rgba(230,224,210,${0.25 + rnd() * 0.35})`;
    cctx.beginPath(); cctx.ellipse(rnd() * S, 456 + rnd() * 120, 3 + rnd() * 12, 2 + rnd() * 5, rnd() * 3, 0, Math.PI * 2); cctx.fill();
  }

  // hazard base band
  cctx.save();
  cctx.beginPath(); cctx.rect(0, 884, S, 140); cctx.clip();
  cctx.fillStyle = '#f5b51f'; cctx.fillRect(0, 884, S, 140);
  cctx.fillStyle = '#2c2a33';
  for (let i = -160; i < S + 160; i += 96) {
    cctx.beginPath(); cctx.moveTo(i, 1024); cctx.lineTo(i + 48, 1024); cctx.lineTo(i + 188, 884); cctx.lineTo(i + 140, 884); cctx.fill();
  }
  cctx.restore();
  cctx.fillStyle = '#2c2a33'; cctx.fillRect(0, 876, S, 10);

  // panel seams
  for (const x of [0, 256, 512, 768]) {
    cctx.fillStyle = '#3a3840'; cctx.fillRect(x - 4, 0, 8, S);
    cctx.fillStyle = 'rgba(255,250,238,0.5)'; cctx.fillRect(x + 4, 0, 2, S);
    hctx.fillStyle = 'rgba(0,0,0,0.6)'; hctx.fillRect(x - 5, 0, 10, S);
  }
  for (const y of [150, 330, 700, 860]) {
    cctx.fillStyle = 'rgba(58,56,64,0.75)'; cctx.fillRect(0, y - 3, S, 6);
    hctx.fillStyle = 'rgba(0,0,0,0.5)'; hctx.fillRect(0, y - 4, S, 8);
  }

  // rivets
  for (const x of [40, 216, 296, 472, 552, 728, 808, 984]) {
    for (let y = 40; y < 860; y += 82) {
      if (y > 430 && y < 600) continue;
      cctx.fillStyle = '#55525c'; cctx.beginPath(); cctx.arc(x, y, 5, 0, Math.PI * 2); cctx.fill();
      cctx.fillStyle = 'rgba(255,250,238,0.7)'; cctx.beginPath(); cctx.arc(x - 1.4, y - 1.4, 1.8, 0, Math.PI * 2); cctx.fill();
      hctx.fillStyle = 'rgba(255,255,255,0.6)'; hctx.beginPath(); hctx.arc(x, y, 5, 0, Math.PI * 2); hctx.fill();
    }
  }

  // text
  cctx.fillStyle = '#2c2a33';
  cctx.font = `800 86px ${FONT_D}`;
  cctx.textAlign = 'center';
  cctx.fillText('CARGO-07', 256, 300);
  cctx.fillText('CARGO-07', 768, 300);
  cctx.font = `700 34px ${FONT_B}`;
  cctx.fillStyle = 'rgba(44,42,51,0.72)';
  cctx.fillText('HANDELSRAKETE · MTA', 256, 760);
  cctx.fillText('HANDELSRAKETE · MTA', 768, 760);
  cctx.textAlign = 'left';

  // grime streaks
  for (let i = 0; i < 30; i++) {
    const x = rnd() * S, y = rnd() * S * 0.8, len = 60 + rnd() * 180;
    const g = cctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, 'rgba(70,56,42,0.2)'); g.addColorStop(1, 'rgba(70,56,42,0)');
    cctx.fillStyle = g; cctx.fillRect(x, y, 4 + rnd() * 10, len);
  }

  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 3.4), { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Hazard stripes (512px)
// ---------------------------------------------------------------------------
export function makeHazard() {
  const S = 512;
  const color = mkCanvas(S), height = mkCanvas(S);
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  cctx.fillStyle = '#f5b51f'; cctx.fillRect(0, 0, S, S);
  cctx.fillStyle = '#2c2a33';
  for (let i = -S; i < S * 2; i += 128) {
    cctx.beginPath(); cctx.moveTo(i, S); cctx.lineTo(i + 64, S); cctx.lineTo(i + 64 + S, 0); cctx.lineTo(i + S, 0); cctx.fill();
  }
  hctx.fillStyle = '#808080'; hctx.fillRect(0, 0, S, S);
  const rnd = rng(1212);
  // wear
  for (let i = 0; i < 220; i++) {
    const x = rnd() * S, y = rnd() * S, r = 2 + rnd() * 14;
    cctx.fillStyle = `rgba(120,104,84,${0.12 + rnd() * 0.25})`;
    cctx.beginPath(); cctx.ellipse(x, y, r, r * 0.5, rnd() * 3, 0, Math.PI * 2); cctx.fill();
    hctx.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},128,0.12)`;
    hctx.beginPath(); hctx.arc(x, y, r * 0.6, 0, Math.PI * 2); hctx.fill();
  }
  for (let i = 0; i < 40; i++) {
    const x = rnd() * S, y = rnd() * S, len = 20 + rnd() * 80, a = rnd() * Math.PI;
    cctx.strokeStyle = 'rgba(40,36,32,0.3)'; cctx.lineWidth = 1 + rnd() * 2;
    cctx.beginPath(); cctx.moveTo(x, y); cctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); cctx.stroke();
  }
  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 1.5), { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Cargo crate face (512px)
// ---------------------------------------------------------------------------
export function makeCrate() {
  const S = 512;
  const color = mkCanvas(S), height = mkCanvas(S);
  fillNoise(color, height, S, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 3, 601);
    const n2 = fbm(u * 20, v * 20, 20, 2, 611);
    const t = clamp((n1 - 0.3) * 1.4);
    let r = lerp(196, 232, t), g = lerp(106, 136, t), b = lerp(44, 64, t);
    const gr = clamp((n2 - 0.56) * 2) * 0.2;
    r = lerp(r, 120, gr); g = lerp(g, 70, gr); b = lerp(b, 40, gr);
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.5 + (n1 - 0.5) * 0.1 + (n2 - 0.5) * 0.08);
  });
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  // frame
  cctx.strokeStyle = '#2c2a33'; cctx.lineWidth = 26; cctx.strokeRect(13, 13, S - 26, S - 26);
  cctx.strokeStyle = 'rgba(255,220,170,0.45)'; cctx.lineWidth = 5; cctx.strokeRect(34, 34, S - 68, S - 68);
  hctx.strokeStyle = 'rgba(0,0,0,0.65)'; hctx.lineWidth = 26; hctx.strokeRect(13, 13, S - 26, S - 26);
  // teal band
  cctx.fillStyle = '#3f9e8d'; cctx.fillRect(60, 300, S - 120, 74);
  cctx.fillStyle = '#2c2a33'; cctx.fillRect(60, 292, S - 120, 8); cctx.fillRect(60, 374, S - 120, 8);
  // text
  cctx.fillStyle = '#2c2a33'; cctx.textAlign = 'center';
  cctx.font = `800 150px ${FONT_D}`; cctx.fillText('MTA', S / 2, 230);
  cctx.font = `800 46px ${FONT_D}`; cctx.fillStyle = '#fdf6e6'; cctx.fillText('FRACHT', S / 2, 352);
  // arrows
  cctx.fillStyle = '#2c2a33';
  for (const ax of [120, 392]) {
    cctx.beginPath(); cctx.moveTo(ax, 430); cctx.lineTo(ax + 26, 462); cctx.lineTo(ax + 10, 462); cctx.lineTo(ax + 10, 486); cctx.lineTo(ax - 10, 486); cctx.lineTo(ax - 10, 462); cctx.lineTo(ax - 26, 462); cctx.fill();
  }
  // corner bolts
  for (const [bx, by] of [[44, 44], [S - 44, 44], [44, S - 44], [S - 44, S - 44]]) {
    cctx.fillStyle = '#2c2a33'; cctx.beginPath(); cctx.arc(bx, by, 12, 0, Math.PI * 2); cctx.fill();
    cctx.fillStyle = '#f5b51f'; cctx.beginPath(); cctx.arc(bx - 1, by - 1, 6, 0, Math.PI * 2); cctx.fill();
    hctx.fillStyle = 'rgba(255,255,255,0.7)'; hctx.beginPath(); hctx.arc(bx, by, 10, 0, Math.PI * 2); hctx.fill();
  }
  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 3.2), { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Gas giant planet (1024px)
// ---------------------------------------------------------------------------
export function makePlanet() {
  const S = 1024;
  const c = mkCanvas(S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const out = [0, 0, 0, 0];
  fillNoise(c, mkCanvas(S), S, (u, v, o) => {
    const warp = fbm(u * 3, v * 5, 3, 4, 701) - 0.5;
    const band = Math.sin((v * 9 + warp * 2.2) * Math.PI * 2) * 0.5 + 0.5;
    const fine = fbm(u * 6 + warp, v * 22, 6, 3, 711);
    const t = clamp(band * 0.7 + fine * 0.45);
    let r = lerp(150, 240, t), g = lerp(78, 190, t), b = lerp(48, 132, t);
    // storm
    const dx = (u - 0.64) * 2.2, dy = (v - 0.6) * 4.2;
    const st = Math.exp(-(dx * dx + dy * dy) * 9);
    r = lerp(r, 236, st * 0.55); g = lerp(g, 150, st * 0.55); b = lerp(b, 92, st * 0.55);
    // polar darkening
    const pole = smoothstep(0.32, 0.5, Math.abs(v - 0.5));
    r = lerp(r, 86, pole * 0.55); g = lerp(g, 52, pole * 0.55); b = lerp(b, 44, pole * 0.55);
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255); o[3] = 0.5;
  });
  return { map: tex(c, { repeat: false }) };
}

// ---------------------------------------------------------------------------
// Kiosk screen (512px, emissive)
// ---------------------------------------------------------------------------
export function makeScreen() {
  const S = 512;
  const c = mkCanvas(S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e1a2b'; ctx.fillRect(0, 0, S, S);
  // subtle scanlines
  ctx.fillStyle = 'rgba(120,200,255,0.05)';
  for (let y = 0; y < S; y += 6) ctx.fillRect(0, y, S, 2);
  // frame
  ctx.strokeStyle = '#3fb8a0'; ctx.lineWidth = 10; ctx.strokeRect(16, 16, S - 32, S - 32);
  // header
  ctx.fillStyle = '#f5b51f'; ctx.fillRect(34, 34, S - 68, 78);
  ctx.fillStyle = '#2c2a33'; ctx.font = `800 42px ${FONT_D}`; ctx.textBaseline = 'middle';
  ctx.fillText('VERSORGUNG', 52, 74);
  // rows
  const rows = [['SAUERSTOFF', 0.82, '#7fcbb9'], ['FRACHT', 0.46, '#f5b51f'], ['LASER', 0.67, '#f29cb8'], ['JETPACK', 0.55, '#e97f33']];
  rows.forEach(([label, val, col], i) => {
    const y = 150 + i * 62;
    ctx.fillStyle = '#cfe3f5'; ctx.font = `700 24px ${FONT_B}`; ctx.textAlign = 'left';
    ctx.fillText(label, 44, y);
    ctx.fillStyle = '#1d3350'; ctx.fillRect(44, y + 20, S - 88, 16);
    ctx.fillStyle = col; ctx.fillRect(44, y + 20, (S - 88) * val, 16);
  });
  // footer
  ctx.fillStyle = '#7cc576'; ctx.beginPath(); ctx.arc(62, 440, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfe3f5'; ctx.font = `800 30px ${FONT_D}`; ctx.fillText('BEREIT', 90, 442);
  ctx.fillStyle = '#f5b51f'; ctx.font = `800 30px ${FONT_D}`; ctx.textAlign = 'right'; ctx.fillText('MTA-01', S - 44, 442);
  return { map: tex(c, { repeat: false }) };
}

// ---------------------------------------------------------------------------
// Warm station window (512x256)
// ---------------------------------------------------------------------------
export function makeWindow() {
  const W = 512, H = 256;
  const c = mkCanvas(W, H);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffe2a8'); g.addColorStop(0.55, '#f6b25e'); g.addColorStop(1, '#c96f2e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // interior silhouettes
  ctx.fillStyle = 'rgba(70,40,26,0.55)';
  ctx.fillRect(40, 150, 90, 106); ctx.fillRect(150, 176, 70, 80); ctx.fillRect(360, 140, 110, 116);
  ctx.beginPath(); ctx.arc(300, 150, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.55)';
  ctx.fillRect(0, 0, W, 26);
  // mullions
  ctx.fillStyle = '#2c2a33';
  ctx.fillRect(W / 2 - 9, 0, 18, H); ctx.fillRect(0, 0, W, 14); ctx.fillRect(0, H - 14, W, 14); ctx.fillRect(0, 0, 14, H); ctx.fillRect(W - 14, 0, 14, H);
  return { map: tex(c, { repeat: false }) };
}

// ---------------------------------------------------------------------------
// Text / sign decals (transparent)
// ---------------------------------------------------------------------------
export function makeTextDecal({ w = 1024, h = 256, lines = [], bg = null, border = null, radius = 0 }) {
  const c = mkCanvas(w, h);
  const ctx = c.getContext('2d');
  if (bg) {
    ctx.fillStyle = bg;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(4, 4, w - 8, h - 8, radius); else ctx.rect(4, 4, w - 8, h - 8);
    ctx.fill();
    if (border) { ctx.strokeStyle = border; ctx.lineWidth = 10; ctx.stroke(); }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const l of lines) {
    ctx.fillStyle = l.color || '#2c2a33';
    ctx.font = `${l.weight || 800} ${l.size}px ${l.font || FONT_D}`;
    if (l.stroke) { ctx.strokeStyle = l.stroke; ctx.lineWidth = l.strokeW || 8; ctx.lineJoin = 'round'; ctx.strokeText(l.text, w / 2 + (l.dx || 0), l.y); }
    ctx.fillText(l.text, w / 2 + (l.dx || 0), l.y);
  }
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
