import { icon } from './icons.js';
import { fmtInt, fmtKg, fmtSpace, fmtTime } from './data.js';
import { $, clamp, hex, fmt1, RADAR_RANGE, fmtSigned } from './ui-prelude.js';
// HUD rendering: status texts, radar, cargo/ship readouts, prompts and target ring.
export function installHUD(ui) {
  const setText = (id, key, val) => {
    if (ui.hudCache[key] === val) return;
    ui.hudCache[key] = val;
    const el = $(id);
    if (el) el.textContent = val;
  };

  const getRadar = () => {
    if (ui.radar) return ui.radar;
    const cv = $('hud-radar');
    if (!cv) return null;
    ui.radar = { cv, ctx: cv.getContext('2d') };
    return ui.radar;
  };

  // The radar sweep is decorative: redrawing it 20 times a second instead of
  // every frame keeps the 2D canvas cheap (Firefox rasterises 2D canvas much
  // slower than Chromium).
  const RADAR_INTERVAL_MS = 50;
  const drawRadar = (r, range = RADAR_RANGE) => {
    const rd = getRadar();
    if (!rd || !r) return;
    const now = performance.now();
    if (ui.radarRange === range && now - (ui.radarLast || 0) < RADAR_INTERVAL_MS) return;
    ui.radarLast = now; ui.radarRange = range;
    const c = rd.ctx, W = rd.cv.width, cx = W / 2, cy = W / 2, R = W / 2 - 5;
    c.clearRect(0, 0, W, W);
    c.fillStyle = 'rgba(5,9,15,0.82)';
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
    // rings + cross
    c.strokeStyle = 'rgba(120,170,210,0.22)'; c.lineWidth = 1;
    for (const rr of [R, R * 0.66, R * 0.33]) { c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.stroke(); }
    c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
    // sweep
    const ang = (performance.now() / 1000) * 1.2;
    const grad = c.createRadialGradient(cx, cy, 0, cx, cy, R);
    grad.addColorStop(0, 'rgba(120,200,255,0.20)'); grad.addColorStop(1, 'rgba(120,200,255,0)');
    c.fillStyle = grad;
    c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, ang, ang + 0.8); c.closePath(); c.fill();
    // blips are already in the miner's tangent frame: forward = up
    const map = (x, z) => [cx + (x / range) * R, cy - (z / range) * R];
    // ore veins, each with its signed height relative to the miner
    c.save();
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip();
    c.font = '800 9px Nunito, system-ui, sans-serif';
    c.textBaseline = 'middle';
    for (const v of r.veins) {
      const [x, y] = map(v.x, v.z);
      if (Math.hypot(x - cx, y - cy) > R - 3) continue;
      const rad = Math.max(2.2, (v.r * 0.5 / range) * R);
      c.globalAlpha = 0.28;
      c.fillStyle = hex(v.glow);
      c.beginPath(); c.arc(x, y, rad * 1.9, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
      const txt = fmtSigned(v.h);
      const tw = c.measureText(txt).width;
      let lx = x + rad + 2.5;
      if (lx + tw > cx + R - 3) lx = x - rad - 2.5 - tw;
      c.lineWidth = 2.5; c.strokeStyle = 'rgba(4,8,14,0.9)';
      c.strokeText(txt, lx, y);
      c.fillStyle = '#eaf6ff';
      c.fillText(txt, lx, y);
    }
    c.restore();
    // lander
    const [lx, ly] = map(r.lander.x, r.lander.z);
    if (Math.hypot(lx - cx, ly - cy) < R - 4) {
      c.save(); c.translate(lx, ly); c.rotate(Math.PI / 4);
      c.fillStyle = '#ffb14a'; c.fillRect(-4.5, -4.5, 9, 9);
      c.strokeStyle = '#14171d'; c.lineWidth = 1.5; c.strokeRect(-4.5, -4.5, 9, 9);
      c.restore();
    }
    // station (docked on the radar rim when it is out of range)
    if (r.station) {
      let sx = r.station.x, sz = r.station.z;
      const sd = Math.hypot(sx, sz) || 1;
      const lim = range * 0.94;
      if (sd > lim) { sx = (sx / sd) * lim; sz = (sz / sd) * lim; }
      const [stx, sty] = map(sx, sz);
      c.strokeStyle = '#7fe3ff'; c.lineWidth = 2;
      c.beginPath(); c.arc(stx, sty, 4.4, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#7fe3ff';
      c.beginPath(); c.arc(stx, sty, 1.5, 0, Math.PI * 2); c.fill();
    }
    // player arrow
    c.fillStyle = '#eaf6ff';
    c.beginPath(); c.moveTo(cx, cy - 6.5); c.lineTo(cx + 5, cy + 5.5); c.lineTo(cx, cy + 2.6); c.lineTo(cx - 5, cy + 5.5); c.closePath(); c.fill();
    // rim
    c.strokeStyle = 'rgba(150,200,240,0.5)'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
  };

  const toolLine = (tool, ts) => {
    const dia = ts.radius * 2;
    if (tool.kind === 'melee') return `Hieb ∅ ${fmt1(dia)} m · Tiefe ${fmt1(ts.depth)} m · ${fmt1(ts.range)} m`;
    if (tool.kind === 'drill') return `Bohren ∅ ${fmt1(dia)} m · Tiefe ${fmt1(ts.depth)} m · ${fmt1(ts.range)} m`;
    if (tool.kind === 'beam') return `Strahl ∅ ${fmt1(dia)} m · Tiefe ${fmt1(ts.depth)} m · ${fmt1(ts.range)} m`;
    return `Salve ${fmt1(tool.interval / ts.rate)} s · Tiefe ${fmt1(ts.depth)} m · ∅ ${fmt1(dia)} m`;
  };

  // ---------------------------------------------------------------------
  // Credits (bottom right) and compass ribbon (top centre)
  // ---------------------------------------------------------------------
  const updateCredits = (d) => {
    if (ui.hudCache.crIco !== 1) {
      ui.hudCache.crIco = 1;
      const ico = $('hud-cr-ico');
      if (ico) ico.innerHTML = icon('coin');
    }
    setText('hud-cr', 'cr', fmtInt(d.credits || 0));
  };

  const getCompass = () => {
    if (ui.compass) return ui.compass;
    const cv = $('hud-compass');
    if (!cv) return null;
    ui.compass = { cv, ctx: cv.getContext('2d') };
    return ui.compass;
  };
  const CARDINAL = { 0: 'N', 45: 'NO', 90: 'O', 135: 'SO', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  const COMPASS_SPAN = 150; // degrees visible across the ribbon
  const drawCompass = (heading) => {
    const c = getCompass();
    if (!c) return;
    // Redraw only when the heading really changed; standing still keeps the
    // last canvas image instead of repainting the ribbon every frame.
    if (ui.compassHeading != null && Math.abs(heading - ui.compassHeading) < 0.02) return;
    ui.compassHeading = heading;
    const g = c.ctx, W = c.cv.width, H = c.cv.height, cx = W / 2;
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    const pxPerDeg = W / COMPASS_SPAN;
    const baseY = 70, arch = 12;
    const lineY = (x) => baseY - arch * (1 - ((x - cx) / cx) ** 2);
    // Ribbon baseline, curved like a sight ring.
    g.strokeStyle = 'rgba(165,205,240,0.42)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 64; i++) {
      const x = (W * i) / 64;
      if (i === 0) g.moveTo(x, lineY(x)); else g.lineTo(x, lineY(x));
    }
    g.stroke();
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const start = Math.ceil((heading - COMPASS_SPAN / 2) / 5) * 5;
    for (let d = start; d <= heading + COMPASS_SPAN / 2; d += 5) {
      const dn = ((d % 360) + 360) % 360;
      const x = cx + (d - heading) * pxPerDeg;
      if (x < -30 || x > W + 30) continue;
      const y = lineY(x);
      const major = dn % 30 === 0;
      const mid = dn % 15 === 0;
      const len = major ? 20 : mid ? 12 : 7;
      g.strokeStyle = dn === 0 ? 'rgba(255,177,74,0.95)' : major ? 'rgba(228,240,252,0.85)' : 'rgba(160,195,225,0.42)';
      g.lineWidth = major ? 3 : 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - len); g.stroke();
      if (!major) continue;
      const cardinal = dn % 90 === 0;
      const half = dn % 45 === 0;
      const label = CARDINAL[dn] || String(dn);
      g.font = cardinal ? '800 30px "Baloo 2", "Nunito", sans-serif' : half ? '800 19px "Baloo 2", "Nunito", sans-serif' : '700 18px "Nunito", sans-serif';
      g.fillStyle = dn === 0 ? '#ffb14a' : cardinal ? '#f4f8ff' : 'rgba(205,224,242,0.84)';
      g.fillText(label, x, y - len - 8);
    }
    // Centre index and numeric heading.
    g.fillStyle = '#ffb14a';
    g.beginPath();
    g.moveTo(cx, baseY - arch + 1); g.lineTo(cx - 8, baseY - arch + 17); g.lineTo(cx + 8, baseY - arch + 17);
    g.closePath(); g.fill();
    g.font = '800 27px "Baloo 2", "Nunito", sans-serif';
    g.fillStyle = '#f4f8ff';
    g.fillText(`${String(Math.round(heading) % 360).padStart(3, '0')}°`, cx, H - 5);
    // Fade the ribbon out at both ends.
    g.globalCompositeOperation = 'destination-out';
    const fw = W * 0.16;
    const fl = g.createLinearGradient(0, 0, fw, 0);
    fl.addColorStop(0, 'rgba(0,0,0,1)'); fl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fl; g.fillRect(0, 0, fw, H);
    const fr = g.createLinearGradient(W - fw, 0, W, 0);
    fr.addColorStop(0, 'rgba(0,0,0,0)'); fr.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = fr; g.fillRect(W - fw, 0, fw, H);
    g.globalCompositeOperation = 'source-over';
  };

  ui.showHUD = () => {
    if (ui.closeAllModals) ui.closeAllModals();
    $('screen-menu').classList.add('hidden');
    $('hud').classList.remove('hidden', 'inside');
    ui.hudCache = {};
    ui.radar = null;
    ui.compass = null;
    ui.radarLast = 0;
    ui.radarRange = 0;
    ui.compassHeading = null;
    ui.mode = 'playing';
  };

  // Inside the station the HUD is reduced: the interior sets the prompt itself.
  ui.setInterior = (on) => {
    on = !!on;
    $('hud').classList.toggle('inside', on);
    for (const el of document.querySelectorAll('#hud .na-scanner, #hud-crosshair, #hud-waypoint, #na-hints, #hud-vignette, #hud .na-compass, #hud-cool')) el.classList.toggle('hidden', on);
    if (on) {
      $('hud-target').classList.add('hidden');
      // Oxygen warnings belong to the asteroid surface, never to the station.
      $('hud-warning').classList.add('hidden');
      $('hud-vignette').classList.remove('low');
    } else {
      ui.setPrompt(null);
    }
    ui.hudCache = {};
    ui.hudCache.low = null;
  };

  ui.setPrompt = (text) => {
    const prompt = $('hud-prompt');
    if (!prompt) return;
    if (text) {
      prompt.classList.remove('hidden');
      setText('hud-prompt-text', 'prompt', text);
    } else {
      prompt.classList.add('hidden');
    }
  };

  const updateCargoShip = (d) => {
    if (d.cargoWeight == null) return;
    const cw = clamp(d.cargoWeight / Math.max(0.1, d.cargoMax), 0, 1);
    if (ui.hudCache.cargoW !== Math.round(cw * 200)) {
      ui.hudCache.cargoW = Math.round(cw * 200);
      const bar = $('hud-cargo-bar');
      bar.style.width = `${cw * 100}%`;
      bar.parentElement.classList.toggle('full', cw >= 0.995);
    }
    setText('hud-cargo-w', 'cargoWt', `${fmtKg(d.cargoWeight)} kg`);
    setText('hud-weight-max', 'wmax', `max. ${fmtKg(d.cargoMax)} kg`);
    const oreKey = d.ores.map((o) => `${o.count}`).join(',') + '|' + d.ores.length;
    if (ui.hudCache.oreKey !== oreKey) {
      ui.hudCache.oreKey = oreKey;
      $('hud-ore-row').innerHTML = d.ores.length
        ? d.ores.map((o) => `<span class="na-ore"><i style="background:${o.color}"></i>${o.count}</span>`).join('')
        : '<span class="na-ore muted">leer</span>';
    }
    if (d.shipCargo) {
      setText('hud-ship-val', 'shipVal', `${fmtInt(d.shipCargo.kg)} / ${fmtInt(d.shipCargo.max)} kg`);
    }
    if (d.ship) {
      const shipKey = d.ship.map((g) => g.lv).join('');
      if (ui.hudCache.shipKey !== shipKey) {
        ui.hudCache.shipKey = shipKey;
        $('hud-ship-row').innerHTML = d.ship.map((g) => `<span class="na-gun">${Array.from({ length: g.max }, (_, k) => `<i class="${k < g.lv ? 'on' : ''}"${k < g.lv ? ` style="background:${g.color};box-shadow:0 0 6px ${g.color}"` : ''}></i>`).join('')}</span>`).join('');
      }
    }
  };

  const setImpact = (d) => {
    const wrap = $('hud-impact-wrap');
    const noDeadline = d.impactIn == null;
    if (wrap) wrap.classList.toggle('hidden', noDeadline);
    if (!noDeadline) {
      const lbl = $('hud-impact-label');
      if (lbl) setText('hud-impact-label', 'impactLabel', d.impactEarth ? 'EINSCHLAG' : 'VERTRAG');
      setText('hud-impact', 'impact', String(d.impactIn));
    }
    const mw = $('hud-mult-wrap');
    if (mw) {
      const mult = d.contractMul ?? d.mult ?? 1;
      const show = mult > 1.001;
      mw.classList.toggle('hidden', !show);
      if (show) setText('hud-mult', 'mult', mult.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }
  };

  ui.updateInsideHUD = (d) => {
    setText('hud-remaining', 'remaining', fmtSpace(d.remaining));
    setText('hud-day', 'day', String(d.day));
    setImpact(d);
    setText('hud-shift', 'shift', `−${fmtSpace(d.shiftM3)} m³ in dieser Schicht`);
    updateCredits(d);
    if (ui.hudCache.insideAir !== 1) {
      ui.hudCache.insideAir = 1;
      $('hud-o2-bar').style.width = '100%';
      $('hud-o2-bar').parentElement.classList.remove('mid', 'low');
      $('hud-jet-bar').style.width = '100%';
    }
    setText('hud-o2-pct', 'airPct', '100 %');
    setText('hud-air-time', 'airTime', fmtTime(d.airTime));
    setText('hud-jet-val', 'jetVal', '100');
    updateCargoShip(d);
  };

  ui.updateHUD = (d) => {
    // top counter
    setText('hud-remaining', 'remaining', fmtSpace(d.remaining));
    setText('hud-day', 'day', String(d.day));
    setImpact(d);
    setText('hud-shift', 'shift', `−${fmtSpace(d.shiftM3)} m³ in dieser Schicht`);
    updateCredits(d);
    if (d.heading != null) drawCompass(d.heading);

    // lander waypoint (write styles only when the projected marker moved)
    const wp = $('hud-waypoint');
    if (wp) {
      const wt = `translate3d(${d.waypoint.x.toFixed(1)}px, ${d.waypoint.y.toFixed(1)}px, 0)`;
      if (ui.hudCache.wpM !== wt) { ui.hudCache.wpM = wt; wp.style.transform = wt; }
      const wedge = !d.waypoint.inFront;
      if (ui.hudCache.wpEdge !== wedge) { ui.hudCache.wpEdge = wedge; wp.classList.toggle('edge', wedge); }
    }
    setText('hud-lander-dist', 'landerDist', String(Math.max(0, Math.round(d.waypoint.dist))));

    // air + jetpack
    const airPct = clamp(d.airFrac, 0, 1);
    const airKey = Math.round(airPct * 200);
    if (ui.hudCache.airW !== airKey) {
      ui.hudCache.airW = airKey;
      const bar = $('hud-o2-bar');
      bar.style.width = `${airPct * 100}%`;
      bar.parentElement.classList.toggle('mid', airPct <= 0.5 && airPct > 0.25);
      bar.parentElement.classList.toggle('low', airPct <= 0.25);
    }
    setText('hud-o2-pct', 'airPct', `${Math.round(airPct * 100)} %`);
    setText('hud-air-time', 'airTime', fmtTime(d.airTime));
    const jetPct = clamp(d.jetFrac, 0, 1);
    if (ui.hudCache.jetW !== Math.round(jetPct * 100)) {
      ui.hudCache.jetW = Math.round(jetPct * 100);
      $('hud-jet-bar').style.width = `${jetPct * 100}%`;
    }
    setText('hud-jet-val', 'jetVal', String(Math.round(jetPct * 100)));

    // tool panel
    setText('hud-tool-name', 'toolName', d.tool.name);
    setText('hud-tool-stats', 'toolStats', toolLine(d.tool, d.toolStats));
    if (ui.hudCache.toolIco !== d.toolIndex) {
      ui.hudCache.toolIco = d.toolIndex;
      $('hud-tool-ico').innerHTML = icon(d.tool.icon);
    }
    const radarRange = d.radarRange || RADAR_RANGE;
    setText('hud-scanner-dist', 'scanDist', d.scannerDist == null
      ? `RADAR · ${Math.round(radarRange)} M`
      : `ADER ${Math.max(0, Math.round(d.scannerDist))} M${d.scannerHeight == null ? '' : ` · ${fmtSigned(d.scannerHeight)} M`}`);
    drawRadar(d.radar, radarRange);

    // cargo + ship
    updateCargoShip(d);

    // crosshair + target
    const cross = $('hud-crosshair');
    const fg = $('mine-ring');
    const tEl = $('hud-target');
    if (d.aimInfo) {
      const a = d.aimInfo;
      tEl.classList.remove('hidden');
      cross.classList.add('active');
      cross.classList.toggle('full', !!a.full);
      $('hud-target-dot').style.background = a.color;
      setText('hud-target-name', 'tName', a.name);
      setText('hud-target-pct', 'tPct', a.full ? 'FRACHTRAUM VOLL' : a.pct == null ? 'GESTEIN' : `${Math.round(a.pct * 100)} %`);
      const fill = $('hud-target-fill');
      if (ui.hudCache.tColor !== a.color) { ui.hudCache.tColor = a.color; fill.style.background = a.color; }
      const w = a.full ? 100 : a.pct == null ? 100 : Math.round(clamp(a.pct, 0, 1) * 100);
      if (ui.hudCache.tW !== w) { ui.hudCache.tW = w; fill.style.width = `${w}%`; }
      const off = Math.round(119.4 * (a.full ? 1 : a.pct == null ? 0 : 1 - clamp(a.pct, 0, 1)));
      if (fg && ui.hudCache.ringOff !== off) { ui.hudCache.ringOff = off; fg.style.strokeDashoffset = `${off}`; }
    } else {
      tEl.classList.add('hidden');
      cross.classList.remove('active');
      cross.classList.remove('full');
    }

    // weapon cooldown bar under the crosshair (fills up while the tool reloads)
    const coolEl = $('hud-cool');
    if (coolEl) {
      const c = d.cool;
      const showCool = !!(c && c.active);
      if (ui.hudCache.coolOn !== showCool) {
        ui.hudCache.coolOn = showCool;
        coolEl.classList.toggle('hidden', !showCool);
      }
      if (showCool) {
        const cw = Math.round(clamp(c.frac, 0, 1) * 100);
        if (ui.hudCache.coolW !== cw) {
          ui.hudCache.coolW = cw;
          const fill = $('hud-cool-fill');
          if (fill) fill.style.width = `${cw}%`;
        }
        const hot = c.heat >= 0.92;
        if (ui.hudCache.coolHot !== hot) {
          ui.hudCache.coolHot = hot;
          coolEl.classList.toggle('hot', hot);
        }
      }
    }

    // prompt
    if (d.nearInteract && !d.aimInfo) {
      ui.setPrompt(d.nearInteract === 'lander' ? 'Lander besteigen · Zur Raumstation' : 'Benutzen');
    } else {
      ui.setPrompt(null);
    }

    // low air (never inside the station)
    const low = airPct <= 0.25 && !$('hud').classList.contains('inside');
    if (ui.hudCache.low !== low) {
      ui.hudCache.low = low;
      $('hud-vignette').classList.toggle('low', low);
      $('hud-warning').classList.toggle('hidden', !low);
    }

    // desktop key hints only without touch controls
    const touchOn = document.body.classList.contains('touch-ui');
    if (ui.hudCache.touchUi !== touchOn) {
      ui.hudCache.touchUi = touchOn;
      const hints = $('na-hints');
      if (hints) hints.classList.toggle('hidden', touchOn);
    }
  };
}
