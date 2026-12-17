export type Pair = { symbol: string; name: string; digits: number; pip: number; base: number; spread: number };
export type Position = {
  id: string; pair: string; side: "BUY" | "SELL"; lots: number;
  entry: number; openedAt: number; stopLoss?: number; takeProfit?: number;
};
export type ClosedTrade = Position & { exit: number; pnl: number; closedAt: number };
export type Candle = { time: number; open: number; high: number; low: number; close: number };
export type Account = {
  balance: number; positions: Position[]; history: ClosedTrade[];
  refills: { id: string; amount: number; at: number }[];
};
