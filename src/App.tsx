import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, BookOpen, ChartNoAxesCombined, Clock3, RefreshCw, Search, ShieldCheck, Wallet, X } from "lucide-react";
import { createChart, CandlestickSeries, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { PAIRS, calculatePnl, formatPrice, money, seedCandles } from "./market";
import type { Account, Candle, Pair, Position } from "./types";

const STORAGE_KEY = "tradeverse-demo-account-v1";
const initialAccount: Account = { balance: 10000, positions: [], history: [], refills: [] };

function loadAccount(): Account {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return initialAccount;
    const parsed = JSON.parse(saved) as Account;
    if (typeof parsed.balance !== "number" || !Array.isArray(parsed.positions) || !Array.isArray(parsed.history)) return initialAccount;
    return parsed;
  } catch { return initialAccount; }
}

function ChartPanel({ pair, price, candles, onTimeframe }: { pair: Pair; price: number; candles: Candle[]; onTimeframe: (n: number) => void }) {
  const [timeframe, setTimeframe] = useState("1M");
  useEffect(() => {
    const node = document.getElementById("price-chart");
    if (!node) return;
    const chart: IChartApi = createChart(node, {
      width: node.clientWidth, height: 360,
      layout: { background: { color: "#0d1728" }, textColor: "#9ba9bd" },
      grid: { vertLines: { color: "#1b2940" }, horzLines: { color: "#1b2940" } },
      rightPriceScale: { borderColor: "#26354d" },
      timeScale: { borderColor: "#26354d", timeVisible: true, secondsVisible: false },
      crosshair: { mode: 1 }
    });
    const series: ISeriesApi<"Candlestick"> = chart.addSeries(CandlestickSeries, {
      upColor: "#20c997", downColor: "#ef5b68", borderUpColor: "#20c997",
      borderDownColor: "#ef5b68", wickUpColor: "#20c997", wickDownColor: "#ef5b68"
    });
    series.setData(candles.map(c => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })));
    chart.timeScale().fitContent();
    const resize = () => chart.applyOptions({ width: node.clientWidth });
    window.addEventListener("resize", resize);
    return () => { window.removeEventListener("resize", resize); chart.remove(); };
  }, [pair.symbol, timeframe]); // Rebuild on pair/timeframe selection, not every tick.

  useEffect(() => {
    const node = document.getElementById("price-chart");
    if (!node) return;
    // The chart is intentionally updated through the market snapshot below.
    node.dataset.currentPrice = String(price);
  }, [price]);

  return <section className="panel chart-panel">
    <div className="panel-heading chart-heading">
      <div><div className="eyebrow">SIMULATED MARKET · {pair.name}</div><h2>{pair.symbol}</h2></div>
      <div className="chart-price"><strong>{formatPrice(price, pair.digits)}</strong><span className="up-text">● DEMO STREAM</span></div>
    </div>
    <div className="timeframes">{["1M","5M","15M","1H","4H","1D"].map(t =>
      <button key={t} className={timeframe === t ? "selected" : ""} onClick={() => {
        setTimeframe(t); onTimeframe(t === "1M" ? 1 : t === "5M" ? 5 : t === "15M" ? 15 : t === "1H" ? 60 : t === "4H" ? 240 : 1440);
      }}>{t}</button>)}</div>
    <div id="price-chart" className="chart" />
    <div className="chart-foot"><span><i className="dot green-dot"/> Bullish</span><span><i className="dot red-dot"/> Bearish</span><span>All prices are simulated</span></div>
  </section>;
}

export default function App() {
  const [account, setAccount] = useState<Account>(loadAccount);
  const [selected, setSelected] = useState(PAIRS[0].symbol);
  const [prices, setPrices] = useState<Record<string, number>>(() => Object.fromEntries(PAIRS.map(p => [p.symbol, p.base])));
  const [candles, setCandles] = useState<Record<string, Candle[]>>(() => Object.fromEntries(PAIRS.map(p => [p.symbol, seedCandles(p.base)])));
  const [lots, setLots] = useState("0.10");
  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"positions" | "history">("positions");
  const [sl, setSl] = useState("");
  const [tp, setTp] = useState("");

  const pair = PAIRS.find(p => p.symbol === selected) ?? PAIRS[0];
  const price = prices[selected] ?? pair.base;
  const bid = price - pair.spread / 2;
  const ask = price + pair.spread / 2;
  const positions = account.positions;
  const floating = positions.reduce((sum, p) => {
    const pPair = PAIRS.find(x => x.symbol === p.pair)!;
    return sum + calculatePnl(p.side, p.entry, prices[p.pair] ?? p.entry, p.lots, pPair);
  }, 0);
  const equity = account.balance + floating;
  const available = account.balance;
  const filteredPairs = PAIRS.filter(p => p.symbol.toLowerCase().includes(search.toLowerCase()) || p.name.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(account)); }, [account]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPrices(old => {
        const next = { ...old };
        for (const p of PAIRS) {
          const previous = old[p.symbol] ?? p.base;
          const volatility = p.base * (p.symbol.endsWith("JPY") ? 0.000035 : 0.000045);
          next[p.symbol] = Math.max(p.base * 0.8, previous + (Math.random() - 0.495) * volatility);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCandles(old => {
        const next = { ...old };
        for (const p of PAIRS) {
          const list = [...(old[p.symbol] ?? [])];
          const current = prices[p.symbol] ?? p.base;
          const last = list[list.length - 1];
          const minute = Math.floor(Date.now() / 60000) * 60;
          if (!last || minute > last.time) {
            list.push({ time: minute, open: last?.close ?? current, high: current, low: current, close: current });
          } else {
            list[list.length - 1] = { ...last, high: Math.max(last.high, current), low: Math.min(last.low, current), close: current };
          }
          next[p.symbol] = list.slice(-300);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [prices]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAccount(old => {
        let changed = false;
        const remaining: Position[] = [];
        const closed = [...old.history];
        for (const p of old.positions) {
          const pPair = PAIRS.find(x => x.symbol === p.pair)!;
          const current = prices[p.pair] ?? p.entry;
          const stopHit = p.stopLoss !== undefined && (p.side === "BUY" ? current <= p.stopLoss : current >= p.stopLoss);
          const takeHit = p.takeProfit !== undefined && (p.side === "BUY" ? current >= p.takeProfit : current <= p.takeProfit);
          if (stopHit || takeHit) {
            const pnl = calculatePnl(p.side, p.entry, current, p.lots, pPair);
            closed.unshift({ ...p, exit: current, pnl, closedAt: Date.now() });
            changed = true;
          } else remaining.push(p);
        }
        if (!changed) return old;
        const autoClosed = closed.filter(t => !old.history.some(h => h.id === t.id));
        return { ...old, balance: old.balance + autoClosed.reduce((s, t) => s + t.pnl, 0), positions: remaining, history: closed };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [prices]);

  const execute = () => {
    const size = Number(lots);
    if (!Number.isFinite(size) || size <= 0 || size > 5) { setNotice("Choose a demo lot size between 0.01 and 5.00."); return; }
    const requiredMargin = size * 1000;
    if (requiredMargin > available) { setNotice("Insufficient demo funds. Use FREE REFILL to add $10,000."); return; }
    const entry = side === "BUY" ? ask : bid;
    const position: Position = {
      id: `TV-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      pair: pair.symbol, side, lots: size, entry, openedAt: Date.now(),
      ...(sl.trim() && Number.isFinite(Number(sl)) ? { stopLoss: Number(sl) } : {}),
      ...(tp.trim() && Number.isFinite(Number(tp)) ? { takeProfit: Number(tp) } : {})
    };
    setAccount(old => ({ ...old, balance: old.balance - requiredMargin, positions: [position, ...old.positions] }));
    setNotice(`${side} ${size.toFixed(2)} lot ${pair.symbol} demo position opened.`);
  };

  const closePosition = (position: Position) => {
    const pPair = PAIRS.find(x => x.symbol === position.pair)!;
    const exit = prices[position.pair] ?? position.entry;
    const pnl = calculatePnl(position.side, position.entry, exit, position.lots, pPair);
    const marginReturn = position.lots * 1000;
    setAccount(old => ({
      ...old,
      balance: old.balance + marginReturn + pnl,
      positions: old.positions.filter(p => p.id !== position.id),
      history: [{ ...position, exit, pnl, closedAt: Date.now() }, ...old.history]
    }));
    setNotice(`Position closed. Demo P/L: ${money(pnl)}.`);
  };

  const refill = () => {
    setAccount(old => ({ ...old, balance: old.balance + 10000, refills: [{ id: `RF-${Date.now()}`, amount: 10000, at: Date.now() }, ...old.refills] }));
    setNotice("$10,000 demo money added to your account.");
  };

  const currentCandles = candles[selected] ?? [];
  const recentChange = useMemo(() => {
    const list = currentCandles;
    if (list.length < 2) return 0;
    return ((list[list.length - 1].close - list[Math.max(0, list.length - 10)].open) / list[Math.max(0, list.length - 10)].open) * 100;
  }, [currentCandles]);

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><ChartNoAxesCombined size={21}/></div><div><b>TRADEVERSE <span>AI</span></b><small>FOREX DEMO TERMINAL</small></div></div>
      <div className="top-status"><span className="status-pill"><i className="dot green-dot"/> DEMO STREAM CONNECTED</span><span className="demo-label"><ShieldCheck size={14}/> VIRTUAL FUNDS ONLY</span></div>
      <button className="refill-top" onClick={refill}><RefreshCw size={15}/> FREE REFILL $10K</button>
    </header>

    <div className="disclaimer"><ShieldCheck size={15}/> EDUCATIONAL SIMULATOR · All market prices, orders, balances and results are simulated. No real-money trading or broker connection.</div>

    <section className="account-grid">
      <div className="metric-card"><span>ACCOUNT BALANCE</span><strong>{money(account.balance)}</strong><small>Virtual demo funds</small></div>
      <div className="metric-card"><span>EQUITY</span><strong>{money(equity)}</strong><small>Balance + floating P/L</small></div>
      <div className="metric-card"><span>FLOATING P/L</span><strong className={floating >= 0 ? "up-text" : "down-text"}>{floating >= 0 ? "+" : ""}{money(floating)}</strong><small>Open positions</small></div>
      <div className="metric-card"><span>OPEN POSITIONS</span><strong>{positions.length}</strong><small>Active demo trades</small></div>
    </section>

    <div className="workspace">
      <aside className="panel market-panel">
        <div className="panel-heading"><div><div className="eyebrow">FOREX</div><h3>Market Watch</h3></div><Activity size={18}/></div>
        <label className="searchbox"><Search size={15}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search pairs"/></label>
        <div className="market-list">
          {filteredPairs.map(p => {
            const v = prices[p.symbol] ?? p.base;
            const isUp = v >= p.base;
            return <button key={p.symbol} className={`market-row ${selected === p.symbol ? "active" : ""}`} onClick={() => setSelected(p.symbol)}>
              <span className="pair-name"><b>{p.symbol}</b><small>{p.name}</small></span>
              <span className="pair-price"><b>{formatPrice(v, p.digits)}</b><small className={isUp ? "up-text" : "down-text"}>{isUp ? "+" : ""}{((v / p.base - 1) * 100).toFixed(3)}%</small></span>
            </button>;
          })}
        </div>
        <div className="market-foot">Prices update every second · SIMULATED</div>
      </aside>

      <div className="center-column">
        <ChartPanel pair={pair} price={price} candles={currentCandles} onTimeframe={() => {}}/>
        <section className="panel positions-panel">
          <div className="panel-heading"><div><div className="eyebrow">TRADE MANAGEMENT</div><h3>Positions & History</h3></div>
            <div className="tabs"><button className={tab === "positions" ? "selected" : ""} onClick={() => setTab("positions")}>Open ({positions.length})</button><button className={tab === "history" ? "selected" : ""} onClick={() => setTab("history")}>History ({account.history.length})</button></div>
          </div>
          {tab === "positions" ? positions.length === 0 ? <div className="empty"><Activity size={24}/><b>No open positions</b><span>Choose a pair and place a demo BUY or SELL trade.</span></div> :
            <div className="table-wrap"><table><thead><tr><th>PAIR</th><th>TYPE</th><th>LOTS</th><th>ENTRY</th><th>CURRENT</th><th>FLOATING P/L</th><th>ACTION</th></tr></thead><tbody>
              {positions.map(p => { const pp = PAIRS.find(x => x.symbol === p.pair)!; const now = prices[p.pair] ?? p.entry; const pnl = calculatePnl(p.side, p.entry, now, p.lots, pp); return <tr key={p.id}><td><b>{p.pair}</b></td><td><span className={p.side === "BUY" ? "tag-buy" : "tag-sell"}>{p.side}</span></td><td>{p.lots.toFixed(2)}</td><td>{formatPrice(p.entry, pp.digits)}</td><td>{formatPrice(now, pp.digits)}</td><td className={pnl >= 0 ? "up-text" : "down-text"}>{money(pnl)}</td><td><button className="close-btn" onClick={() => closePosition(p)}>Close</button></td></tr>; })}
            </tbody></table></div>
          : account.history.length === 0 ? <div className="empty"><Clock3 size={24}/><b>No completed trades yet</b><span>Your closed demo positions will appear here.</span></div> :
            <div className="table-wrap"><table><thead><tr><th>PAIR</th><th>TYPE</th><th>LOTS</th><th>ENTRY</th><th>EXIT</th><th>REALIZED P/L</th><th>DATE</th></tr></thead><tbody>{account.history.map(t => { const pp = PAIRS.find(x => x.symbol === t.pair)!; return <tr key={t.id}><td><b>{t.pair}</b></td><td><span className={t.side === "BUY" ? "tag-buy" : "tag-sell"}>{t.side}</span></td><td>{t.lots.toFixed(2)}</td><td>{formatPrice(t.entry, pp.digits)}</td><td>{formatPrice(t.exit, pp.digits)}</td><td className={t.pnl >= 0 ? "up-text" : "down-text"}>{money(t.pnl)}</td><td>{new Date(t.closedAt).toLocaleString()}</td></tr>; })}</tbody></table></div>}
        </section>
      </div>

      <aside className="panel order-panel">
        <div className="panel-heading"><div><div className="eyebrow">ORDER EXECUTION</div><h3>New Trade</h3></div><Activity size={18}/></div>
        <div className="selected-pair"><div><b>{pair.symbol}</b><small>{pair.name}</small></div><strong>{formatPrice(price, pair.digits)}</strong></div>
        <div className="quote-grid"><div><small>BID</small><b className="down-text">{formatPrice(bid, pair.digits)}</b></div><div><small>ASK</small><b className="up-text">{formatPrice(ask, pair.digits)}</b></div><div><small>SPREAD</small><b>{(pair.spread / pair.pip).toFixed(1)} pips</b></div></div>
        <div className="side-toggle"><button className={side === "BUY" ? "buy-active" : ""} onClick={() => setSide("BUY")}><ArrowUpRight size={18}/> BUY</button><button className={side === "SELL" ? "sell-active" : ""} onClick={() => setSide("SELL")}><ArrowDownRight size={18}/> SELL</button></div>
        <label className="field-label">POSITION SIZE (LOTS)</label>
        <input className="field" type="number" min="0.01" max="5" step="0.01" value={lots} onChange={e => setLots(e.target.value)}/>
        <div className="lot-presets">{["0.01","0.05","0.10","0.50","1.00"].map(v => <button key={v} className={lots === v ? "chosen" : ""} onClick={() => setLots(v)}>{v}</button>)}</div>
        <label className="field-label">STOP LOSS (OPTIONAL)</label><input className="field" value={sl} onChange={e => setSl(e.target.value)} placeholder="Price level"/>
        <label className="field-label">TAKE PROFIT (OPTIONAL)</label><input className="field" value={tp} onChange={e => setTp(e.target.value)} placeholder="Price level"/>
        <div className="order-summary"><div><span>Estimated margin</span><b>{money(Number(lots || 0) * 1000)}</b></div><div><span>Available demo funds</span><b>{money(available)}</b></div><div><span>Order direction</span><b className={side === "BUY" ? "up-text" : "down-text"}>{side}</b></div></div>
        <button className={`execute-btn ${side === "BUY" ? "execute-buy" : "execute-sell"}`} onClick={execute}>{side === "BUY" ? <ArrowUpRight size={18}/> : <ArrowDownRight size={18}/>} EXECUTE DEMO {side}</button>
        <div className="order-note">1.00 lot = 100,000 base units. Demo margin model: $1,000 per lot. This is an educational approximation, not broker margin.</div>
      </aside>
    </div>

    <footer className="footer"><span>TRADEVERSE AI · EDUCATIONAL FOREX SIMULATOR</span><span><ShieldCheck size={13}/> DEMO MONEY ONLY · NO BROKER CONNECTION</span></footer>
    {notice && <div className="toast"><span>{notice}</span><button onClick={() => setNotice("")}><X size={16}/></button></div>}
  </main>;
}
