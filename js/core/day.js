import { AIR, CONTRACT } from '../config.js';

export function startDay(day = 1, airSeconds = AIR.daySeconds) {
  return { day, air: airSeconds, usedTool: false };
}

export function airFactor({ jetpack = false, mining = false } = {}) {
  let factor = 1;
  if (jetpack) factor *= AIR.jetDrain;
  if (mining) factor *= AIR.mineDrain;
  return factor;
}

export function drainAir(air, dt, flags = {}) {
  return Math.max(0, air - Math.max(0, dt) * airFactor(flags));
}

export function dayOver(state) {
  return state.air <= 0 || state.enteredLander === true;
}

export function nextDay(day, airSeconds = AIR.daySeconds) {
  return { day: day + 1, air: airSeconds };
}

export function campaignStatus({ removed, target = CONTRACT.targetVolume, day }) {
  if (removed >= target) return { over: true, success: true, reason: 'cleared' };
  if (day > CONTRACT.days) return { over: true, success: false, reason: 'deadline' };
  return { over: false, success: false, reason: null };
}

export function daysLeft(day) {
  return Math.max(0, CONTRACT.days - day + 1);
}

export function airPercent(air, maxAir = AIR.daySeconds) {
  const max = maxAir > 0 ? maxAir : AIR.daySeconds;
  return Math.max(0, Math.min(100, (air / max) * 100));
}

export function airWarning(air, maxAir = AIR.daySeconds) {
  const max = maxAir > 0 ? maxAir : AIR.daySeconds;
  const ratio = air / max;
  if (ratio <= 0.125) return 'danger';
  if (ratio <= 0.3) return 'warn';
  return 'ok';
}
