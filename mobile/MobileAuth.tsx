import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, LockKeyhole, Mail, ShieldCheck, UserPlus, X } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { mobileAuth } from './firebase';

interface Props {
  open: boolean;
  initialEmail?: string;
  onClose: () => void;
}

type Mode = 'signin' | 'create' | 'reset';

const inputClass =
  'mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[12px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-brand-accent/50';

function friendlyError(code: string): string {
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Email or password is incorrect.';
  }
  if (code.includes('email-already-in-use')) return 'That email already has an account. Sign in instead.';
  if (code.includes('weak-password')) return 'Use at least 6 characters for the password.';
  if (code.includes('invalid-email')) return 'Enter a valid email address.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Try again later.';
  if (code.includes('network-request-failed')) return 'Network error. Check the connection and try again.';
  return 'Could not complete that request. Try again.';
}

const MobileAuth: React.FC<Props> = ({ open, initialEmail, onClose }) => {
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(initialEmail || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setEmail(initialEmail || '');
      setError(null);
      setSuccess(null);
      setPassword('');
    }
  }, [open, initialEmail]);

  if (!open) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(mobileAuth, email.trim());
        setSuccess('Reset link sent. Check your inbox.');
        return;
      }
      if (mode === 'create') {
        const result = await createUserWithEmailAndPassword(mobileAuth, email.trim(), password);
        if (result.user && name.trim()) {
          await updateProfile(result.user, { displayName: name.trim() });
        }
        onClose();
        return;
      }
      await signInWithEmailAndPassword(mobileAuth, email.trim(), password);
      onClose();
    } catch (e: any) {
      setError(friendlyError(String(e?.code || e?.message || '')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#09090b] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3"
        onClick={event => event.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-white/15" />
        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent">
              <LockKeyhole size={16} />
            </span>
            <div>
              <h2 className="text-[16px] font-bold text-white">
                {mode === 'create' ? 'Create your account' : mode === 'reset' ? 'Reset password' : 'Sign in'}
              </h2>
              <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                Use the same email on quantdeskterminal.com so Play and web subscriptions stay together.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg border border-white/10 p-1.5 text-slate-500 active:bg-white/10" aria-label="Close sign in">
            <X size={14} />
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          {mode === 'create' && (
            <label className="block">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Name</span>
              <input value={name} onChange={event => setName(event.target.value)} autoComplete="name" placeholder="Your name" className={inputClass} />
            </label>
          )}
          <label className="block">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Email</span>
            <input
              value={email}
              onChange={event => setEmail(event.target.value)}
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className={inputClass}
            />
          </label>
          {mode !== 'reset' && (
            <label className="block">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Password</span>
              <input
                value={password}
                onChange={event => setPassword(event.target.value)}
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                placeholder="At least 6 characters"
                className={inputClass}
              />
            </label>
          )}

          {error && <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.07] px-3 py-2 text-[10px] text-rose-300">{error}</div>}
          {success && (
            <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3 py-2 text-[10px] text-emerald-300">
              <CheckCircle2 size={12} /> {success}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-3 text-[12px] font-bold text-white active:opacity-90 disabled:opacity-60"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : mode === 'create' ? <UserPlus size={13} /> : <Mail size={13} />}
            {busy ? 'Working…' : mode === 'create' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px]">
          {mode !== 'reset' && (
            <button onClick={() => { setMode('reset'); setError(null); }} className="text-slate-500 underline">
              Forgot password?
            </button>
          )}
          <button
            onClick={() => { setMode(mode === 'create' ? 'signin' : 'create'); setError(null); setSuccess(null); }}
            className="font-semibold text-brand-accent"
          >
            {mode === 'create' ? 'I already have an account' : 'Create an account'}
          </button>
        </div>

        <div className="mt-3 flex items-start gap-1.5 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2 text-[8px] leading-relaxed text-slate-500">
          <ShieldCheck size={11} className="mt-0.5 shrink-0 text-emerald-400" />
          Signing in links your RevenueCat subscription to this account. Purchases are still billed and managed by Google Play.
        </div>
      </div>
    </div>
  );
};

export default MobileAuth;
