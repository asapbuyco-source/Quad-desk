import React, { useEffect, useRef, useState } from 'react';
import { Check, CreditCard, Crown, Loader2, LogIn, RotateCcw, Sparkles } from 'lucide-react';
import {
  PLAY_PRODUCTS,
  RC_ANDROID_KEY,
  findPackage,
  getOfferings,
  manageSubscriptionUrl,
  purchase,
  restore,
  type PlanState,
} from './billing';

interface Props {
  plan: PlanState;
  userEmail?: string | null;
  onSignIn?: () => void;
  onPlan: (plan: PlanState) => void;
}

const FEATURES = {
  free: [
    '5 AI questions per day',
    'Live cross-venue prices',
    'Macro snapshot',
    'CVD snapshot',
  ],
  ai: [
    '100 AI questions per day',
    'Macro trends with 1m/3m direction',
    'CVD across Binance, Coinbase and Hyperliquid',
    'Funding, OI and liquidation context',
    'LiqMap heatmap and liquidation clusters',
    'Priority answer length',
  ],
  desk: [
    'Everything in AI Pro',
    '200 AI questions per day',
    'Full web terminal access',
    'All Pro boards and analytics',
    'Priority support',
  ],
};

const MobilePlans: React.FC<Props> = ({ plan, userEmail, onSignIn, onPlan }) => {
  const [annual, setAnnual] = useState(false);
  const [offering, setOffering] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getOfferings().then(setOffering);
  }, []);

  useEffect(() => {
    if (message) scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [message]);

  const productId = (tier: 'ai' | 'desk') =>
    tier === 'ai'
      ? (annual ? PLAY_PRODUCTS.aiAnnual : PLAY_PRODUCTS.aiMonthly)
      : (annual ? PLAY_PRODUCTS.deskAnnual : PLAY_PRODUCTS.deskMonthly);

  const storePrice = (tier: 'ai' | 'desk', fallback: string) => {
    const pkg = findPackage(offering, productId(tier));
    return pkg?.product?.priceString || fallback;
  };

  const subscribe = async (tier: 'ai' | 'desk') => {
    if (!RC_ANDROID_KEY) {
      setMessage('Google Play billing is not configured in this build. Add the RevenueCat Android key and Play products.');
      return;
    }
    setBusy(tier);
    setMessage(null);
    try {
      const next = await purchase(productId(tier));
      if (next.tier === 'free') {
        setMessage('Purchase completed, but the entitlement did not activate. Tap Restore purchases.');
      } else {
        onPlan(next);
        setMessage(next.tier === 'desk' ? 'Desk Pro activated.' : 'AI Pro activated.');
      }
    } catch (e: any) {
      setMessage(e?.message || 'Purchase could not be completed.');
    } finally {
      setBusy(null);
    }
  };

  const restorePlan = async () => {
    if (!RC_ANDROID_KEY) {
      setMessage('Google Play billing is not configured in this build.');
      return;
    }
    setBusy('restore');
    setMessage(null);
    try {
      const next = await restore();
      onPlan(next);
      setMessage(next.tier === 'free' ? 'No active subscription found.' : 'Purchases restored.');
    } catch (e: any) {
      setMessage(e?.message || 'Restore failed.');
    } finally {
      setBusy(null);
    }
  };

  const current = (tier: 'free' | 'ai' | 'desk') => plan.tier === tier;

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto px-4 pb-6">
      <div className="py-3 text-center">
        <div className="flex items-center justify-center gap-2 text-brand-accent">
          <Sparkles size={14} />
          <span className="text-[9px] font-bold uppercase tracking-[0.2em]">Quant Desk AI</span>
        </div>
        <h1 className="mt-1 text-xl font-bold text-white">More AI. More market.</h1>
        <p className="mt-1 text-[11px] text-slate-500">Cancel anytime in Google Play.</p>
        {userEmail ? (
          <p className="mt-1 font-mono text-[8px] text-emerald-400">Signed in as {userEmail}</p>
        ) : onSignIn ? (
          <button onClick={onSignIn} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-brand-accent/30 bg-brand-accent/10 px-2.5 py-1.5 text-[9px] font-bold text-brand-accent">
            <LogIn size={10} /> Sign in to sync web and Play
          </button>
        ) : null}

        <div className="mt-3 inline-flex rounded-lg border border-white/10 bg-black/30 p-0.5">
          {(['month', 'year'] as const).map(b => (
            <button
              key={b}
              onClick={() => setAnnual(b === 'year')}
              className={`rounded-md px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${
                (b === 'year') === annual ? 'bg-brand-accent/20 text-brand-accent' : 'text-slate-500'
              }`}
            >
              {b === 'month' ? 'Monthly' : 'Annual · save ~20%'}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="mb-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
          {message}
        </div>
      )}

      <div className="space-y-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-bold text-white">Free</h2>
            <span className="font-mono text-lg font-black text-white">$0</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">Try the AI desk with fresh data every day.</p>
          <ul className="mt-2 space-y-1">
            {FEATURES.free.map(f => <li key={f} className="flex items-start gap-1.5 text-[11px] text-slate-400"><Check size={11} className="mt-0.5 shrink-0 text-emerald-400" />{f}</li>)}
          </ul>
          <button disabled className="mt-3 w-full rounded-xl border border-white/10 py-2.5 text-[11px] font-bold text-slate-500">
            {current('free') ? 'Current plan' : 'Included'}
          </button>
        </div>

        <div className="relative rounded-2xl border border-brand-accent/40 bg-gradient-to-br from-brand-accent/[0.12] to-purple-500/[0.06] p-4">
          {annual && (
            <span className="absolute right-3 top-3 rounded-full bg-brand-accent/20 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-brand-accent">Best value</span>
          )}
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-brand-accent" />
            <h2 className="text-[13px] font-bold text-white">AI Pro</h2>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="font-mono text-2xl font-black text-white">{storePrice('ai', annual ? '$84.99' : '$8.99')}</span>
            <span className="text-[10px] text-slate-500">/{annual ? 'year' : 'month'}</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">For traders who want the AI to read flow and macro before answering.</p>
          <ul className="mt-2 space-y-1">
            {FEATURES.ai.map(f => <li key={f} className="flex items-start gap-1.5 text-[11px] text-slate-300"><Check size={11} className="mt-0.5 shrink-0 text-emerald-400" />{f}</li>)}
          </ul>
          <button
            onClick={() => subscribe('ai')}
            disabled={busy !== null || current('ai') || current('desk')}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-accent py-2.5 text-[11px] font-bold text-white active:bg-brand-accent/80 disabled:opacity-50"
          >
            {busy === 'ai' ? <Loader2 size={12} className="animate-spin" /> : <CreditCard size={12} />}
            {current('ai') || current('desk') ? 'Current plan' : 'Subscribe to AI Pro'}
          </button>
        </div>

        <div className="rounded-2xl border border-purple-500/25 bg-purple-500/[0.06] p-4">
          <div className="flex items-center gap-2">
            <Crown size={14} className="text-purple-300" />
            <h2 className="text-[13px] font-bold text-white">Desk Pro</h2>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="font-mono text-2xl font-black text-white">{storePrice('desk', annual ? '$229.99' : '$23.99')}</span>
            <span className="text-[10px] text-slate-500">/{annual ? 'year' : 'month'}</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">AI plus the full Quant Desk terminal on the web.</p>
          <ul className="mt-2 space-y-1">
            {FEATURES.desk.map(f => <li key={f} className="flex items-start gap-1.5 text-[11px] text-slate-300"><Check size={11} className="mt-0.5 shrink-0 text-emerald-400" />{f}</li>)}
          </ul>
          <button
            onClick={() => subscribe('desk')}
            disabled={busy !== null || current('desk')}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/15 py-2.5 text-[11px] font-bold text-purple-200 active:bg-purple-500/25 disabled:opacity-50"
          >
            {busy === 'desk' ? <Loader2 size={12} className="animate-spin" /> : <Crown size={12} />}
            {current('desk') ? 'Current plan' : 'Subscribe to Desk Pro'}
          </button>
        </div>
      </div>

      <button
        onClick={restorePlan}
        disabled={busy !== null}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2.5 text-[11px] text-slate-400 active:bg-white/5 disabled:opacity-50"
      >
        {busy === 'restore' ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />} Restore purchases
      </button>

      <button
        onClick={() => window.open(manageSubscriptionUrl(), '_system')}
        className="mt-2 w-full text-center text-[10px] text-slate-500 underline"
      >
        Manage subscription in Google Play
      </button>

      <p className="mt-4 text-center text-[9px] leading-relaxed text-slate-500">
        Subscriptions auto-renew until cancelled in Google Play. Payment is charged to your Google Play account.
        Prices shown come from Google Play when available. Data only, not investment advice.
      </p>
    </div>
  );
};

export default MobilePlans;
