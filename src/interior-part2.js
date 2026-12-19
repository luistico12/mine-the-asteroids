import * as THREE from 'three';
import { STATION_MOUNTS, STATION_ORBIT_RADIUS, STATION_ALTITUDE } from './station.js';
import { AST_CENTER, ASTEROID_R } from './terrain.js';
import { buildEarth } from './atmosphere.js';
import { WIN, clamp, fmtSpace, roundRect } from './interior-tex.js';

// Part 2 of the station interior: built on the shared state object S.
export function interiorPart2(S) {
  const { T, box, camera, group, matDark, overlayInfo, overlayKey, overlayTimer, scene, world } = S;
  // ---------------------------------------------------------------------------
  // Space outside: nebula dome, stars, sun glow, distant Earth
  // ---------------------------------------------------------------------------
  if (T && T.nebula && T.nebula.map) {
    const nebula = new THREE.Mesh(
      new THREE.SphereGeometry(780, 48, 24),
      new THREE.MeshBasicMaterial({ map: T.nebula.map, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })
    );
    nebula.rotation.set(0.18, 2.1, 0.32);
    scene.add(nebula);
  }
  {
    const sr = (() => { let s = 4711; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; })();
    const n = 1700;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = sr() * Math.PI * 2;
      const ph = Math.acos(1 - sr() * 2);
      const r = 620 + sr() * 60;
      p[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      p[i * 3 + 1] = Math.cos(ph) * r;
      p[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    stars.frustumCulled = false;
    scene.add(stars);
    const bn = 130;
    const bp = new Float32Array(bn * 3);
    for (let i = 0; i < bn; i++) {
      const th = sr() * Math.PI * 2;
      const ph = Math.acos(1 - sr() * 2);
      const r = 630;
      bp[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      bp[i * 3 + 1] = Math.cos(ph) * r;
      bp[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const bgeo = new THREE.BufferGeometry();
    bgeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    const bstars = new THREE.Points(bgeo, new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: false, color: 0xfff2dc, transparent: true, opacity: 0.92, depthWrite: false, fog: false }));
    bstars.frustumCulled = false;
    scene.add(bstars);
  }
  if (T && T.sun && T.sun.map) {
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.sun.map, color: 0xfff0cc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sun.position.set(540, 175, -110);
    sun.scale.set(170, 170, 1);
    scene.add(sun);
  }

  // Realistic Earth, far away in the upper-left of the panorama window. It
  // drifts across the sky as station NA-1 orbits the asteroid (see update()).
  const EARTH_BASE = new THREE.Vector3(-298, 43, -470);
  const EARTH_DRIFT_X = 68, EARTH_DRIFT_Y = 21;
  let earth = null;
  if (T && T.earth && T.earth.map) {
    earth = buildEarth({ T, radius: 54, glowMap: T.glow && T.glow.map ? T.glow.map : null, halo: 2.4, segments: 72, emissive: 0.5 });
    earth.group.position.copy(EARTH_BASE);
    earth.surface.rotation.set(0.2, 2.35, 0.04);
    if (earth.clouds) earth.clouds.rotation.y = 0.5;
    scene.add(earth.group);
  }

  // ---------------------------------------------------------------------------
  // Live vista: the real asteroid (shared geometry, boulders, ore markers and
  // the lander) plus an orbiting copy of station NA-1 outside the window.
  // ---------------------------------------------------------------------------
  const VISTA_POS = new THREE.Vector3(18, 14, -440);
  const vista = new THREE.Group();
  vista.position.copy(VISTA_POS);
  vista.rotation.order = 'YXZ';
  vista.rotation.set(0.8, -0.42, 0.1);
  scene.add(vista);
  // spin on the asteroid's own (tilted) pole axis: the rock turns while its
  // orbit ring and the station's path stay level in the window
  const vistaSpin = new THREE.Group();
  vista.add(vistaSpin);
  const vistaInner = new THREE.Group();
  vistaInner.position.copy(AST_CENTER).multiplyScalar(-1);
  vistaSpin.add(vistaInner);
  // dedicated lights so the rock and the station read clearly through the window
  {
    const key = new THREE.DirectionalLight(0xfff0dc, 2.0);
    key.position.set(VISTA_POS.x + 60, VISTA_POS.y + 110, VISTA_POS.z + 40); key.target.position.copy(VISTA_POS);
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x7fa8e8, 0.9);
    rim.position.set(VISTA_POS.x - 90, VISTA_POS.y + 20, VISTA_POS.z - 30); rim.target.position.copy(VISTA_POS);
    scene.add(rim, rim.target);
  }
  // (materials are cloned and get a slight self-glow; the real surface stays untouched)
  const vistaCache = new Map();
  const vistaMat = (mat, selfLit = 0.14) => {
    if (!mat) return mat;
    if (vistaCache.has(mat)) return vistaCache.get(mat);
    const c = mat.clone();
    if (c.isMeshStandardMaterial) {
      if (c.map) c.color.multiplyScalar(0.8);
      if (c.map && !c.emissiveMap && c.emissive.getHex() === 0) {
        c.emissiveMap = c.map; c.emissive = new THREE.Color(0xffffff); c.emissiveIntensity = selfLit;
      } else if (c.emissiveMap) {
        c.emissiveIntensity = Math.min(1, (c.emissiveIntensity || 0) + selfLit * 0.5);
      }
    }
    vistaCache.set(mat, c);
    return c;
  };
  const vistaTune = (root, selfLit = 0.14) => root.traverse((o) => {
    if (o.isLight) { o.visible = false; return; }
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map((mat) => vistaMat(mat, selfLit)) : vistaMat(o.material, selfLit);
    o.castShadow = false; o.receiveShadow = false;
  });
  let vistaStation = null;
  const vistaGuns = { kanone: [], raketen: [], railgun: [] };
  if (world && world.terrain && world.terrain.faces) {
    for (const f of world.terrain.faces) {
      if (!f.mesh) continue;
      const m = f.mesh.clone();
      m.frustumCulled = false;
      vistaInner.add(m);
    }
    if (world.boulderGroup) {
      const b = world.boulderGroup.clone(true);
      b.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      vistaInner.add(b);
    }
    if (world.markerGroup) vistaInner.add(world.markerGroup.clone(true));
    if (world.lander && world.lander.group) vistaInner.add(world.lander.group.clone(true));
    vistaTune(vistaInner, 0.13);
    // flat craggy ridges around the limb so the rock reads as an asteroid, not a ball
    {
      const vRock = vistaMat(world.rockMat || new THREE.MeshStandardMaterial({ color: 0x8a857c, roughness: 0.95 }), 0.1).clone();
      vRock.flatShading = true; vRock.needsUpdate = true;
      let s = 771;
      const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      const geos = [new THREE.DodecahedronGeometry(1, 0), new THREE.DodecahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 0)];
      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < 17; i++) {
        const dir = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
        if (dir.lengthSq() < 0.08) dir.set(0.4, 0.6, 0.6);
        dir.normalize();
        if (dir.y > 0.72) { dir.y = 0.28 + rnd() * 0.22; dir.normalize(); }
        const size = 13 + rnd() * 8;
        const m = new THREE.Mesh(geos[i % geos.length], vRock);
        m.position.copy(AST_CENTER).addScaledVector(dir, ASTEROID_R - 3.5 + rnd() * 2);
        m.quaternion.setFromUnitVectors(up, dir);
        m.rotateY(rnd() * 6.28);
        m.rotateX((rnd() - 0.5) * 0.5);
        m.scale.set(size * (0.85 + rnd() * 0.45), size * (0.58 + rnd() * 0.3), size * (0.7 + rnd() * 0.35));
        vistaInner.add(m);
      }
    }
    // orbiting station copy with its own orbit trace
    {
      const trace = new THREE.Mesh(
        new THREE.TorusGeometry(STATION_ORBIT_RADIUS, 0.75, 8, 96),
        new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      trace.rotation.x = Math.PI / 2;
      trace.position.set(AST_CENTER.x, AST_CENTER.y + ASTEROID_R + STATION_ALTITUDE, AST_CENTER.z);
      vistaInner.add(trace);
      if (world.station && world.station.group) {
        const st = world.station.group.clone(true);
        vistaTune(st, 0.1);
        st.scale.setScalar(2.0);
        st.name = 'vistaStation';
        vistaInner.add(st);
        vistaStation = st;
        const realGuns = world.station.gunGroups;
        if (realGuns) {
          for (const kind of Object.keys(realGuns)) {
            realGuns[kind].forEach((rg, i) => {
              const idx = world.station.group.children.indexOf(rg);
              if (idx >= 0 && st.children[idx]) vistaGuns[kind][i] = st.children[idx];
            });
          }
        }
      }
    }
  }
  // shallow ore veins still present -> AR labels in the window
  const oreWatch = [];
  if (world && world.terrain && world.terrain.veins) {
    for (const v of world.terrain.veins) {
      // only veins near the surface get an AR label (same check as the markers)
      if (v.depth < v.r + 0.8) {
        const nx = v.wx - AST_CENTER.x, ny = v.wy - AST_CENTER.y, nz = v.wz - AST_CENTER.z;
        const nl = Math.hypot(nx, ny, nz) || 1;
        oreWatch.push({ v, lx: v.wx + (nx / nl) * 1.0, ly: v.wy + (ny / nl) * 1.0, lz: v.wz + (nz / nl) * 1.0 });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Board on the front-right wall: remaining rock, day count, shift
  // ---------------------------------------------------------------------------
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 896; boardCanvas.height = 416;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = 4;
  let boardKey = '';
  const drawBoard = (info) => {
    const remaining = info ? info.remaining : 5000000, day = info ? info.day : 1;
    const impactIn = info ? info.impactIn : 89, shift = info ? info.shiftM3 : 0;
    const frac = info && info.frac != null ? info.frac : 0;
    const key = `${Math.round(remaining)}|${day}|${impactIn}|${Math.round(shift)}`;
    if (key === boardKey) return;
    boardKey = key;
    const g = boardCanvas.getContext('2d'), w = boardCanvas.width, h = boardCanvas.height;
    g.fillStyle = '#07141d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffb14a'; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#7fcbb9'; g.font = '700 32px sans-serif';
    g.fillText('ASTEROID 2037 XK · PANORAMAFENSTER', w / 2, 58);
    g.fillStyle = '#f6fbff'; g.font = '800 112px sans-serif';
    g.fillText(`${fmtSpace(remaining)} m³`, w / 2, 152);
    g.fillStyle = '#ffb14a'; g.font = '700 36px sans-serif';
    g.fillText(`TAG ${day} · EINSCHLAG IN ${impactIn} TAGEN`, w / 2, 240);
    g.fillStyle = '#25405a'; roundRect(g, 110, 280, w - 220, 26, 12); g.fill();
    const fw = Math.max(18, (w - 220) * clamp(frac, 0, 1));
    g.fillStyle = '#ffb14a'; roundRect(g, 110, 280, fw, 26, 12); g.fill();
    g.fillStyle = '#9fb6c9'; g.font = '700 28px sans-serif';
    g.fillText(`ABGEBAUT ${(frac * 100).toFixed(1).replace('.', ',')} % · SCHICHT −${fmtSpace(shift)} m³`, w / 2, 342);
    boardTex.needsUpdate = true;
  };
  drawBoard(null);
  box(4.3, 2.0, 0.12, matDark, 7.45, 2.55, -7.94);
  const boardScreen = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.86), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }));
  boardScreen.position.set(7.45, 2.55, -7.87);
  group.add(boardScreen);

  // ---------------------------------------------------------------------------
  // Window HUD: progress bar + projected ore markers drawn on the glass
  // ---------------------------------------------------------------------------
  const overlayW = 1240, overlayH = 317;
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = overlayW; overlayCanvas.height = overlayH;
  const overlayCtx = overlayCanvas.getContext('2d');
  const overlayTex = new THREE.CanvasTexture(overlayCanvas);
  overlayTex.colorSpace = THREE.SRGBColorSpace;
  overlayTex.anisotropy = 4;
  const overlayPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0),
    new THREE.MeshBasicMaterial({ map: overlayTex, transparent: true, depthWrite: false, toneMapped: false })
  );
  overlayPlane.position.set(0, (WIN.y0 + WIN.y1) / 2, -7.82);
  overlayPlane.renderOrder = 2;
  group.add(overlayPlane);

  const GLASS_Z = -7.82;
  const _vp = new THREE.Vector3(), _vn = new THREE.Vector3();

  const drawWindowOverlay = (info) => {
    const g = overlayCtx, W = overlayW, H = overlayH;
    g.clearRect(0, 0, W, H);
    if (!info) { overlayTex.needsUpdate = true; return; }
    const frac = clamp(info.frac != null ? info.frac : 0, 0, 1);
    // top strip: progress
    const grd = g.createLinearGradient(0, 0, 0, 92);
    grd.addColorStop(0, 'rgba(4,12,20,0.82)'); grd.addColorStop(1, 'rgba(4,12,20,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, 96);
    g.fillStyle = 'rgba(95,208,255,0.9)'; g.fillRect(66, 16, 4, 44);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = '700 16px "Nunito", Arial, sans-serif'; g.fillStyle = '#8fd4f2';
    g.fillText('ZIEL · ASTEROID 2037 XK', 82, 30);
    g.font = '800 36px "Nunito", Arial, sans-serif'; g.fillStyle = '#f4fbff';
    g.fillText(`${fmtSpace(info.remaining)} m³`, 82, 68);
    const bx = 646, bw = 530, by = 44, bh = 12;
    g.font = '700 16px "Nunito", Arial, sans-serif'; g.fillStyle = '#8fd4f2'; g.textAlign = 'left';
    g.fillText('ABGEBAUT', bx, 29);
    g.textAlign = 'right'; g.fillStyle = '#ffcf8a';
    g.fillText(`${(frac * 100).toFixed(1).replace('.', ',')} %`, bx + bw, 29);
    g.fillStyle = 'rgba(120,170,200,0.25)'; roundRect(g, bx, by, bw, bh, 6); g.fill();
    g.fillStyle = '#ffb14a'; roundRect(g, bx, by, Math.max(10, bw * Math.max(0.012, frac)), bh, 6); g.fill();
    g.textAlign = 'left'; g.font = '600 15px "Nunito", Arial, sans-serif'; g.fillStyle = '#a9c2d4';
    g.fillText(`TAG ${info.day} · EINSCHLAG IN ${info.impactIn} TAGEN · SCHICHT −${fmtSpace(info.shiftM3)} m³`, bx, 80);
    g.textAlign = 'right'; g.font = '700 15px "Nunito", Arial, sans-serif'; g.fillStyle = 'rgba(143,212,242,0.8)';
    g.fillText('NA-1 · PANORAMAFENSTER', W - 30, H - 26);

    // corner brackets
    g.strokeStyle = 'rgba(143,212,242,0.45)'; g.lineWidth = 3;
    const cb = 18, cl = 30;
    for (const [cx, cy, sx, sy] of [[cb, 104, 1, 1], [W - cb, 104, -1, 1], [cb, H - cb, 1, -1], [W - cb, H - cb, -1, -1]]) {
      g.beginPath(); g.moveTo(cx + sx * cl, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * cl); g.stroke();
    }

    // ore markers projected onto the glass plane
    vista.updateMatrixWorld(true);
    const cx0 = camera.position.x, cy0 = camera.position.y, cz0 = camera.position.z;
    const placed = [];
    g.font = '700 16px "Nunito", Arial, sans-serif';
    const labels = [];
    const seenOre = new Set();
    for (const o of oreWatch) {
      const v = o.v;
      if (v.remaining <= 0.02 || seenOre.has(v.name)) continue;
      // world position of the vein marker (vista matrix incl. spin and scale)
      _vp.set(o.lx, o.ly, o.lz).applyMatrix4(vistaInner.matrixWorld);
      _vn.set(o.lx - AST_CENTER.x, o.ly - AST_CENTER.y, o.lz - AST_CENTER.z).normalize().transformDirection(vistaInner.matrixWorld);
      const dx = cx0 - _vp.x, dy = cy0 - _vp.y, dz = cz0 - _vp.z;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      if ((_vn.x * dx + _vn.y * dy + _vn.z * dz) / dLen < 0.06) continue;
      // ray from camera to marker, intersect the glass plane
      const rdx = _vp.x - cx0, rdy = _vp.y - cy0, rdz = _vp.z - cz0;
      if (rdz > -0.2) continue;
      const t = (GLASS_Z - cz0) / rdz;
      if (t <= 0 || t >= 1) continue;
      const gx = cx0 + rdx * t, gy = cy0 + rdy * t;
      if (gx < WIN.x0 + 0.25 || gx > WIN.x1 - 0.25 || gy < WIN.y0 + 0.25 || gy > WIN.y1 - 0.3) continue;
      const px = ((gx - WIN.x0) / (WIN.x1 - WIN.x0)) * W;
      const py = ((WIN.y1 - gy) / (WIN.y1 - WIN.y0)) * H;
      const pct = Math.round((v.remaining / v.total) * 100);
      const text = `${v.name} ${pct} %`;
      const tw = g.measureText(text).width;
      seenOre.add(v.name);
      labels.push({ px, py, tw, text, color: v.type.glow || '#7fd0ff' });
      if (labels.length >= 5) break;
    }
    labels.sort((a, b) => a.py - b.py);
    for (const l of labels) {
      const lw = l.tw + 34, lh = 26;
      let lx = clamp(l.px - lw / 2, 14, W - lw - 14), ly = l.py - 36;
      let ok = false;
      for (let tries = 0; tries < 4; tries++) {
        const rect = { x0: lx - 4, x1: lx + lw + 4, y0: ly - 2, y1: ly + lh + 2 };
        const hit = placed.some((r) => !(rect.x1 < r.x0 || rect.x0 > r.x1 || rect.y1 < r.y0 || rect.y0 > r.y1));
        if (!hit && rect.y0 > 100 && rect.y1 < H - 12) { ok = true; break; }
        ly -= lh + 5;
      }
      if (!ok) continue;
      placed.push({ x0: lx - 4, x1: lx + lw + 4, y0: ly - 2, y1: ly + lh + 2 });
      // anchor dot + connector
      g.strokeStyle = l.color; g.globalAlpha = 0.7; g.lineWidth = 2;
      g.beginPath(); g.moveTo(l.px, l.py); g.lineTo(clamp(l.px, lx + 16, lx + lw - 16), ly + lh); g.stroke();
      g.beginPath(); g.arc(l.px, l.py, 3.8, 0, Math.PI * 2); g.fillStyle = l.color; g.fill();
      g.globalAlpha = 1;
      // pill
      g.fillStyle = 'rgba(6,16,26,0.72)'; roundRect(g, lx, ly, lw, lh, 8); g.fill();
      g.strokeStyle = l.color; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = l.color;
      g.beginPath(); g.moveTo(lx + 14, ly + lh / 2 - 5); g.lineTo(lx + 19, ly + lh / 2); g.lineTo(lx + 14, ly + lh / 2 + 5); g.lineTo(lx + 9, ly + lh / 2); g.closePath(); g.fill();
      g.fillStyle = '#eef8ff'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(l.text, lx + 25, ly + lh / 2 + 1);
    }
    overlayTex.needsUpdate = true;
  };

  Object.assign(S, { EARTH_BASE, EARTH_DRIFT_X, EARTH_DRIFT_Y, earth, VISTA_POS, vista, vistaSpin, vistaInner, vistaCache, vistaMat, vistaTune, vistaStation, vistaGuns, oreWatch, boardCanvas, boardTex, boardKey, drawBoard, boardScreen, overlayW, overlayH, overlayCanvas, overlayCtx, overlayTex, overlayPlane, GLASS_Z, _vp, _vn, drawWindowOverlay });
}
