import React, { useEffect, useMemo, useState } from 'react';
import { Activity, RefreshCw, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { getJson } from './api';
import { usd } from './MobileUI';
import CoinIcon from '../components/CoinIcon';
import VenueIcon from '../components/VenueIcon';

type Tf = '1m' | '5m' | '15m' | '1h' | '4h';
const TFS: Tf[] = ['1m', '5m', '15m', '1h', '4h'];

interface Point { t: number; close: number; volume_usd: number; delta_usd: number; cvd_usd: number }
interface Venue {
  trades?: number; buy_usd?: number; sell_usd?: number; delta_usd?: number;
  cvd_usd?: number; buy_ratio?: number; error?: string;
}
interface CvdResponse {
  as_of: string; interval: string; series: Point[];
  summary?: { cvd_usd?: number; delta_usd?: number; buy_ratio?: number; divergence?: string; price_change_pct?: number };
  venues?: Record<string, Venue>; error?: string;
}

const VENUE_LABEL: Record<string, string> = {
  binance: 'Binance', coinbase: 'Coinbase', hyperliquid: 'Hyperliquid',
};

const MobileCVD: React.FC<{ symbol: string; onAskAI?: (prompt: string) => void }> = ({ symbol, onAskAI }) => {
  const [tf, setTf] = useState<Tf>('5m');
  const [data, setData] = useState<CvdResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getJson<CvdResponse>(
        `/cvd?symbol=${symbol}&interval=${tf}&limit=120`,
        { ttlMs: 25000, timeoutMs: 25000 },
      );
      setData(res);
      setError(res?.error || null);
    } catch {
      setError('CVD feed unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setData(null);
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, tf]);

  const series = data?.series || [];
  const last = series[series.length - 1];
  const summary = data?.summary || {};
  const up = (last?.cvd_usd || 0) >= 0;
  const color = up ? '#10b981' : '#f43f5e';
  const divergence = String(summary.divergence || 'neutral');
  const divTone = divergence.includes('bullish') ? 'text-emerald-400'
    : divergence.includes('bearish') ? 'text-rose-400' : 'text-slate-400';

  const chart = useMemo(() => {
    const W = 1000, H = 430, PAD_L = 8, PAD_R = 82, PAD_T = 18, PAD_B = 30;
    if (series.length < 2) return null;
    const values = series.map(s => s.cvd_usd);
    const lo = Math.min(...values, 0);
    const hi = Math.max(...values, 0);
    const span = (hi - lo) || 1;
    const innerW = W - PAD_L - PAD_R;
    const innerH = H - PAD_T - PAD_B;
    const x = (i: number) => PAD_L + (i / (series.length - 1)) * innerW;
    const y = (v: number) => PAD_T + (1 - (v - lo) / span) * innerH;
    const pts = series.map((s, i) => `${x(i)},${y(s.cvd_usd)}`).join(' ');
    return { W, H, PAD_L, PAD_R, PAD_T, PAD_B, innerW, innerH, lo, hi, span, x, y, pts, zeroY: y(0) };
  }, [series]);

  if (!series.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <Activity size={22} className={loading ? 'animate-pulse text-brand-accent' : 'text-slate-500'} />
        <div className="text-[13px] font-bold text-white">{error ? 'CVD unavailable' : 'Loading CVD…'}</div>
        <div className="font-mono text-[10px] text-slate-500">{error || 'cumulative volume delta'}</div>
        {error && (
          <button onClick={load} className="rounded-lg border border-white/10 px-3 py-1.5 text-[10px] text-slate-300 active:bg-white/10">
            Retry
          </button>
        )}
      </div>
    );
  }

  const venues = Object.entries(data?.venues || {});

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-white/5 px-4 py-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-bold text-white">CVD</h1>
              <span className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-slate-400">
                <CoinIcon symbol={symbol} size={11} /> {tf} · {symbol.replace('USDT', '')}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[8px] text-slate-500">
              cumulative volume delta · {data?.as_of ? new Date(data.as_of).toLocaleTimeString([], { hour12: false }) : 'live'}
            </p>
          </div>
          <button onClick={load} disabled={loading} className="rounded-lg border border-white/10 p-2 text-slate-400 active:bg-white/10 disabled:opacity-50" aria-label="Refresh CVD">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <div className={`font-mono text-[26px] font-black leading-none ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
              {last.cvd_usd >= 0 ? '+' : ''}{usd(last.cvd_usd)}
            </div>
            <div className="mt-1 flex items-center gap-2 font-mono text-[9px]">
              <span className={last.delta_usd >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {last.delta_usd >= 0 ? <TrendingUp size={9} className="inline" /> : <TrendingDown size={9} className="inline" />}
                {' '}{last.delta_usd >= 0 ? '+' : ''}{usd(last.delta_usd)} last bar
              </span>
              <span className="text-slate-500">buy {summary.buy_ratio != null ? `${(summary.buy_ratio * 100).toFixed(0)}%` : '—'}</span>
            </div>
          </div>
          <div className="text-right">
            <div className={`font-mono text-[9px] font-bold uppercase tracking-wider ${divTone}`}>{divergence.replace(/_/g, ' ')}</div>
            <div className="font-mono text-[8px] text-slate-500">
              price {summary.price_change_pct != null ? `${summary.price_change_pct >= 0 ? '+' : ''}${summary.price_change_pct.toFixed(2)}%` : '—'}
            </div>
          </div>
        </div>

        <div className="scrollbar-hide mt-3 flex gap-1 overflow-x-auto">
          {TFS.map(t => (
            <button key={t} onClick={() => setTf(t)}
              className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${tf === t ? 'bg-brand-accent text-white' : 'text-slate-500 active:bg-white/5'}`}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="relative min-h-0 flex-1 p-1">
        {chart && (
          <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="h-full w-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id="cvd-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map(g => {
              const yy = chart.PAD_T + g * chart.innerH;
              const v = chart.hi - g * chart.span;
              return (
                <g key={g}>
                  <line x1={chart.PAD_L} y1={yy} x2={chart.W - chart.PAD_R} y2={yy} stroke="rgba(255,255,255,0.055)" strokeDasharray="3 4" />
                  <text x={chart.W - chart.PAD_R + 6} y={yy + 3} fill="#64748b" fontSize="10" fontFamily="JetBrains Mono, monospace">{usd(v)}</text>
                </g>
              );
            })}
            <line x1={chart.PAD_L} y1={chart.zeroY} x2={chart.W - chart.PAD_R} y2={chart.zeroY} stroke="rgba(255,255,255,0.24)" strokeWidth="0.8" />
            <polygon points={`${chart.x(0)},${chart.zeroY} ${chart.pts} ${chart.x(series.length - 1)},${chart.zeroY}`} fill="url(#cvd-fill)" />
            <polyline points={chart.pts} fill="none" stroke={color} strokeWidth="1.7" vectorEffect="non-scaling-stroke" />
            <line x1={chart.PAD_L} y1={chart.y(last.cvd_usd)} x2={chart.W - chart.PAD_R} y2={chart.y(last.cvd_usd)} stroke={color} strokeWidth="0.7" strokeDasharray="4 4" opacity="0.6" />
            <rect x={chart.W - chart.PAD_R + 2} y={chart.y(last.cvd_usd) - 9} width={chart.PAD_R - 4} height="18" rx="3" fill={up ? '#065f46' : '#7f1d1d'} />
            <text x={chart.W - chart.PAD_R + 6} y={chart.y(last.cvd_usd) + 4} fill="#fff" fontSize="10" fontFamily="JetBrains Mono, monospace">{usd(last.cvd_usd)}</text>
            {[0, Math.floor((series.length - 1) / 2), series.length - 1].map((idx, pos) => (
              <text key={idx} x={pos === 0 ? chart.PAD_L : pos === 1 ? chart.x(idx) : chart.W - chart.PAD_R}
                y={chart.H - 6} textAnchor={pos === 0 ? 'start' : pos === 1 ? 'middle' : 'end'}
                fill="#71717a" fontSize="9" fontFamily="JetBrains Mono, monospace">
                {new Date(series[idx].t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </text>
            ))}
          </svg>
        )}
      </div>

      <div className="border-t border-white/5 px-3 py-2">
        <div className="grid grid-cols-3 gap-1.5">
          {venues.map(([name, v]) => (
            <div key={name} className="rounded-xl border border-white/5 bg-white/[0.03] px-2 py-2">
              <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-slate-500">
                <VenueIcon venue={name} size={10} /> {VENUE_LABEL[name] || name}
              </div>
              {v.error ? (
                <div className="mt-0.5 font-mono text-[10px] text-slate-500">—</div>
              ) : (
                <>
                  <div className={`mt-0.5 font-mono text-[12px] font-black ${Number(v.delta_usd) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {Number(v.delta_usd) >= 0 ? '+' : ''}{usd(Number(v.delta_usd) || 0)}
                  </div>
                  <div className="font-mono text-[8px] text-slate-500">
                    {v.buy_ratio != null ? `${Math.round(v.buy_ratio * 100)}% buy` : 'delta'}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/5 p-3">
        <button
          onClick={() => onAskAI?.(`Read this ${symbol.replace('USDT', '')} CVD ${tf} chart. Use the live CVD, order flow and funding data. Explain whether buyers or sellers are in control, any divergence, and the levels that would invalidate the read.`)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-2.5 text-[11px] font-bold text-white active:opacity-90"
        >
          <Sparkles size={12} /> Ask AI about this CVD
        </button>
        <p className="mt-1.5 text-center font-mono text-[8px] text-slate-500">
          Binance perp + Coinbase + Hyperliquid · executed tape · not investment advice
        </p>
      </div>
    </div>
  );
};

export default MobileCVD;
