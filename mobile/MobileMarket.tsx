import React, { useEffect, useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, BarChart3,
  Building2, CircleDollarSign, Globe2, Landmark, LineChart, LockKeyhole, Percent, RefreshCw,
  Scale, ShieldCheck, TrendingDown, TrendingUp, Waves, Zap,
} from 'lucide-react';
import { getJson } from './api';
import type { PlanState } from './billing';
import { usd } from './MobileUI';
import CoinIcon from './CoinIcon';

const price = (n: number) => n ? n.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—';
const pct = (n: number | null | undefined) => n == null ? '—' : `${n >= 0 ? '+' : ''}${n.toFixed(3)}%`;

const VENUE_LABEL: Record<string, { label: string; tag: string; color: string }> = {
  binance_spot: { label: 'Binance spot', tag: 'SPOT', color: 'bg-amber-500/15 text-amber-300' },
  binance_perp: { label: 'Binance perp', tag: 'PERP', color: 'bg-yellow-500/15 text-yellow-300' },
  coinbase: { label: 'Coinbase', tag: 'SPOT', color: 'bg-sky-500/15 text-sky-300' },
  bybit: { label: 'Bybit', tag: 'PERP', color: 'bg-orange-500/15 text-orange-300' },
  okx: { label: 'OKX', tag: 'PERP', color: 'bg-slate-400/15 text-slate-300' },
  hyperliquid: { label: 'Hyperliquid', tag: 'PERP', color: 'bg-emerald-500/15 text-emerald-300' },
};

const MACRO_LABEL: Record<string, string> = {
  fed_funds: 'Fed funds',
  cpi: 'CPI YoY',
  us10y: 'US 10Y',
  spread_10y2y: '10Y–2Y',
  dollar_index: 'USD index',
  vix: 'VIX',
};

const MACRO_ICON: Record<string, React.ReactNode> = {
  fed_funds: <Landmark size={10} />,
  cpi: <Percent size={10} />,
  us10y: <LineChart size={10} />,
  spread_10y2y: <Activity size={10} />,
  dollar_index: <CircleDollarSign size={10} />,
  vix: <ShieldCheck size={10} />,
};

const MobileMarket: React.FC<{ symbol: string; plan: PlanState; onUpgrade: () => void }> = ({ symbol, plan, onUpgrade }) => {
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
  const change = flow?.spot?.intervals?.['1h']?.price_change_pct
    ?? flow?.spot?.intervals?.['5m']?.price_change_pct
    ?? cvd?.summary?.price_change_pct;
  const spotNet = Number(flow?.spot?.intervals?.['5m']?.net || 0) * Number(spot?.price || perp?.price || 0);
  const perpNet = Number(flow?.perp?.intervals?.['5m']?.net || 0) * Number(perp?.price || 0);
  const macroKeys = ['fed_funds', 'cpi', 'us10y', 'spread_10y2y', 'dollar_index', 'vix'];
  const venueDeltas = cvd?.venues || {};
  const buyPct = cvd?.summary?.buy_ratio != null ? Math.round(cvd.summary.buy_ratio * 100) : 50;
  const control = cvd?.summary?.control || (buyPct >= 55 ? 'buyers' : buyPct <= 45 ? 'sellers' : 'balanced');
  const controlLabel = control === 'buyers' ? 'Buyers in control' : control === 'sellers' ? 'Sellers in control' : 'Balanced';
  const controlTone = control === 'buyers' ? 'text-emerald-400' : control === 'sellers' ? 'text-rose-400' : 'text-amber-300';
  const changeTone = change >= 0 ? 'text-emerald-400' : 'text-rose-400';
  const locked = plan.tier === 'free';

  return (
    <div className="h-full overflow-y-auto px-4 pb-6">
      <div className="flex items-center justify-between py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent">
            <Globe2 size={17} />
          </span>
          <div>
            <h1 className="text-[15px] font-bold text-white">Live market</h1>
            <p className="font-mono text-[9px] text-slate-500">
              {symbol} · {live?.cross?.reporting || 0}/6 venues · {updated ? new Date(updated).toLocaleTimeString([], { hour12: false }) : '…'}
            </p>
          </div>
        </div>
        <button onClick={() => load(true)} disabled={loading} className="rounded-lg border border-white/10 p-2 text-slate-400 active:bg-white/10 disabled:opacity-50" aria-label="Refresh market">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-brand-accent/20 bg-gradient-to-br from-brand-accent/[0.16] via-purple-500/[0.06] to-transparent p-4">
        <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-brand-accent/20 blur-3xl" />
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 rounded-full bg-black/25 px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> <CoinIcon symbol={symbol} size={12} /> {symbol.replace('USDT', '')}
          </span>
          <span className={`flex items-center gap-1 font-mono text-[10px] font-bold ${changeTone}`}>
            {change >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{pct(change)}
          </span>
        </div>
        <div className="mt-2 font-mono text-[34px] font-black leading-none tracking-tight text-white">
          ${price(perp?.price || spot?.price || 0)}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="rounded-md bg-black/25 px-2 py-1 font-mono text-[8px] text-slate-400">
            Coinbase premium <span className={Number(live?.cross?.coinbase_premium_pct) >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{pct(live?.cross?.coinbase_premium_pct)}</span>
          </span>
          <span className="rounded-md bg-black/25 px-2 py-1 font-mono text-[8px] text-slate-400">
            HL premium <span className={Number(live?.cross?.hyperliquid_premium_pct) >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{pct(live?.cross?.hyperliquid_premium_pct)}</span>
          </span>
          <span className="rounded-md bg-black/25 px-2 py-1 font-mono text-[8px] text-slate-400">
            spread {live?.cross?.spread_pct != null ? `${live.cross.spread_pct.toFixed(3)}%` : '—'}
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5">
          <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-slate-500"><ArrowDownToLine size={9} /> Spot 5m</div>
          <div className={`mt-1 font-mono text-[15px] font-black ${spotNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{spotNet >= 0 ? '+' : ''}{usd(spotNet)}</div>
          <div className="font-mono text-[7px] text-slate-500">{Number(flow?.spot?.intervals?.['5m']?.prints || 0).toLocaleString()} prints</div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5">
          <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-slate-500"><ArrowUpFromLine size={9} /> Perp 5m</div>
          <div className={`mt-1 font-mono text-[15px] font-black ${perpNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{perpNet >= 0 ? '+' : ''}{usd(perpNet)}</div>
          <div className="font-mono text-[7px] text-slate-500">{flow?.perp?.approx ? 'proxy tape' : 'taker flow'}</div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5">
          <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-slate-500"><BarChart3 size={9} /> CVD buy</div>
          <div className="mt-1 font-mono text-[15px] font-black text-white">{buyPct}%</div>
          <div className={`font-mono text-[7px] ${controlTone}`}>{control}</div>
        </div>
      </div>

      <h2 className="mt-5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Building2 size={12} /> Cross-venue</h2>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        {Object.entries(VENUE_LABEL).map(([key, meta]) => {
          const v = live?.venues?.[key];
          const premium = key === 'coinbase' ? live?.cross?.coinbase_premium_pct
            : key === 'hyperliquid' ? live?.cross?.hyperliquid_premium_pct
              : v?.funding_rate != null ? v.funding_rate * 100 : null;
          return (
            <div key={key} className="flex items-center justify-between gap-2 border-b border-white/[0.04] px-3 py-2.5 last:border-0">
              <div className="flex min-w-0 items-center gap-2">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${meta.color}`}>
                  {key.includes('perp') || key === 'bybit' || key === 'okx' || key === 'hyperliquid' ? <Zap size={11} /> : <Globe2 size={11} />}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[11px] text-slate-200">{meta.label}</div>
                  <div className="font-mono text-[7px] uppercase tracking-wider text-slate-500">{meta.tag}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 font-mono text-[10px]">
                <span className="text-slate-300">{v?.error ? 'unavailable' : `$${price(v?.price || 0)}`}</span>
                {premium != null && <span className={premium >= 0 ? 'text-rose-400/90' : 'text-emerald-400/90'}>{pct(premium)}</span>}
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mt-5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        <Scale size={12} /> Buyer / seller control
        {locked && <LockKeyhole size={10} className="ml-auto text-amber-300" />}
      </h2>
      <div className="relative mt-2 overflow-hidden rounded-xl border border-white/5 bg-white/[0.03] p-3">
        <div className={locked ? 'pointer-events-none select-none blur-[4px]' : ''}>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] text-slate-500">5m taker flow · {cvd?.summary?.divergence?.replace('_', ' ') || 'no divergence'}</span>
            <span className={`font-mono text-[9px] font-bold ${controlTone}`}>{controlLabel}</span>
          </div>
          <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-gradient-to-r from-rose-500/70 via-slate-700 to-emerald-500/70">
            <div className="absolute top-1/2 h-4 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" style={{ left: `${buyPct}%` }} />
          </div>
          <div className="mt-1 flex items-center justify-between font-mono text-[8px]">
            <span className="text-rose-400">Sellers {100 - buyPct}%</span>
            <span className="text-emerald-400">Buyers {buyPct}%</span>
          </div>
          <div className="mt-2 flex gap-1.5">
            {Object.entries(venueDeltas).slice(0, 3).map(([name, v]: any) => (
              <div key={name} className="flex-1 rounded-lg bg-black/30 px-2 py-1.5">
                <div className="flex items-center gap-1 text-[7px] uppercase text-slate-500"><span className={`h-1 w-1 rounded-full ${Number(v?.delta_usd) >= 0 ? 'bg-emerald-400' : 'bg-rose-400'}`} />{name}</div>
                <div className={`font-mono text-[9px] font-bold ${Number(v?.delta_usd) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{usd(Number(v?.delta_usd) || 0)}</div>
              </div>
            ))}
          </div>
        </div>
        {locked && (
          <button onClick={onUpgrade} className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55 px-4 text-center backdrop-blur-[1px]">
            <span className="flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-wider text-amber-300">
              <LockKeyhole size={10} /> AI Pro
            </span>
            <span className="text-[11px] font-bold text-white">Unlock buyer / seller control</span>
            <span className="text-[8px] text-slate-400">See who is crossing the spread across venues</span>
          </button>
        )}
      </div>

      <h2 className="mt-5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Landmark size={12} /> Macro trend</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {macroKeys.map(key => {
          const s = macro?.series?.[key];
          const value = key === 'cpi' && s?.yoy_pct != null ? `${s.yoy_pct}%` : s?.value;
          const trend = s?.trend || 'flat';
          const trendTone = trend === 'rising' ? 'text-emerald-400' : trend === 'falling' ? 'text-rose-400' : 'text-slate-500';
          return (
            <div key={key} className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5">
              <div className="flex items-center gap-1 text-[8px] text-slate-500">{MACRO_ICON[key] || <Activity size={9} />}{MACRO_LABEL[key] || key}</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-mono text-[15px] font-bold text-white">{value ?? '—'}</span>
                <span className={`flex items-center gap-0.5 font-mono text-[7px] uppercase ${trendTone}`}>
                  {trend === 'rising' ? <ArrowUpRight size={8} /> : trend === 'falling' ? <ArrowDownRight size={8} /> : null}{trend}
                </span>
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
              <div className="text-[7px] uppercase text-slate-500">{name}</div>
              <div className={`font-mono text-[10px] font-bold ${Number(v?.delta_usd) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{usd(Number(v?.delta_usd) || 0)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-1.5 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2 font-mono text-[8px] text-slate-500">
        <ShieldCheck size={10} className="text-emerald-400" /> Binance · Coinbase · Bybit · OKX · Hyperliquid · FRED / ECB · not investment advice
      </div>
    </div>
  );
};

export default MobileMarket;
