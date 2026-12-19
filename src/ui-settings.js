import { icon } from './icons.js';
import { audio } from './audio.js';
import { DEFAULT_SETTINGS } from './data.js';
import { $, clamp, chev, SETTINGS_TABS, SETTINGS_ROWS, CONTROLS } from './ui-prelude.js';
// Settings modal: tabs, rows, steppers, sliders and toggles.
export function installSettings(ui, handlers) {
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
  return { currentSettingRows, changeSetting, selectSettingRow, renderSettings };
}
