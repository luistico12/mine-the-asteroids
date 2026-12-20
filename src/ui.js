import { icon } from './icons.js';
import {
  ITEMS, ITEM_ORDER, TOOLS, CATEGORIES, CATEGORY_TITLES, UPGRADES, UPGRADE_BY_ID, TOTAL_UPGRADE_LEVELS,
  ASTEROID_TOTAL, upgradeCost, runClock, runTotal, isUnlocked, toolStats,
  cargoWeight, cargoValueOf, shipCargoKg, shipCargoValue, shipDayPrice, dayPrice, dayPriceMul, fmtInt, fmtKg, fmtDuration, fmtDate, fmtSpace,
  SIZE_PRESETS, DAY_PRESETS, DIFFICULTIES, DEFAULT_CUSTOM, SAVE_SLOTS, moneyMultiplier, CONTRACT_DAYS, runIsImpact,
} from './data.js';
import { listSaves, getLastSlot, lastSaveInfo } from './persistence.js';
import { audio } from './audio.js';
import { $, clamp, fmt1, SETTINGS_TABS } from './ui-prelude.js';
import { installHUD } from './ui-hud.js';
import { installSettings } from './ui-settings.js';
import { createTradeView } from './ui-trade.js';
import { earthPlanetUrl } from './earth-tex.js';

export function createUI(handlers) {
  const ui = {
    mode: 'loading',
    settingsFrom: 'menu',
    sTab: 0, sRow: 0,
    tCat: 0, tRow: 0,
    menuIndex: 0, menuButtons: [],
    saves: [], savesIndex: 0, deleteTarget: null, confirmFrom: 'menu',
    newSlot: 0, newIndex: 0, customSlot: 0, customFromNew: false,
    pauseIndex: 0, pauseOpenedAt: 0,
    hudCache: {},
    respawnTimer: null,
    menuHoverArmed: false,
    pauseHoverArmed: false,
    radar: null,
    radarLast: 0, radarRange: 0, compassHeading: null,
  };
  // The save card in the main menu shows the same Earth texture as the game.
  const thumbEarth = document.getElementById('save-card-earth');
  if (thumbEarth) thumbEarth.setAttribute('href', earthPlanetUrl);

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
  if ($('fail-icon')) $('fail-icon').innerHTML = icon('warning');

  // -------------------------------------------------------------------------
  // Menu
  // -------------------------------------------------------------------------
  ui.showMenu = (lastInfo) => {
    ui.mode = 'menu';
    $('loading').classList.add('hidden');
    $('hud').classList.add('hidden');
    $('screen-menu').classList.remove('hidden');
    ui.closeAllModals();
    const items = [];
    if (lastInfo) items.push({ action: 'continue', label: 'Weiterspielen' });
    items.push({ action: 'play', label: 'Spielen' });
    items.push({ action: 'newgame', label: 'Neues Spiel' });
    items.push({ action: 'credits', label: 'Mitwirkende' });
    items.push({ action: 'settings', label: 'Einstellungen' });
    items.push({ action: 'quit', label: 'Beenden' });
    ui.menuButtons = items;
    ui.menuIndex = 0;
    ui.menuHoverArmed = false;
    const list = $('menu-list');
    list.innerHTML = items.map((it, i) => `<li><button data-action="${it.action}" data-idx="${i}" class="${i === 0 ? 'selected' : ''}"><span class="arrow">${icon('play')}</span><span>${it.label}</span></button></li>`).join('');
    const card = $('save-card');
    ui.deleteTarget = lastInfo ? lastInfo.slot : null;
    if (lastInfo) {
      card.hidden = false; card.classList.remove('hidden');
      const tag = lastInfo.custom ? ' · CUSTOM' : '';
      const title = $('save-title');
      if (title) title.textContent = `Spielstand ${lastInfo.slot + 1}`;
      $('save-line1').textContent = `TAG ${lastInfo.day}${tag} – ${fmtDuration(lastInfo.playtime)} gespielt`;
      $('save-line2').textContent = `${fmtInt(lastInfo.credits)} cr – gespeichert: ${fmtDate(lastInfo.savedAt)}`;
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
    if (action === 'credits') { audio.click(); ui.openCredits(); return; }
    if (action === 'play') { audio.click(); ui.openSaves(); return; }
    if (action === 'newgame') { audio.click(); ui.openNewGame(null); return; }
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
  ui.openCredits = () => {
    ui.mode = 'credits';
    $('credits-modal').classList.remove('hidden');
  };
  ui.closeCredits = () => {
    $('credits-modal').classList.add('hidden');
    ui.mode = 'menu';
    setMenuIndex(ui.menuIndex);
  };
  $('credits-close').addEventListener('click', () => { audio.close(); ui.closeCredits(); });
  $('credits-modal').addEventListener('click', (e) => { if (e.target === $('credits-modal')) { audio.close(); ui.closeCredits(); } });
  $('menu-delete-btn').addEventListener('click', () => { audio.click(); ui.showConfirm(ui.deleteTarget, 'menu'); });
  $('confirm-cancel').addEventListener('click', () => { audio.close(); ui.hideConfirm(); });
  $('confirm-ok').addEventListener('click', () => {
    audio.deny();
    const slot = ui.deleteTarget;
    $('confirm-overlay').classList.add('hidden');
    ui.mode = 'menu';
    ui.deleteTarget = null;
    if (slot != null) handlers.onDeleteSlot(slot); else handlers.onMenuAction('delete');
  });

  // -------------------------------------------------------------------------
  // Spielen: choose one of the five save slots
  // -------------------------------------------------------------------------
  ui.openSaves = () => {
    ui.mode = 'saves';
    ui.saves = listSaves();
    const last = getLastSlot();
    ui.savesIndex = ui.saves[last] ? last : Math.max(0, ui.saves.findIndex((s) => s));
    if (!ui.saves[ui.savesIndex]) ui.savesIndex = Math.max(0, ui.saves.findIndex((s) => s));
    $('saves-modal').classList.remove('hidden');
    renderSaves();
  };
  const renderSaves = () => {
    ui.saves = listSaves();
    ui.savesIndex = clamp(ui.savesIndex, 0, SAVE_SLOTS - 1);
    $('saves-list').innerHTML = ui.saves.map((s, i) => {
      if (!s) {
        return `<div class="slot-row empty ${i === ui.savesIndex ? 'selected' : ''}" data-slot="${i}"><button class="slot-pick" data-slot="${i}"><span class="slot-num">SPIELSTAND ${i + 1}</span><span class="slot-empty">Leer · Neues Spiel starten</span></button></div>`;
      }
      const tag = s.custom ? 'CUSTOM' : 'STANDARD';
      const deadline = s.impactIn == null ? 'OHNE DEADLINE' : `${s.impactEarth ? 'EINSCHLAG' : 'VERTRAG'} IN ${s.impactIn} TAGEN`;
      return `<div class="slot-row ${i === ui.savesIndex ? 'selected' : ''}" data-slot="${i}"><button class="slot-pick" data-slot="${i}"><span class="slot-num">SPIELSTAND ${i + 1} <span class="slot-tag">${tag}</span></span><span class="slot-main">TAG ${s.day} · ${deadline} · ${fmtDuration(s.playtime)} gespielt</span><span class="slot-meta">${fmtInt(s.credits)} cr · ${fmtSpace(s.total)} m³ · gespeichert: ${fmtDate(s.savedAt)}</span></button><button class="slot-del" data-del="${i}" aria-label="Spielstand ${i + 1} löschen">Löschen</button></div>`;
    }).join('');
  };
  const pickSaveSlot = (slot) => {
    slot = clamp(slot, 0, SAVE_SLOTS - 1);
    ui.savesIndex = slot;
    if (ui.saves[slot]) { audio.click(); handlers.onLoadSlot(slot); }
    else { audio.click(); ui.openNewGame(slot); }
  };
  $('saves-list').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) { audio.click(); ui.showConfirm(Number(del.dataset.del), 'saves'); return; }
    const pick = e.target.closest('.slot-pick');
    if (pick) pickSaveSlot(Number(pick.dataset.slot));
  });
  $('saves-list').addEventListener('mousemove', (e) => {
    const row = e.target.closest('.slot-row');
    if (!row) return;
    const i = Number(row.dataset.slot);
    if (i !== ui.savesIndex) { ui.savesIndex = i; audio.hover(); renderSaves(); }
  });
  $('saves-new').addEventListener('click', () => {
    audio.click();
    const empty = listSaves().findIndex((s) => !s);
    ui.openNewGame(empty >= 0 ? empty : ui.savesIndex);
  });
  $('saves-cancel').addEventListener('click', () => { audio.close(); ui.showMenu(lastSaveInfo()); });

  // -------------------------------------------------------------------------
  // Neues Spiel: choose the save slot and Standard or Custom-Modus
  // -------------------------------------------------------------------------
  ui.openNewGame = (slot = null) => {
    ui.mode = 'newgame';
    ui.saves = listSaves();
    let s = Number.isFinite(slot) ? clamp(Math.floor(slot), 0, SAVE_SLOTS - 1) : ui.saves.findIndex((x) => !x);
    if (!Number.isFinite(s) || s < 0) s = 0;
    ui.newSlot = s;
    ui.newIndex = 0;
    $('saves-modal').classList.add('hidden');
    $('newgame-modal').classList.remove('hidden');
    renderNewGame();
  };
  const renderNewGame = () => {
    ui.saves = listSaves();
    ui.newSlot = clamp(ui.newSlot, 0, SAVE_SLOTS - 1);
    $('newgame-slots').innerHTML = ui.saves.map((s, i) => `<button class="ng-slot ${i === ui.newSlot ? 'selected' : ''} ${s ? 'filled' : 'empty'}" data-ngslot="${i}"><b>${i + 1}</b><span>${s ? 'belegt' : 'frei'}</span></button>`).join('');
    $('newgame-slot-note').textContent = ui.saves[ui.newSlot]
      ? `Spielstand ${ui.newSlot + 1} ist belegt und wird durch das neue Spiel überschrieben.`
      : `Spielstand ${ui.newSlot + 1} ist frei.`;
    document.querySelectorAll('#newgame-choices .ng-choice').forEach((el, i) => el.classList.toggle('selected', i === ui.newIndex));
    const start = $('newgame-start');
    if (start) start.textContent = ui.newIndex === 1 ? 'Custom-Modus einrichten' : 'Standard-Spiel starten';
  };
  const closeNewGame = () => { $('newgame-modal').classList.add('hidden'); audio.close(); ui.showMenu(lastSaveInfo()); };
  const startNewStandard = () => { $('newgame-modal').classList.add('hidden'); audio.click(); handlers.onStartNew(ui.newSlot, null); };
  const startNewCustom = () => { $('newgame-modal').classList.add('hidden'); audio.click(); ui.openCustom(ui.newSlot, true); };
  $('newgame-slots').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ngslot]');
    if (!b) return;
    ui.newSlot = Number(b.dataset.ngslot);
    audio.hover(); renderNewGame();
  });
  $('newgame-choices').addEventListener('click', (e) => {
    const b = e.target.closest('.ng-choice');
    if (!b) return;
    if (b.dataset.choice === 'custom') startNewCustom(); else startNewStandard();
  });
  $('newgame-choices').addEventListener('mousemove', (e) => {
    const b = e.target.closest('.ng-choice');
    if (!b) return;
    const i = b.dataset.choice === 'custom' ? 1 : 0;
    if (i !== ui.newIndex) { ui.newIndex = i; audio.hover(); renderNewGame(); }
  });
  $('newgame-start').addEventListener('click', () => { if (ui.newIndex === 1) startNewCustom(); else startNewStandard(); });
  $('newgame-cancel').addEventListener('click', () => closeNewGame());

  // -------------------------------------------------------------------------
  // Custom mode: deadline (or none), asteroid size in m³, difficulty
  // -------------------------------------------------------------------------
  const custom = { ...DEFAULT_CUSTOM };
  let cRow = 0;
  const customRows = () => [0, 1, 2, 3];
  if ($('custom-deadline')) $('custom-deadline').innerHTML = icon('check');

  const renderCustom = () => {
    const dl = custom.deadlineOn;
    $('custom-deadline').classList.toggle('on', dl);
    $('custom-deadline').setAttribute('aria-pressed', String(dl));
    $('custom-deadline-val').textContent = dl ? `${custom.days} Tage` : 'Ohne Deadline';
    const daysRow = document.querySelector('#custom-rows [data-crow="1"]');
    daysRow.classList.toggle('off', !dl);
    $('custom-days-val').textContent = String(custom.days);
    $('custom-size-val').textContent = `${fmtSpace(custom.sizeM3)} m³`;
    const diff = DIFFICULTIES.find((d) => d.id === custom.difficulty) || DIFFICULTIES[1];
    $('custom-diff-val').textContent = diff.name;
    const dlText = dl ? `Bergbauvertrag in ${custom.days} Tagen` : 'ohne Deadline – du hast alle Zeit';
    const slotTxt = ui.mode === 'custom' ? ` · Spielstand ${ui.customSlot + 1}${ui.customFilled ? ' (wird überschrieben)' : ''}` : '';
    $('custom-hint').textContent = `${diff.desc} · Ziel: ${fmtSpace(custom.sizeM3)} m³ · ${dlText}${slotTxt}`;
    document.querySelectorAll('#custom-rows .set-row').forEach((el, i) => el.classList.toggle('selected', i === cRow));
  };
  const cycle = (arr, cur, dir) => {
    const i = Math.max(0, arr.indexOf(cur));
    return arr[(i + dir + arr.length) % arr.length];
  };
  const adjustCustom = (row, dir) => {
    if (row === 0) custom.deadlineOn = !custom.deadlineOn;
    else if (row === 1) custom.days = cycle(DAY_PRESETS, custom.days, dir);
    else if (row === 2) custom.sizeM3 = cycle(SIZE_PRESETS, custom.sizeM3, dir);
    else if (row === 3) custom.difficulty = cycle(DIFFICULTIES.map((d) => d.id), custom.difficulty, dir);
    audio.click();
    renderCustom();
  };
  const startCustom = () => {
    audio.click();
    $('custom-modal').classList.add('hidden');
    const fromNew = ui.customFromNew;
    ui.customFromNew = false;
    handlers.onStartCustom({ ...custom }, ui.customSlot);
    if (fromNew) audio.click();
  };
  ui.openCustom = (slot = null, fromNew = false) => {
    Object.assign(custom, DEFAULT_CUSTOM);
    cRow = 0;
    ui.customFromNew = !!fromNew;
    if (Number.isFinite(slot)) ui.customSlot = clamp(Math.floor(slot), 0, SAVE_SLOTS - 1);
    else if (fromNew) ui.customSlot = clamp(ui.newSlot, 0, SAVE_SLOTS - 1);
    const saves = listSaves();
    ui.customFilled = !!(saves[ui.customSlot]);
    ui.mode = 'custom';
    $('custom-modal').classList.remove('hidden');
    renderCustom();
  };
  ui.closeCustom = () => {
    $('custom-modal').classList.add('hidden');
    const fromNew = ui.customFromNew;
    ui.customFromNew = false;
    audio.close();
    if (fromNew) ui.openNewGame(ui.customSlot);
    else ui.mode = 'menu';
  };
  $('custom-cancel').addEventListener('click', () => ui.closeCustom());
  $('custom-start').addEventListener('click', () => startCustom());
  $('custom-modal').addEventListener('click', (e) => {
    const step = e.target.closest('.stepper-btn');
    if (step) {
      const row = Number(step.closest('.set-row').dataset.crow);
      cRow = row;
      adjustCustom(row, step.id.endsWith('minus') ? -1 : 1);
      return;
    }
    if (e.target.closest('#custom-deadline')) { cRow = 0; adjustCustom(0, 1); return; }
    const rowEl = e.target.closest('.set-row');
    if (rowEl) { cRow = Number(rowEl.dataset.crow); audio.hover(); renderCustom(); }
  });
  $('custom-rows').addEventListener('mousemove', (e) => {
    const rowEl = e.target.closest('.set-row');
    if (rowEl) { const i = Number(rowEl.dataset.crow); if (i !== cRow) { cRow = i; renderCustom(); } }
  });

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
  // Space station NA-1: trade rocket, ship cargo lots, ship guns, tools, suit
  // -------------------------------------------------------------------------
  const state = () => handlers.getState();
  const ownedCargo = (st) => ITEM_ORDER.filter((id) => (st.cargo[id] || 0) > 0);
  const ownedShipCargo = (st) => ITEM_ORDER.filter((id) => ((st.shipCargo || {})[id] || 0) > 0);
  const tradeRows = (st) => [
    ...ownedCargo(st).map((id) => ({ kind: 'cargo', id })),
    ...ownedShipCargo(st).map((id) => ({ kind: 'ship', id })),
  ];
  const groupTitle = (catId, u) => {
    if (catId === 'schiff') return u.cat === 'geschuetze' ? 'GESCHÜTZE' : 'SCHIFFSAUSBAU';
    if (catId === 'werkzeuge') return u.tool ? 'WERKZEUGE' : u.tank ? 'WERKZEUG-TANKS' : 'WERKZEUG-VERBESSERUNGEN';
    if (catId === 'anzug') return 'ANZUG-MODULE';
    if (catId === 'lager') return 'AUSBAU · LAGERTANKS & MODULE';
    return '';
  };
  const stationList = () => {
    const st = state();
    const id = CATEGORIES[ui.tCat].id;
    const all = id === 'schiff'
      ? UPGRADES.filter((u) => u.cat === 'geschuetze' || u.cat === 'schiff')
      : UPGRADES.filter((u) => u.cat === id);
    // Every module of the category is listed; locked ones appear as "???".
    return all.map((u) => ({ u, locked: !isUnlocked(u, st.upgrades) }));
  };
  // Lagerterminal: the ship's stored lots first, then the hold upgrades.
  const lagerRows = (st) => [
    ...ownedShipCargo(st).map((id) => ({ kind: 'lot', id })),
    ...stationList().map((e) => ({ kind: 'up', ...e })),
  ];
  const stationRows = () => {
    const id = CATEGORIES[ui.tCat].id;
    if (id === 'handel') return Math.max(1, tradeRows(state()).length);
    if (id === 'lager') return Math.max(1, lagerRows(state()).length);
    return stationList().length;
  };

  const setStatsRows = (rows) => {
    $('detail-stats').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  };

  // Daily price trend: ▲ above base value (good for the seller), ▼ below.
  const trendTag = (mul) => {
    const pct = Math.round((mul - 1) * 100);
    if (pct > 0) return `<span class="price-tag up">▲ ${pct} %</span>`;
    if (pct < 0) return `<span class="price-tag down">▼ ${Math.abs(pct)} %</span>`;
    return '<span class="price-tag flat">– 0 %</span>';
  };

  const upgradeRowHtml = (st, u, locked, i, selected) => {
    const lv = st.upgrades[u.id] || 0;
    const maxed = lv >= u.max;
    const pips = locked ? '' : Array.from({ length: u.max }, (_, k) => `<span class="pip ${k < lv ? 'on' : ''}"></span>`).join('');
    const status = locked ? 'Gesperrt' : u.tool ? (maxed ? 'Im Besitz' : `${lv}/${u.max}`) : (maxed ? 'Max. erreicht' : `${lv}/${u.max}`);
    const name = locked ? '???' : u.name;
    return `<div class="up-row ${selected ? 'selected' : ''} ${u.tool ? 'tool-row' : ''} ${locked ? 'locked-row' : ''}" data-row="${i}"><span class="up-icon">${icon(locked ? 'lock' : u.icon)}</span><span class="up-name">${name}</span><span class="up-right"><span class="pips">${pips}</span><span class="up-status ${maxed ? 'max' : ''} ${locked ? 'locked' : ''}">${status}</span></span></div>`;
  };

  // Fills the detail pane and the action button for one upgrade entry.
  const showUpgrade = (u, locked, st, catLabel) => {
    const lv = st.upgrades[u.id] || 0;
    const maxed = lv >= u.max;
    const cost = maxed ? 0 : upgradeCost(u, lv);
    const afford = st.credits >= cost;
    const prev = u.req ? UPGRADE_BY_ID[u.req] : u.reqTool ? UPGRADE_BY_ID[u.reqTool] : null;
    const reqName = prev ? ((u.reqLv || 1) > 1 ? `${prev.name} Stufe ${u.reqLv}` : prev.name) : null;
    const buy = $('detail-buy');
    $('detail-icon').innerHTML = icon(locked ? 'lock' : u.icon);
    $('detail-cat').textContent = u.cat === 'geschuetze' ? 'Geschütz · Montage' : catLabel;
    $('detail-name').textContent = locked ? '???' : u.name;
    $('detail-desc').textContent = locked
      ? `Gesperrt – kaufe zuerst ${reqName || 'das vorherige Modul'}, dann wird dieses Modul freigeschaltet.`
      : u.desc;
    if (locked) {
      setStatsRows([
        ['STATUS', 'Gesperrt'],
        ['VORAUSSETZUNG', reqName || '–'],
        ['ANZAHL', `0 / ${u.max}`],
        ['KOSTEN', '–'],
      ]);
    } else if (u.tool) {
      const tool = TOOLS.find((t) => t.id === u.id);
      const ts = tool ? toolStats(tool, handlers.getStats()) : null;
      setStatsRows([
        ['TIEFE / HIEB', ts ? `${fmt1(ts.depth)} m` : '–'],
        ['RADIUS', ts ? `${fmt1(ts.radius)} m` : '–'],
        ['REICHWEITE', ts ? `${fmt1(ts.range)} m` : '–'],
        ['KOSTEN', maxed ? '–' : `${fmtInt(cost)} cr`],
      ]);
    } else {
      setStatsRows([
        ['ANZAHL', `${lv} / ${u.max}`],
        ['JETZT', u.now(lv)],
        ['DANACH', maxed ? '–' : u.next(lv)],
        ['KOSTEN', maxed ? '–' : `${fmtInt(cost)} cr`],
      ]);
    }
    if (locked) { buy.textContent = 'Gesperrt'; buy.disabled = true; }
    else if (maxed) { buy.textContent = u.tool ? 'Im Besitz' : 'Max. erreicht'; buy.disabled = true; }
    else if (!afford) { buy.textContent = `Zu wenig Credits · ${fmtInt(cost)} cr`; buy.disabled = true; }
    else {
      const verb = u.tool ? 'Kaufen' : u.gun ? 'Geschütz kaufen & montieren' : 'Installieren';
      buy.textContent = `${verb} · ${fmtInt(cost)} cr`;
      buy.disabled = false;
    }
  };

  // Detail pane for one stored lot in the Lagerterminal (sells the whole lot).
  const showLagerLot = (id, st, stats, day) => {
    const it = ITEMS[id];
    const n = (st.shipCargo || {})[id] || 0;
    const unit = shipDayPrice(id, day, stats.contractMul || 1);
    const gain = n * unit;
    const buy = $('detail-buy');
    $('detail-icon').innerHTML = icon(it.icon);
    $('detail-cat').textContent = 'Lagerterminal · Großposten';
    $('detail-name').textContent = it.name;
    $('detail-desc').textContent = `${it.name} aus dem Schiffslager der NA-1. Die Schiffsgeschütze haben es als kompakten Block gelagert – verkaufe den ganzen Posten auf einmal zum Tageskurs.`;
    setStatsRows([
      ['BESTAND', `${fmtInt(n)} Stk. · ${fmtInt(n * it.weight)} kg`],
      ['TAGESPREIS', `${fmtInt(unit)} cr ${trendTag(dayPriceMul(day, `schiff-${id}`))}`],
      ['POSTENWERT', `${fmtInt(gain)} cr`],
      ['SCHIFFSLAGER', `${fmtInt(shipCargoKg(st.shipCargo))} / ${fmtInt(stats.shipHoldKg)} kg`],
    ]);
    buy.disabled = gain <= 0;
    buy.innerHTML = `Posten verkaufen<span class="buy-sub">+${fmtInt(gain)} cr</span>`;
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
      const { day } = runClock(st);
      const owned = ownedCargo(st);
      const shipOwned = ownedShipCargo(st);
      const rows = tradeRows(st);
      const total = owned.reduce((s, id) => s + st.cargo[id], 0);
      const sellMul = stats.sellMul || 1;
      const contractMul = stats.contractMul || 1;
      const value = cargoValueOf(st.cargo, sellMul, day);
      const shipKg = shipCargoKg(st.shipCargo);
      const shipValue = shipCargoValue(st.shipCargo, day, contractMul);
      const totalValue = value + shipValue;
      const cargoMax = handlers.getCargoMax ? handlers.getCargoMax() : 0;
      if (hints) hints.innerHTML = '<span><span class="key">W</span><span class="key">S</span> wählen</span><span><span class="key">Enter</span> verkaufen / starten</span><span><span class="key">Esc</span> schließen</span>';
      $('term-installed-label').textContent = 'GEWICHT';
      $('term-installed').textContent = `${fmtKg(cargoWeight(st.cargo))} / ${fmtKg(cargoMax)} kg`;
      if (rows.length === 0) {
        ui.tRow = 0;
        rowsEl.innerHTML = `<div class="empty-state"><span class="empty-icon">${icon('cargo')}</span><h3>Frachtraum leer</h3><p>Grabe Gestein und Erz ab. Die Handelsrakete bringt deine gesamte Fracht auf einmal zur Erde – die Schiffsgeschütze füllen parallel das Schiffslager. Die Kurse wechseln jeden Tag.</p></div>`;
      } else {
        ui.tRow = clamp(ui.tRow, 0, rows.length - 1);
        let idx = 0;
        let html = `<div class="up-group">TAGESKURSE · TAG ${day}</div>`;
        for (const id of owned) {
          const it = ITEMS[id];
          const n = st.cargo[id];
          const mul = dayPriceMul(day, id);
          // Same rounding as cargoValueOf so the shown sum matches the payout.
          const unit = Math.round(dayPrice(id, day) * sellMul);
          html += `<div class="sell-row ${idx === ui.tRow ? 'selected' : ''}" data-row="${idx}"><span class="sell-icon">${icon(it.icon)}</span><span class="sell-name">${it.name}</span><span class="sell-count">× ${n}</span><span class="sell-line">${fmtInt(unit)} cr ${trendTag(mul)} · <b>${fmtInt(n * unit)} cr</b></span></div>`;
          idx++;
        }
        if (shipOwned.length) {
          html += `<div class="up-group">SCHIFFSLAGER · GROSSPOSTEN · TAG ${day}</div>`;
          for (const id of shipOwned) {
            const it = ITEMS[id];
            const n = st.shipCargo[id];
            const unit = shipDayPrice(id, day, contractMul);
            const mul = dayPriceMul(day, `schiff-${id}`);
            html += `<div class="sell-row ship-lot ${idx === ui.tRow ? 'selected' : ''}" data-row="${idx}"><span class="sell-icon">${icon(it.icon)}</span><span class="sell-name">${it.name} <span class="lot-tag">Großposten</span></span><span class="sell-count">× ${fmtInt(n)}</span><span class="sell-line">${fmtInt(unit)} cr ${trendTag(mul)} · <b>${fmtInt(n * unit)} cr</b></span></div>`;
            idx++;
          }
        }
        rowsEl.innerHTML = html;
      }
      const sel = rows[ui.tRow];
      if (sel && sel.kind === 'ship') {
        const it = ITEMS[sel.id];
        const n = (st.shipCargo || {})[sel.id] || 0;
        const unit = shipDayPrice(sel.id, day, contractMul);
        const gain = n * unit;
        $('detail-icon').innerHTML = icon(it.icon);
        $('detail-cat').textContent = 'Schiffslager · Großposten';
        $('detail-name').textContent = it.name;
        $('detail-desc').textContent = `${it.name} aus dem Schiffslager der NA-1. Die Geschütze schneiden kompakte Blöcke – der Tageskurs bestimmt den Stückpreis. „Alles verkaufen“ nimmt diesen Großposten und die gesamte Anzug-Fracht mit.`;
        const shipRows = [
          ['POSTEN', `${fmtInt(n)} Stk. · ${fmtInt(n * it.weight)} kg`],
          ['TAGESPREIS', `${fmtInt(unit)} cr ${trendTag(dayPriceMul(day, `schiff-${sel.id}`))}`],
          ['POSTENWERT', `${fmtInt(gain)} cr`],
          ['SCHIFFSLAGER', `${fmtInt(shipKg)} / ${fmtInt(stats.shipHoldKg)} kg`],
          ['GESAMT (FRACHT + POSTEN)', `${fmtInt(totalValue)} cr`],
        ];
        if (contractMul > 1.001) shipRows.push(['VERTRAGSMULTIPLIKATOR', `×${contractMul.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`]);
        setStatsRows(shipRows);
        buy.disabled = totalValue <= 0;
        buy.innerHTML = totalValue > 0 ? `Alles verkaufen<span class="buy-sub">+${fmtInt(totalValue)} cr</span>` : 'Alles verkaufen';
        return;
      }
      if (sel && sel.kind === 'cargo') {
        const it = ITEMS[sel.id];
        const n = st.cargo[sel.id] || 0;
        const unit = Math.round(dayPrice(sel.id, day) * sellMul);
        $('detail-icon').innerHTML = icon(it.icon);
        $('detail-cat').textContent = 'Handelsrakete · Alles verkaufen';
        $('detail-name').textContent = it.name;
        $('detail-desc').textContent = `Die Handelsrakete verkauft deine gesamte Anzug-Fracht UND alle Großposten aus dem Schiffslager auf einmal an die Erde – auch ${fmtInt(n)} Stk. ${it.name} (${fmtInt(unit)} cr je Stück).`;
        const statRows = [
          ['FRACHT', `${fmtSpace(total)} Stk. · ${fmtKg(cargoWeight(st.cargo))} kg`],
          ['GEWICHT', `${fmtKg(cargoWeight(st.cargo))} / ${fmtKg(cargoMax)} kg`],
          ['FRACHT-ERLÖS', `${fmtInt(value)} cr`],
        ];
        if (shipKg > 0) statRows.push(['SCHIFFSLAGER (GROSSPOSTEN)', `${fmtInt(shipKg)} / ${fmtInt(stats.shipHoldKg)} kg · ${fmtInt(shipValue)} cr`]);
        statRows.push(['GESAMT', `${fmtInt(totalValue)} cr`]);
        if (contractMul > 1.001) statRows.push(['VERTRAGSMULTIPLIKATOR', `×${contractMul.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`]);
        else if (sellMul > 1.001) statRows.push(['VERKAUFSBONUS', `+${Math.round((sellMul - 1) * 100)} %`]);
        setStatsRows(statRows);
        buy.disabled = totalValue <= 0;
        buy.innerHTML = totalValue > 0 ? `Alles verkaufen<span class="buy-sub">+${fmtInt(totalValue)} cr</span>` : 'Alles verkaufen';
        return;
      }
      $('detail-icon').innerHTML = icon('rocket');
      $('detail-cat').textContent = 'Fracht zur Erde';
      $('detail-name').textContent = 'Alles verkaufen';
      $('detail-desc').textContent = 'Die Handelsrakete verkauft deine gesamte Anzug-Fracht UND alle Großposten aus dem Schiffslager auf einmal an die Erde und zahlt den vollen Tageskurs sofort aus. Die Kurse wechseln jeden Tag.';
      const statRows = [
        ['FRACHT', `${fmtSpace(total)} Stück`],
        ['GEWICHT', `${fmtKg(cargoWeight(st.cargo))} / ${fmtKg(cargoMax)} kg`],
        ['FRACHT-ERLÖS', `${fmtInt(value)} cr`],
      ];
      if (shipKg > 0) statRows.push(['SCHIFFSLAGER (GROSSPOSTEN)', `${fmtInt(shipKg)} / ${fmtInt(stats.shipHoldKg)} kg · ${fmtInt(shipValue)} cr`]);
      statRows.push(['GESAMT', `${fmtInt(totalValue)} cr`]);
      if (contractMul > 1.001) statRows.push(['VERTRAGSMULTIPLIKATOR', `×${contractMul.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`]);
      else if (sellMul > 1.001) statRows.push(['VERKAUFSBONUS', `+${Math.round((sellMul - 1) * 100)} %`]);
      setStatsRows(statRows);
      buy.disabled = totalValue <= 0;
      buy.innerHTML = totalValue > 0 ? `Alles verkaufen<span class="buy-sub">+${fmtInt(totalValue)} cr</span>` : 'Alles verkaufen';
      return;
    }

    // --- Lagerterminal: stored ship lots on top, then the hold upgrades ---
    if (cat.id === 'lager') {
      const { day } = runClock(st);
      const shipOwned = ownedShipCargo(st);
      const kg = shipCargoKg(st.shipCargo);
      const maxKg = stats.shipHoldKg;
      const pct = maxKg > 0 ? Math.min(100, Math.round((kg / maxKg) * 100)) : 0;
      if (hints) hints.innerHTML = '<span><span class="key">W</span><span class="key">S</span> wählen</span><span><span class="key">Enter</span> verkaufen / installieren</span><span><span class="key">Esc</span> schließen</span>';
      $('term-installed-label').textContent = 'GELAGERT';
      $('term-installed').textContent = `${fmtInt(kg)} / ${fmtInt(maxKg)} kg`;
      const rows = lagerRows(st);
      ui.tRow = clamp(ui.tRow, 0, Math.max(0, rows.length - 1));
      let html = `<div class="up-group">GELAGERT · ${fmtInt(kg)} / ${fmtInt(maxKg)} kg · ${pct} %</div>`;
      if (shipOwned.length === 0) {
        html += `<div class="empty-state slim"><span class="empty-icon">${icon('tank')}</span><h3>Schiffslager leer</h3><p>Was die Schiffsgeschütze abbauen, landet hier – nach Gewicht in Kilogramm. Sobald Erz gelagert ist, verkaufst du es hier als Großposten zum Tageskurs.</p></div>`;
      } else {
        for (const id of shipOwned) {
          const i = rows.findIndex((r) => r.kind === 'lot' && r.id === id);
          const it = ITEMS[id];
          const n = st.shipCargo[id];
          const unit = shipDayPrice(id, day, stats.contractMul || 1);
          html += `<div class="sell-row ship-lot ${i === ui.tRow ? 'selected' : ''}" data-row="${i}"><span class="sell-icon">${icon(it.icon)}</span><span class="sell-name">${it.name}</span><span class="sell-line">${fmtInt(n * it.weight)} kg · <b>${fmtInt(n * unit)} cr</b></span></div>`;
        }
      }
      const firstUp = rows.findIndex((r) => r.kind === 'up');
      if (firstUp >= 0) {
        html += `<div class="up-group">${groupTitle('lager')}</div>`;
        for (let i = firstUp; i < rows.length; i++) {
          const r = rows[i];
          if (r.kind === 'up') html += upgradeRowHtml(st, r.u, r.locked, i, i === ui.tRow);
        }
      }
      rowsEl.innerHTML = html;
      const sel = rows[ui.tRow];
      if (!sel) return;
      if (sel.kind === 'lot') { showLagerLot(sel.id, st, stats, day); return; }
      showUpgrade(sel.u, sel.locked, st, 'Lagerterminal');
      return;
    }

    // --- Tools, suit and guns ---
    const list = stationList();
    ui.tRow = clamp(ui.tRow, 0, Math.max(0, list.length - 1));
    $('term-installed-label').textContent = cat.id === 'schiff' ? 'GESCHÜTZE + AUSBAU' : 'MONTIERT';
    $('term-installed').textContent = `${installed} / ${TOTAL_UPGRADE_LEVELS}`;
    let lastGroup = null;
    rowsEl.innerHTML = list.map(({ u, locked }, i) => {
      const grp = groupTitle(cat.id, u);
      const head = grp && grp !== lastGroup ? `<div class="up-group">${grp}</div>` : '';
      lastGroup = grp;
      return head + upgradeRowHtml(st, u, locked, i, i === ui.tRow);
    }).join('');
    const entry = list[ui.tRow];
    if (!entry) return;
    showUpgrade(entry.u, entry.locked, st, cat.name);
  };

  const tradeSelected = () => {
    const st = state();
    // "Alles verkaufen" sells the whole suit hold AND every big ship-cargo lot
    // in one launch – no matter which row is highlighted.
    if (!ownedCargo(st).length && !ownedShipCargo(st).length) { audio.deny(); renderStation(); return; }
    const gain = handlers.onSendTrade();
    ui.tRow = 0;
    renderStation();
    if (gain > 0) ui.playTradeLaunch(gain);
  };

  const buySelected = () => {
    const cat = CATEGORIES[ui.tCat];
    if (cat.id === 'handel') { tradeSelected(); return; }
    if (cat.id === 'lager') {
      const rows = lagerRows(state());
      const row = rows[ui.tRow];
      if (!row) return;
      if (row.kind === 'lot') {
        const gain = handlers.onSellShipLot(row.id);
        if (gain <= 0) audio.deny();
        ui.tRow = clamp(ui.tRow, 0, Math.max(0, lagerRows(state()).length - 1));
        renderStation();
        return;
      }
      const ok = handlers.onBuyUpgrade(row.u.id);
      if (!ok) audio.deny();
      renderStation();
      return;
    }
    const list = stationList();
    const entry = list[ui.tRow];
    if (!entry) return;
    const ok = handlers.onBuyUpgrade(entry.u.id);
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
  ui.stopTradeView = () => stopTradeView();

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
    const clock = runClock(st);
    const total = runTotal(st);
    const remaining = Math.max(0, total - (st.progress || 0));
    const word = runIsImpact(st) ? 'EINSCHLAG' : 'VERTRAG';
    const head = clock.impactIn == null ? `TAG ${clock.day} · OHNE DEADLINE` : `TAG ${clock.day} · ${word} IN ${clock.impactIn} TAGEN`;
    const customTag = st.custom ? ' · CUSTOM-MODUS' : '';
    const mult = moneyMultiplier(st.asteroidLevel || 0);
    const multTag = mult > 1.001 ? ` · Geld-Multiplikator ×${mult.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '';
    $('pause-stats').innerHTML = `${head}${customTag}${multTag} · ${fmtDuration(st.stats.playtime)} gespielt · ${fmtInt(st.credits)} cr<br>Asteroid: ${fmtSpace(remaining)} m³ übrig · Abgebaut: ${fmtSpace(st.stats.dug || 0)} m³ · Verloren: ${fmtKg(st.stats.lostCargo)} kg`;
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

  ui.showConfirm = (slot = null, from = 'menu') => {
    ui.deleteTarget = slot;
    ui.confirmFrom = from;
    const title = $('confirm-title');
    if (title) title.textContent = slot != null ? `SPIELSTAND ${slot + 1} LÖSCHEN?` : 'SPIELSTAND LÖSCHEN?';
    ui.mode = 'confirm';
    $('confirm-overlay').classList.remove('hidden');
  };
  ui.hideConfirm = () => {
    $('confirm-overlay').classList.add('hidden');
    const from = ui.confirmFrom;
    const slot = ui.deleteTarget;
    ui.deleteTarget = null;
    ui.confirmFrom = 'menu';
    if (from === 'saves' && !$('saves-modal').classList.contains('hidden')) {
      ui.mode = 'saves';
      if (slot != null) ui.savesIndex = slot;
      renderSaves();
    } else {
      ui.mode = 'menu';
    }
  };

  ui.showQuit = () => { ui.mode = 'quit'; $('quit-overlay').classList.remove('hidden'); };
  $('quit-back').addEventListener('click', () => {
    $('quit-overlay').classList.add('hidden');
    ui.mode = 'menu';
    handlers.onQuitBack();
  });

  ui.showWin = (stats) => {
    ui.mode = 'won';
    const total = stats.total || ASTEROID_TOTAL;
    const nextTotal = Math.round(total * 1.5);
    const nextMult = moneyMultiplier((stats.level || 0) + 1);
    const wt = $('win-text');
    if (wt) wt.textContent = `${fmtSpace(total)} m³ Gestein sind gebrochen! Als Nächstes wartet ein noch größerer Asteroid mit ${fmtSpace(nextTotal)} m³.`;
    const ww = $('win-warn');
    if (ww) ww.textContent = `Ein Wurmloch zieht dich zum nächsten Asteroiden: Upgrades, Waren und Credits gehen verloren – nur der Geld-Multiplikator bleibt (danach ×${nextMult.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`;
    // Later asteroids are always 120-day contracts; custom runs keep their own deadline.
    const days = stats.custom ? stats.days : CONTRACT_DAYS;
    const contractTxt = days == null ? 'Ohne Deadline' : (days === CONTRACT_DAYS ? `${CONTRACT_DAYS} Tage (4 Monate)` : `${days} Tage`);
    $('win-stats').innerHTML = `Spielzeit: <b>${fmtDuration(stats.playtime)}</b> · Abgebaut: <b>${fmtSpace(stats.dug)} m³</b><br>Schiffsgeschütze: <b>${fmtSpace(stats.shipDug)} m³</b> · Verdient: <b>${fmtInt(stats.earned)} cr</b><br>Nächster Vertrag: <b>${contractTxt}</b> · Neuer Geld-Multiplikator: <b>×${nextMult.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>`;
    const wb = $('win-continue');
    if (wb) wb.textContent = 'Nächster Asteroid';
    $('win-overlay').classList.remove('hidden');
  };
  ui.hideWin = () => { $('win-overlay').classList.add('hidden'); ui.mode = 'playing'; };
  $('win-continue').addEventListener('click', () => { audio.click(); handlers.onWinAction('next'); });
  $('win-menu').addEventListener('click', () => { audio.click(); handlers.onWinAction('menu'); });

  // Contract expired: show the failure card instead of silently running on.
  ui.showFail = (stats) => {
    ui.mode = 'failed';
    const days = stats.days;
    const impact = !!stats.impactEarth;
    const title = $('fail-title');
    if (title) {
      title.textContent = impact ? 'ASTEROID EINGESCHLAGEN' : 'VERTRAG GESCHEITERT';
      if (title.parentElement) title.parentElement.setAttribute('aria-label', impact ? 'Asteroid eingeschlagen' : 'Vertrag gescheitert');
    }
    const timeTxt = days == null ? 'Die Vertragszeit ist abgelaufen'
      : impact ? `Die ${days} Tage sind abgelaufen` : `Die Vertragszeit von ${days} Tagen ist abgelaufen`;
    const ft = $('fail-text');
    if (ft) ft.textContent = impact
      ? `${timeTxt} – Asteroid 2037 XK ist auf der Erde eingeschlagen. Es sind noch ${fmtSpace(stats.remaining)} m³ Gestein übrig.`
      : `${timeTxt} – auf Asteroid ${(stats.level || 0) + 1} sind noch ${fmtSpace(stats.remaining)} m³ Gestein übrig. Der Bergbauvertrag ist gescheitert.`;
    const mult = moneyMultiplier(stats.level || 0);
    $('fail-stats').innerHTML = `Spielzeit: <b>${fmtDuration(stats.playtime)}</b> · Abgebaut: <b>${fmtSpace(stats.dug)} m³</b> · Verdient: <b>${fmtInt(stats.earned)} cr</b><br>${stats.day != null ? `Tag <b>${stats.day}</b> · ` : ''}Geld-Multiplikator: <b>×${mult.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>`;
    const retry = $('fail-retry');
    if (retry) retry.style.display = stats.hasSave === false ? 'none' : '';
    $('fail-overlay').classList.remove('hidden');
  };
  ui.hideFail = () => { const el = $('fail-overlay'); if (el) el.classList.add('hidden'); };
  $('fail-retry').addEventListener('click', () => { audio.click(); handlers.onFailAction('retry'); });
  $('fail-menu').addEventListener('click', () => { audio.click(); handlers.onFailAction('menu'); });

  ui.closeAllModals = () => {
    for (const id of ['settings-modal', 'terminal-modal', 'pause-modal', 'sleep-overlay', 'quit-overlay', 'respawn-overlay', 'confirm-overlay', 'win-overlay', 'fail-overlay', 'custom-modal', 'saves-modal', 'newgame-modal', 'credits-modal']) {
      const el = $(id);
      if (el) el.classList.add('hidden');
    }
  };

  // -------------------------------------------------------------------------
  // Global keyboard for UI modes
  // -------------------------------------------------------------------------
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (ui.mode === 'credits') {
      if (code === 'Escape' || code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { e.preventDefault(); audio.close(); ui.closeCredits(); }
      return;
    }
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
    if (ui.mode === 'custom') {
      if (code === 'Escape') { e.preventDefault(); ui.closeCustom(); return; }
      if (code === 'KeyW' || code === 'ArrowUp') { e.preventDefault(); cRow = (cRow + 4 - 1) % 4; audio.hover(); renderCustom(); return; }
      if (code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); cRow = (cRow + 1) % 4; audio.hover(); renderCustom(); return; }
      if (code === 'KeyA' || code === 'ArrowLeft') { e.preventDefault(); adjustCustom(cRow, -1); return; }
      if (code === 'KeyD' || code === 'ArrowRight') { e.preventDefault(); adjustCustom(cRow, 1); return; }
      if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); startCustom(); return; }
      return;
    }
    if (ui.mode === 'saves') {
      if (code === 'Escape') { e.preventDefault(); audio.close(); ui.showMenu(lastSaveInfo()); return; }
      if (code === 'KeyW' || code === 'ArrowUp') { e.preventDefault(); ui.savesIndex = (ui.savesIndex + SAVE_SLOTS - 1) % SAVE_SLOTS; audio.hover(); renderSaves(); return; }
      if (code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); ui.savesIndex = (ui.savesIndex + 1) % SAVE_SLOTS; audio.hover(); renderSaves(); return; }
      if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); pickSaveSlot(ui.savesIndex); return; }
      if (code === 'Delete' || code === 'Backspace') {
        e.preventDefault();
        if (ui.saves[ui.savesIndex]) { audio.click(); ui.showConfirm(ui.savesIndex, 'saves'); }
        return;
      }
      if (code === 'KeyN') { e.preventDefault(); audio.click(); const e2 = listSaves().findIndex((s) => !s); ui.openNewGame(e2 >= 0 ? e2 : ui.savesIndex); return; }
      return;
    }
    if (ui.mode === 'newgame') {
      if (code === 'Escape') { e.preventDefault(); closeNewGame(); return; }
      if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyS' || code === 'ArrowDown') { e.preventDefault(); ui.newIndex = ui.newIndex === 0 ? 1 : 0; audio.hover(); renderNewGame(); return; }
      if (code === 'KeyA' || code === 'ArrowLeft') { e.preventDefault(); ui.newSlot = (ui.newSlot + SAVE_SLOTS - 1) % SAVE_SLOTS; audio.hover(); renderNewGame(); return; }
      if (code === 'KeyD' || code === 'ArrowRight') { e.preventDefault(); ui.newSlot = (ui.newSlot + 1) % SAVE_SLOTS; audio.hover(); renderNewGame(); return; }
      if (/^Digit[1-5]$/.test(code)) { e.preventDefault(); ui.newSlot = Number(code.slice(5)) - 1; audio.hover(); renderNewGame(); return; }
      if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); if (ui.newIndex === 1) startNewCustom(); else startNewStandard(); return; }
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
    if (ui.mode === 'failed') {
      if (code === 'Enter' || code === 'NumpadEnter') { e.preventDefault(); $('fail-retry').click(); }
      else if (code === 'Escape') { e.preventDefault(); $('fail-menu').click(); }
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
