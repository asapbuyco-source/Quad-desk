import React, { useState } from 'react';
import {
  AlertTriangle, ArrowRight, CheckCircle2, Clock, CreditCard, ExternalLink,
  LifeBuoy, Loader2, Mail, MessageSquare, Send, ShieldCheck, Sparkles,
} from 'lucide-react';
import { useStore } from '../store';
import { apiFetch } from '../utils/apiClient';
import { PLAN_LABEL } from '../utils/entitlements';

const TOPICS = [
  { id: 'support', label: 'Account / support' },
  { id: 'billing', label: 'Billing / licence' },
  { id: 'api', label: 'API access' },
  { id: 'data', label: 'Data or methodology' },
  { id: 'partnership', label: 'Partnership / referrals' },
];

const inputClass =
  'w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-brand-accent/50';
const labelClass = 'mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-500';

const ContactPage: React.FC = () => {
  const user = useStore(s => s.auth.user);
  const plan = useStore(s => s.auth.plan);
  const setActiveTab = useStore(s => s.setActiveTab);
  const [name, setName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [company, setCompany] = useState('');
  const [topic, setTopic] = useState(() => {
    try {
      const value = sessionStorage.getItem('qd.contact.topic');
      if (value) {
        sessionStorage.removeItem('qd.contact.topic');
        return value;
      }
    } catch { /* ignore */ }
    return 'support';
  });
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (message.trim().length < 10) {
      setStatus({ ok: false, text: 'Add a little more detail so we can help properly.' });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const res = await apiFetch('/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, company, topic, message, website }),
        timeoutMs: 30000,
      });
      const data: any = await res.json().catch(() => ({}));
      if (data?.disabled) {
        throw new Error('Email delivery is not configured on this deployment. Write to support@quantdeskterminal.com.');
      }
      if (res.status === 503) {
        throw new Error('Email delivery is not configured yet. Write to support@quantdeskterminal.com until it is live.');
      }
      if (!res.ok) {
        throw new Error(data?.error || 'Could not send the message. Try again or email support directly.');
      }
      setStatus({ ok: true, text: 'Message sent. We will reply by email, usually within one business day.' });
      setMessage('');
      setCompany('');
    } catch (error: any) {
      setStatus({ ok: false, text: error?.message || 'Could not send the message. Try again or email support directly.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 pb-28 lg:p-6 lg:pb-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent">
                <LifeBuoy size={17} />
              </span>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white">Contact us</h1>
                <p className="text-[11px] text-slate-500">Account, billing, data or API questions. A real person replies.</p>
              </div>
            </div>
          </div>
          <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 font-mono text-[9px] text-emerald-300">
            {PLAN_LABEL[plan]} plan
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <form onSubmit={submit} className="fintech-card p-5">
            <div className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <MessageSquare size={13} className="text-brand-accent" /> Send a message
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                <span className={labelClass}>Your name</span>
                <input value={name} onChange={event => setName(event.target.value)} placeholder="Your name" autoComplete="name" className={inputClass} />
              </label>
              <label>
                <span className={labelClass}>Email</span>
                <input value={email} onChange={event => setEmail(event.target.value)} type="email" required placeholder="you@example.com" autoComplete="email" className={inputClass} />
              </label>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label>
                <span className={labelClass}>Topic</span>
                <select value={topic} onChange={event => setTopic(event.target.value)} className={inputClass}>
                  {TOPICS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
              <label>
                <span className={labelClass}>Company (optional)</span>
                <input value={company} onChange={event => setCompany(event.target.value)} placeholder="Firm or community" autoComplete="organization" className={inputClass} />
              </label>
            </div>

            <label className="mt-3 block">
              <span className={labelClass}>Message</span>
              <textarea
                value={message}
                onChange={event => setMessage(event.target.value)}
                required
                minLength={10}
                maxLength={4000}
                rows={7}
                placeholder="Tell us what you need. Include the symbol, board or page if relevant."
                className={`${inputClass} resize-y leading-relaxed`}
              />
            </label>

            <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
              <label>
                Website
                <input value={website} onChange={event => setWebsite(event.target.value)} tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-xs font-mono text-[8px] leading-relaxed text-slate-600">
                No message data is stored. The message is emailed through Resend and replied to by email.
              </p>
              <button
                type="submit"
                disabled={busy || !email || message.trim().length < 10}
                className="flex items-center justify-center gap-2 rounded-lg bg-brand-accent px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                {busy ? 'Sending…' : 'Send message'}
              </button>
            </div>

            {status && (
              <div className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                status.ok
                  ? 'border-emerald-500/20 bg-emerald-500/[0.07] text-emerald-300'
                  : 'border-amber-500/20 bg-amber-500/[0.07] text-amber-300'
              }`}>
                {status.ok ? <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
                <span>{status.text}</span>
              </div>
            )}
          </form>

          <div className="space-y-3">
            <div className="fintech-card p-4">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Mail size={13} className="text-brand-accent" /> Direct email
              </div>
              <a href="mailto:support@quantdeskterminal.com" className="mt-2 block break-all font-mono text-[12px] text-brand-accent hover:underline">
                support@quantdeskterminal.com
              </a>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                Best for billing receipts, licence keys and data incidents. Include your order reference where possible.
              </p>
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-2 text-[10px] text-slate-400">
                <Clock size={12} className="text-emerald-400" /> Usually within one business day
              </div>
            </div>

            <div className="fintech-card p-4">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <CreditCard size={13} className="text-brand-accent" /> Billing & plans
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                Upgrade, compare plans or activate a licence key from the billing desk.
              </p>
              <button
                onClick={() => setActiveTab('pricing')}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-brand-accent/30 bg-brand-accent/10 py-2 text-[11px] font-bold text-brand-accent hover:bg-brand-accent/20"
              >
                Open plans & billing <ArrowRight size={11} />
              </button>
            </div>

            <div className="fintech-card p-4">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <ShieldCheck size={13} className="text-emerald-400" /> Before you write
              </div>
              <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-slate-500">
                <li>Data issues: include the symbol, board and timestamp.</li>
                <li>Billing: include the email used at checkout.</li>
                <li>API: tell us the venues, symbols and cadence you need.</li>
                <li>We do not provide personalised trading advice.</li>
              </ul>
            </div>

            <div className="rounded-xl border border-brand-accent/20 bg-brand-accent/[0.06] p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-brand-accent">
                <Sparkles size={12} /> Prefer the public page?
              </div>
              <a
                href="/contact"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 flex items-center gap-1 text-[10px] text-slate-400 hover:text-white"
              >
                Open the standalone contact page <ExternalLink size={9} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactPage;
