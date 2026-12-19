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
  gold: S(`<path d="M5 16l3-7 5-4 6 4 1 7-6 4-9-4z" fill="${Y}"/><path d="M8 9l5 3 6-3M13 12l1 8" stroke-width="1.6"/><path d="M9 14l1.5 1.5" stroke-width="1.6"/>`),
  crystal: S(`<path d="M12 2l6 7-3 12-6 1-4-11 7-9z" fill="${C}"/><path d="M12 2l-1 12 4 7M11 14l-6-4" stroke-width="1.6"/>`),
  cobalt: S(`<path d="M5 16l3-7 5-4 6 4 1 7-6 4-9-4z" fill="#5fa8ff"/><path d="M8 9l5 3 6-3M13 12l1 8" stroke-width="1.6"/><path d="M9 14l1.5 1.5" stroke-width="1.6"/>`),
  amethyst: S(`<path d="M12 2l6 7-3 12-6 1-4-11 7-9z" fill="#b65cff"/><path d="M12 2l-1 12 4 7M11 14l-6-4" stroke-width="1.6"/>`),
  emerald: S(`<path d="M7 4h10l4 6-9 11L3 10l4-6z" fill="#4fe08a"/><path d="M3 10h18M7 4l5 6 5-6M12 10v11" stroke-width="1.6"/>`),
  ruby: S(`<path d="M12 2l7 5-2 11-5 4-5-4-2-11 7-5z" fill="#ff4d6a"/><path d="M5 7l7 5 7-5M12 12v10" stroke-width="1.6"/><path d="M9 15l1.5 1.5" stroke-width="1.6"/>`),
  rocket: S(`<path d="M12 2c4 3 5 8 4 13H8C7 10 8 5 12 2z" fill="${W}"/><path d="M8 11L4 15v4l4-2M16 11l4 4v4l-4-2" fill="${O}"/><circle cx="12" cy="9" r="2" fill="${C}"/><path d="M10 15l-1 5M14 15l1 5" stroke="${O}"/>`),
  terminal: S(`<rect x="3" y="4" width="18" height="12" rx="2.5" fill="${T}"/><path d="M8 20h8M12 16v4" stroke-width="1.6"/><path d="M7 9l2 2-2 2M11 13h5" stroke-width="1.8"/>`),
  bed: S(`<path d="M3 18V7M3 14h18v4M3 11h6v3M21 14v-2.2a2.8 2.8 0 0 0-2.8-2.8H11V14" fill="${O}"/><circle cx="7" cy="9" r="1.7" fill="${W}"/>`),
  lock: S(`<rect x="5" y="10" width="14" height="10" rx="2.5" fill="${G}"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.4" fill="${INK}" stroke="none"/>`),
  check: S(`<path d="M4 12.5l5 5L20 6.5" stroke-width="3"/>`),
  play: S(`<path d="M7 4l13 8-13 8V4z" fill="${O}"/>`),
  sun: S(`<circle cx="12" cy="12" r="4.5" fill="${Y}"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>`),
  moon: S(`<path d="M19.5 14.8A8.2 8.2 0 0 1 9.2 4.5a8.6 8.6 0 1 0 10.3 10.3z" fill="${Y}"/><path d="M16.6 4.6l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z" fill="${C}" stroke-width="1.2"/>`),
  warning: S(`<path d="M12 3l10 17H2L12 3z" fill="${Y}"/><path d="M12 9v5" stroke-width="2.4"/><circle cx="12" cy="17" r="1.2" fill="${INK}" stroke="none"/>`),
  ice: S(`<path d="M12 3l7 5v8l-7 5-7-5V8l7-5z" fill="${C}"/><path d="M12 3v18M5 8l7 5 7-5M5 16l7-5 7 5" stroke-width="1.5"/>`),
  rock: S(`<path d="M4 16l3-8 7-4 6 5-1 8-8 3-7-4z" fill="${G}"/><path d="M7 8l5 4 8-3M12 12l1 8" stroke-width="1.6"/><path d="M9.5 14.5l2 2" stroke-width="1.6"/>`),
  pickaxe: S(`<path d="M4 20L16 8" stroke-width="2.6"/><path d="M8 6c4-3 9-3 12 0-3 1-5 2-7 4" fill="${G}"/><path d="M12 10l4 4" stroke-width="1.8"/>`),
  sledge: S(`<path d="M5 19L15 9" stroke="${O}" stroke-width="2.8"/><rect x="11" y="5" width="11" height="7" rx="1.6" transform="rotate(45 16.5 8.5)" fill="${G}"/>`),
  drill: S(`<path d="M4 7h11v8H4z" fill="${O}"/><path d="M15 9h4v4h-4z" fill="${G}"/><path d="M19 11l3-3v6l-3-3z" fill="${G}"/><path d="M9 15v4h4v-4z" fill="${Y}"/><path d="M8 11h4" stroke-width="1.6"/><path d="M6 7V5h4v2" stroke-width="1.6"/>`),
  hammer: S(`<path d="M12 12v9" stroke="${O}" stroke-width="2.6"/><path d="M6 4h12l2 4-2 4H6L4 8z" fill="${Y}"/><path d="M9 8h6" stroke-width="1.6"/>`),
  bolt: S(`<path d="M13 2L5 13h6l-1 9 8-12h-6l1-8z" fill="${Y}"/>`),
  plasma: S(`<circle cx="12" cy="12" r="3" fill="${P}"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke="${P}" stroke-width="2.2"/>`),
  missile: S(`<path d="M12 2c3 3 4 7 3 12h-6c-1-5 0-9 3-12z" fill="${W}"/><circle cx="12" cy="9" r="1.8" fill="${C}"/><path d="M9 14l-3 3v3l3-2M15 14l3 3v3l-3-2" fill="${O}"/><path d="M11 18l1 3 1-3" stroke="${O}"/>`),
  cannon: S(`<rect x="3" y="11" width="11" height="8" rx="2" fill="${O}"/><path d="M14 13h6v4h-6z" fill="${G}"/><circle cx="8" cy="19" r="2" fill="${INK}"/><path d="M6 11V8h5v3" fill="${W}"/>`),
  rail: S(`<path d="M3 18L21 6" stroke="${C}" stroke-width="3"/><path d="M5 20l3-4M16 8l3-4" stroke="${G}" stroke-width="2"/><circle cx="21" cy="6" r="2" fill="${C}"/>`),
};

export function icon(name, cls = '') {
  const svg = ICONS[name] || ICONS.check;
  return svg.replace('<svg ', `<svg class="icon ${cls}" `);
}
