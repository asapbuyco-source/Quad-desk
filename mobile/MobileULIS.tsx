import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Layers, Shield } from 'lucide-react';
import { getJson } from './api';
import { loadSignals, SignalBundle } from './signals';
import { Card, Label, MobilePage, usd } from './MobileUI';
import MobileAICard from './MobileAICard';
import CoinIcon from '../components/CoinIcon';

interface Level { leverage: number; side: 'long' | 'short'; price: number; distance_pct: number; notional_usd: number }
interface Model { levels: Level[]; price: number; oi_usd: number; long_share: number }
interface Heat { pair: string; zScore: number; price: number }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const MobileULIS: React.FC<{ symbol: string; onBack: () => void; onAskAI?: (prompt: string) => void }> = ({ symbol, onBack, onAskAI }) => {
  const [signals, setSignals] = useState<SignalBundle | null>(null);
  const [model, setModel] = useState<Model | null>(null);
  const [heat, setHeat] = useState<Heat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, m, h] = await Promise.all([
        loadSignals(symbol),
        getJson<Model>(`/liq-model?symbol=${symbol}`, { ttlMs: 60000, timeoutMs: 25000 }).catch(() => null),
        getJson<Heat[]>('/heatmap', { ttlMs: 120000, timeoutMs: 25000 }).catch(() => []),
      ]);
      setSignals(s);
      setModel(m);
      setHeat(Array.isArray(h) ? h : []);
    } catch {
      setError('ULIS data unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSignals(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  const calc = useMemo(() => {
    if (!signals) return null;
    const maxZ = heat.reduce((a, h) => Math.max(a, Math.abs(h.zScore || 0)), 0);
    const levels = model?.levels || [];
    const nearest = levels.reduce<Level | null>((best, l) => {
      if (!best) return l;
      return Math.abs(l.distance_pct) < Math.abs(best.distance_pct) ? l : best;
    }, null);
    const nearestDist = Math.abs(nearest?.distance_pct ?? 99);
    const drift = Number(signals.futures?.oi_change_24h || 0);
    const funding = Number(signals.funding?.annualized_pct ?? 0);
    const liq = signals.liquidations?.totals || {};
    const totalLiq = Number(liq.long_usd || 0) + Number(liq.short_usd || 0);
    const liqImbalance = totalLiq > 0 ? Math.abs(Number(liq.short_usd || 0) - Number(liq.long_usd || 0)) / totalLiq : 0;
    const longShare = Number(model?.long_share || 50) / 100;
    const divergence = String(signals.cvd?.summary?.divergence || 'neutral');

    const parts = [
      { label: 'Price stretch (z-score)', points: clamp(maxZ / 4, 0, 1) * 35, detail: `max |z| ${maxZ.toFixed(2)}` },
      { label: 'Cascade proximity', points: nearestDist < 1 ? 25 : nearestDist < 2 ? 15 : 5, detail: `${nearestDist.toFixed(2)}% to nearest level` },
      { label: 'Liquidation imbalance', points: liqImbalance * 20, detail: `${usd(Number(liq.short_usd || 0))} shorts / ${usd(Number(liq.long_usd || 0))} longs` },
      { label: 'Funding pressure', points: clamp(Math.abs(funding) / 60, 0, 1) * 10, detail: `${funding >= 0 ? '+' : ''}${funding.toFixed(0)}% APR` },
      { label: 'CVD divergence', points: divergence === 'neutral' ? 0 : 10, detail: divergence.replace(/_/g, ' ') },
      { label: 'Position crowding', points: clamp(Math.abs(longShare - 0.5) * 2, 0, 1) * 10, detail: `${(longShare * 100).toFixed(0)}% long` },
      { label: 'OI expansion', points: clamp(Math.abs(drift) / 10, 0, 1) * 10, detail: `${drift >= 0 ? '+' : ''}${drift.toFixed(1)}% 24h` },
    ];
    const score = clamp(parts.reduce((a, p) => a + p.points, 0), 0, 100);
    const risk = score >= 70 ? 'Extreme' : score >= 45 ? 'High' : score >= 25 ? 'Medium' : 'Low';
    return { score, risk, maxZ, nearest, nearestDist, parts, levels };
  }, [signals, model, heat]);

  const tone = !calc ? 'text-slate-400' : calc.risk === 'Extreme' ? 'text-rose-400' : calc.risk === 'High' ? 'text-amber-400' : calc.risk === 'Medium' ? 'text-amber-300' : 'text-emerald-400';
  const bar = !calc ? 'bg-slate-500' : calc.risk === 'Extreme' ? 'bg-rose-500' : calc.risk === 'High' ? 'bg-amber-500' : calc.risk === 'Medium' ? 'bg-amber-400' : 'bg-emerald-500';

  return (
    <MobilePage
      title="ULIS"
      subtitle={`${symbol.replace('USDT', '')} · liquidity, instability and cascade risk`}
      onBack={onBack}
      onRefresh={load}
      loading={loading}
      right={<span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 font-mono text-[8px] text-slate-500">AI</span>}
    >
      {error && <div className="mb-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[10px] text-rose-300">{error}</div>}

      {calc && signals ? (
        <>
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-amber-500/10 to-transparent p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Layers size={13} className="text-amber-300" />
                <Label>Unstable liquidity score</Label>
              </div>
              <span className={`flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider ${tone}`}>
                {calc.risk === 'Extreme' || calc.risk === 'High' ? <AlertTriangle size={11} /> : <Shield size={11} />}
                {calc.risk}
              </span>
            </div>
            <div className="mt-2 flex items-end justify-between">
              <div className="font-mono text-[38px] font-black leading-none text-white">{Math.round(calc.score)}<span className="text-[14px] text-slate-500">/100</span></div>
              <div className="text-right font-mono text-[8px] text-slate-500">
                <div>nearest level <span className="text-slate-300">{calc.nearestDist.toFixed(2)}%</span></div>
                <div>OI {usd(Number(model?.oi_usd || 0))}</div>
              </div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full ${bar}`} style={{ width: `${calc.score}%` }} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[8px] text-slate-500">
              <span>z-stretch {calc.maxZ.toFixed(2)}</span>
              <span className="text-right">{signals.flow?.perp?.approx ? 'perp proxy' : 'executed perp tape'}</span>
            </div>
          </div>

          <div className="mt-3">
            <Label>Risk components</Label>
            <div className="mt-2 space-y-1.5">
              {calc.parts.map(p => (
                <div key={p.label} className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-300">{p.label}</span>
                    <span className="font-mono text-[9px] text-slate-400">{p.points.toFixed(1)}</span>
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/5">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, p.points / 35 * 100)}%` }} />
                  </div>
                  <div className="mt-1 font-mono text-[8px] text-slate-500">{p.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <Label>Liquidation ladder</Label>
            <Card className="mt-2 overflow-hidden !p-0">
              {(calc.levels || []).slice(0, 8).map((l, i) => (
                <div key={`${l.side}-${l.leverage}-${i}`} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
                  <div className="flex items-center gap-2">
                    {l.side === 'long' ? <ArrowDownRight size={11} className="text-rose-400" /> : <ArrowUpRight size={11} className="text-emerald-400" />}
                    <span className={`font-mono text-[9px] font-bold ${l.side === 'long' ? 'text-rose-400' : 'text-emerald-400'}`}>{l.leverage}x {l.side}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-300">{l.price.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
                  <span className={`w-12 text-right font-mono text-[9px] ${l.distance_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {l.distance_pct >= 0 ? '+' : ''}{l.distance_pct.toFixed(2)}%
                  </span>
                  <span className="w-14 text-right font-mono text-[8px] text-slate-500">{usd(l.notional_usd)}</span>
                </div>
              ))}
              {!calc.levels.length && <div className="px-3 py-4 text-center text-[10px] text-slate-500">No model levels.</div>}
            </Card>
          </div>

          <div className="mt-4">
            <Label>Cross-asset stretch</Label>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {heat.map(h => (
                <div key={h.pair} className="rounded-lg border border-white/5 bg-white/[0.03] px-2 py-1.5">
                  <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-slate-500"><CoinIcon symbol={h.pair} size={10} />{h.pair.replace('USDT', '')}</div>
                  <div className={`font-mono text-[12px] font-bold ${Math.abs(h.zScore) > 2 ? 'text-amber-300' : 'text-slate-200'}`}>{h.zScore >= 0 ? '+' : ''}{h.zScore.toFixed(2)}</div>
                  <div className="font-mono text-[7px] text-slate-500">z-score</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <MobileAICard
              symbol={symbol}
              title="AI ULIS read"
              prompt={`You are the Quant Desk ULIS engine. Using the live DATA and PAGE_SIGNALS, explain the current liquidity and instability regime. Give a clear risk stance: LONG, SHORT or WAIT for the next session, with confidence, the nearest invalidation level, and one risk. Cover cascade risk, the nearest liquidation levels, and funding/positioning crowding. Call it a data-based lean, not personalized advice. Under 170 words. Do not dodge the question.`}
              extra={JSON.stringify({
                instability: calc.score, risk: calc.risk, z_stretch: calc.maxZ,
                nearest_level: calc.nearest, components: calc.parts,
                levels: (calc.levels || []).slice(0, 10),
              })}
            />
          </div>
          {onAskAI && (
            <button
              onClick={() => onAskAI(`Give me a clear long, short or wait call on ${symbol.replace('USDT', '')} from the current ULIS liquidity and cascade risk. Use the live levels, liquidation clusters and flow. Give confidence, invalidation and risk. Do not dodge the question.`)}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2 text-[10px] text-slate-400 active:bg-white/5"
            >
              <AlertTriangle size={11} /> Open in AI chat
            </button>
          )}
        </>
      ) : (
        <Card><div className="py-8 text-center text-[11px] text-slate-500">{loading ? 'Mapping liquidity…' : 'No ULIS data.'}</div></Card>
      )}
    </MobilePage>
  );
};

export default MobileULIS;
