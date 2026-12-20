import { TOOLS, toolStats } from './data.js';
import { ORE_TYPES } from './terrain.js';
import { audio } from './audio.js';

// ---------------------------------------------------------------------------
// Mining logic for the active tool: hover ring (replaces the crosshair) while
// aiming at rock, continuous drilling/beams, melee swing resolution and the
// swarm missile salvo. Shares a mutable pose/effect state object with the
// player (kick, shake, dip, swing timer).
// ---------------------------------------------------------------------------
export function createMiner({ world, hooks, camera, state, toolViews, raycaster, setAimRay, assistRay, hitPoint, muzzlePos, P, isMouseDown, isTouchMining }) {
  const triggerMining = (res, tool, ts, vein, dt, settings) => {
    let miningNow = false;
    if (!hooks.canMine()) {
      P.cargoWarnTimer -= dt;
      if (P.cargoWarnTimer <= 0) { P.cargoWarnTimer = 2.4; hooks.onCargoFull(); }
    } else if (tool.kind === 'melee') {
      if (!P.swing.active && !(P.swingRest > 0)) {
        P.swing.active = true; P.swing.t = 0;
        P.swing.dur = tool.swing / ts.rate;
        P.swing.hitAt = tool.hitAt;
        P.swing.hitDone = false;
        audio.swing(tool.id);
      }
      miningNow = P.swing.active;
    } else if (tool.kind === 'drill') {
      miningNow = true;
      hitPoint.copy(res.point);
      world.setBeam(false);
      world.setImpact(false);
      world.setMiningRing(true, hitPoint, ts.radius);
      P.mineSparkTimer -= dt;
      if (P.mineSparkTimer <= 0) {
        P.mineSparkTimer = 0.04;
        const oreKey = vein ? vein.key : null;
        world.spawnSparks(hitPoint, oreKey ? ORE_TYPES[oreKey].spark : 0xffd2a0, 5, 2.9, world.miningNormal);
        if (Math.random() < 0.2) world.spawnDust(hitPoint, 1, oreKey ? ORE_TYPES[oreKey].chunk : 0xb5aea3, world.miningNormal);
      }
      P.toolKick = Math.max(P.toolKick, 0.04);
      if (settings.shake) P.shake = Math.max(P.shake, 0.028);
      // One round digs the whole target circle at once; the next round starts
      // after the drill rest (Tempo shortens it).
      P.digTimer -= dt;
      if (P.digTimer <= 0) {
        P.digTimer = tool.round / ts.rate;
        const digRes = world.dig(res.point, ts.radius, ts.depth);
        if (digRes.dugM3 > 0 || Object.keys(digRes.ore).length > 0) hooks.onDig(digRes);
      }
    } else if (tool.kind === 'beam') {
      miningNow = true;
      hitPoint.copy(res.point);
      const vw = toolViews[state.toolIndex];
      vw.muzzle.getWorldPosition(muzzlePos);
      const style = tool.id === 'plasma' ? 'plasma' : 'laser';
      world.setBeam(true, muzzlePos, hitPoint, style);
      world.setImpact(true, hitPoint, style);
      world.setMiningRing(true, hitPoint, ts.radius);
      P.mineSparkTimer -= dt;
      if (P.mineSparkTimer <= 0) {
        P.mineSparkTimer = 0.05;
        const oreKey = vein ? vein.key : null;
        const sparkCol = oreKey ? ORE_TYPES[oreKey].spark : (style === 'plasma' ? 0xff9ae0 : 0xffd2a0);
        world.spawnSparks(hitPoint, sparkCol, 5, 3.5, world.miningNormal);
        if (Math.random() < 0.16) world.spawnDust(hitPoint, 1, oreKey ? ORE_TYPES[oreKey].chunk : 0xb5aea3, world.miningNormal);
      }
      P.toolKick = Math.max(P.toolKick, tool.id === 'plasma' ? 0.05 : 0.035);
      if (settings.shake) P.shake = Math.max(P.shake, tool.id === 'plasma' ? 0.05 : 0.032);
      // One round removes the whole target circle at once.
      P.digTimer -= dt;
      if (P.digTimer <= 0) {
        P.digTimer = tool.round / ts.rate;
        const digRes = world.dig(res.point, ts.radius, ts.depth);
        if (digRes.dugM3 > 0 || Object.keys(digRes.ore).length > 0) hooks.onDig(digRes);
      }
    } else if (tool.kind === 'swarm') {
      miningNow = true;
      P.swarmTimer -= dt;
      if (P.swarmTimer <= 0) {
        P.swarmTimer = tool.interval / ts.rate;
        const vw = toolViews[state.toolIndex];
        vw.muzzle.getWorldPosition(muzzlePos);
        const target = res.point.clone();
        const radius = ts.radius;
        world.launchMissile(muzzlePos, target, (hit) => {
          world.explode(hit, radius, 0xffa040);
          world.pulseMiningRing(hit, radius, 0.3);
          world.spawnDust(hit, 3, 0xb5aea3, world.miningNormal);
          const dr = world.dig(hit, radius, ts.depth);
          if (settings.shake) P.shake = Math.max(P.shake, 0.07);
          if (dr.dugM3 > 0 || Object.keys(dr.ore).length > 0) hooks.onDig(dr);
        });
        audio.launch();
        P.toolKick = 0.14;
        P.launchKick = 1;
      }
    }
    return miningNow;
  };

  const aimFrom = (res) => {
    const vein = res.vein;
    const pct = vein ? Math.max(0, Math.min(1, vein.remaining / vein.total)) : null;
    return {
      name: vein ? vein.name : 'Gestein',
      color: vein ? `#${vein.type.glow.toString(16).padStart(6, '0')}` : '#b3ada3',
      pct, full: false,
    };
  };

  const update = (dt, stats, settings, canControl) => {
    const tool = TOOLS[state.toolIndex];
    const ts = toolStats(tool, stats);
    if (P.swingRest > 0) P.swingRest = Math.max(0, P.swingRest - dt);
    const wantMine = (isMouseDown() || isTouchMining()) && canControl;
    // A fresh press always digs immediately; the drill/beam rest timer only
    // runs while the button is held on rock.
    if (!wantMine) P.digTimer = 0;
    let miningNow = false;
    let aim = null;
    let hoverOnly = false;

    if (wantMine) {
      setAimRay();
      let res = world.raycastTerrain(raycaster.ray.origin, raycaster.ray.direction, ts.range);
      if (!res && state.touchMode) res = assistRay(ts.range);
      if (res) {
        aim = aimFrom(res);
        if (!hooks.canMine()) aim.full = true;
        miningNow = triggerMining(res, tool, ts, res.vein, dt, settings);
      } else {
        P.digTimer = 0;
      }
    }
    // melee swing resolution (continues even if the button was released)
    if (P.swing.active) {
      P.swing.t += dt;
      const s = Math.min(1, P.swing.t / P.swing.dur);
      if (!P.swing.hitDone && s >= P.swing.hitAt) {
        P.swing.hitDone = true;
        // Small rest after every melee hit: the next swing only starts once
        // the tool is ready again.
        P.swingRest = (tool.cooldown || 0) / ts.rate;
        setAimRay();
        let fresh = world.raycastTerrain(raycaster.ray.origin, raycaster.ray.direction, ts.range);
        if (!fresh && state.touchMode) fresh = assistRay(ts.range);
        if (fresh) {
          hitPoint.copy(fresh.point);
          const dr = world.dig(hitPoint, ts.radius, ts.depth);
          const oreKey = fresh.vein ? fresh.vein.key : null;
          const heavy = tool.id === 'sledge';
          world.pulseMiningRing(hitPoint, ts.radius, 0.26);
          world.spawnSparks(hitPoint, oreKey ? ORE_TYPES[oreKey].spark : 0xffd9a8, heavy ? 26 : 16, heavy ? 5.6 : 4.8, world.miningNormal);
          world.spawnDust(hitPoint, heavy ? 4 : 2, oreKey ? ORE_TYPES[oreKey].chunk : 0xb5aea3, world.miningNormal);
          world.explode(hitPoint, heavy ? 0.55 : 0.35, 0xffcf9a);
          audio.rockBreak();
          if (settings.shake) P.shake = Math.max(P.shake, heavy ? 0.11 : 0.075);
          P.hitDip = Math.max(P.hitDip, heavy ? 0.085 : 0.05);
          P.toolKick = Math.max(P.toolKick, 0.07);
          if (dr.dugM3 > 0 || Object.keys(dr.ore).length > 0) hooks.onDig(dr);
        }
      }
      if (s >= 1) P.swing.active = false;
    }
    // Aiming at rock without mining: keep the target ring on the rock face,
    // aligned to its slope, so it replaces the crosshair at all times.
    if (!miningNow && canControl) {
      setAimRay();
      const hov = world.raycastTerrain(raycaster.ray.origin, raycaster.ray.direction, ts.range);
      if (hov) {
        hitPoint.copy(hov.point);
        world.setBeam(false);
        world.setImpact(false);
        world.setMiningRing(true, hitPoint, ts.radius);
        hoverOnly = true;
        if (!aim) { aim = aimFrom(hov); if (!hooks.canMine()) aim.full = true; }
      }
    }
    if (!miningNow) {
      world.setBeam(false);
      world.setImpact(false);
      if (!hoverOnly) world.setMiningRing(false);
    }
    state.miningActive = miningNow;
    state.aimInfo = aim;
    audio.setLoop('mine', miningNow && (tool.kind === 'beam' || tool.kind === 'drill') ? 0.11 : 0);
    return miningNow;
  };

  const reset = () => {
    P.swing.active = false;
    P.swingRest = 0;
    P.swarmTimer = 0;
    P.digTimer = 0;
    world.setBeam(false); world.setImpact(false); world.setMiningRing(false);
  };

  return { update, reset };
}
