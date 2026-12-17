import type { Candle, Pair, Side } from "./types";

export const PAIRS: Pair[] = [
  { symbol: "EUR/USD", name: "Euro / US Dollar", digits: 5, pip: 0.0001, base: 1.08420, spread: 0.00012, category: "MAJOR" },
  { symbol: "GBP/USD", name: "British Pound / US Dollar", digits: 5, pip: 0.0001, base: 1.27150, spread: 0.00016, category: "MAJOR" },
  { symbol: "USD/JPY", name: "US Dollar / Japanese Yen", digits: 3, pip: 0.01, base: 149.250, spread: 0.015, category: "MAJOR" },
  { symbol: "USD/CHF", name: "US Dollar / Swiss Franc", digits: 5, pip: 0.0001, base: 0.88320, spread: 0.00015, category: "MAJOR" },
  { symbol: "AUD/USD", name: "Australian Dollar / US Dollar", digits: 5, pip: 0.0001, base: 0.65210, spread: 0.00014, category: "MAJOR" },
  { symbol: "USD/CAD", name: "US Dollar / Canadian Dollar", digits: 5, pip: 0.0001, base: 1.36120, spread: 0.00016, category: "MAJOR" },
  { symbol: "NZD/USD", name: "New Zealand Dollar / US Dollar", digits: 5, pip: 0.0001, base: 0.60840, spread: 0.00018, category: "MAJOR" },
  { symbol: "EUR/GBP", name: "Euro / British Pound", digits: 5, pip: 0.0001, base: 0.85310, spread: 0.00016, category: "MINOR" },
  { symbol: "EUR/JPY", name: "Euro / Japanese Yen", digits: 3, pip: 0.01, base: 161.820, spread: 0.020, category: "MINOR" },
  { symbol: "GBP/JPY", name: "British Pound / Japanese Yen", digits: 3, pip: 0.01, base: 189.750, spread: 0.025, category: "MINOR" },
  { symbol: "EUR/CHF", name: "Euro / Swiss Franc", digits: 5, pip: 0.0001, base: 0.95820, spread: 0.00018, category: "MINOR" },
  { symbol: "GBP/CHF", name: "British Pound / Swiss Franc", digits: 5, pip: 0.0001, base: 1.12240, spread: 0.00022, category: "MINOR" },
  { symbol: "AUD/JPY", name: "Australian Dollar / Japanese Yen", digits: 3, pip: 0.01, base: 97.350, spread: 0.022, category: "MINOR" },
  { symbol: "CAD/JPY", name: "Canadian Dollar / Japanese Yen", digits: 3, pip: 0.01, base: 109.650, spread: 0.024, category: "MINOR" },
  { symbol: "CHF/JPY", name: "Swiss Franc / Japanese Yen", digits: 3, pip: 0.01, base: 169.050, spread: 0.025, category: "MINOR" },
  { symbol: "AUD/CAD", name: "Australian Dollar / Canadian Dollar", digits: 5, pip: 0.0001, base: 0.88730, spread: 0.00020, category: "MINOR" }
];

export const TIMEFRAMES = [
  { label: "1m", seconds: 60 },
  { label: "5m", seconds: 300 },
  { label: "15m", seconds: 900 },
  { label: "30m", seconds: 1800 },
  { label: "1h", seconds: 3600 },
  { label: "4h", seconds: 14400 },
  { label: "1D", seconds: 86400 }
] as const;

export function seedCandles(price: number, count = 100, intervalSeconds = 60): Candle[] {
  const result: Candle[] = [];
  let last = price;
  const now = Math.floor(Date.now() / 1000 / intervalSeconds) * intervalSeconds - intervalSeconds;
  for (let i = count; i > 0; i -= 1) {
    const open = last;
    const movement = (Math.random() - 0.5) * price * 0.00075;
    const close = Math.max(price * 0.5, open + movement);
    const wick = price * 0.00012 * Math.random();
    result.push({
      time: now - i * intervalSeconds,
      open,
      high: Math.max(open, close) + wick,
      low: Math.max(price * 0.5, Math.min(open, close) - wick),
      close
    });
    last = close;
  }
  return result;
}

export function money(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
}

export function formatPrice(value: number, digits: number): string {
  return value.toFixed(digits);
}

export function marginForLots(lots: number): number {
  // Fixed educational margin convention; not a broker margin calculation.
  return lots * 1000;
}

function quoteToUsd(quoteCurrency: string, prices: Record<string, number>): number {
  if (quoteCurrency === "USD") return 1;
  if (quoteCurrency === "JPY") return 1 / (prices["USD/JPY"] || 150);
  if (quoteCurrency === "CHF") return 1 / (prices["USD/CHF"] || 0.88);
  if (quoteCurrency === "CAD") return 1 / (prices["USD/CAD"] || 1.36);
  if (quoteCurrency === "GBP") return prices["GBP/USD"] || 1.27;
  if (quoteCurrency === "EUR") return prices["EUR/USD"] || 1.08;
  if (quoteCurrency === "AUD") return prices["AUD/USD"] || 0.65;
  if (quoteCurrency === "NZD") return prices["NZD/USD"] || 0.61;
  return 1;
}

export function calculatePnl(side: Side, entry: number, exit: number, lots: number, pair: Pair, prices: Record<string, number>): number {
  const pips = (side === "BUY" ? exit - entry : entry - exit) / pair.pip;
  const quoteCurrency = pair.symbol.split("/")[1] || "USD";
  const pipValueUsd = 10 * lots * quoteToUsd(quoteCurrency, prices);
  return pips * pipValueUsd;
}

export function closeQuote(side: Side, mid: number, spread: number): number {
  return side === "BUY" ? mid - spread / 2 : mid + spread / 2;
}

export function openQuote(side: Side, mid: number, spread: number): number {
  return side === "BUY" ? mid + spread / 2 : mid - spread / 2;
}

export function pipDistance(a: number, b: number, pair: Pair): number {
  return Math.abs(a - b) / pair.pip;
}
