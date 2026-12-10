import type { OrderBookLevel, RecentTrade } from '../types';

/**
 * Compact, decision-ready summaries of the live terminal state.
 * Fed to the AI so it can reason about the order book, the tape and the
 * chart instead of only seeing a price.
 */

const r = (n: number, d = 2): number | null =>
  Number.isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : null;
const sum = (arr: number[]): number => arr.reduce((a, b) => a + b, 0);

// ── Order book ───────────────────────────────────────────────────────────────

export interface BookSummary {
  mid: number | null;
  best_bid: number | null;
  best_ask: number | null;
  spread_bps: number | null;
  bid_usd_top: number | null;
  ask_usd_top: number | null;
  imbalance_pct: number | null;
  levels: number;
  bid_levels: Array<{ price: number; size: number; usd: number | null }>;
  ask_levels: Array<{ price: number; size: number; usd: number | null }>;
  bid_walls: Array<{ price: number; size: number; usd: number | null; distance_pct: number | null }>;
  ask_walls: Array<{ price: number; size: number; usd: number | null; distance_pct: number | null }>;
  bands: Record<string, { bid_usd: number; ask_usd: number; ratio: number | null }>;
}

export function summarizeBook(
  bids: OrderBookLevel[],
  asks: OrderBookLevel[],
  price?: number,
  levels = 8,
): BookSummary | null {
  const b = (bids || []).filter(l => l && l.price > 0 && l.size > 0);
  const a = (asks || []).filter(l => l && l.price > 0 && l.size > 0);
  if (!b.length && !a.length) return null;

  const bestBid = b.length ? b[0].price : null;
  const bestAsk = a.length ? a[0].price : null;
  const mid = bestBid && bestAsk ? (bestBid + bestAsk) / 2 : bestBid || bestAsk || price || null;

  const bidTop = b.slice(0, levels);
  const askTop = a.slice(0, levels);
  const bidUsd = sum(bidTop.map(l => l.price * l.size));
  const askUsd = sum(askTop.map(l => l.price * l.size));
  const total = bidUsd + askUsd;

  const walls = (side: OrderBookLevel[]) =>
    [...side]
      .sort((x, y) => y.price * y.size - x.price * x.size)
      .slice(0, 3)
      .map(l => ({
        price: l.price,
        size: r(l.size, 4) ?? 0,
        usd: r(l.price * l.size, 0),
        distance_pct: mid ? r((l.price / mid - 1) * 100, 3) : null,
      }));

  const bands: BookSummary['bands'] = {};
  for (const pct of [0.25, 0.5, 1]) {
    if (!mid) break;
    const hi = mid * (1 + pct / 100);
    const lo = mid * (1 - pct / 100);
    const bid = sum(b.filter(l => l.price >= lo).map(l => l.price * l.size));
    const ask = sum(a.filter(l => l.price <= hi).map(l => l.price * l.size));
    bands[`${pct}pct`] = {
      bid_usd: Math.round(bid),
      ask_usd: Math.round(ask),
      ratio: ask ? r(bid / ask, 2) : null,
    };
  }

  return {
    mid: mid ? r(mid) : null,
    best_bid: bestBid,
    best_ask: bestAsk,
    spread_bps: bestBid && bestAsk && mid ? r(((bestAsk - bestBid) / mid) * 10000, 2) : null,
    bid_usd_top: r(bidUsd, 0),
    ask_usd_top: r(askUsd, 0),
    imbalance_pct: total ? r((bidUsd / total) * 100, 1) : null,
    levels: b.length + a.length,
    bid_levels: bidTop.map(l => ({ price: l.price, size: r(l.size, 4) ?? 0, usd: r(l.price * l.size, 0) })),
    ask_levels: askTop.map(l => ({ price: l.price, size: r(l.size, 4) ?? 0, usd: r(l.price * l.size, 0) })),
    bid_walls: walls(b),
    ask_walls: walls(a),
    bands,
  };
}

// ── Tape ────────────────────────────────────────────────────────────────────

export interface TapeSummary {
  trades: number;
  window_seconds: number | null;
  buy_usd: number;
  sell_usd: number;
  net_usd: number;
  buy_pct: number | null;
  whales: number;
  whale_buy_usd: number;
  whale_sell_usd: number;
  largest: Array<{ price: number; size: number; usd: number | null; side: 'BUY' | 'SELL'; market?: string }>;
}

export function summarizeTape(trades: RecentTrade[], limit = 200): TapeSummary | null {
  if (!trades || !trades.length) return null;
  const slice = trades.slice(0, limit);
  const usd = (t: RecentTrade) => t.price * Math.abs(t.size || 0);
  const buys = slice.filter(t => t.side === 'BUY');
  const sells = slice.filter(t => t.side === 'SELL');
  const buyUsd = sum(buys.map(usd));
  const sellUsd = sum(sells.map(usd));
  const whales = slice.filter(t => t.isWhale);
  const times = slice.map(t => t.time).filter(Boolean);
  const largest = [...slice]
    .sort((x, y) => usd(y) - usd(x))
    .slice(0, 3)
    .map(t => ({ price: t.price, size: r(Math.abs(t.size), 4) ?? 0, usd: r(usd(t), 0), side: t.side, market: t.market }));

  return {
    trades: slice.length,
    window_seconds: times.length > 1 ? r((Math.max(...times) - Math.min(...times)) / 1000, 0) : null,
    buy_usd: r(buyUsd, 0) ?? 0,
    sell_usd: r(sellUsd, 0) ?? 0,
    net_usd: r(buyUsd - sellUsd, 0) ?? 0,
    buy_pct: buyUsd + sellUsd ? r((buyUsd / (buyUsd + sellUsd)) * 100, 1) : null,
    whales: whales.length,
    whale_buy_usd: r(sum(whales.filter(t => t.side === 'BUY').map(usd)), 0) ?? 0,
    whale_sell_usd: r(sum(whales.filter(t => t.side === 'SELL').map(usd)), 0) ?? 0,
    largest,
  };
}

// ── Technicals from candles ─────────────────────────────────────────────────

type CandleLike =
  | { time?: number; open: number; high: number; low: number; close: number; volume?: number }
  | [number, number, number, number, number, number?, number?];

interface PlainCandle { time?: number; open: number; high: number; low: number; close: number; volume: number }

const toCandle = (c: CandleLike): PlainCandle | null => {
  if (Array.isArray(c)) {
    const [time, open, high, low, close, volume] = c;
    if (![open, high, low, close].every(v => Number.isFinite(Number(v)))) return null;
    return { time, open: Number(open), high: Number(high), low: Number(low), close: Number(close), volume: Number(volume) || 0 };
  }
  if (!c || ![c.open, c.high, c.low, c.close].every(v => Number.isFinite(Number(v)))) return null;
  return { time: c.time, open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close), volume: Number(c.volume) || 0 };
};

const ema = (values: number[], period: number): number | null => {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let out = sum(values.slice(0, period)) / period;
  for (let i = period; i < values.length; i++) out = values[i] * k + out * (1 - k);
  return out;
};

const rsi = (closes: number[], period = 14): number | null => {
  if (closes.length < period + 1) return null;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
  }
  if (!avgLoss) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
};

const atr = (candles: PlainCandle[], period = 14): number | null => {
  if (candles.length < period + 1) return null;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const p = candles[i - 1];
    trs.push(Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close)));
  }
  let out = sum(trs.slice(0, period)) / period;
  for (let i = period; i < trs.length; i++) out = (out * (period - 1) + trs[i]) / period;
  return out;
};

export interface TechnicalSummary {
  bars: number;
  last_close: number | null;
  ema20: number | null;
  ema50: number | null;
  ema_trend: 'up' | 'down' | null;
  price_vs_ema20_pct: number | null;
  rsi14: number | null;
  atr14_pct: number | null;
  change_20_pct: number | null;
  change_100_pct: number | null;
  range_high: number | null;
  range_low: number | null;
  range_position_pct: number | null;
  volume_trend: 'rising' | 'falling' | null;
}

export function summarizeTechnicals(raw: CandleLike[]): TechnicalSummary | null {
  const candles = (raw || []).map(toCandle).filter((c): c is PlainCandle => !!c);
  if (candles.length < 5) return null;

  const closes = candles.map(c => c.close);
  const last = candles[candles.length - 1];
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  const a14 = atr(candles, 14);
  const window = candles.slice(-100);
  const hi = Math.max(...window.map(c => c.high));
  const lo = Math.min(...window.map(c => c.low));
  const pct = (bars: number): number | null => {
    if (closes.length < bars + 1) return null;
    const base = closes[closes.length - 1 - bars];
    return base ? r((closes[closes.length - 1] / base - 1) * 100, 2) : null;
  };
  const recentVol = sum(candles.slice(-5).map(c => c.volume)) / 5;
  const olderVol = sum(candles.slice(-20, -5).map(c => c.volume)) / 15;

  return {
    bars: candles.length,
    last_close: r(last.close),
    ema20: e20 ? r(e20) : null,
    ema50: e50 ? r(e50) : null,
    ema_trend: e20 && e50 ? (e20 > e50 ? 'up' : 'down') : null,
    price_vs_ema20_pct: e20 ? r((last.close / e20 - 1) * 100, 2) : null,
    rsi14: rsi(closes),
    atr14_pct: a14 ? r((a14 / last.close) * 100, 2) : null,
    change_20_pct: pct(20),
    change_100_pct: pct(100),
    range_high: r(hi),
    range_low: r(lo),
    range_position_pct: hi > lo ? r(((last.close - lo) / (hi - lo)) * 100, 1) : null,
    volume_trend: olderVol ? (recentVol > olderVol * 1.15 ? 'rising' : recentVol < olderVol * 0.85 ? 'falling' : null) : null,
  };
}
