import React, { useEffect, useMemo, useState } from 'react';
import { Thermometer } from 'lucide-react';
import { getJson } from './api';
import { Empty, MobilePage, num, pct, usd } from './MobileUI';
import CoinIcon from '../components/CoinIcon';

interface RsiRow { symbol: string; price: number; change_24h: number; volume_usd: number; rsi: Record<string, number | null>; rsi_avg: number | null }
interface RsiResponse { as_of: string; rows: RsiRow[]; count: number; overbought: number; oversold: number }

const rsiTone = (v: number | null | undefined) =>
  v == null ? 'text-slate-500' : v >= 70 ? 'text-rose-400' : v <= 30 ? 'text-emerald-400' : 'text-slate-300';

const MobileScreener: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [data, setData] = useState<RsiResponse | null>(null);
  const [filter, setFilter] = useState<'all' | 'overbought' | 'oversold'>('all');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const d = await getJson<RsiResponse>('/rsi-screener?universe=20', { ttlMs: 180000, timeoutMs: 25000 }).catch(() => null);
    setData(d);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const rows = useMemo(() => {
    let list = [...(data?.rows || [])];
    if (filter === 'overbought') list = list.filter(r => (r.rsi_avg || 0) >= 70);
    if (filter === 'oversold') list = list.filter(r => (r.rsi_avg || 100) <= 30);
    return list.sort((a, b) => (b.rsi_avg || 0) - (a.rsi_avg || 0));
  }, [data, filter]);

  const timeframes = data?.rows?.[0]?.rsi ? Object.keys(data.rows[0].rsi) : ['15m', '1h', '4h'];

  return (
    <MobilePage title="RSI Screener" subtitle={`${data?.count || 0} perps · ${data?.overbought || 0} overbought · ${data?.oversold || 0} oversold`} onBack={onBack} onRefresh={load} loading={loading}>
      <div className="mb-3 flex gap-1 rounded-xl border border-white/10 bg-black/30 p-0.5">
        {([
          ['all', 'All'],
          ['overbought', 'Overbought'],
          ['oversold', 'Oversold'],
        ] as const).map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`flex-1 rounded-lg py-1.5 text-[9px] font-bold uppercase tracking-wider ${filter === k ? 'bg-brand-accent text-white' : 'text-slate-500'}`}>{label}</button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-white/5">
        <div className="grid grid-cols-[1fr_repeat(4,minmax(0,0.55fr))] gap-1 border-b border-white/5 px-2 py-2 text-[8px] uppercase tracking-wider text-slate-500">
          <span>Symbol</span>
          {timeframes.map(t => <span key={t} className="text-right">{t}</span>)}
          <span className="text-right">Avg</span>
        </div>
        {rows.map(r => (
          <div key={r.symbol} className="grid grid-cols-[1fr_repeat(4,minmax(0,0.55fr))] gap-1 border-b border-white/[0.04] px-2 py-2 last:border-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-white"><CoinIcon symbol={r.symbol} size={13} />{r.symbol.replace('USDT', '')}</div>
              <div className="font-mono text-[8px] text-slate-500">${num(r.price)} · {pct(r.change_24h)}</div>
            </div>
            {timeframes.slice(0, 3).map(t => (
              <span key={t} className={`text-right font-mono text-[9px] ${rsiTone(r.rsi[t])}`}>{r.rsi[t] == null ? '—' : Math.round(r.rsi[t]!)}</span>
            ))}
            <span className={`text-right font-mono text-[10px] font-bold ${rsiTone(r.rsi_avg)}`}>{r.rsi_avg == null ? '—' : Math.round(r.rsi_avg)}</span>
          </div>
        ))}
        {!rows.length && <div className="p-2"><Empty>{loading ? 'Loading RSI…' : 'No symbols match this filter.'}</Empty></div>}
      </div>

      <div className="mt-3 flex items-center justify-between font-mono text-[8px] text-slate-500">
        <span className="flex items-center gap-1"><Thermometer size={10} /> RSI(14) · 15m / 1h / 4h</span>
        <span>{data?.as_of ? `recorded ${data.as_of}` : ''}</span>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-white/5">
        {rows.slice(0, 5).map(r => (
          <div key={`vol-${r.symbol}`} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
            <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-300"><CoinIcon symbol={r.symbol} size={13} />{r.symbol.replace('USDT', '')}</span>
            <span className="font-mono text-[9px] text-slate-500">24h volume {usd(r.volume_usd)}</span>
          </div>
        ))}
      </div>
    </MobilePage>
  );
};

export default MobileScreener;
