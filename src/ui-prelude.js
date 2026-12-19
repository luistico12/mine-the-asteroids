import { QUALITY_NAMES, SCALE_OPTIONS, FPS_OPTIONS } from './data.js';

export const $ = (id) => document.getElementById(id);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const chev = (dir) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="${dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
export const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
export const fmt1 = (n) => n.toFixed(1).replace('.', ',');

export const SETTINGS_TABS = [
  { id: 'grafik', name: 'Grafik', color: 'yellow' },
  { id: 'audio', name: 'Audio', color: 'pink' },
  { id: 'spiel', name: 'Spiel', color: 'orange' },
  { id: 'steuerung', name: 'Steuerung', color: 'teal' },
];

export const SETTINGS_ROWS = {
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

export const CONTROLS = [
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

export const RADAR_RANGE = 23;

// Signed height label: + above the miner, − below, 0 level.
export const fmtSigned = (v) => {
  const n = Math.round(v);
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
};
