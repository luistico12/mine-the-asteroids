import { cargoValue } from './core/inventory.js';
import { UPGRADE_KEYS, UPGRADES, canBuy, formatEffect, maxLevel, upgradeCost } from './core/upgrades.js';
import { isValidName, sanitizeName } from './core/save.js';

const moneyFormat = new Intl.NumberFormat('de-DE');
const SHIELD_LOW = 25;

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

export class UI {
  constructor({ game, save, persist, audio, net }) {
    this.game = game;
    this.save = save;
    this.persist = persist;
    this.audio = audio;
    this.net = net;

    this.screens = new Map();
    document.querySelectorAll('[data-screen]').forEach((element) => {
      this.screens.set(element.dataset.screen, element);
    });
    this.el = {
      hud: document.getElementById('hud'),
      crosshair: document.getElementById('crosshair'),
      banner: document.getElementById('banner'),
      toast: document.getElementById('toast'),
      pause: document.getElementById('overlay-pause'),
      damage: document.getElementById('damage-flash'),
      touch: document.getElementById('touch-controls'),
      upgradeList: document.querySelector('[data-bind="upgrade-list"]'),
      boardBody: document.querySelector('[data-bind="leaderboard-body"]'),
      boardNote: document.querySelector('[data-bind="leaderboard-note"]'),
    };
    this.binds = new Map();
    document.querySelectorAll('[data-bind]').forEach((element) => {
      const key = element.dataset.bind;
      if (!this.binds.has(key)) this.binds.set(key, []);
      this.binds.get(key).push(element);
    });

    this.hudTimer = 0;
    this.bannerTimer = null;
    this.toastTimer = null;
    this.lastHud = {};
    this.currentScreen = 'menu';
    this.mobile = this.detectTouch();
    this.leaderboardLoaded = false;

    this.bindActions();
    this.bindSettings();
    this.bindTouch();
    this.bindPointerChrome();
    this.syncSettings();
    this.showMenu();
  }

  // ---------- helpers ----------

  set(key, value) {
    const list = this.binds.get(key);
    if (!list) return;
    for (const element of list) {
      if (element.tagName === 'INPUT' || element.tagName === 'SELECT' || element.tagName === 'OUTPUT') {
        element.value = value;
      } else {
        element.textContent = value;
      }
    }
  }

  detectTouch() {
    if (this.save.settings.control === 'touch') return true;
    if (this.save.settings.control === 'maus') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 780;
  }

  money(value) {
    return moneyFormat.format(Math.round(value || 0));
  }

  // ---------- screens ----------

  hideScreens() {
    for (const screen of this.screens.values()) screen.hidden = true;
  }

  showScreen(name) {
    this.hideScreens();
    const screen = this.screens.get(name);
    if (screen) screen.hidden = false;
    this.currentScreen = name;
    this.el.hud.hidden = true;
    this.el.touch.hidden = true;
    this.el.pause.hidden = true;
    this.el.crosshair.hidden = true;
    document.body.classList.remove('in-run');
    this.refreshMenuStats();
    if (name === 'settings') this.syncSettings();
    if (name === 'hangar') this.renderUpgrades();
    if (name === 'leaderboard' && !this.leaderboardLoaded) this.loadLeaderboard();
  }

  showMenu() {
    this.showScreen('menu');
    this.refreshMenuStats();
  }

  enterRun() {
    this.hideScreens();
    this.el.hud.hidden = false;
    this.el.pause.hidden = true;
    document.body.classList.add('in-run');
    this.lastHud = {};
    this.el.crosshair.hidden = this.mobile;
    this.el.touch.hidden = !this.mobile;
    this.renderTouchLabels();
    this.updateHud(this.game.snapshot());
  }

  resumeRun() {
    this.hideScreens();
    this.el.hud.hidden = false;
    this.el.touch.hidden = !this.mobile;
    this.el.crosshair.hidden = this.mobile;
    document.body.classList.add('in-run');
  }

  showPause(snapshot) {
    this.el.pause.hidden = false;
    this.el.touch.hidden = true;
    this.el.crosshair.hidden = true;
    this.set('pause-wave', String(snapshot.wave));
    this.set('pause-ore', String(snapshot.ore));
    this.set('pause-money', this.money(cargoValue(this.game.cargo)));
  }

  showResults(result) {
    this.hideScreens();
    this.el.hud.hidden = true;
    this.el.touch.hidden = true;
    this.el.crosshair.hidden = true;
    this.el.pause.hidden = true;
    document.body.classList.remove('in-run');

    const reasons = {
      hull: 'Die Hülle hat nachgegeben. Das Feld behält den Rest.',
      manual: 'Run auf Befehl beendet. Der Frachtraum ist geborgen.',
      quit: 'Run abgebrochen. Geborgen wurde trotzdem.',
    };
    this.set('result-reason', reasons[result.reason] || reasons.hull);
    this.set('result-money', this.money(result.earned));
    this.set('result-wave', String(result.wave));
    this.set('result-ore', String(result.ore));
    this.set('result-duration', formatDuration(result.duration));
    this.set('result-total', this.money(result.total));

    const results = this.screens.get('results');
    if (results) results.hidden = false;
    this.currentScreen = 'results';
    this.refreshMenuStats();
    this.renderSyncNote();
  }

  // ---------- actions ----------

  bindActions() {
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action], [data-upgrade]');
      if (!button) return;
      this.audio.ensure();
      this.audio.ui();
      if (button.dataset.upgrade) {
        this.buyUpgrade(button.dataset.upgrade);
        return;
      }
      const action = button.dataset.action;
      switch (action) {
        case 'play':
          this.game.startRun();
          break;
        case 'menu':
          this.game.quitToMenu();
          break;
        case 'leaderboard':
          this.showScreen('leaderboard');
          this.loadLeaderboard(true);
          break;
        case 'leaderboard-refresh':
          this.leaderboardLoaded = false;
          this.loadLeaderboard(true);
          break;
        case 'settings':
          this.showScreen('settings');
          break;
        case 'hangar':
          if (this.game.state !== 'playing') this.game.showMenuBackdrop();
          this.showScreen('hangar');
          break;
        case 'pause':
          this.game.pause();
          break;
        case 'resume':
          this.game.resume();
          break;
        case 'end-run':
          this.game.endRun('manual');
          break;
        case 'quit-run':
          this.game.quitToMenu();
          break;
        case 'save-name':
          this.saveName();
          break;
        default:
          break;
      }
    });
  }

  buyUpgrade(key) {
    if (!UPGRADES[key]) return;
    const level = this.save.upgrades[key];
    const cost = upgradeCost(key, level);
    if (cost === null) return;
    if (this.save.money < cost) {
      this.toast('Guthaben reicht nicht. Ein Run bringt mehr Erz.');
      return;
    }
    this.save.money -= cost;
    this.save.upgrades[key] = level + 1;
    this.persist();
    this.renderUpgrades();
    this.refreshMenuStats();
    this.audio.ore();
  }

  async saveName() {
    const input = document.querySelector('[data-setting="name"]');
    const name = sanitizeName(input.value);
    if (!isValidName(name)) {
      this.set('name-note', 'Der Name braucht 2 bis 24 Zeichen.');
      input.focus();
      return;
    }
    this.save.name = name;
    this.persist();
    this.set('name-note', 'Wird gespeichert …');
    const result = await this.net.saveName(name);
    if (result.ok) {
      this.set('name-note', `Gespeichert als ${name}.`);
      this.refreshMenuStats();
    } else {
      this.set('name-note', `Lokal gespeichert als ${name}. Die Verbindung fehlt gerade.`);
    }
    this.renderSyncNote();
  }

  // ---------- settings ----------

  bindSettings() {
    document.querySelectorAll('[data-setting]').forEach((input) => {
      const key = input.dataset.setting;
      if (key === 'name') {
        input.addEventListener('change', () => {
          this.save.name = sanitizeName(input.value);
          this.persist();
        });
        return;
      }
      const eventName = input.type === 'range' || input.type === 'text' ? 'input' : 'change';
      input.addEventListener(eventName, () => {
        if (input.type === 'checkbox') this.save.settings[key] = input.checked;
        else if (input.type === 'range') this.save.settings[key] = Number(input.value);
        else this.save.settings[key] = input.value;

        if (key === 'quality' || key === 'reducedMotion' || key === 'sound' || key === 'music') {
          this.game.applySettings(this.save.settings);
        }
        if (key === 'control') {
          this.mobile = this.detectTouch();
          document.body.classList.toggle('touch-mode', this.mobile);
        }
        if (key === 'sensitivity') this.set('sensitivity-value', Number(input.value).toFixed(1));
        this.persist();
      });
    });
  }

  syncSettings() {
    document.querySelectorAll('[data-setting]').forEach((input) => {
      const key = input.dataset.setting;
      if (key === 'name') {
        input.value = this.save.name;
        return;
      }
      if (!(key in this.save.settings)) return;
      if (input.type === 'checkbox') input.checked = Boolean(this.save.settings[key]);
      else input.value = this.save.settings[key];
    });
    this.set('sensitivity-value', Number(this.save.settings.sensitivity).toFixed(1));
    this.set('name-note', this.save.name ? `Aktiver Name: ${this.save.name}` : 'Noch kein Name gesetzt.');
    this.renderSyncNote();
  }

  renderSyncNote() {
    const pending = this.save.pendingRuns.length;
    let text = 'Verbunden.';
    if (this.net.status !== 'online') text = 'Offline. Das Spiel läuft weiter.';
    if (pending > 0) {
      text = this.net.status === 'online'
        ? `${pending} Runs werden übertragen.`
        : `${pending} Runs lokal gespeichert. Sie gehen raus, sobald die Verbindung steht.`;
    }
    this.set('sync-note', text);

    const resultNote = document.querySelector('[data-bind="result-sync"]');
    if (resultNote) {
      if (pending > 0) {
        resultNote.hidden = false;
        resultNote.textContent =
          this.net.status === 'online'
            ? 'Der Run wird gerade übertragen.'
            : `Noch ${pending} Runs lokal gespeichert. Sie gehen raus, sobald die Verbindung steht.`;
      } else {
        resultNote.hidden = true;
      }
    }
  }

  onNetChange() {
    this.refreshMenuStats();
    this.renderSyncNote();
    if (this.currentScreen === 'leaderboard') this.loadLeaderboard(false);
  }

  async flushRuns() {
    const result = await this.net.flushQueue();
    this.persist();
    this.renderSyncNote();
    if (result.sent > 0 && this.currentScreen === 'leaderboard') this.loadLeaderboard(false);
  }

  // ---------- menu ----------

  refreshMenuStats() {
    const spent = UPGRADE_KEYS.reduce((sum, key) => sum + this.save.upgrades[key], 0);
    this.set('menu-money', this.money(this.save.money));
    this.set('menu-best', this.money(this.save.best.money));
    this.set('menu-pilot', this.save.name || 'Gast');
    this.set('menu-upgrades', `${spent} / 32`);
    this.set('menu-rank', this.net.status === 'online' ? 'Top 50' : 'Offline');

    const note = this.save.name
      ? `Pilot ${this.save.name}. Läuft lokal und auf dem Server.`
      : 'Noch kein Name gesetzt. In den Einstellungen eintragen.';
    this.set('menu-note', note);
  }

  // ---------- leaderboard ----------

  async loadLeaderboard(showSpinner = false) {
    const body = this.el.boardBody;
    if (showSpinner) {
      body.innerHTML = '<tr><td colspan="6" class="board-empty">Bestenliste wird geladen.</td></tr>';
    }
    const note = this.el.boardNote;
    const result = await this.net.leaderboard();
    this.leaderboardLoaded = true;

    if (!result.ok) {
      body.innerHTML =
        '<tr><td colspan="6" class="board-empty">Gerade keine Verbindung. Das Spiel läuft trotzdem, Runs werden lokal gespeichert.</td></tr>';
      const pending = this.save.pendingRuns.length;
      note.hidden = false;
      note.textContent = pending
        ? `${pending} Runs warten auf Übertragung.`
        : 'Die Bestenliste braucht eine Verbindung.';
      this.refreshMenuStats();
      return;
    }

    if (!result.entries.length) {
      body.innerHTML =
        '<tr><td colspan="6" class="board-empty">Noch keine Runs. Der erste Eintrag gehört dir.</td></tr>';
      note.hidden = true;
    } else {
      body.innerHTML = result.entries
        .map((entry, index) => {
          const rank = String(index + 1).padStart(2, '0');
          return `<tr class="${entry.mine ? 'is-mine' : ''}">
            <td class="board-rank">${rank}</td>
            <td class="board-name">${escapeHtml(entry.name)}</td>
            <td class="board-money">${this.money(entry.money)}</td>
            <td>${entry.wave}</td>
            <td>${entry.ore}</td>
            <td>${formatDuration(entry.duration)}</td>
          </tr>`;
        })
        .join('');
      note.hidden = true;
    }
    this.refreshMenuStats();
    this.renderSyncNote();
  }

  // ---------- hangar ----------

  renderUpgrades() {
    this.set('hangar-money', this.money(this.save.money));
    if (!this.el.upgradeList) return;
    this.el.upgradeList.innerHTML = UPGRADE_KEYS.map((key) => {
      const def = UPGRADES[key];
      const level = this.save.upgrades[key];
      const cost = upgradeCost(key, level);
      const maxed = cost === null;
      const affordable = canBuy(key, level, this.save.money);
      const pips = Array.from({ length: maxLevel(key) }, (_, index) =>
        `<span class="pip${index < level ? ' pip--on' : ''}"></span>`,
      ).join('');
      const disabled = maxed || !affordable ? 'disabled' : '';
      return `<li class="upgrade">
        <div class="upgrade-info">
          <div class="upgrade-head">
            <h3>${def.name}</h3>
            <span class="upgrade-level">Stufe ${level} / ${maxLevel(key)}</span>
          </div>
          <p class="upgrade-value">${formatEffect(key, level)}</p>
          <div class="pips" aria-hidden="true">${pips}</div>
        </div>
        <div class="upgrade-buy">
          <span class="price">${maxed ? 'Maximal' : this.money(cost)}</span>
          <button class="btn btn--small" data-upgrade="${key}" ${disabled}>
            ${maxed ? 'Ausgebaut' : 'Kaufen'}
          </button>
        </div>
      </li>`;
    }).join('');
  }

  // ---------- hud ----------

  updateHud(snapshot) {
    const now = performance.now();
    if (now - this.hudTimer < 90) return;
    this.hudTimer = now;

    const shield = Math.round(snapshot.shield);
    const hull = Math.round(snapshot.hull);
    this.set('shield-value', String(shield));
    this.set('hull-value', String(hull));
    this.set('hud-money', this.money(snapshot.money));
    this.set('hud-ore', `${snapshot.ore} / ${snapshot.capacity}`);
    this.set('hud-wave', String(snapshot.wave));

    const shieldFill = document.querySelector('[data-bind="shield-fill"]');
    const hullFill = document.querySelector('[data-bind="hull-fill"]');
    const boostFill = document.querySelector('[data-bind="boost-fill"]');
    if (shieldFill) {
      shieldFill.style.width = `${Math.max(0, Math.min(100, (snapshot.shield / snapshot.shieldMax) * 100))}%`;
      shieldFill.classList.toggle('is-low', snapshot.shield <= SHIELD_LOW);
    }
    if (hullFill) {
      hullFill.style.width = `${Math.max(0, Math.min(100, snapshot.hull))}%`;
      hullFill.classList.toggle('is-low', snapshot.hull <= 35);
    }
    if (boostFill) {
      boostFill.style.width = `${Math.max(0, Math.min(100, snapshot.boost * 100))}%`;
    }
  }

  banner(title, sub = '') {
    const banner = this.el.banner;
    banner.hidden = false;
    banner.querySelector('[data-bind="banner-title"]').textContent = title;
    banner.querySelector('[data-bind="banner-sub"]').textContent = sub;
    banner.classList.remove('is-visible');
    void banner.offsetWidth;
    banner.classList.add('is-visible');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      banner.hidden = true;
      banner.classList.remove('is-visible');
    }, 2200);
  }

  toast(text) {
    const toast = this.el.toast;
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2800);
  }

  flashDamage(strong) {
    const flash = this.el.damage;
    flash.style.setProperty('--flash', strong ? '0.55' : '0.3');
    flash.classList.remove('is-on');
    void flash.offsetWidth;
    flash.classList.add('is-on');
  }

  // ---------- pointer chrome ----------

  bindPointerChrome() {
    window.addEventListener('resize', () => {
      if (this.save.settings.control !== 'auto') return;
      const next = this.detectTouch();
      if (next === this.mobile) return;
      this.mobile = next;
      document.body.classList.toggle('touch-mode', next);
      if (this.game.state === 'playing') {
        this.el.touch.hidden = !next;
        this.el.crosshair.hidden = next;
      }
    });

    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      if (this.el.crosshair.hidden) return;
      this.el.crosshair.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    });

    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape' && this.currentScreen === 'leaderboard') {
        this.showMenu();
      }
    });
  }

  // ---------- touch ----------

  renderTouchLabels() {
    document.body.classList.toggle('touch-mode', this.mobile);
  }

  bindTouch() {
    const moveStick = document.querySelector('[data-stick="move"]');
    const aimStick = document.querySelector('[data-stick="aim"]');
    if (moveStick) {
      this.setupStick(moveStick, (x, y) => {
        this.game.touch.moveX = x;
        this.game.touch.moveY = -y;
      }, () => {
        this.game.touch.moveX = 0;
        this.game.touch.moveY = 0;
      });
    }
    if (aimStick) {
      this.setupStick(aimStick, (x, y) => {
        this.game.touch.aimX = x;
        this.game.touch.aimY = -y;
        this.game.touch.aimActive = true;
      }, () => {
        this.game.touch.aimX = 0;
        this.game.touch.aimY = 0;
        this.game.touch.aimActive = false;
      });
    }

    const bindHold = (selector, on, off) => {
      const element = document.querySelector(selector);
      if (!element) return;
      const start = (event) => {
        event.preventDefault();
        this.audio.ensure();
        on();
      };
      const stop = (event) => {
        event.preventDefault();
        off();
      };
      element.addEventListener('pointerdown', start);
      element.addEventListener('pointerup', stop);
      element.addEventListener('pointercancel', stop);
      element.addEventListener('pointerleave', stop);
    };

    bindHold('[data-touch="fire"]', () => { this.game.input.fire = true; }, () => { this.game.input.fire = false; });
    bindHold('[data-touch="boost"]', () => { this.game.touch.boost = true; }, () => { this.game.touch.boost = false; });
    bindHold('[data-touch="pause"]', () => { this.game.pause(); }, () => {});
  }

  setupStick(element, onMove, onEnd) {
    const knob = element.querySelector('.stick-knob');
    let pointerId = null;

    const send = (event) => {
      const rect = element.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = rect.width * 0.36;
      let dx = event.clientX - cx;
      let dy = event.clientY - cy;
      const length = Math.hypot(dx, dy);
      if (length > radius) {
        dx = (dx / length) * radius;
        dy = (dy / length) * radius;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      onMove(dx / radius, dy / radius);
    };

    element.addEventListener('pointerdown', (event) => {
      pointerId = event.pointerId;
      element.setPointerCapture(pointerId);
      this.audio.ensure();
      send(event);
    });
    element.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointerId) return;
      send(event);
    });
    const end = (event) => {
      if (event.pointerId !== pointerId) return;
      pointerId = null;
      knob.style.transform = 'translate(0, 0)';
      onEnd();
    };
    element.addEventListener('pointerup', end);
    element.addEventListener('pointercancel', end);
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
