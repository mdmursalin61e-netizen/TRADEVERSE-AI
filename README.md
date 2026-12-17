# TRADEVERSE AI — Forex Demo Terminal

A local, educational Forex trading simulator. All balances, quotes, orders, and P/L are virtual and simulated. There is no broker connection and no real-money functionality.

## Requirements
- Node.js 20 or newer
- VS Code (recommended)

## Run locally
1. Extract this ZIP.
2. Open the extracted `TRADEVERSE-AI` folder in VS Code.
3. Open Terminal → New Terminal.
4. Run:

```powershell
npm install
npm run dev
```

5. Open the local URL printed by Vite (usually http://localhost:5173).

## Production build

```powershell
npm run build
npm run preview
```

## Included
- Simulated Forex prices for major and selected cross pairs.
- Candlestick chart using TradingView Lightweight Charts.
- BUY / SELL demo positions.
- Floating and realized P/L calculation.
- Position closing.
- Optional Stop Loss / Take Profit checks.
- $10,000 initial virtual balance.
- Unlimited $10,000 virtual refill.
- Local browser persistence.
- Responsive dark trading terminal.

## Important demo notes
- Prices are generated locally and are NOT real market quotes.
- The "DEMO STREAM CONNECTED" status means the local simulation is running.
- The simplified margin and pip-value assumptions are for learning only.
- This project is not connected to a broker and cannot execute real trades.
- Browser localStorage is suitable only for this single-user learning prototype, not secure multi-user accounts.

## Troubleshooting
If dependencies fail to install, use Node.js 20+ and run `npm install` again.
If the chart package reports a version issue, delete `node_modules` and `package-lock.json`, then run `npm install`.
