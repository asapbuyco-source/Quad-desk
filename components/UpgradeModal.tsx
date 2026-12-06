import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, CreditCard, Crown, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useStore } from '../store';
import {
  ANNUAL_CHECKOUT_AVAILABLE,
  PLAN_LABEL,
  PRICING,
  buildCheckoutUrl,
  isAdminEmail,
  type Plan,
} from '../utils/entitlements';
import { purchaseWebTier, webBillingReady } from '../lib/revenuecatWeb';

type PaidTier = Exclude<Plan, 'free'>;

interface UpgradeDetail {
  tier?: PaidTier;
  source?: string;
}

const TIERS: PaidTier[] = ['starter', 'pro', 'team'];

const SELLING_POINTS: Record<PaidTier, string[]> = {
  starter: ['Executed order flow + CVD', 'Whale positions', 'Depth ladder & imbalance'],
  pro: ['Liquidity, bias and regime desks', 'Analytics & advanced charting', 'Sentinel, ULIS and tactical scans'],
  team: ['Everything in Pro', 'API access (beta)', 'Team seats & priority support'],
};

const UpgradeModal: React.FC = () => {
  const user = useStore(s => s.auth.user);
  const plan = useStore(s => s.auth.plan);
  const hasEntered = useStore(s => s.ui.hasEntered);
  const setActiveTab = useStore(s => s.setActiveTab);
  const [open, setOpen] = useState(false);
  const [annual, setAnnual] = useState(false);
  const [tier, setTier] = useState<PaidTier>('pro');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<UpgradeDetail>).detail || {};
      if (detail.tier && TIERS.includes(detail.tier)) setTier(detail.tier);
      setError(null);
      setOpen(true);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('qd-upgrade', onOpen);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('qd-upgrade', onOpen);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!open) return null;

  const admin = isAdminEmail(user?.email);

  const continueWith = async (target: PaidTier) => {
    setError(null);
    if (target === 'team') {
      setOpen(false);
      try { sessionStorage.setItem('qd.contact.topic', 'billing'); } catch { /* ignore */ }
      if (hasEntered) setActiveTab('contact');
      else window.location.href = '/contact?topic=billing';
      return;
    }
    if (webBillingReady()) {
      if (!user) {
        setError('Sign in first so the subscription is linked to your account.');
        return;
      }
      setBusy(true);
      try {
        const result = await purchaseWebTier(target === 'pro' ? 'pro' : 'starter', annual, user.uid, user.email);
        if (result.error) throw new Error(result.error);
        if (result.plan === 'free') {
          setError('Purchase completed, but the entitlement did not activate yet. Refresh in a moment.');
          return;
        }
        useStore.getState().setSubscription(result.plan, 'active');
        setOpen(false);
      } catch (e: any) {
        setError(e?.message || 'Purchase could not be completed.');
      } finally {
        setBusy(false);
      }
      return;
    }
    const href = buildCheckoutUrl({ email: user?.email, userId: user?.uid }, target, annual);
    if (href) {
      window.open(href, '_blank', 'noopener,noreferrer');
      setOpen(false);
      return;
    }
    setOpen(false);
    if (hasEntered) setActiveTab('contact');
    else window.location.href = '/contact';
  };

  const openContact = () => {
    setOpen(false);
    try { sessionStorage.setItem('qd.contact.topic', 'billing'); } catch { /* ignore */ }
    if (hasEntered) setActiveTab('contact');
    else window.location.href = '/contact?topic=billing';
  };

  const openPlans = () => {
    setOpen(false);
    if (hasEntered) setActiveTab('pricing');
    else document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Upgrade Quant Desk"
      onClick={() => setOpen(false)}
    >
      <div
        className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a0d] shadow-[0_30px_120px_rgba(0,0,0,0.75)]"
        onClick={event => event.stopPropagation()}
      >
        <div className="relative border-b border-white/5 bg-gradient-to-br from-brand-accent/[0.12] via-purple-500/[0.05] to-transparent px-5 py-4 sm:px-6">
          <button
            onClick={() => setOpen(false)}
            aria-label="Close upgrade popup"
            className="absolute right-3 top-3 rounded-lg border border-white/10 p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={15} />
          </button>
          <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] text-brand-accent">
            <Sparkles size={13} /> Quant Desk Pro
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">Unlock the full desk</h2>
          <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-slate-400">
            More flow, more context and every research board. Cancel any time in the billing portal.
          </p>
        </div>

        <div className="max-h-[calc(90dvh-130px)] overflow-y-auto px-4 pb-5 pt-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-white/10 bg-black/30 p-0.5">
              {(['month', 'year'] as const).map(value => {
                const disabled = value === 'year' && !ANNUAL_CHECKOUT_AVAILABLE;
                return (
                  <button
                    key={value}
                    onClick={() => !disabled && setAnnual(value === 'year')}
                    disabled={disabled}
                    className={`rounded-md px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${
                      (value === 'year') === annual ? 'bg-brand-accent/20 text-brand-accent' : 'text-slate-500'
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    {value === 'month' ? 'Monthly' : ANNUAL_CHECKOUT_AVAILABLE ? 'Annual · save ~20%' : 'Annual · soon'}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[10px] text-slate-500">
              {plan === 'free' ? 'Free plan active' : `${PLAN_LABEL[plan]} active`}
            </span>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {TIERS.map(value => {
              const price = annual ? PRICING[value].annual : PRICING[value].price;
              const selected = tier === value;
              const current = plan === value;
              return (
                <button
                  key={value}
                  onClick={() => setTier(value)}
                  className={`relative flex flex-col rounded-xl border p-4 text-left transition-colors ${
                    selected
                      ? 'border-brand-accent/50 bg-brand-accent/[0.08]'
                      : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04]'
                  }`}
                >
                  {value === 'pro' && (
                    <span className="absolute right-3 top-3 rounded-full bg-brand-accent/15 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-brand-accent">
                      Best value
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white">
                    {value === 'team' ? <Crown size={12} className="text-purple-300" /> : <CreditCard size={12} className="text-brand-accent" />}
                    {PLAN_LABEL[value]}
                  </span>
                  <span className="mt-2 font-mono text-2xl font-black text-white">
                    ${price}
                    <span className="text-[10px] font-normal text-slate-500">/{annual ? 'yr' : 'mo'}</span>
                  </span>
                  <span className="mt-1 text-[10px] leading-snug text-slate-500">{PRICING[value].blurb}</span>
                  <ul className="mt-3 flex-1 space-y-1.5">
                    {SELLING_POINTS[value].map(point => (
                      <li key={point} className="flex items-start gap-1.5 text-[10px] leading-snug text-slate-300">
                        <Check size={10} className="mt-0.5 shrink-0 text-emerald-400" /> {point}
                      </li>
                    ))}
                  </ul>
                  <span className={`mt-3 rounded-lg py-2 text-center text-[10px] font-bold ${
                    current
                      ? 'border border-white/10 text-slate-500'
                      : selected
                        ? 'bg-brand-accent text-white'
                        : 'border border-white/10 text-slate-300'
                  }`}>
                    {current ? 'Current plan' : selected ? 'Selected' : `Choose ${PLAN_LABEL[value]}`}
                  </span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/[0.08] px-3 py-2 text-[11px] leading-relaxed text-amber-300">
              {error}
            </div>
          )}

          <button
            onClick={() => continueWith(tier)}
            disabled={busy || plan === tier || admin}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-3 text-[12px] font-bold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy
              ? 'Opening secure checkout…'
              : admin
                ? 'Admin account has full access'
                : plan === tier
                  ? 'This plan is active'
                  : `Continue with ${PLAN_LABEL[tier]}`}
            {!busy && !admin && plan !== tier && <ArrowRight size={14} />}
          </button>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={openContact}
              className="text-[10px] text-slate-500 underline hover:text-slate-300"
            >
              Need an invoice or institutional access? Contact us
            </button>
            <button
              onClick={openPlans}
              className="text-[10px] font-semibold text-brand-accent hover:underline"
            >
              See all plans & billing
            </button>
          </div>

          <div className="mt-3 flex items-center justify-center gap-1.5 text-center font-mono text-[8px] text-slate-600">
            <ShieldCheck size={10} /> Secure checkout · cancel anytime · data only, not investment advice
          </div>
        </div>
      </div>
    </div>
  );
};

export default UpgradeModal;
