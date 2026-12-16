import { AIR_TANKS, CONTRACT, GUNS, MUSEUM, ORE, THRUSTERS, TOOLS } from './config.js';
import { airTier, gunTier, maxAirLevel, maxGunLevel, maxSpeedLevel, maxToolLevel, nextAir, nextGun, nextSpeed, nextTool, speedTier, toolTier } from './core/economy.js';
import { airPercent, airWarning, daysLeft } from './core/day.js';
import { isValidName, sanitizeName } from './core/save.js';

const moneyFormat = new Intl.NumberFormat('de-DE');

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
    };

    this.hudTimer = 0;
    this.bannerTimer = null;
    this.toastTimer = null;
    this.radioTimer = null;
    this.currentScreen = 'menu';
    this.mobile = this.detectTouch();
    this.leaderboardLoaded = false;
    this.lander = null;

    this.bindActions();
    this.bindSettings();
    this.bindTouch();
    this.bindChrome();
    this.syncSettings();
    this.showMenu();
  }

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

  money(value) {
    return moneyFormat.format(Math.round(value || 0));
  }

  detectTouch() {
    if (this.save.settings.control === 'touch') return true;
    if (this.save.settings.control === 'maus') return false;
    return window.matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
  }

  hideScreens() {
    for (const screen of this.screens.values()) screen.hidden = true;
    this.overlays.pause.hidden = true;
    this.el.hud.hidden = true;
    this.el.touch.hidden = true;
  }

  showScreen(name) {
    this.hideScreens();
    const screen = this.screens.get(name);
    if (screen) screen.hidden = false;
    this.currentScreen = name;
    this.refreshMenuStats();
    if (name === 'settings') this.syncSettings();
    if (name === 'leaderboard' && !this.leaderboardLoaded) this.loadLeaderboard();
    if (name === 'lander') this.renderShop();
  }

  showMenu() {
    this.showScreen('menu');
    this.refreshMenuStats();
  }

  enterRun() {
    this.hideScreens();
    this.el.hud.hidden = false;
    document.body.classList.add('in-run');
    this.el.touch.hidden = !this.mobile;
    this.el.crosshair.hidden = this.mobile;
    this.renderTouchMode();
    this.updateHud(this.game.hudData());
  }

  resumeRun() {
    this.hideScreens();
    this.el.hud.hidden = false;
    document.body.classList.add('in-run');
    this.el.touch.hidden = !this.mobile;
    this.el.crosshair.hidden = this.mobile;
  }

  showPause(data) {
    this.el.hud.hidden = true;
    this.el.touch.hidden = true;
    this.el.crosshair.hidden = true;
    this.overlays.pause.hidden = false;
    this.set('pause-day', String(data.day));
    this.set('pause-air', `${Math.round(data.air)} s`);
    this.set('pause-rest', `${this.money(data.remaining)} m³`);
  }

  showLander(data) {
    this.hideScreens();
    document.body.classList.remove('in-run');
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

    const left = daysLeft(data.day);
    this.set('next-label', data.success ? 'Lauf abschließen' : left <= 1 ? 'Lauf abschließen' : 'Nächster Tag');
    this.set('next-meta', data.success ? 'Auftrag erfüllt' : `Tag ${data.day + 1} · ${left - 1} übrig`);

    this.renderShop();
    this.renderMuseum();
    this.renderSyncNote();
    if (data.earn > 0) this.audio.cash();
  }

  showResults(result) {
    this.hideScreens();
    document.body.classList.remove('in-run');
    const screen = this.screens.get('results');
    if (screen) screen.hidden = false;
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
    this.set('result-total', `${this.money(this.save.money)}`);
    this.refreshMenuStats();
    this.renderSyncNote();
  }

  renderShop() {
    this.set('lander-money', this.money(this.save.money));
    const toolList = document.querySelector('[data-bind="tool-list"]');
    const gunList = document.querySelector('[data-bind="gun-list"]');
    const airList = document.querySelector('[data-bind="air-list"]');
    const speedList = document.querySelector('[data-bind="speed-list"]');
    if (toolList) toolList.innerHTML = this.upgradeRows('tool');
    if (gunList) gunList.innerHTML = this.upgradeRows('gun');
    if (airList) airList.innerHTML = this.upgradeRows('air');
    if (speedList) speedList.innerHTML = this.upgradeRows('speed');
  }

  upgradeRows(kind) {
    const configs = {
      tool: { list: TOOLS, level: this.save.upgrades.tool, max: maxToolLevel, next: nextTool, tier: toolTier },
      gun: { list: GUNS, level: this.save.upgrades.gun, max: maxGunLevel, next: nextGun, tier: gunTier },
      air: { list: AIR_TANKS, level: this.save.upgrades.air, max: maxAirLevel, next: nextAir, tier: airTier },
      speed: { list: THRUSTERS, level: this.save.upgrades.speed, max: maxSpeedLevel, next: nextSpeed, tier: speedTier },
    };
    const cfg = configs[kind];
    const list = cfg.list;
    const level = cfg.level;
    const max = cfg.max();
    const next = cfg.next(level);
    const affordable = next ? this.save.money >= next.price : false;

    const effectFor = (entry) => {
      if (kind === 'tool') return `${entry.rate} m³/s · Krater ${entry.radius.toFixed(1)} m`;
      if (kind === 'gun') return entry.shots ? `${entry.shots.toFixed(1)} Schuss/s · Krater ${entry.radius.toFixed(1)} m` : 'Kein Geschütz montiert';
      if (kind === 'air') return `${entry.seconds} s Luft pro Tag`;
      if (kind === 'speed') return `${entry.speed.toFixed(1)} m/s · Jet ${entry.jetSpeed.toFixed(1)}`;
      return '';
    };

    const rows = list.map((entry, index) => {
      const owned = index <= level;
      const current = index === level;
      const pips = Array.from({ length: list.length }, (_, i) =>
        `<span class="pip${i <= level ? ' pip--on' : ''}"></span>`,
      ).join('');
      return `<li class="upgrade${owned ? ' is-owned' : ''}${current ? ' is-current' : ''}">
        <div class="upgrade-info">
          <div class="upgrade-head">
            <h3>${entry.name}</h3>
            <span class="upgrade-level">${current ? 'Im Einsatz' : owned ? 'Gekauft' : `Stufe ${index + 1}`}</span>
          </div>
          <p class="upgrade-value">${effectFor(entry)}</p>
          <p class="upgrade-blurb">${entry.blurb ?? ''}</p>
          <div class="pips" aria-hidden="true">${pips}</div>
        </div>
      </li>`;
    });

    const buyRow = next
      ? `<li class="upgrade buy-row">
          <div class="upgrade-info">
            <div class="upgrade-head">
              <h3>${next.name}</h3>
              <span class="upgrade-level">Stufe ${level + 1} / ${max}</span>
            </div>
            <p class="upgrade-value">${effectFor(next)}</p>
            <p class="upgrade-blurb">${next.blurb ?? ''}</p>
          </div>
          <div class="upgrade-buy">
            <span class="price">${this.money(next.price)}</span>
            <button class="btn btn--small" data-buy="${kind}" ${affordable ? '' : 'disabled'}>Kaufen</button>
          </div>
        </li>`
      : `<li class="upgrade buy-row"><div class="upgrade-info"><p class="upgrade-value">Alles ausgebaut.</p></div></li>`;

    return rows.slice(Math.max(0, level - 1)).join('') + buyRow;
  }

  renderMuseum() {
    const list = document.querySelector('[data-bind="museum-list"]');
    if (!list) return;
    this.set('museum-count', `${this.save.museum.length} / ${MUSEUM.length}`);
    list.innerHTML = this.save.museum
      .map((item) => `<li class="exhibit"><span class="exhibit-mark"></span>${item}</li>`)
      .join('');
    if (!this.save.museum.length) {
      list.innerHTML = '<li class="exhibit exhibit--empty">Noch nichts gefunden. Seltenmetall freilegen hilft.</li>';
    }
  }

  buy(kind) {
    const result =
      kind === 'tool'
        ? this.game.buyTool()
        : kind === 'gun'
          ? this.game.buyGun()
          : kind === 'air'
            ? this.game.buyAir()
            : this.game.buySpeed();
    if (result !== 'ok') {
      this.toast(result === 'max' ? 'Mehr geht nicht.' : 'Guthaben reicht nicht.');
      return;
    }
    this.renderShop();
    this.renderMuseum();
    this.refreshMenuStats();
  }

  updateHud(data) {
    const now = performance.now();
    if (now - this.hudTimer < 90) return;
    this.hudTimer = now;

    this.set('volume', this.money(data.remaining));
    this.set('percent', String(Math.round(data.percent)));
    this.set('day', String(data.day));
    this.set('money', this.money(data.money));
    this.set('tool', data.tool);
    this.set('gun', data.gun);
    this.set('ore', `${data.ore.iron} / ${data.ore.crystal} / ${data.ore.rare}`);
    this.set('air-value', String(Math.max(0, Math.round(data.air))));
    this.set('clock', formatDuration(data.playTime));

    const fill = document.querySelector('[data-bind="progress-fill"]');
    if (fill) fill.style.width = `${Math.min(100, data.percent)}%`;

    const airFill = document.querySelector('[data-bind="air-fill"]');
    if (airFill) airFill.style.width = `${airPercent(data.air, data.airMax)}%`;
    if (this.el.airTrack) {
      const level = airWarning(data.air, data.airMax);
      this.el.airTrack.classList.toggle('is-warn', level === 'warn');
      this.el.airTrack.classList.toggle('is-danger', level === 'danger');
    }

    this.el.prompt.hidden = !data.nearLander;
  }

  bumpVolume() {
    if (!this.el.counter) return;
    this.el.counter.classList.remove('is-hit');
    void this.el.counter.offsetWidth;
    this.el.counter.classList.add('is-hit');
  }

  radio(text) {
    const element = this.el.radio;
    element.hidden = false;
    element.textContent = text;
    clearTimeout(this.radioTimer);
    this.radioTimer = setTimeout(() => {
      element.hidden = true;
    }, 9000);
  }

  toast(text) {
    const toast = this.el.toast;
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3000);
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
    }, 2400);
  }

  bindActions() {
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action], [data-buy]');
      if (!button) return;
      this.audio.ensure();
      this.audio.ui();
      if (button.dataset.buy) {
        this.buy(button.dataset.buy);
        return;
      }
      switch (button.dataset.action) {
        case 'play':
          this.game.startRun();
          break;
        case 'continue-run':
          this.game.resumeRun();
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
        case 'pause':
          this.game.pause();
          break;
        case 'resume':
          this.game.resume();
          break;
        case 'next-day':
          this.game.nextDay();
          break;
        case 'save-name':
          this.saveName();
          break;
        default:
          break;
      }
    });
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
    this.set('name-note', result.ok ? `Gespeichert als ${name}.` : `Lokal gespeichert als ${name}. Keine Verbindung.`);
    this.refreshMenuStats();
    this.renderSyncNote();
  }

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

        if (['quality', 'reducedMotion', 'sound', 'music'].includes(key)) {
          this.game.applySettings(this.save.settings);
        }
        if (key === 'control') {
          this.mobile = this.detectTouch();
          document.body.classList.toggle('touch-mode', this.mobile);
          this.el.touch.hidden = !(this.mobile && this.game.state === 'playing');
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
    let text = this.net.status === 'online' ? 'Verbunden.' : 'Offline. Das Spiel läuft weiter.';
    if (pending > 0) {
      text = this.net.status === 'online'
        ? `${pending} Runs werden übertragen.`
        : `${pending} Runs lokal gespeichert. Sie gehen raus, sobald die Verbindung steht.`;
    }
    this.set('sync-note', text);

    const note = document.querySelector('[data-bind="result-sync"]');
    if (note) {
      if (pending > 0) {
        note.hidden = false;
        note.textContent = this.net.status === 'online'
          ? 'Der Lauf wird gerade übertragen.'
          : `Noch ${pending} Runs lokal gespeichert.`;
      } else {
        note.hidden = true;
      }
    }
  }

  onNetChange() {
    this.refreshMenuStats();
    this.renderSyncNote();
    if (this.currentScreen === 'leaderboard') this.loadLeaderboard(false);
  }

  async flushRuns() {
    await this.net.flushQueue();
    this.persist();
    this.renderSyncNote();
  }

  refreshMenuStats() {
    this.set('menu-money', this.money(this.save.money));
    this.set('menu-best', this.money(this.save.best.volume));
    this.set('menu-pilot', this.save.name || 'Gast');
    this.set('menu-rank', this.net.status === 'online' ? 'Top 50' : 'Offline');
    this.set(
      'menu-note',
      this.save.name
        ? `Miner ${this.save.name}. Werkzeug: ${toolTier(this.save.upgrades.tool).name}.`
        : 'Noch kein Name gesetzt. In den Einstellungen eintragen.',
    );

    const run = this.save.run;
    const resumeRow = document.getElementById('resume-row');
    if (resumeRow) resumeRow.hidden = !run;
    this.set('play-label', run ? 'Neuen Lauf starten' : 'Landen und graben');
    if (run) {
      this.set('resume-meta', `Tag ${run.day} · ${this.money(run.removed)} m³`);
      this.set('menu-save', `Lauf gespeichert: Tag ${run.day} von ${CONTRACT.days} · ${this.money(run.removed)} m³ abgebaut`);
    }
    const saveNote = document.querySelector('[data-bind="menu-save"]');
    if (saveNote) saveNote.hidden = !run;
  }

  async loadLeaderboard(showSpinner = false) {
    const body = document.querySelector('[data-bind="leaderboard-body"]');
    const note = document.querySelector('[data-bind="leaderboard-note"]');
    if (showSpinner) {
      body.innerHTML = '<tr><td colspan="6" class="board-empty">Bestenliste wird geladen.</td></tr>';
    }
    const result = await this.net.leaderboard();
    this.leaderboardLoaded = true;

    if (!result.ok) {
      body.innerHTML =
        '<tr><td colspan="6" class="board-empty">Keine Verbindung. Das Spiel läuft trotzdem, Runs werden lokal gespeichert.</td></tr>';
      const pending = this.save.pendingRuns.length;
      note.hidden = false;
      note.textContent = pending ? `${pending} Runs warten auf Übertragung.` : 'Die Bestenliste braucht eine Verbindung.';
      this.refreshMenuStats();
      return;
    }

    if (!result.entries.length) {
      body.innerHTML = '<tr><td colspan="6" class="board-empty">Noch kein Loch. Der erste Eintrag gehört dir.</td></tr>';
      note.hidden = true;
    } else {
      body.innerHTML = result.entries
        .map((entry, index) => `<tr class="${entry.mine ? 'is-mine' : ''}">
          <td class="board-rank">${String(index + 1).padStart(2, '0')}</td>
          <td class="board-name">${escapeHtml(entry.name)}</td>
          <td class="board-money">${this.money(entry.volume)}</td>
          <td>${entry.days}</td>
          <td>${this.money(entry.money)}</td>
          <td>${formatDate(entry.createdAt)}</td>
        </tr>`)
        .join('');
      note.hidden = true;
    }
    this.refreshMenuStats();
    this.renderSyncNote();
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
      if (event.code === 'Escape' && ['leaderboard', 'settings'].includes(this.currentScreen)) {
        this.showMenu();
      }
    });
  }

  renderTouchMode() {
    document.body.classList.toggle('touch-mode', this.mobile);
  }

  bindTouch() {
    const moveZone = document.querySelector('[data-zone="move"]');
    const lookZone = document.querySelector('[data-zone="look"]');
    const moveStick = document.querySelector('[data-stick="move"]');
    const lookStick = document.querySelector('[data-stick="look"]');
    if (moveZone && moveStick) {
      this.setupFloatingStick(moveZone, moveStick, (x, y) => {
        this.game.touch.x = x;
        this.game.touch.y = -y;
      }, () => {
        this.game.touch.x = 0;
        this.game.touch.y = 0;
      });
    }
    if (lookZone && lookStick) {
      this.setupFloatingStick(lookZone, lookStick, (x, y) => {
        this.game.touch.lookX = x;
        this.game.touch.lookY = y;
      }, () => {
        this.game.touch.lookX = 0;
        this.game.touch.lookY = 0;
      });
    }

    const bindHold = (selector, on, off) => {
      const element = document.querySelector(selector);
      if (!element) return;
      element.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        this.audio.ensure();
        on();
      });
      element.addEventListener('pointerup', (event) => {
        event.preventDefault();
        off();
      });
      element.addEventListener('pointercancel', off);
      element.addEventListener('pointerleave', off);
    };

    bindHold('[data-touch="mine"]', () => { this.game.touch.mine = true; }, () => { this.game.touch.mine = false; });
    bindHold('[data-touch="jet"]', () => { this.game.touch.jet = true; }, () => { this.game.touch.jet = false; });
    bindHold('[data-touch="enter"]', () => this.game.tryEnterLander(), () => {});
    bindHold('[data-touch="pause"]', () => this.game.pause(), () => {});
  }

  setupFloatingStick(zone, stick, onMove, onEnd) {
    const knob = stick.querySelector('.stick-knob');
    let pointerId = null;
    let origin = null;

    const radius = () => stick.offsetWidth * 0.36 || 32;

    const reset = () => {
      stick.hidden = true;
      knob.style.transform = 'translate(0, 0)';
      pointerId = null;
      origin = null;
      onEnd();
    };

    zone.addEventListener('pointerdown', (event) => {
      if (pointerId !== null) return;
      pointerId = event.pointerId;
      try { zone.setPointerCapture(pointerId); } catch (e) {}
      this.audio.ensure();
      origin = { x: event.clientX, y: event.clientY };
      const size = stick.offsetWidth || 100;
      stick.style.left = origin.x + 'px';
      stick.style.top = origin.y + 'px';
      stick.hidden = false;
      knob.style.transform = 'translate(0, 0)';
      onMove(0, 0);
    });

    zone.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointerId || !origin) return;
      const r = radius();
      let dx = event.clientX - origin.x;
      let dy = event.clientY - origin.y;
      const length = Math.hypot(dx, dy);
      if (length > r) {
        dx = (dx / length) * r;
        dy = (dy / length) * r;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      onMove(dx / r, dy / r);
    });

    const end = (event) => {
      if (event.pointerId !== pointerId) return;
      reset();
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('pointerleave', (event) => {
      if (event.pointerId === pointerId) reset();
    });
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export { formatDuration };
