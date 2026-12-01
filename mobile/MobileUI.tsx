import React from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';

export const usd = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${Math.round(n)}`;
};

export const pct = (n: number | null | undefined, digits = 2) =>
  n == null || !Number.isFinite(n) ? '—' : `${n >= 0 ? '+' : ''}${n.toFixed(digits)}%`;

export const num = (n: number | null | undefined, digits = 2) =>
  n == null || !Number.isFinite(n) ? '—' : n.toLocaleString(undefined, { maximumFractionDigits: digits });

export const MobilePage: React.FC<{
  title: string;
  subtitle?: string;
  onBack: () => void;
  onRefresh?: () => void;
  loading?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, onBack, onRefresh, loading, right, children }) => (
  <div className="h-full overflow-y-auto px-4 pb-6">
    <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-2 border-b border-white/5 bg-[#050505]/95 px-4 py-3 backdrop-blur">
      <div className="flex min-w-0 items-center gap-2">
        <button onClick={onBack} className="rounded-lg border border-white/10 p-1.5 text-slate-400 active:bg-white/10" aria-label="Back">
          <ArrowLeft size={15} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[14px] font-bold text-white">{title}</h1>
          {subtitle && <p className="truncate font-mono text-[8px] text-slate-500">{subtitle}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        {onRefresh && (
          <button onClick={onRefresh} disabled={loading} className="rounded-lg border border-white/10 p-1.5 text-slate-400 active:bg-white/10 disabled:opacity-50" aria-label="Refresh">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        )}
      </div>
    </div>
    <div className="pt-3">{children}</div>
  </div>
);

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-2xl border border-white/5 bg-white/[0.03] p-3 ${className}`}>{children}</div>
);

export const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{children}</div>
);

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-[11px] text-slate-500">{children}</div>
);
