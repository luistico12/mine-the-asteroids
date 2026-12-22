import * as THREE from 'three';
import { createToolViewModels } from './toolviews.js';

// First-person tool rig: view models attached to the camera, visibility and
// the flashlight. Also the swing/tool pose helpers used by the player update.
export function createToolRig(camera) {
  const models = createToolViewModels();
  const toolViews = [];
  const register = (idx, built, basePos, baseRot, scale = 0.95) => {
    const g = built.g || built;
    g.position.copy(basePos);
    g.rotation.set(baseRot[0], baseRot[1], baseRot[2]);
    g.scale.setScalar(scale);
    g.visible = false;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    camera.add(g);
    toolViews[idx] = { group: g, basePos: basePos.clone(), baseRot: [...baseRot], muzzle: built.muzzle || null, spin: built.spin || null, scale };
  };
  register(0, models[0], new THREE.Vector3(0.46, -0.66, -0.92), [0.18, -0.5, 0.36], 0.82);
  register(1, models[1], new THREE.Vector3(0.48, -0.68, -0.95), [0.18, -0.46, 0.32], 0.8);
  register(2, models[2], new THREE.Vector3(0.44, -0.46, -0.98), [0.06, -0.14, 0.03], 0.86);
  register(3, models[3], new THREE.Vector3(0.46, -0.42, -0.98), [0.05, -0.14, 0.03], 0.8);
  register(4, models[4], new THREE.Vector3(0.5, -0.44, -1.02), [0.05, -0.14, 0.03], 0.8);
  register(5, models[5], new THREE.Vector3(0.46, -0.42, -0.96), [0.06, -0.15, 0.04], 0.82);

  const showToolView = (state) => {
    for (let i = 0; i < toolViews.length; i++) {
      toolViews[i].group.visible = state.active && !state.respawning && i === state.toolIndex;
    }
  };

  // flashlight
  const flashlight = new THREE.SpotLight(0xfff1d6, 0, 48, 0.56, 0.55, 1.1);
  flashlight.position.set(0.18, -0.12, -0.1);
  const flashTarget = new THREE.Object3D();
  flashTarget.position.set(0, -0.05, -6);
  camera.add(flashlight, flashTarget);
  flashlight.target = flashTarget;

  // Soft suit lamp: only fades in below the original rock surface so craters,
  // shafts and tunnel mouths stay readable when the flashlight is off.
  const suitLight = new THREE.PointLight(0xffe8cf, 0, 8, 2);
  suitLight.position.set(0.08, 0.12, 0.06);
  camera.add(suitLight);

  return { toolViews, showToolView, flashlight, suitLight };
}

// Melee swing pose (wind-up, strike, recover). s == null -> neutral pose.
export function swingPose(tool, s, out) {
  out.x = 0; out.y = 0; out.z = 0;
  if (s == null || tool.kind !== 'melee') return out;
  if (s < 0.32) {
    const k = Math.sin((s / 0.32) * Math.PI / 2);
    out.x = -0.6 * k; out.y = 0.16 * k; out.z = 0.3 * k;
  } else if (s < 0.56) {
    const k = (s - 0.32) / 0.24; const e = k * k;
    out.x = -0.6 + 2.15 * e; out.y = 0.16 * (1 - e) - 0.14 * e; out.z = 0.3 - 0.72 * e;
  } else {
    const k = (s - 0.56) / 0.44; const e = 1 - Math.pow(1 - k, 2);
    out.x = 1.55 * (1 - e); out.y = -0.14 * (1 - e); out.z = -0.42 * (1 - e);
  }
  return out;
}

// Apply sway, bob, kick and swing pose to the active tool view model.
export function applyToolPose(vw, tool, o) {
  const pose = o.pose;
  const jitter = o.miningNow && tool.kind === 'beam' ? 0.005 : 0;
  vw.group.scale.setScalar(vw.scale * (o.narrow ? 0.72 : 1));
  vw.group.position.set(
    vw.basePos.x + (o.narrow ? 0.03 : 0) + o.swayX + (Math.random() - 0.5) * jitter,
    vw.basePos.y + (o.narrow ? -0.04 : 0) + o.swayY - o.landDip * 0.5 + pose.y + (Math.random() - 0.5) * jitter - o.launchKick * 0.03,
    vw.basePos.z + o.kick + o.launchKick * 0.06,
  );
  vw.group.rotation.set(
    vw.baseRot[0] + pose.x + o.kick * 0.9,
    vw.baseRot[1] + o.swayX * 0.6,
    vw.baseRot[2] + (tool.kind === 'melee' ? -pose.x * 0.16 - pose.z : 0),
  );
}
