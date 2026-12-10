import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2, Minus, MousePointer2, RefreshCw, ShieldCheck, Sparkles, Square, Trash2, TrendingDown,
  TrendingUp, Undo2, X, ZoomIn, ZoomOut,
} from 'lucide-react';
import { getJson } from './api';
import { biasLabel, loadSignals, SignalBundle } from './signals';
import { buildAIContext } from './aiContext';
import CoinIcon from '../components/CoinIcon';
import { runAssistant } from '../utils/groq';
import type { PlanState } from './billing';
import MobileRiskModal from './MobileRiskModal';
import {
  AiChartRead, ChartDrawing, ChartPoint, ChartTool, computeLevels, drawingColor,
  parseAiRead, readDrawings, saveDrawings,
} from './chartTools';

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

const TOOLS: { id: ChartTool; label: string; icon: React.ReactNode }[] = [
  { id: 'cursor', label: 'Inspect and pan', icon: <MousePointer2 size={13} /> },
  { id: 'hline', label: 'Horizontal line', icon: <Minus size={13} /> },
  { id: 'trend', label: 'Trend line', icon: <TrendingUp size={13} /> },
  { id: 'zone', label: 'Support or resistance zone', icon: <Square size={13} /> },
];

const ANALYZE_KEY = 'qdm.analyze.usage.v1';
const ANALYZE_LIMITS: Record<PlanState['tier'], number> = { free: 2, ai: 10, desk: 30 };

function readAnalyzeUsage(): { day: string; count: number } {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const raw = JSON.parse(localStorage.getItem(ANALYZE_KEY) || '{}');
    return raw.day === day ? { day, count: Number(raw.count) || 0 } : { day, count: 0 };
  } catch {
    return { day, count: 0 };
  }
}

const MobileChart: React.FC<{
  symbol: string;
  plan: PlanState;
  onAskAI: (prompt: string) => void;
  onUpgrade: () => void;
  onOpenRisk: () => void;
}> = ({ symbol, plan, onAskAI, onUpgrade, onOpenRisk }) => {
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
  const [tool, setTool] = useState<ChartTool>('cursor');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [pending, setPending] = useState<ChartPoint[]>([]);
  const [ai, setAi] = useState<AiChartRead | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [analyzeUsage, setAnalyzeUsage] = useState(readAnalyzeUsage);
  const [riskOpen, setRiskOpen] = useState(false);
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
    setPending([]);
    setTool('cursor');
    setAi(null);
    setAiError(null);
    setDrawings(readDrawings(symbol, tf));
    load();
    loadSignalData();
    const id = setInterval(() => { load(); loadSignalData(); }, 30000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, tf]);

  useEffect(() => {
    saveDrawings(symbol, tf, drawings);
  }, [symbol, tf, drawings]);

  const lastIdx = candles.length - 1;
  const end = endIndex == null ? lastIdx : clamp(endIndex, Math.min(viewCount - 1, lastIdx), lastIdx);
  const start = Math.max(0, end - viewCount + 1);
  const visible = candles.slice(start, end + 1);
  const live = endIndex == null || end >= lastIdx;

  const close = visible[visible.length - 1]?.close || 0;
  const first = visible[0]?.close || close;
  const atrPct = (() => {
    const recent = visible.slice(-15);
    if (!recent.length || !close) return 1;
    const trs = recent.map((c, i, arr) => {
      if (i === 0) return c.high - c.low;
      const prev = arr[i - 1];
      return Math.max(c.high - c.low, Math.abs(c.high - prev.close), Math.abs(c.low - prev.close));
    });
    const atr = trs.reduce((a, b) => a + b, 0) / trs.length;
    return (atr / close) * 100;
  })();
  const change = first ? ((close / first) - 1) * 100 : 0;
  const up = change >= 0;
  const base = symbol.replace('USDT', '');
  const analyzeLimit = ANALYZE_LIMITS[plan.tier] || ANALYZE_LIMITS.free;
  const analyzeLeft = Math.max(0, analyzeLimit - analyzeUsage.count);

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
  const aiLevels = [ai?.entry, ai?.stop, ai?.target]
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  const rawMin = Math.min(...visible.map(c => c.low), ...aiLevels);
  const rawMax = Math.max(...visible.map(c => c.high), ...aiLevels);
  const chartPad = Math.max((rawMax - rawMin) * 0.02, rawMax * 0.0005);
  const min = rawMin - chartPad;
  const max = rawMax + chartPad;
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

  const xForTime = (t: number) => {
    if (!visible.length) return null;
    let best = 0;
    let bestDiff = Infinity;
    visible.forEach((c, i) => {
      const d = Math.abs(c.t - t);
      if (d < bestDiff) { bestDiff = d; best = i; }
    });
    return x(best);
  };

  const priceForY = (yy: number) => min + (1 - (yy - priceTop) / PRICE_H) * span;
  const timeForX = (xx: number) => {
    const rel = Math.round((xx - PAD_L - slot / 2) / slot);
    const idx = clamp(rel, 0, visible.length - 1);
    return visible[idx]?.t ?? Date.now();
  };

  const levelLine = (p: number, label: string, color: string, showLabel = true, side: 'left' | 'right' = 'left', fontSize = 8) => {
    if (p < min || p > max) return null;
    const yy = y(p);
    const width = Math.max(34, label.length * (fontSize * 0.62) + 8);
    const boxX = side === 'right' ? W - PAD_R - 4 - width : PAD_L + 2;
    return (
      <g key={`${label}-${p}-${side}`}>
        <line x1={PAD_L} y1={yy} x2={W - PAD_R} y2={yy} stroke={color} strokeWidth="0.9" strokeDasharray="6 4" opacity="0.85" />
        {showLabel && (
          <>
            <rect x={boxX} y={yy - fontSize * 0.8} width={width} height={fontSize * 1.6} rx="3" fill="#09090b" opacity="0.92" />
            <text x={side === 'right' ? boxX + width - 4 : boxX + 4} y={yy + fontSize * 0.35} textAnchor={side === 'right' ? 'end' : 'start'} fill={color} fontSize={fontSize} fontFamily="JetBrains Mono, monospace">{label}</text>
          </>
        )}
      </g>
    );
  };

  const renderDrawing = (d: ChartDrawing) => {
    if (d.type === 'hline') {
      const p = d.points[0]?.p;
      if (!Number.isFinite(p)) return null;
      return levelLine(p, 'LINE', d.color);
    }
    if (d.type === 'trend' && d.points.length >= 2) {
      const x1 = xForTime(d.points[0].t);
      const x2 = xForTime(d.points[1].t);
      if (x1 == null || x2 == null) return null;
      return (
        <g key={d.id}>
          <line x1={x1} y1={y(d.points[0].p)} x2={x2} y2={y(d.points[1].p)} stroke={d.color} strokeWidth="1.6" />
          <circle cx={x1} cy={y(d.points[0].p)} r="3" fill={d.color} stroke="#fff" strokeWidth="0.7" />
          <circle cx={x2} cy={y(d.points[1].p)} r="3" fill={d.color} stroke="#fff" strokeWidth="0.7" />
        </g>
      );
    }
    if (d.type === 'zone' && d.points.length >= 2) {
      const x1 = xForTime(d.points[0].t);
      const x2 = xForTime(d.points[1].t);
      if (x1 == null || x2 == null) return null;
      const y1 = y(d.points[0].p);
      const y2 = y(d.points[1].p);
      return (
        <g key={d.id}>
          <rect
            x={Math.min(x1, x2)} y={Math.min(y1, y2)}
            width={Math.abs(x2 - x1)} height={Math.max(2, Math.abs(y2 - y1))}
            fill={d.color} opacity="0.12" stroke={d.color} strokeWidth="0.8" strokeDasharray="3 3"
          />
        </g>
      );
    }
    return null;
  };

  const absoluteHover = (clientX: number, rect: DOMRect) => {
    const px = ((clientX - rect.left) / rect.width) * W;
    const rel = Math.round((px - PAD_L - slot / 2) / slot);
    if (rel < 0 || rel >= visible.length) return null;
    return start + rel;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tool !== 'cursor') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, end, moved: false };
    setHover(null);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || tool !== 'cursor') return;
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
    if (tool !== 'cursor') {
      const rect = e.currentTarget.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * W;
      const py = ((e.clientY - rect.top) / rect.height) * H;
      if (px < PAD_L || px > W - PAD_R || py < priceTop || py > priceTop + PRICE_H + VOL_H) return;
      const point: ChartPoint = { t: timeForX(px), p: Number(priceForY(py).toFixed(2)) };
      if (tool === 'hline') {
        setDrawings(prev => [...prev, { id: `${Date.now()}-h`, type: 'hline', points: [point], color: drawingColor('hline') }]);
        setPending([]);
        setTool('cursor');
        return;
      }
      const next = [...pending, point];
      if (next.length < 2) {
        setPending(next);
      } else {
        setDrawings(prev => [...prev, { id: `${Date.now()}-${tool}`, type: tool, points: next, color: drawingColor(tool) }]);
        setPending([]);
        setTool('cursor');
      }
      return;
    }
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

  const chooseTool = (next: ChartTool) => {
    setTool(next);
    setPending([]);
    setHover(null);
  };

  const undo = () => setDrawings(prev => prev.slice(0, -1));
  const clearDrawings = () => {
    if (drawings.length && !window.confirm('Clear all drawings on this symbol and timeframe?')) return;
    setDrawings([]);
    setPending([]);
    setTool('cursor');
  };

  const analyze = async () => {
    if (aiBusy) return;
    if (analyzeLeft <= 0) {
      setAiError('Daily AI chart-read limit reached. Upgrade for more.');
      return;
    }
    setAiBusy(true);
    setAiError(null);
    setActiveSignal(null);
    let used = false;
    try {
      const context = await buildAIContext(symbol);
      const prompt = `Analyze this ${base} ${tf} chart. The composite bias is ${signals ? `${signals.up}% up / ${signals.down}% down` : 'not loaded'}. Use the live DATA. Return ONLY a compact JSON object, no markdown or code fences, with keys: action ("long", "short" or "wait"), bias ("bullish", "bearish" or "neutral"), confidence (0-100), entry (one price), stop (one price), target (one price), invalidation (one price), support (array of 2-3 prices below the current price), resistance (array of 2-3 prices above the current price), forecast (one short sentence). Start with the action. Your action must agree with the higher-probability side of the composite unless you explicitly say "conflict" and explain it. Choose LONG or SHORT unless the data is genuinely balanced. If you choose WAIT, give the exact trigger price for a long and a short. Use only prices supported by the data or the visible structure. Do not dodge the question.`;
      const raw = await runAssistant([{ role: 'user', content: prompt }], context);
      const fallback = computeLevels(visible, close);
      const parsed = parseAiRead(raw, fallback, close);
      if (signals) {
        const composite = signals.up >= 55 ? 'long' : signals.up <= 45 ? 'short' : 'wait';
        if (composite !== 'wait' && parsed.action !== composite) {
          parsed.action = composite;
          parsed.bias = composite === 'long' ? 'bullish' : 'bearish';
          parsed.confidence = composite === 'long' ? signals.up : signals.down;
          parsed.entry = close;
          parsed.stop = composite === 'short' ? parsed.resistance[0] : parsed.support[0];
          parsed.target = composite === 'short' ? parsed.support[0] : parsed.resistance[0];
          parsed.invalidation = parsed.stop;
          parsed.forecast = `Composite ${signals.up}% up / ${signals.down}% down. ${composite.toUpperCase()} bias, entry ${fmt(close)}, stop ${fmt(parsed.stop || close)}, target ${fmt(parsed.target || close)}.`;
        }
      }
      setAi(parsed);
      used = true;
    } catch {
      const fallback = computeLevels(visible, close);
      setAi({
        action: 'wait',
        bias: 'neutral',
        confidence: 50,
        support: fallback.support,
        resistance: fallback.resistance,
        forecast: 'AI read unavailable. Showing deterministic swing levels.',
      });
      setAiError('AI read unavailable — showing chart levels.');
    } finally {
      if (used) {
        const next = { day: new Date().toISOString().slice(0, 10), count: analyzeUsage.count + 1 };
        setAnalyzeUsage(next);
        try { localStorage.setItem(ANALYZE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      }
      setAiBusy(false);
    }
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

  const actionTone = ai?.action === 'long' ? 'text-emerald-400' : ai?.action === 'short' ? 'text-rose-400' : 'text-amber-400';
  const target = ai?.target != null && Number.isFinite(ai.target) ? clamp(ai.target, min, max) : null;
  const entryLevel = ai?.entry != null && Number.isFinite(ai.entry) ? clamp(ai.entry, min, max) : null;
  const stopLevel = ai?.stop != null && Number.isFinite(ai.stop) ? clamp(ai.stop, min, max) : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-white/5 px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CoinIcon symbol={base} size={16} />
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
              <ZoomOut size={12} />
            </button>
            <button onClick={() => zoom(1)} className="rounded-lg border border-white/10 p-1.5 text-slate-400 active:bg-white/10" aria-label="Zoom in">
              <ZoomIn size={12} />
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
                onClick={() => { setActiveSignal(chip.id === activeSignal ? null : chip.id); }}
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

      <div className="scrollbar-hide flex items-center gap-1 border-b border-white/5 px-3 py-1.5">
        {TOOLS.map(t => (
          <button
            key={t.id}
            onClick={() => chooseTool(t.id)}
            aria-label={t.label}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
              tool === t.id ? 'border-brand-accent bg-brand-accent text-white' : 'border-white/10 bg-white/[0.03] text-slate-400'
            }`}
          >
            {t.icon}
          </button>
        ))}
        <button onClick={undo} disabled={!drawings.length} aria-label="Undo drawing" className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-slate-400 disabled:opacity-30">
          <Undo2 size={13} />
        </button>
        <button onClick={clearDrawings} disabled={!drawings.length} aria-label="Clear drawings" className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-slate-400 disabled:opacity-30">
          <Trash2 size={13} />
        </button>
        <button
          onClick={analyze}
          disabled={aiBusy || analyzeLeft <= 0}
          title={`${analyzeLeft}/${analyzeLimit} AI chart reads left today`}
          className="ml-auto flex items-center gap-1 rounded-lg bg-gradient-to-r from-brand-accent to-purple-500 px-2.5 py-1.5 text-[9px] font-bold text-white active:opacity-90 disabled:opacity-60"
        >
          {aiBusy ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
          {aiBusy ? 'AI analyzing…' : analyzeLeft <= 0 ? 'Limit' : ai ? 'Refresh AI read' : 'AI Analyze'}
        </button>
      </div>

      {analyzeLeft <= 0 && (
        <div className="flex items-center justify-between border-b border-amber-500/20 bg-amber-500/10 px-3 py-1 font-mono text-[8px] text-amber-300">
          <span>Daily AI chart-read limit reached ({analyzeLimit}/{analyzeLimit}).</span>
          {plan.tier !== 'desk' && <button onClick={onUpgrade} className="font-bold underline">Upgrade</button>}
        </div>
      )}

      {ai && (ai.entry != null || ai.stop != null || ai.target != null) && (
        <div className="scrollbar-hide flex gap-1.5 overflow-x-auto border-b border-white/5 bg-black/20 px-3 py-1.5">
          {ai.entry != null && <span className="shrink-0 rounded-md border border-sky-400/25 bg-sky-400/10 px-2 py-1 font-mono text-[9px] font-bold text-sky-300">ENTRY {fmt(ai.entry)}</span>}
          {ai.stop != null && <span className="shrink-0 rounded-md border border-rose-400/25 bg-rose-400/10 px-2 py-1 font-mono text-[9px] font-bold text-rose-300">STOP {fmt(ai.stop)}</span>}
          {ai.target != null && <span className="shrink-0 rounded-md border border-emerald-400/25 bg-emerald-400/10 px-2 py-1 font-mono text-[9px] font-bold text-emerald-300">TP {fmt(ai.target)}</span>}
        </div>
      )}

      {tool !== 'cursor' && (
        <div className="border-b border-brand-accent/20 bg-brand-accent/10 px-3 py-1 font-mono text-[8px] text-brand-accent">
          {pending.length ? 'Tap the second point to finish' : tool === 'hline' ? 'Tap a price level' : 'Tap the first point'}
        </div>
      )}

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

          {entryLevel != null && levelLine(entryLevel, 'ENTRY', '#60a5fa', true, 'left', 13)}
          {stopLevel != null && levelLine(stopLevel, 'STOP', '#f43f5e', true, 'left', 13)}
          {target != null && levelLine(target, 'TP', '#34d399', true, 'left', 13)}

          {target != null && (
            <g opacity="0.9">
              <rect
                x={x(visible.length - 1)} y={Math.min(y(close), y(target))}
                width={Math.max(4, W - PAD_R - x(visible.length - 1))}
                height={Math.max(2, Math.abs(y(target) - y(close)))}
                fill="#34d399" opacity="0.07"
              />
              <line x1={x(visible.length - 1)} y1={y(close)} x2={W - PAD_R - 6} y2={y(target)} stroke="#34d399" strokeWidth="1.3" strokeDasharray="6 4" />
              <polygon points={`${W - PAD_R - 6},${y(target)} ${W - PAD_R - 14},${y(target) - 4} ${W - PAD_R - 14},${y(target) + 4}`} fill="#34d399" />
            </g>
          )}

          {ai?.support.map((p, i) => levelLine(p, `S${i + 1}`, '#10b981', i === 0, 'right'))}
          {ai?.resistance.map((p, i) => levelLine(p, `R${i + 1}`, '#f43f5e', i === 0, 'right'))}
          {drawings.map(renderDrawing)}
          {pending.length === 1 && (
            <circle cx={xForTime(pending[0].t) ?? PAD_L} cy={y(pending[0].p)} r="4" fill="#a855f7" stroke="#fff" strokeWidth="1" />
          )}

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
                    <div className="mt-1 font-mono text-[8px] text-slate-600">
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

      {ai && (
        <div className="border-t border-white/5 px-3 py-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`font-mono text-[15px] font-black uppercase ${actionTone}`}>{ai.action}</span>
              <span className="font-mono text-[9px] text-slate-400">{ai.bias} · {ai.confidence}% confidence</span>
              <span className="rounded bg-white/5 px-1 py-0.5 font-mono text-[7px] uppercase tracking-wider text-slate-500">AI read</span>
            </div>
            <button onClick={() => setAi(null)} className="rounded border border-white/10 p-1 text-slate-500 active:bg-white/10" aria-label="Close AI chart read">
              <X size={11} />
            </button>
          </div>
          <p className="mt-1 line-clamp-2 text-[9px] leading-relaxed text-slate-400">{ai.forecast}</p>
          <div className="scrollbar-hide mt-1 flex gap-1 overflow-x-auto">
            {ai.entry != null && <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[8px] text-slate-300">entry {fmt(ai.entry)}</span>}
            {ai.stop != null && <span className="shrink-0 rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[8px] text-rose-400">stop {fmt(ai.stop)}</span>}
            {ai.support.map((p, i) => <span key={`s${i}`} className="shrink-0 rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[8px] text-emerald-400">S{i + 1} {fmt(p)}</span>)}
            {ai.resistance.map((p, i) => <span key={`r${i}`} className="shrink-0 rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[8px] text-rose-400">R{i + 1} {fmt(p)}</span>)}
            {ai.target != null && <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[8px] text-slate-300">target {fmt(ai.target)}</span>}
          </div>
          {aiError && <div className="mt-1 font-mono text-[8px] text-amber-400">{aiError}</div>}
        </div>
      )}

      <div className="border-t border-white/5 p-3">
        <div className="flex gap-2">
          <button
            onClick={() => setRiskOpen(true)}
            className="flex w-24 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 py-2.5 text-[10px] font-bold text-emerald-300 active:bg-emerald-500/20"
          >
            <ShieldCheck size={12} /> Risk
          </button>
          <button
            onClick={() => onAskAI(`Read this ${base} ${tf} chart. Use the live market, CVD, order flow, funding, positioning, liquidations and macro data. The composite bias is ${signals ? `${signals.up}% up / ${signals.down}% down` : 'not loaded'}. Give a clear long, short or wait call with confidence, entry, invalidation and the key levels. Do not dodge the question.`)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-2.5 text-[11px] font-bold text-white active:opacity-90"
          >
            <Sparkles size={12} /> Ask AI about this chart
          </button>
        </div>
        <p className="mt-1.5 text-center font-mono text-[8px] text-slate-600">
          Binance spot · drag to pan · draw levels · {analyzeLeft}/{analyzeLimit} AI reads left · not investment advice
        </p>
      </div>

      <MobileRiskModal
        open={riskOpen}
        symbol={symbol}
        price={close}
        atrPct={atrPct}
        entry={ai?.entry}
        stop={ai?.stop}
        onClose={() => setRiskOpen(false)}
        onOpenFull={() => { setRiskOpen(false); onOpenRisk(); }}
      />
    </div>
  );
};

export default MobileChart;
