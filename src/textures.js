import {
  clamp, lerp, smoothstep, mkCanvas, fbm, fillNoise, normalFromHeight, wrapDraw, tex, rng, FONT_D, FONT_B,
} from './textures-util.js';
import {
  makeRocketHull, makeHazard, makeCrate, makePlanet, makeScreen, makeWindow, makeTextDecal, makeGlow, makeSun,
} from './textures-more.js';

// ---------------------------------------------------------------------------
// Procedural high-resolution textures. Everything is generated once at boot.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Ground: rust-ochre regolith with craters, pebbles and cracks (2048px)
// ---------------------------------------------------------------------------
function makeGround() {
  const B = 1024, S = 2048;
  const baseC = mkCanvas(B), baseH = mkCanvas(B);
  fillNoise(baseC, baseH, B, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 4, 11);
    const n2 = fbm(u * 12, v * 12, 12, 3, 23);
    const n3 = fbm(u * 48, v * 48, 48, 2, 37);
    const ridge = 1 - Math.abs(fbm(u * 6, v * 6, 6, 3, 51) * 2 - 1);
    const crack = smoothstep(0.9, 0.99, ridge);
    const t = clamp((n1 - 0.28) * 1.7);
    let r = lerp(98, 178, t), g = lerp(52, 96, t), b = lerp(32, 48, t);
    const l2 = clamp((n2 - 0.36) * 1.5);
    r = lerp(r, 216, l2 * 0.55); g = lerp(g, 152, l2 * 0.55); b = lerp(b, 92, l2 * 0.55);
    const grain = (n3 - 0.5) * 36;
    r += grain; g += grain * 0.8; b += grain * 0.6;
    r *= 1 - crack * 0.42; g *= 1 - crack * 0.42; b *= 1 - crack * 0.42;
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.5 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.35 + (n3 - 0.5) * 0.2 - crack * 0.32);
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
      g.addColorStop(0, light ? 'rgba(238,176,108,0.16)' : 'rgba(62,30,18,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }

  // craters
  for (let i = 0; i < 30; i++) {
    const x = rnd() * S, y = rnd() * S, r = 26 + Math.pow(rnd(), 2.2) * 190;
    wrapDraw(cctx, S, (ctx) => {
      const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
      g.addColorStop(0, 'rgba(34,16,9,0.5)');
      g.addColorStop(0.55, 'rgba(58,27,14,0.3)');
      g.addColorStop(0.78, 'rgba(255,206,150,0.3)');
      g.addColorStop(0.9, 'rgba(255,222,172,0.12)');
      g.addColorStop(1, 'rgba(255,222,172,0)');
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
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * S, y = rnd() * S, r = 1.5 + Math.pow(rnd(), 2) * 9;
    const light = rnd() > 0.5;
    const rot = rnd() * Math.PI;
    const ry = r * (0.55 + rnd() * 0.3);
    wrapDraw(cctx, S, (ctx) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = light ? 'rgba(236,186,128,0.5)' : 'rgba(52,26,15,0.5)';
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
  for (let i = 0; i < 16; i++) {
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
    wrapDraw(cctx, S, (ctx) => stroke(ctx, 'rgba(40,20,12,0.34)', 2.5));
    wrapDraw(hctx, S, (ctx) => stroke(ctx, 'rgba(0,0,0,0.4)', 3));
  }

  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 5.5), { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Asteroid rock (1024px) + crystal variant with emissive veins
// ---------------------------------------------------------------------------
function makeRock(crystal = false) {
  const S = 1024;
  const color = mkCanvas(S), height = mkCanvas(S);
  fillNoise(color, height, S, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 4, crystal ? 71 : 61);
    const n2 = fbm(u * 14, v * 14, 14, 3, 83);
    const n3 = fbm(u * 56, v * 56, 56, 2, 97);
    const ridge = 1 - Math.abs(fbm(u * 5, v * 5, 5, 3, 113) * 2 - 1);
    const crack = smoothstep(0.86, 0.99, ridge);
    let r, g, b;
    if (crystal) {
      const t = clamp((n1 - 0.3) * 1.6);
      r = lerp(62, 112, t); g = lerp(72, 128, t); b = lerp(86, 152, t);
    } else {
      const t = clamp((n1 - 0.28) * 1.6);
      r = lerp(104, 186, t); g = lerp(94, 166, t); b = lerp(84, 148, t);
    }
    const l2 = clamp((n2 - 0.38) * 1.5);
    r = lerp(r, crystal ? 156 : 226, l2 * 0.5); g = lerp(g, crystal ? 176 : 208, l2 * 0.5); b = lerp(b, crystal ? 196 : 186, l2 * 0.5);
    const grain = (n3 - 0.5) * 44;
    r += grain; g += grain; b += grain;
    r *= 1 - crack * 0.55; g *= 1 - crack * 0.55; b *= 1 - crack * 0.55;
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.5 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.4 + (n3 - 0.5) * 0.25 - crack * 0.45);
  });
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  const rnd = rng(crystal ? 991 : 553);
  // pits
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 16;
    wrapDraw(cctx, S, (ctx) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(18,14,12,0.5)'); g.addColorStop(0.75, 'rgba(18,14,12,0.2)'); g.addColorStop(1, 'rgba(255,240,220,0.12)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
    wrapDraw(hctx, S, (ctx) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  }
  // mineral flecks
  for (let i = 0; i < 260; i++) {
    const x = rnd() * S, y = rnd() * S, r = 1 + rnd() * 3.2;
    const col = crystal ? 'rgba(127,227,255,0.85)' : (rnd() > 0.72 ? 'rgba(244,190,90,0.8)' : 'rgba(210,214,220,0.65)');
    wrapDraw(cctx, S, (ctx) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
    wrapDraw(hctx, S, (ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  }
  let emissive = null;
  if (crystal) {
    emissive = mkCanvas(S);
    const ectx = emissive.getContext('2d');
    ectx.fillStyle = '#000'; ectx.fillRect(0, 0, S, S);
    for (let i = 0; i < 9; i++) {
      let x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI * 2;
      const pts = [[x, y]];
      const n = 8 + Math.floor(rnd() * 12);
      for (let k = 0; k < n; k++) {
        a += (rnd() - 0.5) * 1.1;
        x += Math.cos(a) * (18 + rnd() * 26);
        y += Math.sin(a) * (18 + rnd() * 26);
        pts.push([x, y]);
      }
      const draw = (ctx, style, w, blur, blurColor) => {
        ctx.save();
        ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.shadowBlur = blur; ctx.shadowColor = blurColor;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
        ctx.stroke();
        ctx.restore();
      };
      wrapDraw(ectx, S, (ctx) => { draw(ctx, 'rgba(70,200,255,0.55)', 9, 26, '#4fd0ff'); draw(ctx, 'rgba(190,245,255,0.95)', 2.6, 10, '#9fe9ff'); });
      wrapDraw(cctx, S, (ctx) => { draw(ctx, 'rgba(127,227,255,0.75)', 4, 14, '#7fe3ff'); draw(ctx, 'rgba(225,250,255,0.9)', 1.6, 4, '#bff2ff'); });
      wrapDraw(hctx, S, (ctx) => { draw(ctx, 'rgba(255,255,255,0.3)', 5, 0, 'transparent'); });
    }
  }
  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 6), { srgb: false }),
    emissiveMap: emissive ? tex(emissive) : null,
  };
}

// ---------------------------------------------------------------------------
// Station exterior hull panels (1024px, 2x2 panels per tile)
// ---------------------------------------------------------------------------
function makeHull() {
  const S = 1024;
  const color = mkCanvas(S), height = mkCanvas(S);
  fillNoise(color, height, S, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 3, 201);
    const n2 = fbm(u * 16, v * 16, 16, 3, 211);
    const streak = fbm(u * 24, v * 3, 24, 2, 223);
    const t = clamp((n1 - 0.3) * 1.4);
    let r = lerp(214, 236, t), g = lerp(207, 229, t), b = lerp(192, 214, t);
    const grime = clamp((streak - 0.52) * 2.2) * 0.22 + clamp((n2 - 0.55) * 2) * 0.12;
    r = lerp(r, 132, grime); g = lerp(g, 118, grime); b = lerp(b, 100, grime);
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.52 + (n1 - 0.5) * 0.1 + (n2 - 0.5) * 0.08);
  });
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  const rnd = rng(4242);
  const P = S / 2;

  // panel tints
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const x = px * P, y = py * P;
      const tone = (rnd() - 0.5) * 0.08;
      cctx.fillStyle = tone > 0 ? `rgba(255,252,240,${tone})` : `rgba(40,36,30,${-tone})`;
      cctx.fillRect(x, y, P, P);
      hctx.fillStyle = `rgba(255,255,255,${0.03 + rnd() * 0.04})`;
      hctx.fillRect(x, y, P, P);
    }
  }

  // yellow accent panel (top right) with worn paint
  cctx.save();
  cctx.fillStyle = 'rgba(245,181,31,0.92)';
  cctx.fillRect(P + 14, 14, P - 28, 150);
  cctx.fillStyle = 'rgba(44,42,51,0.9)';
  cctx.fillRect(P + 14, 164, P - 28, 10);
  cctx.restore();
  // hazard corner strip (bottom left)
  cctx.save();
  cctx.beginPath(); cctx.rect(14, S - P + 14, 190, 54); cctx.clip();
  for (let i = -60; i < 260; i += 36) {
    cctx.fillStyle = i % 72 === 0 ? '#f5b51f' : '#2c2a33';
    cctx.beginPath(); cctx.moveTo(14 + i, S - P + 68); cctx.lineTo(14 + i + 18, S - P + 68); cctx.lineTo(14 + i + 54, S - P + 14); cctx.lineTo(14 + i + 36, S - P + 14); cctx.fill();
  }
  cctx.restore();

  // sub seams
  const seam = (ctx, x1, y1, x2, y2, w, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'square';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  for (let i = 0; i < 6; i++) {
    const horiz = rnd() > 0.5;
    if (horiz) {
      const py = Math.floor(rnd() * 2) * P + 120 + rnd() * (P - 240);
      const px = Math.floor(rnd() * 2) * P;
      seam(cctx, px + 8, py, px + P - 8, py, 4, 'rgba(52,50,58,0.55)');
      seam(cctx, px + 8, py + 3, px + P - 8, py + 3, 2, 'rgba(255,250,236,0.5)');
      seam(hctx, px + 8, py, px + P - 8, py, 5, 'rgba(0,0,0,0.55)');
    } else {
      const px = Math.floor(rnd() * 2) * P + 120 + rnd() * (P - 240);
      const py = Math.floor(rnd() * 2) * P;
      seam(cctx, px, py + 8, px, py + P - 8, 4, 'rgba(52,50,58,0.55)');
      seam(cctx, px + 3, py + 8, px + 3, py + P - 8, 2, 'rgba(255,250,236,0.5)');
      seam(hctx, px, py + 8, px, py + P - 8, 5, 'rgba(0,0,0,0.55)');
    }
  }

  // main seams (tile edges + center)
  for (const p of [0, P]) {
    seam(cctx, p, 0, p, S, 12, '#34333b');
    seam(cctx, p + 7, 0, p + 7, S, 3, 'rgba(255,250,236,0.55)');
    seam(cctx, 0, p, S, p, 12, '#34333b');
    seam(cctx, 0, p + 7, S, p + 7, 3, 'rgba(255,250,236,0.55)');
    seam(hctx, p, 0, p, S, 14, 'rgba(0,0,0,0.7)');
    seam(hctx, 0, p, S, p, 14, 'rgba(0,0,0,0.7)');
  }

  // rivets
  const rivet = (x, y) => {
    for (const [ctx, fill, hi] of [[cctx, '#4a4852', 'rgba(255,250,236,0.75)'], [hctx, 'rgba(255,255,255,0.75)', null]]) {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill();
      if (hi) { ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(x - 1.8, y - 1.8, 2.2, 0, Math.PI * 2); ctx.fill(); }
    }
  };
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const x0 = px * P, y0 = py * P;
      for (let k = 44; k < P - 20; k += 74) {
        rivet(x0 + k, y0 + 34); rivet(x0 + k, y0 + P - 34);
        rivet(x0 + 34, y0 + k); rivet(x0 + P - 34, y0 + k);
      }
    }
  }

  // stencil labels
  cctx.save();
  cctx.fillStyle = 'rgba(44,42,51,0.82)';
  cctx.font = `800 92px ${FONT_D}`;
  cctx.textBaseline = 'alphabetic';
  cctx.fillText('MTA-01', 46, P - 62);
  cctx.font = `800 40px ${FONT_D}`;
  cctx.fillStyle = 'rgba(44,42,51,0.62)';
  cctx.fillText('SEKTOR 7', P + 48, S - 58);
  cctx.font = `700 34px ${FONT_B}`;
  cctx.fillText('A-04', P + 44, P + 250);
  cctx.fillText('LUFT', 52, P + 250);
  cctx.restore();

  // scratches & grime streaks
  for (let i = 0; i < 70; i++) {
    const x = rnd() * S, y = rnd() * S, len = 20 + rnd() * 90, a = (rnd() - 0.5) * 0.5;
    cctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,252,240,0.35)' : 'rgba(60,52,44,0.22)';
    cctx.lineWidth = 1 + rnd() * 1.6;
    cctx.beginPath(); cctx.moveTo(x, y); cctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); cctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S, y = rnd() * S, len = 60 + rnd() * 180;
    const g = cctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, 'rgba(74,58,42,0.22)'); g.addColorStop(1, 'rgba(74,58,42,0)');
    cctx.fillStyle = g; cctx.fillRect(x, y, 5 + rnd() * 12, len);
  }

  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 3.6), { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Station interior floor: steel plates with diamond tread (1024px)
// ---------------------------------------------------------------------------
function makeFloor() {
  const S = 1024;
  const color = mkCanvas(S), height = mkCanvas(S);
  fillNoise(color, height, S, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 3, 301);
    const n2 = fbm(u * 20, v * 20, 20, 3, 311);
    const t = clamp((n1 - 0.3) * 1.5);
    let r = lerp(48, 74, t), g = lerp(52, 80, t), b = lerp(58, 88, t);
    const sp = clamp((n2 - 0.56) * 2.4) * 0.35;
    r = lerp(r, 128, sp); g = lerp(g, 126, sp); b = lerp(b, 120, sp);
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.5 + (n1 - 0.5) * 0.12 + (n2 - 0.5) * 0.1);
  });
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  const rnd = rng(8181);
  const P = S / 2;

  // diamond tread plates
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const x0 = px * P, y0 = py * P;
      for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
          const cx = x0 + 34 + col * 52 + (row % 2) * 26;
          const cy = y0 + 34 + row * 52;
          if (cx > x0 + P - 22) continue;
          const ang = ((row + col) % 2 === 0 ? 1 : -1) * Math.PI / 4;
          for (const [ctx, fill] of [[cctx, 'rgba(150,158,168,0.5)'], [hctx, 'rgba(255,255,255,0.62)']]) {
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
            ctx.fillStyle = fill;
            ctx.beginPath(); ctx.ellipse(0, 0, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
          cctx.save(); cctx.translate(cx + 2, cy + 3); cctx.rotate(ang);
          cctx.fillStyle = 'rgba(12,14,18,0.45)';
          cctx.beginPath(); cctx.ellipse(0, 0, 15, 5.5, 0, 0, Math.PI * 2); cctx.fill();
          cctx.restore();
        }
      }
    }
  }

  // plate seams
  for (const p of [0, P]) {
    for (const [ctx, col, w] of [[cctx, '#15171b', 14], [hctx, 'rgba(0,0,0,0.85)', 16]]) {
      ctx.fillStyle = col;
      ctx.fillRect(p - w / 2, 0, w, S);
      ctx.fillRect(0, p - w / 2, S, w);
    }
    cctx.fillStyle = 'rgba(190,198,208,0.35)';
    cctx.fillRect(p + 8, 0, 3, S); cctx.fillRect(0, p + 8, S, 3);
  }

  // bolts
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const x0 = px * P, y0 = py * P;
      for (const [bx, by] of [[30, 30], [P - 30, 30], [30, P - 30], [P - 30, P - 30]]) {
        cctx.fillStyle = '#1c1e23'; cctx.beginPath(); cctx.arc(x0 + bx, y0 + by, 11, 0, Math.PI * 2); cctx.fill();
        cctx.fillStyle = '#7d8590'; cctx.beginPath(); cctx.arc(x0 + bx - 1, y0 + by - 1, 7, 0, Math.PI * 2); cctx.fill();
        cctx.fillStyle = '#2c2f36'; cctx.beginPath(); cctx.arc(x0 + bx, y0 + by, 3, 0, Math.PI * 2); cctx.fill();
        hctx.fillStyle = 'rgba(255,255,255,0.7)'; hctx.beginPath(); hctx.arc(x0 + bx, y0 + by, 9, 0, Math.PI * 2); hctx.fill();
      }
    }
  }

  // scuffs
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S, y = rnd() * S, len = 14 + rnd() * 70, a = rnd() * Math.PI;
    cctx.strokeStyle = rnd() > 0.5 ? 'rgba(200,206,214,0.16)' : 'rgba(8,10,14,0.28)';
    cctx.lineWidth = 1 + rnd() * 2;
    cctx.beginPath(); cctx.moveTo(x, y); cctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); cctx.stroke();
  }

  // roughness map
  const rough = mkCanvas(S);
  const rctx = rough.getContext('2d');
  rctx.fillStyle = '#8c8c8c'; rctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * S, y = rnd() * S, r = 30 + rnd() * 120;
    const g = rctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(210,210,210,0.5)' : 'rgba(90,90,90,0.5)');
    g.addColorStop(1, 'rgba(140,140,140,0)');
    rctx.fillStyle = g; rctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 4.2), { srgb: false }),
    roughnessMap: tex(rough, { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Station interior walls: warm panels, vents, teal stripe (1024px)
// ---------------------------------------------------------------------------
function makeWallInterior() {
  const S = 1024;
  const color = mkCanvas(S), height = mkCanvas(S);
  fillNoise(color, height, S, (u, v, o) => {
    const n1 = fbm(u * 4, v * 4, 4, 3, 401);
    const n2 = fbm(u * 18, v * 18, 18, 3, 411);
    const t = clamp((n1 - 0.3) * 1.4);
    let r = lerp(206, 232, t), g = lerp(198, 222, t), b = lerp(180, 204, t);
    const grime = clamp((n2 - 0.58) * 2.2) * 0.16;
    r = lerp(r, 140, grime); g = lerp(g, 128, grime); b = lerp(b, 110, grime);
    o[0] = clamp(r, 0, 255); o[1] = clamp(g, 0, 255); o[2] = clamp(b, 0, 255);
    o[3] = clamp(0.52 + (n1 - 0.5) * 0.08 + (n2 - 0.5) * 0.06);
  });
  const cctx = color.getContext('2d'), hctx = height.getContext('2d');
  const P = S / 2;

  // teal stripe across top
  cctx.fillStyle = '#4fb3a0'; cctx.fillRect(0, 54, S, 26);
  cctx.fillStyle = 'rgba(44,42,51,0.85)'; cctx.fillRect(0, 80, S, 6); cctx.fillRect(0, 48, S, 6);

  // seams
  for (const p of [0, P]) {
    for (const [ctx, col, w] of [[cctx, '#3a3840', 10], [hctx, 'rgba(0,0,0,0.7)', 12]]) {
      ctx.fillStyle = col;
      ctx.fillRect(p - w / 2, 0, w, S);
      ctx.fillRect(0, p - w / 2, S, w);
    }
    cctx.fillStyle = 'rgba(255,250,238,0.5)';
    cctx.fillRect(p + 6, 0, 3, S); cctx.fillRect(0, p + 6, S, 3);
  }

  // rivets
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const x0 = px * P, y0 = py * P;
      for (let k = 40; k < P - 20; k += 88) {
        for (const [rx, ry] of [[x0 + k, y0 + 28], [x0 + k, y0 + P - 28], [x0 + 28, y0 + k], [x0 + P - 28, y0 + k]]) {
          cctx.fillStyle = '#55525c'; cctx.beginPath(); cctx.arc(rx, ry, 5.5, 0, Math.PI * 2); cctx.fill();
          cctx.fillStyle = 'rgba(255,250,238,0.7)'; cctx.beginPath(); cctx.arc(rx - 1.5, ry - 1.5, 2, 0, Math.PI * 2); cctx.fill();
          hctx.fillStyle = 'rgba(255,255,255,0.6)'; hctx.beginPath(); hctx.arc(rx, ry, 5.5, 0, Math.PI * 2); hctx.fill();
        }
      }
    }
  }

  // vent grille on bottom-right panel
  const vx = P + 110, vy = P + 130, vw = P - 220, vh = 190;
  cctx.fillStyle = '#2e2d35'; cctx.fillRect(vx, vy, vw, vh);
  hctx.fillStyle = 'rgba(0,0,0,0.6)'; hctx.fillRect(vx, vy, vw, vh);
  for (let i = 0; i < 7; i++) {
    const sy = vy + 18 + i * 24;
    cctx.fillStyle = '#8d8a94'; cctx.fillRect(vx + 16, sy, vw - 32, 9);
    cctx.fillStyle = '#17161c'; cctx.fillRect(vx + 16, sy + 9, vw - 32, 7);
    hctx.fillStyle = 'rgba(255,255,255,0.35)'; hctx.fillRect(vx + 16, sy, vw - 32, 9);
  }

  // labels
  cctx.fillStyle = 'rgba(44,42,51,0.7)';
  cctx.font = `800 44px ${FONT_D}`;
  cctx.fillText('S-01', 44, P - 48);
  cctx.font = `700 30px ${FONT_B}`;
  cctx.fillText('MTA · LUFTKONTROLLE', P + 44, P + 70);
  cctx.fillText('SEKTOR 7', 44, S - 44);

  return {
    map: tex(color),
    normalMap: tex(normalFromHeight(height, 3.2), { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export async function generateTextures(onProgress = () => {}) {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const out = {};
  const steps = [
    ['ground', () => makeGround()],
    ['rock', () => makeRock(false)],
    ['rockCrystal', () => makeRock(true)],
    ['hull', () => makeHull()],
    ['floor', () => makeFloor()],
    ['wallInterior', () => makeWallInterior()],
    ['rocketHull', () => makeRocketHull()],
    ['hazard', () => makeHazard()],
    ['crate', () => makeCrate()],
    ['planet', () => makePlanet()],
    ['screen', () => makeScreen()],
    ['window', () => makeWindow()],
    ['glow', () => ({ map: makeGlow() })],
    ['sun', () => ({ map: makeSun() })],
  ];
  for (let i = 0; i < steps.length; i++) {
    const [name, fn] = steps[i];
    onProgress(i / (steps.length + 1), `Backe Texturen … ${name}`);
    await tick();
    out[name] = fn();
  }
  onProgress(0.92, 'Zeichne Schilder …');
  await tick();
  out.decals = {
    mta: makeTextDecal({ w: 1024, h: 256, lines: [
      { text: 'MTA-01', size: 168, y: 108, color: '#2c2a33' },
      { text: 'ORBITALVERSORGUNG · SEKTOR 7', size: 40, y: 214, color: '#2c2a33', font: FONT_B, weight: 800 },
    ] }),
    air: makeTextDecal({ w: 768, h: 192, bg: '#fdf6e6', border: '#2c2a33', radius: 22, lines: [
      { text: 'LUFTKONTROLLE', size: 86, y: 100, color: '#2c2a33' },
    ] }),
    terminal: makeTextDecal({ w: 768, h: 192, bg: '#f5b51f', border: '#2c2a33', radius: 22, lines: [
      { text: 'VERSORGUNG', size: 92, y: 100, color: '#2c2a33' },
    ] }),
    cargo: makeTextDecal({ w: 768, h: 192, bg: '#fdf6e6', border: '#2c2a33', radius: 22, lines: [
      { text: 'FRACHT · CARGO-07', size: 72, y: 100, color: '#2c2a33' },
    ] }),
    o2: makeTextDecal({ w: 512, h: 512, bg: '#7fcbb9', border: '#2c2a33', radius: 256, lines: [
      { text: 'O₂', size: 250, y: 240, color: '#2c2a33' },
      { text: 'TANK', size: 72, y: 400, color: '#2c2a33' },
    ] }),
    exit: makeTextDecal({ w: 768, h: 192, bg: '#fdf6e6', border: '#2c2a33', radius: 22, lines: [
      { text: 'AUSGANG  →', size: 86, y: 100, color: '#2c2a33' },
    ] }),
    rocket: makeTextDecal({ w: 1024, h: 256, lines: [
      { text: 'HANDELSRAKETE', size: 128, y: 108, color: '#2c2a33' },
      { text: 'FRACHT ANLIEFERN · CREDITS KASSIEREN', size: 38, y: 212, color: '#2c2a33', font: FONT_B, weight: 800 },
    ] }),
  };
  onProgress(1, 'Startklar');
  return out;
}
