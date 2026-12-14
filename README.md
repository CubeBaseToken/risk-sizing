# risk-sizing

Small, dependency-free helpers for **fixed-risk position sizing** and **R-multiples** on USDT-margined perpetual futures.

Most blow-ups don't come from a bad entry. They come from sizing a position without knowing what a stop-out costs. This library answers one question: *if my stop is hit, how much do I lose?*

- Pure functions. No network, no API keys, no dependencies.
- Node.js 18+.

> Educational code. Not financial advice. Trading leveraged derivatives can lose more than you expect.

## Install

```bash
git clone https://github.com/CubeBaseToken/risk-sizing.git
cd risk-sizing
npm test
```

## Usage

```js
const { riskAmount, positionSize, rMultiple, blendedR, streakDrawdownPct } = require('./src');

// 1. How much to risk on one trade
riskAmount(100);   // 1      -> below $120 equity: fixed $1
riskAmount(1000);  // 10     -> above: 1% of equity

// 2. Position size so a stop-out loses about that amount, costs included
positionSize({ equity: 1000, entry: 100, stop: 95, side: 'long', feePct: 0.06, slippagePct: 0.1 });
// { riskUsd, qty, notional, lossPerUnit, leverageNeeded }

// 3. Result of a trade in R (1R = distance from entry to stop)
rMultiple({ side: 'long', entry: 100, stop: 95, exit: 110 }); // 2

// 4. A trade closed in parts: half at +1R, half stopped at break-even
blendedR([{ fraction: 0.5, r: 1 }, { fraction: 0.5, r: 0 }]); // 0.5

// 5. What a losing streak does to the account (losses compound)
streakDrawdownPct(1, 12); // ~11.4%
streakDrawdownPct(3, 12); // ~30.6%
streakDrawdownPct(6, 12); // ~52.4%
```

## The default rule

`DEFAULTS` mirrors the risk rule CubeBase publishes: below $120 of equity, risk a fixed $1 per trade; above that, 1% of equity. All values can be overridden:

```js
riskAmount(1000, { riskPct: 2 });
riskAmount(500, { fixedBelowEquity: 250, fixedRiskUsd: 2 });
```

## Why the streak function matters

A 12-trade losing streak at 1% risk costs about 11% of the account. The same streak at 6% costs more than half. Risk per trade decides how long you survive a bad run.

## Limits

- Assumes the stop fills at the stop price plus the slippage you give it. Gaps and thin order books can fill worse.
- Fees are approximated as a percentage of notional on entry and on the stop exit.
- Does not know exchange contract sizes, tick sizes, minimum notionals or margin rules. Round the result to what your exchange allows.

## License

MIT. See [LICENSE](LICENSE).
