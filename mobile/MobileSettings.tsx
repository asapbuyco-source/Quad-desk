import React, { useEffect, useState } from 'react';
import {
  AlertCircle, Bell, CheckCircle2, Crown, Database, ExternalLink, LogIn, LogOut, RefreshCw,
  RotateCcw, ShieldCheck, Sparkles, Trash2,
} from 'lucide-react';
import { getJson } from './api';
import type { PlanState } from './billing';
import { Card, Label, MobilePage } from './MobileUI';

interface Props {
  plan: PlanState;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onBack: () => void;
  onPlans: () => void;
  onRestore: () => void;
  onResetOnboarding: () => void;
}

const LINKS = [
  { label: 'Privacy policy', href: 'https://quantdeskterminal.com/privacy' },
  { label: 'Terms of service', href: 'https://quantdeskterminal.com/terms' },
  { label: 'Refund policy', href: 'https://quantdeskterminal.com/refund' },
  { label: 'Data status', href: 'https://quantdeskterminal.com/status' },
];

const MobileSettings: React.FC<Props> = ({
  plan, userEmail, onSignIn, onSignOut, onBack, onPlans, onRestore, onResetOnboarding,
}) => {
  const [notif, setNotif] = useState('checking');
  const [api, setApi] = useState<'checking' | 'ok' | 'down'>('checking');
  const [message, setMessage] = useState<string | null>(null);

  const checkNotif = async () => {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const p = await LocalNotifications.checkPermissions();
      setNotif(p.display);
    } catch {
      setNotif('unavailable');
    }
  };

  useEffect(() => {
    checkNotif();
    getJson('/health', { ttlMs: 0, timeoutMs: 10000 }).then(() => setApi('ok')).catch(() => setApi('down'));
  }, []);

  const requestNotif = async () => {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const p = await LocalNotifications.requestPermissions();
      setNotif(p.display);
      setMessage(p.display === 'granted' ? 'Notifications enabled.' : 'Notifications were not granted.');
    } catch {
      setMessage('Notification permission is unavailable in this build.');
    }
  };

  const clearChat = () => {
    try { localStorage.removeItem('qdm.ai.chat.v1'); } catch { /* ignore */ }
    setMessage('Chat memory cleared.');
  };

  const clearDrawings = () => {
    try { localStorage.removeItem('qdm.chart.drawings.v1'); } catch { /* ignore */ }
    setMessage('Chart drawings cleared.');
  };

  const clearCache = () => {
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith('qdm.cache.v1:'))
        .forEach(k => localStorage.removeItem(k));
    } catch { /* ignore */ }
    setMessage('Market cache cleared.');
  };

  const resetOnboarding = () => {
    try { localStorage.removeItem('qdm.onboarded.v1'); } catch { /* ignore */ }
    onResetOnboarding();
  };

  const planLabel = plan.tier === 'desk' ? 'Desk Pro' : plan.tier === 'ai' ? 'AI Pro' : 'Free';
  const notifTone = notif === 'granted' ? 'text-emerald-400' : notif === 'denied' ? 'text-rose-400' : 'text-amber-300';
  const apiTone = api === 'ok' ? 'text-emerald-400' : api === 'down' ? 'text-rose-400' : 'text-slate-400';

  return (
    <MobilePage title="Settings" subtitle="Notifications, data and system status" onBack={onBack}>
      {message && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-brand-accent/20 bg-brand-accent/10 px-3 py-2 text-[10px] text-brand-accent">
          {message}
          <button onClick={() => setMessage(null)} className="text-[8px] underline">dismiss</button>
        </div>
      )}

      <Card className="mb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <Label>Account</Label>
            <div className="mt-1 truncate text-[11px] font-semibold text-white">{userEmail || 'Not signed in'}</div>
            <div className="mt-0.5 text-[9px] leading-relaxed text-slate-500">
              {userEmail ? 'Play and web subscriptions follow this account.' : 'Sign in with the same email as the website to keep access.'}
            </div>
          </div>
          {userEmail ? (
            <button onClick={onSignOut} className="flex shrink-0 items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-[9px] text-slate-400 active:bg-white/10">
              <LogOut size={10} /> Sign out
            </button>
          ) : (
            <button onClick={onSignIn} className="flex shrink-0 items-center gap-1 rounded-lg bg-brand-accent px-2.5 py-1.5 text-[9px] font-bold text-white active:bg-brand-accent/80">
              <LogIn size={10} /> Sign in
            </button>
          )}
        </div>
      </Card>

      <Card className="mb-3">
        <div className="flex items-center justify-between">
          <div>
            <Label>Current plan</Label>
            <div className="mt-1 flex items-center gap-1.5">
              {plan.tier === 'desk' ? <Crown size={14} className="text-purple-300" /> : plan.tier === 'ai' ? <Sparkles size={14} className="text-brand-accent" /> : <ShieldCheck size={14} className="text-slate-400" />}
              <span className="font-mono text-[18px] font-black text-white">{planLabel}</span>
            </div>
            <div className="mt-0.5 text-[9px] text-slate-500">
              {plan.tier === 'free' ? '5 AI questions/day · core desks' : plan.tier === 'ai' ? '100 AI questions/day · AI Pro desks' : '200 AI questions/day · all desks + web terminal'}
            </div>
          </div>
          <button onClick={onPlans} className="rounded-xl bg-brand-accent px-3 py-2 text-[10px] font-bold text-white active:bg-brand-accent/80">
            {plan.tier === 'free' ? 'Upgrade' : 'Manage'}
          </button>
        </div>
        <button onClick={onRestore} className="mt-3 flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[9px] text-slate-400 active:bg-white/10">
          <RotateCcw size={10} /> Restore purchases
        </button>
      </Card>

      <div className="mt-4">
        <Label>Notifications</Label>
        <Card className="mt-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <Bell size={14} className="mt-0.5 text-brand-accent" />
              <div>
                <div className="text-[10px] font-semibold text-slate-200">Local price alerts</div>
                <div className={`mt-0.5 font-mono text-[9px] ${notifTone}`}>
                  {notif === 'granted' ? 'Permission granted' : notif === 'denied' ? 'Permission denied' : notif === 'checking' ? 'Checking…' : 'Not granted'}
                </div>
                <div className="mt-0.5 text-[8px] leading-tight text-slate-500">Checked every 20 seconds while the app is open. No server-side 24/7 alerts yet.</div>
              </div>
            </div>
            {notif !== 'granted' && (
              <button onClick={requestNotif} className="shrink-0 rounded-lg border border-brand-accent/30 bg-brand-accent/10 px-2 py-1.5 text-[9px] font-bold text-brand-accent active:bg-brand-accent/20">
                Enable
              </button>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4">
        <Label>Data and privacy</Label>
        <Card className="mt-2 overflow-hidden !p-0">
          {[
            { icon: <Trash2 size={12} />, label: 'Clear AI chat memory', desc: 'Removes the conversation saved on this device', action: clearChat },
            { icon: <Trash2 size={12} />, label: 'Clear chart drawings', desc: 'Removes all saved trendlines, levels and zones', action: clearDrawings },
            { icon: <Database size={12} />, label: 'Clear market cache', desc: 'Forces a fresh pull from the API', action: clearCache },
            { icon: <RefreshCw size={12} />, label: 'Reset onboarding', desc: 'Show the welcome screens again', action: resetOnboarding },
          ].map(item => (
            <button key={item.label} onClick={item.action} className="flex w-full items-center gap-3 border-b border-white/[0.04] px-3 py-3 text-left last:border-0 active:bg-white/5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/5 text-slate-400">{item.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold text-slate-200">{item.label}</span>
                <span className="block text-[8px] text-slate-500">{item.desc}</span>
              </span>
              <span className="font-mono text-[8px] text-slate-600">Clear</span>
            </button>
          ))}
        </Card>
      </div>

      <div className="mt-4">
        <Label>System</Label>
        <Card className="mt-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] text-slate-300"><ShieldCheck size={12} /> API status</span>
            <span className={`flex items-center gap-1 font-mono text-[9px] ${apiTone}`}>
              {api === 'ok' ? <CheckCircle2 size={10} /> : api === 'down' ? <AlertCircle size={10} /> : <RefreshCw size={10} className="animate-spin" />}
              {api === 'checking' ? 'checking' : api === 'ok' ? 'operational' : 'unavailable'}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-white/5 pt-2 font-mono text-[9px] text-slate-500">
            <span>Quant Desk AI</span>
            <span>Version 1.0.3</span>
          </div>
          <div className="mt-1 font-mono text-[8px] text-slate-600">com.quantdesk.ai · Android</div>
        </Card>
      </div>

      <div className="mt-4">
        <Label>Legal</Label>
        <Card className="mt-2 overflow-hidden !p-0">
          {LINKS.map(l => (
            <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between border-b border-white/[0.04] px-3 py-3 text-[10px] text-slate-300 last:border-0 active:bg-white/5">
              {l.label}
              <ExternalLink size={10} className="text-slate-600" />
            </a>
          ))}
        </Card>
      </div>

      <p className="mt-4 text-center font-mono text-[8px] leading-relaxed text-slate-600">
        Data only. No trading, custody or investment advice. Crypto derivatives are high risk.
      </p>
    </MobilePage>
  );
};

export default MobileSettings;
