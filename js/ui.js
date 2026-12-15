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
    this.set('result-total', this.money(this.save.money));
    this.refreshMenuStats();
    this.renderSyncNote();

    if (result.success) this.audio.success();
    else this.audio.fail();
  }

  renderTouchMode() {
    document.body.classList.toggle('touch-mode', this.mobile);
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

  bindActions() {
    document.addEventListener('click', (event) => {
      const target = event.target.closest('[data-action]');
      if (!target) return;
      const action = target.dataset.action;
      if (action === 'play') this.startRun();
      else if (action === 'continue-run') this.resumeSavedRun();
      else if (action === 'leaderboard') this.showScreen('leaderboard');
      else if (action === 'settings') this.showScreen('settings');
      else if (action === 'menu') this.showMenu();
      else if (action === 'pause') this.game.pause();
      else if (action === 'resume') this.game.resume();
      else if (action === 'leaderboard-refresh') this.loadLeaderboard();
      else if (action === 'save-name') this.saveName();
      else if (action === 'next-day') this.nextDay();
    });
  }

  bindSettings() {
    document.querySelectorAll('[data-setting]').forEach((element) => {
      const key = element.dataset.setting;
      element.addEventListener('change', () => {
        if (element.type === 'checkbox') this.save.settings[key] = element.checked;
        else this.save.settings[key] = element.value;
        this.persist();
        if (key === 'control') {
          this.mobile = this.detectTouch();
          this.renderTouchMode();
          if (this.game.state === 'playing') {
            this.el.touch.hidden = !this.mobile;
            this.el.crosshair.hidden = this.mobile;
          }
        }
        if (key === 'quality') this.game.applyQuality(this.save.settings.quality);
      });
    });
  }

  syncSettings() {
    for (const element of document.querySelectorAll('[data-setting]')) {
      const key = element.dataset.setting;
      const value = this.save.settings[key];
      if (element.type === 'checkbox') element.checked = Boolean(value);
      else element.value = value;
    }
    const sensitivityOutput = document.querySelector('[data-bind="sensitivity-value"]');
    if (sensitivityOutput) sensitivityOutput.textContent = Number(this.save.settings.sensitivity || 1).toFixed(1);
  }

  refreshMenuStats() {
    this.set('menu-best', this.money(this.save.bestVolume || 0));
    this.set('menu-money', this.money(this.save.money || 0));
    this.set('menu-pilot', this.save.profile?.name || 'Gast');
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
        saveNote.textContent = `Gespeichert: Tag ${this.save.run.day}, ${this.money(this.save.run.volumeMined)} m³`;
      } else {
        saveNote.hidden = true;
      }
    }
  }

  renderSyncNote() {
    const note = document.querySelector('[data-bind="sync-note"]');
    if (!note) return;
    note.textContent = this.net?.online ? 'Verbunden.' : 'Offline. Läuft lokal.';
  }

  async loadLeaderboard() {
    this.leaderboardLoaded = true;
    const body = document.querySelector('[data-bind="leaderboard-body"]');
    const note = document.querySelector('[data-bind="leaderboard-note"]');
    if (!body) return;
    body.innerHTML = '<tr><td colspan="6" class="board-empty">Bestenliste wird geladen.</td></tr>';
    try {
      const rows = await this.net.fetchLeaderboard();
      if (!rows || !rows.length) {
        body.innerHTML = '<tr><td colspan="6" class="board-empty">Noch keine Läufe. Sei der Erste.</td></tr>';
        return;
      }
      body.innerHTML = rows
        .map((row, index) => {
          const isMine = row.user_id && row.user_id === this.net.userId;
          return `<tr class="${isMine ? 'is-mine' : ''}">
            <td class="board-rank">${index + 1}</td>
            <td class="board-name">${escapeHtml(row.display_name || 'Anonym')}</td>
            <td>${this.money(row.ore_mined)}</td>
            <td>${row.wave}</td>
            <td>${this.money(row.money)}</td>
            <td>${formatDate(row.created_at)}</td>
          </tr>`;
        })
        .join('');
    } catch (error) {
      if (note) {
        note.hidden = false;
        note.textContent = 'Bestenliste offline. Zeige lokalen Puffer.';
      }
      const cached = this.net.readCachedLeaderboard();
      if (cached && cached.length) {
        body.innerHTML = cached
          .map((row, index) => `<tr><td class="board-rank">${index + 1}</td><td class="board-name">${escapeHtml(row.display_name || 'Anonym')}</td><td>${this.money(row.ore_mined)}</td><td>${row.wave}</td><td>${this.money(row.money)}</td><td>${formatDate(row.created_at)}</td></tr>`)
          .join('');
      } else {
        body.innerHTML = '<tr><td colspan="6" class="board-empty">Bestenliste nicht erreichbar.</td></tr>';
      }
    }
  }

  renderShop() {
    const data = this.lander;
    if (!data) return;
    this.set('lander-money', this.money(this.save.money));

    const renderList = (selector, items) => {
      const list = document.querySelector(selector);
      if (!list) return;
      list.innerHTML = items
        .map((item) => {
          const current = item.current;
          const owned = item.owned;
          const canBuy = item.canBuy;
          const cls = current ? 'upgrade is-current' : owned ? 'upgrade is-owned' : 'upgrade is-ownable';
          return `<li class="${cls}">
            <div class="upgrade-info">
              <div class="upgrade-head">
                <h3>${escapeHtml(item.name)}</h3>
                <span class="upgrade-level">${escapeHtml(item.levelLabel)}</span>
              </div>
              <p class="upgrade-value">${escapeHtml(item.value)}</p>
              <p class="upgrade-blurb">${escapeHtml(item.blurb)}</p>
              <div class="pips">${item.pips.map((on) => `<span class="pip ${on ? 'pip--on' : ''}"></span>`).join('')}</div>
            </div>
            ${canBuy ? `<div class="buy-row"><div class="upgrade-info"><div class="upgrade-head"><h3>${escapeHtml(item.name)}</h3><span class="upgrade-level">Nächste Stufe</span></div><p class="upgrade-value">${escapeHtml(item.nextValue)}</p><p class="upgrade-blurb">${escapeHtml(item.nextBlurb)}</p></div><div class="upgrade-buy"><span class="price">${this.money(item.price)}</span><button class="btn" data-action="buy-${item.key}" data-buy="${item.key}">${item.buyLabel}</button></div></div>` : ''}
          </li>`;
        })
        .join('');
    };

    renderList('[data-bind="tool-list"]', data.tools);
    renderList('[data-bind="gun-list"]', data.guns);
    renderList('[data-bind="air-list"]', data.air);
    renderList('[data-bind="speed-list"]', data.speed);

    const museumList = document.querySelector('[data-bind="museum-list"]');
    const museumCount = document.querySelector('[data-bind="museum-count"]');
    if (museumCount) museumCount.textContent = `${data.museumFound} / ${MUSEUM.items.length}`;
    if (museumList) {
      museumList.innerHTML = MUSEUM.items
        .map((item) => {
          const found = data.museumFoundIds.includes(item.id);
          return `<li class="exhibit ${found ? '' : 'exhibit--empty'}">
            <span class="exhibit-mark" style="opacity:${found ? 1 : 0.25}"></span>
            <span>${escapeHtml(found ? item.name : '???')}</span>
          </li>`;
        })
        .join('');
    }

    document.querySelectorAll('[data-buy]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const key = button.dataset.buy;
        this.game.buy(key);
        this.renderShop();
      });
    });
  }

  updateHud(data) {
    this.set('day', String(data.day));
    this.set('volume', this.money(data.volume));
    this.set('progress-fill', null);
    const fill = document.querySelector('[data-bind="progress-fill"]');
    if (fill) fill.style.width = `${data.percent}%`;
    this.set('percent', String(Math.round(data.percent)));
    this.set('money', this.money(data.money));
    this.set('air-value', String(Math.round(data.air)));
    const airFill = document.querySelector('[data-bind="air-fill"]');
    if (airFill) airFill.style.width = `${data.airPercent}%`;
    this.set('tool', data.tool);
    this.set('gun', data.gun);
    this.set('ore', `${data.ore.iron} / ${data.ore.crystal} / ${data.ore.rare}`);
    this.set('clock', formatDuration(data.time));
    const airMeter = document.querySelector('[data-bind="air-meter"]');
    if (airMeter) {
      airMeter.classList.toggle('is-warn', data.airPercent < 35);
      airMeter.classList.toggle('is-danger', data.airPercent < 15);
    }
    const counter = document.querySelector('.hud-counter');
    if (counter) counter.classList.toggle('is-hit', data.hit);

    const prompt = this.el.prompt;
    if (prompt) {
      prompt.hidden = !data.prompt;
      if (data.prompt) prompt.textContent = data.prompt;
    }
    const radio = this.el.radio;
    if (radio) {
      radio.hidden = !data.radio;
      if (data.radio) radio.textContent = data.radio;
    }
  }

  startRun() {
    this.game.startNewRun();
    this.enterRun();
  }

  resumeSavedRun() {
    if (!this.save.run) return;
    this.game.resumeRun(this.save.run);
    this.enterRun();
  }

  nextDay() {
    if (this.game.state === 'results') {
      this.showMenu();
      return;
    }
    this.game.nextDay();
    this.enterRun();
  }

  saveName() {
    const input = document.querySelector('[data-setting="name"]');
    if (!input) return;
    const clean = sanitizeName(input.value);
    if (!isValidName(clean)) {
      const note = document.querySelector('[data-bind="name-note"]');
      if (note) note.textContent = 'Name zu kurz oder ungültig.';
      return;
    }
    this.save.profile.name = clean;
    this.persist();
    this.refreshMenuStats();
    const note = document.querySelector('[data-bind="name-note"]');
    if (note) note.textContent = 'Name gespeichert.';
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

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}