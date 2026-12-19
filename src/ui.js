import { icon } from './icons.js';
import {
  ITEMS, ITEM_ORDER, TOOLS, CATEGORIES, CATEGORY_TITLES, UPGRADES, TOTAL_UPGRADE_LEVELS,
  ASTEROID_TOTAL, upgradeCost, asteroidClock, DEFAULT_SETTINGS, QUALITY_NAMES, FPS_OPTIONS,
  SCALE_OPTIONS, cargoWeight, cargoValueOf, fmtInt, fmtKg, fmtDuration, fmtDate, fmtSpace, fmtTime,
} from './data.js';
import { audio } from './audio.js';
import { $, clamp, chev, hex, fmt1, SETTINGS_TABS, SETTINGS_ROWS, CONTROLS, RADAR_RANGE, fmtSigned } from './ui-prelude.js';
import { installHUD } from './ui-hud.js';
import { installSettings } from './ui-settings.js';
import { createTradeView } from './ui-trade.js';



export function createUI(handlers) {
  const ui = {
    mode: 'loading',
    settingsFrom: 'menu',
    sTab: 0, sRow: 0,
    tCat: 0, tRow: 0,
    menuIndex: 0, menuButtons: [],
    pauseIndex: 0, pauseOpenedAt: 0,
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
  const { currentSettingRows, changeSetting, selectSettingRow, renderSettings } = installSettings(ui, handlers);

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------
  installHUD(ui);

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
    // Each terminal only opens its own category: no tabs, no switching.
    const tabsEl = $('terminal-tabs');
    tabsEl.classList.add('locked');
    tabsEl.innerHTML = '';
    const hints = $('term-hints');
    if (hints) {
      hints.innerHTML = '<span><span class="key">W</span><span class="key">S</span> wählen</span><span><span class="key">Enter</span> kaufen / starten</span><span><span class="key">Esc</span> schließen</span>';
    }
    $('term-title').textContent = CATEGORY_TITLES[cat.id] || cat.name.toUpperCase();
    $('term-credits').textContent = fmtInt(st.credits);
    const installed = UPGRADES.reduce((s, u) => s + (st.upgrades[u.id] || 0), 0);
    const rowsEl = $('upgrade-rows');
    const buy = $('detail-buy');
    // the orbit window only belongs to the sales terminal
    const tw = $('trade-window');
    if (tw) {
      tw.classList.toggle('hidden', cat.id !== 'handel');
      tw.setAttribute('aria-hidden', cat.id === 'handel' ? 'false' : 'true');
    }
    if (cat.id === 'handel') startTradeView(); else stopTradeView();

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
    const gain = handlers.onSendTrade();
    renderStation();
    if (gain > 0) ui.playTradeLaunch(gain);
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
    $('hud').classList.add('hidden');
    $('terminal-modal').classList.remove('hidden');
    renderStation();
  };
  ui.closeStation = () => {
    stopTradeView();
    $('terminal-modal').classList.add('hidden');
    $('hud').classList.remove('hidden');
    ui.hudCache = {};
    ui.mode = 'playing';
    audio.close();
    handlers.onCloseStation();
  };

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
  // Orbit window in the sales terminal: asteroid limb, orbiting station, Earth
  // and the launched trade rocket flying from the docking pad to Earth.
  // -------------------------------------------------------------------------
  const tradeCtl = createTradeView(ui, handlers);
  const startTradeView = tradeCtl.startTradeView;
  const stopTradeView = tradeCtl.stopTradeView;
  ui.playTradeLaunch = tradeCtl.playTradeLaunch;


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
    const clock = asteroidClock(st.progress || 0, st.restDays || 0);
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
    ui.pauseOpenedAt = performance.now();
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
  // Sleep overlay (bunk in the crew cabin)
  // -------------------------------------------------------------------------
  ui.openSleep = (fromDay, toDay) => {
    ui.mode = 'sleeping';
    ui.sleepOpenedAt = performance.now();
    const el = $('sleep-overlay');
    if (!el) return;
    $('sleep-day').textContent = String(fromDay);
    $('sleep-next').textContent = String(toDay);
    el.classList.remove('hidden');
    const fill = $('sleep-fill');
    if (fill) {
      fill.style.transition = 'none'; fill.style.width = '0%';
      void fill.offsetWidth;
      fill.style.transition = ''; fill.style.width = '100%';
    }
  };
  ui.closeSleep = () => {
    const el = $('sleep-overlay');
    if (el) el.classList.add('hidden');
    const fill = $('sleep-fill');
    if (fill) fill.style.width = '0%';
  };

  // -------------------------------------------------------------------------
  // Overlays
  // -------------------------------------------------------------------------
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
    for (const id of ['settings-modal', 'terminal-modal', 'pause-modal', 'sleep-overlay', 'quit-overlay', 'respawn-overlay', 'confirm-overlay', 'win-overlay']) {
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
      else if (code === 'Escape') {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.repeat || performance.now() - ui.pauseOpenedAt < 300) return;
        audio.close(); handlers.onPauseAction('resume');
      }
      return;
    }
    if (ui.mode === 'sleeping') {
      if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'KeyE') {
        e.preventDefault();
        if (performance.now() - ui.sleepOpenedAt > 600 && handlers.onSleepWake) handlers.onSleepWake();
      }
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
