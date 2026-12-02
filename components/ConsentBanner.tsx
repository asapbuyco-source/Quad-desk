import React, { useEffect, useState } from 'react';
import { Cookie, X } from 'lucide-react';

const CONSENT_KEY = 'qd.consent';

export function getConsent(): string {
  try { return localStorage.getItem(CONSENT_KEY) || ''; } catch { return ''; }
}

/**
 * Minimal GDPR/CCPA-style consent banner. Non-essential scripts (ads/analytics)
 * only run after "Accept".
 */
const ConsentBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) {
        const t = setTimeout(() => setVisible(true), 1200);
        return () => clearTimeout(t);
      }
    } catch { /* storage blocked */ }
  }, []);

  const choose = (value: 'granted' | 'denied') => {
    try { localStorage.setItem(CONSENT_KEY, value); } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent('qd-consent', { detail: value }));
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed right-4 top-20 z-[80] w-[calc(100%-2rem)] max-w-sm">
      <div className="fintech-card relative flex flex-col gap-2 p-3">
        <button
          onClick={() => choose('denied')}
          aria-label="Dismiss cookie notice"
          className="absolute right-2 top-2 rounded p-1 text-slate-500 hover:bg-white/5 hover:text-white"
        >
          <X size={12} />
        </button>
        <div className="flex items-start gap-2 pr-6">
          <Cookie size={16} className="mt-0.5 shrink-0 text-brand-accent" />
          <p className="flex-1 text-[10px] leading-relaxed text-slate-400">
            We use essential cookies to run the terminal. With your permission we also use cookies for
            analytics and advertising on public pages.{' '}
            <a href="/privacy" className="text-brand-accent hover:underline">Privacy policy</a>
          </p>
        </div>
        <div className="flex shrink-0 justify-end gap-2">
          <button
            onClick={() => choose('denied')}
            className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-slate-300 hover:bg-white/5"
          >
            Essential only
          </button>
          <button
            onClick={() => choose('granted')}
            className="rounded-lg bg-brand-accent px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-brand-accent/90"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConsentBanner;
