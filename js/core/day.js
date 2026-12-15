import { AIR, CONTRACT } from '../config.js';

export function startDay(day = 1) {
  return { day, air: AIR.daySeconds, usedTool: false };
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

export function nextDay(day) {
  return { day: day + 1, air: AIR.daySeconds };
}

export function campaignStatus({ removed, target = CONTRACT.targetVolume, day }) {
  if (removed >= target) return { over: true, success: true, reason: 'cleared' };
  if (day > CONTRACT.days) return { over: true, success: false, reason: 'deadline' };
  return { over: false, success: false, reason: null };
}

export function daysLeft(day) {
  return Math.max(0, CONTRACT.days - day + 1);
}

export function airPercent(air) {
  return Math.max(0, Math.min(100, (air / AIR.daySeconds) * 100));
}

export function airWarning(air) {
  if (air <= 5) return 'danger';
  if (air <= 12) return 'warn';
  return 'ok';
}
