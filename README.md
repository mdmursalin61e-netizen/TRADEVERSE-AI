# TRADEVERSE AI — Forex Learning Terminal

A mobile-friendly educational Forex paper-trading simulator. Every quote, candle, order, balance and performance figure is generated demo data. It is not connected to a broker or a real market feed and cannot place real trades.

## Run locally

```powershell
npm install
npm run dev
```

## Production build

```powershell
npm run build
npm run preview
```

## Features

- 16 major and minor currency pairs with a local simulated quote stream.
- Incrementally updated candlestick chart with 1m, 5m, 15m, 30m, 1h, 4h and 1D timeframes.
- Bid/ask spread, BUY/LONG and SELL/SHORT paper positions.
- Simplified margin reservation, equity, free margin and floating P/L.
- Manual close, Stop Loss and Take Profit demo triggers.
- Market orders and pending Limit/Stop demo orders.
- Watchlist, CSV trade-history export and account analytics.
- Forex Learning Academy with lesson progress.
- Free $10,000 virtual refill; refills are excluded from demo trading P/L.
- A practice observation timer from 5 seconds to 5 minutes. It only reminds learners to review the chart; it never settles or closes a trade automatically.
- Local browser persistence and migration from the previous demo-account format without resetting the saved balance, open positions, history or refill records.
- Responsive desktop and mobile layouts.
- Future premium-learning roadmap placeholder only; no subscription or payment is active.

## Simulation notes

- Prices are generated locally and are not live quotations.
- Lot, pip-value and margin conventions are educational approximations, not broker calculations.
- Local storage is a single-browser prototype, not a secure multi-user account system.
- Demo results do not predict real-world trading performance.
- No real-money deposits, withdrawals, broker connection or investment recommendations are provided.
