import { icon } from './icons.js';
import {
  ITEMS, ITEM_ORDER, CATEGORIES, UPGRADES, UPGRADE_BY_ID, TOTAL_UPGRADE_LEVELS, TOOLS,
  upgradeCost, DEFAULT_SETTINGS, QUALITY_NAMES, FPS_OPTIONS, SCALE_OPTIONS,
  cargoWeight, fmtInt, fmtKg, fmtDuration, fmtDate, fmtClock,
} from './data.js';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const chev = (dir) => `<svg viewBox="0 0 24 24" fill="none" stroke="#2c2a33" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="${dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;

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
  ['Boden abbauen', ['LMT']],
  ['Benutzen / Verkaufen', ['E']],
  ['Rover ein-/aussteigen', ['E']],
  ['Rover fahren', ['W', 'A', 'S', 'D']],
  ['Rover bremsen', ['Leertaste']],
  ['Springen / Jetpack', ['Leertaste']],
  ['Sprint', ['Shift']],
  ['Werkzeug wechseln', ['1', '2']],
  ['Lampe', ['F']],
  ['Pause', ['Esc']],
  ['Mobil: Laufen / Fahren', ['Joystick']],
  ['Mobil: Sprint', ['Joystick ganz vor']],
  ['Mobil: Umsehen', ['Wischen']],
  ['Mobil: Graben', ['Knopf halten']],
  ['Mobil: Springen / Jetpack', ['Sprung halten']],
  ['Mobil: Benutzen / Rover', ['Benutzen']],
];

const COMPASS_LABELS = { 0: 'N', 45: 'NO', 90: 'O', 135: 'SO', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };

export function createUI(handlers) {
  const ui = {
    mode: 'loading',
    settingsFrom: 'menu',
    sTab: 0, sRow: 0,
    tCat: 0, tRow: 0,
    sSellRow: 0,
    menuIndex: 0, menuButtons: [],
    pauseIndex: 0,
    compass: { ticks: [], labels: [], markers: [], width: 600, pxPerDeg: 4 },
    hudCache: {},
    respawnTimer: null,
    menuHoverArmed: false,
    pauseHoverArmed: false,
  };

  // -------------------------------------------------------------------------
  // Loading
  // -------------------------------------------------------------------------
  ui.setLoading = (p, text) => {
    const fill = $('loading-fill');
    if (fill) fill.style.width = `${Math.round(clamp(p, 0, 1) * 100)}%`;
    if (text) $('loading-status').textContent = text;
  };
  ui.hideLoading = () => { $('loading').classList.add('hidden'); };

  // -------------------------------------------------------------------------
  // Static icons
  // -------------------------------------------------------------------------
  $('hud-sun').innerHTML = icon('sun');
  $('hud-coin').innerHTML = icon('coin');
  $('term-coin').innerHTML = icon('coin');
  $('sell-coin').innerHTML = icon('coin');
  $('click-icon').innerHTML = icon('mouse');
  $('respawn-icon').innerHTML = icon('o2');
  $('confirm-icon').innerHTML = icon('warning');
  $('quit-icon').innerHTML = icon('rocket');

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
      $('save-line1').textContent = `SOL ${saveInfo.sol} – ${fmtDuration(saveInfo.playtime)} gespielt`;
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
  const initCompass = () => {
    const strip = $('compass-strip');
    strip.innerHTML = '';
    ui.compass.ticks = [];
    ui.compass.labels = [];
    for (let a = 0; a < 360; a += 15) {
      const t = document.createElement('i');
      t.className = 'compass-tick' + (a % 45 === 0 ? ' major' : '');
      strip.appendChild(t);
      ui.compass.ticks.push({ el: t, angle: a });
      if (COMPASS_LABELS[a] !== undefined) {
        const l = document.createElement('span');
        l.className = 'compass-label' + (a % 90 === 0 ? ' card' : '');
        l.textContent = COMPASS_LABELS[a];
        strip.appendChild(l);
        ui.compass.labels.push({ el: l, angle: a });
      }
    }
    const mk = (name, iconName) => {
      const el = document.createElement('div');
      el.className = `compass-marker ${name}`;
      el.innerHTML = `<span class="cm-icon">${icon(iconName)}</span><span class="cm-dist"></span>`;
      strip.appendChild(el);
      return { el, dist: el.querySelector('.cm-dist') };
    };
    ui.compass.markers = [mk('station', 'station'), mk('rocket', 'rocket'), mk('rover', 'rover')];
    const w = strip.parentElement.clientWidth || 600;
    ui.compass.width = w;
    ui.compass.pxPerDeg = w / 150;
  };

  const updateCompass = (yaw, px, pz, roverX, roverZ, inRover) => {
    const c = ui.compass;
    const w = c.width;
    const center = w / 2;
    const heading = ((-yaw * 180) / Math.PI % 360 + 360) % 360;
    const place = (el, angle) => {
      const rel = ((angle - heading + 540) % 360) - 180;
      if (Math.abs(rel) > 80) { el.style.opacity = '0'; return; }
      el.style.opacity = '';
      el.style.left = `${center + rel * c.pxPerDeg}px`;
    };
    for (const t of c.ticks) place(t.el, t.angle);
    for (const l of c.labels) place(l.el, l.angle);
    const targets = [
      { x: 0, z: -16.6, label: 'Station' },
      { x: 10.6, z: -9.2, label: 'Rakete' },
      { x: roverX, z: roverZ, label: 'Rover' },
    ];
    c.markers.forEach((m, i) => {
      const t = targets[i];
      if (!t) return;
      const dx = t.x - px, dz = t.z - pz;
      const bearing = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
      const rel = ((bearing - heading + 540) % 360) - 180;
      const dist = Math.hypot(dx, dz);
      const hide = Math.abs(rel) > 74 || (i === 0 && dist < 4.5) || (i === 2 && (inRover || dist < 3.5));
      if (hide) { m.el.style.opacity = '0'; return; }
      m.el.style.opacity = '';
      m.el.style.left = `${center + rel * c.pxPerDeg}px`;
      m.dist.textContent = `${t.label} ${Math.round(dist)} m`;
    });
  };

  const buildHotbar = (toolIndex, beamLevel, flashlightOn) => {
    const slots = [
      { key: '1', iconName: 'laser', active: toolIndex === 0, locked: false, title: 'Pistolenlaser' },
      { key: '2', iconName: 'beam', active: toolIndex === 1, locked: beamLevel < 1, title: 'Breitstrahl' },
      { key: 'F', iconName: 'range', active: flashlightOn, locked: false, title: 'Helmlampe' },
    ];
    $('hud-hotbar').innerHTML = slots.map((s) => `<div class="hot-slot ${s.active ? 'active' : ''} ${s.locked ? 'locked' : ''}" title="${s.title}"><span class="hot-key">${s.key}</span><span class="hot-icon">${icon(s.iconName)}</span>${s.locked ? `<span class="hot-lock">${icon('lock')}</span>` : ''}</div>`).join('');
  };

  ui.showHUD = () => {
    ui.mode = 'playing';
    $('screen-menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    ui.hudCache = {};
    if (!ui.compass.ticks.length) initCompass();
  };

  const setText = (id, key, val) => {
    if (ui.hudCache[key] === val) return;
    ui.hudCache[key] = val;
    const el = $(id);
    if (el) el.textContent = val;
  };

  ui.updateHUD = (d) => {
    // compass
    updateCompass(d.yaw, d.px, d.pz, d.roverX, d.roverZ, d.inRover);
    // driving mode hides the on-foot HUD parts
    if (ui.hudCache.driving !== !!d.inRover) {
      ui.hudCache.driving = !!d.inRover;
      $('hud').classList.toggle('driving', !!d.inRover);
    }
    setText('hud-dug', 'dug', `${fmtKg(d.dug || 0)} m³`);
    setText('hud-scanner', 'scanner', d.scanner || '');
    // oxygen
    const o2pct = clamp(d.oxygen / d.o2Max, 0, 1);
    const o2bar = $('hud-o2-bar');
    if (ui.hudCache.o2w !== Math.round(o2pct * 100)) {
      ui.hudCache.o2w = Math.round(o2pct * 100);
      o2bar.style.width = `${o2pct * 100}%`;
      o2bar.parentElement.classList.toggle('mid', o2pct <= 0.5 && o2pct > 0.25);
      o2bar.parentElement.classList.toggle('low', o2pct <= 0.25);
    }
    setText('hud-o2-val', 'o2v', `${Math.round(d.oxygen)} / ${Math.round(d.o2Max)}`);
    const jetpct = clamp(d.jetFuel / d.jetMax, 0, 1);
    if (ui.hudCache.jetw !== Math.round(jetpct * 100)) {
      ui.hudCache.jetw = Math.round(jetpct * 100);
      $('hud-jet-bar').style.width = `${jetpct * 100}%`;
    }
    setText('hud-jet-val', 'jetv', `${Math.round(jetpct * 100)} %`);
    setText('hud-sol', 'sol', String(d.sol));
    setText('hud-clock', 'clock', fmtClock(d.clock));
    setText('hud-zone', 'zone', d.zone);
    const wStr = `${fmtKg(d.weight)} / ${fmtKg(d.cargoMax)} kg`;
    setText('hud-weight', 'weight', wStr);
    setText('hud-weight-big', 'weightBig', fmtKg(d.weight));
    setText('hud-weight-max', 'weightMax', `${fmtKg(d.cargoMax)} kg`);
    setText('hud-credits', 'credits', fmtInt(d.credits));
    setText('hud-tool-name', 'toolName', TOOLS[d.toolIndex].name);
    // hotbar
    const hk = `${d.toolIndex}|${d.beamLevel}|${d.flashlightOn ? 1 : 0}`;
    if (ui.hudCache.hotkey !== hk) {
      ui.hudCache.hotkey = hk;
      buildHotbar(d.toolIndex, d.beamLevel, d.flashlightOn);
    }
    // crosshair ring + target
    const ring = $('hud-crosshair').querySelector('.ring');
    const fg = $('mine-ring');
    if (d.aimInfo) {
      ring.classList.add('show');
      const full = d.aimInfo.full ? `${d.aimInfo.name} · Frachtraum voll!` : null;
      if (d.aimInfo.pct == null) {
        fg.style.strokeDashoffset = '113.1';
        setText('hud-target', 'target', full || d.aimInfo.name);
      } else {
        fg.style.strokeDashoffset = `${113.1 * clamp(d.aimInfo.pct, 0, 1)}`;
        setText('hud-target', 'target', full || `${d.aimInfo.name} · ${Math.round(d.aimInfo.pct * 100)} %`);
      }
    } else {
      ring.classList.remove('show');
      setText('hud-target', 'target', '');
    }
    // prompt
    const prompt = $('hud-prompt');
    if (d.nearInteract && !d.aimInfo) {
      prompt.classList.remove('hidden');
      const ptxt = d.nearInteract === 'terminal' ? 'Upgrade-Terminal öffnen'
        : d.nearInteract === 'rover' ? 'Rover besteigen'
        : d.nearInteract === 'roverExit' ? 'Rover verlassen'
        : 'Handelsrakete – Fracht verkaufen';
      setText('hud-prompt-text', 'prompt', ptxt);
    } else {
      prompt.classList.add('hidden');
    }
    // low oxygen
    const low = o2pct <= 0.25 && !d.inStation && !d.inRover;
    $('hud-vignette').classList.toggle('low', low);
    $('hud-warning').classList.toggle('hidden', !low);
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
  // Terminal (upgrades)
  // -------------------------------------------------------------------------
  const state = () => handlers.getState();

  const renderTerminal = () => {
    const st = state();
    const cat = CATEGORIES[ui.tCat];
    $('terminal-tabs').innerHTML = CATEGORIES.map((c, i) => `<button class="tab tab-${c.color} clickable ${i === ui.tCat ? 'active' : ''}" data-cat="${i}">${c.name}</button>`).join('');
    const list = UPGRADES.filter((u) => u.cat === cat.id);
    ui.tRow = clamp(ui.tRow, 0, list.length - 1);
    $('upgrade-rows').innerHTML = list.map((u, i) => {
      const lv = st.upgrades[u.id] || 0;
      const maxed = lv >= u.max;
      const pips = Array.from({ length: u.max }, (_, k) => `<span class="pip ${k < lv ? 'on' : ''}"></span>`).join('');
      return `<div class="up-row ${i === ui.tRow ? 'selected' : ''}" data-row="${i}"><span class="up-icon">${icon(u.icon)}</span><span class="up-name">${u.name}</span><span class="up-right"><span class="pips">${pips}</span><span class="up-status ${maxed ? 'max' : ''}">${maxed ? 'Max. Stufe' : `Stufe ${lv}/${u.max}`}</span></span></div>`;
    }).join('');
    const installed = UPGRADES.reduce((s, u) => s + (st.upgrades[u.id] || 0), 0);
    $('term-installed').textContent = `${installed} / ${TOTAL_UPGRADE_LEVELS}`;
    $('term-credits').textContent = fmtInt(st.credits);
    const u = list[ui.tRow];
    const lv = st.upgrades[u.id] || 0;
    const maxed = lv >= u.max;
    const cost = maxed ? 0 : upgradeCost(u, lv);
    const afford = st.credits >= cost;
    $('detail-icon').innerHTML = icon(u.icon);
    $('detail-cat').textContent = cat.name;
    $('detail-name').textContent = u.name;
    $('detail-desc').textContent = u.desc;
    $('detail-level').textContent = `${lv} / ${u.max}`;
    $('detail-now').textContent = u.now(lv);
    $('detail-next').textContent = maxed ? '–' : u.next(lv);
    $('detail-cost').textContent = maxed ? '–' : `${fmtInt(cost)} cr`;
    const buy = $('detail-buy');
    if (maxed) { buy.textContent = 'Max. Stufe'; buy.disabled = true; }
    else if (!afford) { buy.textContent = 'Zu wenig Credits'; buy.disabled = true; }
    else { buy.textContent = 'Installieren'; buy.disabled = false; }
  };

  const buySelected = () => {
    const cat = CATEGORIES[ui.tCat];
    const list = UPGRADES.filter((u) => u.cat === cat.id);
    const u = list[ui.tRow];
    if (!u) return;
    const ok = handlers.onBuyUpgrade(u.id);
    if (!ok) audio.deny();
    renderTerminal();
  };

  ui.openTerminal = () => {
    ui.mode = 'terminal';
    ui.tCat = 0; ui.tRow = 0;
    $('terminal-modal').classList.remove('hidden');
    renderTerminal();
  };
  ui.closeTerminal = () => {
    $('terminal-modal').classList.add('hidden');
    ui.mode = 'playing';
    audio.close();
    handlers.onModalClose('terminal');
  };

  $('terminal-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-cat]');
    if (!tab) return;
    ui.tCat = Number(tab.dataset.cat); ui.tRow = 0; audio.click(); renderTerminal();
  });
  $('upgrade-rows').addEventListener('click', (e) => {
    const row = e.target.closest('.up-row');
    if (!row) return;
    ui.tRow = Number(row.dataset.row); audio.click(); renderTerminal();
  });
  $('upgrade-rows').addEventListener('mouseover', (e) => {
    const row = e.target.closest('.up-row');
    if (!row) return;
    const i = Number(row.dataset.row);
    if (i !== ui.tRow) { ui.tRow = i; renderTerminal(); }
  });
  $('detail-buy').addEventListener('click', () => buySelected());
  $('terminal-close').addEventListener('click', () => { audio.click(); ui.closeTerminal(); });

  // -------------------------------------------------------------------------
  // Sell (trade rocket)
  // -------------------------------------------------------------------------
  const renderSell = () => {
    const st = state();
    const owned = ITEM_ORDER.filter((id) => (st.cargo[id] || 0) > 0);
    const rowsEl = $('sell-rows');
    $('sell-weight').textContent = `${fmtKg(cargoWeight(st.cargo))} / ${fmtKg(handlers.getStats().cargoMax)} kg`;
    $('sell-credits').textContent = fmtInt(st.credits);
    if (owned.length === 0) {
      ui.sSellRow = 0;
      rowsEl.innerHTML = `<div class="empty-state"><span class="empty-icon">${icon('cargo')}</span><h3>Frachtraum leer</h3><p>Grabe im Abbaufeld den Boden ab und sammle Erz aus den Adern. Die Handelsrakete nimmt dir alles ab.</p></div>`;
      $('sell-icon').innerHTML = icon('cargo');
      $('sell-cat').textContent = 'Handelsrakete';
      $('sell-name').textContent = 'Noch keine Fracht';
      $('sell-desc').textContent = 'Sobald du Erz aus dem Boden geholt hast, siehst du hier den Stückpreis und den Gesamtwert deiner Ladung.';
      $('sell-count').textContent = '0';
      $('sell-weight-one').textContent = '–';
      $('sell-price').textContent = '–';
      $('sell-total').textContent = '0 cr';
      $('sell-one').disabled = true;
      $('sell-all').disabled = true;
      return;
    }
    ui.sSellRow = clamp(ui.sSellRow, 0, owned.length - 1);
    rowsEl.innerHTML = owned.map((id, i) => {
      const it = ITEMS[id];
      const n = st.cargo[id];
      return `<div class="sell-row ${i === ui.sSellRow ? 'selected' : ''}" data-row="${i}"><span class="sell-icon">${icon(it.icon)}</span><span class="sell-name">${it.name}</span><span class="sell-count">× ${n}</span><span class="sell-line">${fmtInt(it.value)} cr · <b>${fmtInt(it.value * n)} cr</b></span></div>`;
    }).join('');
    const id = owned[ui.sSellRow];
    const it = ITEMS[id];
    const n = st.cargo[id];
    $('sell-icon').innerHTML = icon(it.icon);
    $('sell-cat').textContent = 'Rohstoff';
    $('sell-name').textContent = it.name;
    $('sell-desc').textContent = it.desc;
    $('sell-count').textContent = `${n} Stück`;
    $('sell-weight-one').textContent = `${fmtKg(it.weight)} kg`;
    $('sell-price').textContent = `${fmtInt(it.value)} cr`;
    $('sell-total').textContent = `${fmtInt(it.value * n)} cr`;
    $('sell-one').disabled = false;
    $('sell-all').disabled = false;
  };

  const sellSelected = (all) => {
    const st = state();
    const owned = ITEM_ORDER.filter((id) => (st.cargo[id] || 0) > 0);
    if (!owned.length) return;
    const id = owned[clamp(ui.sSellRow, 0, owned.length - 1)];
    const count = all ? st.cargo[id] : 1;
    handlers.onSell(id, count);
    renderSell();
  };

  ui.openSell = () => {
    ui.mode = 'sell';
    ui.sSellRow = 0;
    $('sell-modal').classList.remove('hidden');
    renderSell();
  };
  ui.closeSell = () => {
    $('sell-modal').classList.add('hidden');
    ui.mode = 'playing';
    audio.close();
    handlers.onModalClose('sell');
  };

  $('sell-rows').addEventListener('click', (e) => {
    const row = e.target.closest('.sell-row');
    if (!row) return;
    ui.sSellRow = Number(row.dataset.row); audio.hover(); renderSell();
  });
  $('sell-rows').addEventListener('mouseover', (e) => {
    const row = e.target.closest('.sell-row');
    if (!row) return;
    const i = Number(row.dataset.row);
    if (i !== ui.sSellRow) { ui.sSellRow = i; renderSell(); }
  });
  $('sell-one').addEventListener('click', () => sellSelected(false));
  $('sell-all').addEventListener('click', () => sellSelected(true));
  $('sell-close').addEventListener('click', () => { audio.click(); ui.closeSell(); });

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
    $('pause-stats').innerHTML = `SOL ${st.sol} · ${fmtDuration(st.stats.playtime)} gespielt · ${fmtInt(st.credits)} cr<br>Abgebaut: ${fmtKg(st.stats.dug || 0)} m³ · Verkauft: ${fmtInt(st.stats.earned)} cr · Verloren: ${fmtKg(st.stats.lostCargo)} kg`;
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

  ui.showRespawn = (lostKg) => {
    $('respawn-loss').textContent = lostKg > 0 ? `−50 % Fracht verloren · ${fmtKg(lostKg)} kg` : 'Keine Fracht verloren';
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

  ui.closeAllModals = () => {
    for (const id of ['settings-modal', 'terminal-modal', 'sell-modal', 'pause-modal', 'quit-overlay', 'respawn-overlay', 'click-overlay', 'confirm-overlay']) {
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
    if (ui.mode === 'terminal') {
      const cat = CATEGORIES[ui.tCat];
      const list = UPGRADES.filter((u) => u.cat === cat.id);
      if (code === 'Escape') { e.preventDefault(); ui.closeTerminal(); return; }
      if (code === 'KeyW' || code === 'ArrowUp') { e.preventDefault(); ui.tRow = (ui.tRow + list.length - 1) % list.length; audio.hover(); renderTerminal(); return; }
      if (code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); ui.tRow = (ui.tRow + 1) % list.length; audio.hover(); renderTerminal(); return; }
      if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyQ') { e.preventDefault(); ui.tCat = (ui.tCat + CATEGORIES.length - 1) % CATEGORIES.length; ui.tRow = 0; audio.click(); renderTerminal(); return; }
      if (code === 'KeyD' || code === 'ArrowRight' || code === 'KeyE') { e.preventDefault(); ui.tCat = (ui.tCat + 1) % CATEGORIES.length; ui.tRow = 0; audio.click(); renderTerminal(); return; }
      if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); buySelected(); return; }
      return;
    }
    if (ui.mode === 'sell') {
      const st = state();
      const owned = ITEM_ORDER.filter((id) => (st.cargo[id] || 0) > 0);
      if (code === 'Escape') { e.preventDefault(); ui.closeSell(); return; }
      if (!owned.length) return;
      if (code === 'KeyW' || code === 'ArrowUp') { e.preventDefault(); ui.sSellRow = (ui.sSellRow + owned.length - 1) % owned.length; audio.hover(); renderSell(); return; }
      if (code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); ui.sSellRow = (ui.sSellRow + 1) % owned.length; audio.hover(); renderSell(); return; }
      if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); sellSelected(true); return; }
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

  window.addEventListener('resize', () => {
    const strip = $('compass-strip');
    if (strip && strip.parentElement) {
      const w = strip.parentElement.clientWidth || 600;
      ui.compass.width = w;
      ui.compass.pxPerDeg = w / 150;
    }
  });

  return ui;
}
