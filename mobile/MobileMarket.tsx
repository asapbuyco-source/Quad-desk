import React, { useEffect, useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, Gauge, Landmark, RefreshCw, Waves } from 'lucide-react';
import { getJson } from './api';

const usd = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${Math.round(n)}`;
};
const price = (n: number) => n ? n.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—';
const pct = (n: number | null | undefined) => n == null ? '—' : `${n >= 0 ? '+' : ''}${n.toFixed(3)}%`;

const VENUE_LABEL: Record<string, string> = {
  binance_spot: 'Binance spot',
  binance_perp: 'Binance perp',
  coinbase: 'Coinbase',
  bybit: 'Bybit',
  okx: 'OKX',
  hyperliquid: 'Hyperliquid',
};

const MACRO_LABEL: Record<string, string> = {
  fed_funds: 'Fed funds',
  cpi: 'CPI YoY',
  us10y: 'US 10Y',
  spread_10y2y: '10Y-2Y',
  dollar_index: 'USD index',
  vix: 'VIX',
};

const MobileMarket: React.FC<{ symbol: string }> = ({ symbol }) => {
  const [live, setLive] = useState<any>(null);
  const [macro, setMacro] = useState<any>(null);
  const [cvd, setCvd] = useState<any>(null);
  const [flow, setFlow] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updated, setUpdated] = useState<number | null>(null);

  const load = async (force = false) => {
    const t = force ? Date.now() : 0;
    try {
      const [l, m, c, f] = await Promise.all([
        getJson<any>(`/live-market?symbol=${symbol}${force ? `&_=${t}` : ''}`, { ttlMs: 12000, timeoutMs: 15000 }).catch(() => null),
        getJson<any>('/macro', { ttlMs: 300000, timeoutMs: 20000 }).catch(() => null),
        getJson<any>(`/cvd?symbol=${symbol}&interval=5m&limit=24${force ? `&_=${t}` : ''}`, { ttlMs: 20000, timeoutMs: 15000 }).catch(() => null),
        getJson<any>(`/order-flow?symbol=${symbol}${force ? `&_=${t}` : ''}`, { ttlMs: 20000, timeoutMs: 15000 }).catch(() => null),
      ]);
      setLive(l);
      setMacro(m);
      setCvd(c);
      setFlow(f);
      setUpdated(Date.now());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
    const id = setInterval(() => load(), 20000);
    return () => clearInterval(id);
  }, [symbol]);

  const spot = live?.venues?.binance_spot;
  const perp = live?.venues?.binance_perp?.price
    ? live.venues.binance_perp
    : live?.venues?.hyperliquid?.price
      ? live.venues.hyperliquid
      : live?.venues?.bybit;
  const change = flow?.spot?.intervals?.['1h']?.price_change_pct;
  const flow5 = {
    spot: flow?.spot?.intervals?.['5m']?.net ?? 0,
    perp: flow?.perp?.intervals?.['5m']?.net ?? 0,
  };
  const macroKeys = ['fed_funds', 'cpi', 'us10y', 'spread_10y2y', 'dollar_index', 'vix'];
  const venueDeltas = cvd?.venues || {};

  return (
    <div className="h-full overflow-y-auto px-4 pb-4">
      <div className="flex items-center justify-between py-3">
        <div>
          <h1 className="text-[15px] font-bold text-white">Live market</h1>
          <p className="font-mono text-[9px] text-slate-600">{symbol} · updated {updated ? new Date(updated).toLocaleTimeString([], { hour12: false }) : '…'}</p>
        </div>
        <button onClick={() => load(true)} disabled={loading} className="rounded-lg border border-white/10 p-2 text-slate-400 active:bg-white/10 disabled:opacity-50">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="rounded-2xl border border-brand-accent/20 bg-gradient-to-br from-brand-accent/[0.12] to-purple-500/[0.05] p-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">{symbol.replace('USDT', '')}</span>
          <span className={`flex items-center gap-1 font-mono text-[10px] ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {change >= 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}{pct(change)}
          </span>
        </div>
        <div className="mt-1 font-mono text-3xl font-black tracking-tight text-white">
          ${price(perp?.price || spot?.price || 0)}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] text-slate-500">
          <span>Coinbase premium {pct(live?.cross?.coinbase_premium_pct)}</span>
          <span>HL premium {pct(live?.cross?.hyperliquid_premium_pct)}</span>
          <span>{live?.cross?.reporting || 0}/6 venues</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><Activity size={10} /> Spot 5m</div>
          <div className={`mt-1 font-mono text-lg font-black ${flow5.spot >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{flow5.spot >= 0 ? '+' : ''}{flow5.spot.toFixed(2)}</div>
          <div className="font-mono text-[8px] text-slate-600">{flow?.spot?.intervals?.['5m']?.prints?.toLocaleString() || 0} prints</div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><Activity size={10} /> Perp 5m</div>
          <div className={`mt-1 font-mono text-lg font-black ${flow5.perp >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{flow5.perp >= 0 ? '+' : ''}{flow5.perp.toFixed(2)}</div>
          <div className="font-mono text-[8px] text-slate-600">{flow?.perp?.approx ? 'proxy' : 'taker flow'}</div>
        </div>
      </div>

      <h2 className="mt-5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Gauge size={12} /> Venues</h2>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        {Object.entries(VENUE_LABEL).map(([key, label]) => {
          const v = live?.venues?.[key];
          return (
            <div key={key} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
              <span className="text-[11px] text-slate-300">{label}</span>
              <div className="flex items-center gap-3 font-mono text-[10px]">
                <span className="text-slate-400">{v?.error ? 'unavailable' : `$${price(v?.price || 0)}`}</span>
                {v?.funding_rate != null && <span className={v.funding_rate >= 0 ? 'text-rose-400/80' : 'text-emerald-400/80'}>{pct(v.funding_rate * 100)}</span>}
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mt-5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Landmark size={12} /> Macro trend</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {macroKeys.map(key => {
          const s = macro?.series?.[key];
          const value = key === 'cpi' && s?.yoy_pct != null ? `${s.yoy_pct}%` : s?.value;
          const trend = s?.trend || 'flat';
          return (
            <div key={key} className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5">
              <div className="text-[9px] text-slate-500">{MACRO_LABEL[key] || key}</div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="font-mono text-[15px] font-bold text-white">{value ?? '—'}</span>
                <span className={`font-mono text-[8px] uppercase ${trend === 'rising' ? 'text-emerald-400' : trend === 'falling' ? 'text-rose-400' : 'text-slate-500'}`}>{trend}</span>
              </div>
            </div>
          );
        })}
      </div>
      {macro?.summary?.curve && <div className="mt-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 font-mono text-[9px] text-slate-500">{macro.summary.curve}</div>}

      <h2 className="mt-5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Waves size={12} /> CVD · 5m</h2>
      <div className="mt-2 rounded-xl border border-white/5 bg-white/[0.03] p-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-lg font-black text-white">{cvd?.summary?.cvd_usd != null ? usd(cvd.summary.cvd_usd) : '—'}</span>
          <span className="font-mono text-[9px] text-slate-500">{cvd?.summary?.divergence?.replace('_', ' ') || 'no data'}</span>
        </div>
        <div className="mt-1 font-mono text-[9px] text-slate-500">buy ratio {cvd?.summary?.buy_ratio != null ? `${(cvd.summary.buy_ratio * 100).toFixed(0)}%` : '—'} · price {pct(cvd?.summary?.price_change_pct)}</div>
        <div className="mt-2 flex gap-2">
          {Object.entries(venueDeltas).map(([name, v]: any) => (
            <div key={name} className="flex-1 rounded-lg bg-black/30 px-2 py-1.5">
              <div className="text-[8px] uppercase text-slate-600">{name}</div>
              <div className={`font-mono text-[10px] font-bold ${Number(v?.delta_usd) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{usd(Number(v?.delta_usd) || 0)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MobileMarket;
