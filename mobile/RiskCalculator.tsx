import React, { useEffect, useState } from 'react';
import { AlertTriangle, Calculator, CheckCircle2, Crown, ShieldCheck } from 'lucide-react';
import { calcRisk } from './risk';
import { Card, Label, num, usd } from './MobileUI';

interface Props {
  symbol: string;
  price: number;
  atrPct: number;
  initialEntry?: number;
  initialStop?: number;
  compact?: boolean;
  onOpenFull?: () => void;
}

const inputClass = 'mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-2 font-mono text-[11px] text-slate-200 outline-none focus:border-brand-accent/50';

const RiskCalculator: React.FC<Props> = ({ symbol, price, atrPct, initialEntry, initialStop, compact, onOpenFull }) => {
  const base = symbol.replace('USDT', '');
  const [account, setAccount] = useState(1000);
  const [riskPct, setRiskPct] = useState(1);
  const [leverage, setLeverage] = useState(5);
  const [entry, setEntry] = useState(initialEntry || price || 0);
  const [stop, setStop] = useState(initialStop || 0);
  const [target, setTarget] = useState(0);

  useEffect(() => {
    if (initialEntry) setEntry(Number(initialEntry.toFixed(2)));
    if (initialStop) setStop(Number(initialStop.toFixed(2)));
  }, [initialEntry, initialStop]);

  useEffect(() => {
    if (!entry && price) setEntry(Number(price.toFixed(2)));
  }, [price, entry]);

  useEffect(() => {
    if (price > 0 && atrPct > 0 && !stop) {
      const d = price * (atrPct / 100) * 1.5;
      setStop(Number((price - d).toFixed(2)));
      setTarget(Number((price + d * 2).toFixed(2)));
    }
  }, [price, atrPct, stop]);

  const result = calcRisk({ account, riskPct, leverage, entry, stop, target });
  const clean = result.warnings.length === 0;
  const tone = clean ? 'text-emerald-400' : 'text-amber-300';

  return (
    <div className="space-y-3">
      <div className={`rounded-2xl border p-3 ${clean ? 'border-emerald-500/20 bg-emerald-500/[0.06]' : 'border-amber-500/25 bg-amber-500/[0.07]'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ShieldCheck size={13} className={tone} />
            <Label>Position risk</Label>
          </div>
          <span className={`flex items-center gap-1 font-mono text-[9px] font-bold ${tone}`}>
            {clean ? <CheckCircle2 size={10} /> : <AlertTriangle size={10} />}
            {clean ? 'Contained' : 'Review'}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <div>
            <div className="text-[8px] uppercase tracking-wider text-slate-500">Max loss</div>
            <div className="font-mono text-[16px] font-black text-white">{usd(result.riskUsd)}</div>
          </div>
          <div>
            <div className="text-[8px] uppercase tracking-wider text-slate-500">Position</div>
            <div className="font-mono text-[13px] font-black text-white">{num(result.size, 4)} <span className="text-[8px] text-slate-500">{base}</span></div>
          </div>
          <div>
            <div className="text-[8px] uppercase tracking-wider text-slate-500">R:R</div>
            <div className={`font-mono text-[16px] font-black ${result.rr >= 1.5 ? 'text-emerald-400' : 'text-amber-300'}`}>{result.rr > 0 ? result.rr.toFixed(2) : '—'}</div>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 border-t border-white/10 pt-2">
          <div>
            <div className="text-[7px] uppercase tracking-wider text-slate-600">Notional</div>
            <div className="font-mono text-[10px] text-slate-300">{usd(result.notional)}</div>
          </div>
          <div>
            <div className="text-[7px] uppercase tracking-wider text-slate-600">Margin</div>
            <div className="font-mono text-[10px] text-slate-300">{usd(result.margin)}</div>
          </div>
          <div>
            <div className="text-[7px] uppercase tracking-wider text-slate-600">Stop distance</div>
            <div className="font-mono text-[10px] text-slate-300">{result.stopPct.toFixed(2)}%</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Account $', value: account, set: setAccount },
          { label: 'Risk %', value: riskPct, set: setRiskPct },
          { label: 'Leverage x', value: leverage, set: setLeverage },
          { label: 'Entry', value: entry, set: setEntry },
          { label: 'Stop', value: stop, set: setStop },
          { label: 'Target', value: target, set: setTarget },
        ].map(f => (
          <label key={f.label}>
            <span className="text-[8px] uppercase tracking-wider text-slate-500">{f.label}</span>
            <input
              type="number"
              inputMode="decimal"
              value={Number.isFinite(f.value) ? f.value : ''}
              onChange={e => f.set(Number(e.target.value))}
              className={inputClass}
            />
          </label>
        ))}
      </div>

      {result.warnings.length > 0 && (
        <Card className="!border-amber-500/20 !bg-amber-500/[0.06]">
          <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-amber-300">
            <AlertTriangle size={11} /> Risk checks
          </div>
          <ul className="mt-1.5 space-y-1">
            {result.warnings.map(w => (
              <li key={w} className="flex items-start gap-1 text-[9px] leading-relaxed text-slate-300">
                <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-amber-400" /> {w}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!compact && (
        <div className="grid grid-cols-2 gap-2">
          <Card>
            <div className="text-[8px] uppercase tracking-wider text-slate-500">Est. long liquidation</div>
            <div className="mt-1 font-mono text-[13px] font-bold text-rose-400">{usd(result.liqLong)}</div>
            <div className="text-[7px] text-slate-600">approx · 1x maintenance ignored</div>
          </Card>
          <Card>
            <div className="text-[8px] uppercase tracking-wider text-slate-500">Est. short liquidation</div>
            <div className="mt-1 font-mono text-[13px] font-bold text-rose-400">{usd(result.liqShort)}</div>
            <div className="text-[7px] text-slate-600">approx · venue rules vary</div>
          </Card>
        </div>
      )}

      <div className="flex items-center gap-1.5 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2 text-[8px] leading-relaxed text-slate-500">
        <Calculator size={11} className="shrink-0 text-brand-accent" />
        Position size is derived from the stop distance, not leverage. Leverage only sets margin. Liquidation prices are estimates.
      </div>

      {compact && onOpenFull && (
        <button onClick={onOpenFull} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-accent/30 bg-brand-accent/10 py-2 text-[10px] font-bold text-brand-accent active:bg-brand-accent/20">
          <Crown size={11} /> Open full risk page
        </button>
      )}
    </div>
  );
};

export default RiskCalculator;
