// Full-screen 2D canvas wormhole overlay: the miner is pulled through a
// swirling tunnel while the asteroid changes. The world keeps rendering
// underneath; at the midpoint the game resets for the next asteroid.

const DURATION = 3.6;
const MID = 1.8;
const TAU = Math.PI * 2;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

export function createWormhole() {
  const canvas = document.createElement('canvas');
  canvas.id = 'wormhole-overlay';
  Object.assign(canvas.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    zIndex: '70', pointerEvents: 'none', display: 'none',
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let W = 1, H = 1, DPR = 1;

  // Deterministic star streaks around the tunnel.
  const STREAKS = [];
  let seed = 4711;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 90; i++) {
    STREAKS.push({
      a: rnd() * TAU, off: rnd(), len: 0.05 + rnd() * 0.12,
      hue: 180 + rnd() * 130, w: 0.7 + rnd() * 1.8, speed: 0.55 + rnd() * 0.65,
    });
  }

  let active = false;
  let t = 0;
  let midFired = false;
  let cbs = {};

  const resize = () => {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
  };

  function drawTunnel(cx, cy, tt, R0, alpha, tunnelAlpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    const spin = tt * 1.15;
    // Deep glowing core
    const coreR = R0 * 0.34;
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 1.8);
    core.addColorStop(0, `rgba(235,250,255,${alpha * 0.9 * tunnelAlpha})`);
    core.addColorStop(0.22, `rgba(130,215,255,${alpha * 0.55 * tunnelAlpha})`);
    core.addColorStop(0.55, `rgba(96,92,255,${alpha * 0.28 * tunnelAlpha})`);
    core.addColorStop(1, 'rgba(10,6,40,0)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(0, 0, coreR * 1.8, 0, TAU); ctx.fill();

    // Expanding tunnel rings (pull the viewer forward)
    const RINGS = 26;
    for (let i = 0; i < RINGS; i++) {
      const phase = (i / RINGS + tt * 0.42) % 1;
      const depth = Math.pow(phase, 2.25);
      const r = depth * R0 * 1.9 + 6;
      const w = 0.7 + depth * 5.5;
      const hue = 190 + 105 * (0.5 + 0.5 * Math.sin(phase * 5.2 + tt * 0.8)) + depth * 40;
      const a = Math.pow(phase, 1.35) * (1 - phase * 0.25) * alpha * tunnelAlpha;
      ctx.strokeStyle = `hsla(${hue},100%,${58 + depth * 18}%,${a * 0.62})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      // wobbly ellipse so the tunnel feels alive instead of perfectly round
      const stretch = 0.78 + 0.09 * Math.sin(tt * 1.3 + phase * 4.0);
      const wob = Math.sin(tt * 0.9 + i * 0.7) * depth * 14;
      ctx.ellipse(wob * 0.3, wob * 0.2, r * stretch, r, 0, 0, TAU);
      ctx.stroke();
    }

    // Spiral arms
    const ARMS = 6;
    for (let k = 0; k < ARMS; k++) {
      const base = spin + (k / ARMS) * TAU;
      ctx.beginPath();
      for (let s = 0; s <= 34; s++) {
        const p = s / 34;
        const r = Math.pow(p, 2.0) * R0 * 1.85 + 4;
        const ang = base + p * 2.5 + Math.sin(tt * 1.1 + k) * 0.12;
        const x = Math.cos(ang) * r * 0.86, y = Math.sin(ang) * r * 0.86;
        if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      const g = ctx.createLinearGradient(-R0, -R0, R0, R0);
      const hue = (k % 3 === 0) ? 188 : (k % 3 === 1 ? 268 : 318);
      g.addColorStop(0, `hsla(${hue},100%,80%,${alpha * 0.0 * tunnelAlpha})`);
      g.addColorStop(0.55, `hsla(${hue},100%,72%,${alpha * 0.55 * tunnelAlpha})`);
      g.addColorStop(1, `hsla(${hue + 30},100%,82%,${alpha * 0.08 * tunnelAlpha})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 3 + (k % 2) * 2;
      ctx.shadowColor = `hsla(${hue},100%,70%,${alpha * 0.8 * tunnelAlpha})`;
      ctx.shadowBlur = 22;
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Star streaks rushing past
    for (const st of STREAKS) {
      const p = (st.off + tt * st.speed * 0.55) % 1;
      const rr = Math.pow(p, 2.0) * R0 * 1.95 + 8;
      const ang = st.a + spin * 0.55 + Math.sin(tt * 0.6 + st.off * 9) * 0.08;
      const len = R0 * st.len * Math.pow(p, 1.5) * (0.6 + tt * 0.15);
      const x0 = Math.cos(ang) * rr, y0 = Math.sin(ang) * rr;
      const x1 = Math.cos(ang) * (rr + len), y1 = Math.sin(ang) * (rr + len);
      ctx.strokeStyle = `hsla(${st.hue},95%,85%,${alpha * tunnelAlpha * (0.2 + p * 0.7)})`;
      ctx.lineWidth = st.w * (0.5 + p);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    ctx.restore();
  }

  function drawText(alpha, before) {
    const big = Math.max(30, Math.min(W, H) * 0.068);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(110,220,255,0.85)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#f2fbff';
    ctx.font = `800 ${big}px "Baloo 2", "Nunito", sans-serif`;
    ctx.fillText(before ? 'WURMLOCH' : 'NEUER ASTEROID', W / 2, H * 0.5 - H * 0.23);
    ctx.shadowBlur = 12;
    ctx.font = `700 ${Math.max(13, big * 0.3)}px "Nunito", sans-serif`;
    ctx.fillStyle = 'rgba(200,235,255,0.92)';
    ctx.fillText(
      before ? 'Du wirst in den nächsten Sektor gezogen …' : 'Upgrades & Fracht sind weg – der Geld-Multiplikator bleibt.',
      W / 2, H * 0.5 + H * 0.28,
    );
    ctx.restore();
  }

  function draw() {
    const u = clamp01(t / DURATION);
    const envIn = smooth(0, 0.22, t);
    const envOut = 1 - smooth(DURATION - 0.55, DURATION, t);
    const env = envIn * envOut;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // white flash around the midpoint (peaks exactly when the asteroid flips)
    const flashT = Math.abs(t - MID);
    const flash = flashT < 0.32 ? Math.pow(1 - flashT / 0.32, 1.7) : 0;
    const before = t < MID;

    // dark backdrop (fades in/out, pure white during the flash)
    const bgA = Math.max(env * 0.98, flash);
    ctx.fillStyle = `rgba(2,3,12,${bgA})`;
    ctx.fillRect(0, 0, W, H);

    if (flash < 0.985) {
      const cx = W * 0.5 + Math.sin(t * 1.25) * 14 * env;
      const cy = H * 0.5 + Math.cos(t * 1.05) * 10 * env;
      const R0 = Math.hypot(W, H) * 0.43;
      drawTunnel(cx, cy, t, R0, env, 1 - flash * 0.85);
    }

    // bloom toward the centre: grows as the midpoint approaches
    const suck = Math.pow(env, 1.5) * (0.25 + 0.55 * Math.sin(clamp01(u) * Math.PI));
    const halo = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.62);
    halo.addColorStop(0, `rgba(120,225,255,${0.18 * suck})`);
    halo.addColorStop(0.45, `rgba(120,90,255,${0.10 * suck})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    if (flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${clamp01(flash * 1.05)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // headline before / after the jump (hidden during the flash)
    const textA = env * (1 - clamp01(flash * 1.8)) * (before ? smooth(0.18, 0.75, t) : smooth(MID + 0.35, 2.35, t) * (1 - smooth(2.9, 3.35, t)));
    if (textA > 0.01) drawText(textA, before);
  }

  function start(opts = {}) {
    cbs = opts;
    t = 0; midFired = false; active = true;
    resize();
    canvas.style.display = 'block';
    draw();
  }

  function update(dt) {
    if (!active) return;
    t += dt;
    if (!midFired && t >= MID) {
      midFired = true;
      if (cbs.onMid) cbs.onMid();
    }
    if (t >= DURATION) {
      active = false;
      canvas.style.display = 'none';
      const done = cbs.onDone;
      cbs = {};
      if (done) done();
      return;
    }
    if (canvas.width !== Math.round(W * DPR) || canvas.height !== Math.round(H * DPR)) resize();
    draw();
  }

  function cancel() {
    active = false; cbs = {}; midFired = true;
    canvas.style.display = 'none';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  return { start, update, cancel, get active() { return active; }, canvas, DURATION, MID };
}
