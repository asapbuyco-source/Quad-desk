import React, { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, Sparkles } from 'lucide-react';
import { getJson } from './api';
import { biasLabel, loadSignals, SignalBundle } from './signals';
import { Card, Label, MobilePage, num } from './MobileUI';
import MobileAICard from './MobileAICard';

const MACRO_KEYS = ['fed_funds', 'us10y', 'cpi', 'dollar_index', 'vix'];

const MobileStrategy: React.FC<{ symbol: string; onBack: () => void; onAskAI?: (prompt: string) => void }> = ({ symbol, onBack, onAskAI }) => {
  const [bundle, setBundle] = useState<SignalBundle | null>(null);
  const [macro, setMacro] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, m] = await Promise.all([
        loadSignals(symbol),
        getJson<any>('/macro', { ttlMs: 300000, timeoutMs: 25000 }).catch(() => null),
      ]);
      setBundle(s);
      setMacro(m);
    } catch {
      setError('Strategy data unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setBundle(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  const b = bundle;
  const up = b?.up ?? 50;
  const label = biasLabel(up);
  const tone = label === 'Bullish' ? 'text-emerald-400' : label === 'Bearish' ? 'text-rose-400' : 'text-amber-400';
  const bg = label === 'Bullish' ? 'from-emerald-500/20' : label === 'Bearish' ? 'from-rose-500/20' : 'from-amber-500/20';
  const icon = label === 'Bullish' ? <ArrowUpRight size={20} /> : label === 'Bearish' ? <ArrowDownRight size={20} /> : <Minus size={20} />;
  const series = macro?.series || {};

  return (
    <MobilePage
      title="Macro Strategy"
      subtitle={`${symbol.replace('USDT', '')} · directional read from live flow`}
      onBack={onBack}
      onRefresh={load}
      loading={loading}
      right={<span className="rounded-full border border-brand-accent/30 bg-brand-accent/10 px-2 py-1 font-mono text-[8px] text-brand-accent">AI</span>}
    >
      {error && <div className="mb-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[10px] text-rose-300">{error}</div>}

      {b ? (
        <>
          <div className={`rounded-2xl border border-white/10 bg-gradient-to-br ${bg} to-transparent p-4`}>
            <div className="flex items-center justify-between">
              <Label>Directional bias</Label>
              <span className={`flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider ${tone}`}>{icon}{label}</span>
            </div>
            <div className="mt-2 flex items-end justify-between">
              <div>
                <div className="font-mono text-[38px] font-black leading-none text-white">{up}%</div>
                <div className="font-mono text-[9px] uppercase tracking-wider text-emerald-400">up probability</div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[20px] font-black leading-none text-slate-400">{100 - up}%</div>
                <div className="font-mono text-[9px] uppercase tracking-wider text-rose-400">down</div>
              </div>
            </div>
            <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-l-full bg-emerald-500" style={{ width: `${up}%` }} />
              <div className="h-full rounded-r-full bg-rose-500" style={{ width: `${100 - up}%` }} />
            </div>
            <div className="mt-2 flex justify-between font-mono text-[8px] text-slate-500">
              <span>flow {b.items.find(i => i.id === 'cvd')?.value}</span>
              <span>funding {b.items.find(i => i.id === 'funding')?.value}</span>
              <span>L/S {b.items.find(i => i.id === 'positioning')?.value}</span>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <Label>Signals</Label>
            <span className="font-mono text-[8px] text-slate-500">{new Date(b.asOf).toLocaleTimeString([], { hour12: false })}</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {b.items.map(item => {
              const pos = item.contribution >= 0;
              const width = Math.min(100, Math.abs(item.contribution) / 18 * 100);
              return (
                <div key={item.id} className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-mono text-[9px] ${pos ? 'text-emerald-400' : 'text-rose-400'}`}>{pos ? '▲' : '▼'}</span>
                      <span className="text-[10px] font-bold text-slate-200">{item.label}</span>
                      <span className="rounded bg-white/5 px-1 py-0.5 font-mono text-[7px] uppercase tracking-wider text-slate-500">{item.weight}</span>
                    </div>
                    <span className={`font-mono text-[10px] ${pos ? 'text-emerald-400' : 'text-rose-400'}`}>{item.value}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/5">
                      <div className={`h-full rounded-full ${pos ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${width}%` }} />
                    </div>
                    <span className={`w-10 text-right font-mono text-[8px] ${pos ? 'text-emerald-400/80' : 'text-rose-400/80'}`}>
                      {pos ? '+' : ''}{item.contribution.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-1 text-[8px] leading-tight text-slate-500">{item.detail}</div>
                </div>
              );
            })}
          </div>

          <div className="mt-4">
            <Label>Macro backdrop</Label>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {MACRO_KEYS.map(k => {
                const p = series[k];
                if (!p) return null;
                const v = k === 'cpi' && p.yoy_pct != null ? p.yoy_pct : p.value;
                return (
                  <div key={k} className="rounded-lg border border-white/5 bg-white/[0.03] px-2 py-1.5">
                    <div className="text-[7px] font-bold uppercase tracking-wider text-slate-500">{k.replace('_', ' ')}</div>
                    <div className="font-mono text-[11px] font-bold text-white">{num(v, 2)}</div>
                  </div>
                );
              })}
              {!Object.keys(series).length && <div className="col-span-3 text-[9px] text-slate-500">Macro feed not configured.</div>}
            </div>
          </div>

          <div className="mt-4">
            <MobileAICard
              symbol={symbol}
              title="AI strategy read"
              prompt={`You are the Quant Desk macro strategy engine. Use the live DATA and PAGE_SIGNALS to answer: is the next move more likely up or down over the next 1–3 sessions? Start with a clear call: LONG, SHORT or WAIT. Give a confidence 0–100, the three strongest reasons, entry and invalidation levels, and one risk. Call it a data-based lean, not personalized advice. Keep it under 170 words. Do not dodge the question.`}
              extra={JSON.stringify({ composite_up: b.up, signals: b.items, macro: series })}
            />
          </div>
          {onAskAI && (
            <button
              onClick={() => onAskAI(`Give me a clear long, short or wait call on ${symbol.replace('USDT', '')} based on the live strategy read. Use flow, funding, positioning, liquidations and macro. Give confidence, entry, invalidation and risk. Do not dodge the question.`)}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2 text-[10px] text-slate-400 active:bg-white/5"
            >
              <Sparkles size={11} /> Open in AI chat
            </button>
          )}
        </>
      ) : (
        <Card><div className="py-8 text-center text-[11px] text-slate-500">{loading ? 'Reading live flow…' : 'No strategy data.'}</div></Card>
      )}
    </MobilePage>
  );
};

export default MobileStrategy;
