import earthPlanetUrl from './assets/earth-planet.png';

// One shared Earth texture everywhere: the 3D planet billboard (atmosphere.js),
// the station portholes, the orbit window in the trade terminal and the save
// card of the menu all use the same Kenney "Planets" artwork (planet00.png,
// CC0). Canvas UI elements redraw themselves as soon as the image is ready.
export { earthPlanetUrl };
export const earthImage = new Image();
earthImage.decoding = 'async';
earthImage.src = earthPlanetUrl;

const waiters = [];
const flush = () => {
  for (const fn of waiters.splice(0)) {
    try { fn(); } catch { /* the canvas may be gone already */ }
  }
};
earthImage.addEventListener('load', flush);
export function onEarthImage(fn) {
  if (earthImage.complete && earthImage.naturalWidth > 0) {
    try { fn(); } catch { /* ignore */ }
  } else {
    waiters.push(fn);
  }
}
export const earthImageReady = () => earthImage.complete && earthImage.naturalWidth > 0;

// The PNG has transparent padding around the globe; the visible sphere fills
// about 80 % of the square, so the image is drawn 2.48× the visible radius
// (same ratio as the 3D billboard in atmosphere.js).
export const EARTH_IMG_PER_R = 2.48;

// Draw the shared Earth texture centred on (cx, cy) with visible radius r.
// opts: halo (soft blue glow behind), haloColor 'r,g,b', haloScale, shade
// (0..1 night side falloff), ring (stroke colour), ringWidth.
export function drawEarth(g, cx, cy, r, opts = {}) {
  const { halo = true, haloColor = '80,160,255', haloScale = 1.6, shade = 0, ring = null, ringWidth = 0 } = opts;
  const ready = earthImageReady();
  if (halo) {
    const hr = r * haloScale;
    const hg = g.createRadialGradient(cx, cy, r * 0.85, cx, cy, hr);
    hg.addColorStop(0, `rgba(${haloColor},0.5)`);
    hg.addColorStop(1, `rgba(${haloColor},0)`);
    g.fillStyle = hg;
    g.beginPath(); g.arc(cx, cy, hr, 0, Math.PI * 2); g.fill();
  }
  if (ready) {
    const size = r * EARTH_IMG_PER_R;
    g.drawImage(earthImage, cx - size / 2, cy - size / 2, size, size);
  } else {
    // Placeholder until the bundled PNG has loaded; redrawn via onEarthImage.
    const eg = g.createRadialGradient(cx - r * 0.34, cy - r * 0.36, r * 0.06, cx, cy, r);
    eg.addColorStop(0, '#b6eaff'); eg.addColorStop(0.4, '#3f95e6'); eg.addColorStop(1, '#0a2456');
    g.fillStyle = eg;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  }
  if (shade > 0) {
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    const sh = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    sh.addColorStop(0, 'rgba(0,0,0,0)');
    sh.addColorStop(0.55, `rgba(0,4,16,${0.1 * shade})`);
    sh.addColorStop(1, `rgba(0,3,12,${0.68 * shade})`);
    g.fillStyle = sh;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
    g.restore();
  }
  if (ring) {
    g.strokeStyle = ring;
    g.lineWidth = ringWidth || Math.max(1.5, r * 0.04);
    g.beginPath(); g.arc(cx, cy, r * 1.005, 0, Math.PI * 2); g.stroke();
  }
  return ready;
}
