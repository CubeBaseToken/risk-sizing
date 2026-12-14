'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { riskAmount, positionSize, rMultiple, blendedR, streakDrawdownPct } = require('../src');

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test('risk is a fixed amount below the threshold and a percentage above it', () => {
  assert.equal(riskAmount(100), 1);
  assert.equal(riskAmount(119.99), 1);
  near(riskAmount(120), 1.2);
  near(riskAmount(1000), 10);
  near(riskAmount(1000, { riskPct: 2 }), 20);
});

test('risk never exceeds equity', () => {
  assert.equal(riskAmount(0.5), 0.5);
});

test('position size loses about riskUsd at the stop', () => {
  const p = positionSize({ equity: 1000, entry: 100, stop: 95, side: 'long' });
  near(p.riskUsd, 10);
  near(p.qty * 5, 10);
  near(p.notional, 200);
  near(p.leverageNeeded, 0.2);
});

test('costs shrink the position', () => {
  const clean = positionSize({ equity: 1000, entry: 100, stop: 95 });
  const costly = positionSize({ equity: 1000, entry: 100, stop: 95, feePct: 0.06, slippagePct: 0.2 });
  assert.ok(costly.qty < clean.qty);
});

test('stop on the wrong side is rejected', () => {
  assert.throws(() => positionSize({ equity: 1000, entry: 100, stop: 105, side: 'long' }), RangeError);
  assert.throws(() => positionSize({ equity: 1000, entry: 100, stop: 95, side: 'short' }), RangeError);
  assert.throws(() => positionSize({ equity: 1000, entry: 100, stop: 100 }), RangeError);
});

test('rMultiple for long and short', () => {
  near(rMultiple({ side: 'long', entry: 100, stop: 95, exit: 110 }), 2);
  near(rMultiple({ side: 'short', entry: 100, stop: 105, exit: 95 }), 1);
  near(rMultiple({ side: 'long', entry: 100, stop: 95, exit: 95 }), -1);
});

test('blendedR: half at +1R, half at break-even', () => {
  near(blendedR([{ fraction: 0.5, r: 1 }, { fraction: 0.5, r: 0 }]), 0.5);
  assert.throws(() => blendedR([{ fraction: 0.5, r: 1 }]), RangeError);
});

test('streak drawdown compounds', () => {
  near(streakDrawdownPct(1, 1), 1);
  near(streakDrawdownPct(3, 12), (1 - Math.pow(0.97, 12)) * 100);
  assert.ok(streakDrawdownPct(6, 12) > 50);
});
