import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VANITY_DIMENSIONS,
  DEFAULT_VANITY_CONFIG,
  clampTemperature,
  computeThermalReadout,
  computeExplodedOffsets,
  computeBasinLayoutMetrics,
  isFaucetRunning,
  buildGlbFilename,
  formatBytes,
} from './vanitySpec';

test('vanity layout keeps all 4 basins symmetric with valid clearances and exact floor grounding', () => {
  const metrics = computeBasinLayoutMetrics(VANITY_DIMENSIONS, 0.52);
  assert.equal(metrics.basinCount, 4);
  assert.equal(metrics.isSymmetric, true);
  assert.equal(metrics.countertopStackValid, true);
  assert.ok(metrics.gapBetweenBasins >= 0.1, '4 basins must have crisp visible marble gaps');
  assert.ok(metrics.sideMargin >= 0.18, 'outer basins must stay inside rounded countertop ends');
  assert.equal(metrics.totalHeight, 2.04);
});

test('thermal readout maps cold, warm, and hot temperatures accurately', () => {
  const cold = computeThermalReadout(18);
  assert.equal(cold.label, 'Dingin');
  assert.equal(cold.steamIntensity, 0);
  assert.ok(cold.leverAngleRad > 0.5);

  const warm = computeThermalReadout(34);
  assert.equal(warm.label, 'Hangat');
  assert.equal(warm.steamIntensity, 0);
  assert.ok(Math.abs(warm.leverAngleRad) < 1e-6);

  const hot = computeThermalReadout(50);
  assert.equal(hot.label, 'Panas');
  assert.ok(hot.steamIntensity > 0.5);
  assert.ok(hot.leverAngleRad < -0.5);
});

test('clampTemperature guards out-of-range and non-finite inputs', () => {
  assert.equal(clampTemperature(5), 18);
  assert.equal(clampTemperature(99), 50);
  assert.equal(clampTemperature(Number.NaN), 24);
});

test('exploded offsets stay positive-zero when collapsed and keep mirror forward of wall when expanded', () => {
  const collapsed = computeExplodedOffsets(0);
  assert.equal(collapsed.mirrorY, 0);
  assert.equal(collapsed.mirrorZ, 0);
  assert.equal(collapsed.faucetsY, 0);
  assert.equal(collapsed.plumbingY, 0);

  const expanded = computeExplodedOffsets(1);
  assert.ok(expanded.mirrorZ >= 0, 'mirror must stay in front of studio wall during exploded view');
  assert.ok(expanded.faucetsY > expanded.basinsY);
  assert.ok(expanded.basinsY > expanded.countertopY);
  assert.ok(expanded.countertopY > expanded.cabinetY);
  assert.ok(expanded.cabinetY > expanded.plumbingY);
});

test('faucet sensor selection runs all 4 or individual basins accurately', () => {
  assert.equal(isFaucetRunning(false, 'all', 0), false);
  assert.equal(isFaucetRunning(true, 'all', 0), true);
  assert.equal(isFaucetRunning(true, 'all', 3), true);
  assert.equal(isFaucetRunning(true, 2, 1), false);
  assert.equal(isFaucetRunning(true, 2, 2), true);
});

test('GLB filename and byte formatter reflect 4-basin mockup defaults', () => {
  assert.equal(
    buildGlbFilename(DEFAULT_VANITY_CONFIG),
    'set-4-wastafel-nero-marquina-polished-chrome.glb',
  );
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(15360), '15.0 KB');
  assert.equal(formatBytes(2_621_440), '2.50 MB');
});
