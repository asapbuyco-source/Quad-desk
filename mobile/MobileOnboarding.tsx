import React, { useState } from 'react';
import { ArrowRight, CandlestickChart, Crown, ShieldCheck, Sparkles, X } from 'lucide-react';
import logoMark from './assets/logo-mark.png';

interface Props {
  onDone: () => void;
  onPlans: () => void;
}

const SLIDES = [
  {
    icon: <Sparkles size={26} />,
    title: 'Your AI market desk',
    body: 'Ask about flow, funding, CVD, liquidations or macro. The assistant reads live data before every answer, and gives a clear long/short lean when you ask.',
    accent: 'from-brand-accent/25 to-purple-500/10',
  },
  {
    icon: <CandlestickChart size={26} />,
    title: 'Charts that do more',
    body: 'Drag to pan, draw horizontal levels, trendlines and zones, then tap Analyze for a directional read with entry, invalidation and key levels drawn on the chart.',
    accent: 'from-sky-500/25 to-brand-accent/10',
  },
  {
    icon: <ShieldCheck size={26} />,
    title: 'Risk before reward',
    body: 'Size the position from your account and stop distance, check leverage and liquidation, and see the market risk context before you act.',
    accent: 'from-emerald-500/25 to-teal-500/10',
  },
  {
    icon: <Crown size={26} />,
    title: 'Choose your desk',
    body: 'Free gives you the AI desk, chart, market, CVD and alerts. AI Pro and Desk Pro unlock the deeper research desks, more AI and the full web terminal.',
    accent: 'from-purple-500/25 to-amber-500/10',
  },
];

const MobileOnboarding: React.FC<Props> = ({ onDone, onPlans }) => {
  const [i, setI] = useState(0);
  const slide = SLIDES[i];
  const last = i === SLIDES.length - 1;

  const next = () => {
    if (last) onDone();
    else setI(v => v + 1);
  };

  return (
    <div className="flex h-full flex-col bg-[#050505] px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img src={logoMark} alt="" className="h-7 w-auto object-contain" />
          <span className="text-[10px] font-black tracking-[0.16em] text-white">QUANT DESK AI</span>
        </div>
        <button onClick={onDone} className="rounded-lg border border-white/10 p-1.5 text-slate-500 active:bg-white/10" aria-label="Skip onboarding">
          <X size={14} />
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className={`flex h-20 w-20 items-center justify-center rounded-3xl border border-white/10 bg-gradient-to-br ${slide.accent} text-white shadow-2xl`}>
          {slide.icon}
        </div>
        <h1 className="mt-6 max-w-[290px] text-[26px] font-black leading-tight tracking-tight text-white">{slide.title}</h1>
        <p className="mt-3 max-w-[310px] text-[12px] leading-relaxed text-slate-400">{slide.body}</p>

        <div className="mt-8 flex items-center gap-1.5">
          {SLIDES.map((_, idx) => (
            <span key={idx} className={`h-1.5 rounded-full transition-all ${idx === i ? 'w-6 bg-brand-accent' : 'w-1.5 bg-white/15'}`} />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <button onClick={next} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-3.5 text-[13px] font-bold text-white active:opacity-90">
          {last ? 'Start free' : 'Next'} <ArrowRight size={14} />
        </button>
        {last ? (
          <button onClick={onPlans} className="w-full rounded-xl border border-white/10 py-2.5 text-[11px] font-semibold text-slate-400 active:bg-white/5">
            See paid plans
          </button>
        ) : (
          <button onClick={onDone} className="w-full py-2 text-[10px] text-slate-600 active:text-slate-400">
            Skip
          </button>
        )}
        <p className="text-center font-mono text-[7px] leading-relaxed text-slate-600">
          Data-based market views · not personalized investment advice
        </p>
      </div>
    </div>
  );
};

export default MobileOnboarding;
