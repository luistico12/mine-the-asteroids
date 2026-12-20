import {
  clamp, lerp, smoothstep, mkCanvas, fbm, tex,
} from './textures-util.js';

// ---------------------------------------------------------------------------
// Earth: blue marble with real continent outlines, oceans, deserts, forests,
// ice caps and a separate cloud layer (1440x720 equirectangular).
// ---------------------------------------------------------------------------
const CONTINENTS = [
  // North America + Central America
  [[-168, 66], [-160, 71], [-140, 70], [-125, 70], [-110, 68], [-95, 68], [-85, 70], [-80, 73], [-70, 68], [-64, 60], [-56, 52], [-60, 46], [-66, 44], [-70, 42], [-74, 40], [-76, 35], [-81, 31], [-80, 25], [-83, 29], [-88, 30], [-94, 29], [-97, 26], [-97, 22], [-92, 18], [-88, 21], [-87, 16], [-83, 10], [-78, 8], [-82, 8], [-85, 11], [-90, 14], [-95, 16], [-105, 20], [-110, 24], [-114, 28], [-117, 33], [-122, 37], [-124, 42], [-124, 48], [-130, 54], [-136, 58], [-145, 60], [-152, 59], [-158, 56], [-162, 60], [-165, 63]],
  // South America
  [[-78, 9], [-72, 11], [-62, 10], [-52, 5], [-50, 0], [-44, -2], [-35, -6], [-38, -13], [-39, -20], [-48, -25], [-53, -34], [-58, -38], [-62, -40], [-65, -45], [-68, -52], [-72, -54], [-74, -48], [-73, -40], [-71, -30], [-70, -20], [-75, -14], [-79, -6], [-81, -2], [-78, 2], [-77, 6]],
  // Africa
  [[-17, 15], [-16, 21], [-10, 27], [-5, 32], [0, 36], [10, 37], [11, 33], [20, 32], [25, 31], [32, 31], [35, 28], [38, 22], [43, 12], [51, 11], [48, 5], [42, -1], [40, -10], [36, -18], [33, -26], [27, -33], [20, -35], [18, -30], [15, -22], [12, -16], [9, -2], [9, 4], [3, 6], [-5, 5], [-10, 6], [-14, 10]],
  // Eurasia
  [[-9, 43], [-9, 37], [-6, 36], [-2, 37], [3, 42], [5, 43], [10, 44], [13, 45], [16, 42], [19, 40], [23, 38], [27, 36], [30, 40], [36, 36], [34, 31], [35, 29], [43, 12], [52, 15], [57, 22], [57, 25], [62, 25], [68, 24], [73, 18], [77, 8], [80, 15], [85, 20], [90, 22], [95, 16], [98, 10], [100, 5], [105, 10], [110, 20], [120, 24], [122, 30], [126, 35], [130, 38], [135, 43], [142, 46], [155, 50], [160, 56], [165, 60], [175, 62], [178, 65], [170, 66], [160, 68], [145, 70], [130, 72], [115, 74], [100, 76], [85, 74], [70, 72], [55, 70], [40, 68], [30, 70], [22, 70], [15, 68], [10, 64], [5, 59], [8, 58], [10, 57], [8, 54], [5, 53], [2, 51], [-2, 48], [-2, 43]],
  // Greenland
  [[-45, 60], [-52, 64], [-55, 70], [-60, 76], [-50, 82], [-30, 83], [-20, 78], [-22, 72], [-32, 68], [-40, 64]],
  // Great Britain, Ireland, Iceland
  [[-5, 50], [-6, 54], [-3, 58], [0, 54], [1, 52], [-2, 50]],
  [[-10, 52], [-10, 55], [-6, 55], [-6, 52]],
  [[-24, 64], [-22, 66], [-14, 66], [-14, 64]],
  // Japan
  [[130, 32], [135, 34], [140, 36], [142, 40], [145, 44], [141, 45], [138, 37], [133, 34], [130, 31]],
  // Madagascar
  [[44, -25], [47, -25], [50, -15], [49, -12], [45, -16], [43, -22]],
  // Indonesia + New Guinea + Philippines
  [[95, 5], [100, 0], [105, -6], [102, -6], [97, 0]],
  [[105, -6], [114, -8], [114, -9], [105, -7]],
  [[109, 2], [117, 4], [119, -1], [116, -4], [110, -3]],
  [[119, 1], [125, 1], [123, -5], [120, -5]],
  [[131, -1], [141, -3], [150, -9], [147, -10], [138, -8], [132, -4]],
  [[120, 18], [124, 18], [126, 10], [122, 6], [120, 12]],
  // New Zealand, Cuba, Sri Lanka
  [[173, -35], [178, -38], [174, -41], [170, -44], [167, -46], [170, -43], [172, -40]],
  [[-85, 22], [-77, 20], [-74, 20], [-78, 23], [-84, 23]],
  [[80, 9], [82, 7], [81, 6], [79, 7]],
  // Antarctica
  [[-180, -63], [-150, -66], [-120, -64], [-90, -68], [-60, -64], [-30, -66], [0, -64], [30, -66], [60, -64], [90, -66], [120, -64], [150, -66], [180, -63], [180, -90], [-180, -90]],
];

export function makeEarth() {
  const W = 1440, H = 720;
  const MW = 1024, MH = 512;
  const maskCanvas = mkCanvas(MW, MH);
  const mg = maskCanvas.getContext('2d');
  mg.fillStyle = '#000'; mg.fillRect(0, 0, MW, MH);
  mg.fillStyle = '#fff';
  for (const poly of CONTINENTS) {
    mg.beginPath();
    for (let i = 0; i < poly.length; i++) {
      const x = ((poly[i][0] + 180) / 360) * MW;
      const y = ((90 - poly[i][1]) / 180) * MH;
      if (i === 0) mg.moveTo(x, y); else mg.lineTo(x, y);
    }
    mg.closePath(); mg.fill();
  }
  const mdata = mg.getImageData(0, 0, MW, MH).data;
  const maskAt = (u, v) => {
    let x = u * MW - 0.5;
    x = ((x % MW) + MW) % MW;
    const x0 = Math.floor(x), x1 = (x0 + 1) % MW, tx = x - x0;
    const yf = v * MH - 0.5;
    const yb = Math.floor(yf), ty = yf - yb;
    const y0 = Math.max(0, Math.min(MH - 1, yb)), y1 = Math.max(0, Math.min(MH - 1, yb + 1));
    const a = mdata[(y0 * MW + x0) * 4], b = mdata[(y0 * MW + x1) * 4];
    const c = mdata[(y1 * MW + x0) * 4], d = mdata[(y1 * MW + x1) * 4];
    return ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty) / 255;
  };

  const c = mkCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  // extra layers: ocean/roughness mask (green = roughness) and night lights
  const oc = mkCanvas(W, H), octx = oc.getContext('2d');
  const oimg = octx.createImageData(W, H), od = oimg.data;
  const lc = mkCanvas(W, H), lctx = lc.getContext('2d');
  const limg = lctx.createImageData(W, H), ld = limg.data;
  const inBox = (lon, lat, lo0, lo1, la0, la1) => lon > lo0 && lon < lo1 && lat > la0 && lat < la1;
  let i = 0;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const lat = (0.5 - v) * 180;
    const alat = Math.abs(lat);
    for (let x = 0; x < W; x++, i += 4) {
      const u = x / W;
      const lon = (u - 0.5) * 360;
      // ragged coast lines: warp the land mask with two noise fields
      const w1 = fbm(u * 8, v * 8, 8, 3, 901) - 0.5;
      const w2 = fbm(u * 8 + 3.7, v * 8 + 1.3, 8, 3, 907) - 0.5;
      const mu = u + w1 * 0.02, mv = clamp(v + w2 * 0.015, 0, 1);
      let m = maskAt(mu, mv);
      const detail = fbm(u * 26, v * 26, 26, 3, 911) - 0.5;
      const fine = fbm(u * 64, v * 64, 64, 2, 913) - 0.5;
      m += detail * 0.2 + fine * 0.08;
      const land = smoothstep(0.47, 0.53, m);
      const coast = 1 - smoothstep(0.0, 0.17, Math.abs(m - 0.5));

      // --- ocean: deep blue -> open water -> turquoise shelf near coasts ---
      const deep = fbm(u * 4, v * 4, 4, 4, 931);
      let r = lerp(5, 15, deep), g = lerp(28, 62, deep), b = lerp(82, 140, deep);
      const shelf = coast * (m < 0.5 ? 1 : 0);
      r = lerp(r, 26, shelf * 0.85); g = lerp(g, 128, shelf * 0.85); b = lerp(b, 178, shelf * 0.85);

      // --- land biomes ---
      const moist = fbm(u * 9 + w1 * 0.7, v * 9 + w2 * 0.7, 9, 4, 925);
      const rough = fbm(u * 22, v * 22, 22, 3, 927);
      let lr = lerp(70, 126, smoothstep(0.35, 0.7, moist));
      let lg = lerp(108, 142, smoothstep(0.35, 0.7, moist));
      let lb = lerp(56, 82, smoothstep(0.35, 0.7, moist));
      // tropical rainforest belt
      const tropic = 1 - smoothstep(8, 24, alat);
      const wet = smoothstep(0.42, 0.62, moist);
      lr = lerp(lr, 22, tropic * wet * 0.9); lg = lerp(lg, 96, tropic * wet * 0.9); lb = lerp(lb, 38, tropic * wet * 0.9);
      // deserts: dry subtropics + well-known dry regions
      let dry = smoothstep(0.56, 0.8, (1 - moist) * 0.7 + smoothstep(12, 20, alat) * (1 - smoothstep(30, 38, alat)) * 0.55);
      if (inBox(lon, lat, -16, 34, 15, 31)) dry = Math.max(dry, 0.94);
      if (inBox(lon, lat, 34, 58, 13, 32)) dry = Math.max(dry, 0.92);
      if (inBox(lon, lat, 116, 146, -32, -19)) dry = Math.max(dry, 0.86);
      if (inBox(lon, lat, 82, 112, 36, 47)) dry = Math.max(dry, 0.74);
      if (inBox(lon, lat, 14, 27, -29, -19)) dry = Math.max(dry, 0.7);
      if (inBox(lon, lat, -116, -101, 27, 37)) dry = Math.max(dry, 0.66);
      if (inBox(lon, lat, -71, -67, -27, -17)) dry = Math.max(dry, 0.8);
      dry = clamp(dry + (rough - 0.5) * 0.28);
      lr = lerp(lr, 208, dry * 0.88); lg = lerp(lg, 172, dry * 0.88); lb = lerp(lb, 112, dry * 0.88);
      // cold tundra
      const cold = smoothstep(52, 68, alat + (moist - 0.5) * 10);
      lr = lerp(lr, 132, cold * 0.72); lg = lerp(lg, 128, cold * 0.72); lb = lerp(lb, 112, cold * 0.72);
      // mountain ranges: grey-brown rock with snow caps
      const ridge = 1 - Math.abs(fbm(u * 12 + 1.7, v * 12 + 0.4, 12, 4, 941) * 2 - 1);
      let mount = smoothstep(0.74, 0.92, ridge) * smoothstep(0.35, 0.6, moist + 0.15);
      if (inBox(lon, lat, -76, -64, -52, 10)) mount = Math.max(mount, smoothstep(0.56, 0.86, ridge));
      if (inBox(lon, lat, -128, -106, 32, 62)) mount = Math.max(mount, smoothstep(0.58, 0.86, ridge) * 0.9);
      if (inBox(lon, lat, 68, 102, 27, 40)) mount = Math.max(mount, smoothstep(0.5, 0.8, ridge));
      lr = lerp(lr, 136, mount * 0.8); lg = lerp(lg, 122, mount * 0.8); lb = lerp(lb, 104, mount * 0.8);
      const snow = smoothstep(0.78, 0.95, mount + smoothstep(60, 78, alat) * 0.5);
      lr = lerp(lr, 242, snow * 0.9); lg = lerp(lg, 246, snow * 0.9); lb = lerp(lb, 252, snow * 0.9);
      // polar ice (Greenland, Antarctica, Arctic)
      const ice = smoothstep(66, 74, alat + (fbm(u * 10, v * 10, 10, 3, 967) - 0.5) * 14);
      lr = lerp(lr, 236, ice); lg = lerp(lg, 242, ice); lb = lerp(lb, 250, ice);

      r = lerp(r, lr, land); g = lerp(g, lg, land); b = lerp(b, lb, land);
      // sea ice near the poles
      const seaIce = smoothstep(74, 82, alat + (fbm(u * 12, v * 12, 12, 3, 971) - 0.5) * 10) * (1 - land);
      r = lerp(r, 214, seaIce * 0.85); g = lerp(g, 228, seaIce * 0.85); b = lerp(b, 240, seaIce * 0.85);
      // gentle baked shading for depth
      const sh = 0.94 + 0.08 * fbm(u * 2, v * 2, 2, 2, 983);
      d[i] = clamp(r * sh, 0, 255); d[i + 1] = clamp(g * sh, 0, 255); d[i + 2] = clamp(b * sh, 0, 255); d[i + 3] = 255;

      // roughness mask: dark oceans (glossy), bright land, medium ice
      const sea = 1 - land;
      const roughV = clamp(lerp(lerp(0.92, 0.16, sea), 0.45, Math.max(seaIce, ice) * 0.85), 0, 1);
      od[i] = 255; od[i + 1] = Math.round(255 * roughV); od[i + 2] = 255; od[i + 3] = 255;
      // night-side city lights: clustered on populated land, dark elsewhere
      let city = 0;
      if (land > 0.5 && ice < 0.5) {
        let pop = 0.12;
        if (inBox(lon, lat, -10, 42, 34, 62)) pop = 1.0;
        else if (inBox(lon, lat, -92, -68, 25, 48)) pop = 0.95;
        else if (inBox(lon, lat, -125, -100, 28, 50)) pop = 0.7;
        else if (inBox(lon, lat, 66, 145, 8, 45)) pop = 0.95;
        else if (inBox(lon, lat, 40, 60, 8, 34)) pop = 0.7;
        else if (inBox(lon, lat, -60, -35, -34, -5)) pop = 0.6;
        else if (inBox(lon, lat, 110, 155, -40, -18)) pop = 0.5;
        const dens = fbm(u * 70, v * 70, 70, 2, 993);
        const cluster = fbm(u * 24, v * 24, 24, 2, 997);
        city = land * (1 - ice) * pop * smoothstep(0.56, 0.74, dens) * (0.3 + 0.7 * smoothstep(0.35, 0.7, cluster));
      }
      ld[i] = Math.round(255 * city); ld[i + 1] = Math.round(198 * city); ld[i + 2] = Math.round(132 * city); ld[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  octx.putImageData(oimg, 0, 0);
  lctx.putImageData(limg, 0, 0);

  // --- cloud layer (white with alpha, periodic in u) ---
  const CW = 1024, CH = 512;
  const cc = mkCanvas(CW, CH);
  const cctx = cc.getContext('2d');
  const cimg = cctx.createImageData(CW, CH);
  const cd = cimg.data;
  let ci = 0;
  for (let y = 0; y < CH; y++) {
    const v = y / CH;
    const alat = Math.abs((0.5 - v) * 2);
    for (let x = 0; x < CW; x++, ci += 4) {
      const u = x / CW;
      const w1 = fbm(u * 5, v * 5, 5, 3, 1201) - 0.5;
      const w2 = fbm(u * 5 + 2.3, v * 5 + 1.1, 5, 3, 1207) - 0.5;
      const c1 = fbm(u * 7 + w1 * 1.5, v * 7 + w2 * 1.1, 7, 5, 1211);
      const c2 = fbm(u * 16 + w1 * 0.9, v * 16 + w2 * 0.7, 16, 4, 1213);
      const band = 0.5 + 0.5 * Math.sin(v * Math.PI * 6 + fbm(u * 3, v * 3, 3, 3, 1217) * 5.0);
      let a = smoothstep(0.5, 0.72, c1 * 0.74 + c2 * 0.26 + (band - 0.5) * 0.12);
      a *= 0.6 + 0.4 * smoothstep(0.05, 0.4, alat);
      a = clamp(a * 1.2, 0, 0.92);
      cd[ci] = 255; cd[ci + 1] = 255; cd[ci + 2] = 255; cd[ci + 3] = Math.round(a * 255);
    }
  }
  cctx.putImageData(cimg, 0, 0);
  return {
    map: tex(c, { repeat: false }),
    clouds: tex(cc, { repeat: false }),
    lights: tex(lc, { repeat: false }),
    ocean: tex(oc, { repeat: false }),
  };
}

// ---------------------------------------------------------------------------
// Deep space nebula band for the sky dome (1024x512)
// ---------------------------------------------------------------------------
export function makeNebula() {
  const W = 1024, H = 512;
  const c = mkCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  let i = 0;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const band = Math.exp(-Math.pow((v - 0.5) / 0.2, 2));
    for (let x = 0; x < W; x++, i += 4) {
      const u = x / W;
      const n = fbm(u * 3, v * 3, 3, 5, 1301);
      const n2 = fbm(u * 6 + 0.4, v * 6, 6, 4, 1311);
      const wisp = smoothstep(0.46, 0.78, n) * (0.35 + 0.65 * band);
      const vein = Math.pow(smoothstep(0.55, 0.85, n2), 2) * band;
      let r = 4, g = 5, b = 12;
      r += wisp * 58 + vein * 44; g += wisp * 32 + vein * 18; b += wisp * 74 + vein * 28;
      const teal = smoothstep(0.5, 0.8, fbm(u * 4 + 2.0, v * 4, 4, 4, 1321)) * band;
      g += teal * 24; b += teal * 40;
      const lane = smoothstep(0.52, 0.72, fbm(u * 8 + 1.1, v * 5, 8, 4, 1331));
      r *= 1 - lane * 0.55; g *= 1 - lane * 0.55; b *= 1 - lane * 0.55;
      d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, { repeat: false }) };
}

// ---------------------------------------------------------------------------
// Small sprite textures
// ---------------------------------------------------------------------------
export function makeGlow() {
  const S = 128;
  const c = mkCanvas(S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return tex(c, { repeat: false });
}

export function makeSun() {
  const S = 256;
  const c = mkCanvas(S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,252,235,1)');
  g.addColorStop(0.12, 'rgba(255,238,190,0.95)');
  g.addColorStop(0.3, 'rgba(255,190,110,0.4)');
  g.addColorStop(0.6, 'rgba(255,150,80,0.12)');
  g.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return tex(c, { repeat: false });
}
