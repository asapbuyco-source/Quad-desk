import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, CheckCircle2, Headset, Loader2, Mail, Phone, Send,
  ShieldCheck, Smartphone, Sparkles, User, X,
} from 'lucide-react';
import type { PlanState } from './billing';
import { postAuthJson } from './api';
import { runSupportAgent } from '../utils/supportAgent';
import type { AssistantMessage } from '../utils/groq';

interface Props {
  plan: PlanState;
  userEmail: string | null;
  onBack: () => void;
}

const GREETING = "Hi, I'm the Quant Desk support assistant. Tell me what's happening and I'll help. If I can't fix it, I'll take your details and forward them to the team.";

const QUICK = [
  'Alerts are not working',
  'I paid but Pro is still locked',
  'How do the plans work?',
  'A board is showing no data',
];

const PLAN_LABEL = (tier: PlanState['tier']) => tier === 'desk' ? 'Desk Pro' : tier === 'ai' ? 'AI Pro' : 'Free';

const cleanSupport = (text: string): string => text
  .replace(/\*\*(.*?)\*\*/gs, '$1')
  .replace(/__(.*?)__/gs, '$1')
  .replace(/`{1,3}([^`]*)`{1,3}/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/^\s*[-*]\s+/gm, '• ')
  .replace(/\*/g, '')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

function extractDetails(messages: AssistantMessage[], userEmail: string | null) {
  const text = messages.map(message => message.content).join('\n');
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || userEmail || '';
  const phone = text.match(/(?:\+?\d[\d\s().-]{6,}\d)/)?.[0]?.trim() || '';
  const name = text.match(/(?:my name is|name is|name:)\s*([A-Za-z][A-Za-z'-]*(?:\s+[A-Za-z][A-Za-z'-]*)?)/i)?.[1]?.trim() || '';
  const userMessages = messages.filter(message => message.role === 'user');
  const issue = userMessages[userMessages.length - 1]?.content || userMessages[0]?.content || '';
  return { name, email, phone, issue };
}

const MobileSupport: React.FC<Props> = ({ plan, userEmail, onBack }) => {
  const [messages, setMessages] = useState<AssistantMessage[]>([{ role: 'assistant', content: GREETING }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forwardOpen, setForwardOpen] = useState(false);
  const [ticket, setTicket] = useState({
    name: '',
    email: userEmail || '',
    phone: '',
    platform: 'Android app',
    plan: PLAN_LABEL(plan.tier),
    issue: '',
  });
  const [sendBusy, setSendBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(110, Math.max(44, el.scrollHeight))}px`;
  }, [input]);

  const openForwardWith = (source: AssistantMessage[]) => {
    const found = extractDetails(source, userEmail);
    setTicket(current => ({
      ...current,
      name: current.name || found.name,
      email: current.email || found.email,
      phone: current.phone || found.phone,
      issue: current.issue || found.issue,
    }));
    setForwardOpen(true);
    setSendError(null);
  };

  const openForward = () => openForwardWith(messages);

  const send = async (text?: string) => {
    const value = (text ?? input).trim();
    if (!value || busy) return;
    const next = [...messages, { role: 'user' as const, content: value }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setError(null);
    try {
      const answer = await runSupportAgent(next, {
        platform: 'Android app',
        plan: PLAN_LABEL(plan.tier),
        email: userEmail || undefined,
      });
      const ready = answer.includes('[[READY_TO_FORWARD]]');
      const clean = cleanSupport(answer.replace(/\[\[READY_TO_FORWARD\]\]/g, ''));
      const finalMessages: AssistantMessage[] = [...next, { role: 'assistant', content: clean }];
      setMessages(finalMessages);
      if (ready) {
        window.setTimeout(() => openForwardWith(finalMessages), 250);
      }
    } catch (e: any) {
      const raw = String(e?.message || '');
      const limited = /too many ai requests|daily limit/i.test(raw);
      setMessages([...next, {
        role: 'assistant',
        content: limited
          ? raw
          : 'I could not reach the support AI. You can still send your issue to the team using the Forward to team button.',
      }]);
      setError(limited ? raw : 'Support AI is unavailable. You can forward the issue directly.');
    } finally {
      setBusy(false);
    }
  };

  const submitTicket = async () => {
    if (sendBusy) return;
    if (!ticket.email.trim() || ticket.issue.trim().length < 5) {
      setSendError('Add your email and a short description of the issue.');
      return;
    }
    setSendBusy(true);
    setSendError(null);
    try {
      await postAuthJson('/support/ticket', {
        ...ticket,
        transcript: messages.map(message => `${message.role === 'user' ? 'User' : 'Support AI'}: ${message.content}`).join('\n\n'),
      });
      setSent(true);
      setForwardOpen(false);
    } catch (e: any) {
      const message = String(e?.message || '');
      setSendError(/not configured|503/i.test(message)
        ? 'Email delivery is not configured yet. Write to support@quantdeskterminal.com.'
        : message || 'Could not send the request. Try again.');
    } finally {
      setSendBusy(false);
    }
  };

  const inputClass = 'mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-brand-accent/50';

  return (
    <div className="flex h-full flex-col bg-[#050505]">
      <div className="flex shrink-0 items-center gap-2 border-b border-white/5 px-4 py-3">
        <button onClick={onBack} className="rounded-lg border border-white/10 p-1.5 text-slate-400 active:bg-white/10" aria-label="Back">
          <ArrowLeft size={15} />
        </button>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent"><Headset size={16} /></span>
        <div className="min-w-0">
          <h1 className="text-[14px] font-bold text-white">Customer service</h1>
          <p className="font-mono text-[8px] text-slate-500">AI support · forwards to the team</p>
        </div>
        <button onClick={() => openForward()} className="ml-auto rounded-lg border border-brand-accent/30 bg-brand-accent/10 px-2.5 py-1.5 text-[9px] font-bold text-brand-accent active:bg-brand-accent/20">
          Forward to team
        </button>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {messages.map((message, index) => (
          <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[88%] rounded-2xl px-3 py-2 text-[11px] leading-relaxed ${
              message.role === 'user'
                ? 'rounded-br-md bg-brand-accent text-white'
                : 'rounded-bl-md border border-white/5 bg-white/[0.04] text-slate-300'
            }`}>
              {message.role === 'assistant' && (
                <div className="mb-1 flex items-center gap-1 font-mono text-[7px] font-bold uppercase tracking-wider text-brand-accent">
                  <Sparkles size={8} /> Quant Desk support
                </div>
              )}
              {message.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-1.5 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2 text-[10px] text-slate-500">
            <Loader2 size={11} className="animate-spin text-brand-accent" /> Support is checking…
          </div>
        )}
        {error && <div className="text-center font-mono text-[8px] text-amber-300">{error}</div>}

        {sent && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-2 text-[10px] text-emerald-300">
            <CheckCircle2 size={12} className="mt-0.5 shrink-0" /> Sent. The team will reply to {ticket.email}.
          </div>
        )}

        {messages.length <= 1 && (
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {QUICK.map(text => (
              <button key={text} onClick={() => send(text)} className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2 text-left text-[9px] leading-snug text-slate-300 active:bg-white/10">
                {text}
              </button>
            ))}
          </div>
        )}

        <button onClick={() => openForward()} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] py-2 text-[9px] font-semibold text-slate-400 active:bg-white/10">
          <Mail size={10} /> Send my details to the team
        </button>
      </div>

      <div className="shrink-0 border-t border-white/5 bg-[#050505] px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2">
        <div className="flex items-end gap-1.5">
          <textarea
            ref={taRef}
            value={input}
            maxLength={1200}
            onChange={event => setInput(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Describe the issue…"
            className="max-h-28 min-h-[44px] flex-1 resize-none rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-brand-accent/50"
          />
          <button onClick={() => send()} disabled={busy || !input.trim()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 text-white disabled:opacity-50" aria-label="Send support message">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          </button>
        </div>
        <p className="mt-1 text-center font-mono text-[7px] text-slate-600">Never share passwords, seed phrases or private keys.</p>
      </div>

      {forwardOpen && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={() => setForwardOpen(false)}>
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#09090b] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3" onClick={event => event.stopPropagation()}>
            <div className="mx-auto h-1 w-10 rounded-full bg-white/15" />
            <div className="mt-3 flex items-start justify-between">
              <div className="flex items-start gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent"><Mail size={16} /></span>
                <div>
                  <h2 className="text-[16px] font-bold text-white">Forward to the team</h2>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">These details are emailed to support. The team replies by email.</p>
                </div>
              </div>
              <button onClick={() => setForwardOpen(false)} className="rounded-lg border border-white/10 p-1.5 text-slate-500 active:bg-white/10" aria-label="Close support form">
                <X size={14} />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label>
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><User size={9} /> Name</span>
                <input value={ticket.name} onChange={event => setTicket({ ...ticket, name: event.target.value })} placeholder="Your name" className={inputClass} />
              </label>
              <label>
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><Mail size={9} /> Email</span>
                <input value={ticket.email} onChange={event => setTicket({ ...ticket, email: event.target.value })} type="email" required placeholder="you@example.com" className={inputClass} />
              </label>
              <label>
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><Phone size={9} /> Phone (optional)</span>
                <input value={ticket.phone} onChange={event => setTicket({ ...ticket, phone: event.target.value })} inputMode="tel" placeholder="+1…" className={inputClass} />
              </label>
              <label>
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><Smartphone size={9} /> Platform</span>
                <select value={ticket.platform} onChange={event => setTicket({ ...ticket, platform: event.target.value })} className={inputClass}>
                  <option>Android app</option>
                  <option>Website</option>
                  <option>Both</option>
                </select>
              </label>
            </div>

            <label className="mt-3 block">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">What do you need help with?</span>
              <textarea value={ticket.issue} onChange={event => setTicket({ ...ticket, issue: event.target.value })} rows={5} placeholder="Describe the issue, include the symbol/page and time if relevant." className={`${inputClass} resize-y`} />
            </label>

            <div className="mt-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
              <div className="text-[8px] font-bold uppercase tracking-wider text-slate-500">Conversation included</div>
              <div className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap font-mono text-[8px] leading-relaxed text-slate-600">
                {messages.map(message => `${message.role === 'user' ? 'User' : 'AI'}: ${message.content}`).join('\n')}
              </div>
            </div>

            {sendError && <div className="mt-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.07] px-3 py-2 text-[10px] text-amber-300">{sendError}</div>}

            <button onClick={submitTicket} disabled={sendBusy} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-3 text-[12px] font-bold text-white disabled:opacity-60">
              {sendBusy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              {sendBusy ? 'Sending…' : 'Send to support'}
            </button>
            <div className="mt-2 flex items-center justify-center gap-1 text-center font-mono text-[7px] text-slate-600">
              <ShieldCheck size={9} /> Email is sent through Resend. Never include passwords or private keys.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileSupport;
