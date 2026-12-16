import { CONTRACT, MUSEUM, ORE } from './config.js';
import {
  airTier,
  gunTier,
  maxAirLevel,
  maxGunLevel,
  maxSpeedLevel,
  maxToolLevel,
  nextAir,
  nextGun,
  nextSpeed,
  nextTool,
  speedTier,
  toolTier,
} from './core/economy.js';
import { airPercent, daysLeft } from './core/day.js';
import { isValidName, sanitizeName } from './core/save.js';

const moneyFormat = new Intl.NumberFormat('de-DE');
const decimalFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(date);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class UI {
  constructor({ game, save, persist, audio, net }) {
    this.game = game;
    this.save = save;
    this.persist = persist;
    this.audio = audio;
    this.net = net;

    this.screens = new Map();
    document.querySelectorAll('#screens [data-screen]').forEach((element) => {
      this.screens.set(element.dataset.screen, element);
    });
    this.overlays = {
      pause: document.querySelector('.overlay[data-screen="pause"]'),
      boot: document.querySelector('.overlay[data-screen="boot"]'),
    };

    this.binds = new Map();
    document.querySelectorAll('[data-bind]').forEach((element) => {
      const key = element.dataset.bind;
      if (!this.binds.has(key)) this.binds.set(key, []);
      this.binds.get(key).push(element);
    });

    this.el = {
      hud: document.getElementById('hud'),
      crosshair: document.querySelector('.crosshair'),
      prompt: document.querySelector('[data-bind="prompt"]'),
      radio: document.querySelector('[data-bind="radio"]'),
      airTrack: document.querySelector('[data-bind="air-meter"]'),
      toast: document.getElementById('toast'),
      banner: document.getElementById('banner'),
      touch: document.getElementById('touch-controls'),
      counter: document.querySelector('.hud-counter'),
      progressFill: document.querySelector('[data-bind="progress-fill"]'),
      airFill: document.querySelector('[data-bind="air-fill"]'),
      enterButton: document.querySelector('[data-touch="enter"]'),
      refreshButton: document.querySelector('[data-action="leaderboard-refresh"]'),
    };

    this.bannerTimer = null;
    this.toastTimer = null;
    this.radioTimer = null;
    this.hitTimer = null;
    this.currentScreen = 'menu';
    this.mobile = this.detectTouch();
    this.lander = null;
    this.padDirs = new Set();
    this.swallowNextClick = false;
    this.swallowClickTimer = null;
    this.leaderboardToken = 0;

    this.bindActions();
    this.bindSettings();
    this.bindTouch();
    this.bindChrome();
    this.syncSettings();
    this.renderTouchMode();
    this.showMenu();
  }

  set(key, value) {
    const list = this.binds.get(key);
    if (!list) return;
    const next = String(value);
    for (const element of list) {
      if (element.tagName === 'INPUT' || element.tagName === 'SELECT' || element.tagName === 'OUTPUT') {
        if (element.value !== next) element.value = next;
      } else if (element.textContent !== next) {
        element.textContent = next;
      }
    }
  }

  money(value) {
    return moneyFormat.format(Math.round(value || 0));
  }

  detectTouch() {
    if (this.save.settings.control === 'touch') return true;
    if (this.save.settings.control === 'maus') return false;
    return window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0;
  }

  hideScreens() {
    for (const screen of this.screens.values()) screen.hidden = true;
    this.overlays.pause.hidden = true;
    this.el.hud.hidden = true;
    this.el.touch.hidden = true;
  }

  showScreen(name) {
    this.hideScreens();
    document.body.classList.remove('in-run');
    const screen = this.screens.get(name);
    if (screen) screen.hidden = false;
    this.currentScreen = name;
    this.refreshMenuStats();
    if (name === 'settings') {
      this.syncSettings();
      this.renderSyncNote();
    }
    if (name === 'leaderboard') this.loadLeaderboard();
    if (name === 'menu') this.renderTouchMode();
  }

  showMenu() {
    this.showScreen('menu');
    this.refreshMenuStats();
  }

  enterRunView() {
    document.body.classList.add('in-run');
    this.renderTouchMode();
    this.el.touch.hidden = !this.mobile;
    this.el.crosshair.hidden = this.mobile;
  }

  enterRun() {
    this.hideScreens();
    this.el.hud.hidden = false;
    this.enterRunView();
    this.updateHud(this.game.hudData());
  }

  renderTouchMode() {
    document.body.classList.toggle('touch-mode', this.mobile);
  }

  clearTouchUi() {
    this.padDirs.clear();
    document.querySelectorAll('.pad-btn, .touch-btn').forEach((button) => button.classList.remove('is-active'));
    const stick = document.querySelector('[data-stick="move"]');
    if (stick) stick.hidden = true;
    const knob = stick?.querySelector('.stick-knob');
    if (knob) knob.style.transform = 'translate(0px, 0px)';
    this.game?.pressMine(false);
    this.game?.pressJet(false);
  }

  showPause(data) {
    this.el.hud.hidden = true;
    this.el.touch.hidden = true;
    this.el.crosshair.hidden = true;
    this.overlays.pause.hidden = false;
    this.clearTouchUi();
    this.set('pause-day', String(data.day));
    this.set('pause-air', `${Math.round(data.air)} s`);
    this.set('pause-rest', `${this.money(data.remaining)} m³`);
    this.overlays.pause.querySelector('[data-action="resume"]')?.focus({ preventScroll: true });
  }

  showLander(data) {
    this.hideScreens();
    document.body.classList.remove('in-run');
    this.clearTouchUi();
    this.lander = data;
    const screen = this.screens.get('lander');
    if (screen) screen.hidden = false;
    this.currentScreen = 'lander';

    this.set('lander-kicker', `Lander · Tag ${data.day} von ${CONTRACT.days}`);
    const titles = {
      air: 'Luft alle. Rein mit dir.',
      lander: 'Tag geschafft.',
      lost: 'Der Anzug hat dich verloren.',
      manual: 'Tag abgebrochen.',
    };
    this.set('lander-title', titles[data.reason] || 'Tag geschafft.');
    this.set('lander-reason', data.success
      ? 'Der Fels ist unter der Zielmenge. Der Auftrag ist erfüllt.'
      : 'Erz ist verkauft. Der Rest wartet draußen.');
    this.set('lander-iron', `${data.sold.iron} · ${this.money(data.sold.iron * ORE.iron.price)}`);
    this.set('lander-crystal', `${data.sold.crystal} · ${this.money(data.sold.crystal * ORE.crystal.price)}`);
    this.set('lander-rare', `${data.sold.rare} · ${this.money(data.sold.rare * ORE.rare.price)}`);
    this.set('lander-earn', this.money(data.earn));
    this.set('lander-money', this.money(this.save.money));

    const goalMet = data.success || data.removed >= CONTRACT.targetVolume;
    const left = daysLeft(data.day);
    if (goalMet) this.set('lander-reason', 'Der Fels ist unter der Zielmenge. Der Auftrag ist erfüllt.');
    this.set('next-label', goalMet || left <= 1 ? 'Lauf abschließen' : 'Nächster Tag');
    this.set('next-meta', goalMet ? 'Auftrag erfüllt' : left <= 1 ? 'Letzter Tag' : `Tag ${data.day + 1} · ${left - 1} übrig`);

    this.renderShop();
    this.renderSyncNote();
    if (data.earn > 0) this.audio.cash();
  }

  showResults(result) {
    this.hideScreens();
    document.body.classList.remove('in-run');
    this.clearTouchUi();
    const screen = this.screens.get('results');
    if (screen) {
      screen.hidden = false;
      screen.classList.toggle('is-fail', !result.success);
    }
    this.currentScreen = 'results';

    this.set('result-kicker', result.success ? 'Auftrag erfüllt' : 'Frist gerissen');
    this.set('result-headline', result.success ? 'Der Fels ist klein.' : 'Die Erde wartet weiter.');
    this.set('result-reason', result.success
      ? `In ${result.days} Tagen ${this.money(result.volume)} m³ aus dem Brocken geholt.`
      : `Nach ${result.days} Tagen sind ${this.money(result.remaining)} m³ übrig geblieben.`);
    this.set('result-days', String(result.days));
    this.set('result-volume', `${this.money(result.volume)} m³`);
    this.set('result-money', this.money(result.money));
    this.set('result-remaining', `${this.money(result.remaining)} m³`);
    this.set('result-total', this.money(this.save.money));
    this.refreshMenuStats();
    this.renderSyncNote();

    if (result.success) this.audio.success();
    else this.audio.fail();
  }

  bindChrome() {
    window.addEventListener('resize', () => {
      if (this.save.settings.control !== 'auto') return;
      const next = this.detectTouch();
      if (next === this.mobile) return;
      this.mobile = next;
      this.renderTouchMode();
      if (this.game.state === 'playing') {
        this.el.touch.hidden = !next;
        this.el.crosshair.hidden = next;
      }
    });

    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape') return;
      if (this.game.state === 'paused') {
        this.game.resume();
      } else if (['leaderboard', 'settings'].includes(this.currentScreen)) {
        this.showMenu();
      }
    });
  }

  bindTouch() {
    const stage = document.querySelector('[data-touch-stage]');
    const stick = document.querySelector('[data-stick="move"]');
    if (stage) this.setupTouchStage(stage, stick);

    const padButtons = document.querySelectorAll('[data-pad]');
    const padVectors = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
    const updatePad = () => {
      const x = (this.padDirs.has('right') ? 1 : 0) - (this.padDirs.has('left') ? 1 : 0);
      const y = (this.padDirs.has('up') ? 1 : 0) - (this.padDirs.has('down') ? 1 : 0);
      this.game.touch.x = x;
      this.game.touch.y = y;
    };
    padButtons.forEach((button) => {
      const dir = button.dataset.pad;
      const vector = padVectors[dir];
      if (!vector) return;
      const press = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        this.audio.ensure();
        try {
          button.setPointerCapture(event.pointerId);
        } catch {
          // capture is optional
        }
        if (!this.padDirs.has(dir)) {
          this.padDirs.add(dir);
          this.game.tapDirection(vector[0], vector[1]);
        }
        button.classList.add('is-active');
        updatePad();
      };
      const release = (event) => {
        if (event) event.preventDefault();
        if (!this.padDirs.has(dir)) return;
        this.padDirs.delete(dir);
        button.classList.remove('is-active');
        updatePad();
      };
      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    });

    document.querySelectorAll('[data-touch]').forEach((button) => {
      const action = button.dataset.touch;
      const press = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        this.audio.ensure();
        try {
          button.setPointerCapture(event.pointerId);
        } catch {
          // capture is optional
        }
        button.classList.add('is-active');
        if (action === 'mine') this.game.pressMine(true);
        else if (action === 'jet') this.game.pressJet(true);
        else if (action === 'jump') this.game.jump();
      };
      const release = (event) => {
        const wasActive = button.classList.contains('is-active');
        button.classList.remove('is-active');
        if (action === 'mine') this.game.pressMine(false);
        else if (action === 'jet') this.game.pressJet(false);
        else if ((action === 'enter' || action === 'pause') && wasActive && event?.type === 'pointerup') {
          // Open the next screen shortly after the finger lifts. The ghost
          // click of the tap is swallowed so it cannot trigger whatever button
          // appears underneath the finger on the new screen.
          this.swallowNextClick = true;
          clearTimeout(this.swallowClickTimer);
          this.swallowClickTimer = setTimeout(() => {
            this.swallowNextClick = false;
          }, 300);
          window.setTimeout(() => {
            if (action === 'enter') {
              if (this.game.state !== 'playing') return;
              if (this.game.nearLander) this.game.tryEnterLander();
              else this.toast('Erst zum Lander gehen.');
            } else if (action === 'pause' && this.game.state === 'playing') {
              this.game.pause();
            }
          }, 70);
        }
      };
      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    });
  }

  setupTouchStage(stage, stick) {
    const knob = stick?.querySelector('.stick-knob');
    let pointerId = null;
    let mode = null;
    let originX = 0;
    let originY = 0;
    let lastX = 0;
    let lastY = 0;
    let startTime = 0;
    let moved = 0;

    const hideStick = () => {
      if (!stick) return;
      stick.hidden = true;
      if (knob) knob.style.transform = 'translate(0px, 0px)';
    };

    const end = (event) => {
      if (event && event.pointerId !== pointerId) return;
      if (mode === 'move') {
        this.game.touch.x = 0;
        this.game.touch.y = 0;
      }
      pointerId = null;
      mode = null;
      hideStick();
    };

    stage.addEventListener('pointerdown', (event) => {
      if (pointerId !== null) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      this.audio.ensure();
      pointerId = event.pointerId;
      originX = lastX = event.clientX;
      originY = lastY = event.clientY;
      startTime = performance.now();
      moved = 0;
      try {
        stage.setPointerCapture(pointerId);
      } catch {
        // capture is optional
      }
      const leftZone = originX < window.innerWidth * 0.48 && originY > window.innerHeight * 0.38;
      mode = leftZone ? 'move' : 'look';
      if (mode === 'move' && stick) {
        stick.style.left = `${originX}px`;
        stick.style.top = `${originY}px`;
        stick.hidden = false;
        if (knob) knob.style.transform = 'translate(0px, 0px)';
        this.game.touch.x = 0;
        this.game.touch.y = 0;
      }
    });

    stage.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointerId) return;
      event.preventDefault();
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      moved += Math.hypot(dx, dy);

      if (mode === 'move') {
        const radius = Math.max(28, (stick?.offsetWidth || 104) * 0.34);
        let ox = event.clientX - originX;
        let oy = event.clientY - originY;
        const length = Math.hypot(ox, oy);
        if (length > radius) {
          ox = (ox / length) * radius;
          oy = (oy / length) * radius;
        }
        if (knob) knob.style.transform = `translate(${ox}px, ${oy}px)`;
        const dead = 7;
        const strength = Math.max(0, (length - dead) / (radius - dead));
        this.game.touch.x = length > dead ? Math.cos(Math.atan2(oy, ox)) * strength : 0;
        this.game.touch.y = length > dead ? -Math.sin(Math.atan2(oy, ox)) * strength : 0;
      } else {
        const sens = 0.0032 * (this.save.settings.sensitivity || 1);
        this.game.look(dx * sens, dy * sens);
      }
    });

    const finish = (event) => {
      if (event.pointerId !== pointerId) return;
      const tap = moved < 12 && performance.now() - startTime < 280;
      const tapMode = mode;
      const tapX = originX;
      end(event);
      if (!tap) return;
      if (tapMode === 'look') {
        if (tapX < window.innerWidth * 0.38) this.game.look(-0.22, 0);
        else if (tapX > window.innerWidth * 0.62) this.game.look(0.22, 0);
      } else if (tapMode === 'move') {
        this.game.tapDirection(0, 1);
      }
    };
    stage.addEventListener('pointerup', finish);
    stage.addEventListener('pointercancel', (event) => {
      if (event.pointerId === pointerId) end(event);
    });
    stage.addEventListener('lostpointercapture', (event) => {
      if (event.pointerId === pointerId) end(event);
    });
  }

  bindActions() {
    document.addEventListener('pointerdown', () => {
      this.swallowNextClick = false;
      clearTimeout(this.swallowClickTimer);
    }, true);

    document.addEventListener('click', (event) => {
      if (this.swallowNextClick) {
        this.swallowNextClick = false;
        clearTimeout(this.swallowClickTimer);
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const buy = event.target.closest('[data-buy]');
      if (buy) {
        event.stopPropagation();
        if (this.game.state !== 'lander' || buy.disabled) return;
        const key = buy.dataset.buy;
        const method = { tool: 'buyTool', gun: 'buyGun', air: 'buyAir', speed: 'buySpeed' }[key];
        const result = method ? this.game[method]() : 'invalid';
        if (result === 'money') this.toast('Zu wenig Guthaben.');
        else if (result === 'max') this.toast('Maximalstufe erreicht.');
        this.renderShop();
        return;
      }

      const target = event.target.closest('[data-action]');
      if (!target) return;
      const action = target.dataset.action;
      if (action === 'play') this.startRun();
      else if (action === 'continue-run') this.resumeSavedRun();
      else if (action === 'leaderboard') this.showScreen('leaderboard');
      else if (action === 'settings') this.showScreen('settings');
      else if (action === 'menu') {
        if (this.game.state === 'paused') this.game.quitToMenu();
        else this.showMenu();
      } else if (action === 'pause') this.game.pause();
      else if (action === 'resume') this.game.resume();
      else if (action === 'leaderboard-refresh') this.loadLeaderboard();
      else if (action === 'save-name') this.saveName();
      else if (action === 'next-day') this.nextDay();
    });
  }

  bindSettings() {
    document.querySelectorAll('[data-setting]').forEach((element) => {
      const key = element.dataset.setting;
      if (key === 'name') return;
      element.addEventListener('change', () => {
        if (key === 'sensitivity') {
          this.save.settings.sensitivity = Number(element.value);
          const output = document.querySelector('[data-bind="sensitivity-value"]');
          if (output) output.textContent = Number(element.value).toFixed(1).replace('.', ',');
          this.persist();
          return;
        }
        if (element.type === 'checkbox') this.save.settings[key] = element.checked;
        else if (key === 'quality' || key === 'control') this.save.settings[key] = element.value;
        else return;
        this.persist();

        if (key === 'control') {
          this.mobile = this.detectTouch();
          this.renderTouchMode();
          if (this.game.state === 'playing') {
            this.el.touch.hidden = !this.mobile;
            this.el.crosshair.hidden = this.mobile;
          }
        }
        this.game.applySettings(this.save.settings);
      });
    });
  }

  syncSettings() {
    for (const element of document.querySelectorAll('[data-setting]')) {
      const key = element.dataset.setting;
      if (key === 'name') {
        element.value = this.save.name || '';
        continue;
      }
      const value = this.save.settings[key];
      if (element.type === 'checkbox') element.checked = Boolean(value);
      else element.value = value;
    }
    const sensitivityOutput = document.querySelector('[data-bind="sensitivity-value"]');
    if (sensitivityOutput) sensitivityOutput.textContent = Number(this.save.settings.sensitivity || 1).toFixed(1).replace('.', ',');
  }

  async saveName() {
    const input = document.querySelector('[data-setting="name"]');
    if (!input) return;
    const clean = sanitizeName(input.value);
    const note = document.querySelector('[data-bind="name-note"]');
    if (!isValidName(clean)) {
      if (note) note.textContent = 'Name braucht 2 bis 24 Zeichen.';
      return;
    }
    this.save.name = clean;
    input.value = clean;
    this.persist();
    this.refreshMenuStats();
    if (note) note.textContent = 'Name gespeichert.';
    const result = await this.net.saveName(clean);
    if (note) note.textContent = result.ok ? 'Name gespeichert.' : 'Name lokal gespeichert. Bestenliste offline.';
    this.onNetChange();
  }

  onNetChange() {
    this.refreshMenuStats();
    this.renderSyncNote();
  }

  refreshMenuStats() {
    this.set('menu-best', this.money(this.save.best.volume || 0));
    this.set('menu-money', this.money(this.save.money || 0));
    this.set('menu-pilot', this.save.name || 'Gast');
    const resumeRow = document.getElementById('resume-row');
    if (resumeRow) {
      const hasSave = Boolean(this.save.run);
      resumeRow.hidden = !hasSave;
      if (hasSave) {
        this.set('resume-meta', `Tag ${this.save.run.day}`);
      }
    }
    const playLabel = document.querySelector('[data-bind="play-label"]');
    if (playLabel) playLabel.textContent = this.save.run ? 'Neuer Lauf' : 'Landen und graben';
    const saveNote = document.querySelector('[data-bind="menu-save"]');
    if (saveNote) {
      if (this.save.run) {
        saveNote.hidden = false;
        saveNote.textContent = `Gespeichert: Tag ${this.save.run.day}, ${this.money(this.save.run.removed)} m³`;
      } else {
        saveNote.hidden = true;
      }
    }
    const note = document.querySelector('[data-bind="menu-note"]');
    if (note) {
      const status = this.net?.status;
      note.dataset.state = status === 'online' ? 'online' : status === 'offline' ? 'offline' : 'connecting';
      if (status === 'online') {
        note.textContent = this.save.name
          ? `Angemeldet als ${this.save.name}. Läufe gehen an die Bestenliste.`
          : 'Verbunden. Anzeigename kann in den Einstellungen gesetzt werden.';
      } else if (status === 'offline') {
        note.textContent = 'Offline. Das Spiel läuft lokal, Läufe bleiben auf diesem Gerät.';
      } else {
        note.textContent = 'Anonymes Konto wird verbunden.';
      }
    }
    const rank = document.querySelector('[data-bind="menu-rank"]');
    if (rank) rank.textContent = 'Top 50';
  }

  renderSyncNote() {
    const note = document.querySelector('[data-bind="sync-note"]');
    if (!note) return;
    const status = this.net?.status;
    if (status === 'online') {
      note.textContent = 'Bestenliste verbunden.';
      note.dataset.state = 'online';
    } else if (status === 'connecting' || status === 'idle') {
      note.textContent = 'Verbindung wird hergestellt.';
      note.dataset.state = 'connecting';
    } else {
      note.textContent = 'Offline. Läufe bleiben lokal.';
      note.dataset.state = 'offline';
    }
  }

  async loadLeaderboard() {
    const body = document.querySelector('[data-bind="leaderboard-body"]');
    const note = document.querySelector('[data-bind="leaderboard-note"]');
    if (!body) return;
    const token = ++this.leaderboardToken;
    const refresh = this.el.refreshButton;
    if (refresh) {
      refresh.disabled = true;
      refresh.textContent = 'Lädt ...';
    }
    if (note) {
      note.hidden = true;
      note.dataset.state = 'warn';
    }
    body.innerHTML = '<tr><td colspan="6" class="board-empty">Bestenliste wird geladen.</td></tr>';
    const result = await this.net.leaderboard();
    if (token !== this.leaderboardToken) return;
    if (refresh) {
      refresh.disabled = false;
      refresh.textContent = 'Neu laden';
    }
    const entries = result?.entries || [];
    this.onNetChange();

    if (entries.length) {
      body.innerHTML = entries
        .map((row, index) => `<tr class="${row.mine ? 'is-mine' : ''}">
            <td class="board-rank">${index + 1}</td>
            <td class="board-name">${escapeHtml(row.name || 'Anonym')}</td>
            <td>${this.money(row.volume)}</td>
            <td>${row.days}</td>
            <td>${this.money(row.money)}</td>
            <td>${formatDate(row.createdAt)}</td>
          </tr>`)
        .join('');
      if (!result.ok && note) {
        note.hidden = false;
        note.dataset.state = 'warn';
        note.textContent = 'Offline. Zeige die zuletzt geladene Bestenliste.';
      }
      return;
    }
    if (result?.ok) {
      body.innerHTML = '<tr><td colspan="6" class="board-empty">Noch keine Läufe. Der erste Eintrag wartet.</td></tr>';
      return;
    }
    if (note) {
      note.hidden = false;
      note.dataset.state = 'error';
      note.textContent = 'Bestenliste gerade nicht erreichbar. Läufe bleiben lokal gespeichert.';
    }
    body.innerHTML = '<tr><td colspan="6" class="board-empty">Keine Verbindung zur Bestenliste.</td></tr>';
  }

  renderShop() {
    const data = this.lander;
    if (!data) return;
    this.set('lander-money', this.money(this.save.money));

    const makeItem = ({ key, current, next, level, maxLevel, value, nextValue }) => ({
      key,
      canBuy: Boolean(next) && this.save.money >= next.price,
      name: current.name,
      levelLabel: `Stufe ${level + 1} / ${maxLevel + 1}`,
      value: value(current),
      blurb: current.blurb,
      pips: Array.from({ length: maxLevel + 1 }, (_, index) => index <= level),
      next: next
        ? { name: next.name, value: nextValue(next), blurb: next.blurb, price: next.price }
        : null,
    });

    const renderList = (selector, items) => {
      const list = document.querySelector(selector);
      if (!list) return;
      list.innerHTML = items
        .map((item) => `<li class="upgrade">
            <div class="upgrade-owned">
              <span class="upgrade-kicker">Aktuell</span>
              <div class="upgrade-head">
                <h3>${escapeHtml(item.name)}</h3>
                <span class="upgrade-level">${escapeHtml(item.levelLabel)}</span>
              </div>
              <p class="upgrade-value">${escapeHtml(item.value)}</p>
              <p class="upgrade-blurb">${escapeHtml(item.blurb)}</p>
              <div class="pips" aria-hidden="true">${item.pips.map((on) => `<span class="pip ${on ? 'pip--on' : ''}"></span>`).join('')}</div>
            </div>
            ${item.next ? `<div class="buy-row ${item.canBuy ? 'is-affordable' : ''}">
              <div class="buy-info">
                <span class="buy-kicker">Nächste Stufe</span>
                <h3>${escapeHtml(item.next.name)}</h3>
                <p class="upgrade-value">${escapeHtml(item.next.value)}</p>
                <p class="upgrade-blurb">${escapeHtml(item.next.blurb)}</p>
              </div>
              <div class="buy-action">
                <span class="price"><small>Preis</small>${this.money(item.next.price)}</span>
                <button type="button" class="btn btn--buy" data-buy="${item.key}" ${item.canBuy ? '' : 'disabled'}>Kaufen</button>
              </div>
            </div>` : '<p class="upgrade-max">Maximalstufe erreicht</p>'}
          </li>`)
        .join('');
    };

    const level = {
      tool: this.save.upgrades.tool,
      gun: this.save.upgrades.gun,
      air: this.save.upgrades.air,
      speed: this.save.upgrades.speed,
    };
    const meter = (value) => decimalFormat.format(Number(value) || 0);
    const toolValue = (tier) => `${meter(tier.radius)} m Radius · ${tier.rate} m³/s`;

    renderList('[data-bind="tool-list"]', [
      makeItem({
        key: 'tool',
        current: toolTier(level.tool),
        next: nextTool(level.tool),
        level: level.tool,
        maxLevel: maxToolLevel(),
        value: toolValue,
        nextValue: toolValue,
      }),
    ]);
    renderList('[data-bind="gun-list"]', [
      makeItem({
        key: 'gun',
        current: gunTier(level.gun),
        next: nextGun(level.gun),
        level: level.gun,
        maxLevel: maxGunLevel(),
        value: (tier) => (tier.shots ? `${meter(tier.radius)} m Radius · ${tier.rate} m³/s automatisch` : 'Feuert nicht automatisch.'),
        nextValue: (tier) => `${meter(tier.radius)} m Radius · ${tier.rate} m³/s automatisch`,
      }),
    ]);
    renderList('[data-bind="air-list"]', [
      makeItem({
        key: 'air',
        current: airTier(level.air),
        next: nextAir(level.air),
        level: level.air,
        maxLevel: maxAirLevel(),
        value: (tier) => `${tier.seconds} s Luft pro Tag`,
        nextValue: (tier) => `${tier.seconds} s Luft pro Tag`,
      }),
    ]);
    renderList('[data-bind="speed-list"]', [
      makeItem({
        key: 'speed',
        current: speedTier(level.speed),
        next: nextSpeed(level.speed),
        level: level.speed,
        maxLevel: maxSpeedLevel(),
        value: (tier) => `${tier.speed} m/s laufen · ${tier.jetSpeed} m/s Düsen`,
        nextValue: (tier) => `${tier.speed} m/s laufen · ${tier.jetSpeed} m/s Düsen`,
      }),
    ]);

    const museumList = document.querySelector('[data-bind="museum-list"]');
    const museumCount = document.querySelector('[data-bind="museum-count"]');
    const found = this.save.museum || [];
    if (museumCount) museumCount.textContent = `${found.length} / ${MUSEUM.length}`;
    if (museumList) {
      museumList.innerHTML = MUSEUM
        .map((name) => {
          const has = found.includes(name);
          return `<li class="exhibit ${has ? '' : 'exhibit--empty'}">
            <span class="exhibit-mark" aria-hidden="true"></span>
            <span>${escapeHtml(has ? name : '???')}</span>
          </li>`;
        })
        .join('');
    }
  }

  updateHud(data) {
    this.set('day', String(data.day));
    this.set('volume', this.money(data.remaining));
    if (this.el.progressFill) this.el.progressFill.style.width = `${data.percent}%`;
    this.set('percent', String(Math.round(data.percent)));
    this.set('money', this.money(data.money));
    this.set('air-value', String(Math.ceil(data.air)));
    const percent = airPercent(data.air, data.airMax);
    if (this.el.airFill) this.el.airFill.style.width = `${percent}%`;
    this.set('tool', data.tool);
    this.set('gun', data.gun === 'Keine Bordkanone' ? 'Keine' : data.gun);
    this.set('ore-iron', String(data.ore.iron));
    this.set('ore-crystal', String(data.ore.crystal));
    this.set('ore-rare', String(data.ore.rare));
    this.set('depth', decimalFormat.format(data.depth || 0));
    this.set('clock', formatDuration(data.playTime));
    const airMeter = this.el.airTrack;
    if (airMeter) {
      airMeter.classList.toggle('is-warn', percent < 35);
      airMeter.classList.toggle('is-danger', percent < 15);
    }

    const prompt = this.el.prompt;
    if (prompt) {
      const text = data.nearLander ? 'E — in den Lander' : '';
      prompt.hidden = !text;
      if (text) prompt.textContent = text;
    }
    if (this.el.enterButton) this.el.enterButton.classList.toggle('is-ready', Boolean(data.nearLander));
  }

  banner(title, subtitle = '') {
    const el = this.el.banner;
    if (!el) return;
    this.set('banner-title', title);
    this.set('banner-sub', subtitle);
    clearTimeout(this.bannerTimer);
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('is-visible'));
    this.bannerTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      this.bannerTimer = setTimeout(() => {
        el.hidden = true;
      }, 180);
    }, 2300);
  }

  radio(line) {
    const el = this.el.radio;
    if (!el) return;
    el.textContent = line;
    el.hidden = false;
    clearTimeout(this.radioTimer);
    this.radioTimer = setTimeout(() => {
      el.hidden = true;
    }, 6500);
  }

  bumpVolume(amount) {
    if (!amount) return;
    const counter = this.el.counter;
    if (!counter) return;
    counter.classList.add('is-hit');
    clearTimeout(this.hitTimer);
    this.hitTimer = setTimeout(() => counter.classList.remove('is-hit'), 180);
  }

  flushRuns() {
    if (!this.net?.online) {
      this.renderSyncNote();
      return;
    }
    this.net.flushQueue().then(() => {
      this.renderSyncNote();
      this.refreshMenuStats();
    });
  }

  startRun() {
    this.game.startRun();
  }

  resumeSavedRun() {
    if (!this.save.run) return;
    this.game.resumeRun();
  }

  nextDay() {
    this.game.nextDay();
  }

  toast(message) {
    const el = this.el.toast;
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }
}
