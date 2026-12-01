import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { runAssistant } from '../utils/groq';
import { buildAIContext } from './aiContext';

interface Props {
  symbol: string;
  title: string;
  prompt: string;
  extra?: string;
  compact?: boolean;
}

const clean = (text: string): string => text
  .replace(/\*\*(.*?)\*\*/gs, '$1')
  .replace(/__(.*?)__/gs, '$1')
  .replace(/`{1,3}([^`]*)`{1,3}/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/\*/g, '')
  .trim();

const MobileAICard: React.FC<Props> = ({ symbol, title, prompt, extra, compact }) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setText('');
    try {
      const base = await buildAIContext(symbol);
      const context = extra ? `${base}\n\nPAGE_SIGNALS:\n${extra}` : base;
      const answer = await runAssistant([{ role: 'user', content: prompt }], context, (delta) => {
        setText(t => t + delta);
      });
      setText(clean(answer));
    } catch (e: any) {
      setError(e?.message || 'AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`rounded-2xl border border-brand-accent/25 bg-gradient-to-br from-brand-accent/[0.10] to-purple-500/[0.05] ${compact ? 'p-3' : 'p-4'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles size={13} className="text-brand-accent" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand-accent">{title}</span>
        </div>
        <button
          onClick={generate}
          disabled={busy}
          className="flex items-center gap-1 rounded-lg bg-brand-accent px-2.5 py-1.5 text-[9px] font-bold text-white active:bg-brand-accent/80 disabled:opacity-50"
        >
          {busy ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
          {busy ? 'Reading' : text ? 'Regenerate' : 'Generate'}
        </button>
      </div>

      {text ? (
        <div className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-300">{text}</div>
      ) : (
        <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
          Live data is loaded before every answer. No price targets, no advice.
        </p>
      )}
      {error && <div className="mt-2 text-[10px] text-rose-300">{error}</div>}
    </div>
  );
};

export default MobileAICard;
