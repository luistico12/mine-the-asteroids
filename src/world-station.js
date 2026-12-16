import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------------------
// Station exterior and interior, trade rocket, sign post and mascot.
// Built with the shared materials and helpers, all created here.
// ---------------------------------------------------------------------------
export function buildStationAndRocket(ctx) {
  const { T, FLOOR_Y, PAD, ROCKET_POINT, addCollider, cloneTex, regTex, scene, terrainHeight } = ctx;

  // -------------------------------------------------------------------------
  // Shared materials
  // -------------------------------------------------------------------------
  const hullMat = (rx, ry) => new THREE.MeshStandardMaterial({
    map: cloneTex(T.hull.map, rx, ry), normalMap: cloneTex(T.hull.normalMap, rx, ry),
    roughness: 0.6, metalness: 0.22,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2f323a, roughness: 0.48, metalness: 0.72 });
  const midMetal = new THREE.MeshStandardMaterial({ color: 0x565b66, roughness: 0.45, metalness: 0.7 });
  const yellowPaint = new THREE.MeshStandardMaterial({ color: 0xf5b51f, roughness: 0.5, metalness: 0.18 });
  const orangePaint = new THREE.MeshStandardMaterial({ color: 0xe97f33, roughness: 0.5, metalness: 0.18 });
  const tealGlow = new THREE.MeshStandardMaterial({ color: 0x9fe6d6, emissive: 0x3fb8a0, emissiveIntensity: 1.7, roughness: 0.4 });
  const warmGlow = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffd28a, emissiveIntensity: 2.2, roughness: 0.4 });
  const hazardMat = (rx, ry) => new THREE.MeshStandardMaterial({ map: cloneTex(T.hazard.map, rx, ry), normalMap: cloneTex(T.hazard.normalMap, rx, ry), roughness: 0.62, metalness: 0.2 });
  const floorMat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.floor.map, 5, 4), normalMap: cloneTex(T.floor.normalMap, 5, 4),
    roughnessMap: cloneTex(T.floor.roughnessMap, 5, 4), roughness: 0.85, metalness: 0.55,
  });
  const wallInMat = (rx, ry, tint = 0xffffff) => new THREE.MeshStandardMaterial({
    map: cloneTex(T.wallInterior.map, rx, ry), normalMap: cloneTex(T.wallInterior.normalMap, rx, ry),
    roughness: 0.82, metalness: 0.05, color: tint,
  });
  const crateMat = new THREE.MeshStandardMaterial({ map: cloneTex(T.crate.map, 1, 1), normalMap: cloneTex(T.crate.normalMap, 1, 1), roughness: 0.65, metalness: 0.15 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x17325e, roughness: 0.22, metalness: 0.75, emissive: 0x0a1a36, emissiveIntensity: 0.6 });

  const addBox = (parent, w, h, d, x, y, z, mat, { radius = 0.06, shadow = true, collide = false, ry = 0 } = {}) => {
    const r = Math.min(radius, Math.min(w, h, d) * 0.45);
    const geo = r > 0.005 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = shadow; m.receiveShadow = shadow;
    parent.add(m);
    if (collide) addCollider(x, y, z, w, h, d);
    return m;
  };

  const addCyl = (parent, rt, rb, h, x, y, z, mat, { seg = 24, shadow = true, rx = 0, ry = 0, rz = 0, open = false } = {}) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = shadow; m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };

  const addDecal = (parent, texObj, w, h, x, y, z, ry = 0, rx = 0) => {
    const mat = new THREE.MeshBasicMaterial({ map: texObj.map, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    parent.add(m);
    return m;
  };

  const addCylinderBetween = (parent, a, b, r, mat, seg = 10) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // -------------------------------------------------------------------------
  // Station MTA-01
  // -------------------------------------------------------------------------
  const station = new THREE.Group();
  scene.add(station);
  const H = 3.7, T_ = 0.36, CZ = -16.6, TOP = FLOOR_Y + H;

  // base slab
  addBox(station, 12.6, 0.5, 10.6, 0, FLOOR_Y - 0.25, CZ, darkMetal, { radius: 0.1, collide: true });
  // hazard skirt
  addBox(station, 12.7, 0.2, 0.14, 0, FLOOR_Y - 0.16, -11.26, hazardMat(8, 1), { radius: 0.02, shadow: false });
  addBox(station, 12.7, 0.2, 0.14, 0, FLOOR_Y - 0.16, -21.94, hazardMat(8, 1), { radius: 0.02, shadow: false });
  addBox(station, 0.14, 0.2, 10.7, -6.36, FLOOR_Y - 0.16, CZ, hazardMat(8, 1), { radius: 0.02, shadow: false });
  addBox(station, 0.14, 0.2, 10.7, 6.36, FLOOR_Y - 0.16, CZ, hazardMat(8, 1), { radius: 0.02, shadow: false });

  // interior floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10.48, 8.6), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, FLOOR_Y + 0.006, CZ);
  floor.receiveShadow = true;
  station.add(floor);

  // walls (exterior hull)
  addBox(station, 11.2, H, T_, 0, FLOOR_Y + H / 2, -21.0, hullMat(2.6, 1), { radius: 0.08, collide: true });
  addBox(station, T_, H, 8.8, -5.42, FLOOR_Y + H / 2, CZ, hullMat(2.1, 1), { radius: 0.08, collide: true });
  addBox(station, T_, H, 8.8, 5.42, FLOOR_Y + H / 2, CZ, hullMat(2.1, 1), { radius: 0.08, collide: true });
  addBox(station, 4.3, H, T_, -3.45, FLOOR_Y + H / 2, -12.0, hullMat(1.1, 1), { radius: 0.08, collide: true });
  addBox(station, 4.3, H, T_, 3.45, FLOOR_Y + H / 2, -12.0, hullMat(1.1, 1), { radius: 0.08, collide: true });
  addBox(station, 2.6, 1.0, T_, 0, FLOOR_Y + 3.2, -12.0, hullMat(0.7, 0.35), { radius: 0.06, collide: true });
  // roof
  addBox(station, 11.7, 0.36, 9.7, 0, TOP + 0.18, CZ, hullMat(2.7, 2.3), { radius: 0.1, collide: true });
  const ROOF = TOP + 0.36;

  // yellow trims
  for (const [x, z] of [[-5.62, -11.82], [5.62, -11.82], [-5.62, -21.38], [5.62, -21.38]]) {
    addBox(station, 0.24, H + 0.3, 0.24, x, FLOOR_Y + H / 2, z, yellowPaint, { radius: 0.05 });
  }
  addBox(station, 11.9, 0.2, 0.22, 0, TOP + 0.02, -11.78, yellowPaint, { radius: 0.05 });
  addBox(station, 11.9, 0.2, 0.22, 0, TOP + 0.02, -21.42, yellowPaint, { radius: 0.05 });
  addBox(station, 0.22, 0.2, 9.8, -5.68, TOP + 0.02, CZ, yellowPaint, { radius: 0.05 });
  addBox(station, 0.22, 0.2, 9.8, 5.68, TOP + 0.02, CZ, yellowPaint, { radius: 0.05 });

  // door frame + glow
  addBox(station, 0.3, 2.95, 0.52, -1.36, FLOOR_Y + 1.47, -11.86, hazardMat(0.5, 3), { radius: 0.05 });
  addBox(station, 0.3, 2.95, 0.52, 1.36, FLOOR_Y + 1.47, -11.86, hazardMat(0.5, 3), { radius: 0.05 });
  addCollider(-1.36, FLOOR_Y + 1.47, -11.86, 0.3, 2.95, 0.52);
  addCollider(1.36, FLOOR_Y + 1.47, -11.86, 0.3, 2.95, 0.52);
  addBox(station, 3.02, 0.32, 0.52, 0, FLOOR_Y + 2.86, -11.86, hazardMat(3, 0.4), { radius: 0.05 });
  addBox(station, 0.07, 2.5, 0.07, -1.16, FLOOR_Y + 1.32, -11.58, tealGlow, { radius: 0.02, shadow: false });
  addBox(station, 0.07, 2.5, 0.07, 1.16, FLOOR_Y + 1.32, -11.58, tealGlow, { radius: 0.02, shadow: false });
  const doorStrip = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.55), hazardMat(2.4, 0.6));
  doorStrip.rotation.x = -Math.PI / 2;
  doorStrip.position.set(0, FLOOR_Y + 0.014, -12.0);
  station.add(doorStrip);

  // decals on front
  addDecal(station, T.decals.mta, 3.5, 0.875, 0, FLOOR_Y + 3.22, -11.80);
  // windows front
  const windowMat = new THREE.MeshBasicMaterial({ map: regTex(T.window.map), toneMapped: false });
  for (const wx of [-3.45, 3.45]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.95), windowMat);
    win.position.set(wx, FLOOR_Y + 2.0, -11.805);
    station.add(win);
    addBox(station, 1.95, 0.12, 0.14, wx, FLOOR_Y + 2.53, -11.82, darkMetal, { radius: 0.03 });
    addBox(station, 1.95, 0.12, 0.14, wx, FLOOR_Y + 1.47, -11.82, darkMetal, { radius: 0.03 });
    addBox(station, 0.12, 1.18, 0.14, wx - 0.92, FLOOR_Y + 2.0, -11.82, darkMetal, { radius: 0.03 });
    addBox(station, 0.12, 1.18, 0.14, wx + 0.92, FLOOR_Y + 2.0, -11.82, darkMetal, { radius: 0.03 });
  }
  // windows right side
  for (const wz of [-14.4, -18.8]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), windowMat);
    win.position.set(5.615, FLOOR_Y + 2.0, wz);
    win.rotation.y = Math.PI / 2;
    station.add(win);
    addBox(station, 0.14, 0.12, 1.8, 5.6, FLOOR_Y + 2.5, wz, darkMetal, { radius: 0.03 });
    addBox(station, 0.14, 0.12, 1.8, 5.6, FLOOR_Y + 1.5, wz, darkMetal, { radius: 0.03 });
  }

  // interior wall planes
  const inBack = new THREE.Mesh(new THREE.PlaneGeometry(10.44, 3.62), wallInMat(3, 1));
  inBack.position.set(0, FLOOR_Y + 1.81, -20.80);
  inBack.receiveShadow = true; station.add(inBack);
  const inLeft = new THREE.Mesh(new THREE.PlaneGeometry(8.56, 3.62), wallInMat(2.5, 1));
  inLeft.position.set(-5.22, FLOOR_Y + 1.81, CZ); inLeft.rotation.y = Math.PI / 2; inLeft.receiveShadow = true; station.add(inLeft);
  const inRight = new THREE.Mesh(new THREE.PlaneGeometry(8.56, 3.62), wallInMat(2.5, 1));
  inRight.position.set(5.22, FLOOR_Y + 1.81, CZ); inRight.rotation.y = -Math.PI / 2; inRight.receiveShadow = true; station.add(inRight);
  const inFrontL = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.62), wallInMat(1.1, 1));
  inFrontL.position.set(-3.3, FLOOR_Y + 1.81, -12.20); inFrontL.rotation.y = Math.PI; inFrontL.receiveShadow = true; station.add(inFrontL);
  const inFrontR = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.62), wallInMat(1.1, 1));
  inFrontR.position.set(3.3, FLOOR_Y + 1.81, -12.20); inFrontR.rotation.y = Math.PI; inFrontR.receiveShadow = true; station.add(inFrontR);
  const inLintel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.98), wallInMat(0.75, 0.3));
  inLintel.position.set(0, FLOOR_Y + 3.2, -12.20); inLintel.rotation.y = Math.PI; station.add(inLintel);
  const inCeil = new THREE.Mesh(new THREE.PlaneGeometry(10.44, 8.56), wallInMat(3, 2.5, 0xb9b3a6));
  inCeil.position.set(0, TOP - 0.02, CZ); inCeil.rotation.x = Math.PI / 2; station.add(inCeil);

  // ceiling lights + point lights
  for (const lz of [-14.5, -18.7]) {
    addBox(station, 2.6, 0.08, 0.36, 0, TOP - 0.07, lz, warmGlow, { radius: 0.03, shadow: false });
    const pl = new THREE.PointLight(0xffd9a0, 24, 13, 1.7);
    pl.position.set(0, TOP - 0.5, lz);
    station.add(pl);
  }
  const termLight = new THREE.PointLight(0x6fe0d0, 7, 6, 1.8);
  termLight.position.set(-4.0, FLOOR_Y + 1.7, -16.6);
  station.add(termLight);

  // interior decals
  addDecal(station, T.decals.air, 1.9, 0.475, 0, FLOOR_Y + 3.22, -12.22, Math.PI);
  addDecal(station, T.decals.exit, 1.5, 0.375, 0, FLOOR_Y + 2.95, -20.78, 0);
  addDecal(station, T.decals.terminal, 1.9, 0.475, -5.20, FLOOR_Y + 2.95, -16.6, Math.PI / 2);
  addDecal(station, T.decals.o2, 0.62, 0.62, 5.20, FLOOR_Y + 2.25, -13.1, -Math.PI / 2);

  // floor guide line
  const guideMat = new THREE.MeshStandardMaterial({ color: 0xf5b51f, emissive: 0x6b4a05, emissiveIntensity: 0.5, roughness: 0.6 });
  const g1 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 3.6), guideMat);
  g1.rotation.x = -Math.PI / 2; g1.position.set(0, FLOOR_Y + 0.012, -14.4); station.add(g1);
  const g2 = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.16), guideMat);
  g2.rotation.x = -Math.PI / 2; g2.position.set(-2.0, FLOOR_Y + 0.012, -16.6); station.add(g2);

  // terminal kiosk
  const kiosk = new THREE.Group();
  kiosk.position.set(-4.72, FLOOR_Y, -16.6);
  kiosk.rotation.y = Math.PI / 2;
  station.add(kiosk);
  addBox(kiosk, 1.15, 1.0, 0.56, 0, 0.5, 0, darkMetal, { radius: 0.08 });
  addBox(kiosk, 1.2, 0.12, 0.62, 0, 0.98, 0.02, yellowPaint, { radius: 0.04 });
  addBox(kiosk, 1.05, 0.1, 0.5, 0, 1.06, 0.06, midMetal, { radius: 0.03 });
  const screenBezel = addBox(kiosk, 1.16, 0.78, 0.1, 0, 1.52, -0.06, darkMetal, { radius: 0.05 });
  screenBezel.rotation.x = -0.2;
  const screenMat = new THREE.MeshBasicMaterial({ map: regTex(T.screen.map), toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.64), screenMat);
  screen.position.set(0, 1.52, 0.0);
  screen.rotation.x = -0.2;
  kiosk.add(screen);
  addBox(kiosk, 0.5, 0.06, 0.3, 0, 1.12, 0.24, tealGlow, { radius: 0.02, shadow: false });
  addCollider(-4.72, FLOOR_Y + 0.95, -16.6, 1.0, 1.9, 1.3);

  // crates inside
  const crateGeo = new RoundedBoxGeometry(0.95, 0.95, 0.95, 2, 0.06);
  const cratePos = [[4.25, FLOOR_Y + 0.475, -20.05, 0.12], [3.15, FLOOR_Y + 0.475, -20.15, -0.18], [4.2, FLOOR_Y + 1.43, -20.02, 0.3]];
  for (const [x, y, z, ry] of cratePos) {
    const c = new THREE.Mesh(crateGeo, crateMat);
    c.position.set(x, y, z); c.rotation.y = ry; c.castShadow = true; c.receiveShadow = true;
    station.add(c);
  }
  addCollider(3.7, FLOOR_Y + 0.95, -20.05, 2.3, 1.95, 1.25);

  // O2 dispenser
  addCyl(station, 0.3, 0.34, 1.35, 4.55, FLOOR_Y + 0.68, -13.0, tealGlow, { seg: 20 });
  addCyl(station, 0.36, 0.36, 0.12, 4.55, FLOOR_Y + 0.06, -13.0, darkMetal, { seg: 20 });
  addCyl(station, 0.16, 0.2, 0.22, 4.55, FLOOR_Y + 1.46, -13.0, darkMetal, { seg: 16 });
  addCollider(4.55, FLOOR_Y + 0.75, -13.0, 0.8, 1.5, 0.8);

  // interior pipes
  addCyl(station, 0.07, 0.07, 9.6, 0, FLOOR_Y + 3.35, -20.68, orangePaint, { rz: Math.PI / 2, seg: 12 });
  addCyl(station, 0.05, 0.05, 9.6, 0, FLOOR_Y + 3.18, -20.68, tealGlow, { rz: Math.PI / 2, seg: 12, shadow: false });
  // wall monitor
  const monitor = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.8), screenMat);
  monitor.position.set(5.20, FLOOR_Y + 2.05, -17.6);
  monitor.rotation.y = -Math.PI / 2;
  station.add(monitor);

  // roof equipment
  addBox(station, 1.8, 0.62, 1.3, -2.6, ROOF + 0.31, -18.6, hullMat(0.5, 0.25), { radius: 0.08 });
  addBox(station, 1.3, 0.5, 1.1, 1.9, ROOF + 0.25, -19.3, midMetal, { radius: 0.08 });
  addCyl(station, 0.34, 0.34, 0.16, -2.6, ROOF + 0.68, -18.6, darkMetal, { seg: 20 });
  addCyl(station, 0.26, 0.26, 0.14, 1.9, ROOF + 0.56, -19.3, darkMetal, { seg: 20 });
  // antenna mast
  addCyl(station, 0.07, 0.1, 3.4, 4.3, ROOF + 1.7, -19.6, midMetal, { seg: 10 });
  addBox(station, 1.2, 0.07, 0.07, 4.3, ROOF + 2.6, -19.6, midMetal, { radius: 0.02 });
  addBox(station, 0.8, 0.07, 0.07, 4.3, ROOF + 2.1, -19.6, midMetal, { radius: 0.02 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff3b2f, emissiveIntensity: 2.2, roughness: 0.4 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), beaconMat);
  beacon.position.set(4.3, ROOF + 3.5, -19.6);
  station.add(beacon);
  const beaconGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xff5a44, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  beaconGlow.position.copy(beacon.position); beaconGlow.scale.set(1.6, 1.6, 1);
  station.add(beaconGlow);
  // dish
  addCyl(station, 0.08, 0.1, 1.0, -3.8, ROOF + 0.5, -14.6, midMetal, { seg: 10 });
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hullMat(0.4, 0.4));
  dish.position.set(-3.8, ROOF + 1.15, -14.6);
  dish.rotation.set(-0.9, 0.3, 0.2);
  dish.material.side = THREE.DoubleSide;
  dish.castShadow = true;
  station.add(dish);
  addCyl(station, 0.03, 0.03, 0.7, -3.55, ROOF + 1.45, -14.35, darkMetal, { seg: 8, rx: 0.9, rz: 0.2 });
  // solar arrays
  for (const sz of [-14.7, -16.5]) {
    const panel = addBox(station, 2.5, 0.07, 1.35, 3.1, ROOF + 0.72, sz, solarMat, { radius: 0.03 });
    panel.rotation.z = -0.32;
    addBox(station, 2.62, 0.1, 0.1, 3.1, ROOF + 0.42, sz - 0.68, yellowPaint, { radius: 0.03 });
    addBox(station, 2.62, 0.1, 0.1, 3.1, ROOF + 0.42, sz + 0.68, yellowPaint, { radius: 0.03 });
    addCyl(station, 0.07, 0.07, 0.7, 3.1, ROOF + 0.35, sz, midMetal, { seg: 10 });
  }
  // roof pipes
  addCyl(station, 0.09, 0.09, 7.5, -0.4, ROOF + 0.16, -13.6, orangePaint, { rz: Math.PI / 2, seg: 12 });
  addCyl(station, 0.07, 0.07, 7.5, -0.4, ROOF + 0.16, -14.1, midMetal, { rz: Math.PI / 2, seg: 12 });

  // side pod (left)
  const podMat = hullMat(2.2, 1);
  addCyl(station, 2.1, 2.1, 4.6, -7.95, FLOOR_Y + 1.95, -17.2, podMat, { rz: Math.PI / 2, seg: 32 });
  const podCap = new THREE.Mesh(new THREE.SphereGeometry(2.1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), yellowPaint);
  podCap.position.set(-10.25, FLOOR_Y + 1.95, -17.2);
  podCap.rotation.z = Math.PI / 2;
  podCap.castShadow = true;
  station.add(podCap);
  for (const px of [-6.5, -9.4]) {
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(2.13, 0.13, 10, 40), yellowPaint);
    ringM.position.set(px, FLOOR_Y + 1.95, -17.2);
    ringM.rotation.y = Math.PI / 2;
    ringM.castShadow = true;
    station.add(ringM);
  }
  addBox(station, 0.5, 1.4, 0.5, -7.4, FLOOR_Y + 0.7, -17.2, darkMetal, { radius: 0.06 });
  addBox(station, 0.5, 1.4, 0.5, -9.6, FLOOR_Y + 0.7, -17.2, darkMetal, { radius: 0.06 });
  addCollider(-8.0, FLOOR_Y + 1.95, -17.2, 4.8, 4.1, 4.2);
  // right tank
  addCyl(station, 1.0, 1.0, 3.4, 6.95, FLOOR_Y + 1.7, -19.7, hullMat(1.2, 1), { seg: 28 });
  addCyl(station, 1.04, 1.04, 0.3, 6.95, FLOOR_Y + 2.5, -19.7, orangePaint, { seg: 28 });
  const tankCap = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), yellowPaint);
  tankCap.position.set(6.95, FLOOR_Y + 3.4, -19.7); tankCap.castShadow = true; station.add(tankCap);
  addCollider(6.95, FLOOR_Y + 1.9, -19.7, 2.1, 3.9, 2.1);

  // interaction marker ring (terminal)
  const markerMat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const termMarker = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.76, 40), markerMat(0x6fe0d0));
  termMarker.rotation.x = -Math.PI / 2;
  termMarker.position.set(-3.95, FLOOR_Y + 0.02, -16.6);
  station.add(termMarker);

  // -------------------------------------------------------------------------
  // Trade rocket CARGO-07
  // -------------------------------------------------------------------------
  const rocket = new THREE.Group();
  rocket.position.set(PAD.x, PAD.top, PAD.z);
  scene.add(rocket);

  // pad
  addCyl(scene, PAD.r, PAD.r + 0.15, 0.26, PAD.x, 0.13, PAD.z, darkMetal, { seg: 48 });
  const padRing = new THREE.Mesh(new THREE.RingGeometry(2.95, 3.65, 64), hazardMat(8, 1));
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(PAD.x, PAD.top + 0.012, PAD.z);
  scene.add(padRing);
  const padInner = new THREE.Mesh(new THREE.CircleGeometry(2.95, 48), new THREE.MeshStandardMaterial({ color: 0x3a3e47, roughness: 0.5, metalness: 0.65 }));
  padInner.rotation.x = -Math.PI / 2;
  padInner.position.set(PAD.x, PAD.top + 0.008, PAD.z);
  padInner.receiveShadow = true;
  scene.add(padInner);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const lx = PAD.x + Math.cos(a) * 3.95, lz = PAD.z + Math.sin(a) * 3.95;
    addCyl(scene, 0.12, 0.16, 0.3, lx, PAD.top + 0.15, lz, darkMetal, { seg: 12 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb31f, emissiveIntensity: 2.4 }));
    lamp.position.set(lx, PAD.top + 0.34, lz);
    scene.add(lamp);
  }

  // rocket body
  const rocketHullMat = new THREE.MeshStandardMaterial({ map: cloneTex(T.rocketHull.map, 2, 1), normalMap: cloneTex(T.rocketHull.normalMap, 2, 1), roughness: 0.55, metalness: 0.25 });
  addCyl(rocket, 1.05, 1.32, 1.0, 0, 0.5, 0, darkMetal, { seg: 36 });
  for (const [ex, ez] of [[-0.55, 0.3], [0.55, 0.3], [0, -0.6]]) {
    addCyl(rocket, 0.24, 0.38, 0.75, ex, 0.0, ez, midMetal, { seg: 20 });
  }
  addCyl(rocket, 1.18, 1.18, 5.4, 0, 3.7, 0, rocketHullMat, { seg: 44, open: true });
  addCyl(rocket, 1.2, 1.2, 0.16, 0, 6.38, 0, orangePaint, { seg: 44 });
  addCyl(rocket, 1.2, 1.2, 0.16, 0, 1.02, 0, orangePaint, { seg: 44 });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.18, 2.5, 44), orangePaint);
  nose.position.set(0, 7.65, 0); nose.castShadow = true; nose.receiveShadow = true; rocket.add(nose);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 24), darkMetal);
  tip.position.set(0, 8.85, 0); tip.castShadow = true; rocket.add(tip);
  // fins
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(1.3, -0.6); finShape.lineTo(1.3, -2.15); finShape.lineTo(0, -1.95); finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  for (const deg of [90, 210, 330]) {
    const a = deg * Math.PI / 180;
    const fin = new THREE.Mesh(finGeo, orangePaint);
    fin.position.set(Math.cos(a) * 1.02, 2.75, Math.sin(a) * 1.02);
    fin.rotation.y = -a;
    fin.castShadow = true; fin.receiveShadow = true;
    rocket.add(fin);
  }
  // hatch + ramp (facing station, -X)
  addBox(rocket, 0.2, 2.0, 1.6, -1.1, 2.15, 0, darkMetal, { radius: 0.06 });
  const hatchGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.65), new THREE.MeshBasicMaterial({ color: 0xffc978, toneMapped: false }));
  hatchGlow.position.set(-1.215, 2.15, 0);
  hatchGlow.rotation.y = -Math.PI / 2;
  rocket.add(hatchGlow);
  addBox(rocket, 0.1, 0.12, 1.5, -1.24, 2.98, 0, yellowPaint, { radius: 0.03 });
  addBox(rocket, 0.1, 0.12, 1.5, -1.24, 1.32, 0, yellowPaint, { radius: 0.03 });
  addBox(rocket, 0.1, 1.8, 0.12, -1.24, 2.15, 0.72, yellowPaint, { radius: 0.03 });
  addBox(rocket, 0.1, 1.8, 0.12, -1.24, 2.15, -0.72, yellowPaint, { radius: 0.03 });
  const ramp = addBox(rocket, 2.15, 0.12, 1.3, -2.0, 0.66, 0, midMetal, { radius: 0.04 });
  ramp.rotation.z = 0.58;
  addBox(rocket, 2.15, 0.05, 0.12, -2.0, 0.72, 0.62, hazardMat(3, 0.3), { radius: 0.02 }).rotation.z = 0.58;
  addBox(rocket, 2.15, 0.05, 0.12, -2.0, 0.72, -0.62, hazardMat(3, 0.3), { radius: 0.02 }).rotation.z = 0.58;
  // small crates in hatch
  for (const cz of [-0.32, 0.34]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), crateMat);
    c.position.set(-1.34, 1.62, cz); c.rotation.y = 0.2; c.castShadow = true; rocket.add(c);
  }
  addDecal(rocket, T.decals.cargo, 1.5, 0.375, -1.2, 3.55, 0, -Math.PI / 2);
  // ladder
  for (const lz of [-0.22, 0.22]) addBox(rocket, 0.06, 4.4, 0.06, 1.22, 3.4, lz, midMetal, { radius: 0.02 });
  for (let i = 0; i < 8; i++) addBox(rocket, 0.06, 0.05, 0.48, 1.22, 1.5 + i * 0.55, 0, midMetal, { radius: 0.02 });
  // landing legs
  for (const deg of [45, 135, 225, 315]) {
    const a = deg * Math.PI / 180;
    const top = new THREE.Vector3(Math.cos(a) * 1.05, 1.0, Math.sin(a) * 1.05);
    const foot = new THREE.Vector3(Math.cos(a) * 2.25, 0.08, Math.sin(a) * 2.25);
    addCylinderBetween(rocket, top, foot, 0.09, midMetal);
    addCyl(rocket, 0.36, 0.42, 0.12, foot.x, 0.06, foot.z, darkMetal, { seg: 18 });
  }
  // beacon
  const rocketBeaconMat = new THREE.MeshStandardMaterial({ color: 0xff9a8a, emissive: 0xff3b2f, emissiveIntensity: 2.2, roughness: 0.4 });
  const rocketBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), rocketBeaconMat);
  rocketBeacon.position.set(0, 9.3, 0);
  rocket.add(rocketBeacon);
  const rocketBeaconGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xff5a44, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  rocketBeaconGlow.position.copy(rocketBeacon.position); rocketBeaconGlow.scale.set(1.7, 1.7, 1);
  rocket.add(rocketBeaconGlow);
  addCollider(PAD.x, 4.8, PAD.z, 2.7, 9.2, 2.7);

  // rocket marker ring + sign
  const rocketMarker = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.86, 40), markerMat(0xf5b51f));
  rocketMarker.rotation.x = -Math.PI / 2;
  rocketMarker.position.set(ROCKET_POINT.x, PAD.top + 0.03, ROCKET_POINT.z);
  scene.add(rocketMarker);
  // small sign at the pad edge (away from the walking path)
  const signPost = new THREE.Group();
  signPost.position.set(13.9, terrainHeight(13.9, -5.2), -5.2);
  signPost.rotation.y = -0.5;
  scene.add(signPost);
  addCyl(signPost, 0.07, 0.09, 2.1, 0, 1.05, 0, midMetal, { seg: 10 });
  addBox(signPost, 2.2, 0.6, 0.1, 0, 2.05, 0.04, hullMat(0.6, 0.2), { radius: 0.04 });
  addDecal(signPost, T.decals.rocket, 2.1, 0.525, 0, 2.05, 0.1);

  // -------------------------------------------------------------------------
  // Mascot astronaut (menu scene)
  // -------------------------------------------------------------------------
  const mascot = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x2fa893, roughness: 0.55, metalness: 0.1 });
  const suitDark = new THREE.MeshStandardMaterial({ color: 0x1f7a6b, roughness: 0.6, metalness: 0.1 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf3ead6, roughness: 0.55, metalness: 0.08 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x3a3d46, roughness: 0.6, metalness: 0.25 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0c0f18, roughness: 0.32, metalness: 0.08 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x9fe9ff, emissive: 0x5fd8ff, emissiveIntensity: 2.6, roughness: 0.3 });
  const mAdd = (w, h, d, x, y, z, mat, r = 0.08, rz = 0) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
    m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; m.receiveShadow = true; mascot.add(m); return m;
  };
  // legs + boots
  mAdd(0.34, 0.62, 0.38, -0.24, 0.62, 0, suitMat, 0.1);
  mAdd(0.34, 0.62, 0.38, 0.24, 0.62, 0, suitMat, 0.1);
  mAdd(0.4, 0.28, 0.54, -0.24, 0.18, 0.07, gloveMat, 0.09);
  mAdd(0.4, 0.28, 0.54, 0.24, 0.18, 0.07, gloveMat, 0.09);
  mAdd(0.42, 0.1, 0.56, -0.24, 0.07, 0.07, yellowPaint, 0.03);
  mAdd(0.42, 0.1, 0.56, 0.24, 0.07, 0.07, yellowPaint, 0.03);
  // torso
  mAdd(0.9, 0.86, 0.58, 0, 1.32, 0, suitMat, 0.16);
  mAdd(0.94, 0.15, 0.62, 0, 0.94, 0, gloveMat, 0.05);
  mAdd(0.2, 0.17, 0.08, 0, 0.94, 0.32, yellowPaint, 0.03);
  mAdd(0.36, 0.26, 0.08, 0, 1.42, 0.3, gloveMat, 0.04);
  mAdd(0.1, 0.08, 0.04, -0.08, 1.45, 0.345, tealGlow, 0.015);
  mAdd(0.1, 0.08, 0.04, 0.08, 1.45, 0.345, yellowPaint, 0.015);
  mAdd(0.08, 0.62, 0.06, -0.26, 1.42, 0.3, suitDark, 0.02);
  mAdd(0.08, 0.62, 0.06, 0.26, 1.42, 0.3, suitDark, 0.02);
  // arms
  mAdd(0.28, 0.72, 0.32, -0.62, 1.3, 0, suitMat, 0.11, -0.22);
  mAdd(0.28, 0.72, 0.32, 0.62, 1.3, 0, suitMat, 0.11, 0.22);
  mAdd(0.3, 0.26, 0.34, -0.72, 0.88, 0.04, gloveMat, 0.09, -0.1);
  mAdd(0.3, 0.26, 0.34, 0.72, 0.88, 0.04, gloveMat, 0.09, 0.1);
  // backpack
  mAdd(0.68, 0.74, 0.34, 0, 1.36, -0.42, creamMat, 0.1);
  mAdd(0.2, 0.5, 0.2, -0.2, 1.42, -0.62, yellowPaint, 0.07);
  mAdd(0.2, 0.5, 0.2, 0.2, 1.42, -0.62, yellowPaint, 0.07);
  // helmet
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 24), creamMat);
  helmet.position.set(0, 2.16, 0); helmet.castShadow = true; mascot.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.47, 32, 24), visorMat);
  visor.position.set(0, 2.14, 0.2); visor.scale.set(0.98, 0.84, 0.9); mascot.add(visor);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.585, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), yellowPaint);
  cap.position.set(0, 2.2, 0); cap.castShadow = true; mascot.add(cap);
  for (const ex of [-0.15, 0.15]) {
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.02, 8, 16, Math.PI), eyeMat);
    eye.position.set(ex, 2.16, 0.645);
    mascot.add(eye);
  }
  const mAnt = addCyl(mascot, 0.025, 0.025, 0.42, 0.16, 2.86, 0, midMetal, { seg: 8 });
  mAnt.rotation.z = -0.2;
  const mAntBall = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), yellowPaint);
  mAntBall.position.set(0.2, 3.07, 0); mascot.add(mAntBall);
  mascot.scale.setScalar(1.12);
  mascot.position.set(7.1, terrainHeight(7.1, -4.4), -4.4);
  mascot.rotation.y = 0.5;
  scene.add(mascot);


  return { beaconGlow, beaconMat, mascot, rocket, rocketBeaconGlow, rocketBeaconMat, rocketMarker, station, termMarker };
}
