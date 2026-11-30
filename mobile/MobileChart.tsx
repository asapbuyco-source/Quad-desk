import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { getJson } from './api';

const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
type Interval = (typeof INTERVALS)[number];

interface Candle { t: number; open: number; high: number; low: number; close: number; volume: number }

const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

function ema(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  values.forEach((v, i) => {
    if (i < period - 1) { out.push(null); return; }
    if (prev === null) {
      const seed = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
      prev = seed;
    } else {
      prev = v * k + prev * (1 - k);
    }
    out.push(prev);
  });
  return out;
}

const MobileChart: React.FC<{ symbol: string; onAskAI: (prompt: string) => void }> = ({ symbol, onAskAI }) => {
  const [tf, setTf] = useState<Interval>('15m');
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState<number | null>(null);

  const load = async (force = false) => {
    try {
      const rows = await getJson<any[]>(
        `/history?symbol=${symbol}&interval=${tf}&limit=120${force ? `&_=${Date.now()}` : ''}`,
        { ttlMs: 15000, timeoutMs: 20000 },
      );
      const parsed = (rows || []).map(r => ({
        t: Number(r[0]),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      })).filter(c => Number.isFinite(c.close) && c.close > 0);
      setCandles(parsed);
      setError(parsed.length ? null : 'No candles returned.');
      setUpdated(Date.now());
    } catch {
      setError('Chart feed unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
    const id = setInterval(() => load(), 20000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, tf]);

  const close = candles[candles.length - 1]?.close || 0;
  const first = candles[0]?.close || close;
  const change = first ? ((close / first) - 1) * 100 : 0;
  const up = change >= 0;
  const base = symbol.replace('USDT', '');

  const ema20 = useMemo(() => ema(candles.map(c => c.close), 20), [candles]);
  const ema50 = useMemo(() => ema(candles.map(c => c.close), 50), [candles]);

  if (!candles.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <TrendingUp size={22} className="text-brand-accent" />
        <div className="text-[13px] font-bold text-white">Loading {base} chart…</div>
        <div className="font-mono text-[10px] text-slate-500">{error || 'reading candles'}</div>
      </div>
    );
  }

  const W = 1000, H = 620, PAD_L = 10, PAD_R = 78, PAD_T = 18;
  const PRICE_H = 430, VOL_H = 110, GAP = 18;
  const innerW = W - PAD_L - PAD_R;
  const priceTop = PAD_T;
  const volTop = priceTop + PRICE_H + GAP;
  const min = Math.min(...candles.map(c => c.low));
  const max = Math.max(...candles.map(c => c.high));
  const span = (max - min) || 1;
  const slot = innerW / candles.length;
  const bodyW = Math.max(1.5, slot * 0.62);
  const x = (i: number) => PAD_L + i * slot + slot / 2;
  const y = (v: number) => priceTop + (1 - (v - min) / span) * PRICE_H;
  const maxVol = Math.max(...candles.map(c => c.volume), 1);
  const volY = (v: number) => volTop + VOL_H - (v / maxVol) * VOL_H;

  const line = (vals: (number | null)[]) => vals
    .map((v, i) => v == null ? null : `${x(i)},${y(v)}`)
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-white/5 px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-black tracking-wider text-white">{base}</span>
              <span className="font-mono text-[13px] text-slate-200">${fmt(close)}</span>
              <span className={`flex items-center gap-0.5 font-mono text-[10px] ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
                {up ? <TrendingUp size={10} /> : <TrendingDown size={10} />}{up ? '+' : ''}{change.toFixed(2)}%
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[9px] text-slate-600">
              {candles.length} bars · updated {updated ? new Date(updated).toLocaleTimeString([], { hour12: false }) : '…'}
            </div>
          </div>
          <button onClick={() => load(true)} disabled={loading} className="rounded-lg border border-white/10 p-2 text-slate-400 active:bg-white/10 disabled:opacity-50">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
        <div className="scrollbar-hide mt-3 flex gap-1 overflow-x-auto">
          {INTERVALS.map(i => (
            <button key={i} onClick={() => setTf(i)}
              className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${tf === i ? 'bg-brand-accent text-white' : 'text-slate-500 active:bg-white/5'}`}>
              {i}
            </button>
          ))}
          <span className="ml-auto flex items-center gap-2 font-mono text-[8px] text-slate-600">
            <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-3 bg-sky-400" />EMA20</span>
            <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-3 bg-amber-400" />EMA50</span>
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 p-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="none">
          {[0, 0.25, 0.5, 0.75, 1].map(g => {
            const yy = priceTop + g * PRICE_H;
            const value = max - g * span;
            return (
              <g key={g}>
                <line x1={PAD_L} y1={yy} x2={W - PAD_R} y2={yy} stroke="rgba(255,255,255,0.055)" strokeDasharray="3 4" />
                <text x={W - PAD_R + 5} y={yy + 3} fill="#71717a" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {fmt(value)}
                </text>
              </g>
            );
          })}

          {candles.map((c, i) => {
            const green = c.close >= c.open;
            const color = green ? '#10b981' : '#f43f5e';
            const yo = y(c.open), yc = y(c.close);
            const top = Math.min(yo, yc);
            const h = Math.max(1, Math.abs(yc - yo));
            const volH = Math.max(0, volY(0) - volY(c.volume));
            return (
              <g key={c.t}>
                <line x1={x(i)} y1={y(c.high)} x2={x(i)} y2={y(c.low)} stroke={color} strokeWidth="0.9" />
                <rect x={x(i) - bodyW / 2} y={top} width={bodyW} height={h} fill={color} opacity="0.92" />
                <rect x={x(i) - bodyW / 2} y={volY(c.volume)} width={bodyW} height={volH} fill={color} opacity="0.22" />
              </g>
            );
          })}

          <polyline points={line(ema20)} fill="none" stroke="#38bdf8" strokeWidth="1.3" vectorEffect="non-scaling-stroke" opacity="0.9" />
          <polyline points={line(ema50)} fill="none" stroke="#f59e0b" strokeWidth="1.3" vectorEffect="non-scaling-stroke" opacity="0.85" />

          <line x1={PAD_L} y1={y(close)} x2={W - PAD_R} y2={y(close)} stroke={up ? '#10b981' : '#f43f5e'} strokeWidth="0.7" strokeDasharray="4 3" opacity="0.6" />
          <rect x={W - PAD_R + 2} y={y(close) - 9} width={PAD_R - 4} height="18" rx="3" fill={up ? '#065f46' : '#7f1d1d'} />
          <text x={W - PAD_R + 6} y={y(close) + 4} fill="#fff" fontSize="10" fontFamily="JetBrains Mono, monospace">{fmt(close)}</text>

          <text x={PAD_L} y={volTop - 6} fill="#52525b" fontSize="9" fontFamily="JetBrains Mono, monospace">VOLUME</text>
          <line x1={PAD_L} y1={volTop + VOL_H} x2={W - PAD_R} y2={volTop + VOL_H} stroke="rgba(255,255,255,0.12)" />
        </svg>
      </div>

      <div className="border-t border-white/5 p-3">
        <div className="flex gap-2">
          <button
            onClick={() => onAskAI(`Read this ${base} ${tf} chart. Use the live market, CVD and order-flow data. Explain structure, flow and the key levels to watch.`)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-2.5 text-[11px] font-bold text-white active:opacity-90"
          >
            <Sparkles size={12} /> Ask AI about this chart
          </button>
        </div>
        <p className="mt-1.5 text-center font-mono text-[8px] text-slate-600">
          Binance candles · EMA20/50 · volume · not investment advice
        </p>
      </div>
    </div>
  );
};

export default MobileChart;
