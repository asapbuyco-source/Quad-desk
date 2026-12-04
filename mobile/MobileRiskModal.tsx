import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import RiskCalculator from './RiskCalculator';

interface Props {
  open: boolean;
  symbol: string;
  price: number;
  atrPct: number;
  entry?: number;
  stop?: number;
  onClose: () => void;
  onOpenFull: () => void;
}

const MobileRiskModal: React.FC<Props> = ({ open, symbol, price, atrPct, entry, stop, onClose, onOpenFull }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#09090b] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3" onClick={e => e.stopPropagation()}>
        <div className="mx-auto h-1 w-10 rounded-full bg-white/15" />
        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400"><ShieldCheck size={16} /></span>
            <div>
              <h2 className="text-[16px] font-bold text-white">Risk check</h2>
              <p className="mt-0.5 font-mono text-[9px] text-slate-500">{symbol.replace('USDT', '')} · size the trade before you take it</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg border border-white/10 p-1.5 text-slate-500 active:bg-white/10" aria-label="Close risk check">
            <X size={14} />
          </button>
        </div>
        <div className="mt-3">
          <RiskCalculator
            symbol={symbol}
            price={price}
            atrPct={atrPct}
            initialEntry={entry}
            initialStop={stop}
            compact
            onOpenFull={onOpenFull}
          />
        </div>
        <p className="mt-2 text-center font-mono text-[7px] leading-relaxed text-slate-600">
          Estimates only · not personalized advice · crypto derivatives are high risk
        </p>
      </div>
    </div>
  );
};

export default MobileRiskModal;
