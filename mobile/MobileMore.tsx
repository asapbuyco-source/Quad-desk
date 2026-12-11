import React, { useMemo, useState } from 'react';
import {
  Bell, BrainCircuit, Calculator, CreditCard, ExternalLink, Flame, Gauge, Globe2, Grid2X2, Headset,
  Landmark, Layers, LockKeyhole, LogIn, LogOut, Radio, RotateCcw, Search, Settings,
  Sparkles, Thermometer, Users, Wallet, Waves,
} from 'lucide-react';
import type { PlanState } from './billing';
import { PAGE_TIERS, canAccess, tierLabel } from './access';

type Target =
  | 'cvd' | 'alerts' | 'liquidations' | 'liqmap' | 'funding' | 'positioning' | 'screener'
  | 'whales' | 'markets' | 'intel' | 'plans' | 'strategy' | 'macro' | 'ulis'
  | 'risk' | 'settings' | 'support';

const LINKS = [
  { label: 'Full web terminal', href: 'https://quantdeskterminal.com' },
  { label: 'Privacy policy', href: 'https://quantdeskterminal.com/privacy' },
  { label: 'Terms of service', href: 'https://quantdeskterminal.com/terms' },
  { label: 'Refund policy', href: 'https://quantdeskterminal.com/refund' },
  { label: 'Data status', href: 'https://quantdeskterminal.com/status' },
];

type Tool = {
  id: Target;
  label: string;
  desc: string;
  icon: React.ReactNode;
  featured?: boolean;
  badge?: string;
};

const RESEARCH: Tool[] = [
  { id: 'strategy', label: 'Macro Strategy', desc: 'AI directional read across flow, funding and macro', icon: <BrainCircuit size={16} />, featured: true, badge: 'Popular' },
  { id: 'ulis', label: 'ULIS', desc: 'Liquidity instability and cascade risk', icon: <Layers size={16} />, featured: true },
  { id: 'whales', label: 'Whales', desc: 'Largest Hyperliquid accounts and positions', icon: <Wallet size={16} />, featured: true, badge: 'Desk Pro' },
  { id: 'positioning', label: 'Positioning', desc: 'Retail vs top traders, long/short and taker flow', icon: <Users size={16} /> },
  { id: 'liquidations', label: 'Liquidations', desc: 'Forced-order clusters and the nearest fuel', icon: <Flame size={16} /> },
  { id: 'liqmap', label: 'LiqMap', desc: 'Liquidation heatmap across price and time', icon: <Grid2X2 size={16} />, featured: true, badge: 'New' },
  { id: 'funding', label: 'Funding & OI', desc: 'Cross-venue funding, open interest and premium', icon: <Gauge size={16} /> },
];

const MARKET_TOOLS: Tool[] = [
  { id: 'cvd', label: 'CVD', desc: 'Cumulative delta, divergence and venue flow', icon: <Waves size={16} /> },
  { id: 'screener', label: 'RSI Screener', desc: '15m / 1h / 4h heat across liquid perps', icon: <Thermometer size={16} /> },
  { id: 'markets', label: 'Markets', desc: 'Correlation, rotation and altseason', icon: <Globe2 size={16} /> },
  { id: 'intel', label: 'Market Intel', desc: 'Headlines and sentiment context', icon: <Radio size={16} /> },
  { id: 'macro', label: 'Macro & FX', desc: 'Rates, inflation, dollar and FX', icon: <Landmark size={16} /> },
  { id: 'risk', label: 'Risk management', desc: 'Size the trade, check leverage and liquidation', icon: <Calculator size={16} /> },
];

const APP_TOOLS: Tool[] = [
  { id: 'alerts', label: 'Price alerts', desc: 'Local alerts checked every 20 seconds', icon: <Bell size={16} /> },
  { id: 'settings', label: 'Settings', desc: 'Notifications, data, API status and account', icon: <Settings size={16} /> },
  { id: 'plans', label: 'Plans & billing', desc: 'AI Pro, Desk Pro and restore purchases', icon: <CreditCard size={16} /> },
];

const GROUPS = [
  { title: 'Pro research', subtitle: 'The desks traders upgrade for', items: RESEARCH },
  { title: 'Market tools', subtitle: 'Flow, risk and context', items: MARKET_TOOLS },
  { title: 'App & account', subtitle: 'Alerts, settings and billing', items: APP_TOOLS },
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
  const needle = q.trim().toLowerCase();

  const groups = useMemo(
    () => GROUPS.map(group => ({
      ...group,
      items: group.items.filter(item => !needle || `${item.label} ${item.desc}`.toLowerCase().includes(needle)),
    })).filter(group => group.items.length),
    [needle],
  );

  const renderCard = (tool: Tool) => {
    const tier = PAGE_TIERS[tool.id] || 'free';
    const locked = !canAccess(tier, plan.tier);
    return (
      <button
        key={tool.id}
        onClick={() => onOpen(tool.id)}
        className={`relative flex flex-col items-start overflow-hidden rounded-2xl border p-3 text-left active:bg-white/[0.07] ${
          tool.featured
            ? 'border-brand-accent/20 bg-gradient-to-br from-brand-accent/[0.09] to-purple-500/[0.04]'
            : 'border-white/5 bg-white/[0.03]'
        }`}
      >
        {locked && (
          <span className="absolute right-2 top-2 flex items-center gap-0.5 rounded-full border border-amber-400/20 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[7px] font-bold text-amber-300">
            <LockKeyhole size={7} /> {tierLabel(tier)}
          </span>
        )}
        {!locked && tool.badge && (
          <span className="absolute right-2 top-2 rounded-full bg-brand-accent/15 px-1.5 py-0.5 font-mono text-[7px] font-bold uppercase tracking-wider text-brand-accent">
            {tool.badge}
          </span>
        )}
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tool.featured ? 'bg-brand-accent/15 text-brand-accent' : 'bg-white/5 text-slate-400'}`}>
          {tool.icon}
        </span>
        <span className="mt-2 text-[11px] font-bold text-white">{tool.label}</span>
        <span className="mt-0.5 text-[9px] leading-tight text-slate-500">{tool.desc}</span>
        <span className={`mt-2 font-mono text-[7px] font-bold uppercase tracking-wider ${locked ? 'text-amber-300' : 'text-emerald-400'}`}>
          {locked ? `Unlock with ${tierLabel(tier)}` : 'Included'}
        </span>
      </button>
    );
  };

  return (
    <div className="h-full overflow-y-auto px-4 pb-6">
      <div className="py-3">
        <h1 className="text-[15px] font-bold text-white">More</h1>
        <p className="font-mono text-[9px] text-slate-500">Research desks, tools and account</p>
      </div>

      <button
        onClick={() => onOpen('support')}
        className="mb-2 flex w-full items-center gap-3 rounded-2xl border border-brand-accent/25 bg-gradient-to-r from-brand-accent/[0.12] to-purple-500/[0.05] p-3 text-left active:bg-brand-accent/[0.16]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent">
          <Headset size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-bold text-white">Customer service</span>
          <span className="block text-[9px] leading-relaxed text-slate-500">Ask the support AI, then forward the details to the team.</span>
        </span>
        <span className="rounded-full border border-brand-accent/25 bg-brand-accent/10 px-2 py-1 font-mono text-[7px] font-bold uppercase tracking-wider text-brand-accent">Help</span>
      </button>

      <div className="mb-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Account</div>
            <div className="mt-0.5 truncate text-[11px] font-semibold text-white">{userEmail || 'Not signed in'}</div>
            <div className="mt-0.5 text-[9px] leading-relaxed text-slate-500">
              {userEmail
                ? 'Play and web subscriptions follow this account.'
                : 'Sign in with the same email you use on the website to keep your subscription.'}
            </div>
          </div>
          {userEmail ? (
            <button onClick={onSignOut} className="flex shrink-0 items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[9px] text-slate-400 active:bg-white/10">
              <LogOut size={10} /> Sign out
            </button>
          ) : (
            <button onClick={onSignIn} className="flex shrink-0 items-center gap-1 rounded-lg bg-brand-accent px-2.5 py-1.5 text-[9px] font-bold text-white active:bg-brand-accent/80">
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
              {plan.tier === 'free' ? '5 AI questions/day · core desks' : plan.tier === 'ai' ? '100 AI questions/day · AI Pro desks' : '200 AI questions/day + web desk'}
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

      <div className="relative mt-3">
        <Search size={12} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={q}
          onChange={event => setQ(event.target.value)}
          placeholder="Find a desk or tool…"
          className="w-full rounded-xl border border-white/10 bg-black/30 py-2 pl-8 pr-3 text-[11px] text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-accent/50"
        />
      </div>

      {groups.map(group => (
        <section key={group.title} className="mt-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-300">{group.title}</h2>
              <p className="font-mono text-[8px] text-slate-600">{group.subtitle}</p>
            </div>
            {group.title === 'Pro research' && plan.tier === 'free' && (
              <button onClick={() => onOpen('plans')} className="font-mono text-[8px] font-bold text-brand-accent">See Pro</button>
            )}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {group.items.map(renderCard)}
          </div>
        </section>
      ))}

      {!groups.length && (
        <div className="mt-4 rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-[10px] text-slate-500">
          No desk or tool matches “{q}”.
        </div>
      )}

      <h2 className="mt-5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Account & legal</h2>
      <div className="mt-2 overflow-hidden rounded-2xl border border-white/5">
        {LINKS.map(link => (
          <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-between border-b border-white/[0.04] px-4 py-3 text-[11px] text-slate-300 last:border-0 active:bg-white/5">
            {link.label}
            <ExternalLink size={11} className="text-slate-500" />
          </a>
        ))}
      </div>

      <p className="mt-4 text-center font-mono text-[8px] leading-relaxed text-slate-500">
        Data only. No trading, custody or investment advice. Crypto derivatives are high risk.
      </p>
      <div className="mt-3 text-center font-mono text-[8px] text-slate-600">Version 1.0.12 · com.quantdesk.ai</div>
    </div>
  );
};

export default MobileMore;
