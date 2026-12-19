import { fmtInt } from './data.js';
import { earthDrift, ORBIT_START_THETA } from './orbit.js';
const $ = (id) => document.getElementById(id);
// Orbit window in the sales terminal: asteroid limb, orbiting station, Earth
// and the launched trade rocket flying from the docking pad to Earth.
export function createTradeView(ui, handlers) {
  const tradeCanvas = $('trade-canvas');
  const tradeTag = $('trade-tag-text');
  const tradeWrap = $('trade-window');
  const tradeView = { raf: 0, running: false, t0: 0, launch: -1, gain: 0, stars: [] };
  const TRADE_DUR = 6.0;

  const drawTradeWindow = (now) => {
    if (!tradeCanvas) return;
    const g = tradeCanvas.getContext('2d');
    const W = tradeCanvas.width, H = tradeCanvas.height;
    if (W < 2 || H < 2) return;
    const t = (now - tradeView.t0) / 1000;
    const lt = tradeView.launch >= 0 ? (now - tradeView.launch) / 1000 : -1;
    const k = H / 300;
    // Earth drifts across the sky while station NA-1 orbits the asteroid.
    const theta = handlers.getOrbitTheta ? handlers.getOrbitTheta() : ORBIT_START_THETA;
    const drift = earthDrift(theta);
    // deep space backdrop
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#03060f'); bg.addColorStop(0.55, '#071326'); bg.addColorStop(1, '#040a16');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const s of tradeView.stars) {
      const x = (((s.x - t * s.d) % 1) + 1) % 1;
      g.fillStyle = `rgba(${s.c},${s.c + 8},255,${s.a * (0.72 + 0.28 * Math.sin(t * 1.8 + s.p))})`;
      g.beginPath(); g.arc(x * W, s.y * H, s.r, 0, Math.PI * 2); g.fill();
    }
    // sun glint upper right
    const sx0 = W * 0.94, sy0 = H * 0.04;
    const sg = g.createRadialGradient(sx0, sy0, 1, sx0, sy0, H * 0.55);
    sg.addColorStop(0, 'rgba(255,246,224,0.9)'); sg.addColorStop(0.2, 'rgba(255,214,150,0.3)'); sg.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = sg; g.fillRect(W * 0.6, 0, W * 0.4, H);
    // Earth (moves with the station's orbit; every rocket re-targets it live)
    const er = H * 0.31, ex = W * 0.79 + drift.x * W * 0.052, ey = H * 0.42 + drift.y * H * 0.082;
    const halo = g.createRadialGradient(ex, ey, er * 0.86, ex, ey, er * 1.65);
    halo.addColorStop(0, 'rgba(80,160,255,0.5)'); halo.addColorStop(1, 'rgba(60,130,255,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(ex, ey, er * 1.65, 0, Math.PI * 2); g.fill();
    const eg = g.createRadialGradient(ex - er * 0.34, ey - er * 0.36, er * 0.06, ex, ey, er);
    eg.addColorStop(0, '#b6eaff'); eg.addColorStop(0.3, '#4698ea'); eg.addColorStop(0.72, '#14449a'); eg.addColorStop(1, '#071c46');
    g.fillStyle = eg; g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.clip();
    const rot = t * 0.05;
    const lands = [[-0.42, -0.3, 0.3, 0.22, 0.5], [-0.18, -0.06, 0.16, 0.26, 0.2], [-0.1, 0.3, 0.14, 0.3, -0.1], [0.28, -0.26, 0.26, 0.18, -0.4], [0.36, 0.08, 0.2, 0.26, 0.2], [0.16, 0.36, 0.16, 0.12, 0]];
    for (const [lx, ly, rx, ry, r2] of lands) {
      const ox = lx + Math.sin(rot + ly * 4) * 0.03;
      g.fillStyle = 'rgba(78,146,76,0.92)'; g.beginPath(); g.ellipse(ex + ox * er, ey + ly * er, rx * er, ry * er, r2, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(190,164,100,0.5)'; g.beginPath(); g.ellipse(ex + ox * er + er * 0.03, ey + ly * er - er * 0.02, rx * er * 0.55, ry * er * 0.5, r2, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 2.3 + t * 0.03, rr = 0.25 + ((i * 37) % 10) / 14;
      const cx = ex + Math.cos(a) * er * rr, cy = ey + Math.sin(a * 1.3) * er * rr;
      g.fillStyle = `rgba(255,255,255,${0.16 + (i % 4) * 0.06})`;
      g.beginPath(); g.ellipse(cx, cy, er * (0.2 + (i % 3) * 0.08), er * 0.055, a * 0.4, 0, Math.PI * 2); g.fill();
    }
    const sh = g.createLinearGradient(ex - er, ey - er, ex + er, ey + er);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.55, 'rgba(0,4,16,0.1)'); sh.addColorStop(1, 'rgba(0,3,12,0.7)');
    g.fillStyle = sh; g.fillRect(ex - er, ey - er, er * 2, er * 2);
    g.restore();
    g.strokeStyle = 'rgba(150,215,255,0.55)'; g.lineWidth = Math.max(1.5, H * 0.012); g.beginPath(); g.arc(ex, ey, er + 1, 0, Math.PI * 2); g.stroke();
    // calibration reticle: rotates around Earth and follows every drift
    g.strokeStyle = 'rgba(255,177,74,0.85)'; g.lineWidth = Math.max(1.6, H * 0.011); g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a0 = i * Math.PI / 2 + t * 0.35 + 0.22;
      g.beginPath(); g.arc(ex, ey, er + Math.max(9, H * 0.035), a0, a0 + 0.72); g.stroke();
    }
    g.lineCap = 'butt';
    // asteroid limb bottom-left + orbiting station on the limb
    const ax = W * 0.02, ay = H * 1.95, ar = H * 1.55;
    const ag = g.createRadialGradient(W * 0.1, H * 0.45, H * 0.05, ax, ay, ar);
    ag.addColorStop(0, '#8a8378'); ag.addColorStop(0.45, '#5c5750'); ag.addColorStop(1, '#262422');
    g.fillStyle = ag; g.beginPath(); g.arc(ax, ay, ar, 0, Math.PI * 2); g.fill();
    const stX = W * 0.155, stY = ay - Math.sqrt(ar * ar - (stX - ax) * (stX - ax)) - H * 0.06;
    g.save();
    g.beginPath(); g.arc(ax, ay, ar, 0, Math.PI * 2); g.clip();
    g.fillStyle = 'rgba(20,18,17,0.35)';
    for (const [dx, dy, cr] of [[-40, 22, 26], [80, 34, 20], [190, 50, 30], [-110, 44, 18]]) {
      const lx2 = stX + dx * k;
      const ly2 = ay - Math.sqrt(Math.max(0, ar * ar - (lx2 - ax) * (lx2 - ax))) + dy * k;
      g.beginPath(); g.ellipse(lx2, ly2, cr * k, cr * k * 0.45, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.save(); g.translate(stX, stY); g.scale(k * 1.2, k * 1.2);
    g.fillStyle = '#2f5fb0'; g.fillRect(-62, -7, 36, 14); g.fillRect(26, -7, 36, 14);
    g.strokeStyle = 'rgba(150,205,255,0.8)'; g.lineWidth = 1.4;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 10 + 26, -7); g.lineTo(i * 10 + 26, 7); g.stroke(); }
    g.fillStyle = '#f1ede2'; g.fillRect(-24, -15, 48, 30);
    g.fillStyle = '#e2662a'; g.fillRect(-24, 6, 48, 7);
    g.fillStyle = '#1c2028'; g.fillRect(-16, -22, 32, 8);
    g.fillStyle = '#8fe6ff'; g.fillRect(-10, -5, 20, 6);
    g.fillStyle = '#3b3f48'; g.fillRect(-10, 15, 20, 9);
    g.restore();
    // rocket flight path
    const P0 = { x: stX + k * 4, y: stY - k * 34 };
    // Target and approach curve are recalculated every frame from Earth's
    // current position, so a flying rocket steers onto the moving planet.
    const P3 = { x: ex - er * 0.7, y: ey + er * 0.62 };
    const P1 = { x: W * 0.3, y: H * 0.22 };
    const P2 = { x: ex - er * 1.55, y: Math.max(H * 0.05, ey - er * 1.05) };
    const bez = (u) => {
      const v = 1 - u;
      return {
        x: v * v * v * P0.x + 3 * v * v * u * P1.x + 3 * v * u * u * P2.x + u * u * u * P3.x,
        y: v * v * v * P0.y + 3 * v * v * u * P1.y + 3 * v * u * u * P2.y + u * u * u * P3.y,
      };
    };
    g.strokeStyle = 'rgba(255,177,74,0.26)'; g.lineWidth = 1.5; g.setLineDash([7, 9]);
    g.beginPath(); g.moveTo(P0.x, P0.y); g.bezierCurveTo(P1.x, P1.y, P2.x, P2.y, P3.x, P3.y); g.stroke(); g.setLineDash([]);
    const arrived = lt >= TRADE_DUR;
    if (!arrived) {
      const u = lt >= 0 ? Math.min(1, lt / TRADE_DUR) : 0;
      const e = u < 0.001 ? 0 : 1 - Math.pow(1 - u, 1.9);
      let rx = P0.x + Math.sin(t * 1.7) * 1.4 * k, ry = P0.y + Math.sin(t * 2.3) * 1.8 * k, ang = -0.72, sc = k * 0.95;
      const flying = lt >= 0 && u > 0;
      if (flying) {
        const p = bez(e), p2 = bez(Math.min(1, e + 0.01));
        rx = p.x; ry = p.y; ang = Math.atan2(p2.y - p.y, p2.x - p.x); sc = k * (0.95 - 0.4 * e);
        for (let i = 0; i < 16; i++) {
          const uu = e - i * 0.013; if (uu < 0) break;
          const q = bez(uu);
          g.fillStyle = `rgba(255,${170 - i * 5},${90 - i * 3},${0.55 * (1 - i / 16)})`;
          g.beginPath(); g.arc(q.x, q.y, Math.max(1, k * (3.4 - i * 0.18)), 0, Math.PI * 2); g.fill();
        }
      }
      g.save(); g.translate(rx, ry); g.rotate(ang); g.scale(sc, sc);
      if (flying) {
        const fl = 0.8 + Math.random() * 0.35;
        const fg2 = g.createLinearGradient(-30, 0, -8, 0);
        fg2.addColorStop(0, 'rgba(255,120,40,0)'); fg2.addColorStop(0.6, 'rgba(255,170,70,0.85)'); fg2.addColorStop(1, 'rgba(255,240,200,0.95)');
        g.fillStyle = fg2; g.beginPath(); g.moveTo(-8, -5); g.lineTo(-30 * fl, 0); g.lineTo(-8, 5); g.closePath(); g.fill();
      }
      g.fillStyle = '#f4f0e6'; g.beginPath(); g.moveTo(16, 0); g.quadraticCurveTo(9, -7, -10, -6); g.lineTo(-10, 6); g.quadraticCurveTo(9, 7, 16, 0); g.closePath(); g.fill();
      g.fillStyle = '#e2662a'; g.beginPath(); g.moveTo(16, 0); g.quadraticCurveTo(11, -4.6, 6, -6.2); g.lineTo(6, 6.2); g.quadraticCurveTo(11, 4.6, 16, 0); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-9, -5); g.lineTo(-17, -11); g.lineTo(-10, -2); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-9, 5); g.lineTo(-17, 11); g.lineTo(-10, 2); g.closePath(); g.fill();
      g.fillStyle = '#1c2028'; g.fillRect(-12, -3.6, 5, 7.2);
      g.fillStyle = '#8fe6ff'; g.beginPath(); g.arc(3, -0.6, 2.2, 0, Math.PI * 2); g.fill();
      g.restore();
    } else {
      const ft = lt - TRADE_DUR;
      const fl = Math.max(0, 1 - ft / 1.5);
      if (fl > 0) {
        const fr = er * (0.9 - fl * 0.35);
        const fg3 = g.createRadialGradient(P3.x, P3.y, 1, P3.x, P3.y, fr);
        fg3.addColorStop(0, `rgba(255,240,210,${0.9 * fl})`); fg3.addColorStop(0.4, `rgba(255,190,110,${0.5 * fl})`); fg3.addColorStop(1, 'rgba(255,170,90,0)');
        g.fillStyle = fg3; g.beginPath(); g.arc(P3.x, P3.y, fr, 0, Math.PI * 2); g.fill();
      }
    }
    // scanlines + vignette + frame
    g.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
    const vg = g.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(3,6,12,0.55)'); vg.addColorStop(0.12, 'rgba(3,6,12,0)'); vg.addColorStop(0.88, 'rgba(3,6,12,0)'); vg.addColorStop(1, 'rgba(3,6,12,0.6)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(95,208,255,0.5)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
    g.strokeStyle = 'rgba(255,177,74,0.85)'; g.lineWidth = 2.5;
    const bl = Math.min(18, H * 0.09);
    for (const [cx, cy, dx, dy] of [[8, 8, 1, 1], [W - 8, 8, -1, 1], [8, H - 8, 1, -1], [W - 8, H - 8, -1, -1]]) {
      g.beginPath(); g.moveTo(cx + dx * bl, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * bl); g.stroke();
    }
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `700 ${Math.max(11, H * 0.055)}px "Nunito", Arial, sans-serif`;
    g.fillStyle = 'rgba(143,212,242,0.9)';
    g.fillText('ORBIT-FENSTER · NA-1', 18, Math.max(14, H * 0.07));
    g.font = `600 ${Math.max(10, H * 0.04)}px "Nunito", Arial, sans-serif`;
    g.fillStyle = 'rgba(255,196,130,0.85)';
    g.fillText('ERDE · KURS WIRD LAUFEND NEU KALIBRIERT', 18, Math.max(14, H * 0.07) + Math.max(14, H * 0.058));
    // status tag
    let tagText = 'ORBIT-FENSTER · HANDELSRAKETE BEREIT', live = false;
    if (tradeView.launch >= 0) {
      if (lt < TRADE_DUR) { tagText = 'KURS ERDE · HANDELSRAKETE UNTERWEGS'; live = true; }
      else if (lt < TRADE_DUR + 5.2) { tagText = `FRACHT GELIEFERT · +${fmtInt(tradeView.gain)} cr`; live = true; }
      else tradeView.launch = -1;
    }
    if (tradeTag && tradeTag.textContent !== tagText) tradeTag.textContent = tagText;
    if (tradeWrap) tradeWrap.classList.toggle('live', live);
  };

  const tradeFrame = (now) => {
    if (!tradeView.running) return;
    const modal = $('terminal-modal');
    if (!tradeCanvas || !modal || modal.classList.contains('hidden')) { stopTradeView(); return; }
    const rect = tradeCanvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(320, Math.round(rect.width * dpr)), ch = Math.max(90, Math.round(rect.height * dpr));
    if (tradeCanvas.width !== cw) tradeCanvas.width = cw;
    if (tradeCanvas.height !== ch) tradeCanvas.height = ch;
    drawTradeWindow(now);
    tradeView.raf = requestAnimationFrame(tradeFrame);
  };
  const startTradeView = () => {
    if (!tradeCanvas) return;
    if (!tradeView.stars.length) {
      let s = 90210;
      const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 170; i++) tradeView.stars.push({ x: rnd(), y: rnd(), r: 0.5 + rnd() * 1.3, a: 0.3 + rnd() * 0.65, d: 0.002 + rnd() * 0.004, p: rnd() * 6.28, c: 200 + Math.floor(rnd() * 55) });
    }
    if (!tradeView.running) {
      tradeView.running = true;
      tradeView.t0 = performance.now();
      tradeView.raf = requestAnimationFrame(tradeFrame);
    }
  };
  const stopTradeView = () => {
    tradeView.running = false;
    if (tradeView.raf) cancelAnimationFrame(tradeView.raf);
    tradeView.raf = 0;
  };
  const playTradeLaunch = (gain) => {
    if (ui.mode !== 'station' || !CATEGORIES[ui.tCat] || CATEGORIES[ui.tCat].id !== 'handel') return;
    startTradeView();
    tradeView.launch = performance.now();
    tradeView.gain = gain || 0;
  };
  return { startTradeView, stopTradeView, playTradeLaunch };
}
