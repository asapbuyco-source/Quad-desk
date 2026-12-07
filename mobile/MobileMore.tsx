import React, { useState } from 'react';
import {
  Bell, BrainCircuit, Calculator, CandlestickChart, CreditCard, ExternalLink, Flame, Gauge, Globe2,
  Landmark, Layers, LockKeyhole, LogIn, LogOut, Radio, RotateCcw, Search, Settings, Sparkles,
  Thermometer, Users, Wallet, Waves,
} from 'lucide-react';
import type { PlanState } from './billing';
import { PAGE_TIERS, canAccess, tierLabel } from './access';

type Target = 'chart' | 'cvd' | 'alerts' | 'liquidations' | 'funding' | 'positioning' | 'screener' | 'whales' | 'markets' | 'intel' | 'plans' | 'strategy' | 'macro' | 'ulis' | 'risk' | 'settings';

const LINKS = [
  { label: 'Full web terminal', href: 'https://quantdeskterminal.com' },
  { label: 'Privacy policy', href: 'https://quantdeskterminal.com/privacy' },
  { label: 'Terms of service', href: 'https://quantdeskterminal.com/terms' },
  { label: 'Refund policy', href: 'https://quantdeskterminal.com/refund' },
  { label: 'Data status', href: 'https://quantdeskterminal.com/status' },
];

const MobileMore: React.FC<{
  plan: PlanState;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpen: (target: Target) => void;
  onRestore: () => void;
}> = ({ plan, userEmail, onSignIn, onSignOut, onOpen, onRestore }) => {
  const label = plan.tier === 'desk' ? 'Desk Pro' : plan.tier === 'ai' ? 'AI Pro' : 'Free';
  const [q, setQ] = useState('');

  const tools = [
    { id: 'strategy', label: 'Macro Strategy', desc: 'AI directional read', icon: <BrainCircuit size={16} /> },
    { id: 'ulis', label: 'ULIS', desc: 'Liquidity and cascade risk', icon: <Layers size={16} /> },
    { id: 'macro', label: 'Macro & FX', desc: 'Rates, inflation, dollar', icon: <Landmark size={16} /> },
    { id: 'chart', label: 'Chart', desc: 'Candles, EMA20/50, volume', icon: <CandlestickChart size={16} /> },
    { id: 'cvd', label: 'CVD', desc: 'Cumulative delta and venue flow', icon: <Waves size={16} /> },
    { id: 'alerts', label: 'Alerts', desc: 'Price notifications', icon: <Bell size={16} /> },
    { id: 'risk', label: 'Risk management', desc: 'Position size, stop and leverage', icon: <Calculator size={16} /> },
    { id: 'settings', label: 'Settings', desc: 'Notifications, data and status', icon: <Settings size={16} /> },
    { id: 'liquidations', label: 'Liquidations', desc: 'Clusters and model levels', icon: <Flame size={16} /> },
    { id: 'funding', label: 'Funding & OI', desc: 'Cross-venue funding, OI', icon: <Gauge size={16} /> },
    { id: 'positioning', label: 'Positioning', desc: 'Retail vs top traders', icon: <Users size={16} /> },
    { id: 'screener', label: 'RSI Screener', desc: '15m / 1h / 4h heat', icon: <Thermometer size={16} /> },
    { id: 'whales', label: 'Whales', desc: 'Hyperliquid accounts', icon: <Wallet size={16} /> },
    { id: 'markets', label: 'Markets', desc: 'Correlation and altseason', icon: <Globe2 size={16} /> },
    { id: 'intel', label: 'Market Intel', desc: 'Headlines and sentiment', icon: <Radio size={16} /> },
  ] as const;

  const filtered = tools.filter(t => `${t.label} ${t.desc}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="h-full overflow-y-auto px-4 pb-6">
      <div className="py-3">
        <h1 className="text-[15px] font-bold text-white">More</h1>
        <p className="font-mono text-[9px] text-slate-500">Research, alerts and account</p>
      </div>

      <div className="mb-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Account</div>
            <div className="mt-0.5 truncate text-[11px] font-semibold text-white">
              {userEmail || 'Not signed in'}
            </div>
            <div className="mt-0.5 text-[9px] leading-relaxed text-slate-500">
              {userEmail
                ? 'Play and web subscriptions follow this account.'
                : 'Sign in with the same email you use on the website to keep your subscription.'}
            </div>
          </div>
          {userEmail ? (
            <button
              onClick={onSignOut}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[9px] text-slate-400 active:bg-white/10"
            >
              <LogOut size={10} /> Sign out
            </button>
          ) : (
            <button
              onClick={onSignIn}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-brand-accent px-2.5 py-1.5 text-[9px] font-bold text-white active:bg-brand-accent/80"
            >
              <LogIn size={10} /> Sign in
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-brand-accent/[0.1] to-purple-500/[0.05] p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {plan.tier === 'desk' ? <Sparkles size={12} className="text-purple-300" /> : <CreditCard size={12} className="text-brand-accent" />} Current plan
            </div>
            <div className="mt-1 font-mono text-2xl font-black text-white">{label}</div>
            <div className="text-[10px] text-slate-500">
              {plan.tier === 'free' ? '5 AI questions/day' : plan.tier === 'ai' ? '100 AI questions/day' : '200 AI questions/day + web desk'}
            </div>
          </div>
          <button onClick={() => onOpen('plans')} className="rounded-xl bg-brand-accent px-3 py-2 text-[10px] font-bold text-white active:bg-brand-accent/80">
            {plan.tier === 'free' ? 'Upgrade' : 'Plans'}
          </button>
        </div>
        <button onClick={onRestore} className="mt-3 flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[9px] text-slate-400 active:bg-white/10">
          <RotateCcw size={10} /> Restore purchases
        </button>
      </div>

      <h2 className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Desks</h2>
      <div className="relative mt-2">
        <Search size={12} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Filter desks…"
          className="w-full rounded-xl border border-white/10 bg-black/30 py-2 pl-8 pr-3 text-[11px] text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-accent/50"
        />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {filtered.map(t => {
          const tier = PAGE_TIERS[t.id] || 'free';
          const locked = !canAccess(tier, plan.tier);
          return (
            <button key={t.id} onClick={() => onOpen(t.id)} className="relative flex flex-col items-start rounded-2xl border border-white/5 bg-white/[0.03] p-3 text-left active:bg-white/[0.06]">
              {locked && (
                <span className="absolute right-2 top-2 flex items-center gap-0.5 rounded-full border border-amber-400/20 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[7px] font-bold text-amber-300">
                  <LockKeyhole size={7} /> {tierLabel(tier)}
                </span>
              )}
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent">{t.icon}</span>
              <span className="mt-2 text-[11px] font-bold text-white">{t.label}</span>
              <span className="mt-0.5 text-[9px] leading-tight text-slate-500">{t.desc}</span>
            </button>
          );
        })}
        {!filtered.length && (
          <div className="col-span-2 rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-[10px] text-slate-500">
            No desk matches “{q}”.
          </div>
        )}
      </div>

      <h2 className="mt-5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Account & legal</h2>
      <div className="mt-2 overflow-hidden rounded-2xl border border-white/5">
        {LINKS.map(l => (
          <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-between border-b border-white/[0.04] px-4 py-3 text-[11px] text-slate-300 last:border-0 active:bg-white/5">
            {l.label}
            <ExternalLink size={11} className="text-slate-500" />
          </a>
        ))}
      </div>

      <p className="mt-4 text-center font-mono text-[8px] leading-relaxed text-slate-500">
        Data only. No trading, custody or investment advice. Crypto derivatives are high risk.
      </p>
      <div className="mt-3 text-center font-mono text-[8px] text-slate-600">Version 1.0.3 · com.quantdesk.ai</div>
    </div>
  );
};

export default MobileMore;
