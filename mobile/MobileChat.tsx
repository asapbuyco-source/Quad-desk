import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Loader2, Flame, Globe2, Trash2 } from 'lucide-react';
import CoinIcon from '../components/CoinIcon';
import { runAssistant, AssistantMessage } from '../utils/groq';
import { buildAIContext } from './aiContext';
import { loadSignals } from './signals';
import type { PlanState } from './billing';

const USAGE_KEY = 'qdm.ai.usage.v1';
const CHAT_KEY = 'qdm.ai.chat.v1';
const GREETING = 'Ask me about the chart, funding, liquidations, CVD or macro. Ask for a long/short call and I will give you a clear data-based lean with confidence, invalidation and risk.';

function readChat(): AssistantMessage[] {
  try {
    const raw = JSON.parse(localStorage.getItem(CHAT_KEY) || 'null');
    if (Array.isArray(raw)) {
      const rows = raw.filter((m: any) =>
        m && (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' && m.content.trim(),
      ) as AssistantMessage[];
      if (rows.length) return rows.slice(-40);
    }
  } catch {
    /* ignore */
  }
  return [{ role: 'assistant', content: GREETING }];
}

const clean = (text: string): string => text
  .replace(/\*\*(.*?)\*\*/gs, '$1')
  .replace(/__(.*?)__/gs, '$1')
  .replace(/`{1,3}([^`]*)`{1,3}/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/^\s*[-*]\s+/gm, '• ')
  .replace(/\*/g, '')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

function readUsage(): { day: string; count: number } {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const raw = JSON.parse(localStorage.getItem(USAGE_KEY) || '{}');
    return raw.day === day ? { day, count: Number(raw.count) || 0 } : { day, count: 0 };
  } catch {
    return { day, count: 0 };
  }
}

interface Props {
  symbol: string;
  plan: PlanState;
  seed?: string;
  onUpgrade: () => void;
}

const MobileChat: React.FC<Props> = ({ symbol, plan, seed, onUpgrade }) => {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>(readChat);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState(readUsage);
  const listRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const limit = plan.desk ? 200 : plan.ai ? 100 : 5;
  const left = Math.max(0, limit - usage.count);
  const base = symbol.replace('USDT', '');

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(160, Math.max(48, el.scrollHeight))}px`;
  }, [input]);

  const keepComposerVisible = () => {
    window.setTimeout(() => {
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }, 280);
  };

  useEffect(() => {
    if (seed) {
      setInput(seed);
      keepComposerVisible();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(CHAT_KEY, JSON.stringify(messages.filter(m => m.content.trim()).slice(-40)));
      } catch {
        /* storage full */
      }
    }, 400);
    return () => window.clearTimeout(id);
  }, [messages]);

  const clearChat = () => {
    setMessages([{ role: 'assistant', content: GREETING }]);
    setInput('');
    setError(null);
    try { localStorage.removeItem(CHAT_KEY); } catch { /* ignore */ }
    keepComposerVisible();
  };

  const send = async (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    if (left <= 0) {
      setError('Daily AI limit reached. Upgrade for more questions.');
      return;
    }
    setError(null);
    setBusy(true);
    setInput('');
    const next = [...messages, { role: 'user' as const, content: q }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    try {
      const [context, bias] = await Promise.all([
        buildAIContext(symbol),
        loadSignals(symbol).catch(() => null),
      ]);
      const biasedContext = bias
        ? `${context}\n\nDESK_BIAS:\n${JSON.stringify({ up: bias.up, down: bias.down, items: bias.items })}`
        : context;
      const answer = await runAssistant(next, biasedContext, (delta) => {
        setMessages(m => {
          const last = m[m.length - 1];
          if (last?.role !== 'assistant') return m;
          return [...m.slice(0, -1), { ...last, content: last.content + delta }];
        });
      });
      setMessages(m => {
        const last = m[m.length - 1];
        if (last?.role !== 'assistant') return m;
        return [...m.slice(0, -1), { role: 'assistant', content: clean(answer) }];
      });
      const u = { day: usage.day, count: usage.count + 1 };
      setUsage(u);
      try { localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch { /* ignore */ }
    } catch (e: any) {
      setMessages(m => {
        const last = m[m.length - 1];
        return last?.role === 'assistant' && !last.content ? m.slice(0, -1) : m;
      });
      setError(e?.message || 'AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  const suggestions = [
    { icon: <CoinIcon symbol={base} size={14} />, text: `Read ${base} flow` },
    { icon: <CoinIcon symbol={base} size={14} />, text: `Long or short ${base}?` },
    { icon: <Flame size={12} />, text: 'Where are liquidations?' },
    { icon: <Globe2 size={12} />, text: 'Macro trend right now?' },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-white/5 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-accent/15 text-brand-accent">
            <Sparkles size={14} />
          </span>
          <div>
            <div className="text-[12px] font-bold text-white">Desk AI</div>
            <div className="font-mono text-[9px] text-slate-500">{left}/{limit} left today</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> live data
          </span>
          <button onClick={clearChat} aria-label="Clear chat" className="rounded-md border border-white/10 p-1 text-slate-500 active:bg-white/10">
            <Trash2 size={11} />
          </button>
        </div>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {messages.map((m, i) => {
          const isUser = m.role === 'user';
          return (
            <div key={i} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                isUser
                  ? 'rounded-br-md bg-brand-accent text-white'
                  : 'rounded-bl-md border border-white/5 bg-white/[0.045] text-slate-300'
              }`}>
                <div className="whitespace-pre-wrap">{m.content}</div>
              </div>
            </div>
          );
        })}
        {messages.length <= 1 && (
          <div className="mt-2">
            <div className="font-mono text-[8px] uppercase tracking-wider text-slate-500">Start with</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {suggestions.map(s => (
                <button
                  key={s.text}
                  onClick={() => send(s.text)}
                  className="flex flex-col items-start gap-1.5 rounded-2xl border border-white/5 bg-white/[0.03] p-3 text-left active:bg-white/[0.06]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-accent/10 text-brand-accent">{s.icon}</span>
                  <span className="text-[10px] leading-tight text-slate-300">{s.text}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {busy && !messages[messages.length - 1]?.content && (
          <div className="flex items-center gap-2 px-1 text-[11px] text-slate-500">
            <Loader2 size={12} className="animate-spin" /> reading live data…
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
            {error}
          </div>
        )}
      </div>

      {left <= 0 ? (
        <div className="border-t border-white/5 p-3">
          <button
            onClick={onUpgrade}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-3 text-[13px] font-bold text-white active:opacity-90"
          >
            <Sparkles size={14} /> Upgrade for more AI
          </button>
        </div>
      ) : (
        <div className="border-t border-white/5 p-3">
          <div className="flex items-end gap-2">
            <textarea
              ref={taRef}
              value={input}
              maxLength={1200}
              onChange={e => setInput(e.target.value)}
              onFocus={keepComposerVisible}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              rows={1}
              placeholder="Ask about flow, macro or the chart…"
              className="max-h-40 min-h-[48px] flex-1 resize-none rounded-2xl border border-white/10 bg-black/40 px-3.5 py-3 text-[14px] leading-relaxed text-slate-200 outline-none focus:border-brand-accent/50"
            />
            <button
              onClick={() => send()}
              disabled={busy || !input.trim()}
              className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-2xl bg-brand-accent text-white active:bg-brand-accent/80 disabled:opacity-40"
            >
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[8px] text-slate-500">
            <span>Live data · saved on this device · not investment advice</span>
            <span>{plan.tier === 'free' ? 'Free' : plan.tier === 'ai' ? 'AI Pro' : 'Desk Pro'}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileChat;
