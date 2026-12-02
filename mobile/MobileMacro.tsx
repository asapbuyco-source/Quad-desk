import React, { useEffect, useState } from 'react';
import { Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { getJson } from './api';
import { Card, Label, MobilePage, num, pct } from './MobileUI';

interface MacroPoint {
  value: number; prev?: number; change?: number; date?: string; yoy_pct?: number;
  change_1m?: number; change_3m?: number; trend?: string; trend_3m?: string;
}
interface MacroResponse {
  series?: Record<string, MacroPoint>;
  note?: string;
  summary?: string;
}
interface FxResponse { base?: string; date?: string; rates?: Record<string, number> }

const META: Record<string, { label: string; unit?: string; hint: string }> = {
  fed_funds: { label: 'Fed funds', unit: '%', hint: 'Effective policy rate' },
  us10y: { label: 'US 10Y', unit: '%', hint: '10-year Treasury yield' },
  us2y: { label: 'US 2Y', unit: '%', hint: '2-year Treasury yield' },
  spread_10y2y: { label: '10Y–2Y', unit: '%', hint: 'Curve spread' },
  cpi: { label: 'CPI YoY', unit: '%', hint: 'Headline inflation' },
  unemployment: { label: 'Unemployment', unit: '%', hint: 'US unemployment' },
  dollar_index: { label: 'Dollar index', hint: 'Broad USD' },
  vix: { label: 'VIX', hint: 'Equity volatility' },
};

const FX_ORDER = ['NOK', 'EUR', 'GBP', 'JPY', 'CNY', 'CAD', 'CHF', 'AUD'];

const MobileMacro: React.FC<{ onBack: () => void; onAskAI?: (prompt: string) => void }> = ({ onBack, onAskAI }) => {
  const [macro, setMacro] = useState<MacroResponse | null>(null);
  const [fx, setFx] = useState<FxResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, f] = await Promise.all([
        getJson<MacroResponse>('/macro', { ttlMs: 300000, timeoutMs: 25000 }).catch(() => null),
        getJson<FxResponse>('/fx', { ttlMs: 600000, timeoutMs: 15000 }).catch(() => null),
      ]);
      setMacro(m);
      setFx(f);
    } catch {
      setError('Macro feed unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const series = macro?.series || {};
  const rates = fx?.rates || {};
  const order = Object.keys(META).filter(k => series[k]);

  return (
    <MobilePage
      title="Macro & FX"
      subtitle="Rates, inflation, dollar strength and FX"
      onBack={onBack}
      onRefresh={load}
      loading={loading}
      right={<span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 font-mono text-[8px] text-slate-500">FRED · ECB</span>}
    >
      {error && (
        <div className="mb-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[10px] text-amber-300">
          {error}
        </div>
      )}

      {order.length === 0 && !loading ? (
        <Card>
          <Label>Macro feed</Label>
          <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
            {macro?.note || 'Macro series are not configured on the API.'}
          </p>
          <p className="mt-2 text-[9px] leading-relaxed text-slate-500">
            This desk reads Fed funds, US 2Y/10Y, the 10Y–2Y curve, CPI, unemployment, the dollar index and VIX.
            Add FRED_API_KEY to the Railway backend to unlock the full grid. FX works without a key.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {order.map(key => {
            const meta = META[key];
            const p = series[key];
            const change = Number(p.change ?? 0);
            const val = key === 'cpi' && p.yoy_pct != null ? p.yoy_pct : p.value;
            const up = change >= 0;
            const trend = p.trend || (up ? 'rising' : 'falling');
            return (
              <Card key={key}>
                <Label>{meta.label}</Label>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-mono text-[20px] font-black text-white">{num(val, 2)}</span>
                  {meta.unit && <span className="font-mono text-[10px] text-slate-500">{meta.unit}</span>}
                  {change !== 0 && (
                    <span className={`ml-auto flex items-center gap-0.5 font-mono text-[9px] ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {up ? <TrendingUp size={9} /> : <TrendingDown size={9} />}{Math.abs(change).toFixed(2)}
                    </span>
                  )}
                </div>
                <div className={`mt-0.5 font-mono text-[8px] uppercase ${trend === 'rising' ? 'text-emerald-400/80' : trend === 'falling' ? 'text-rose-400/80' : 'text-slate-500'}`}>
                  {trend} {p.change_1m != null ? `· 1m ${pct(p.change_1m)}` : ''}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between">
        <Label>FX · USD base</Label>
        <span className="font-mono text-[8px] text-slate-500">{fx?.date || 'reference'}</span>
      </div>
      <Card className="mt-2 overflow-hidden !p-0">
        {FX_ORDER.filter(k => rates[k] != null).map(k => (
          <div key={k} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2.5 last:border-0">
            <span className="font-mono text-[11px] text-slate-300">USD/{k}</span>
            <span className="font-mono text-[12px] font-bold text-white">{num(rates[k], k === 'JPY' ? 2 : 4)}</span>
          </div>
        ))}
        {!Object.keys(rates).length && <div className="px-3 py-4 text-center text-[10px] text-slate-500">FX unavailable.</div>}
      </Card>

      {macro?.summary && (
        <Card className="mt-3">
          <Label>Macro read</Label>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{macro.summary}</p>
        </Card>
      )}

      <button
        onClick={() => onAskAI?.('Read the current macro and FX backdrop and give a clear long, short or wait lean for crypto perps over the next 1-2 weeks. Cover rates, inflation, the dollar, the curve and volatility. Give confidence, invalidation and risk. Do not dodge the question.')}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-2.5 text-[11px] font-bold text-white active:opacity-90"
      >
        <Sparkles size={12} /> Ask AI about macro
      </button>
      <p className="mt-1.5 text-center font-mono text-[8px] text-slate-500">FRED / ECB data · not investment advice</p>
    </MobilePage>
  );
};

export default MobileMacro;
