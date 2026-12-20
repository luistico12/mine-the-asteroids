import * as THREE from 'three';
import { AST_CENTER } from './terrain.js';
import { buildInteriorSky } from './interior-sky.js';
import { stationOrbitPoint, stationOrbitQuaternion, ORBIT_START_THETA, STATION_ORBIT_RADIUS } from './orbit.js';
import { WIN, clamp, fmtSpace, roundRect } from './interior-tex.js';

// Part 2 of the station interior: built on the shared state object S.
export function interiorPart2(S) {
  const { T, box, camera, group, matDark, scene, world } = S;
  // ---------------------------------------------------------------------------
  // Space outside: layered nebulae, colourful star fields, sun glow, ringed
  // planet and Earth (interior-sky.js)
  // ---------------------------------------------------------------------------
  const sky = buildInteriorSky(S);
  const earth = sky.earth;

  // ---------------------------------------------------------------------------
  // Live vista: the real asteroid (shared geometry, ore markers and the
  // lander) seen from the station. The station itself is never part of the
  // view – you are looking out of its window.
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
  const vistaGuns = {};
  let vistaMarkers = null;
  if (world && world.terrain && world.terrain.faces) {
    for (const f of world.terrain.faces) {
      if (!f.mesh) continue;
      const m = f.mesh.clone();
      m.frustumCulled = false;
      vistaInner.add(m);
    }
    if (world.markerGroup) {
      // Clone of the live ore markers + glow sprites: synced every frame in
      // syncVistaMarkers() so mined-out veins vanish from the window too.
      vistaMarkers = world.markerGroup.clone(true);
      vistaInner.add(vistaMarkers);
    }
    if (world.lander && world.lander.group) vistaInner.add(world.lander.group.clone(true));
    vistaTune(vistaInner, 0.13);
    // The station itself circles the rock in the panorama window: a clone of
    // the live NA-1 model travels along the visible orbit ring.
    if (world.station && world.station.group) {
      vistaStation = world.station.group.clone(true);
      vistaStation.scale.multiplyScalar(2.4);
      vistaTune(vistaStation, 0.16);
      vistaInner.add(vistaStation);
    }
    {
      const pts = [];
      for (let i = 0; i < 128; i++) pts.push(stationOrbitPoint((i / 128) * Math.PI * 2, new THREE.Vector3()));
      const ring = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.42, depthWrite: false }),
      );
      ring.frustumCulled = false;
      vistaInner.add(ring);
    }
  }
  // Ore labels in the window were removed on purpose: the panorama view stays
  // clean and shows only the asteroid, Earth and the progress strip.
  const oreWatch = [];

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
    const word = info && info.impactEarth === false ? 'VERTRAG' : 'EINSCHLAG';
    const deadTxt = impactIn == null ? 'OHNE DEADLINE' : `${word} IN ${impactIn} TAGEN`;
    const frac = info && info.frac != null ? info.frac : 0;
    const contractMul = info && info.mult ? info.mult : 1;
    const key = `${Math.round(remaining)}|${day}|${deadTxt}|${Math.round(shift)}|${contractMul.toFixed(2)}`;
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
    g.fillText(`TAG ${day} · ${deadTxt}`, w / 2, 240);
    g.fillStyle = '#25405a'; roundRect(g, 110, 280, w - 220, 26, 12); g.fill();
    const fw = Math.max(18, (w - 220) * clamp(frac, 0, 1));
    g.fillStyle = '#ffb14a'; roundRect(g, 110, 280, fw, 26, 12); g.fill();
    g.fillStyle = '#9fb6c9'; g.font = '700 28px sans-serif';
    g.fillText(`ABGEBAUT ${(frac * 100).toFixed(1).replace('.', ',')} % · SCHICHT −${fmtSpace(shift)} m³${contractMul > 1.001 ? ` · GELD ×${contractMul.toFixed(2).replace('.', ',')}` : ''}`, w / 2, 342);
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
    const deadTxt = info.impactIn == null ? 'OHNE DEADLINE' : `${info.impactEarth === false ? 'VERTRAG' : 'EINSCHLAG'} IN ${info.impactIn} TAGEN`;
    g.fillText(`TAG ${info.day} · ${deadTxt} · SCHICHT −${fmtSpace(info.shiftM3)} m³${info.mult > 1.001 ? ` · GELD ×${info.mult.toFixed(2).replace('.', ',')}` : ''}`, bx, 80);
    g.textAlign = 'right'; g.font = '700 15px "Nunito", Arial, sans-serif'; g.fillStyle = 'rgba(143,212,242,0.8)';
    g.fillText('NA-1 · PANORAMAFENSTER', W - 30, H - 26);

    // corner brackets
    g.strokeStyle = 'rgba(143,212,242,0.45)'; g.lineWidth = 3;
    const cb = 18, cl = 30;
    for (const [cx, cy, sx, sy] of [[cb, 104, 1, 1], [W - cb, 104, -1, 1], [cb, H - cb, 1, -1], [W - cb, H - cb, -1, -1]]) {
      g.beginPath(); g.moveTo(cx + sx * cl, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * cl); g.stroke();
    }

    // No ore labels, no floating percentages: the glass overlay only carries
    // the slim progress strip at the top and the small window tag.
    overlayTex.needsUpdate = true;
  };

  // ---------------------------------------------------------------------------
  // Station fire seen from the panorama window: every shot of the ship's
  // guns becomes a tracer from the window's lower edge to the asteroid plus an
  // impact flash on the rock. Everything lives in vista-local space so the
  // view stays locked to the station as it orbits the asteroid.
  // ---------------------------------------------------------------------------
  const vistaFx = new THREE.Group();
  vista.add(vistaFx);
  const fxGlowTex = (() => {
    if (T && T.glow && T.glow.map) return T.glow.map;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  })();
  const VISTA_SHOT_STYLES = {
    kanone:      { color: 0xffc46b, width: 0.9,  dur: 0.38, impact: 15 },
    autocannon:  { color: 0xffd58a, width: 0.65, dur: 0.30, impact: 11 },
    seismic:     { color: 0xff8a3c, width: 1.4,  dur: 0.50, impact: 22 },
    raketen:     { color: 0xff9750, width: 1.05, dur: 0.52, impact: 19 },
    railgun:     { color: 0x7fe0ff, width: 1.25, dur: 0.34, impact: 18 },
    massdriver:  { color: 0xffd27a, width: 1.55, dur: 0.46, impact: 24 },
    laserbeam:   { color: 0xff5ec8, width: 0.8,  dur: 0.32, impact: 15 },
    orbital:     { color: 0xb798ff, width: 1.85, dur: 0.55, impact: 28 },
    collapsar:   { color: 0x8fe6ff, width: 2.2,  dur: 0.65, impact: 34 },
  };
  const VISTA_SHOT_POOL = 16;
  const vistaShots = [];
  const vistaOrbGeo = new THREE.SphereGeometry(1, 10, 8);
  const _vsA = new THREE.Vector3(), _vsB = new THREE.Vector3();
  for (let i = 0; i < VISTA_SHOT_POOL; i++) {
    const orb = new THREE.Mesh(vistaOrbGeo, new THREE.MeshBasicMaterial({
      color: 0xffc46b, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false, fog: false,
    }));
    orb.visible = false; orb.frustumCulled = false; orb.renderOrder = 5;
    vistaFx.add(orb);
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: fxGlowTex, color: 0xffc46b, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false, fog: false,
    }));
    flash.visible = false; flash.renderOrder = 6;
    vistaFx.add(flash);
    const muzzle = new THREE.Sprite(new THREE.SpriteMaterial({
      map: fxGlowTex, color: 0xffd9a0, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false, fog: false,
    }));
    muzzle.visible = false; muzzle.renderOrder = 5;
    vistaFx.add(muzzle);
    vistaShots.push({ active: false, t: 0, dur: 0.4, len: 0, width: 1, impact: 12, orb, flash, muzzle,
      from: new THREE.Vector3(), to: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1) });
  }
  let vistaShotCursor = 0;
  const vistaShot = (kind, target, fromWorld) => {
    if (!target) return;
    const st = VISTA_SHOT_STYLES[kind] || VISTA_SHOT_STYLES.kanone;
    // reuse the next slot (round robin) – no runtime allocations
    const shot = vistaShots[vistaShotCursor];
    vistaShotCursor = (vistaShotCursor + 1) % VISTA_SHOT_POOL;
    // Start at the station's gun mount: the live muzzle position (or the
    // orbiting station model) mapped into the vista, so the bolt leaves the
    // station that is visibly circling the rock.
    vista.updateWorldMatrix(true, false);
    vistaSpin.updateWorldMatrix(true, false);
    if (fromWorld) _vsA.copy(fromWorld);
    else if (vistaStation) _vsA.copy(vistaStation.position);
    else _vsA.copy(AST_CENTER);
    _vsA.sub(AST_CENTER);
    vistaSpin.localToWorld(_vsA);
    vista.worldToLocal(_vsA);
    shot.from.copy(_vsA);
    // target: the same point on the live asteroid, mapped into the vista rock
    _vsB.copy(target).sub(AST_CENTER);
    vistaSpin.localToWorld(_vsB);
    vista.worldToLocal(_vsB);
    shot.to.copy(_vsB);
    shot.dir.subVectors(shot.to, shot.from);
    shot.len = shot.dir.length();
    if (shot.len < 1e-3) return;
    shot.dir.multiplyScalar(1 / shot.len);
    shot.active = true; shot.t = 0; shot.dur = st.dur;
    shot.width = st.width; shot.impact = st.impact;
    shot.orb.material.color.setHex(st.color);
    shot.orb.material.opacity = 0.95;
    shot.orb.position.copy(shot.from);
    shot.orb.scale.setScalar(st.width * 0.9);
    shot.orb.visible = true;
    shot.flash.material.color.setHex(st.color);
    shot.flash.material.opacity = 0;
    shot.flash.visible = false;
    shot.muzzle.material.color.setHex(st.color);
    shot.muzzle.position.copy(shot.from);
    shot.muzzle.scale.setScalar(st.width * 3.2 + 2.0);
    shot.muzzle.material.opacity = 0.9;
    shot.muzzle.visible = true;
    shot.flash.position.copy(shot.to);
  };
  // The ore markers and glow sprites in the window are a clone of the live
  // marker group (terrain.update decides what is visible and where). Copy
  // visible + transform for every child so an erased vein is hidden here too.
  const syncVistaMarkers = () => {
    if (!vistaMarkers || !world || !world.markerGroup) return;
    const src = world.markerGroup.children, dst = vistaMarkers.children;
    if (src.length !== dst.length) return;
    for (let i = 0; i < src.length; i++) {
      const a = src[i], b = dst[i];
      if (!a.visible) { b.visible = false; continue; }
      b.visible = true;
      b.position.copy(a.position);
      b.quaternion.copy(a.quaternion);
      b.scale.copy(a.scale);
    }
  };
  const updateVistaFx = (dt, t, theta) => {
    syncVistaMarkers();
    if (vistaStation) {
      const th = typeof theta === 'number' ? theta : ORBIT_START_THETA;
      stationOrbitPoint(th, vistaStation.position);
      stationOrbitQuaternion(th, vistaStation.quaternion);
    }
    for (const shot of vistaShots) {
      if (!shot.active) continue;
      shot.t += dt;
      const f = shot.t / shot.dur;
      if (f >= 1) {
        shot.active = false;
        shot.orb.visible = false; shot.flash.visible = false; shot.muzzle.visible = false;
        continue;
      }
      // compact glowing bolt flies from the station to the rock, then flashes
      const travel = Math.min(1, f / 0.55);
      const fade = f < 0.55 ? 1 : Math.max(0, 1 - (f - 0.55) / 0.45);
      shot.orb.visible = true;
      shot.orb.position.copy(shot.from).addScaledVector(shot.dir, shot.len * travel);
      shot.orb.scale.setScalar(shot.width * (0.9 + 0.2 * Math.sin(f * 46)));
      shot.orb.material.opacity = 0.95 * (travel < 1 ? 1 : fade);
      shot.muzzle.material.opacity = 0.9 * Math.max(0, 1 - f * 6);
      shot.muzzle.visible = shot.muzzle.material.opacity > 0.01;
      if (travel >= 0.98) {
        const k = Math.min(1, (f - 0.54) / 0.12);
        shot.flash.visible = true;
        shot.flash.scale.setScalar(shot.impact * (0.55 + k * 0.85));
        shot.flash.material.opacity = Math.min(0.95, k * 1.2) * Math.max(0, 1 - (f - 0.66) / 0.34);
      } else {
        shot.flash.visible = false;
      }
    }
  };

  Object.assign(S, { sky, VISTA_POS, vista, vistaSpin, vistaInner, vistaCache, vistaMat, vistaTune, vistaStation, vistaGuns, oreWatch, boardCanvas, boardTex, boardKey, drawBoard, boardScreen, overlayW, overlayH, overlayCanvas, overlayCtx, overlayTex, overlayPlane, GLASS_Z, _vp, _vn, drawWindowOverlay, vistaFx, vistaShots, vistaShot, updateVistaFx, vistaMarkers });
}
