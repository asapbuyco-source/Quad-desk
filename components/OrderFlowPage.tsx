import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, Zap, Radio, Layers, Gauge, RefreshCw } from 'lucide-react';
import { useStore } from '../store';
import { apiFetch } from '../utils/apiClient';

type Market = 'SPOT' | 'PERP';
type IntervalKey = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

const INTERVALS: IntervalKey[] = ['1m', '5m', '15m', '1h', '4h', '1d'];

interface FlowWindow {
  buy: number;
  sell: number;
  net: number;
  prints: number;
  notional_usd: number;
  price_change_pct: number;
  bucket_start: number;
}

interface FlowSide {
  intervals: Record<string, FlowWindow>;
  error?: string;
  source?: string;
  approx?: boolean;
}

interface FlowResponse {
  symbol: string;
  as_of: string;
  intervals: string[];
  spot: FlowSide;
  perp: FlowSide;
  error?: string;
}

const EMPTY: FlowWindow = {
  buy: 0, sell: 0, net: 0, prints: 0, notional_usd: 0, price_change_pct: 0, bucket_start: 0,
};

const fmtBtc = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
const fmtPct = (v: number | null) => (v === null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(3)}%`);
const fmtUsd = (v: number) => {
  if (!v) return '—';
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  return `$${(v / 1e3).toFixed(0)}K`;
};

/** Price impact + absorption diagnostics for the selected window. */
function diagnoseWindow(cur: FlowWindow, base: FlowWindow): { label: string; tone: string } | null {
  const EPS = 0.01;
  if (Math.abs(cur.net) < EPS) return null;
  const impactCur = Math.abs(cur.price_change_pct) / Math.max(Math.abs(cur.net), 1e-9);
  const impactBase = Math.abs(base.price_change_pct) / Math.max(Math.abs(base.net), 1e-9);

  if (cur.net > 0) {
    if (cur.price_change_pct <= 0) return { label: 'possible seller absorption', tone: 'text-amber-400' };
    if (impactCur > impactBase * 1.25) return { label: 'buyers making progress — breakout may develop', tone: 'text-emerald-400' };
    return { label: 'buying with modest impact', tone: 'text-slate-400' };
  }
  if (cur.price_change_pct >= 0) return { label: 'possible buyer absorption', tone: 'text-amber-400' };
  if (impactCur > impactBase * 1.25) return { label: 'sellers making progress — breakdown may develop', tone: 'text-rose-400' };
  return { label: 'selling with modest impact', tone: 'text-slate-400' };
}

const OrderFlowPage: React.FC = () => {
  const recentTrades = useStore(s => s.market.recentTrades);
  const activeSymbol = useStore(s => s.config.activeSymbol);
  const base = (activeSymbol || 'BTCUSDT').replace('USDT', '');
  const liqEvents = useStore(s => s.liquidityEvents);

  const [flowInterval, setFlowInterval] = useState<IntervalKey>('5m');
  const [flow, setFlow] = useState<FlowResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  const load = async (force = false) => {
    try {
      const path = `/order-flow?symbol=${activeSymbol || 'BTCUSDT'}${force ? `&_=${Date.now()}` : ''}`;
      const res = await apiFetch(path, { timeoutMs: 45000 });
      const data: FlowResponse = await res.json();
      setFlow(data);
      setUpdatedAt(Date.now());
    } catch {
      /* keep the last good snapshot */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
    const id = setInterval(() => load(), 20000);
    return () => clearInterval(id);
  }, [activeSymbol]);

  const spotMap = flow?.spot?.intervals || {};
  const perpMap = flow?.perp?.intervals || {};
  const spot = spotMap[flowInterval] || EMPTY;
  const perp = perpMap[flowInterval] || EMPTY;
  const baselineKey = INTERVALS[Math.min(INTERVALS.indexOf(flowInterval) + 1, INTERVALS.length - 1)];
  const baseline = spotMap[baselineKey] || EMPTY;
  const baselinePerp = perpMap[baselineKey] || EMPTY;

  const impact = useMemo(() => ({
    SPOT: diagnoseWindow(spot, baseline),
    PERP: diagnoseWindow(perp, baselinePerp),
  }), [spot, baseline, perp, baselinePerp]);

  const impactPerBtc = (m: Market) => {
    const cur = m === 'SPOT' ? spot : perp;
    return Math.abs(cur.net) > 0.01 ? Math.abs(cur.price_change_pct) / Math.abs(cur.net) : null;
  };

  const signed = spot.net + perp.net;
  const tape = recentTrades.slice(0, 80);

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 pb-28 lg:pb-6">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold tracking-wide text-white">
              <Activity size={18} className="text-brand-accent" /> {base} Quant Execution
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Executed prints, signed spot/perp flow and price impact · taker-side classification
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-black/30 p-0.5">
              {INTERVALS.map(w => (
                <button
                  key={w}
                  onClick={() => setFlowInterval(w)}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    flowInterval === w ? 'bg-brand-accent text-white' : 'text-slate-500 hover:text-slate-200'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
            <button
              onClick={() => load(true)}
              disabled={loading}
              title="Refresh flow"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-50"
            >
              <RefreshCw size={11} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-600">
          <span>Binance spot + USDM perp · aggressor from taker side · window {flowInterval}</span>
          <span>{updatedAt ? `updated ${new Date(updatedAt).toLocaleTimeString([], { hour12: false })}` : 'loading…'}</span>
        </div>

        {flow?.error && (
          <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
            Flow feed: {flow.error}
          </div>
        )}
        {flow?.perp?.approx && (
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
            Perp taker feed is unavailable on this host. Perp buy/sell is an up-volume/down-volume proxy; spot flow is exact taker flow.
          </div>
        )}

        {/* Flow impact band */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="fintech-card p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Spot δ · {flowInterval}</span>
            <div className={`mt-1 font-mono text-xl font-black ${spot.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {fmtBtc(spot.net)} <span className="text-xs text-slate-500">{base}</span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-600">{spot.prints.toLocaleString()} prints · {fmtUsd(spot.notional_usd)}</div>
          </div>
          <div className="fintech-card p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Perp δ · {flowInterval}{flow?.perp?.approx ? ' · proxy' : ''}</span>
            <div className={`mt-1 font-mono text-xl font-black ${perp.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {fmtBtc(perp.net)} <span className="text-xs text-slate-500">{base}</span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-600">{perp.prints.toLocaleString()} prints · {fmtUsd(perp.notional_usd)}</div>
          </div>
          <div className="fintech-card p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Signed flow · {flowInterval}</span>
            <div className={`mt-1 font-mono text-xl font-black ${signed >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {fmtBtc(signed)} <span className="text-xs text-slate-500">{base}</span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-600">spot + perp</div>
          </div>
          <div className="fintech-card p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Perp price Δ · {flowInterval}</span>
            <div className="mt-1 font-mono text-xl font-black text-white">{fmtPct(perp.price_change_pct)}</div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-600">taker-side mark</div>
          </div>
        </div>

        {/* Diagnostics */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(['SPOT', 'PERP'] as Market[]).map(m => (
            <div key={m} className="fintech-card p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <Gauge size={13} className="text-brand-accent" /> {m} price impact
                </span>
                <span className="font-mono text-[10px] text-slate-600">
                  {impactPerBtc(m) === null ? 'net too small' : `${impactPerBtc(m)!.toFixed(4)} %/BTC`}
                </span>
              </div>
              <div className={`mt-2 text-xs font-medium ${impact[m]?.tone || 'text-slate-500'}`}>
                {impact[m]?.label || 'no readable directional edge (net flow ≈ 0)'}
              </div>
              <div className="mt-1 font-mono text-[10px] text-slate-600">
                I = ΔP / net flow · baseline {baselineKey}
              </div>
            </div>
          ))}
        </div>

        {/* Rolling flow totals */}
        <div className="premium-card overflow-x-auto">
          <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
            <Layers size={14} className="text-brand-accent" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Flow by window · spot + perp</span>
          </div>
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/5 text-[10px] uppercase tracking-wider text-slate-500">
                <th className="px-4 py-2">Window</th>
                <th className="px-4 py-2 text-right">Spot buy</th>
                <th className="px-4 py-2 text-right">Spot sell</th>
                <th className="px-4 py-2 text-right">Spot net</th>
                <th className="px-4 py-2 text-right">Perp buy</th>
                <th className="px-4 py-2 text-right">Perp sell</th>
                <th className="px-4 py-2 text-right">Perp net</th>
                <th className="px-4 py-2 text-right">Prints</th>
              </tr>
            </thead>
            <tbody>
              {INTERVALS.map(w => {
                const s = spotMap[w] || EMPTY;
                const p = perpMap[w] || EMPTY;
                return (
                  <tr key={w} className={`border-b border-white/[0.03] last:border-0 ${w === flowInterval ? 'bg-brand-accent/[0.06]' : ''}`}>
                    <td className="px-4 py-2 font-mono text-[12px] text-slate-300">{w}</td>
                    <td className="px-4 py-2 text-right font-mono text-emerald-400/80">{s.buy.toFixed(2)}</td>
                    <td className="px-4 py-2 text-right font-mono text-rose-400/80">{s.sell.toFixed(2)}</td>
                    <td className={`px-4 py-2 text-right font-mono font-bold ${s.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{fmtBtc(s.net)}</td>
                    <td className="px-4 py-2 text-right font-mono text-emerald-400/80">{p.buy.toFixed(2)}</td>
                    <td className="px-4 py-2 text-right font-mono text-rose-400/80">{p.sell.toFixed(2)}</td>
                    <td className={`px-4 py-2 text-right font-mono font-bold ${p.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{fmtBtc(p.net)}</td>
                    <td className="px-4 py-2 text-right font-mono text-slate-500">{(s.prints + p.prints).toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* A. Executed trades */}
          <div className="fintech-card lg:col-span-2 overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                <Radio size={13} className="text-brand-accent" /> Executed trades
              </span>
              <span className="font-mono text-[10px] text-slate-600">newest first</span>
            </div>
            <div className="max-h-[420px] overflow-y-auto overflow-x-auto scrollbar-hide">
              <table className="w-full text-left">
                <thead className="sticky top-0 bg-[#0b0b0d]/95 backdrop-blur">
                  <tr className="text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2 text-right">Price</th>
                    <th className="px-3 py-2 text-right">Size</th>
                    <th className="px-3 py-2 text-center">Aggressor</th>
                    <th className="px-3 py-2 text-right">Market</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-[11px]">
                  {tape.map(t => {
                    const isBuy = t.side === 'BUY';
                    return (
                      <tr key={`${t.id}-${t.market}`} className={`border-b border-white/[0.03] ${t.isWhale ? 'bg-amber-500/10' : ''}`}>
                        <td className="px-3 py-1.5 text-slate-500">
                          {new Date(t.time).toLocaleTimeString([], { hour12: false })}.{String(t.time % 1000).padStart(3, '0')}
                        </td>
                        <td className={`px-3 py-1.5 text-right ${isBuy ? 'text-trade-bid' : 'text-trade-ask'}`}>{t.price.toFixed(1)}</td>
                        <td className="px-3 py-1.5 text-right text-slate-300">
                          {t.size.toFixed(4)}{t.isWhale && <Zap size={9} className="ml-1 inline text-amber-400" />}
                        </td>
                        <td className="px-3 py-1.5 text-center">
                          <span className={`inline-flex items-center gap-1 ${isBuy ? 'text-trade-bid' : 'text-trade-ask'}`}>
                            {isBuy ? <ArrowUp size={9} /> : <ArrowDown size={9} />}{t.side}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-right text-[10px] text-slate-500">{t.market ?? 'SPOT'}</td>
                      </tr>
                    );
                  })}
                  {!tape.length && (
                    <tr><td colSpan={5} className="px-3 py-8 text-center text-xs text-slate-500">Waiting for prints…</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* C. Liquidity event log */}
          <div className="fintech-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                <Layers size={13} className="text-brand-accent" /> Liquidity events
              </span>
              <span className="font-mono text-[10px] text-slate-600">diff-depth · seq</span>
            </div>
            <div className="max-h-[420px] overflow-y-auto overflow-x-auto scrollbar-hide p-2 space-y-1">
              {liqEvents.map(e => (
                <div key={e.id} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-white/[0.03]">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] text-slate-300">{e.price.toFixed(1)}</div>
                    <div className="font-mono text-[9px] text-slate-600">
                      <span className={e.market === 'PERP' ? 'text-purple-400/70' : 'text-slate-500'}>{e.market}</span>
                      {' '}{e.side} · {new Date(e.ts).toLocaleTimeString([], { hour12: false })} · u={e.seq}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                    e.kind === 'EXECUTED' ? 'bg-rose-500/15 text-rose-300'
                    : e.kind === 'REPLENISHED' ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-slate-500/15 text-slate-400'
                  }`}>
                    {e.kind} {e.delta > 0 ? '+' : ''}{e.delta.toFixed(2)}
                  </span>
                </div>
              ))}
              {!liqEvents.length && (
                <div className="px-2 py-8 text-center text-xs text-slate-500">
                  Watching top-of-book changes…
                </div>
              )}
            </div>
            <div className="border-t border-white/5 px-3 py-2 font-mono text-[9px] text-slate-600">
              diff-depth: size removed with a matching print ≈ executed · without ≈ cancelled · added ≈ replenished
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderFlowPage;
