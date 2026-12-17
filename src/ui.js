import { icon } from './icons.js';
import {
  ITEMS, ITEM_ORDER, TOOLS, CATEGORIES, CATEGORY_TITLES, UPGRADES, TOTAL_UPGRADE_LEVELS,
  ASTEROID_TOTAL, upgradeCost, asteroidClock, DEFAULT_SETTINGS, QUALITY_NAMES, FPS_OPTIONS,
  SCALE_OPTIONS, cargoWeight, cargoValueOf, fmtInt, fmtKg, fmtDuration, fmtDate, fmtSpace, fmtTime,
} from './data.js';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const chev = (dir) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="${dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const fmt1 = (n) => n.toFixed(1).replace('.', ',');

const SETTINGS_TABS = [
  { id: 'grafik', name: 'Grafik', color: 'yellow' },
  { id: 'audio', name: 'Audio', color: 'pink' },
  { id: 'spiel', name: 'Spiel', color: 'orange' },
  { id: 'steuerung', name: 'Steuerung', color: 'teal' },
];

const SETTINGS_ROWS = {
  grafik: [
    { key: 'quality', label: 'Grafikqualität', type: 'stepper', options: QUALITY_NAMES, get: (s) => s.quality, set: (s, v) => { s.quality = v; } },
    { key: 'renderScale', label: 'Renderauflösung', type: 'stepper', options: SCALE_OPTIONS.map((v) => `${v} %`), get: (s) => SCALE_OPTIONS.indexOf(s.renderScale), set: (s, v) => { s.renderScale = SCALE_OPTIONS[v]; } },
    { key: 'fov', label: 'Sichtfeld', type: 'slider', min: 60, max: 110, step: 5, fmt: (v) => `${v}°`, get: (s) => s.fov, set: (s, v) => { s.fov = v; } },
    { key: 'fpsLimit', label: 'FPS-Limit', type: 'stepper', options: ['Unbegrenzt', '30', '60', '120', '144'], get: (s) => FPS_OPTIONS.indexOf(s.fpsLimit), set: (s, v) => { s.fpsLimit = FPS_OPTIONS[v]; } },
    { key: 'shake', label: 'Bildschirm-Erschütterung', type: 'toggle', get: (s) => s.shake, set: (s, v) => { s.shake = v; } },
  ],
  audio: [
    { key: 'volume', label: 'Gesamtlautstärke', type: 'slider', min: 0, max: 100, step: 10, fmt: (v) => `${v} %`, get: (s) => s.volume, set: (s, v) => { s.volume = v; } },
    { key: 'sfx', label: 'Soundeffekte', type: 'toggle', get: (s) => s.sfx, set: (s, v) => { s.sfx = v; } },
  ],
  spiel: [
    { key: 'sensitivity', label: 'Mausempfindlichkeit', type: 'slider', min: 0.4, max: 2, step: 0.1, fmt: (v) => `${v.toFixed(1).replace('.', ',')}×`, get: (s) => s.sensitivity, set: (s, v) => { s.sensitivity = Math.round(v * 10) / 10; } },
    { key: 'bob', label: 'Kamera-Wippen beim Gehen', type: 'toggle', get: (s) => s.bob, set: (s, v) => { s.bob = v; } },
    { key: 'autosave', label: 'Automatisch speichern', type: 'toggle', get: (s) => s.autosave, set: (s, v) => { s.autosave = v; } },
  ],
  steuerung: [],
};

const CONTROLS = [
  ['Bewegen', ['W', 'A', 'S', 'D']],
  ['Umsehen', ['Maus']],
  ['Gestein abbauen', ['LMT']],
  ['Werkzeug wählen', ['1', '2', '3', '4', '5', '6']],
  ['Werkzeug wechseln', ['Q', 'Mausrad']],
  ['Benutzen (Lander, Terminals, Holo-Tisch)', ['E']],
  ['Springen / Jetpack', ['Leertaste']],
  ['Sprint', ['Shift']],
  ['Helmlampe', ['F']],
  ['Pause', ['Esc']],
  ['Mobil: Laufen', ['Joystick']],
  ['Mobil: Sprint', ['Joystick ganz vor']],
  ['Mobil: Umsehen', ['Wischen']],
  ['Mobil: Abbauen', ['Knopf halten']],
  ['Mobil: Springen / Jetpack', ['Sprung halten']],
  ['Mobil: Werkzeug wechseln', ['Werkzeug']],
  ['Mobil: Benutzen', ['Knopf »Station«']],
];

const RADAR_RANGE = 23;

export function createUI(handlers) {
  const ui = {
    mode: 'loading',
    settingsFrom: 'menu',
    sTab: 0, sRow: 0,
    tCat: 0, tRow: 0, tLocked: false,
    menuIndex: 0, menuButtons: [],
    pauseIndex: 0,
    hudCache: {},
    respawnTimer: null,
    menuHoverArmed: false,
    pauseHoverArmed: false,
    radar: null,
  };

  // -------------------------------------------------------------------------
  // Loading
  // -------------------------------------------------------------------------
  ui.setLoading = (p, text) => {
    const fill = $('loading-fill');
    if (fill) fill.style.width = `${Math.round(clamp(p, 0, 1) * 100)}%`;
    if (text) $('loading-status').textContent = text;
  };

  // -------------------------------------------------------------------------
  // Static icons
  // -------------------------------------------------------------------------
  $('term-coin').innerHTML = icon('coin');
  $('click-icon').innerHTML = icon('mouse');
  $('respawn-icon').innerHTML = icon('o2');
  $('confirm-icon').innerHTML = icon('warning');
  $('quit-icon').innerHTML = icon('rocket');
  $('win-icon').innerHTML = icon('rocket');

  // -------------------------------------------------------------------------
  // Menu
  // -------------------------------------------------------------------------
  ui.showMenu = (saveInfo) => {
    ui.mode = 'menu';
    $('loading').classList.add('hidden');
    $('hud').classList.add('hidden');
    $('screen-menu').classList.remove('hidden');
    ui.closeAllModals();
    const items = [];
    if (saveInfo) items.push({ action: 'continue', label: 'Weiterspielen' });
    items.push({ action: 'new', label: saveInfo ? 'Neues Spiel' : 'Spielen' });
    items.push({ action: 'settings', label: 'Einstellungen' });
    items.push({ action: 'quit', label: 'Beenden' });
    ui.menuButtons = items;
    ui.menuIndex = 0;
    ui.menuHoverArmed = false;
    const list = $('menu-list');
    list.innerHTML = items.map((it, i) => `<li><button data-action="${it.action}" data-idx="${i}" class="${i === 0 ? 'selected' : ''}"><span class="arrow">${icon('play')}</span><span>${it.label}</span></button></li>`).join('');
    const card = $('save-card');
    if (saveInfo) {
      card.hidden = false; card.classList.remove('hidden');
      $('save-line1').textContent = `TAG ${saveInfo.day} – ${fmtDuration(saveInfo.playtime)} gespielt`;
      $('save-line2').textContent = `${fmtInt(saveInfo.credits)} cr – gespeichert: ${fmtDate(saveInfo.savedAt)}`;
      $('menu-delete-btn').hidden = false; $('menu-delete-btn').classList.remove('hidden');
    } else {
      card.hidden = true; card.classList.add('hidden');
      $('menu-delete-btn').hidden = true; $('menu-delete-btn').classList.add('hidden');
    }
  };

  const setMenuIndex = (i) => {
    const n = ui.menuButtons.length;
    if (!n) return;
    ui.menuIndex = (i + n) % n;
    document.querySelectorAll('#menu-list button').forEach((b, k) => b.classList.toggle('selected', k === ui.menuIndex));
  };

  const activateMenu = (action) => {
    audio.init();
    if (action === 'settings') { audio.click(); ui.openSettings('menu', 0); return; }
    if (action === 'quit') { audio.click(); ui.showQuit(); return; }
    audio.click();
    handlers.onMenuAction(action);
  };

  $('menu-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (btn) activateMenu(btn.dataset.action);
  });
  $('menu-list').addEventListener('mousemove', () => { ui.menuHoverArmed = true; });
  $('menu-list').addEventListener('mouseover', (e) => {
    if (!ui.menuHoverArmed) return;
    const btn = e.target.closest('button[data-idx]');
    if (btn && Number(btn.dataset.idx) !== ui.menuIndex) { setMenuIndex(Number(btn.dataset.idx)); audio.hover(); }
  });
  $('menu-controls-btn').addEventListener('click', () => { audio.init(); audio.click(); ui.openSettings('menu', 3); });
  $('menu-delete-btn').addEventListener('click', () => { audio.click(); ui.showConfirm(); });
  $('confirm-cancel').addEventListener('click', () => { audio.close(); ui.hideConfirm(); });
  $('confirm-ok').addEventListener('click', () => { audio.deny(); ui.hideConfirm(); handlers.onMenuAction('delete'); });

  // -------------------------------------------------------------------------
  // Settings
  // -------------------------------------------------------------------------
  const settings = () => handlers.getSettings();

  const renderSettings = () => {
    const tabsEl = $('settings-tabs');
    tabsEl.innerHTML = SETTINGS_TABS.map((t, i) => `<button class="tab tab-${t.color} ${i === ui.sTab ? 'active' : ''}" data-tab="${i}" role="tab" aria-selected="${i === ui.sTab}">${t.name}</button>`).join('');
    const tab = SETTINGS_TABS[ui.sTab];
    const rowsEl = $('settings-rows');
    if (tab.id === 'steuerung') {
      rowsEl.innerHTML = `<div class="controls-grid">${CONTROLS.map(([label, keys]) => `<div class="control-item"><span>${label}</span><span class="keys">${keys.map((k) => `<span class="key">${k}</span>`).join('')}</span></div>`).join('')}</div>`;
      return;
    }
    const rows = SETTINGS_ROWS[tab.id];
    ui.sRow = clamp(ui.sRow, 0, rows.length - 1);
    const s = settings();
    rowsEl.innerHTML = rows.map((r, i) => {
      const sel = i === ui.sRow ? 'selected' : '';
      const val = r.get(s);
      if (r.type === 'stepper') {
        return `<div class="set-row ${sel}" data-row="${i}"><span class="set-label">${r.label}</span><div class="set-control"><button class="stepper-btn" data-dir="-1" aria-label="verringern">${chev(-1)}</button><span class="set-value">${r.options[val]}</span><button class="stepper-btn" data-dir="1" aria-label="erhöhen">${chev(1)}</button></div></div>`;
      }
      if (r.type === 'slider') {
        return `<div class="set-row ${sel}" data-row="${i}"><span class="set-label">${r.label}</span><div class="set-control"><input type="range" class="slider" data-row="${i}" min="${r.min}" max="${r.max}" step="${r.step}" value="${val}" aria-label="${r.label}"><span class="set-value" style="min-width:70px">${r.fmt(val)}</span></div></div>`;
      }
      return `<div class="set-row ${sel}" data-row="${i}"><span class="set-label">${r.label}</span><div class="set-control"><button class="toggle ${val ? 'on' : ''}" data-row="${i}" aria-pressed="${!!val}" aria-label="${r.label}">${icon('check')}</button></div></div>`;
    }).join('');
  };

  const currentSettingRows = () => SETTINGS_ROWS[SETTINGS_TABS[ui.sTab].id] || [];

  const changeSetting = (rowIdx, dir) => {
    const rows = currentSettingRows();
    const r = rows[rowIdx];
    if (!r) return;
    const s = settings();
    const cur = r.get(s);
    if (r.type === 'stepper') {
      const n = r.options.length;
      r.set(s, (cur + dir + n) % n);
    } else if (r.type === 'toggle') {
      r.set(s, !cur);
    } else if (r.type === 'slider') {
      const next = clamp(Math.round((cur + dir * r.step) * 10) / 10, r.min, r.max);
      if (next === cur) return;
      r.set(s, next);
    }
    audio.click();
    handlers.onSettingsChange();
    renderSettings();
  };

  const selectSettingRow = (i) => {
    const rows = currentSettingRows();
    if (!rows.length) return;
    ui.sRow = clamp(i, 0, rows.length - 1);
    document.querySelectorAll('#settings-rows .set-row').forEach((el, k) => el.classList.toggle('selected', k === ui.sRow));
  };

  $('settings-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (!tab) return;
    ui.sTab = Number(tab.dataset.tab);
    ui.sRow = 0;
    audio.click();
    renderSettings();
  });
  $('settings-rows').addEventListener('click', (e) => {
    const stepBtn = e.target.closest('.stepper-btn');
    if (stepBtn) {
      const row = Number(stepBtn.closest('.set-row').dataset.row);
      ui.sRow = row;
      changeSetting(row, Number(stepBtn.dataset.dir));
      return;
    }
    const toggle = e.target.closest('.toggle');
    if (toggle) {
      const row = Number(toggle.dataset.row);
      ui.sRow = row;
      changeSetting(row, 1);
      return;
    }
    const rowEl = e.target.closest('.set-row');
    if (rowEl) { selectSettingRow(Number(rowEl.dataset.row)); }
  });
  $('settings-rows').addEventListener('mouseover', (e) => {
    const rowEl = e.target.closest('.set-row');
    if (rowEl) { const i = Number(rowEl.dataset.row); if (i !== ui.sRow) selectSettingRow(i); }
  });
  $('settings-rows').addEventListener('input', (e) => {
    const input = e.target.closest('input.slider');
    if (!input) return;
    const rowIdx = Number(input.dataset.row);
    const r = currentSettingRows()[rowIdx];
    if (!r) return;
    const s = settings();
    r.set(s, Number(input.value));
    const valEl = input.parentElement.querySelector('.set-value');
    if (valEl) valEl.textContent = r.fmt(r.get(s));
    handlers.onSettingsChange();
  });
  $('settings-back').addEventListener('click', () => { audio.click(); ui.closeSettings(); });
  $('settings-reset').addEventListener('click', () => {
    Object.assign(settings(), DEFAULT_SETTINGS);
    audio.click();
    handlers.onSettingsChange();
    renderSettings();
  });

  ui.openSettings = (from, tab = 0) => {
    ui.settingsFrom = from;
    ui.sTab = tab;
    ui.sRow = 0;
    ui.mode = 'settings';
    if (from === 'pause') $('pause-modal').classList.add('hidden');
    $('settings-modal').classList.remove('hidden');
    renderSettings();
  };
  ui.closeSettings = () => {
    $('settings-modal').classList.add('hidden');
    audio.close();
    handlers.onSettingsClose(ui.settingsFrom);
  };

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------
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

  const drawRadar = (r) => {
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
    const map = (x, z) => [cx + (x / RADAR_RANGE) * R, cy - (z / RADAR_RANGE) * R];
    // ore veins
    for (const v of r.veins) {
      const [x, y] = map(v.x, v.z);
      if (Math.hypot(x - cx, y - cy) > R - 3) continue;
      const rad = Math.max(2.2, (v.r * 0.5 / RADAR_RANGE) * R);
      c.globalAlpha = 0.28;
      c.fillStyle = hex(v.glow);
      c.beginPath(); c.arc(x, y, rad * 1.9, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
    }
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
      const lim = RADAR_RANGE * 0.94;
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
    if (tool.kind === 'melee') return `Schlag ${fmt1(ts.power)} · ∅ ${fmt1(ts.radius)} m · ${fmt1(ts.range)} m`;
    if (tool.kind === 'drill') return `Bohren ${fmt1(ts.power * ts.rate)}/s · ∅ ${fmt1(ts.radius)} m · ${fmt1(ts.range)} m`;
    if (tool.kind === 'beam') return `Leistung ${fmt1(ts.power * ts.rate)}/s · ${fmt1(ts.range)} m`;
    return `Salve ${fmt1(tool.interval / ts.rate)} s · ∅ ${fmt1(ts.radius)} m · ${fmt1(ts.range)} m`;
  };

  ui.showHUD = () => {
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
    if (on) $('hud-target').classList.add('hidden');
    if (!on) ui.setPrompt(null);
    ui.hudCache = {};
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
    if (d.ship) {
      setText('hud-ship-val', 'shipVal', `${d.shipLevels} / ${d.shipMax}`);
      const shipKey = d.ship.map((g) => g.lv).join('');
      if (ui.hudCache.shipKey !== shipKey) {
        ui.hudCache.shipKey = shipKey;
        $('hud-ship-row').innerHTML = d.ship.map((g) => `<span class="na-gun">${Array.from({ length: g.max }, (_, k) => `<i class="${k < g.lv ? 'on' : ''}"${k < g.lv ? ` style="background:${g.color};box-shadow:0 0 6px ${g.color}"` : ''}></i>`).join('')}</span>`).join('');
      }
    }
  };

  ui.updateInsideHUD = (d) => {
    setText('hud-remaining', 'remaining', fmtSpace(d.remaining));
    setText('hud-day', 'day', String(d.day));
    setText('hud-impact', 'impact', String(d.impactIn));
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
    setText('hud-impact', 'impact', String(d.impactIn));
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
    setText('hud-scanner-dist', 'scanDist', d.scannerDist == null ? 'KEINE ADER' : `ADER ${Math.max(0, Math.round(d.scannerDist))} M`);
    drawRadar(d.radar);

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

    // low air
    const low = airPct <= 0.25;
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

  // -------------------------------------------------------------------------
  // Toasts
  // -------------------------------------------------------------------------
  ui.toast = (text, kind = '', iconName = 'check') => {
    const box = $('hud-toasts');
    if (!box) return;
    while (box.children.length >= 5) box.removeChild(box.firstChild);
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<span class="t-icon">${icon(iconName)}</span><span>${text}</span>`;
    box.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 220);
    }, 2800);
  };

  // -------------------------------------------------------------------------
  // Space station NA-1: trade rocket, ship guns, ship upgrades, tools, suit
  // -------------------------------------------------------------------------
  const state = () => handlers.getState();
  const ownedCargo = (st) => ITEM_ORDER.filter((id) => (st.cargo[id] || 0) > 0);
  const groupTitle = (catId, u) => {
    if (catId === 'schiff') return u.cat === 'geschuetze' ? 'GESCHÜTZE' : 'SCHIFFSAUSBAU';
    if (catId === 'werkzeuge') return u.tool ? 'WERKZEUGE' : 'WERKZEUG-VERBESSERUNGEN';
    if (catId === 'anzug') return 'ANZUG-MODULE';
    if (catId === 'lander') return 'LANDER-SERVICE';
    return '';
  };
  const stationList = () => {
    const id = CATEGORIES[ui.tCat].id;
    if (id === 'schiff') return UPGRADES.filter((u) => u.cat === 'geschuetze' || u.cat === 'schiff');
    return UPGRADES.filter((u) => u.cat === id);
  };
  const stationRows = () => (CATEGORIES[ui.tCat].id === 'handel' ? Math.max(1, ownedCargo(state()).length) : stationList().length);

  const setStatsRows = (rows) => {
    $('detail-stats').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  };

  const renderStation = () => {
    const st = state();
    const stats = handlers.getStats();
    const cat = CATEGORIES[ui.tCat];
    const locked = cat.id === 'schiff';
    ui.tLocked = locked;
    const tabsEl = $('terminal-tabs');
    tabsEl.classList.toggle('locked', locked);
    tabsEl.innerHTML = locked ? '' : CATEGORIES.map((c, i) => `<button class="tab tab-${c.color} clickable ${i === ui.tCat ? 'active' : ''}" data-cat="${i}">${c.name}</button>`).join('');
    const hints = $('term-hints');
    if (hints) {
      hints.innerHTML = locked
        ? '<span><span class="key">W</span><span class="key">S</span> wählen</span><span><span class="key">Enter</span> kaufen / anbauen</span><span><span class="key">Esc</span> schließen</span>'
        : '<span><span class="key">W</span><span class="key">S</span> wählen</span><span><span class="key">A</span><span class="key">D</span> Reiter</span><span><span class="key">Enter</span> kaufen</span><span><span class="key">Esc</span> schließen</span>';
    }
    $('term-title').textContent = CATEGORY_TITLES[cat.id] || cat.name.toUpperCase();
    $('term-credits').textContent = fmtInt(st.credits);
    const installed = UPGRADES.reduce((s, u) => s + (st.upgrades[u.id] || 0), 0);
    const rowsEl = $('upgrade-rows');
    const buy = $('detail-buy');

    if (cat.id === 'handel') {
      const owned = ownedCargo(st);
      const total = owned.reduce((s, id) => s + st.cargo[id], 0);
      const sellMul = stats.sellMul || 1;
      const value = cargoValueOf(st.cargo, sellMul);
      $('term-installed-label').textContent = 'GEWICHT';
      $('term-installed').textContent = `${fmtKg(cargoWeight(st.cargo))} / ${fmtKg(stats.cargoMax)} kg`;
      if (owned.length === 0) {
        ui.tRow = 0;
        rowsEl.innerHTML = `<div class="empty-state"><span class="empty-icon">${icon('cargo')}</span><h3>Frachtraum leer</h3><p>Grabe Gestein und Erz ab. Die Handelsrakete bringt deine ganze Ladung zur Erde.</p></div>`;
      } else {
        ui.tRow = clamp(ui.tRow, 0, owned.length - 1);
        rowsEl.innerHTML = owned.map((id, i) => {
          const it = ITEMS[id];
          const n = st.cargo[id];
          const unit = Math.round(it.value * sellMul);
          return `<div class="sell-row ${i === ui.tRow ? 'selected' : ''}" data-row="${i}"><span class="sell-icon">${icon(it.icon)}</span><span class="sell-name">${it.name}</span><span class="sell-count">× ${n}</span><span class="sell-line">${fmtInt(unit)} cr · <b>${fmtInt(Math.round(it.value * n * sellMul))} cr</b></span></div>`;
        }).join('');
      }
      $('detail-icon').innerHTML = icon('rocket');
      $('detail-cat').textContent = 'Fracht zur Erde';
      $('detail-name').textContent = 'Handelsrakete';
      $('detail-desc').textContent = owned.length
        ? 'Die Handelsrakete bringt deine gesamte Fracht – Gestein und Erz – zur Erde und zahlt den vollen Wert sofort aus.'
        : 'Sobald du Gestein oder Erz an Bord hast, bringt die Handelsrakete deine Ladung zur Erde.';
      const statRows = [
        ['FRACHT', `${fmtSpace(total)} Stück`],
        ['GEWICHT', `${fmtKg(cargoWeight(st.cargo))} kg`],
        ['ERLÖS', `${fmtInt(value)} cr`],
      ];
      if (sellMul > 1.001) statRows.push(['VERDICHTER', `+${Math.round((sellMul - 1) * 100)} %`]);
      setStatsRows(statRows);
      buy.disabled = value <= 0;
      buy.innerHTML = value > 0 ? `Handelsrakete starten<span class="buy-sub">+${fmtInt(value)} cr</span>` : 'Handelsrakete starten';
      return;
    }

    const list = stationList();
    ui.tRow = clamp(ui.tRow, 0, list.length - 1);
    $('term-installed-label').textContent = cat.id === 'schiff' ? 'GESCHÜTZE + AUSBAU' : 'MONTIERT';
    $('term-installed').textContent = `${installed} / ${TOTAL_UPGRADE_LEVELS}`;
    let lastGroup = null;
    rowsEl.innerHTML = list.map((u, i) => {
      const lv = st.upgrades[u.id] || 0;
      const maxed = lv >= u.max;
      const pips = Array.from({ length: u.max }, (_, k) => `<span class="pip ${k < lv ? 'on' : ''}"></span>`).join('');
      const status = u.tool ? (maxed ? 'Im Besitz' : 'Nicht gekauft') : (maxed ? 'Max. Stufe' : `Stufe ${lv}/${u.max}`);
      const grp = groupTitle(cat.id, u);
      const head = grp && grp !== lastGroup ? `<div class="up-group">${grp}</div>` : '';
      lastGroup = grp;
      return `${head}<div class="up-row ${i === ui.tRow ? 'selected' : ''} ${u.tool ? 'tool-row' : ''}" data-row="${i}"><span class="up-icon">${icon(u.icon)}</span><span class="up-name">${u.name}</span><span class="up-right"><span class="pips">${pips}</span><span class="up-status ${maxed ? 'max' : ''}">${status}</span></span></div>`;
    }).join('');
    const u = list[ui.tRow];
    const lv = st.upgrades[u.id] || 0;
    const maxed = lv >= u.max;
    const cost = maxed ? 0 : upgradeCost(u, lv);
    const afford = st.credits >= cost;
    $('detail-icon').innerHTML = icon(u.icon);
    $('detail-cat').textContent = u.cat === 'geschuetze' ? 'Geschütz · montiert' : cat.name;
    $('detail-name').textContent = u.name;
    $('detail-desc').textContent = u.desc;
    if (u.tool) {
      const tool = TOOLS.find((t) => t.id === u.id);
      setStatsRows([
        ['SCHADEN', tool ? fmt1(tool.power) : '–'],
        ['RADIUS', tool ? `${fmt1(tool.radius)} m` : '–'],
        ['REICHWEITE', tool ? `${fmt1(tool.range)} m` : '–'],
        ['KOSTEN', maxed ? '–' : `${fmtInt(cost)} cr`],
      ]);
    } else {
      setStatsRows([
        ['STUFE', `${lv} / ${u.max}`],
        ['JETZT', u.now(lv)],
        ['DANACH', maxed ? '–' : u.next(lv)],
        ['KOSTEN', maxed ? '–' : `${fmtInt(cost)} cr`],
      ]);
    }
    if (maxed) { buy.textContent = u.tool ? 'Im Besitz' : 'Max. Stufe'; buy.disabled = true; }
    else if (!afford) { buy.textContent = 'Zu wenig Credits'; buy.disabled = true; }
    else { buy.textContent = u.tool ? 'Kaufen' : (u.cat === 'geschuetze' ? 'Kaufen & montieren' : 'Installieren'); buy.disabled = false; }
  };

  const tradeSelected = () => {
    const st = state();
    if (ownedCargo(st).length === 0) { audio.deny(); return; }
    handlers.onSendTrade();
    renderStation();
  };

  const buySelected = () => {
    const cat = CATEGORIES[ui.tCat];
    if (cat.id === 'handel') { tradeSelected(); return; }
    const list = stationList();
    const u = list[ui.tRow];
    if (!u) return;
    const ok = handlers.onBuyUpgrade(u.id);
    if (!ok) audio.deny();
    renderStation();
  };

  ui.openStation = (tab = 'handel') => {
    ui.mode = 'station';
    const idx = CATEGORIES.findIndex((c) => c.id === tab);
    ui.tCat = idx >= 0 ? idx : 0; ui.tRow = 0;
    ui.tLocked = CATEGORIES[ui.tCat].id === 'schiff';
    $('hud').classList.add('hidden');
    $('terminal-modal').classList.remove('hidden');
    renderStation();
  };
  ui.closeStation = () => {
    $('terminal-modal').classList.add('hidden');
    $('hud').classList.remove('hidden');
    ui.tLocked = false;
    ui.hudCache = {};
    ui.mode = 'playing';
    audio.close();
    handlers.onCloseStation();
  };

  $('terminal-tabs').addEventListener('click', (e) => {
    if (ui.tLocked) return;
    const tab = e.target.closest('[data-cat]');
    if (!tab) return;
    ui.tCat = Number(tab.dataset.cat); ui.tRow = 0; audio.click(); renderStation();
  });
  $('upgrade-rows').addEventListener('click', (e) => {
    const row = e.target.closest('.up-row, .sell-row');
    if (!row) return;
    ui.tRow = Number(row.dataset.row); audio.click(); renderStation();
  });
  $('upgrade-rows').addEventListener('mouseover', (e) => {
    const row = e.target.closest('.up-row, .sell-row');
    if (!row) return;
    const i = Number(row.dataset.row);
    if (i !== ui.tRow) { ui.tRow = i; renderStation(); }
  });
  $('detail-buy').addEventListener('click', () => buySelected());
  $('terminal-close').addEventListener('click', () => { audio.click(); ui.closeStation(); });
  ui.refreshStation = () => { if (ui.mode === 'station') renderStation(); };


  // -------------------------------------------------------------------------
  // Pause
  // -------------------------------------------------------------------------
  const PAUSE_ITEMS = [
    { action: 'resume', label: 'Weiter' },
    { action: 'settings', label: 'Einstellungen' },
    { action: 'menu', label: 'Speichern & Hauptmenü' },
  ];

  const renderPause = () => {
    $('pause-list').innerHTML = PAUSE_ITEMS.map((it, i) => `<li><button data-action="${it.action}" data-idx="${i}" class="${i === ui.pauseIndex ? 'selected' : ''}"><span class="arrow">${icon('play')}</span><span>${it.label}</span></button></li>`).join('');
    const st = state();
    const clock = asteroidClock(st.progress || 0);
    const remaining = ASTEROID_TOTAL - (st.progress || 0);
    $('pause-stats').innerHTML = `TAG ${clock.day} · ${fmtDuration(st.stats.playtime)} gespielt · ${fmtInt(st.credits)} cr<br>Asteroid: ${fmtSpace(remaining)} m³ übrig · Abgebaut: ${fmtSpace(st.stats.dug || 0)} m³ · Verloren: ${fmtKg(st.stats.lostCargo)} kg`;
  };
  const setPauseIndex = (i) => {
    ui.pauseIndex = (i + PAUSE_ITEMS.length) % PAUSE_ITEMS.length;
    document.querySelectorAll('#pause-list button').forEach((b, k) => b.classList.toggle('selected', k === ui.pauseIndex));
  };
  const activatePause = (action) => {
    if (action === 'settings') { audio.click(); ui.openSettings('pause', 0); return; }
    audio.click();
    handlers.onPauseAction(action);
  };

  ui.openPause = () => {
    ui.mode = 'paused';
    ui.pauseIndex = 0;
    ui.pauseHoverArmed = false;
    $('pause-modal').classList.remove('hidden');
    renderPause();
  };
  ui.closePause = () => { $('pause-modal').classList.add('hidden'); };

  $('pause-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (btn) activatePause(btn.dataset.action);
  });
  $('pause-list').addEventListener('mousemove', () => { ui.pauseHoverArmed = true; });
  $('pause-list').addEventListener('mouseover', (e) => {
    if (!ui.pauseHoverArmed) return;
    const btn = e.target.closest('button[data-idx]');
    if (btn) { const i = Number(btn.dataset.idx); if (i !== ui.pauseIndex) { setPauseIndex(i); audio.hover(); } }
  });

  // -------------------------------------------------------------------------
  // Overlays
  // -------------------------------------------------------------------------
  ui.showClickHint = (on) => { $('click-overlay').classList.toggle('hidden', !on); };

  ui.showRespawn = (lostKg, frac = 0.5) => {
    $('respawn-loss').textContent = lostKg > 0 ? `−${Math.round(frac * 100)} % Fracht verloren · ${fmtKg(lostKg)} kg` : 'Keine Fracht verloren';
    $('respawn-overlay').classList.remove('hidden');
    clearTimeout(ui.respawnTimer);
    ui.respawnTimer = setTimeout(() => { $('respawn-overlay').classList.add('hidden'); }, 2200);
  };

  ui.showConfirm = () => {
    ui.mode = 'confirm';
    $('confirm-overlay').classList.remove('hidden');
  };
  ui.hideConfirm = () => {
    $('confirm-overlay').classList.add('hidden');
    ui.mode = 'menu';
  };

  ui.showQuit = () => { ui.mode = 'quit'; $('quit-overlay').classList.remove('hidden'); };
  $('quit-back').addEventListener('click', () => {
    $('quit-overlay').classList.add('hidden');
    ui.mode = 'menu';
    handlers.onQuitBack();
  });

  ui.showWin = (stats) => {
    ui.mode = 'won';
    $('win-stats').innerHTML = `Spielzeit: <b>${fmtDuration(stats.playtime)}</b> · Abgebaut: <b>${fmtSpace(stats.dug)} m³</b><br>Schiffsgeschütze: <b>${fmtSpace(stats.shipDug)} m³</b> · Verdient: <b>${fmtInt(stats.earned)} cr</b>`;
    $('win-overlay').classList.remove('hidden');
  };
  ui.hideWin = () => { $('win-overlay').classList.add('hidden'); ui.mode = 'playing'; };
  $('win-continue').addEventListener('click', () => { audio.click(); handlers.onWinAction('continue'); });
  $('win-menu').addEventListener('click', () => { audio.click(); handlers.onWinAction('menu'); });

  ui.closeAllModals = () => {
    for (const id of ['settings-modal', 'terminal-modal', 'pause-modal', 'quit-overlay', 'respawn-overlay', 'click-overlay', 'confirm-overlay', 'win-overlay']) {
      $(id).classList.add('hidden');
    }
  };

  // -------------------------------------------------------------------------
  // Global keyboard for UI modes
  // -------------------------------------------------------------------------
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (ui.mode === 'menu') {
      if (code === 'KeyW' || code === 'ArrowUp') { e.preventDefault(); setMenuIndex(ui.menuIndex - 1); audio.hover(); }
      else if (code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); setMenuIndex(ui.menuIndex + 1); audio.hover(); }
      else if (code === 'Enter' || code === 'NumpadEnter') {
        e.preventDefault();
        const it = ui.menuButtons[ui.menuIndex];
        if (it) activateMenu(it.action);
      }
      return;
    }
    if (ui.mode === 'paused') {
      if (code === 'KeyW' || code === 'ArrowUp') { e.preventDefault(); setPauseIndex(ui.pauseIndex - 1); audio.hover(); }
      else if (code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); setPauseIndex(ui.pauseIndex + 1); audio.hover(); }
      else if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); activatePause(PAUSE_ITEMS[ui.pauseIndex].action); }
      else if (code === 'Escape') { e.preventDefault(); audio.close(); handlers.onPauseAction('resume'); }
      return;
    }
    if (ui.mode === 'settings') {
      const rows = currentSettingRows();
      if (code === 'Escape') { e.preventDefault(); ui.closeSettings(); return; }
      if (code === 'KeyA' || code === 'ArrowLeft') { e.preventDefault(); if (rows.length) changeSetting(ui.sRow, -1); return; }
      if (code === 'KeyD' || code === 'ArrowRight') { e.preventDefault(); if (rows.length) changeSetting(ui.sRow, 1); return; }
      if (code === 'KeyW' || code === 'ArrowUp') { e.preventDefault(); if (rows.length) { selectSettingRow(ui.sRow - 1); audio.hover(); } return; }
      if (code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); if (rows.length) { selectSettingRow(ui.sRow + 1); audio.hover(); } return; }
      if (code === 'KeyQ' || code === 'BracketLeft') { e.preventDefault(); ui.sTab = (ui.sTab + SETTINGS_TABS.length - 1) % SETTINGS_TABS.length; ui.sRow = 0; audio.click(); renderSettings(); return; }
      if (code === 'KeyE' || code === 'BracketRight') { e.preventDefault(); ui.sTab = (ui.sTab + 1) % SETTINGS_TABS.length; ui.sRow = 0; audio.click(); renderSettings(); return; }
      if (code === 'Enter' || code === 'NumpadEnter') {
        e.preventDefault();
        if (rows[ui.sRow]) changeSetting(ui.sRow, 1);
      }
      return;
    }
    if (ui.mode === 'station') {
      const count = stationRows();
      if (code === 'Escape') { e.preventDefault(); ui.closeStation(); return; }
      if (code === 'KeyW' || code === 'ArrowUp') { e.preventDefault(); ui.tRow = (ui.tRow + count - 1) % count; audio.hover(); renderStation(); return; }
      if (code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); ui.tRow = (ui.tRow + 1) % count; audio.hover(); renderStation(); return; }
      if (!ui.tLocked) {
        if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyQ') { e.preventDefault(); ui.tCat = (ui.tCat + CATEGORIES.length - 1) % CATEGORIES.length; ui.tRow = 0; audio.click(); renderStation(); return; }
        if (code === 'KeyD' || code === 'ArrowRight' || code === 'KeyE') { e.preventDefault(); ui.tCat = (ui.tCat + 1) % CATEGORIES.length; ui.tRow = 0; audio.click(); renderStation(); return; }
      }
      if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); buySelected(); return; }
      return;
    }
    if (ui.mode === 'won') {
      if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); $('win-continue').click(); }
      return;
    }
    if (ui.mode === 'quit') {
      if (code === 'Escape' || code === 'Enter') { e.preventDefault(); $('quit-back').click(); }
      return;
    }
    if (ui.mode === 'confirm') {
      if (code === 'Escape') { e.preventDefault(); audio.close(); ui.hideConfirm(); }
      else if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); $('confirm-ok').click(); }
    }
  });

  return ui;
}
