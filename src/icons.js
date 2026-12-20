// Unified icon set: 24x24 grid, one ink outline, one flat accent fill.
// Every icon shares the same geometry rules (2px margin, 1.8px outline,
// rounded joins) so the set reads as one family at 24 px and at 72 px.
const INK = '#141b26';
const YEL = '#ffb14a';
const GOLD = '#ffc85a';
const ORG = '#ff8a3c';
const CYA = '#63cdf0';
const ICE = '#bfe8ff';
const LIL = '#b79cff';
const GRN = '#5fe08f';
const RED = '#ff5a6a';
const BLU = '#5a9dff';
const STL = '#9aa9b8';
const CRM = '#f3ecdc';

const wrap = (body) =>
  `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const f = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const s = (d, extra = '') => `<path d="${d}" ${extra}/>`;
const dot = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;

export const ICONS = {
  // ---- resources / economy ------------------------------------------------
  coin: wrap(`${dot(12, 12, 8.6, GOLD)}<circle cx="12" cy="12" r="5.4" stroke-width="1.3"/>${s('M12 8.4v7.2M14.2 10.2c-.6-.8-4-1-4 .6 0 1.6 4 .8 4 2.5 0 1.5-3.2 1.4-4.1.5', 'stroke-width="1.3"')}`),
  range: wrap(`<circle cx="12" cy="12" r="7.6" fill="${CRM}"/>${dot(12, 12, 2.2, null, 'fill="none"')}${s('M12 2.4v3.4M12 18.2v3.4M2.4 12h3.4M18.2 12h3.4', 'stroke-width="2"')}`),
  cargo: wrap(`${f('M4 8l8-3.6L20 8v8.6L12 20l-8-3.4V8z', YEL)}${s('M4 8l8 3.6L20 8M12 11.6V20', 'stroke-width="1.3"')}${s('M8 6.2l8 3.6', 'stroke-width="1.3"')}`),
  crate: wrap(`<rect x="3.6" y="6.4" width="16.8" height="12.6" rx="2" fill="${STL}"/>${s('M3.6 10.4h16.8M9 6.4v12.6M15 6.4v12.6', 'stroke-width="1.3"')}<rect x="10.4" y="9.4" width="3.2" height="2.6" rx=".6" fill="${INK}" stroke="none"/>`),
  sort: wrap(`<rect x="4" y="14.6" width="7" height="5" rx="1.2" fill="${ORG}"/><rect x="13" y="14.6" width="7" height="5" rx="1.2" fill="${YEL}"/><rect x="8.5" y="9" width="7" height="4.2" rx="1.2" fill="${GOLD}"/>${s('M12 6.4V2.8M12 2.8l-2.2 2.2M12 2.8l2.2 2.2', 'stroke-width="1.7"')}`),
  alloy: wrap(`<rect x="3.4" y="13.6" width="10.6" height="5.2" rx="1.4" fill="${STL}"/><rect x="10" y="8" width="10.6" height="5.2" rx="1.4" fill="${CYA}"/>${s('M6 16.2h5.4M12.6 10.6h5.4', 'stroke-width="1.3"')}${f('M19.2 3l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z', GOLD, 'stroke-width="1"')}`),
  sell: wrap(`<circle cx="10.4" cy="10.4" r="6.4" fill="${YEL}"/>${s('M15.2 15.2L20.4 20.4', 'stroke-width="2.1"')}${s('M10.4 7.4v6M8.4 9c.6-.7 3.6-.8 3.6.5 0 1.4-3.6.6-3.6 2.1 0 1.3 3 1.2 3.8.4', 'stroke-width="1.2"')}`),

  // ---- ores ---------------------------------------------------------------
  rock: wrap(`${f('M3.6 15.8l2.8-6.4 5.4-4 5.8 3.2 2.8 6-2.8 4.6-8.4 1.6-5.6-5z', STL)}${s('M6.4 9.4l5.4 3.2 5.8-3M11.8 12.6l1.2 8', 'stroke-width="1.3"')}`),
  iron: wrap(`${f('M3.8 15.6l3-6.8 5.2-3.6 6 3 2.2 6.2-3.2 4.8-8.2 1.2-5-4.8z', '#c98a5e')}${s('M6.8 8.8l5.2 3.4 6-2.2M12 12.2l.8 7.8', 'stroke-width="1.3"')}${dot(9.4, 14.6, 0.8, CRM)}${dot(15, 11.4, 0.8, CRM)}${dot(12.4, 16.6, 0.7, CRM)}`),
  cobalt: wrap(`${f('M12 3l7.4 4.4v8.6L12 20.6 4.6 16V7.4L12 3z', BLU)}${s('M4.6 7.4L12 11.6l7.4-4.2M12 11.6v9', 'stroke-width="1.3"')}${f('M12 3l7.4 4.4L12 11.6 4.6 7.4L12 3z', '#8fc0ff', 'stroke-width="1.3"')}`),
  gold: wrap(`${f('M4 15.4l2.8-6 5-3.8 5.6 2.8 2.6 6-3 4.2-8 1.4-5-4.6z', GOLD)}${s('M6.8 9.4l5.2 2.8 5.4-3.8M12 12.2l1 7.8', 'stroke-width="1.3"')}${s('M8.6 13.8l1.4 1.4', 'stroke-width="1.3"')}`),
  ice: wrap(`${f('M12 2.8l7.6 5v8.4L12 21.2 4.4 16.2V7.8l7.6-5z', ICE)}${s('M12 2.8v18.4M4.4 7.8L12 12l7.6-4.2M4.4 16.2L12 12l7.6 4.2', 'stroke-width="1.2"')}`),
  crystal: wrap(`${f('M12 2.6l5.6 6.2-2.6 11.6-6 .8-4.4-11L12 2.6z', '#8fe0ff')}${s('M12 2.6l-1 12 4 6.6M11 14.6l-6.4-4.8', 'stroke-width="1.2"')}`),
  amethyst: wrap(`${f('M7.4 20.6L5 12l3.6-6.6L12 2.6l3.4 2.8L19 12l-2.4 8.6-4.6 1.2-4.6-1.2z', LIL)}${s('M5 12h14M8.6 5.4L12 12l3.4-6.6M12 12l-1.4 9.6', 'stroke-width="1.2"')}`),
  emerald: wrap(`${f('M7.2 4.4h9.6l4 5.6-8.8 11-8.8-11 4-5.6z', GRN)}${s('M3.2 10h17.6M7.2 4.4l4.8 5.6 4.8-5.6M12 10v11', 'stroke-width="1.2"')}`),
  ruby: wrap(`${f('M12 2.6l6.8 4.8-2 10.4L12 21.4l-4.8-3.6-2-10.4L12 2.6z', RED)}${s('M5.2 7.4L12 12l6.8-4.6M12 12v9.4', 'stroke-width="1.2"')}<path d="M9.2 14.4l1.3 1.3" stroke-width="1.3"/>`),
  plasma: wrap(`${dot(16.4, 7.6, 2.6, '#ff7ad0')}${s('M3 20l6.4-6.4', 'stroke-width="2.6"')}${s('M8.6 13.4l3 3', 'stroke-width="1.8"')}${s('M15.4 5.6l2-2M18.6 9.6l2-.6M13.4 8.6l-1-1.8', 'stroke="#ff7ad0" stroke-width="1.7"')}${f('M12.6 12.6l4.4-4.4 1.4 1.4-4.4 4.4-1.4-1.4z', ORG)}`),

  // ---- tools --------------------------------------------------------------
  pickaxe: wrap(`${s('M5.6 19.6L16.4 8.8', 'stroke-width="2.6"')}${f('M6.6 9.6c3.6-3.4 8.8-4.4 13-2.6-1.8 1.2-3.2 2.6-4.4 4.4-2.6-1.4-5.6-1.6-8.6-.6z', STL)}${f('M16.6 8.6l2.6 2-1 1.6-2.4-1.8z', ORG)}`),
  sledge: wrap(`${s('M5 19.4L13.4 11', 'stroke="#c97b3e" stroke-width="2.8"')}${f('M10.8 5.4l5.2-2.2 4.6 4.6-2.4 5-2.2-1-2.6-2.6-2.6-2.6z', STL)}${s('M15.6 6.4l2.2 2.2', 'stroke-width="1.3"')}`),
  drill: wrap(`<rect x="3.4" y="7.4" width="10.4" height="8" rx="2.2" fill="${ORG}"/>${f('M13.8 9.2h3.4l1.2 2.4-1.2 2.4h-3.4z', STL)}${f('M18.4 12l3.2-2v4l-3.2-2z', CRM)}<rect x="6.4" y="15.4" width="4.4" height="4.4" rx="1.2" fill="${STL}"/>${s('M6.4 9.6h4.4', 'stroke-width="1.3"')}`),
  laser: wrap(`<rect x="2.8" y="8.6" width="7" height="6.8" rx="1.8" fill="${ORG}"/><rect x="9.6" y="10.4" width="2.4" height="3.2" rx=".8" fill="${CRM}"/>${s('M12.4 12h8.4', 'stroke="#ff7ad0" stroke-width="2.2"')}${s('M15 8.6l1.8 1.6M15 15.4l1.8-1.6', 'stroke="#ff7ad0" stroke-width="1.6"')}`),
  beam: wrap(`${dot(5.2, 12, 2.6, CYA)}${s('M8 10.2l12-4M8 12h13M8 13.8l12 4', 'stroke="#ffcb6e" stroke-width="1.8"')}`),
  plasma_cutter: wrap(`<rect x="2.8" y="7.4" width="7.4" height="4.4" rx="1.4" fill="${ORG}" transform="rotate(24 6.5 9.6)"/><rect x="2.8" y="12.6" width="5.4" height="4.6" rx="1.4" fill="${STL}" transform="rotate(24 5.5 15)"/>${f('M11 12.4l8.8 3.4-1 2-9.4-4.4z', '#ff7ad0')}`),
  hammer: wrap(`${s('M12 11.6v9', 'stroke="#c97b3e" stroke-width="2.6"')}${f('M5.6 4.4h10.8l2.8 3.8-2.8 3.8H5.6L2.8 8.2l2.8-3.8z', GOLD)}${s('M8.4 8.2h6', 'stroke-width="1.2"')}${s('M19.4 10.6l1.8-1.4M19.8 13h2', `stroke="${YEL}" stroke-width="1.6"`)}`),
  bolt: wrap(`${f('M13.4 2.6L4.8 13.4h5.6l-1 8 8.8-11.2h-5.6l.8-7.6z', YEL)}`),
  tools: wrap(`${s('M4.4 19.6l6.4-6.4', `stroke="${STL}" stroke-width="2.6"`)}${f('M10.8 13.2l2.4-2.4 1.2.6 2.8-3 1.8 1.8-3 2.8.6 1.2-2.4 2.4z', ORG)}${f('M15.4 3.6l4.8 4.8-2.6 1-2.2-1-1-2.2 1-2.6z', STL)}`),
  wrench: wrap(`${f('M14.4 3.2a5 5 0 0 0-4.4 7.4L4 16.6V20h3.4l6-6a5 5 0 0 0 7.4-4.4l-3 1.8-2.6-.8-.8-2.6 1.8-3z', STL)}${dot(12.6, 11.4, 1.2, CRM)}`),
  gear: wrap(`${f('M9.6 2.8h4.8l.6 2.4 1.6.8 2.2-1 2.4 4.2-1.8 1.6v1.8l1.8 1.6-2.4 4.2-2.2-1-1.6.8-.6 2.4H9.6L9 18.2l-1.6-.8-2.2 1L2.8 14.2l1.8-1.6v-1.8L2.8 9.2l2.4-4.2 2.2 1 1.6-.8.6-2.4z', STL)}${dot(12, 12, 2.8, CRM)}`),
  scanner: wrap(`${f('M4 15.4l4.6-8.2a4 4 0 0 1 6.8 0L20 15.4l-3.4 3-4.6-1.8-4.6 1.8-3.4-3z', CYA)}${s('M8.6 7.2a4 4 0 0 1 6.8 0', 'stroke-width="1.3"')}${s('M12 12.6v5.4', 'stroke-width="1.3"')}${dot(12, 11.4, 1.6, CRM)}`),
  lamp: wrap(`<rect x="2.8" y="8.4" width="6.4" height="7.2" rx="2" fill="${STL}"/>${f('M9.2 9l9.6-4.2v14.4L9.2 15z', GOLD)}${s('M11.6 12h7.2', 'stroke-width="1.2"')}`),
  tether: wrap(`<circle cx="9" cy="9.4" r="5" fill="${STL}"/><circle cx="9" cy="9.4" r="2" fill="${CRM}"/>${s('M13.6 12.6c2.4 1.4 3.4 3.6 2.8 6-.4 1.8-2 2-2.6.8-.6-1.4.8-2.6 2.6-2.2', 'stroke-width="1.8"')}${s('M17.6 15.6l2.6 1.2-1.6 2.4', 'stroke-width="1.8"')}`),
  magnet: wrap(`${f('M5 3.6h5v8.6a2 2 0 0 0 4 0V3.6h5v8.6a7 7 0 0 1-14 0V3.6z', ORG)}<rect x="5" y="3.6" width="5" height="2.8" fill="${CRM}"/><rect x="14" y="3.6" width="5" height="2.8" fill="${CRM}"/>`),

  // ---- ship guns (shipyard cards) ----------------------------------------
  cannon: wrap(`<rect x="3" y="10.4" width="9.6" height="7.2" rx="2.2" fill="${ORG}"/><rect x="12.6" y="11.6" width="8.4" height="3.8" rx="1.2" fill="${STL}"/>${dot(7.4, 18.6, 1.6, INK)}${dot(14.4, 18.6, 1.6, INK)}<rect x="5.2" y="7" width="5" height="3.4" rx="1" fill="${CRM}"/>`),
  autocannon: wrap(`<rect x="3" y="10" width="9" height="7.6" rx="2.2" fill="${ORG}"/><rect x="12" y="9.4" width="9" height="2.8" rx="1.2" fill="${STL}"/><rect x="12" y="13.4" width="9" height="2.8" rx="1.2" fill="${STL}"/>${dot(7, 18.6, 1.6, INK)}${dot(14.4, 18.6, 1.6, INK)}`),
  seismic: wrap(`${f('M2.8 19h18.4v1.6H2.8z', STL)}${s('M12 17.4V4', `stroke="${ORG}" stroke-width="2.6"`)}${s('M6.4 13.6a8 8 0 0 1 11.2 0M8.8 15.8a4.6 4.6 0 0 1 6.4 0', 'stroke-width="1.8"')}${dot(12, 4.6, 1.8, YEL)}`),
  rail: wrap(`${s('M3 17.6L21 6.4', `stroke="${CYA}" stroke-width="2.8"`)}${s('M8.6 15.6l1.8 3.2M17 9l1.8 3.2', `stroke="${STL}" stroke-width="2"`)}${dot(20.2, 6.8, 2, CRM)}${s('M4.4 8.8l3.2-2M2.8 11.6l1.8-1.2', `stroke="${STL}" stroke-width="1.6"`)}`),
  railgun: wrap(`${s('M2.8 17.6L20.4 6.6', `stroke="${CYA}" stroke-width="2.8"`)}${s('M8.4 15.6l1.8 3.2M16.8 9l1.8 3.2', `stroke="${STL}" stroke-width="2"`)}${dot(20.4, 6.8, 2, CRM)}`),
  massdriver: wrap(`<rect x="2.8" y="9.6" width="12" height="4.8" rx="1.8" fill="${STL}"/><rect x="13.6" y="8.4" width="5.6" height="7.2" rx="1.6" fill="${ORG}"/>${s('M19.2 10.2h2.4M19.2 13.8h2.4', `stroke="${CYA}" stroke-width="1.8"`)}${dot(6.4, 16.4, 1.6, INK)}${dot(11, 16.4, 1.6, INK)}`),
  missile: wrap(`${f('M12 2.6c3 2.8 4 6.8 3.2 11.6H8.8C8 9.4 9 5.4 12 2.6z', CRM)}${dot(12, 8.8, 1.8, CYA)}${f('M8.8 13.4L5.6 16.6v3.6l3.2-2M15.2 13.4l3.2 3.2v3.6l-3.2-2', ORG)}${s('M11 19.6l1 2 1-2', `stroke="${YEL}" stroke-width="1.8"`)}`),
  laserbeam: wrap(`${dot(4, 12, 2.4, CYA)}${s('M7 12h13', 'stroke="#8fe6ff" stroke-width="2.2"')}${s('M7 12l6-5M7 12l6 5', 'stroke="#8fe6ff" stroke-width="1.5"')}${s('M10.4 12h6', `stroke="${CRM}" stroke-width="1"`)}`),
  orbital: wrap(`${f('M5.6 2.8h12.8l-2.2 5H7.8l-2.2-5z', STL)}${f('M9.4 7.8h5.2L12 21 9.4 7.8z', GOLD)}${s('M8 21h8', 'stroke-width="2"')}`),
  blackhole: wrap(`<circle cx="12" cy="12" r="5" fill="#120a24"/>${s('M12 2.8c5 0 9.2 3 9.2 6.2 0 1.6-1.6 2-2.6.8M12 21.2c-5 0-9.2-3-9.2-6.2 0-1.6 1.6-2 2.6-.8', 'stroke="#b79cff" stroke-width="2.2"')}${s('M3.4 14.4c1.8 3.4 6 5 9.4 3.6', 'stroke="#ff7ad0" stroke-width="1.4"')}`),
  drone: wrap(`<rect x="8.4" y="9" width="7.2" height="6" rx="1.8" fill="${CRM}"/>${s('M8.4 10.4L4 7M15.6 10.4L20 7M8.4 13.6L4 17M15.6 13.6L20 17', 'stroke-width="1.8"')}${dot(3.6, 6.4, 2.2, null, 'fill="none"')}${dot(20.4, 6.4, 2.2, null, 'fill="none"')}${dot(3.6, 17.6, 2.2, null, 'fill="none"')}${dot(20.4, 17.6, 2.2, null, 'fill="none"')}${dot(12, 16.8, 1.4, ORG)}`),
  target: wrap(`<circle cx="12" cy="12" r="8" fill="${CRM}"/><circle cx="12" cy="12" r="4.6" fill="${RED}" stroke-width="1.3"/>${dot(12, 12, 1.6, CRM)}${s('M12 2.4v2.6M12 19v2.6M2.4 12H5M19 12h2.6', 'stroke-width="1.7"')}`),

  // ---- suit + upgrades ----------------------------------------------------
  helmet: wrap(`${f('M12 3c4.8 0 8 3.4 8 8v5.6h-4V12a4 4 0 0 0-8 0v4.6H4V11c0-4.6 3.2-8 8-8z', CRM)}<rect x="6.4" y="10.4" width="11.2" height="4.6" rx="2.3" fill="${CYA}"/>${s('M6.4 17.6h11.2', 'stroke-width="1.6"')}`),
  tank: wrap(`<rect x="6.4" y="6.4" width="11.2" height="14.4" rx="4.4" fill="${CYA}"/><rect x="9.6" y="3.6" width="4.8" height="2.8" rx="1" fill="${STL}"/>${s('M6.8 11h10.4M6.8 15h10.4', 'stroke-width="1.2"')}`),
  o2: wrap(`<rect x="6.6" y="5.4" width="10.8" height="15.4" rx="4.6" fill="${CYA}"/><rect x="9.8" y="2.8" width="4.4" height="2.8" rx=".8" fill="${STL}"/>${s('M9.4 11.2c1-1.4 2.8-1.4 3.8 0M9.4 15.6c1-1.4 2.8-1.4 3.8 0', 'stroke-width="1.4"')}`),
  filter: wrap(`${f('M5.4 4h13.2l-4.8 7.2v7.2l-3.6 1.8v-9L5.4 4z', STL)}${s('M9.4 9.4h5.2M11 13.6h2.4', 'stroke-width="1.3"')}`),
  jetpack: wrap(`<rect x="6" y="6" width="5.2" height="10.4" rx="2.4" fill="${ORG}"/><rect x="12.8" y="6" width="5.2" height="10.4" rx="2.4" fill="${ORG}"/><rect x="9.4" y="3.4" width="5.2" height="3.4" rx="1.2" fill="${STL}"/>${f('M7.2 17.4l1.4 3.6 1.4-3.6z', YEL)}${f('M14 17.4l1.4 3.6 1.4-3.6z', YEL)}<rect x="8.4" y="9" width="2.4" height="1.6" rx=".5" fill="${CRM}"/><rect x="13.2" y="9" width="2.4" height="1.6" rx=".5" fill="${CRM}"/>`),
  boot: wrap(`${f('M6.4 3.6h6.4v7.6l4.6 2.4c1.8.9 2.6 2 2.6 3.8v3H4V13l2.4-2.2V3.6z', ORG)}${s('M4 17.4h16', 'stroke-width="1.4"')}${s('M9.2 7.4h2.4', 'stroke-width="1.4"')}`),
  shield: wrap(`${f('M12 2.8l7.6 2.8v6c0 4.6-3.6 7.6-7.6 8.8-4-1.2-7.6-4.2-7.6-8.8v-6L12 2.8z', CYA)}${s('M8.4 12l2.6 2.6 4.6-5.2', 'stroke-width="2"')}`),

  // ---- station / system ---------------------------------------------------
  rocket: wrap(`${f('M12 2.6c3.6 2.8 4.6 7.2 3.6 12.8H8.4C7.4 9.8 8.4 5.4 12 2.6z', CRM)}${dot(12, 8.8, 2, CYA)}${f('M8.4 12.2L4.8 16v4l3.6-2.2M15.6 12.2l3.6 3.8v4l-3.6-2.2', ORG)}${s('M10.4 17.4l1.6 3.8 1.6-3.8', `stroke="${YEL}" stroke-width="1.8"`)}`),
  station: wrap(`${f('M4 11.6l8-3 8 3v3l-8-2.4-8 2.4z', STL)}${f('M10 9.6h4l1 5.4h-6l1-5.4z', CRM)}<rect x="3.6" y="12" width="4" height="5" rx="1" fill="${CYA}"/><rect x="16.4" y="12" width="4" height="5" rx="1" fill="${CYA}"/>${s('M12 5.4v4', 'stroke-width="2"')}${dot(12, 4.4, 1.4, ORG)}`),
  terminal: wrap(`<rect x="3" y="4.4" width="18" height="12" rx="2.2" fill="${CYA}"/>${s('M8.4 19.8h7.2M12 16.4v3.4', 'stroke-width="1.6"')}${s('M6.6 9.2l2 1.8-2 1.8M10.8 13h5.4', 'stroke-width="1.7"')}`),
  bed: wrap(`${s('M3.4 19V6.4', 'stroke-width="2.2"')}${f('M3.4 13.4h17.2v4.4H3.4z', ORG)}${f('M3.4 10.6h6.4v2.8H3.4z', CRM)}${f('M9.8 11.4h10.8v2H9.8z', '#c97b3e')}${dot(6.4, 8.6, 1.8, CRM)}`),
  lock: wrap(`<rect x="4.6" y="10.4" width="14.8" height="10" rx="2.6" fill="${STL}"/>${s('M8 10.4V7.2a4 4 0 0 1 8 0v3.2', 'stroke-width="2"')}${dot(12, 15.2, 1.6, INK)}`),
  check: wrap(`${s('M4.4 12.6l5 5L19.8 6.8', 'stroke-width="3"')}`),
  play: wrap(`${f('M7.4 4.2l12.6 7.8-12.6 7.8V4.2z', ORG)}`),
  sun: wrap(`${dot(12, 12, 4.4, GOLD)}${s('M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.2 5.2l1.8 1.8M17 17l1.8 1.8M18.8 5.2L17 7M7 17l-1.8 1.8', 'stroke-width="1.8"')}`),
  moon: wrap(`${f('M19.6 14.8A8.2 8.2 0 0 1 9.2 4.4a8.6 8.6 0 1 0 10.4 10.4z', GOLD)}${f('M16.4 4.4l.8 1.6 1.8.2-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.2.8-1.6z', CYA, 'stroke-width="1"')}`),
  warning: wrap(`${f('M12 3.2l9.6 16.6H2.4L12 3.2z', YEL)}${s('M12 9.4v4.8', 'stroke-width="2.4"')}${dot(12, 17, 1.2, INK)}`),
  clock: wrap(`<circle cx="12" cy="12" r="8.6" fill="${CRM}"/>${s('M12 7v5.2l3.4 2', 'stroke-width="2"')}`),
  star: wrap(`${f('M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3 1.1-6.4L2.8 9.5l6.4-.9L12 2.8z', GOLD)}`),
  upgrade: wrap(`${s('M12 20V5.4M12 5.4l-5.4 5.4M12 5.4l5.4 5.4M5 20h14', 'stroke-width="2.4"')}`),
  unknown: wrap(`${f('M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6z', STL)}${s('M9.4 9.2a2.6 2.6 0 1 1 3.8 2.3c-.8.4-1.2.9-1.2 1.8', 'stroke-width="1.8"')}${dot(12, 16.6, 1.2, INK)}`),
};

// Alternative names -> canonical icon keys.
export const ICON_ALIASES = {
  scan: 'scanner', mineral: 'scanner', radar: 'scanner', searchlight: 'lamp', light: 'lamp',
  rope: 'tether', refining: 'alloy', buyers: 'target', speed: 'bolt', rate: 'bolt',
  impact: 'hammer', power: 'hammer', caliber: 'range', radius: 'range', reach: 'range',
  air: 'o2', oxygen: 'o2', fuel: 'jetpack', thruster: 'jetpack', legs: 'boot',
  magboots: 'magnet', gravity: 'magnet', pack: 'cargo', hold: 'cargo', compactor: 'sort',
  luck: 'sort', yield: 'sort', turret: 'cannon', turm: 'cannon', geschuetz: 'cannon',
  werfer: 'missile', rockets: 'missile', swarm: 'missile', railcannon: 'railgun',
  orbital_strike: 'orbital', orbitalstrike: 'orbital', collapsar: 'blackhole',
  seismic_cannon: 'seismic', seismik: 'seismic', laser_beam: 'laserbeam', laserstrahl: 'laserbeam',
  masstreiber: 'massdriver', mass_driver: 'massdriver', auto: 'autocannon',
  cutter: 'plasma_cutter', plasmaschneider: 'plasma_cutter', sledgehammer: 'sledge',
  bohrer: 'drill', spitzhacke: 'pickaxe', pick: 'pickaxe', suit: 'helmet', anug: 'helmet',
  werkstatt: 'tools', handel: 'coin', trade: 'coin', moon: 'moon', quit: 'rocket',
  blocked: 'lock', locked: 'lock', done: 'check', ok: 'check', arrow: 'play',
  drone_guns: 'drone', guns: 'cannon', base: 'station', ship: 'station',
  icecrystal: 'ice', rock_ore: 'rock', raw: 'sort',
};

export function icon(name, cls = '') {
  const key = ICONS[name] ? name : (ICON_ALIASES[name] && ICONS[ICON_ALIASES[name]] ? ICON_ALIASES[name] : 'unknown');
  const svg = ICONS[key] || ICONS.unknown;
  return svg.replace('<svg ', `<svg class="icon ${cls}" `);
}
