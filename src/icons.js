// One icon set: 24x24 grid, 2px ink strokes, round caps/joins, flat accent fills.
const INK = '#2c2a33';
const Y = '#f5b51f';
const O = '#e97f33';
const T = '#7fcbb9';
const P = '#f29cb8';
const C = '#7fe3ff';
const G = '#9aa3ad';
const W = '#fdf6e6';

const S = (body, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  coin: S(`<circle cx="12" cy="12" r="9" fill="${Y}"/><circle cx="12" cy="12" r="5.5" stroke-width="1.6"/><path d="M12 8.5v7M9.8 10.2c.6-.8 3.8-.9 3.8.6 0 1.6-3.9.7-3.9 2.4 0 1.5 3.3 1.4 4.1.5" stroke-width="1.6"/>`),
  o2: S(`<rect x="7" y="6" width="10" height="15" rx="4" fill="${T}"/><path d="M10 6V4h4v2"/><path d="M10.5 12.5c.8-1.2 2.2-1.2 3 0M10.5 16c.8-1.2 2.2-1.2 3 0" stroke-width="1.6"/>`),
  tank: S(`<rect x="6" y="7" width="12" height="14" rx="4.5" fill="${T}"/><path d="M10 7V4.5h4V7"/><path d="M9 12h6M9 15.5h6" stroke-width="1.6"/><circle cx="12" cy="17.8" r="1.1" fill="${W}" stroke-width="1.4"/>`),
  filter: S(`<path d="M4 7h16l-6 7v5l-4 2v-7L4 7z" fill="${T}"/><path d="M9 10.5h6" stroke-width="1.6"/>`),
  boot: S(`<path d="M7 4h6v8l5 2.5c1.5.7 2 1.6 2 3V20H5v-5l2-2V4z" fill="${O}"/><path d="M5 17h15" stroke-width="1.6"/><path d="M9 8h3" stroke-width="1.6"/>`),
  laser: S(`<path d="M3 15l7-7 5 5-7 7H4a1 1 0 0 1-1-1v-4z" fill="${Y}"/><path d="M12 6l3-3 6 6-3 3"/><path d="M14 10l4-4" stroke-width="1.6"/><path d="M3 20l-1 1" stroke-width="1.6"/>`),
  beam: S(`<path d="M12 3l4 6h-8l4-6z" fill="${Y}"/><path d="M4 9h16v4H4z" fill="${O}"/><path d="M7 16l-2 4M12 16v4M17 16l2 4"/><path d="M2 20h20" stroke-width="1.6"/>`),
  range: S(`<circle cx="11" cy="11" r="6.5" fill="${C}"/><path d="M16 16l5 5"/><path d="M8 11h6M11 8v6" stroke-width="1.6"/>`),
  cargo: S(`<path d="M3 7l9-4 9 4v10l-9 4-9-4V7z" fill="${Y}"/><path d="M3 7l9 4 9-4M12 11v10" stroke-width="1.6"/><path d="M7.5 5l9 4" stroke-width="1.6"/>`),
  sort: S(`<path d="M4 18h16" stroke-width="1.6"/><path d="M6 18V9l4 3V9l4 3V6h4v12" fill="${Y}"/><circle cx="8" cy="6" r="1.6" fill="${T}"/>`),
  jetpack: S(`<rect x="8" y="5" width="8" height="11" rx="3" fill="${O}"/><path d="M6 8h2M16 8h2M6 12h2M16 12h2"/><path d="M10 16c0 2-1 3-1 5M14 16c0 2 1 3 1 5" stroke="${O}"/><path d="M12 16v4" stroke-width="1.6"/>`),
  shield: S(`<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3z" fill="${T}"/><path d="M8.5 12l2.5 2.5 4.5-5" stroke-width="2"/>`),
  iron: S(`<path d="M4 15l4-8 8-3 4 7-3 8-9 1-4-5z" fill="${G}"/><path d="M8 7l4 5 8-1M12 12l1 8" stroke-width="1.6"/>`),
  titan: S(`<path d="M12 3l8 5v8l-8 5-8-5V8l8-5z" fill="#7fb7c9"/><path d="M12 3v18M4 8l8 5 8-5" stroke-width="1.6"/>`),
  gold: S(`<path d="M5 16l3-7 5-4 6 4 1 7-6 4-9-4z" fill="${Y}"/><path d="M8 9l5 3 6-3M13 12l1 8" stroke-width="1.6"/><path d="M9 14l1.5 1.5" stroke-width="1.6"/>`),
  crystal: S(`<path d="M12 2l6 7-3 12-6 1-4-11 7-9z" fill="${C}"/><path d="M12 2l-1 12 4 7M11 14l-6-4" stroke-width="1.6"/>`),
  iridium: S(`<circle cx="12" cy="12" r="8" fill="#b9a8e3"/><circle cx="12" cy="12" r="3.2" fill="${W}"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3" stroke-width="1.6"/>`),
  station: S(`<rect x="3" y="9" width="18" height="10" rx="3" fill="${W}"/><path d="M3 13h18" stroke-width="1.6"/><path d="M8 9V6h8v3"/><path d="M10 16h4" stroke-width="1.6"/><circle cx="7" cy="15.5" r="1" fill="${Y}" stroke-width="1.2"/><circle cx="17" cy="15.5" r="1" fill="${Y}" stroke-width="1.2"/>`),
  rocket: S(`<path d="M12 2c4 3 5 8 4 13H8C7 10 8 5 12 2z" fill="${W}"/><path d="M8 11L4 15v4l4-2M16 11l4 4v4l-4-2" fill="${O}"/><circle cx="12" cy="9" r="2" fill="${C}"/><path d="M10 15l-1 5M14 15l1 5" stroke="${O}"/>`),
  terminal: S(`<rect x="3" y="4" width="18" height="12" rx="2.5" fill="${T}"/><path d="M8 20h8M12 16v4" stroke-width="1.6"/><path d="M7 9l2 2-2 2M11 13h5" stroke-width="1.8"/>`),
  lock: S(`<rect x="5" y="10" width="14" height="10" rx="2.5" fill="${G}"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.4" fill="${INK}" stroke="none"/>`),
  check: S(`<path d="M4 12.5l5 5L20 6.5" stroke-width="3"/>`),
  play: S(`<path d="M7 4l13 8-13 8V4z" fill="${O}"/>`),
  mouse: S(`<rect x="6" y="3" width="12" height="18" rx="6" fill="${W}"/><path d="M12 3v7M6 10h12" stroke-width="1.6"/>`),
  sun: S(`<circle cx="12" cy="12" r="4.5" fill="${Y}"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>`),
  warning: S(`<path d="M12 3l10 17H2L12 3z" fill="${Y}"/><path d="M12 9v5" stroke-width="2.4"/><circle cx="12" cy="17" r="1.2" fill="${INK}" stroke="none"/>`),
  rover: S(`<rect x="3" y="10" width="18" height="7" rx="2.5" fill="${Y}"/><path d="M7 10V7h7l3 3" fill="${W}"/><circle cx="7.5" cy="17.5" r="2.6" fill="${INK}"/><circle cx="16.5" cy="17.5" r="2.6" fill="${INK}"/><circle cx="7.5" cy="17.5" r="1" fill="${G}" stroke="none"/><circle cx="16.5" cy="17.5" r="1" fill="${G}" stroke="none"/><path d="M17 7V4" stroke-width="1.6"/><circle cx="17" cy="3.6" r="1.2" fill="${O}" stroke-width="1.2"/>`),
};

export function icon(name, cls = '') {
  const svg = ICONS[name] || ICONS.check;
  return svg.replace('<svg ', `<svg class="icon ${cls}" `);
}
