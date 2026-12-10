import React from 'react';
import { Crown, ExternalLink, Info, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import type { PlanState } from './billing';

const LINKS = [
  { label: 'Privacy policy', href: 'https://quantdeskterminal.com/privacy' },
  { label: 'Terms of service', href: 'https://quantdeskterminal.com/terms' },
  { label: 'Refund policy', href: 'https://quantdeskterminal.com/refund' },
  { label: 'Data status', href: 'https://quantdeskterminal.com/status' },
  { label: 'Full web terminal', href: 'https://quantdeskterminal.com' },
];

const MobileAccount: React.FC<{ plan: PlanState; onRestore: () => void; onPlans: () => void }> = ({ plan, onRestore, onPlans }) => {
  const label = plan.tier === 'desk' ? 'Desk Pro' : plan.tier === 'ai' ? 'AI Pro' : 'Free';

  return (
    <div className="h-full overflow-y-auto px-4 pb-6">
      <div className="py-3">
        <h1 className="text-[15px] font-bold text-white">Account</h1>
        <p className="font-mono text-[9px] text-slate-500">Quant Desk AI · Android</p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-brand-accent/[0.1] to-purple-500/[0.05] p-4">
        <div className="flex items-center gap-2">
          {plan.tier === 'desk' ? <Crown size={16} className="text-purple-300" /> : <Sparkles size={16} className="text-brand-accent" />}
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Current plan</span>
        </div>
        <div className="mt-1 font-mono text-2xl font-black text-white">{label}</div>
        <div className="mt-1 text-[10px] text-slate-500">
          {plan.tier === 'free' ? '5 AI questions per day.' : plan.tier === 'ai' ? '100 AI questions per day.' : '200 AI questions per day + full terminal.'}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={onPlans} className="flex items-center gap-1.5 rounded-lg bg-brand-accent px-3 py-1.5 text-[10px] font-bold text-white active:bg-brand-accent/80">
            <Sparkles size={11} /> {plan.tier === 'free' ? 'Upgrade' : 'View plans'}
          </button>
          <button onClick={onRestore} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-[10px] text-slate-300 active:bg-white/5">
            <RotateCcw size={11} /> Restore purchases
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-white/5">
        {LINKS.map(l => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between border-b border-white/[0.04] px-4 py-3 text-[12px] text-slate-300 last:border-0 active:bg-white/5"
          >
            {l.label}
            <ExternalLink size={12} className="text-slate-500" />
          </a>
        ))}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/15 bg-amber-500/[0.06] p-3 text-[10px] leading-relaxed text-amber-200/80">
        <ShieldCheck size={13} className="mt-0.5 shrink-0" />
        <span>
          Quant Desk is a market-data and analytics app. It does not execute trades, hold funds or provide investment advice.
          Crypto derivatives are high risk. Data can be delayed or incomplete.
        </span>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3 text-[10px] leading-relaxed text-slate-500">
        <Info size={13} className="mt-0.5 shrink-0" />
        <span>
          AI answers are generated from live market data. Questions are sent to our AI provider for processing.
          Do not include personal, financial or account secrets in a question.
        </span>
      </div>

      <div className="mt-6 text-center font-mono text-[9px] text-slate-600">
        Version 1.0.10 · package com.quantdesk.ai
      </div>
    </div>
  );
};

export default MobileAccount;
