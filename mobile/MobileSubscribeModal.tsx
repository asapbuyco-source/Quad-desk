import React from 'react';
import { ArrowRight, Check, Crown, Sparkles, X } from 'lucide-react';
import type { PlanState } from './billing';

interface Props {
  open: boolean;
  plan: PlanState;
  context?: string;
  onClose: () => void;
  onPlans: () => void;
}

const MobileSubscribeModal: React.FC<Props> = ({ open, plan, context, onClose, onPlans }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#09090b] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3"
        onClick={e => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-white/15" />
        <div className="mt-3 flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-brand-accent">
              <Sparkles size={13} />
              <span className="font-mono text-[8px] font-bold uppercase tracking-[0.18em]">Quant Desk Pro</span>
            </div>
            <h2 className="mt-1 text-[17px] font-bold leading-tight text-white">Unlock the full desk</h2>
            <p className="mt-0.5 text-[10px] text-slate-500">
              {context ? `${context} is part of the paid desks.` : 'More data, more AI and every research desk.'}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg border border-white/10 p-1.5 text-slate-500 active:bg-white/10" aria-label="Close subscribe">
            <X size={14} />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className={`rounded-2xl border p-3 ${plan.tier === 'ai' ? 'border-brand-accent/50 bg-brand-accent/10' : 'border-white/10 bg-white/[0.03]'}`}>
            <div className="flex items-center gap-1.5">
              <Sparkles size={12} className="text-brand-accent" />
              <span className="text-[11px] font-bold text-white">AI Pro</span>
            </div>
            <div className="mt-1 font-mono text-[20px] font-black text-white">$8.99<span className="text-[9px] text-slate-500">/mo</span></div>
            <ul className="mt-2 space-y-1">
              {['100 AI questions/day', 'All AI Pro desks', 'Chart AI reads'].map(f => (
                <li key={f} className="flex items-start gap-1 text-[8px] leading-tight text-slate-400"><Check size={8} className="mt-0.5 shrink-0 text-emerald-400" />{f}</li>
              ))}
            </ul>
          </div>
          <div className={`rounded-2xl border p-3 ${plan.tier === 'desk' ? 'border-purple-400/50 bg-purple-500/10' : 'border-white/10 bg-white/[0.03]'}`}>
            <div className="flex items-center gap-1.5">
              <Crown size={12} className="text-purple-300" />
              <span className="text-[11px] font-bold text-white">Desk Pro</span>
            </div>
            <div className="mt-1 font-mono text-[20px] font-black text-white">$23.99<span className="text-[9px] text-slate-500">/mo</span></div>
            <ul className="mt-2 space-y-1">
              {['200 AI questions/day', 'Whales + ULIS', 'Full web terminal'].map(f => (
                <li key={f} className="flex items-start gap-1 text-[8px] leading-tight text-slate-400"><Check size={8} className="mt-0.5 shrink-0 text-purple-300" />{f}</li>
              ))}
            </ul>
          </div>
        </div>

        <button
          onClick={onPlans}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-3 text-[12px] font-bold text-white active:opacity-90"
        >
          See plans & subscribe <ArrowRight size={13} />
        </button>
        <button onClick={onClose} className="mt-1.5 w-full rounded-xl border border-white/10 py-2 text-[10px] font-semibold text-slate-400 active:bg-white/5">
          Maybe later
        </button>
        <p className="mt-2 text-center font-mono text-[7px] leading-relaxed text-slate-600">
          Billed through Google Play · cancel anytime · data-based market views, not personalized advice
        </p>
      </div>
    </div>
  );
};

export default MobileSubscribeModal;
