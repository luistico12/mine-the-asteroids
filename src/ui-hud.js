import { icon } from './icons.js';
import { fmtKg, fmtSpace, fmtTime } from './data.js';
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

  const drawRadar = (r, range = RADAR_RANGE) => {
    const rd = getRadar();
    if (!rd || !r) return;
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
    if (tool.kind === 'melee') return `Hieb ∅ ${fmt1(ts.radius)} m · Tiefe ${fmt1(ts.depth)} m · ${fmt1(ts.range)} m`;
    if (tool.kind === 'drill') return `Bohren ∅ ${fmt1(ts.radius)} m · Tiefe ${fmt1(ts.depth)} m · ${fmt1(ts.range)} m`;
    if (tool.kind === 'beam') return `Strahl ∅ ${fmt1(ts.radius)} m · Tiefe ${fmt1(ts.depth)} m · ${fmt1(ts.range)} m`;
    return `Salve ${fmt1(tool.interval / ts.rate)} s · Tiefe ${fmt1(ts.depth)} m · ∅ ${fmt1(ts.radius)} m`;
  };

  ui.showHUD = () => {
    if (ui.closeAllModals) ui.closeAllModals();
    $('screen-menu').classList.add('hidden');
    $('hud').classList.remove('hidden', 'inside');
    ui.hudCache = {};
    ui.radar = null;
    ui.mode = 'playing';
  };

  // Inside the station the HUD is reduced: the interior sets the prompt itself.
  ui.setInterior = (on) => {
    on = !!on;
    $('hud').classList.toggle('inside', on);
    for (const el of document.querySelectorAll('#hud .na-scanner, #hud-crosshair, #hud-waypoint, #na-hints, #hud-vignette')) el.classList.toggle('hidden', on);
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
      setText('hud-ship-val', 'shipVal', `${d.shipCargo.units} / ${d.shipCargo.max}`);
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
    if (!noDeadline) setText('hud-impact', 'impact', String(d.impactIn));
  };

  ui.updateInsideHUD = (d) => {
    setText('hud-remaining', 'remaining', fmtSpace(d.remaining));
    setText('hud-day', 'day', String(d.day));
    setImpact(d);
    setText('hud-shift', 'shift', `−${fmtSpace(d.shiftM3)} m³ in dieser Schicht`);
    if (ui.hudCache.insideAir !== 1) {
      ui.hudCache.insideAir = 1;
      $('hud-o2-bar').style.width = '100%';
      $('hud-o2-bar').parentElement.classList.remove('mid', 'low');
      $('hud-jet-bar').style.width = '100%';
    }
    setText('hud-air-time', 'airTime', fmtTime(d.airTime));
    setText('hud-jet-val', 'jetVal', '100 %');
    updateCargoShip(d);
  };

  ui.updateHUD = (d) => {
    // top counter
    setText('hud-remaining', 'remaining', fmtSpace(d.remaining));
    setText('hud-day', 'day', String(d.day));
    setImpact(d);
    setText('hud-shift', 'shift', `−${fmtSpace(d.shiftM3)} m³ in dieser Schicht`);

    // lander waypoint
    const wp = $('hud-waypoint');
    if (wp) {
      wp.style.transform = `translate3d(${d.waypoint.x.toFixed(1)}px, ${d.waypoint.y.toFixed(1)}px, 0)`;
      wp.classList.toggle('edge', !d.waypoint.inFront);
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
    setText('hud-air-time', 'airTime', fmtTime(d.airTime));
    const jetPct = clamp(d.jetFrac, 0, 1);
    if (ui.hudCache.jetW !== Math.round(jetPct * 100)) {
      ui.hudCache.jetW = Math.round(jetPct * 100);
      $('hud-jet-bar').style.width = `${jetPct * 100}%`;
    }
    setText('hud-jet-val', 'jetVal', `${Math.round(jetPct * 100)} %`);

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
