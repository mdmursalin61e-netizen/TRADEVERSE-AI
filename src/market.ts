import type { Candle, Pair } from "./types";

export const PAIRS: Pair[] = [
  { symbol: "EUR/USD", name: "Euro / US Dollar", digits: 5, pip: 0.0001, base: 1.08420, spread: 0.00012 },
  { symbol: "GBP/USD", name: "British Pound / US Dollar", digits: 5, pip: 0.0001, base: 1.27150, spread: 0.00016 },
  { symbol: "USD/JPY", name: "US Dollar / Japanese Yen", digits: 3, pip: 0.01, base: 149.250, spread: 0.015 },
  { symbol: "USD/CHF", name: "US Dollar / Swiss Franc", digits: 5, pip: 0.0001, base: 0.88320, spread: 0.00015 },
  { symbol: "AUD/USD", name: "Australian Dollar / US Dollar", digits: 5, pip: 0.0001, base: 0.65210, spread: 0.00014 },
  { symbol: "USD/CAD", name: "US Dollar / Canadian Dollar", digits: 5, pip: 0.0001, base: 1.36120, spread: 0.00016 },
  { symbol: "NZD/USD", name: "New Zealand Dollar / US Dollar", digits: 5, pip: 0.0001, base: 0.60840, spread: 0.00018 },
  { symbol: "EUR/JPY", name: "Euro / Japanese Yen", digits: 3, pip: 0.01, base: 161.820, spread: 0.020 },
  { symbol: "GBP/JPY", name: "British Pound / Japanese Yen", digits: 3, pip: 0.01, base: 189.750, spread: 0.025 }
];

export function seedCandles(price: number, count = 90): Candle[] {
  const result: Candle[] = [];
  let last = price;
  const now = Math.floor(Date.now() / 60000) * 60;
  for (let i = count; i > 0; i--) {
    const open = last;
    const close = open + (Math.random() - 0.49) * price * 0.00065;
    const high = Math.max(open, close) + Math.random() * price * 0.00018;
    const low = Math.min(open, close) - Math.random() * price * 0.00018;
    result.push({ time: now - i * 60, open, high, low, close });
    last = close;
  }
  return result;
}

export function money(value: number) {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
}

export function formatPrice(value: number, digits: number) {
  return value.toFixed(digits);
}

// Educational contract convention: 1.00 lot = 100,000 base units.
// USD-quoted pairs use $10 per pip per standard lot; JPY/non-USD quote
// pairs use a transparent simplified USD conversion approximation.
export function calculatePnl(side: "BUY" | "SELL", entry: number, current: number, lots: number, pair: Pair) {
  const pips = (side === "BUY" ? current - entry : entry - current) / pair.pip;
  const quoteFactor = pair.symbol.endsWith("/JPY") ? 0.0067 : pair.symbol.endsWith("/CHF") ? 1.13 : pair.symbol.endsWith("/CAD") ? 0.74 : 1;
  return pips * 10 * lots * quoteFactor;
}
