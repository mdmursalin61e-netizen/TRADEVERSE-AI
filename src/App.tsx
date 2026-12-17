import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, BookOpen, CheckCircle2,
  ChevronRight, Clock3, Download, GraduationCap, History, LayoutDashboard,
  LineChart, LockKeyhole, Menu, RefreshCw, Search, ShieldCheck, Star, Target,
  Wallet, X
} from "lucide-react";
import {
  CandlestickSeries, createChart, type IChartApi, type ISeriesApi, type UTCTimestamp
} from "lightweight-charts";
import {
  PAIRS, TIMEFRAMES, calculatePnl, closeQuote, formatPrice, marginForLots,
  money, openQuote, seedCandles
} from "./market";
import type { Account, Candle, ClosedTrade, Pair, PendingOrder, Position, Side } from "./types";

const STORAGE_KEY = "tradeverse-demo-account-v1";
const STARTING_BALANCE = 10000;
const REFILL_AMOUNT = 10000;
const DEFAULT_WATCHLIST = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD"];
const INITIAL_ACCOUNT: Account = {
  schemaVersion: 2, balance: STARTING_BALANCE, positions: [], pendingOrders: [],
  history: [], refills: [], watchlist: DEFAULT_WATCHLIST, completedLessons: []
};

function loadAccount(): Account {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ACCOUNT;
    const saved = JSON.parse(raw) as Partial<Account> & { balance?: number; positions?: Position[] };
    if (typeof saved.balance !== "number" || !Array.isArray(saved.positions)) return INITIAL_ACCOUNT;
    const oldPositions = saved.positions.filter(Boolean);
    // Previous versions deducted reserved margin from cash. Restore it once during migration.
    const oldMargin = saved.schemaVersion === 2 ? 0 : oldPositions.reduce((sum, item) => sum + marginForLots(Number(item.lots) || 0), 0);
    return {
      schemaVersion: 2,
      balance: Math.max(0, saved.balance + oldMargin),
      positions: oldPositions.map(item => ({ ...item, margin: Number(item.margin) || marginForLots(Number(item.lots) || 0) })),
      pendingOrders: Array.isArray(saved.pendingOrders) ? saved.pendingOrders : [],
      history: Array.isArray(saved.history) ? saved.history as ClosedTrade[] : [],
      refills: Array.isArray(saved.refills) ? saved.refills : [],
      watchlist: Array.isArray(saved.watchlist) ? saved.watchlist : DEFAULT_WATCHLIST,
      completedLessons: Array.isArray(saved.completedLessons) ? saved.completedLessons : []
    };
  } catch {
    return INITIAL_ACCOUNT;
  }
}

function makeId(prefix: string) {
  return prefix + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
}

function ChartPanel({ pair, price, timeframe, onTimeframe }: {
  pair: Pair; price: number; timeframe: string; onTimeframe: (value: string) => void;
}) {
  const container = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const candleRef = useRef<Candle | null>(null);
  const seconds = TIMEFRAMES.find(item => item.label === timeframe)?.seconds ?? 60;

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const chart = createChart(node, {
      width: Math.max(node.clientWidth, 280),
      height: window.innerWidth < 700 ? 300 : 370,
      layout: { background: { color: "#0c1626" }, textColor: "#9ba9bd", attributionLogo: false },
      grid: { vertLines: { color: "#19283b" }, horzLines: { color: "#19283b" } },
      rightPriceScale: { borderColor: "#26354b", scaleMargins: { top: 0.12, bottom: 0.12 } },
      timeScale: { borderColor: "#26354b", timeVisible: true, secondsVisible: false, rightOffset: 6 },
      crosshair: { mode: 1 },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true }
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#19bf91", downColor: "#ef6673", borderUpColor: "#19bf91",
      borderDownColor: "#ef6673", wickUpColor: "#19bf91", wickDownColor: "#ef6673"
    });
    const data = seedCandles(price, 110, seconds);
    series.setData(data.map(item => ({ ...item, time: item.time as UTCTimestamp })));
    candleRef.current = data[data.length - 1] ?? null;
    chart.timeScale().fitContent();
    chartRef.current = chart;
    seriesRef.current = series;
    const observer = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width;
      if (width && chartRef.current) chartRef.current.applyOptions({ width });
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      candleRef.current = null;
    };
  }, [pair.symbol, timeframe]);

  useEffect(() => {
    const series = seriesRef.current;
    const previous = candleRef.current;
    if (!series || !previous) return;
    const bucket = Math.floor(Date.now() / 1000 / seconds) * seconds;
    const next: Candle = bucket > previous.time
      ? { time: bucket, open: previous.close, high: Math.max(previous.close, price), low: Math.min(previous.close, price), close: price }
      : { ...previous, high: Math.max(previous.high, price), low: Math.min(previous.low, price), close: price };
    candleRef.current = next;
    series.update({ ...next, time: next.time as UTCTimestamp });
  }, [price, seconds]);

  return <section className="panel chart-panel">
    <div className="panel-heading chart-heading">
      <div><div className="eyebrow">SIMULATED MARKET · {pair.name}</div><h2>{pair.symbol}</h2></div>
      <div className="chart-price"><strong>{formatPrice(price, pair.digits)}</strong><span className="up-text">● DEMO PRICE FEED</span></div>
    </div>
    <div className="chart-toolbar">
      <div className="timeframes">{TIMEFRAMES.map(item =>
        <button key={item.label} className={timeframe === item.label ? "selected" : ""} onClick={() => onTimeframe(item.label)}>{item.label}</button>
      )}</div>
      <span className="chart-hint">Scroll to zoom · Drag to move</span>
    </div>
    <div ref={container} className="chart" />
    <div className="chart-foot"><span><i className="dot green-dot"/> Bullish candle</span><span><i className="dot red-dot"/> Bearish candle</span><span>Generated demo data only</span></div>
  </section>;
}

const LESSONS = [
  { id: "pairs", title: "Currency pairs", level: "Beginner", time: "5 min", summary: "Base currency, quote currency, majors and minors.", body: "A currency pair compares one currency with another. In EUR/USD, EUR is the base currency and USD is the quote currency. A quote of 1.08420 means one euro is represented by 1.08420 US dollars in this simulated example." },
  { id: "bidask", title: "Bid, ask and spread", level: "Beginner", time: "6 min", summary: "Understand two-way quotes and transaction spread.", body: "Bid is the quoted price to sell and ask is the quoted price to buy. The difference is called the spread. This simulator shows a demo spread so learners can see why entry and exit prices may differ." },
  { id: "pips", title: "Pips and pip value", level: "Beginner", time: "7 min", summary: "Read price movements and learn pip calculations.", body: "A pip is a conventional unit for describing price movement. Many non-JPY pairs use 0.0001 and many JPY pairs use 0.01. The cash value of a pip depends on position size and quote-currency conversion." },
  { id: "lots", title: "Lots and position size", level: "Beginner", time: "8 min", summary: "Explore standard, mini and micro lot conventions.", body: "A standard Forex lot is commonly described as 100,000 base-currency units. Smaller lot sizes represent smaller notional positions. The margin and P/L values here are simplified educational estimates, not broker calculations." },
  { id: "longshort", title: "Long and short positions", level: "Beginner", time: "6 min", summary: "See how BUY and SELL positions react to price changes.", body: "A long (BUY) position generally gains value when its quoted price rises and loses value when it falls. A short (SELL) position generally behaves in the opposite direction. Closing a position realizes the simulated result." },
  { id: "margin", title: "Margin and free margin", level: "Intermediate", time: "9 min", summary: "Understand balance, equity and reserved margin.", body: "Balance is the account ledger after closed results. Equity adds floating P/L. Used margin is a simplified amount reserved for open practice positions. Free margin is equity minus used margin." },
  { id: "risk", title: "Stop loss and take profit", level: "Intermediate", time: "8 min", summary: "Practice defining risk boundaries before opening a trade.", body: "A stop loss is intended to close a position after an adverse price level is reached. A take profit is intended to close after a favorable level is reached. This simulator uses simplified fills and does not model real-market slippage." },
  { id: "candles", title: "Reading candlesticks", level: "Intermediate", time: "10 min", summary: "Explore open, high, low, close and chart timeframes.", body: "Each candlestick summarizes four prices over a time interval: open, high, low and close. Green candles usually mean close above open; red candles usually mean close below open. All chart data here is generated." },
  { id: "orders", title: "Market and pending orders", level: "Intermediate", time: "8 min", summary: "Compare immediate orders with price-triggered orders.", body: "A market order is simulated for immediate execution at the current bid or ask. A pending limit or stop order waits for its configured simulated price condition. No order is sent to an external broker." },
  { id: "discipline", title: "Trading discipline", level: "Intermediate", time: "7 min", summary: "Build a repeatable process for reviewing decisions.", body: "A practice journal can record why a position was opened, what the chart showed and what was learned after closing it. Demo results do not predict real-world trading performance." }
];

export default function App() {
  const [account, setAccount] = useState<Account>(loadAccount);
  const [prices, setPrices] = useState<Record<string, number>>(() => Object.fromEntries(PAIRS.map(pair => [pair.symbol, pair.base])));
  const [selected, setSelected] = useState(PAIRS[0].symbol);
  const [timeframe, setTimeframe] = useState("1m");
  const [view, setView] = useState<"terminal" | "learn" | "analytics" | "history" | "wallet">("terminal");
  const [side, setSide] = useState<Side>("BUY");
  const [orderType, setOrderType] = useState<"MARKET" | "LIMIT" | "STOP">("MARKET");
  const [lots, setLots] = useState("0.10");
  const [trigger, setTrigger] = useState("");
  const [sl, setSl] = useState("");
  const [tp, setTp] = useState("");
  const [filter, setFilter] = useState<"ALL" | "MAJOR" | "MINOR" | "WATCHLIST">("ALL");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"OPEN" | "PENDING" | "HISTORY">("OPEN");
  const [expandedLesson, setExpandedLesson] = useState<string | null>("pairs");
  const [duration, setDuration] = useState(60);
  const [remaining, setRemaining] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const pair = PAIRS.find(item => item.symbol === selected) ?? PAIRS[0];
  const price = prices[selected] ?? pair.base;
  const bid = price - pair.spread / 2;
  const ask = price + pair.spread / 2;
  const usedMargin = account.positions.reduce((sum, position) => sum + position.margin, 0);
  const floating = account.positions.reduce((sum, position) => {
    const p = PAIRS.find(item => item.symbol === position.pair);
    if (!p) return sum;
    const mid = prices[position.pair] ?? p.base;
    return sum + calculatePnl(position.side, position.entry, closeQuote(position.side, mid, p.spread), position.lots, p, prices);
  }, 0);
  const equity = account.balance + floating;
  const freeMargin = equity - usedMargin;
  const refillTotal = account.refills.reduce((sum, record) => sum + record.amount, 0);
  const netDemoPnl = equity - STARTING_BALANCE - refillTotal;
  const closedPnl = account.history.reduce((sum, trade) => sum + trade.pnl, 0);
  const winCount = account.history.filter(trade => trade.pnl > 0).length;
  const winRate = account.history.length ? winCount / account.history.length * 100 : 0;
  const selectedPositions = account.positions.filter(position => position.pair === selected);
  const visiblePairs = PAIRS.filter(item => {
    const textMatch = item.symbol.toLowerCase().includes(search.toLowerCase()) || item.name.toLowerCase().includes(search.toLowerCase());
    const filterMatch = filter === "ALL" || item.category === filter || (filter === "WATCHLIST" && account.watchlist.includes(item.symbol));
    return textMatch && filterMatch;
  });

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(account)); }, [account]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPrices(previous => {
        const next = { ...previous };
        for (const item of PAIRS) {
          const last = previous[item.symbol] ?? item.base;
          const meanReversion = (item.base - last) * 0.000035;
          const gentleWave = Math.sin(Date.now() / 31000 + item.base * 5) * item.base * 0.000006;
          const noise = (Math.random() - 0.5) * item.base * 0.000035;
          next[item.symbol] = Math.max(item.base * 0.985, Math.min(item.base * 1.015, last + meanReversion + gentleWave + noise));
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Pending orders fill only when their price trigger is reached by the simulated quote.
  useEffect(() => {
    setAccount(previous => {
      if (!previous.pendingOrders.length) return previous;
      const floatingNow = previous.positions.reduce((sum, position) => {
        const p = PAIRS.find(item => item.symbol === position.pair);
        if (!p) return sum;
        const mid = prices[position.pair] ?? p.base;
        return sum + calculatePnl(position.side, position.entry, closeQuote(position.side, mid, p.spread), position.lots, p, prices);
      }, 0);
      let available = previous.balance + floatingNow - previous.positions.reduce((sum, position) => sum + position.margin, 0);
      const pending: PendingOrder[] = [];
      const filled: Position[] = [];
      for (const order of previous.pendingOrders) {
        const p = PAIRS.find(item => item.symbol === order.pair);
        if (!p) continue;
        const mid = prices[order.pair] ?? p.base;
        const crossed = order.kind === "LIMIT"
          ? (order.side === "BUY" ? mid <= order.triggerPrice : mid >= order.triggerPrice)
          : (order.side === "BUY" ? mid >= order.triggerPrice : mid <= order.triggerPrice);
        const margin = marginForLots(order.lots);
        if (crossed && available >= margin) {
          filled.push({
            id: makeId("POS"), pair: order.pair, side: order.side, lots: order.lots,
            entry: openQuote(order.side, mid, p.spread), margin, openedAt: Date.now(),
            ...(order.stopLoss !== undefined ? { stopLoss: order.stopLoss } : {}),
            ...(order.takeProfit !== undefined ? { takeProfit: order.takeProfit } : {})
          });
          available -= margin;
        } else pending.push(order);
      }
      return filled.length ? { ...previous, pendingOrders: pending, positions: [...filled, ...previous.positions] } : previous;
    });
  }, [prices]);

  // Stop loss / take profit close a paper position and realize its P/L once.
  useEffect(() => {
    setAccount(previous => {
      if (!previous.positions.length) return previous;
      const remainingPositions: Position[] = [];
      const closed: ClosedTrade[] = [];
      for (const position of previous.positions) {
        const p = PAIRS.find(item => item.symbol === position.pair);
        if (!p) { remainingPositions.push(position); continue; }
        const mid = prices[position.pair] ?? p.base;
        const hitStop = position.stopLoss !== undefined && (position.side === "BUY" ? mid <= position.stopLoss : mid >= position.stopLoss);
        const hitTarget = position.takeProfit !== undefined && (position.side === "BUY" ? mid >= position.takeProfit : mid <= position.takeProfit);
        if (!hitStop && !hitTarget) { remainingPositions.push(position); continue; }
        const exit = closeQuote(position.side, mid, p.spread);
        const pnl = calculatePnl(position.side, position.entry, exit, position.lots, p, prices);
        closed.push({ ...position, exit, pnl, closedAt: Date.now(), closeReason: hitStop ? "STOP_LOSS" : "TAKE_PROFIT" });
      }
      if (!closed.length) return previous;
      return {
        ...previous,
        balance: previous.balance + closed.reduce((sum, trade) => sum + trade.pnl, 0),
        positions: remainingPositions,
        history: [...closed, ...previous.history]
      };
    });
  }, [prices]);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setRemaining(value => {
      if (value <= 1) {
        setNotice("Practice timer finished. Review your chart and open positions; no trade was automatically closed.");
        return 0;
      }
      return value - 1;
    }), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(current => current === message ? "" : current), 4200);
  };

  const refill = () => {
    setAccount(previous => ({
      ...previous,
      balance: previous.balance + REFILL_AMOUNT,
      refills: [{ id: makeId("REFILL"), amount: REFILL_AMOUNT, at: Date.now() }, ...previous.refills]
    }));
    notify("$10,000 virtual demo funds added. Your positions and history were preserved.");
  };

  const toggleWatch = (symbol: string) => {
    setAccount(previous => ({
      ...previous,
      watchlist: previous.watchlist.includes(symbol)
        ? previous.watchlist.filter(item => item !== symbol)
        : [...previous.watchlist, symbol]
    }));
  };

  const executeOrder = () => {
    const size = Number(lots);
    if (!Number.isFinite(size) || size < 0.01 || size > 5) { notify("Choose a demo lot size between 0.01 and 5.00."); return; }
    const entry = openQuote(side, price, pair.spread);
    const margin = marginForLots(size);
    if (orderType === "MARKET" && freeMargin < margin) { notify("Not enough free demo margin. Reduce lot size or use the free refill."); return; }
    const stop = sl.trim() ? Number(sl) : undefined;
    const target = tp.trim() ? Number(tp) : undefined;
    if (sl.trim() && (!Number.isFinite(stop) || stop! <= 0)) { notify("Enter a valid Stop Loss price."); return; }
    if (tp.trim() && (!Number.isFinite(target) || target! <= 0)) { notify("Enter a valid Take Profit price."); return; }
    if (stop !== undefined && (side === "BUY" ? stop >= entry : stop <= entry)) { notify(side === "BUY" ? "For BUY, Stop Loss must be below entry." : "For SELL, Stop Loss must be above entry."); return; }
    if (target !== undefined && (side === "BUY" ? target <= entry : target >= entry)) { notify(side === "BUY" ? "For BUY, Take Profit must be above entry." : "For SELL, Take Profit must be below entry."); return; }

    if (orderType === "MARKET") {
      const position: Position = {
        id: makeId("POS"), pair: pair.symbol, side, lots: size, entry, margin,
        openedAt: Date.now(),
        ...(stop !== undefined ? { stopLoss: stop } : {}),
        ...(target !== undefined ? { takeProfit: target } : {})
      };
      setAccount(previous => ({ ...previous, positions: [position, ...previous.positions] }));
      setTab("OPEN");
      notify(side + " " + size.toFixed(2) + " lot " + pair.symbol + " demo position opened. Margin is reserved, not spent.");
      return;
    }

    const level = Number(trigger);
    if (!Number.isFinite(level) || level <= 0) { notify("Enter a valid pending-order trigger price."); return; }
    const validLimit = orderType === "LIMIT" && (side === "BUY" ? level < price : level > price);
    const validStop = orderType === "STOP" && (side === "BUY" ? level > price : level < price);
    if (!validLimit && !validStop) {
      notify(orderType === "LIMIT" ? "BUY LIMIT must be below market; SELL LIMIT must be above market." : "BUY STOP must be above market; SELL STOP must be below market.");
      return;
    }
    const pending: PendingOrder = {
      id: makeId("PEND"), pair: pair.symbol, side, kind: orderType, lots: size,
      triggerPrice: level, createdAt: Date.now(),
      ...(stop !== undefined ? { stopLoss: stop } : {}),
      ...(target !== undefined ? { takeProfit: target } : {})
    };
    setAccount(previous => ({ ...previous, pendingOrders: [pending, ...previous.pendingOrders] }));
    setTab("PENDING");
    notify(side + " " + orderType + " pending demo order placed for " + pair.symbol + ".");
  };

  const closePosition = (position: Position, reason: ClosedTrade["closeReason"] = "MANUAL") => {
    const p = PAIRS.find(item => item.symbol === position.pair);
    if (!p) return;
    const mid = prices[position.pair] ?? p.base;
    const exit = closeQuote(position.side, mid, p.spread);
    const pnl = calculatePnl(position.side, position.entry, exit, position.lots, p, prices);
    const closed: ClosedTrade = { ...position, exit, pnl, closedAt: Date.now(), closeReason: reason };
    setAccount(previous => ({
      ...previous,
      balance: previous.balance + pnl,
      positions: previous.positions.filter(item => item.id !== position.id),
      history: [closed, ...previous.history]
    }));
    notify("Position closed. Realized demo P/L: " + money(pnl) + ".");
  };

  const cancelPending = (id: string) => {
    setAccount(previous => ({ ...previous, pendingOrders: previous.pendingOrders.filter(item => item.id !== id) }));
    notify("Pending demo order cancelled.");
  };

  const markLessonDone = (id: string) => {
    setAccount(previous => ({
      ...previous,
      completedLessons: previous.completedLessons.includes(id) ? previous.completedLessons : [...previous.completedLessons, id]
    }));
  };

  const exportHistory = () => {
    if (!account.history.length) { notify("There are no closed trades to export yet."); return; }
    const rows = [
      ["Pair", "Side", "Lots", "Entry", "Exit", "P/L USD", "Opened At", "Closed At", "Close Reason"],
      ...account.history.map(item => [item.pair, item.side, item.lots, item.entry, item.exit, item.pnl, new Date(item.openedAt).toISOString(), new Date(item.closedAt).toISOString(), item.closeReason])
    ];
    const csv = rows.map(row => row.map(value => "\"" + String(value).replace(/"/g, "\"\"") + "\"").join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "tradeverse-demo-history.csv"; link.click(); URL.revokeObjectURL(url);
  };

  const navItems = [
    { id: "terminal" as const, label: "Trading Terminal", short: "Trade", icon: LayoutDashboard },
    { id: "learn" as const, label: "Learning Academy", short: "Learn", icon: GraduationCap },
    { id: "analytics" as const, label: "Performance", short: "Stats", icon: BarChart3 },
    { id: "history" as const, label: "Trade History", short: "History", icon: History },
    { id: "wallet" as const, label: "Demo Wallet", short: "Wallet", icon: Wallet }
  ];
  const durationLabel = (value: number) => value < 60 ? value + " seconds" : (value / 60) + " minute" + (value === 60 ? "" : "s");

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><LineChart size={22}/></div><div><b>TRADEVERSE <span>AI</span></b><small>FOREX LEARNING TERMINAL</small></div></div>
      <div className="top-status"><span className="status-pill"><i className="dot green-dot"/> DEMO FEED RUNNING</span><span className="demo-label"><ShieldCheck size={14}/> VIRTUAL FUNDS ONLY</span></div>
      <button className="refill-top" onClick={refill}><RefreshCw size={15}/> FREE REFILL $10K</button>
      <button className="mobile-menu-button" onClick={() => setMenuOpen(value => !value)} aria-label="Open navigation"><Menu size={20}/></button>
    </header>

    <div className="disclaimer"><ShieldCheck size={15}/> EDUCATIONAL SIMULATOR · All prices and orders are generated demo data. No real-market feed, broker connection, deposits or withdrawals.</div>
    <nav className={"main-nav " + (menuOpen ? "nav-open" : "")}>
      {navItems.map(item => {
        const Icon = item.icon;
        return <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => { setView(item.id); setMenuOpen(false); }}><Icon size={16}/>{item.label}</button>;
      })}
    </nav>

    <section className="account-grid">
      <div className="metric-card"><span>ACCOUNT BALANCE</span><strong>{money(account.balance)}</strong><small>After realized demo results</small></div>
      <div className="metric-card"><span>EQUITY</span><strong>{money(equity)}</strong><small>Balance + floating P/L</small></div>
      <div className="metric-card"><span>FLOATING P/L</span><strong className={floating >= 0 ? "up-text" : "down-text"}>{floating >= 0 ? "+" : ""}{money(floating)}</strong><small>Unrealized demo result</small></div>
      <div className="metric-card"><span>FREE MARGIN</span><strong>{money(freeMargin)}</strong><small>Used margin: {money(usedMargin)}</small></div>
    </section>

    {view === "terminal" && <div className="workspace">
      <aside className="panel market-panel">
        <div className="panel-heading"><div><div className="eyebrow">CURRENCY MARKETS</div><h3>Market Watch</h3></div><Activity size={18}/></div>
        <label className="searchbox"><Search size={15}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search currency pairs"/></label>
        <div className="market-filters">{(["ALL", "MAJOR", "MINOR", "WATCHLIST"] as const).map(value => <button key={value} className={filter === value ? "selected" : ""} onClick={() => setFilter(value)}>{value === "WATCHLIST" ? "★ WATCH" : value}</button>)}</div>
        <div className="market-list">
          {visiblePairs.map(item => {
            const current = prices[item.symbol] ?? item.base;
            const change = (current / item.base - 1) * 100;
            const favorite = account.watchlist.includes(item.symbol);
            return <div className={"market-row " + (selected === item.symbol ? "active" : "")} key={item.symbol}>
              <button className="pair-select" onClick={() => setSelected(item.symbol)}>
                <span className="pair-name"><b>{item.symbol}</b><small>{item.name}</small></span>
                <span className="pair-price"><b>{formatPrice(current, item.digits)}</b><small className={change >= 0 ? "up-text" : "down-text"}>{change >= 0 ? "+" : ""}{change.toFixed(3)}%</small></span>
              </button>
              <button className={"watch-star " + (favorite ? "favorited" : "")} onClick={() => toggleWatch(item.symbol)} aria-label="Toggle watchlist"><Star size={13} fill={favorite ? "currentColor" : "none"}/></button>
            </div>;
          })}
          {!visiblePairs.length && <div className="empty compact-empty">No matching currency pairs.</div>}
        </div>
        <div className="market-foot">16 currency pairs · updates every second · simulated</div>
      </aside>

      <div className="center-column">
        <ChartPanel pair={pair} price={price} timeframe={timeframe} onTimeframe={setTimeframe}/>
        <section className="panel position-panel">
          <div className="panel-heading"><div><div className="eyebrow">TRADE MANAGEMENT</div><h3>Orders & Positions</h3></div>
            <div className="tabs">
              <button className={tab === "OPEN" ? "selected" : ""} onClick={() => setTab("OPEN")}>Open ({account.positions.length})</button>
              <button className={tab === "PENDING" ? "selected" : ""} onClick={() => setTab("PENDING")}>Pending ({account.pendingOrders.length})</button>
              <button className={tab === "HISTORY" ? "selected" : ""} onClick={() => setTab("HISTORY")}>History ({account.history.length})</button>
            </div>
          </div>
          {tab === "OPEN" && (account.positions.length === 0
            ? <div className="empty"><Activity size={24}/><b>No open positions</b><span>Select a pair and place a simulated BUY or SELL order.</span></div>
            : <div className="table-wrap"><table><thead><tr><th>PAIR</th><th>TYPE</th><th>LOTS</th><th>ENTRY</th><th>CURRENT</th><th>FLOATING P/L</th><th>MARGIN</th><th>ACTION</th></tr></thead><tbody>
              {account.positions.map(position => {
                const p = PAIRS.find(item => item.symbol === position.pair)!;
                const current = prices[position.pair] ?? p.base;
                const pnl = calculatePnl(position.side, position.entry, closeQuote(position.side, current, p.spread), position.lots, p, prices);
                return <tr key={position.id}><td><b>{position.pair}</b></td><td><span className={position.side === "BUY" ? "tag-buy" : "tag-sell"}>{position.side}</span></td><td>{position.lots.toFixed(2)}</td><td>{formatPrice(position.entry, p.digits)}</td><td>{formatPrice(current, p.digits)}</td><td className={pnl >= 0 ? "up-text" : "down-text"}>{money(pnl)}</td><td>{money(position.margin)}</td><td><button className="close-btn" onClick={() => closePosition(position)}>Close</button></td></tr>;
              })}
            </tbody></table></div>)}
          {tab === "PENDING" && (account.pendingOrders.length === 0
            ? <div className="empty"><Clock3 size={24}/><b>No pending orders</b><span>Limit and stop orders wait for their simulated price trigger.</span></div>
            : <div className="table-wrap"><table><thead><tr><th>PAIR</th><th>ORDER</th><th>LOTS</th><th>TRIGGER</th><th>CREATED</th><th>ACTION</th></tr></thead><tbody>
              {account.pendingOrders.map(order => {
                const p = PAIRS.find(item => item.symbol === order.pair)!;
                return <tr key={order.id}><td><b>{order.pair}</b></td><td>{order.side} {order.kind}</td><td>{order.lots.toFixed(2)}</td><td>{formatPrice(order.triggerPrice, p.digits)}</td><td>{new Date(order.createdAt).toLocaleTimeString()}</td><td><button className="close-btn" onClick={() => cancelPending(order.id)}>Cancel</button></td></tr>;
              })}
            </tbody></table></div>)}
          {tab === "HISTORY" && (account.history.length === 0
            ? <div className="empty"><History size={24}/><b>No completed trades yet</b><span>Closed demo positions will appear here.</span></div>
            : <div className="table-wrap"><table><thead><tr><th>PAIR</th><th>TYPE</th><th>LOTS</th><th>ENTRY</th><th>EXIT</th><th>REALIZED P/L</th><th>REASON</th></tr></thead><tbody>
              {account.history.slice(0, 60).map(trade => {
                const p = PAIRS.find(item => item.symbol === trade.pair)!;
                return <tr key={trade.id}><td><b>{trade.pair}</b></td><td>{trade.side}</td><td>{trade.lots.toFixed(2)}</td><td>{formatPrice(trade.entry, p.digits)}</td><td>{formatPrice(trade.exit, p.digits)}</td><td className={trade.pnl >= 0 ? "up-text" : "down-text"}>{money(trade.pnl)}</td><td>{trade.closeReason.replace("_", " ")}</td></tr>;
              })}
            </tbody></table></div>)}
        </section>
      </div>

      <aside className="panel order-panel">
        <div className="panel-heading"><div><div className="eyebrow">ORDER TICKET</div><h3>New Demo Trade</h3></div><Target size={18}/></div>
        <div className="selected-pair"><div><b>{pair.symbol}</b><small>{pair.name}</small></div><strong>{formatPrice(price, pair.digits)}</strong></div>
        <div className="quote-grid"><div><small>BID</small><b className="down-text">{formatPrice(bid, pair.digits)}</b></div><div><small>ASK</small><b className="up-text">{formatPrice(ask, pair.digits)}</b></div><div><small>SPREAD</small><b>{(pair.spread / pair.pip).toFixed(1)} pips</b></div></div>
        <div className="side-toggle"><button className={side === "BUY" ? "buy-active" : ""} onClick={() => setSide("BUY")}><ArrowUpRight size={18}/> BUY / LONG</button><button className={side === "SELL" ? "sell-active" : ""} onClick={() => setSide("SELL")}><ArrowDownRight size={18}/> SELL / SHORT</button></div>
        <label className="field-label">ORDER TYPE</label>
        <select className="field" value={orderType} onChange={event => setOrderType(event.target.value as "MARKET" | "LIMIT" | "STOP")}><option value="MARKET">Market Order</option><option value="LIMIT">Pending Limit Order</option><option value="STOP">Pending Stop Order</option></select>
        <label className="field-label">POSITION SIZE (LOTS)</label>
        <input className="field" type="number" min="0.01" max="5" step="0.01" value={lots} onChange={event => setLots(event.target.value)}/>
        <div className="lot-presets">{["0.01", "0.05", "0.10", "0.50", "1.00"].map(value => <button key={value} className={lots === value ? "chosen" : ""} onClick={() => setLots(value)}>{value}</button>)}</div>
        {orderType !== "MARKET" && <><label className="field-label">TRIGGER PRICE</label><input className="field" type="number" value={trigger} onChange={event => setTrigger(event.target.value)} placeholder={formatPrice(price, pair.digits)}/></>}
        <label className="field-label">STOP LOSS (OPTIONAL)</label><input className="field" type="number" value={sl} onChange={event => setSl(event.target.value)} placeholder="Price level"/>
        <label className="field-label">TAKE PROFIT (OPTIONAL)</label><input className="field" type="number" value={tp} onChange={event => setTp(event.target.value)} placeholder="Price level"/>
        <div className="order-summary"><div><span>Estimated margin</span><b>{money(marginForLots(Number(lots) || 0))}</b></div><div><span>Free margin</span><b>{money(freeMargin)}</b></div><div><span>Order side</span><b className={side === "BUY" ? "up-text" : "down-text"}>{side}</b></div></div>
        <button className={"execute-btn " + (side === "BUY" ? "execute-buy" : "execute-sell")} onClick={executeOrder}>{side === "BUY" ? <ArrowUpRight size={18}/> : <ArrowDownRight size={18}/>} {orderType === "MARKET" ? "EXECUTE DEMO " + side : "PLACE " + side + " " + orderType}</button>
        <div className="order-note">Educational margin model: $1,000 per lot. Reserved margin is released when a position closes. This is not a broker calculation.</div>
        <div className="practice-box">
          <div className="practice-title"><Clock3 size={15}/> Practice observation timer</div>
          <p>Use a short reminder to review the chart. It never opens, closes or settles a trade automatically.</p>
          <div className="practice-controls">
            <select className="field" value={duration} onChange={event => setDuration(Number(event.target.value))} disabled={remaining > 0}>
              {[5,10,15,30,60,120,180,300].map(value => <option key={value} value={value}>{value < 60 ? value + " seconds" : (value / 60) + " minute" + (value === 60 ? "" : "s")}</option>)}
            </select>
            <button className="timer-button" onClick={() => setRemaining(remaining > 0 ? 0 : duration)}>{remaining > 0 ? "Stop" : "Start"}</button>
          </div>
          {remaining > 0 && <div className="timer-count">{String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")} remaining</div>}
        </div>
      </aside>
    </div>}

    {view === "learn" && <section className="content-view">
      <div className="page-heading"><div><div className="eyebrow">BUILD YOUR KNOWLEDGE</div><h1>Forex Learning Academy</h1><p>Practical beginner lessons. All examples use simulated market data.</p></div><div className="progress-card"><GraduationCap size={20}/><strong>{account.completedLessons.length}/{LESSONS.length}</strong><small>Lessons completed</small></div></div>
      <div className="course-progress"><div style={{ width: (account.completedLessons.length / LESSONS.length * 100) + "%" }}/></div>
      <div className="lesson-grid">{LESSONS.map((lesson, index) => {
        const done = account.completedLessons.includes(lesson.id);
        return <article className={"lesson-card " + (expandedLesson === lesson.id ? "expanded" : "")} key={lesson.id}>
          <div className="lesson-top"><span className="lesson-number">{String(index + 1).padStart(2, "0")}</span><span className="lesson-level">{lesson.level}</span>{done && <CheckCircle2 size={16} className="up-text"/>}</div>
          <h3>{lesson.title}</h3><p>{lesson.summary}</p><div className="lesson-duration"><Clock3 size={13}/>{lesson.time}</div>
          {expandedLesson === lesson.id && <div className="lesson-detail"><p>{lesson.body}</p><button className="complete-button" onClick={() => markLessonDone(lesson.id)}>{done ? "Completed" : "Mark lesson complete"} <CheckCircle2 size={15}/></button></div>}
          <button className="lesson-open" onClick={() => setExpandedLesson(expandedLesson === lesson.id ? null : lesson.id)}>{expandedLesson === lesson.id ? "Close lesson" : "Open lesson"}<ChevronRight size={15}/></button>
        </article>;
      })}</div>
      <div className="premium-roadmap"><div className="premium-icon"><LockKeyhole size={20}/></div><div><span className="eyebrow">FUTURE ROADMAP · NOT FOR SALE YET</span><h3>Premium Learning Track</h3><p>Advanced guided lessons, structured study plans, deeper chart studies and a personal journal are planned. No subscription or payment is active in this demo.</p></div><span className="coming-soon">COMING LATER</span></div>
    </section>}

    {view === "analytics" && <section className="content-view">
      <div className="page-heading"><div><div className="eyebrow">YOUR PRACTICE SUMMARY</div><h1>Performance Analytics</h1><p>Review completed simulated trades. Demo performance does not predict real-market results.</p></div><div className="progress-card"><BarChart3 size={20}/><strong>{account.history.length}</strong><small>Closed demo trades</small></div></div>
      <div className="analytics-grid">
        <div className="metric-card"><span>NET DEMO P/L</span><strong className={netDemoPnl >= 0 ? "up-text" : "down-text"}>{netDemoPnl >= 0 ? "+" : ""}{money(netDemoPnl)}</strong><small>Excludes virtual refills</small></div>
        <div className="metric-card"><span>WIN RATE</span><strong>{winRate.toFixed(1)}%</strong><small>{winCount} positive / {account.history.length - winCount} other</small></div>
        <div className="metric-card"><span>REALIZED P/L</span><strong>{money(closedPnl)}</strong><small>Completed positions</small></div>
        <div className="metric-card"><span>WATCHLIST</span><strong>{account.watchlist.length}</strong><small>Saved currency pairs</small></div>
      </div>
      <div className="analytics-columns">
        <section className="panel"><div className="panel-heading"><div><div className="eyebrow">CLOSED TRADE RESULTS</div><h3>Recent outcomes</h3></div><Activity size={18}/></div>
          {account.history.length ? <div className="result-list">{account.history.slice(0, 12).map(trade => <div className="result-row" key={trade.id}><div><b>{trade.pair}</b><small>{trade.side} · {new Date(trade.closedAt).toLocaleString()}</small></div><strong className={trade.pnl >= 0 ? "up-text" : "down-text"}>{trade.pnl >= 0 ? "+" : ""}{money(trade.pnl)}</strong></div>)}</div> : <div className="empty"><BarChart3 size={24}/><b>No practice results yet</b><span>Close a demo position to see its result.</span></div>}
        </section>
        <section className="panel"><div className="panel-heading"><div><div className="eyebrow">ACCOUNT BREAKDOWN</div><h3>Demo account details</h3></div><Wallet size={18}/></div>
          <div className="breakdown-row"><span>Starting demo balance</span><b>{money(STARTING_BALANCE)}</b></div>
          <div className="breakdown-row"><span>Total virtual refills</span><b>{money(refillTotal)}</b></div>
          <div className="breakdown-row"><span>Realized trade P/L</span><b>{money(closedPnl)}</b></div>
          <div className="breakdown-row"><span>Floating P/L</span><b>{money(floating)}</b></div>
          <div className="breakdown-row strong-row"><span>Current equity</span><b>{money(equity)}</b></div>
        </section>
      </div>
    </section>}

    {view === "history" && <section className="content-view">
      <div className="page-heading"><div><div className="eyebrow">ACCOUNT RECORDS</div><h1>Trade History</h1><p>Closed demo positions are saved in this browser.</p></div><button className="secondary-action" onClick={exportHistory}><Download size={16}/> Export CSV</button></div>
      <section className="panel full-panel">{account.history.length
        ? <div className="table-wrap"><table><thead><tr><th>PAIR</th><th>TYPE</th><th>LOTS</th><th>ENTRY</th><th>EXIT</th><th>REALIZED P/L</th><th>REASON</th><th>DATE</th></tr></thead><tbody>{account.history.map(trade => { const p = PAIRS.find(item => item.symbol === trade.pair)!; return <tr key={trade.id}><td><b>{trade.pair}</b></td><td>{trade.side}</td><td>{trade.lots.toFixed(2)}</td><td>{formatPrice(trade.entry, p.digits)}</td><td>{formatPrice(trade.exit, p.digits)}</td><td className={trade.pnl >= 0 ? "up-text" : "down-text"}>{money(trade.pnl)}</td><td>{trade.closeReason.replace("_", " ")}</td><td>{new Date(trade.closedAt).toLocaleString()}</td></tr>; })}</tbody></table></div>
        : <div className="empty"><History size={25}/><b>Your trade history is empty</b><span>Completed paper-trading positions will be listed here.</span></div>}
      </section>
    </section>}

    {view === "wallet" && <section className="content-view">
      <div className="page-heading"><div><div className="eyebrow">VIRTUAL ACCOUNT</div><h1>Demo Wallet</h1><p>Practice credits have no cash value and cannot be deposited or withdrawn.</p></div><button className="refill-large" onClick={refill}><RefreshCw size={16}/> Refill $10,000</button></div>
      <div className="wallet-hero">
        <div><span>AVAILABLE DEMO FUNDS</span><strong>{money(freeMargin)}</strong><small>Equity less reserved margin</small></div>
        <div><span>ACCOUNT EQUITY</span><strong>{money(equity)}</strong><small>Includes floating demo results</small></div>
        <div><span>RESERVED MARGIN</span><strong>{money(usedMargin)}</strong><small>For open demo positions</small></div>
      </div>
      <div className="analytics-columns">
        <section className="panel"><div className="panel-heading"><div><div className="eyebrow">REFILL RECORDS</div><h3>Virtual credit history</h3></div><RefreshCw size={18}/></div>
          {account.refills.length ? <div className="result-list">{account.refills.map(record => <div className="result-row" key={record.id}><div><b>Free demo refill</b><small>{new Date(record.at).toLocaleString()}</small></div><strong className="up-text">+{money(record.amount)}</strong></div>)}</div> : <div className="empty"><Wallet size={24}/><b>No refill records yet</b><span>Your free refills will appear here.</span></div>}
        </section>
        <section className="panel"><div className="panel-heading"><div><div className="eyebrow">ACCOUNT RULES</div><h3>How your demo wallet works</h3></div><ShieldCheck size={18}/></div>
          <div className="wallet-rule"><b>Initial virtual balance</b><p>New browser profiles start with $10,000 in demo credits.</p></div>
          <div className="wallet-rule"><b>Margin is reserved</b><p>Opening a position reserves a simplified margin amount. Closing it releases that margin and records the simulated result.</p></div>
          <div className="wallet-rule"><b>Refills are not profit</b><p>Free refills add practice credits but are excluded from net demo trading P/L.</p></div>
        </section>
      </div>
    </section>}

    <footer className="footer"><span>TRADEVERSE AI · FOREX LEARNING SIMULATOR</span><span><ShieldCheck size={13}/> DEMO DATA ONLY · NO BROKER CONNECTION</span></footer>
    {notice && <div className="toast" role="status"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={16}/></button></div>}
    <nav className="mobile-bottom-nav">{navItems.map(item => { const Icon = item.icon; return <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => setView(item.id)}><Icon size={18}/><span>{item.short}</span></button>; })}</nav>
  </main>;
}
