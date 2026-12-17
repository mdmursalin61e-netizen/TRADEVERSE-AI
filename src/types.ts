export type Pair = {
  symbol: string;
  name: string;
  digits: number;
  pip: number;
  base: number;
  spread: number;
  category: "MAJOR" | "MINOR";
};

export type Side = "BUY" | "SELL";

export type Position = {
  id: string;
  pair: string;
  side: Side;
  lots: number;
  entry: number;
  margin: number;
  openedAt: number;
  stopLoss?: number;
  takeProfit?: number;
};

export type ClosedTrade = Position & {
  exit: number;
  pnl: number;
  closedAt: number;
  closeReason: "MANUAL" | "STOP_LOSS" | "TAKE_PROFIT";
};

export type PendingOrder = {
  id: string;
  pair: string;
  side: Side;
  kind: "LIMIT" | "STOP";
  lots: number;
  triggerPrice: number;
  createdAt: number;
  stopLoss?: number;
  takeProfit?: number;
};

export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type RefillRecord = { id: string; amount: number; at: number };

export type Account = {
  schemaVersion: 2;
  balance: number;
  positions: Position[];
  pendingOrders: PendingOrder[];
  history: ClosedTrade[];
  refills: RefillRecord[];
  watchlist: string[];
  completedLessons: string[];
};
