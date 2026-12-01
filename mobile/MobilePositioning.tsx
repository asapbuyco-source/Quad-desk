import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { getJson } from './api';
import { Card, Empty, Label, MobilePage, num } from './MobileUI';

interface Point { t: number; long?: number; short?: number; ratio: number; buy?: number; sell?: number }
interface Bucket { latest?: Point; series?: Point[] }
interface PositioningResponse {
  symbol: string;
  period: string;
  as_of: string;
  series: Record<string, Bucket>;
}

const PERIODS = ['5m', '15m', '1h', '4h'];

const MobilePositioning: React.FC<{ symbol: string; onBack: () => void }> = ({ symbol, onBack }) => {
  const [period, setPeriod] = useState('15m');
  const [data, setData] = useState<PositioningResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const d = await getJson<PositioningResponse>(`/positioning?symbol=${symbol}&period=${period}`, { ttlMs: 45000, timeoutMs: 20000 }).catch(() => null);
    setData(d);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [symbol, period]);

  const s = data?.series || {};
  const global = s.global_accounts?.latest;
  const topAcc = s.top_accounts?.latest;
  const topPos = s.top_positions?.latest;
  const taker = s.taker?.latest;
  const div = global && topPos ? global.ratio - topPos.ratio : null;

  const rows = [
    { key: 'global_accounts', label: 'Retail accounts', point: global },
    { key: 'top_accounts', label: 'Top traders · accounts', point: topAcc },
    { key: 'top_positions', label: 'Top traders · positions', point: topPos },
    { key: 'taker', label: 'Taker buy/sell', point: taker },
  ];

  return (
    <MobilePage title="Positioning" subtitle={`${symbol} · long/short, top traders, taker flow`} onBack={onBack} onRefresh={load} loading={loading}>
      <div className="mb-3 flex gap-1 rounded-xl border border-white/10 bg-black/30 p-0.5">
        {PERIODS.map(p => (
          <button key={p} onClick={() => setPeriod(p)}
            className={`flex-1 rounded-lg py-1.5 text-[10px] font-bold uppercase tracking-wider ${period === p ? 'bg-brand-accent text-white' : 'text-slate-500'}`}>{p}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {rows.map(r => {
          const ratio = r.point?.ratio;
          const longShare = ratio == null ? 50 : ratio <= 3 ? (ratio / (1 + ratio)) * 100 : ratio;
          return (
            <Card key={r.key}>
              <Label>{r.label}</Label>
              <div className={`mt-1 font-mono text-lg font-black ${ratio == null ? 'text-slate-400' : ratio > 1.05 ? 'text-emerald-400' : ratio < 0.95 ? 'text-rose-400' : 'text-slate-300'}`}>
                {ratio == null ? '—' : ratio.toFixed(2)}
              </div>
              <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-white/5">
                <div className="bg-emerald-500" style={{ width: `${Math.min(100, Math.max(0, longShare))}%` }} />
                <div className="bg-rose-500" style={{ width: `${100 - Math.min(100, Math.max(0, longShare))}%` }} />
              </div>
              <div className="mt-1 font-mono text-[8px] text-slate-600">
                {r.point?.long != null ? `L ${num(r.point.long, 0)}%` : ''}
                {r.point?.short != null ? ` · S ${num(r.point.short, 0)}%` : ''}
                {r.point?.buy != null ? `B ${num(r.point.buy, 0)} · S ${num(r.point.sell, 0)}` : ''}
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-2">
        <div className="flex items-center justify-between">
          <Label>Retail vs top-position divergence</Label>
          <span className={`font-mono text-[12px] font-bold ${div == null ? 'text-slate-400' : div > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {div == null ? '—' : `${div >= 0 ? '+' : ''}${div.toFixed(2)}`}
          </span>
        </div>
        <div className="mt-1 text-[10px] text-slate-500">
          {div == null ? 'Waiting for both series.' : div > 0.1
            ? 'Retail is more long than top positions — crowded retail longs.'
            : div < -0.1
              ? 'Top positions are more long than retail — possible smart-money accumulation.'
              : 'Retail and top positions are aligned.'}
        </div>
      </Card>

      <div className="mt-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Users size={12} /> History</div>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        {rows.map(r => (
          <div key={r.key} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
            <span className="text-[11px] text-slate-300">{r.label}</span>
            <div className="flex items-center gap-1">
              {(s[r.key]?.series || []).slice(-12).map((p, i) => (
                <span key={i} className={`h-3 w-1 rounded-sm ${p.ratio > 1.05 ? 'bg-emerald-500/70' : p.ratio < 0.95 ? 'bg-rose-500/70' : 'bg-slate-600'}`} />
              ))}
            </div>
          </div>
        ))}
        {(!data || !Object.keys(s).length) && <div className="p-2"><Empty>Positioning unavailable.</Empty></div>}
      </div>
      <p className="mt-3 text-center font-mono text-[8px] text-slate-600">Recorded {data?.as_of || '—'} · period {period} · source binance-fapi</p>
    </MobilePage>
  );
};

export default MobilePositioning;
