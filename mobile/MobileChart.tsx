import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Minus, Plus, RefreshCw, Sparkles, TrendingDown, TrendingUp, X,
} from 'lucide-react';
import { getJson } from './api';
import { biasLabel, loadSignals, SignalBundle } from './signals';

const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
type Interval = (typeof INTERVALS)[number];

interface Candle { t: number; open: number; high: number; low: number; close: number; volume: number }

const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function ema(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  values.forEach((v, i) => {
    if (i < period - 1) { out.push(null); return; }
    if (prev === null) {
      prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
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
  const [hover, setHover] = useState<number | null>(null);
  const [endIndex, setEndIndex] = useState<number | null>(null);
  const [viewCount, setViewCount] = useState(90);
  const [signals, setSignals] = useState<SignalBundle | null>(null);
  const [activeSignal, setActiveSignal] = useState<string | null>(null);
  const dragRef = useRef<{ x: number; end: number; moved: boolean } | null>(null);

  const load = async (force = false) => {
    try {
      const rows = await getJson<any[]>(
        `/history?symbol=${symbol}&interval=${tf}&limit=300${force ? `&_=${Date.now()}` : ''}`,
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

  const loadSignalData = async () => {
    try {
      const bundle = await loadSignals(symbol);
      setSignals(bundle);
    } catch {
      /* keep prior */
    }
  };

  useEffect(() => {
    setLoading(true);
    setHover(null);
    setEndIndex(null);
    load();
    loadSignalData();
    const id = setInterval(() => { load(); loadSignalData(); }, 30000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, tf]);

  const lastIdx = candles.length - 1;
  const end = endIndex == null ? lastIdx : clamp(endIndex, Math.min(viewCount - 1, lastIdx), lastIdx);
  const start = Math.max(0, end - viewCount + 1);
  const visible = candles.slice(start, end + 1);
  const live = endIndex == null || end >= lastIdx;

  const close = visible[visible.length - 1]?.close || 0;
  const first = visible[0]?.close || close;
  const change = first ? ((close / first) - 1) * 100 : 0;
  const up = change >= 0;
  const base = symbol.replace('USDT', '');

  const ema20 = useMemo(() => ema(candles.map(c => c.close), 20), [candles]);
  const ema50 = useMemo(() => ema(candles.map(c => c.close), 50), [candles]);

  if (!candles.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <TrendingUp size={22} className="text-brand-accent" />
        <div className="text-[13px] font-bold text-white">{error ? 'Chart unavailable' : `Loading ${base} chart…`}</div>
        <div className="font-mono text-[10px] text-slate-500">{error || 'reading candles'}</div>
        {error && (
          <button onClick={() => { setLoading(true); load(true); }} className="rounded-lg border border-white/10 px-3 py-1.5 text-[10px] text-slate-300 active:bg-white/10">
            Retry
          </button>
        )}
      </div>
    );
  }

  const W = 1000, H = 620, PAD_L = 10, PAD_R = 78, PAD_T = 18;
  const PRICE_H = 430, VOL_H = 110, GAP = 18;
  const innerW = W - PAD_L - PAD_R;
  const priceTop = PAD_T;
  const volTop = priceTop + PRICE_H + GAP;
  const min = Math.min(...visible.map(c => c.low));
  const max = Math.max(...visible.map(c => c.high));
  const span = (max - min) || 1;
  const slot = innerW / Math.max(1, visible.length);
  const bodyW = Math.max(1.5, slot * 0.62);
  const x = (i: number) => PAD_L + i * slot + slot / 2;
  const y = (v: number) => priceTop + (1 - (v - min) / span) * PRICE_H;
  const maxVol = Math.max(...visible.map(c => c.volume), 1);
  const volY = (v: number) => volTop + VOL_H - (v / maxVol) * VOL_H;

  const line = (vals: (number | null)[]) => vals
    .map((v, i) => v == null ? null : `${x(i)},${y(v)}`)
    .join(' ');

  const selected = hover != null ? candles[hover] : null;
  const timeLabel = (t: number) => new Date(t).toLocaleString([], (
    tf === '1d' || tf === '4h'
      ? { month: 'short', day: 'numeric' }
      : { hour: '2-digit', minute: '2-digit' }
  ));

  const absoluteHover = (clientX: number, rect: DOMRect) => {
    const px = ((clientX - rect.left) / rect.width) * W;
    const rel = Math.round((px - PAD_L - slot / 2) / slot);
    if (rel < 0 || rel >= visible.length) return null;
    return start + rel;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, end, moved: false };
    setHover(null);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 3) drag.moved = true;
    const bars = Math.round((dx / Math.max(1, rect.width)) * visible.length);
    if (bars !== 0) {
      const next = clamp(drag.end - bars, Math.min(viewCount - 1, lastIdx), lastIdx);
      setEndIndex(next >= lastIdx ? null : next);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const idx = absoluteHover(e.clientX, rect);
    if (idx != null) setHover(idx);
  };

  const goLive = () => {
    setEndIndex(null);
    setHover(null);
  };

  const zoom = (dir: number) => {
    const next = clamp(viewCount + dir * 20, 40, 180);
    setViewCount(next);
    if (next > visible.length && endIndex != null) setEndIndex(null);
  };

  const active = signals?.items.find(i => i.id === activeSignal) || null;
  const bias = signals ? biasLabel(signals.up) : '—';
  const biasTone = bias === 'Bullish' ? 'text-emerald-400' : bias === 'Bearish' ? 'text-rose-400' : 'text-amber-400';

  const signalChips = signals ? [
    { id: 'bias', label: `${signals.up}% up`, tone: biasTone },
    ...signals.items.slice(0, 5).map(i => {
      const short: Record<string, string> = { cvd: 'CVD', flow: 'Flow', funding: 'Fund', positioning: 'L/S', liquidations: 'Liq', sentiment: 'Sent' };
      const value = i.id === 'funding' ? i.value.replace(' APR', '')
        : i.id === 'positioning' ? i.value.replace(' long', '')
          : i.id === 'liquidations' ? i.value.replace(' shorts', '')
            : i.value;
      return {
        id: i.id,
        label: `${short[i.id] || i.label} ${value}`,
        tone: i.direction === 'up' ? 'text-emerald-400' : i.direction === 'down' ? 'text-rose-400' : 'text-slate-400',
      };
    }),
  ] : [];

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
            <div className="mt-0.5 font-mono text-[9px] text-slate-500">
              {visible.length}/{candles.length} bars · EMA20/50 · updated {updated ? new Date(updated).toLocaleTimeString([], { hour12: false }) : '…'}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={goLive}
              className={`rounded-md border px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-wider ${
                live ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-white/10 bg-white/5 text-slate-400'
              }`}
            >
              {live ? '● Live' : 'Live'}
            </button>
            <button onClick={() => zoom(-1)} className="rounded-lg border border-white/10 p-1.5 text-slate-400 active:bg-white/10" aria-label="Zoom out">
              <Minus size={12} />
            </button>
            <button onClick={() => zoom(1)} className="rounded-lg border border-white/10 p-1.5 text-slate-400 active:bg-white/10" aria-label="Zoom in">
              <Plus size={12} />
            </button>
            <button onClick={() => load(true)} disabled={loading} className="rounded-lg border border-white/10 p-2 text-slate-400 active:bg-white/10 disabled:opacity-50" aria-label="Refresh">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
        <div className="scrollbar-hide mt-3 flex items-center gap-1 overflow-x-auto">
          {INTERVALS.map(i => (
            <button key={i} onClick={() => setTf(i)}
              className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${tf === i ? 'bg-brand-accent text-white' : 'text-slate-500 active:bg-white/5'}`}>
              {i}
            </button>
          ))}
        </div>

        {signalChips.length > 0 && (
          <div className="scrollbar-hide mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
            {signalChips.map(chip => (
              <button
                key={chip.id}
                onClick={() => setActiveSignal(chip.id === activeSignal ? null : chip.id)}
                className={`shrink-0 rounded-full border px-2 py-1 font-mono text-[8px] font-bold ${
                  activeSignal === chip.id
                    ? 'border-brand-accent/50 bg-brand-accent/15 text-brand-accent'
                    : 'border-white/10 bg-white/[0.03] text-slate-400'
                }`}
              >
                <span className={activeSignal === chip.id ? '' : chip.tone}>{chip.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className="relative min-h-0 flex-1 p-1"
        style={{ touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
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

          {visible.map((c, i) => {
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

          <polyline points={line(ema20.slice(start, end + 1))} fill="none" stroke="#38bdf8" strokeWidth="1.3" vectorEffect="non-scaling-stroke" opacity="0.9" />
          <polyline points={line(ema50.slice(start, end + 1))} fill="none" stroke="#f59e0b" strokeWidth="1.3" vectorEffect="non-scaling-stroke" opacity="0.85" />

          <line x1={PAD_L} y1={y(close)} x2={W - PAD_R} y2={y(close)} stroke={up ? '#10b981' : '#f43f5e'} strokeWidth="0.7" strokeDasharray="4 3" opacity="0.6" />
          <rect x={W - PAD_R + 2} y={y(close) - 9} width={PAD_R - 4} height="18" rx="3" fill={up ? '#065f46' : '#7f1d1d'} />
          <text x={W - PAD_R + 6} y={y(close) + 4} fill="#fff" fontSize="10" fontFamily="JetBrains Mono, monospace">{fmt(close)}</text>

          <text x={PAD_L} y={volTop - 6} fill="#52525b" fontSize="9" fontFamily="JetBrains Mono, monospace">VOLUME</text>
          <line x1={PAD_L} y1={volTop + VOL_H} x2={W - PAD_R} y2={volTop + VOL_H} stroke="rgba(255,255,255,0.12)" />

          {[0, Math.floor((visible.length - 1) / 2), visible.length - 1].map((idx, pos) => (
            <text
              key={`t-${idx}`}
              x={pos === 0 ? PAD_L : pos === 1 ? x(idx) : W - PAD_R}
              y={H - 4}
              textAnchor={pos === 0 ? 'start' : pos === 1 ? 'middle' : 'end'}
              fill="#71717a"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              {timeLabel(visible[idx].t)}
            </text>
          ))}

          {hover != null && selected && hover >= start && hover <= end && (
            <g>
              <line x1={x(hover - start)} y1={priceTop} x2={x(hover - start)} y2={volTop + VOL_H} stroke="#94a3b8" strokeWidth="0.7" strokeDasharray="3 3" opacity="0.55" />
              <line x1={PAD_L} y1={y(selected.close)} x2={W - PAD_R} y2={y(selected.close)} stroke="#94a3b8" strokeWidth="0.7" strokeDasharray="3 3" opacity="0.55" />
              <circle cx={x(hover - start)} cy={y(selected.close)} r="3.2" fill={selected.close >= selected.open ? '#10b981' : '#f43f5e'} stroke="#fff" strokeWidth="0.8" />
            </g>
          )}
        </svg>

        {selected && hover != null && hover >= start && hover <= end && (
          <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-lg border border-white/10 bg-[#09090b]/90 px-2 py-1.5 font-mono text-[8px] leading-relaxed text-slate-400 shadow-xl backdrop-blur">
            <div className="text-slate-300">{new Date(selected.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
            <div>O {fmt(selected.open)} · H {fmt(selected.high)}</div>
            <div>L {fmt(selected.low)} · C <span className={selected.close >= selected.open ? 'text-emerald-400' : 'text-rose-400'}>{fmt(selected.close)}</span></div>
            <div>V {fmt(selected.volume)}</div>
          </div>
        )}

        {activeSignal && signals && (
          <div className="absolute inset-x-2 bottom-2 z-20 rounded-xl border border-brand-accent/30 bg-[#09090b]/95 p-3 shadow-2xl backdrop-blur">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {activeSignal === 'bias' ? 'Composite bias' : active?.label}
                </div>
                {activeSignal === 'bias' ? (
                  <>
                    <div className={`mt-1 font-mono text-[22px] font-black ${biasTone}`}>{signals.up}% up</div>
                    <div className="font-mono text-[9px] text-slate-500">{signals.down}% down · {bias}</div>
                  </>
                ) : active ? (
                  <>
                    <div className={`mt-1 font-mono text-[18px] font-black ${active.direction === 'up' ? 'text-emerald-400' : active.direction === 'down' ? 'text-rose-400' : 'text-slate-300'}`}>{active.value}</div>
                    <div className="mt-0.5 text-[9px] leading-tight text-slate-500">{active.detail}</div>
                    <div className="mt-1 font-mono text-[8px] text-slate-500">
                      contribution {active.contribution >= 0 ? '+' : ''}{active.contribution.toFixed(1)} pts · {active.weight}
                    </div>
                  </>
                ) : null}
              </div>
              <button onClick={() => setActiveSignal(null)} className="rounded-md border border-white/10 p-1 text-slate-500 active:bg-white/10" aria-label="Close signal detail">
                <X size={12} />
              </button>
            </div>
            {activeSignal === 'bias' && (
              <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-emerald-500" style={{ width: `${signals.up}%` }} />
                <div className="h-full bg-rose-500" style={{ width: `${signals.down}%` }} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-white/5 p-3">
        <div className="flex gap-2">
          <button
            onClick={() => onAskAI(`Read this ${base} ${tf} chart. Use the live market, CVD, order flow, funding, positioning, liquidations and macro data. The composite bias is ${signals ? `${signals.up}% up / ${signals.down}% down` : 'not loaded'}. Explain structure, flow and the key levels to watch.`)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-2.5 text-[11px] font-bold text-white active:opacity-90"
          >
            <Sparkles size={12} /> Ask AI about this chart
          </button>
        </div>
        <p className="mt-1.5 text-center font-mono text-[8px] text-slate-500">
          Binance spot · drag to pan · tap for OHLC · {signals ? `${signals.up}% up bias` : 'loading bias'} · not investment advice
        </p>
      </div>
    </div>
  );
};

export default MobileChart;
