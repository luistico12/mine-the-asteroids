// Wave pacing. Each wave spawns faster and fields more rock.

export const WAVE_LIMITS = {
  minInterval: 0.35,
  maxFieldSize: 64,
  maxAsteroids: 40,
  maxDrift: 6,
};

export function waveConfig(wave) {
  const n = Math.max(1, Math.floor(Number(wave) || 1));
  const interval = Math.max(WAVE_LIMITS.minInterval, 1.6 * Math.pow(0.88, n - 1));
  const fieldSize = Math.min(WAVE_LIMITS.maxFieldSize, 12 + 4 * n);
  const maxAsteroids = Math.min(WAVE_LIMITS.maxAsteroids, 6 + 2 * n);
  const driftMax = Math.min(WAVE_LIMITS.maxDrift, 3 + 0.35 * (n - 1));
  return {
    wave: n,
    interval,
    fieldSize,
    maxAsteroids,
    spawnRadius: fieldSize * 2,
    driftMin: 2,
    driftMax,
    killsToAdvance: 5 + 2 * (n - 1),
    batch: n > 6 ? 2 : 1,
  };
}

export function nextWave(current, killsThisWave) {
  const config = waveConfig(current);
  if (killsThisWave >= config.killsToAdvance) {
    return { wave: config.wave + 1, killsThisWave: 0, advanced: true };
  }
  return { wave: config.wave, killsThisWave, advanced: false };
}
