import React, { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { useStore } from '../store';
import { cachedJson } from '../utils/cachedFetch';

interface Point { t: number; close: number; volume_usd: number; delta_usd: number; cvd_usd: number }
interface VenueCvd { trades?: number; buy_usd?: number; sell_usd?: number; delta_usd?: number; cvd_usd?: number; buy_ratio?: number; error?: string }
interface Summary {
  cvd_usd?: number; delta_usd?: number; buy_ratio?: number; divergence?: string; price_change_pct?: number;
  spot_cvd_usd?: number; perp_cvd_usd?: number; spot_delta_usd?: number; perp_delta_usd?: number;
  spot_buy_ratio?: number; perp_buy_ratio?: number; control?: string;
}
interface CvdResponse {
  as_of: string;
  interval: string;
  series: Point[];
  spot_series?: Point[];
  perp_series?: Point[];
  summary?: Summary;
  venues?: Record<string, VenueCvd>;
  error?: string;
}

const usd = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
};

const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
type Interval = (typeof INTERVALS)[number];

const CVDChart: React.FC = () => {
  const symbol = useStore(s => s.config.activeSymbol) || 'BTCUSDT';
  const [interval, setInterval] = useState<Interval>('5m');
  const [data, setData] = useState<CvdResponse | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    try {
      const res = await cachedJson<CvdResponse>(`/cvd?symbol=${symbol}&interval=${interval}&limit=96`, {
        ttlMs: 30000,
        timeoutMs: 45000,
      });
      setData(res);
    } catch {
      setData(null);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    setData(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, interval]);

  const series = data?.series || [];
  const spotSeries = data?.spot_series || [];
  const perpSeries = data?.perp_series || [];
  if (series.length < 2) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-slate-500">
        <Activity size={18} />
        {busy ? 'Loading CVD…' : 'CVD is unavailable for this symbol.'}
      </div>
    );
  }

  const W = 1000, H = 400, PAD_L = 8, PAD_R = 76, PAD_T = 18, PAD_B = 40;
  const allValues = [...series, ...spotSeries, ...perpSeries].map(s => s.cvd_usd);
  const rawMin = Math.min(...allValues, 0);
  const rawMax = Math.max(...allValues, 0);
  const span = rawMax - rawMin || 1;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;
  const xFor = (i: number, len: number) => PAD_L + (len <= 1 ? 0 : (i / (len - 1))) * innerW;
  const y = (v: number) => PAD_T + (1 - (v - rawMin) / span) * innerH;
  const pathFor = (rows: Point[]) => rows.map((p, i) => `${xFor(i, rows.length)},${y(p.cvd_usd)}`).join(' ');
  const last = series[series.length - 1];
  const summary = data?.summary || {};
  const zeroY = y(0);
  const totalPts = pathFor(series);
  const spotPts = pathFor(spotSeries);
  const perpPts = pathFor(perpSeries);
  const id = `cvd-grad-${symbol}`;
  const divergence = summary.divergence || 'neutral';
  const divColor = divergence.includes('bullish') ? 'text-emerald-400'
    : divergence.includes('bearish') ? 'text-rose-400' : 'text-slate-400';
  const buyPct = summary.buy_ratio != null ? Math.round(summary.buy_ratio * 100) : 50;
  const control = summary.control || (buyPct >= 55 ? 'buyers' : buyPct <= 45 ? 'sellers' : 'balanced');
  const controlLabel = control === 'buyers' ? 'Buyers in control' : control === 'sellers' ? 'Sellers in control' : 'Balanced';
  const controlTone = control === 'buyers' ? 'text-emerald-400' : control === 'sellers' ? 'text-rose-400' : 'text-amber-300';
  const spotBuy = summary.spot_buy_ratio != null ? Math.round(summary.spot_buy_ratio * 100) : null;
  const perpBuy = summary.perp_buy_ratio != null ? Math.round(summary.perp_buy_ratio * 100) : null;

  const venueRows = Object.entries(data?.venues || {});
  const label: Record<string, string> = { binance: 'Binance', coinbase: 'Coinbase', hyperliquid: 'Hyperliquid' };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-bold tracking-wider text-white">CVD · {interval}</span>
          <span className="font-mono text-[12px] tabular-nums text-slate-100">
            {last.cvd_usd >= 0 ? '+' : ''}{usd(last.cvd_usd)}
          </span>
          <span className={`font-mono text-[10px] tabular-nums ${last.delta_usd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            Δ {last.delta_usd >= 0 ? '+' : ''}{usd(last.delta_usd)}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[9px] text-slate-500">
          <span>buy {buyPct}%</span>
          <span className={divColor}>{divergence.replace('_', ' ')}</span>
          <button onClick={load} disabled={busy} className="rounded p-1 text-slate-500 hover:text-white disabled:opacity-50" title="Refresh CVD">
            <RefreshCw size={11} className={busy ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="scrollbar-hide flex items-center gap-1 border-b border-white/5 px-3 py-1.5">
        {INTERVALS.map(tf => (
          <button
            key={tf}
            onClick={() => setInterval(tf)}
            className={`rounded px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
              interval === tf ? 'bg-brand-accent text-white' : 'text-slate-500 hover:bg-white/5 hover:text-slate-300'
            }`}
          >
            {tf}
          </button>
        ))}
        <span className="ml-auto font-mono text-[8px] text-slate-600">
          {data?.as_of ? new Date(data.as_of).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-b border-white/5 px-3 py-1.5 font-mono text-[8px] text-slate-500">
        <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-3 bg-sky-400" /> Spot {summary.spot_cvd_usd != null ? usd(summary.spot_cvd_usd) : '—'}</span>
        <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-3 bg-amber-400" /> Perp {summary.perp_cvd_usd != null ? usd(summary.perp_cvd_usd) : '—'}</span>
        <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-3 bg-white" /> Total</span>
        <span className="ml-auto">combined spot + perp taker flow</span>
      </div>

      <div className="min-h-0 flex-1 p-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e4e4e7" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#e4e4e7" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map(g => {
            const yy = PAD_T + g * innerH;
            const v = rawMax - g * span;
            return (
              <g key={g}>
                <line x1={PAD_L} y1={yy} x2={W - PAD_R} y2={yy} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
                <text x={W - PAD_R + 6} y={yy + 3} fill="#64748b" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {usd(v)}
                </text>
              </g>
            );
          })}
          <line x1={PAD_L} y1={zeroY} x2={W - PAD_R} y2={zeroY} stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />
          <polygon points={`${xFor(0, series.length)},${zeroY} ${totalPts} ${xFor(series.length - 1, series.length)},${zeroY}`} fill={`url(#${id})`} />
          {spotSeries.length > 1 && <polyline points={spotPts} fill="none" stroke="#38bdf8" strokeWidth="1.3" vectorEffect="non-scaling-stroke" opacity="0.9" />}
          {perpSeries.length > 1 && <polyline points={perpPts} fill="none" stroke="#f59e0b" strokeWidth="1.3" vectorEffect="non-scaling-stroke" opacity="0.9" />}
          <polyline points={totalPts} fill="none" stroke="#e4e4e7" strokeWidth="1.7" vectorEffect="non-scaling-stroke" />
          <line x1={PAD_L} y1={y(last.cvd_usd)} x2={W - PAD_R} y2={y(last.cvd_usd)} stroke="#e4e4e7" strokeWidth="0.7" strokeDasharray="4 4" opacity="0.55" />
          <rect x={W - PAD_R + 2} y={y(last.cvd_usd) - 9} width={PAD_R - 4} height="18" rx="3" fill="#27272a" />
          <text x={W - PAD_R + 6} y={y(last.cvd_usd) + 4} fill="#fff" fontSize="10" fontFamily="JetBrains Mono, monospace">
            {usd(last.cvd_usd)}
          </text>
        </svg>
      </div>

      <div className="border-t border-white/5 px-3 py-3">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Seller / buyer control</span>
          <span className={`font-mono text-[10px] font-bold ${controlTone}`}>{controlLabel}</span>
        </div>
        <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-gradient-to-r from-rose-500/70 via-slate-700 to-emerald-500/70">
          <div className="absolute top-1/2 h-4 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" style={{ left: `${buyPct}%` }} />
        </div>
        <div className="mt-1 flex items-center justify-between font-mono text-[9px]">
          <span className="text-rose-400">Sellers {100 - buyPct}%</span>
          <span className="text-slate-500">{usd(summary.spot_delta_usd || 0)} spot · {usd(summary.perp_delta_usd || 0)} perp</span>
          <span className="text-emerald-400">Buyers {buyPct}%</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 px-3 py-2">
        <span className="rounded-md border border-sky-500/20 bg-sky-500/10 px-2 py-1 font-mono text-[9px] text-sky-300">
          spot buy {spotBuy != null ? `${spotBuy}%` : '—'}
        </span>
        <span className="rounded-md border border-amber-500/20 bg-amber-500/10 px-2 py-1 font-mono text-[9px] text-amber-300">
          perp buy {perpBuy != null ? `${perpBuy}%` : '—'}
        </span>
        {venueRows.map(([name, v]) => (
          <span key={name} className="flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 font-mono text-[9px]">
            <span className="text-slate-500">{label[name] || name}</span>
            {v.error ? <span className="text-slate-600">—</span> : (
              <span className={Number(v.delta_usd) >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {Number(v.delta_usd) >= 0 ? '+' : ''}{usd(Number(v.delta_usd) || 0)}
              </span>
            )}
            {v.buy_ratio != null && <span className="text-slate-600">{Math.round(v.buy_ratio * 100)}%</span>}
          </span>
        ))}
        <span className="ml-auto font-mono text-[9px] text-slate-600">
          {summary.price_change_pct != null ? `price ${summary.price_change_pct >= 0 ? '+' : ''}${summary.price_change_pct.toFixed(2)}%` : ''}
        </span>
      </div>
    </div>
  );
};

export default CVDChart;
