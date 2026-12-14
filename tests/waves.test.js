import test from 'node:test';
import assert from 'node:assert/strict';

import { WAVE_LIMITS, nextWave, waveConfig } from '../js/core/waves.js';

test('waves spawn faster and hold more rock', () => {
  let previous = waveConfig(1);
  for (let wave = 2; wave <= 12; wave += 1) {
    const config = waveConfig(wave);
    assert.ok(config.interval < previous.interval, `wave ${wave} must spawn faster`);
    assert.ok(config.fieldSize >= previous.fieldSize, `wave ${wave} field must grow`);
    assert.ok(config.maxAsteroids >= previous.maxAsteroids);
    previous = config;
  }
});

test('the spawn interval never drops below the floor', () => {
  for (let wave = 1; wave <= 60; wave += 1) {
    const config = waveConfig(wave);
    assert.ok(config.interval >= WAVE_LIMITS.minInterval);
    assert.ok(config.maxAsteroids <= WAVE_LIMITS.maxAsteroids);
    assert.ok(config.fieldSize <= WAVE_LIMITS.maxFieldSize);
    assert.ok(config.driftMax <= WAVE_LIMITS.maxDrift);
  }
});

test('wave one is playable and later waves are denser', () => {
  const first = waveConfig(1);
  assert.equal(first.wave, 1);
  assert.equal(first.interval, 1.6);
  assert.equal(first.fieldSize, 16);
  assert.ok(first.killsToAdvance > 0);

  const tenth = waveConfig(10);
  assert.ok(tenth.maxAsteroids > first.maxAsteroids);
  assert.ok(tenth.killsToAdvance > first.killsToAdvance);
});

test('a wave advances only after enough kills', () => {
  const config = waveConfig(2);
  assert.equal(nextWave(2, config.killsToAdvance - 1).advanced, false);
  const advanced = nextWave(2, config.killsToAdvance);
  assert.equal(advanced.advanced, true);
  assert.equal(advanced.wave, 3);
  assert.equal(advanced.killsThisWave, 0);
});

test('bad wave numbers fall back to wave one', () => {
  assert.equal(waveConfig(0).wave, 1);
  assert.equal(waveConfig(-4).wave, 1);
  assert.equal(waveConfig(Number.NaN).wave, 1);
});
