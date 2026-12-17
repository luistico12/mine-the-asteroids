import { icon } from './icons.js';

// On-screen controls for phones and tablets.
// Left half: movable joystick (walk on foot, drive the rover in the cabin).
// Right half: drag to look around. Buttons: dig, jump/jetpack, use, tool, lamp, pause.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const JOY_RADIUS = 44;
const JOY_DEADZONE = 0.14;
const LOOK_SCALE = 2.1;

export function createTouch({ player, getStats, getSettings, onPause }) {
  const root = document.getElementById('touch-ui');
  const joy = document.getElementById('touch-joy');
  const knob = document.getElementById('touch-joy-knob');
  const joyTag = document.getElementById('touch-joy-tag');
  const hint = document.getElementById('touch-look-hint');
  const btnMine = document.getElementById('tbtn-mine');
  const btnJump = document.getElementById('tbtn-jump');
  const btnUse = document.getElementById('tbtn-use');
  const btnBrake = document.getElementById('tbtn-brake');
  const btnTool = document.getElementById('tbtn-tool');
  const btnLamp = document.getElementById('tbtn-lamp');
  const btnPause = document.getElementById('tbtn-pause');

  btnMine.querySelector('.tbtn-ico').innerHTML = icon('laser');
  btnJump.querySelector('.tbtn-ico').innerHTML = icon('jetpack');
  btnTool.querySelector('.tbtn-ico').innerHTML = icon('beam');
  btnLamp.querySelector('.tbtn-ico').innerHTML = icon('sun');

  let enabled = false;
  let joyId = null;
  let lookId = null;
  let joyBaseX = 0;
  let joyBaseY = 0;
  let lookX = 0;
  let lookY = 0;
  let hintTimer = 0;
  const releases = [];
  const last = {};

  const setKnob = (dx, dy) => {
    knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const stopJoystick = () => {
    joyId = null;
    setKnob(0, 0);
    joy.classList.remove('active');
    joy.classList.add('home');
    joy.style.left = '';
    joy.style.top = '';
    player.touchMove(0, 0);
  };

  const startJoystick = (e) => {
    joyId = e.pointerId;
    const half = 60;
    joyBaseX = clamp(e.clientX, 10 + half, window.innerWidth - 10 - half);
    joyBaseY = clamp(e.clientY, 10 + half, window.innerHeight - 10 - half);
    joy.classList.remove('home');
    joy.classList.add('active');
    joy.style.left = `${joyBaseX}px`;
    joy.style.top = `${joyBaseY}px`;
    setKnob(0, 0);
  };

  const moveJoystick = (e) => {
    let dx = e.clientX - joyBaseX;
    let dy = e.clientY - joyBaseY;
    const len = Math.hypot(dx, dy);
    if (len > JOY_RADIUS) { dx = (dx / len) * JOY_RADIUS; dy = (dy / len) * JOY_RADIUS; }
    setKnob(dx, dy);
    const nx = dx / JOY_RADIUS;
    const ny = -dy / JOY_RADIUS;
    const mag = Math.hypot(nx, ny);
    if (mag < JOY_DEADZONE) { player.touchMove(0, 0); return; }
    const out = Math.min(1, (mag - JOY_DEADZONE) / (1 - JOY_DEADZONE));
    player.touchMove((nx / mag) * out, (ny / mag) * out);
  };

  // Empty screen area: left half starts the floating joystick, right half looks around.
  root.addEventListener('pointerdown', (e) => {
    if (!enabled || e.pointerType === 'mouse') return;
    e.preventDefault();
    if (joyId === null && e.clientX < window.innerWidth * 0.5) { startJoystick(e); return; }
    if (lookId === null) { lookId = e.pointerId; lookX = e.clientX; lookY = e.clientY; }
  });

  window.addEventListener('pointermove', (e) => {
    if (!enabled) return;
    if (e.pointerId === joyId) { moveJoystick(e); return; }
    if (e.pointerId === lookId) {
      const dx = e.clientX - lookX;
      const dy = e.clientY - lookY;
      lookX = e.clientX;
      lookY = e.clientY;
      player.onMouseMove(dx * LOOK_SCALE, dy * LOOK_SCALE, getSettings().sensitivity);
    }
  });

  const endPointer = (e) => {
    if (e.pointerId === joyId) stopJoystick();
    if (e.pointerId === lookId) lookId = null;
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  const holdBtn = (el, onDown, onUp) => {
    const ids = new Set();
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ids.add(e.pointerId);
      el.classList.add('pressed');
      onDown();
    });
    const release = (e) => {
      if (!ids.has(e.pointerId)) return;
      ids.delete(e.pointerId);
      if (ids.size === 0) { el.classList.remove('pressed'); onUp(); }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    releases.push(() => {
      if (ids.size) { ids.clear(); el.classList.remove('pressed'); onUp(); }
    });
  };

  const tapBtn = (el, fn) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!enabled) return;
      el.classList.add('pressed');
      fn();
    });
    const up = () => el.classList.remove('pressed');
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  holdBtn(btnMine, () => player.touchMine(true), () => player.touchMine(false));
  holdBtn(btnJump, () => player.touchJump(true), () => player.touchJump(false));
  holdBtn(btnBrake, () => player.touchBrake(true), () => player.touchBrake(false));
  tapBtn(btnUse, () => player.interact());
  tapBtn(btnTool, () => player.setTool(player.state.toolIndex === 0 ? 1 : 0));
  tapBtn(btnLamp, () => player.toggleFlashlight());
  tapBtn(btnPause, () => onPause());

  const resetAll = () => {
    clearTimeout(hintTimer);
    hint.classList.remove('show');
    for (const r of releases) r();
    lookId = null;
    if (joyId !== null || joy.classList.contains('active')) stopJoystick();
    root.querySelectorAll('.tbtn.pressed').forEach((b) => b.classList.remove('pressed'));
    player.touchReset();
  };

  // A lost focus or a hidden tab can swallow the pointerup; release everything so no input sticks.
  window.addEventListener('blur', () => { if (enabled) resetAll(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && enabled) resetAll(); });

  const showHint = () => {
    hint.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hint.classList.remove('show'), 5500);
  };

  const setEnabled = (on) => {
    on = !!on;
    if (on === enabled) return;
    enabled = on;
    root.classList.toggle('on', on);
    if (!on) {
      resetAll();
      return;
    }
    last.driving = undefined;
    last.use = undefined;
    last.tool = undefined;
    last.lamp = undefined;
    sync();
  };

  const sync = () => {
    const st = player.state;
    const stats = getStats();
    const driving = !!st.inRover;
    if (last.driving !== driving) {
      last.driving = driving;
      root.classList.toggle('driving', driving);
      btnMine.classList.toggle('hidden', driving);
      btnJump.classList.toggle('hidden', driving);
      btnBrake.classList.toggle('hidden', !driving);
      joyTag.textContent = driving ? 'Fahren' : 'Bewegen';
      if (driving) hint.classList.remove('show');
    }
    const use = driving ? 'roverExit' : st.nearInteract;
    if (last.use !== use) {
      last.use = use;
      btnUse.classList.toggle('hidden', !use);
      if (use) {
        btnUse.querySelector('.tbtn-label').textContent = use === 'rover' ? 'Rover'
          : use === 'roverExit' ? 'Aussteigen'
            : use === 'terminal' ? 'Terminal' : 'Verkaufen';
      }
    }
    const beam = stats.beamLevel >= 1;
    const toolKey = `${beam}|${driving}|${st.toolIndex}`;
    if (last.tool !== toolKey) {
      last.tool = toolKey;
      btnTool.classList.toggle('hidden', !beam || driving);
      btnTool.classList.toggle('active', st.toolIndex === 1);
    }
    if (last.lamp !== st.flashlightOn) {
      last.lamp = st.flashlightOn;
      btnLamp.classList.toggle('active', !!st.flashlightOn);
    }
  };

  return { setEnabled, sync, showHint };
}
