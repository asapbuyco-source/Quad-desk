import React from 'react';
import { ArrowLeft, ArrowRight, Check, Crown, Eye, LockKeyhole, Sparkles } from 'lucide-react';
import { PageTier, tierLabel } from './access';

interface Props {
  title: string;
  tier: PageTier;
  onBack: () => void;
  onSubscribe: () => void;
  children: React.ReactNode;
}

const COPY: Record<Exclude<PageTier, 'free'>, { headline: string; price: string; bullets: string[] }> = {
  ai: {
    headline: 'Unlock every AI Pro desk',
    price: '$8.99 / month',
    bullets: [
      'Liquidations, funding, positioning, screener, markets, macro and strategy',
      '100 AI questions per day',
      'Live data with AI reads and chart levels',
    ],
  },
  desk: {
    headline: 'Unlock the full Desk Pro',
    price: '$23.99 / month',
    bullets: [
      'Everything in AI Pro',
      'Hyperliquid whales and ULIS cascade risk',
      '200 AI questions per day plus the full web research terminal',
    ],
  },
};

const MobileLockedPage: React.FC<Props> = ({ title, tier, onBack, onSubscribe, children }) => {
  const paidTier = tier === 'desk' ? 'desk' : 'ai';
  const copy = COPY[paidTier];

  return (
    <div className="relative h-full overflow-hidden">
      <div className="pointer-events-none h-full select-none opacity-45 blur-[3px]" aria-hidden="true">
        {children}
      </div>

      <div className="absolute inset-0 flex flex-col bg-gradient-to-b from-[#050505]/20 via-[#050505]/75 to-[#050505]">
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={onBack} className="rounded-lg border border-white/10 p-1.5 text-slate-300 active:bg-white/10" aria-label="Back">
            <ArrowLeft size={15} />
          </button>
          <span className="flex items-center gap-1 rounded-full border border-brand-accent/30 bg-brand-accent/10 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-wider text-brand-accent">
            <Eye size={9} /> Live preview
          </span>
        </div>

        <div className="flex-1" />

        <div className="mx-4 mb-4 rounded-2xl border border-brand-accent/30 bg-[#09090b]/95 p-4 shadow-2xl shadow-black/60 backdrop-blur-xl">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-accent to-purple-500 text-white">
              {paidTier === 'desk' ? <Crown size={16} /> : <LockKeyhole size={16} />}
            </span>
            <div className="min-w-0">
              <div className="text-[8px] font-bold uppercase tracking-[0.2em] text-brand-accent">{tierLabel(tier)}</div>
              <h2 className="mt-0.5 text-[15px] font-bold leading-tight text-white">Unlock {title}</h2>
              <p className="mt-0.5 text-[9px] text-slate-500">{copy.headline}</p>
            </div>
          </div>

          <ul className="mt-3 space-y-1.5">
            {copy.bullets.map(b => (
              <li key={b} className="flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-300">
                <Check size={10} className="mt-0.5 shrink-0 text-emerald-400" /> {b}
              </li>
            ))}
          </ul>

          <div className="mt-3 flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
            <span className="flex items-center gap-1.5 text-[10px] text-slate-400"><Sparkles size={11} className="text-brand-accent" /> {tierLabel(tier)}</span>
            <span className="font-mono text-[12px] font-black text-white">{copy.price}</span>
          </div>

          <button
            onClick={onSubscribe}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-3 text-[12px] font-bold text-white active:opacity-90"
          >
            Subscribe to unlock <ArrowRight size={13} />
          </button>
          <button onClick={onBack} className="mt-1.5 w-full rounded-xl border border-white/10 py-2 text-[10px] font-semibold text-slate-400 active:bg-white/5">
            Maybe later
          </button>
          <p className="mt-2 text-center font-mono text-[7px] leading-relaxed text-slate-600">
            Billed through Google Play · cancel anytime · data-based market views, not personalized advice
          </p>
        </div>
      </div>
    </div>
  );
};

export default MobileLockedPage;
