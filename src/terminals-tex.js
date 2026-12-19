import * as THREE from 'three';

// Canvas-drawn textures for the station terminals and their trade window.
export const FONT_D = '"Baloo 2", "Nunito", Arial, sans-serif';
export const FONT_B = '"Nunito", Arial, sans-serif';

function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawIcon(g, type, cx, cy, s, color, bg) {
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.fillStyle = color;
  g.strokeStyle = color;
  if (type === 'gear') {
    for (let i = 0; i < 8; i++) {
      g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-0.17, -1.02, 0.34, 0.34); g.restore();
    }
    g.beginPath(); g.arc(0, 0, 0.74, 0, Math.PI * 2); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(0, 0, 0.33, 0, Math.PI * 2); g.fill();
  } else if (type === 'rocket') {
    g.save(); g.rotate(0.6);
    g.beginPath();
    g.moveTo(-0.28, 0.55); g.quadraticCurveTo(-0.36, -0.45, 0, -1.0);
    g.quadraticCurveTo(0.36, -0.45, 0.28, 0.55); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-0.28, 0.22); g.lineTo(-0.68, 0.72); g.lineTo(-0.28, 0.62); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0.28, 0.22); g.lineTo(0.68, 0.72); g.lineTo(0.28, 0.62); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath(); g.moveTo(-0.15, 0.58); g.lineTo(0, 1.12); g.lineTo(0.15, 0.58); g.closePath(); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(0, -0.26, 0.14, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (type === 'crate') {
    roundRect(g, -0.82, -0.7, 1.64, 1.4, 0.12); g.fill();
    g.strokeStyle = bg; g.lineWidth = 0.1;
    g.beginPath(); g.moveTo(-0.82, -0.18); g.lineTo(0.82, -0.18); g.moveTo(-0.82, 0.3); g.lineTo(0.82, 0.3);
    g.moveTo(-0.28, -0.7); g.lineTo(-0.28, 0.7); g.moveTo(0.28, -0.7); g.lineTo(0.28, 0.7); g.stroke();
    g.fillStyle = color; roundRect(g, -0.22, -0.16, 0.44, 0.3, 0.05); g.fill();
    g.strokeStyle = color; g.lineWidth = 0.12;
    g.beginPath(); g.moveTo(-0.3, -0.7); g.lineTo(-0.3, -0.92); g.lineTo(0.3, -0.92); g.lineTo(0.3, -0.7); g.stroke();
  } else if (type === 'helmet') {
    g.beginPath(); g.arc(0, 0.06, 0.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = bg; roundRect(g, -0.5, -0.22, 1.0, 0.5, 0.22); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(-0.18, -0.02, 0.1, 0, Math.PI * 2); g.fill();
    g.fillStyle = color; roundRect(g, -0.5, 0.82, 1.0, 0.22, 0.08); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(0.68, 0.2, 0.13, 0, Math.PI * 2); g.fill();
  } else if (type === 'station') {
    roundRect(g, -0.28, -0.36, 0.56, 1.0, 0.16); g.fill();
    for (const sx of [-1, 1]) {
      roundRect(g, sx > 0 ? 0.34 : -1.0, -0.2, 0.66, 0.7, 0.06); g.fill();
      g.strokeStyle = bg; g.lineWidth = 0.07;
      g.beginPath();
      g.moveTo(sx > 0 ? 0.56 : -0.78, -0.18); g.lineTo(sx > 0 ? 0.56 : -0.78, 0.48);
      g.moveTo(sx > 0 ? 0.78 : -0.56, -0.18); g.lineTo(sx > 0 ? 0.78 : -0.56, 0.48);
      g.moveTo(sx > 0 ? 0.35 : -0.99, 0.14); g.lineTo(sx > 0 ? 0.99 : -0.35, 0.14);
      g.stroke();
    }
    g.fillStyle = color; g.beginPath(); g.moveTo(0, -0.38); g.lineTo(0, -0.92); g.stroke();
    g.beginPath(); g.arc(0, -0.94, 0.1, 0, Math.PI * 2); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(0, 0.02, 0.13, 0, Math.PI * 2); g.fill();
    g.fillStyle = color; roundRect(g, -0.2, 0.42, 0.4, 0.16, 0.05); g.fill();
  } else if (type === 'tools') {
    // crossed wrench + screwdriver
    g.save(); g.rotate(-0.62);
    roundRect(g, -0.1, -0.3, 0.2, 1.15, 0.08); g.fill();
    g.beginPath(); g.arc(0, -0.5, 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(0.1, -0.62, 0.2, 0, Math.PI * 2); g.fill();
    g.restore();
    g.save(); g.rotate(0.66);
    g.fillStyle = color; roundRect(g, -0.14, 0.02, 0.28, 0.64, 0.1); g.fill();
    roundRect(g, -0.045, -0.86, 0.09, 0.92, 0.04); g.fill();
    g.beginPath(); g.moveTo(-0.09, -0.86); g.lineTo(0.09, -0.86); g.lineTo(0, -1.05); g.closePath(); g.fill();
    g.restore();
  }
  g.restore();
}

export function signTex(title, sub, accent, icon) {
  const w = 1024, h = 192;
  return canvasTex(w, h, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1c232e'); bg.addColorStop(0.5, '#11161e'); bg.addColorStop(1, '#0a0e14');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = accent; g.fillRect(7, h - 20, w - 14, 12);
    g.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(g, 26, 24, h - 48, h - 48, 16); g.fill();
    g.strokeStyle = accent; g.lineWidth = 3; roundRect(g, 26, 24, h - 48, h - 48, 16); g.stroke();
    drawIcon(g, icon, 26 + (h - 48) / 2 - 3, h / 2 - 8, (h - 48) * 0.3, accent, '#10151d');
    const tx = 26 + h - 48 + 26, maxW = w - tx - 24;
    g.textAlign = 'left'; g.textBaseline = 'middle';
    let fs = Math.round(h * 0.36);
    g.font = `800 ${fs}px ${FONT_D}`;
    while (fs > 18 && g.measureText(title).width > maxW) { fs -= 2; g.font = `800 ${fs}px ${FONT_D}`; }
    g.fillStyle = '#f4f8ff'; g.fillText(title, tx, h * 0.41);
    g.font = `700 22px ${FONT_B}`; g.fillStyle = accent;
    g.fillText(sub, tx + 2, h * 0.75);
  });
}

export function panelScreen(kind, accent) {
  const w = 768, h = 432;
  return canvasTex(w, h, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b1724'); bg.addColorStop(0.55, '#0c1d2d'); bg.addColorStop(1, '#07111b');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,200,255,0.035)';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
    g.strokeStyle = accent; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = accent; g.fillRect(8, 8, w - 16, 62);
    g.fillStyle = '#0a1018'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `800 34px ${FONT_D}`;
    const titles = { handel: 'HANDELSTERMINAL', lander: 'LANDER-SERVICE', werkzeuge: 'WERKSTATT', anzug: 'ANZUG' };
    g.fillText(titles[kind] || 'TERMINAL', 30, 40);
    g.textAlign = 'right'; g.font = `700 22px ${FONT_B}`;
    const rights = { handel: 'FRACHT · VERKAUF', lander: 'FRACHTRAUM & UMBAU', werkzeuge: 'WERKZEUGE & BOHRER', anzug: 'TANK · JETPACK' };
    g.fillText(rights[kind] || '', w - 28, 41);
    g.textAlign = 'left';
    const line = (x, y, ww, col = 'rgba(140,200,240,0.25)') => { g.fillStyle = col; g.fillRect(x, y, ww, 2); };
    const bar = (x, y, ww, hh, frac, col) => {
      g.fillStyle = 'rgba(120,170,200,0.2)'; roundRect(g, x, y, ww, hh, hh / 2); g.fill();
      g.fillStyle = col; roundRect(g, x, y, Math.max(hh, ww * Math.max(0.02, frac)), hh, hh / 2); g.fill();
    };
    if (kind === 'handel') {
      g.fillStyle = '#8fd4f2'; g.font = `700 22px ${FONT_B}`; g.fillText('LADUNG', 34, 104);
      const rows = [['#bfe6ff', 0.72], ['#ffc94a', 0.5], ['#5fa8ff', 0.62], ['#b3ada3', 0.85], ['#ff9448', 0.35]];
      for (let i = 0; i < rows.length; i++) {
        const y = 136 + i * 38;
        g.fillStyle = rows[i][0]; roundRect(g, 34, y, 24, 24, 6); g.fill();
        g.fillStyle = 'rgba(200,225,245,0.7)'; roundRect(g, 70, y + 6, 120, 12, 6); g.fill();
        bar(206, y + 5, 210, 14, rows[i][1], rows[i][0]);
      }
      // Earth + trajectory
      const ex = 604, ey = 240, er = 92;
      const eg = g.createRadialGradient(ex - 28, ey - 30, 8, ex, ey, er);
      eg.addColorStop(0, '#8fd8ff'); eg.addColorStop(0.45, '#2f7fd0'); eg.addColorStop(1, '#0b2a5a');
      g.fillStyle = eg; g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.fill();
      g.save(); g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.clip();
      g.fillStyle = 'rgba(92,168,96,0.85)';
      g.beginPath(); g.ellipse(ex - 22, ey - 18, 34, 22, 0.4, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(ex + 26, ey + 28, 30, 20, -0.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.62)';
      g.beginPath(); g.ellipse(ex - 10, ey + 26, 44, 9, 0.2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(ex + 22, ey - 36, 30, 7, -0.2, 0, Math.PI * 2); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(120,210,255,0.5)'; g.lineWidth = 4; g.beginPath(); g.arc(ex, ey, er + 8, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = accent; g.lineWidth = 4; g.setLineDash([10, 12]);
      g.beginPath(); g.moveTo(120, 372); g.quadraticCurveTo(300, 250, 512, 214); g.stroke(); g.setLineDash([]);
      g.save(); g.translate(150, 352); g.rotate(-0.55);
      drawIcon(g, 'rocket', 0, 0, 30, '#f4f8ff', '#0c1c2b');
      g.restore();
      g.fillStyle = '#ffcf8a'; g.font = `800 24px ${FONT_D}`;
      g.fillText('KURS ERDE · SOFORTVERKAUF', 34, 400);
    } else if (kind === 'lander') {
      g.fillStyle = '#8fd4f2'; g.font = `700 22px ${FONT_B}`; g.fillText('FRACHTRAUM', 34, 104);
      g.fillStyle = '#f4fbff'; g.font = `800 58px ${FONT_D}`; g.fillText('46,4 kg', 34, 162);
      bar(34, 208, 300, 18, 0.62, accent);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i < 1 ? accent : 'rgba(130,180,210,0.3)';
        roundRect(g, 34 + i * 46, 244, 34, 14, 6); g.fill();
      }
      const tiles = [['VERDICHTER', '+8 % ERLÖS'], ['SICHERUNGSNETZ', '−5 % VERLUST']];
      for (let i = 0; i < tiles.length; i++) {
        const x = 388, y = 96 + i * 104;
        g.fillStyle = 'rgba(255,255,255,0.05)'; roundRect(g, x, y, 336, 84, 14); g.fill();
        g.strokeStyle = 'rgba(140,230,170,0.5)'; g.lineWidth = 2; roundRect(g, x, y, 336, 84, 14); g.stroke();
        g.fillStyle = '#bfe9cf'; g.font = `700 20px ${FONT_B}`; g.fillText(tiles[i][0], x + 20, y + 28);
        g.fillStyle = '#f4fbff'; g.font = `800 30px ${FONT_D}`; g.fillText(tiles[i][1], x + 20, y + 60);
      }
      g.fillStyle = accent; roundRect(g, 34, 330, 320, 54, 14); g.fill();
      g.fillStyle = '#0a1018'; g.font = `800 26px ${FONT_D}`; g.fillText('LANDER BEREIT', 54, 358);
      g.fillStyle = '#8fd4f2'; g.font = `700 20px ${FONT_B}`; g.fillText('SERVICE · UMBau · LAGER', 388, 330);
      line(388, 348, 336);
      g.fillStyle = 'rgba(200,225,245,0.7)'; g.font = `600 19px ${FONT_B}`;
      g.fillText('Frachtkapseln sichern · Preis pro kg', 388, 378);
      g.fillText('steigt mit dem Verdichter.', 388, 404);
    } else if (kind === 'werkzeuge') {
      g.fillStyle = '#8fd4f2'; g.font = `700 22px ${FONT_B}`; g.fillText('WERKZEUGE', 34, 104);
      const tools = ['pickaxe', 'sledge', 'drill', 'laser', 'plasma', 'swarm'];
      for (let i = 0; i < 6; i++) {
        const x = 34 + (i % 3) * 116, y = 128 + Math.floor(i / 3) * 112;
        g.fillStyle = 'rgba(255,255,255,0.05)'; roundRect(g, x, y, 100, 96, 12); g.fill();
        g.strokeStyle = i < 3 ? 'rgba(255,177,74,0.6)' : 'rgba(130,180,210,0.28)'; g.lineWidth = 2; roundRect(g, x, y, 100, 96, 12); g.stroke();
        g.fillStyle = i < 3 ? '#ffcf8a' : 'rgba(160,195,220,0.45)';
        if (i === 0 || i === 1) { roundRect(g, x + 44, y + 24, 10, 52, 4); g.fill(); roundRect(g, x + 24, y + 22, 52, 12, 5); g.fill(); }
        else if (i === 2) { roundRect(g, x + 28, y + 30, 44, 28, 8); g.fill(); roundRect(g, x + 70, y + 38, 18, 12, 4); g.fill(); }
        else if (i === 3 || i === 4) { roundRect(g, x + 26, y + 34, 48, 20, 8); g.fill(); g.fillStyle = i === 4 ? '#ff7ad0' : '#8fe6ff'; roundRect(g, x + 68, y + 41, 16, 6, 3); g.fill(); }
        else { for (let k = 0; k < 3; k++) roundRect(g, x + 32 + k * 13, y + 30, 9, 36, 4), g.fill(); }
        g.fillStyle = i < 3 ? '#ffd9a8' : 'rgba(150,185,210,0.5)';
        roundRect(g, x + 18, y + 76, i < 3 ? 64 : 34, 8, 4); g.fill();
      }
      g.fillStyle = '#8fd4f2'; g.font = `700 22px ${FONT_B}`; g.fillText('VERBESSERUNGEN', 416, 104);
      const ups = [['SCHLAGKRAFT', 0.7], ['TEMPO', 0.55], ['REICHWEITE', 0.4]];
      for (let i = 0; i < 3; i++) {
        const y = 144 + i * 62;
        g.fillStyle = '#cfe4f5'; g.font = `700 20px ${FONT_B}`; g.fillText(ups[i][0], 416, y);
        bar(416, y + 16, 300, 16, ups[i][1], accent);
      }
      g.fillStyle = '#ffcf8a'; g.font = `800 28px ${FONT_D}`; g.fillText('BOHRER · LASER · PLASMA', 416, 350);
      g.fillStyle = 'rgba(200,225,245,0.65)'; g.font = `600 19px ${FONT_B}`; g.fillText('Mehr Schlagkraft, Tempo und Reichweite', 416, 382);
    } else if (kind === 'anzug') {
      g.fillStyle = '#8fd4f2'; g.font = `700 22px ${FONT_B}`; g.fillText('LEBENSERHALTUNG', 34, 104);
      // helmet silhouette
      g.fillStyle = 'rgba(205,184,255,0.9)'; g.beginPath(); g.arc(130, 204, 64, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0c1c2b'; roundRect(g, 84, 180, 92, 44, 20); g.fill();
      g.fillStyle = '#8fe6ff'; roundRect(g, 96, 190, 34, 8, 4); g.fill();
      g.fillStyle = 'rgba(205,184,255,0.9)'; roundRect(g, 82, 270, 96, 18, 8); g.fill();
      g.fillStyle = '#cfe4f5'; g.font = `700 20px ${FONT_B}`; g.fillText('O₂-TANK', 250, 158);
      bar(250, 174, 170, 16, 0.8, '#8fe6ff');
      g.fillText('JETPACK', 250, 222);
      bar(250, 238, 170, 16, 0.64, accent);
      g.fillText('MAGNETSTIEFEL', 250, 286);
      bar(250, 302, 170, 16, 0.5, '#ffcf8a');
      g.fillStyle = '#8fd4f2'; g.font = `700 22px ${FONT_B}`; g.fillText('MODULE', 484, 104);
      const mods = ['Sauerstofftank', 'Sauerstofffilter', 'Anzugmotor', 'Jetpack-Düsen', 'Magnetstiefel'];
      for (let i = 0; i < mods.length; i++) {
        const y = 124 + i * 48;
        g.fillStyle = 'rgba(255,255,255,0.05)'; roundRect(g, 484, y, 250, 38, 10); g.fill();
        g.fillStyle = 'rgba(205,184,255,0.9)'; g.beginPath(); g.arc(506, y + 19, 7, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#dbe8f5'; g.font = `700 19px ${FONT_B}`; g.fillText(mods[i], 524, y + 20);
      }
      g.fillStyle = accent; roundRect(g, 34, 350, 250, 46, 12); g.fill();
      g.fillStyle = '#0a1018'; g.font = `800 24px ${FONT_D}`; g.fillText('ANZUG ONLINE', 54, 374);
    }
  });
}

export function bayTex(kind, accent) {
  // patterned wall panel for each booth (subtle ribs + accent seams + bolts)
  const w = 512, h = 768;
  return canvasTex(w, h, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    const tones = {
      handel: ['#2b3442', '#1a212c'], lander: ['#2f4038', '#182420'],
      werkzeuge: ['#3b3530', '#211d19'], anzug: ['#3c3852', '#1e1b2e'],
    };
    const tone = tones[kind] || tones.handel;
    bg.addColorStop(0, tone[0]); bg.addColorStop(1, tone[1]);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // panel seams
    g.strokeStyle = 'rgba(0,0,0,0.42)'; g.lineWidth = 4;
    for (let x = 0; x <= w; x += w / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += h / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // raised panel highlights
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2;
    for (let x = 0; x <= w; x += w / 4) { g.beginPath(); g.moveTo(x + 4, 0); g.lineTo(x + 4, h); g.stroke(); }
    // accent chevrons near the bottom
    g.fillStyle = accent; g.globalAlpha = 0.85;
    for (let i = -1; i < 6; i++) {
      g.beginPath(); g.moveTo(i * 96, h - 150); g.lineTo(i * 96 + 44, h - 150); g.lineTo(i * 96 + 74, h - 104); g.lineTo(i * 96 + 30, h - 104); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(10,14,20,0.85)'; g.fillRect(0, 0, w, 56);
    g.fillStyle = accent; g.fillRect(0, 56, w, 8);
    // bolts
    g.fillStyle = 'rgba(200,215,235,0.28)';
    for (let x = 24; x < w; x += w / 4) for (let y = 86; y < h; y += h / 6) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
    // brushed scratches
    g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const y = (i * 197) % h, x = (i * 83) % w;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + (i % 5) * 14, y + (i % 3) - 1); g.stroke();
    }
  });
}

export const BACKDROP_W = 1024, BACKDROP_H = 512;
// Earth layout inside the orbit window (fractions of the canvas) and how far
// it drifts left/right (ax) and up/down (ay) while the station orbits.
export const TRADE_EARTH = { fx: 0.755, fy: 0.4, fr: 0.275, ax: 0.07, ay: 0.115 };

export function drawTradeBackdrop(g, w, h, drift = { x: 0, y: 0 }) {
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#03060e'); bg.addColorStop(0.55, '#071120'); bg.addColorStop(1, '#040a15');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // stars
  let s = 9127;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 220; i++) {
    const x = rnd() * w, y = rnd() * h, r = 0.5 + rnd() * 1.7;
    const a = 0.35 + rnd() * 0.65;
    g.fillStyle = `rgba(${210 + Math.floor(rnd() * 45)},${220 + Math.floor(rnd() * 35)},255,${a})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // faint nebula
  const ng = g.createRadialGradient(280, 160, 10, 280, 160, 320);
  ng.addColorStop(0, 'rgba(70,80,180,0.18)'); ng.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ng; g.fillRect(0, 0, w, h);
  // sun flare
  const sf = g.createRadialGradient(930, 70, 2, 930, 70, 120);
  sf.addColorStop(0, 'rgba(255,246,220,0.95)'); sf.addColorStop(0.18, 'rgba(255,214,150,0.45)'); sf.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = sf; g.fillRect(760, 0, 264, 240);

  // Earth (upper right) drifts across the window as NA-1 orbits the asteroid
  const ex = w * TRADE_EARTH.fx + drift.x * w * TRADE_EARTH.ax;
  const ey = h * TRADE_EARTH.fy + drift.y * h * TRADE_EARTH.ay;
  const er = h * TRADE_EARTH.fr;
  const glow = g.createRadialGradient(ex, ey, er * 0.85, ex, ey, er * 1.5);
  glow.addColorStop(0, 'rgba(80,160,255,0.55)'); glow.addColorStop(1, 'rgba(60,130,255,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(ex, ey, er * 1.5, 0, Math.PI * 2); g.fill();
  const eg = g.createRadialGradient(ex - er * 0.35, ey - er * 0.38, er * 0.05, ex, ey, er);
  eg.addColorStop(0, '#a8e4ff'); eg.addColorStop(0.3, '#3f95e6'); eg.addColorStop(0.72, '#12408f'); eg.addColorStop(1, '#071c46');
  g.fillStyle = eg; g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.clip();
  // continents
  const land = [
    [-0.42, -0.30, 0.30, 0.22, 0.5], [-0.18, -0.06, 0.16, 0.26, 0.2], [-0.1, 0.3, 0.14, 0.3, -0.1],
    [0.28, -0.26, 0.26, 0.18, -0.4], [0.36, 0.08, 0.2, 0.26, 0.2], [0.16, 0.36, 0.16, 0.12, 0],
    [-0.5, 0.18, 0.1, 0.14, 0.3],
  ];
  for (const [lx, ly, rx, ry, rot] of land) {
    g.fillStyle = 'rgba(76,142,72,0.92)';
    g.beginPath(); g.ellipse(ex + lx * er, ey + ly * er, rx * er, ry * er, rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(186,160,96,0.5)';
    g.beginPath(); g.ellipse(ex + lx * er + 4, ey + ly * er - 3, rx * er * 0.55, ry * er * 0.5, rot, 0, Math.PI * 2); g.fill();
  }
  // clouds
  for (let i = 0; i < 16; i++) {
    const cx = ex + (rnd() - 0.5) * er * 1.8, cy = ey + (rnd() - 0.5) * er * 1.8;
    const rx = er * (0.18 + rnd() * 0.3), ry = rx * (0.2 + rnd() * 0.16);
    g.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.3})`;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, (rnd() - 0.5) * 0.9, 0, Math.PI * 2); g.fill();
  }
  // night shade
  const sh = g.createLinearGradient(ex - er, ey - er, ex + er, ey + er);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.55, 'rgba(0,4,16,0.12)'); sh.addColorStop(1, 'rgba(0,3,12,0.72)');
  g.fillStyle = sh; g.fillRect(ex - er, ey - er, er * 2, er * 2);
  g.restore();
  g.strokeStyle = 'rgba(150,215,255,0.55)'; g.lineWidth = 5;
  g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.stroke();
  // calibration reticle around the current Earth position
  g.strokeStyle = 'rgba(255,177,74,0.85)'; g.lineWidth = 4; g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a0 = i * Math.PI / 2 + 0.3;
    g.beginPath(); g.arc(ex, ey, er + 16, a0, a0 + 0.7); g.stroke();
  }
  g.lineCap = 'butt';

  // dashed course from the launch pad to Earth's current position
  g.strokeStyle = 'rgba(255,177,74,0.5)'; g.lineWidth = 3; g.setLineDash([12, 14]);
  g.beginPath(); g.moveTo(110, 430); g.quadraticCurveTo(330, 250, ex - er * 0.8, ey + er * 0.5); g.stroke();
  g.setLineDash([]);
  // small grey asteroid sliver bottom-left
  const ac = g.createRadialGradient(30, 520, 20, 0, 560, 300);
  ac.addColorStop(0, '#55565c'); ac.addColorStop(0.6, '#2a2b31'); ac.addColorStop(1, '#0d0e12');
  g.fillStyle = ac; g.beginPath(); g.ellipse(-40, 560, 330, 150, -0.15, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.28)';
  for (const [cx, cy, r] of [[40, 430, 22], [120, 455, 12], [-10, 405, 10], [190, 470, 16]]) {
    g.beginPath(); g.ellipse(cx, cy, r, r * 0.5, -0.15, 0, Math.PI * 2); g.fill();
  }
  // glass reflection streaks
  g.save(); g.globalAlpha = 0.07; g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(60, 0); g.lineTo(190, 0); g.lineTo(40, h); g.lineTo(-90, h); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(250, 0); g.lineTo(300, 0); g.lineTo(150, h); g.lineTo(100, h); g.closePath(); g.fill();
  g.restore();
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function pegboardTex() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2b2e34'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffb14a'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    for (let y = 22; y < h - 12; y += 24) for (let x = 22; x < w - 12; x += 24) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
  });
}

export function alcoveTex() {
  return canvasTex(384, 640, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#201b36'); bg.addColorStop(0.45, '#141126'); bg.addColorStop(1, '#0a0916');
    g.fillStyle = '#17142a'; g.fillRect(0, 0, w, h);
    // glowing arch
    g.save();
    g.beginPath();
    g.moveTo(34, h); g.lineTo(34, 190); g.arc(w / 2, 190, w / 2 - 34, Math.PI, 0); g.lineTo(w - 34, h); g.closePath();
    g.fillStyle = bg; g.fill();
    g.strokeStyle = 'rgba(205,184,255,0.95)'; g.lineWidth = 7; g.stroke();
    g.restore();
    // inner vertical light ribs
    g.strokeStyle = 'rgba(160,140,255,0.25)'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { const x = 74 + i * 59; g.beginPath(); g.moveTo(x, 250); g.lineTo(x, h - 20); g.stroke(); }
    g.fillStyle = 'rgba(205,184,255,0.5)'; g.font = `700 22px ${FONT_B}`; g.textAlign = 'center';
    g.fillText('ANZUGKAMMER', w / 2, 60);
    g.fillStyle = 'rgba(143,230,255,0.65)'; g.font = `600 17px ${FONT_B}`;
    g.fillText('DRUCK · 1,0 ATM', w / 2, 92);
  });
}

export function landerStatusTex() {
  return canvasTex(384, 512, (g, w, h) => {
    g.fillStyle = '#0a1620'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8fe6a9'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = 'rgba(143,230,169,0.15)'; g.fillRect(6, 6, w - 12, 66);
    g.fillStyle = '#dffbe9'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `800 28px ${FONT_D}`; g.fillText('FRACHTRAUM', 26, 42);
    g.font = `800 54px ${FONT_D}`; g.fillStyle = '#f4fbff'; g.fillText('56,4 kg', 26, 126);
    g.fillStyle = 'rgba(120,200,170,0.25)'; roundRect(g, 26, 164, w - 52, 18, 9); g.fill();
    g.fillStyle = '#8fe6a9'; roundRect(g, 26, 164, (w - 52) * 0.62, 18, 9); g.fill();
    g.fillStyle = '#9fc4b3'; g.font = `700 20px ${FONT_B}`; g.fillText('KAPAZITÄT 62 %', 26, 206);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = i < 2 ? '#8fe6a9' : 'rgba(120,180,160,0.3)';
      roundRect(g, 26 + i * 62, 230, 46, 16, 7); g.fill();
    }
    g.fillStyle = '#f4fbff'; g.font = `800 30px ${FONT_D}`; g.fillText('LANDER BEREIT', 26, 300);
    g.fillStyle = '#8fe6a9'; g.beginPath(); g.arc(44, 348, 10, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#bfe9cf'; g.font = `700 20px ${FONT_B}`; g.fillText('LUKE OFFEN · ANDOCKEN OK', 66, 350);
    g.fillStyle = 'rgba(160,210,190,0.7)'; g.font = `600 18px ${FONT_B}`;
    g.fillText('Cargo-Kapseln sicher verzurrt.', 26, 400);
    g.fillText('Service-Team an Bord.', 26, 428);
    g.fillStyle = 'rgba(143,230,169,0.3)'; g.fillRect(26, 460, w - 52, 2);
    g.fillStyle = 'rgba(160,210,190,0.55)'; g.fillText('NA-1 · HANGAR 01', 26, 484);
  });
}
