import React, { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { useStore } from '../store';
import { cachedJson } from '../utils/cachedFetch';

interface Point { t: number; close: number; volume_usd: number; delta_usd: number; cvd_usd: number }
interface VenueCvd { trades?: number; buy_usd?: number; sell_usd?: number; delta_usd?: number; cvd_usd?: number; buy_ratio?: number; error?: string }
interface CvdResponse {
  as_of: string;
  interval: string;
  series: Point[];
  summary?: { cvd_usd?: number; delta_usd?: number; buy_ratio?: number; divergence?: string; price_change_pct?: number };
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

const CVDChart: React.FC = () => {
  const symbol = useStore(s => s.config.activeSymbol) || 'BTCUSDT';
  const [data, setData] = useState<CvdResponse | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    try {
      const res = await cachedJson<CvdResponse>(`/cvd?symbol=${symbol}&interval=5m&limit=96`, {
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

  useEffect(() => { load(); }, [symbol]);

  const series = data?.series || [];
  if (series.length < 2) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-slate-500">
        <Activity size={18} />
        {busy ? 'Loading CVD…' : 'CVD is unavailable for this symbol.'}
      </div>
    );
  }

  const W = 1000, H = 400, PAD_L = 8, PAD_R = 76, PAD_T = 18, PAD_B = 40;
  const values = series.map(s => s.cvd_usd);
  const rawMin = Math.min(...values, 0);
  const rawMax = Math.max(...values, 0);
  const span = rawMax - rawMin || 1;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;
  const x = (i: number) => PAD_L + (i / (series.length - 1)) * innerW;
  const y = (v: number) => PAD_T + (1 - (v - rawMin) / span) * innerH;
  const last = series[series.length - 1];
  const summary = data?.summary || {};
  const up = (last.cvd_usd || 0) >= 0;
  const color = up ? '#10b981' : '#f43f5e';
  const zeroY = y(0);
  const pts = series.map((s, i) => `${x(i)},${y(s.cvd_usd)}`).join(' ');
  const id = `cvd-grad-${symbol}`;
  const divergence = summary.divergence || 'neutral';
  const divColor = divergence.includes('bullish') ? 'text-emerald-400'
    : divergence.includes('bearish') ? 'text-rose-400' : 'text-slate-400';

  const venueRows = Object.entries(data?.venues || {});
  const label: Record<string, string> = { binance: 'Binance', coinbase: 'Coinbase', hyperliquid: 'Hyperliquid' };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-bold tracking-wider text-white">CVD · 5m</span>
          <span className={`font-mono text-[12px] tabular-nums ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
            {last.cvd_usd >= 0 ? '+' : ''}{usd(last.cvd_usd)}
          </span>
          <span className={`font-mono text-[10px] ${last.delta_usd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            Δ {last.delta_usd >= 0 ? '+' : ''}{usd(last.delta_usd)}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[9px] text-slate-500">
          <span>buy {summary.buy_ratio != null ? `${(summary.buy_ratio * 100).toFixed(0)}%` : '—'}</span>
          <span className={divColor}>{divergence.replace('_', ' ')}</span>
          <button onClick={load} disabled={busy} className="rounded p-1 text-slate-500 hover:text-white disabled:opacity-50" title="Refresh CVD">
            <RefreshCw size={11} className={busy ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 p-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.26" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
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
          <polygon points={`${x(0)},${zeroY} ${pts} ${x(series.length - 1)},${zeroY}`} fill={`url(#${id})`} />
          <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
          <line x1={PAD_L} y1={y(last.cvd_usd)} x2={W - PAD_R} y2={y(last.cvd_usd)} stroke={color} strokeWidth="0.7" strokeDasharray="4 4" opacity="0.6" />
          <rect x={W - PAD_R + 2} y={y(last.cvd_usd) - 9} width={PAD_R - 4} height="18" rx="3" fill={up ? '#065f46' : '#7f1d1d'} />
          <text x={W - PAD_R + 6} y={y(last.cvd_usd) + 4} fill="#fff" fontSize="10" fontFamily="JetBrains Mono, monospace">
            {usd(last.cvd_usd)}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 px-3 py-2">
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
