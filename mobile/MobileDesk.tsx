import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ChevronRight, Flame, Gauge, Layers, LockKeyhole, RefreshCw, Send, Sparkles,
  TrendingDown, TrendingUp, Users, Waves,
} from 'lucide-react';
import { getJson } from './api';
import type { PlanState } from './billing';
import { num, pct, usd } from './MobileUI';
import CoinIcon from '../components/CoinIcon';

type DeskTarget = 'chart' | 'cvd' | 'market' | 'funding' | 'liquidations' | 'positioning' | 'alerts' | 'risk';

interface Props {
  symbol: string;
  plan: PlanState;
  onAskAI: (prompt: string) => void;
  onUpgrade: () => void;
  onOpen: (target: DeskTarget) => void;
}

const QUICK_PROMPTS = [
  'Long or short right now?',
  'Read the flow',
  'Where are the liquidations?',
  'What changed in funding?',
];

const MobileDesk: React.FC<Props> = ({ symbol, plan, onAskAI, onUpgrade, onOpen }) => {
  const [live, setLive] = useState<any>(null);
  const [cvd, setCvd] = useState<any>(null);
  const [flow, setFlow] = useState<any>(null);
  const [funding, setFunding] = useState<any>(null);
  const [positioning, setPositioning] = useState<any>(null);
  const [liq, setLiq] = useState<any>(null);
  const [futures, setFutures] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [updated, setUpdated] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [l, c, f, h, p, q, cf] = await Promise.all([
        getJson<any>(`/live-market?symbol=${symbol}`, { ttlMs: 12000, timeoutMs: 15000 }).catch(() => null),
        getJson<any>(`/cvd?symbol=${symbol}&interval=1m&limit=30`, { ttlMs: 10000, timeoutMs: 15000 }).catch(() => null),
        getJson<any>(`/order-flow?symbol=${symbol}`, { ttlMs: 20000, timeoutMs: 15000 }).catch(() => null),
        getJson<any>(`/funding-history?symbol=${symbol}&limit=21`, { ttlMs: 60000, timeoutMs: 15000 }).catch(() => null),
        getJson<any>(`/positioning?symbol=${symbol}&period=1h&limit=24`, { ttlMs: 45000, timeoutMs: 18000 }).catch(() => null),
        getJson<any>(`/liquidations?symbol=${symbol}&minutes=1440&limit=3`, { ttlMs: 30000, timeoutMs: 18000 }).catch(() => null),
        getJson<any>(`/coin-futures?symbol=${symbol}`, { ttlMs: 30000, timeoutMs: 15000 }).catch(() => null),
      ]);
      setLive(l);
      setCvd(c);
      setFlow(f);
      setFunding(h);
      setPositioning(p);
      setLiq(q);
      setFutures(cf);
      setUpdated(Date.now());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const id = window.setInterval(load, 25000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  const base = symbol.replace('USDT', '');
  const spot = live?.venues?.binance_spot;
  const perp = live?.venues?.binance_perp;
  const price = Number(perp?.price || spot?.price || futures?.price || 0);
  const change = Number(futures?.change_24h ?? cvd?.summary?.price_change_pct ?? 0);
  const fundingRate = Number(live?.venues?.binance_perp?.funding_rate ?? funding?.latest?.rate ?? 0) * 100;
  const annualized = Number(funding?.annualized_pct ?? fundingRate * 3 * 365);
  const oiVenues = Object.entries(live?.venues || {}).filter(([, v]: any) => Number(v?.oi_usd) > 0);
  const oi = oiVenues.reduce((sum, [, v]: any) => sum + Number(v.oi_usd || 0), 0);
  const cvdSummary = cvd?.summary || {};
  const perp5m = flow?.perp?.intervals?.['5m'];
  const flowNet = Number(perp5m?.net || 0) * price;
  const longShare = Number(positioning?.series?.global_accounts?.latest?.long ?? 0.5) * 100;
  const longLiq = Number(liq?.totals?.long_usd || 0);
  const shortLiq = Number(liq?.totals?.short_usd || 0);
  const clusters: any[] = Array.isArray(liq?.clusters) ? liq.clusters : [];
  const nearest = useMemo(() => {
    if (!price || !clusters.length) return null;
    return [...clusters].sort((a, b) => Math.abs(Number(a.price) - price) - Math.abs(Number(b.price) - price))[0];
  }, [clusters, price]);
  const tape = (cvd?.series || []).slice(-16).reverse();
  const control = cvdSummary.control || 'balanced';
  const controlTone = control === 'buyers' ? 'text-emerald-400' : control === 'sellers' ? 'text-rose-400' : 'text-amber-300';
  const money = (value: number) => value < 0 ? `-${usd(Math.abs(value))}` : usd(value);

  const ask = (text?: string) => {
    const value = (text ?? prompt).trim();
    const finalPrompt = value || `Read the current ${base} market. Use live price, CVD, taker flow, funding, open interest, positioning and liquidations. Give a clear long, short or wait lean with confidence, invalidation and the key level. Do not dodge the question.`;
    setPrompt('');
    onAskAI(finalPrompt);
  };

  const locked = plan.tier === 'free';

  const metric = (
    label: string,
    value: React.ReactNode,
    detail: string,
    tone: string,
    target: DeskTarget,
    icon: React.ReactNode,
    isLocked = false,
  ) => (
    <button
      key={label}
      onClick={() => isLocked ? onUpgrade() : onOpen(target)}
      className="relative overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03] p-3 text-left active:bg-white/[0.06]"
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-slate-500">{icon}{label}</span>
        {isLocked ? <LockKeyhole size={10} className="text-amber-300" /> : <ChevronRight size={10} className="text-slate-600" />}
      </div>
      <div className={`mt-1 font-mono text-[15px] font-black ${tone} ${isLocked ? 'blur-[4px] select-none' : ''}`}>{value}</div>
      <div className={`mt-0.5 font-mono text-[8px] text-slate-500 ${isLocked ? 'blur-[2px] select-none' : ''}`}>{detail}</div>
      {isLocked && (
        <span className="absolute inset-x-2 bottom-2 rounded-md border border-amber-400/25 bg-black/70 px-1.5 py-1 text-center font-mono text-[7px] font-bold uppercase tracking-wider text-amber-300">
          AI Pro
        </span>
      )}
    </button>
  );

  return (
    <div className="h-full overflow-y-auto px-4 pb-5">
      <div className="flex items-center justify-between py-3">
        <div>
          <h1 className="text-[15px] font-bold text-white">Desk</h1>
          <p className="font-mono text-[9px] text-slate-500">
            {loading && !updated ? 'loading live data…' : `${symbol} · ${updated ? new Date(updated).toLocaleTimeString([], { hour12: false }) : 'live'}`}
          </p>
        </div>
        <button onClick={load} disabled={loading} className="rounded-lg border border-white/10 p-2 text-slate-400 active:bg-white/10 disabled:opacity-50" aria-label="Refresh desk">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-brand-accent/20 bg-gradient-to-br from-brand-accent/[0.16] via-purple-500/[0.06] to-transparent p-4">
        <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-brand-accent/20 blur-3xl" />
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 rounded-full bg-black/25 px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> <CoinIcon symbol={base} size={12} /> {base}
          </span>
          <span className={`flex items-center gap-1 font-mono text-[10px] font-bold ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {change >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{pct(change)}
          </span>
        </div>
        <div className="mt-1.5 font-mono text-[34px] font-black leading-none tracking-tight text-white">${num(price, 2)}</div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <div className="rounded-lg bg-black/25 px-2 py-1.5">
            <div className="text-[7px] uppercase tracking-wider text-slate-500">Funding</div>
            <div className={`font-mono text-[10px] font-bold ${fundingRate >= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{pct(fundingRate, 4)}</div>
          </div>
          <div className="rounded-lg bg-black/25 px-2 py-1.5">
            <div className="text-[7px] uppercase tracking-wider text-slate-500">Open interest</div>
            <div className="font-mono text-[10px] font-bold text-slate-200">{usd(oi)}</div>
          </div>
          <div className="rounded-lg bg-black/25 px-2 py-1.5">
            <div className="text-[7px] uppercase tracking-wider text-slate-500">CVD control</div>
            <div className={`font-mono text-[10px] font-bold ${controlTone}`}>{control}</div>
          </div>
        </div>
      </div>

      <div className="mt-2 rounded-2xl border border-brand-accent/25 bg-brand-accent/[0.06] p-3">
        <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-brand-accent">
          <Sparkles size={12} /> Ask the desk
          <span className="ml-auto rounded bg-black/30 px-1.5 py-0.5 font-mono text-[7px] text-slate-400">reads live data</span>
        </div>
        <div className="mt-2 flex gap-1.5">
          <input
            value={prompt}
            onChange={event => setPrompt(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') ask(); }}
            placeholder={`Ask about ${base} flow, funding or levels…`}
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-brand-accent/50"
          />
          <button onClick={() => ask()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 text-white active:opacity-90" aria-label="Ask AI">
            <Send size={13} />
          </button>
        </div>
        <div className="scrollbar-hide mt-2 flex gap-1.5 overflow-x-auto">
          {QUICK_PROMPTS.map(text => (
            <button key={text} onClick={() => ask(`${text} ${base}. Use the live data.`)} className="shrink-0 rounded-full border border-white/10 bg-black/20 px-2 py-1 font-mono text-[8px] text-slate-400 active:bg-white/10">
              {text}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {metric('CVD', money(Number(cvdSummary.cvd_usd || 0)), `${cvdSummary.divergence || 'no divergence'} · 30m`, Number(cvdSummary.cvd_usd) >= 0 ? 'text-emerald-400' : 'text-rose-400', 'cvd', <Waves size={9} />)}
        {metric('Taker flow 5m', `${flowNet >= 0 ? '+' : ''}${money(flowNet)}`, `${perp5m?.approx ? 'proxy' : 'executed'} perp tape`, flowNet >= 0 ? 'text-emerald-400' : 'text-rose-400', 'market', <Layers size={9} />)}
        {metric('Funding', pct(fundingRate, 4), `${pct(annualized, 0)} APR · ${fundingRate >= 0 ? 'longs pay' : 'shorts pay'}`, fundingRate >= 0 ? 'text-rose-400' : 'text-emerald-400', 'funding', <Gauge size={9} />)}
        {metric('Open interest', usd(oi), `${oiVenues.length} venues`, 'text-slate-100', 'funding', <Layers size={9} />)}
        {metric('24h liquidations', money(longLiq + shortLiq), `${money(longLiq)} long / ${money(shortLiq)} short`, 'text-rose-300', 'liquidations', <Flame size={9} />)}
        {metric('Long / short', `${longShare.toFixed(0)}% long`, 'retail accounts', longShare >= 50 ? 'text-emerald-400' : 'text-rose-400', 'positioning', <Users size={9} />, locked)}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5">
          <div className="text-[8px] uppercase tracking-wider text-slate-500">24h high</div>
          <div className="mt-0.5 font-mono text-[12px] font-bold text-white">{futures?.high_24h ? `$${num(futures.high_24h)}` : '—'}</div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5">
          <div className="text-[8px] uppercase tracking-wider text-slate-500">24h low</div>
          <div className="mt-0.5 font-mono text-[12px] font-bold text-white">{futures?.low_24h ? `$${num(futures.low_24h)}` : '—'}</div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Waves size={12} /> 1m tape</h2>
        <button onClick={() => onOpen('cvd')} className="font-mono text-[8px] text-brand-accent">full CVD</button>
      </div>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        {tape.map((row: any) => {
          const delta = Number(row.delta_usd || 0);
          const buy = delta >= 0;
          return (
            <div key={row.t} className="flex items-center gap-2 border-b border-white/[0.04] px-3 py-2 last:border-0">
              <span className="w-12 shrink-0 font-mono text-[8px] text-slate-500">{new Date(row.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              <span className={`flex-1 font-mono text-[10px] font-bold ${buy ? 'text-emerald-400' : 'text-rose-400'}`}>
                {buy ? 'BUY' : 'SELL'} {usd(Math.abs(delta))}
              </span>
              <span className="font-mono text-[9px] text-slate-300">${num(row.close, 2)}</span>
              <span className="w-10 text-right font-mono text-[8px] text-slate-600">{usd(Number(row.volume_usd || 0))}</span>
            </div>
          );
        })}
        {!tape.length && <div className="px-3 py-5 text-center text-[10px] text-slate-500">Tape unavailable.</div>}
      </div>

      {nearest && (
        <button
          onClick={() => locked ? onUpgrade() : onOpen('liquidations')}
          className="relative mt-3 flex w-full items-start gap-2 overflow-hidden rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 text-left"
        >
          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-300" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-200">
              Liquidity cluster {locked && <LockKeyhole size={10} className="text-amber-300" />}
            </div>
            <div className={`mt-0.5 font-mono text-[9px] text-slate-400 ${locked ? 'blur-[3px] select-none' : ''}`}>
              ${num(nearest.price)} · {usd(Number(nearest.total_usd || 0))} forced · {nearest.long_usd > nearest.short_usd ? 'longs' : 'shorts'} heavier
            </div>
            {locked && <div className="mt-1 font-mono text-[8px] font-bold uppercase tracking-wider text-amber-300">Unlock with AI Pro</div>}
          </div>
          {!locked && <span className="ml-auto shrink-0 text-[8px] text-brand-accent">open</span>}
        </button>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => onOpen('chart')} className="rounded-xl border border-white/10 bg-white/[0.03] py-2.5 text-[10px] font-bold text-slate-200 active:bg-white/10">Open chart</button>
        <button onClick={() => onOpen('risk')} className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 py-2.5 text-[10px] font-bold text-emerald-300 active:bg-emerald-500/20">Risk check</button>
      </div>

      <p className="mt-3 text-center font-mono text-[8px] leading-relaxed text-slate-600">
        Binance · Coinbase · OKX · Hyperliquid · source and timestamp on every panel · not investment advice
      </p>
    </div>
  );
};

export default MobileDesk;
