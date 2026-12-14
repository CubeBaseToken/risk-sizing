'use strict';

/**
 * Fixed-risk position sizing helpers for linear (USDT-margined) perpetuals.
 * Pure functions, no dependencies, no network access.
 *
 * Educational code. Not financial advice.
 */

const DEFAULTS = Object.freeze({
  fixedBelowEquity: 120, // below this equity, risk a fixed dollar amount
  fixedRiskUsd: 1, //        the fixed amount
  riskPct: 1, //             above the threshold, risk this % of equity
});

function assertPositive(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number`);
  }
}

/**
 * Dollar amount to risk on one trade.
 * Below `fixedBelowEquity` the risk is a fixed amount (never more than the equity itself);
 * above it, `riskPct` percent of equity.
 */
function riskAmount(equity, options = {}) {
  const o = { ...DEFAULTS, ...options };
  assertPositive(equity, 'equity');
  const risk = equity < o.fixedBelowEquity ? o.fixedRiskUsd : (equity * o.riskPct) / 100;
  return Math.min(risk, equity);
}

/**
 * Position size so that a stop-out loses (about) `riskAmount` dollars, costs included.
 *
 * @param {object} p
 * @param {number} p.equity        account equity in USDT
 * @param {number} p.entry         planned entry price
 * @param {number} p.stop          stop-loss price
 * @param {'long'|'short'} [p.side] if given, the stop is validated against the side
 * @param {number} [p.feePct=0]    fee per side, in percent of notional
 * @param {number} [p.slippagePct=0] expected slippage on the stop, in percent of entry
 * @param {object} [p.options]     overrides for DEFAULTS
 */
function positionSize({ equity, entry, stop, side, feePct = 0, slippagePct = 0, options = {} }) {
  assertPositive(equity, 'equity');
  assertPositive(entry, 'entry');
  assertPositive(stop, 'stop');
  if (side === 'long' && stop >= entry) throw new RangeError('for a long, stop must be below entry');
  if (side === 'short' && stop <= entry) throw new RangeError('for a short, stop must be above entry');
  if (stop === entry) throw new RangeError('stop must differ from entry');

  const riskUsd = riskAmount(equity, options);
  const stopDistance = Math.abs(entry - stop);
  const feePerUnit = ((entry + stop) * feePct) / 100; // entry fee + exit fee at the stop
  const slipPerUnit = (entry * slippagePct) / 100;
  const lossPerUnit = stopDistance + feePerUnit + slipPerUnit;

  const qty = riskUsd / lossPerUnit;
  const notional = qty * entry;
  return { riskUsd, qty, notional, lossPerUnit, leverageNeeded: notional / equity };
}

/** Result of a trade in R, where 1R is the distance from entry to stop. */
function rMultiple({ side, entry, stop, exit }) {
  assertPositive(entry, 'entry');
  assertPositive(stop, 'stop');
  assertPositive(exit, 'exit');
  if (side !== 'long' && side !== 'short') throw new RangeError("side must be 'long' or 'short'");
  const dir = side === 'long' ? 1 : -1;
  return ((exit - entry) * dir) / Math.abs(entry - stop);
}

/**
 * Blended R of a trade closed in parts. `legs` = [{ fraction, r }], fractions sum to 1.
 * Example: half closed at +1R and half stopped at break-even -> 0.5.
 */
function blendedR(legs) {
  if (!Array.isArray(legs) || legs.length === 0) throw new RangeError('legs must be a non-empty array');
  const total = legs.reduce((s, l) => s + l.fraction, 0);
  if (Math.abs(total - 1) > 1e-9) throw new RangeError('fractions must sum to 1');
  return legs.reduce((s, l) => s + l.fraction * l.r, 0);
}

/**
 * Equity drawdown, in percent, after `losses` consecutive full-risk losses at `riskPct` percent
 * of current equity per trade (losses compound).
 */
function streakDrawdownPct(riskPct, losses) {
  assertPositive(riskPct, 'riskPct');
  if (!Number.isInteger(losses) || losses < 0) throw new RangeError('losses must be a non-negative integer');
  return (1 - Math.pow(1 - riskPct / 100, losses)) * 100;
}

module.exports = { DEFAULTS, riskAmount, positionSize, rMultiple, blendedR, streakDrawdownPct };
