import React, { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import { getJson } from './api';
import { Card, Empty, Label, MobilePage, num, pct, usd } from './MobileUI';
import CoinIcon from '../components/CoinIcon';

interface Largest { t: string; symbol: string; venue?: string; side: 'long' | 'short'; price: number; notional: number }
interface LiquidationResponse {
  as_of: string;
  totals: { long_usd: number; short_usd: number; count: number };
  largest: Largest[];
  buffered: number;
  error?: string;
}
interface ModelLevel { leverage: number; side: 'long' | 'short'; price: number; distance_pct: number; notional_usd: number }
interface ModelResponse { price: number; oi_usd: number; model?: string; levels: ModelLevel[]; error?: string }

const WINDOWS = [
  { label: '1h', minutes: 60 },
  { label: '4h', minutes: 240 },
  { label: '24h', minutes: 1440 },
];

const MobileLiquidations: React.FC<{ symbol: string; onBack: () => void }> = ({ symbol, onBack }) => {
  const [win, setWin] = useState(1440);
  const [data, setData] = useState<LiquidationResponse | null>(null);
  const [model, setModel] = useState<ModelResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [liq, mod] = await Promise.all([
      getJson<LiquidationResponse>(`/liquidations?symbol=${symbol}&minutes=${win}&limit=20`, { ttlMs: 30000, timeoutMs: 25000 }).catch(() => null),
      getJson<ModelResponse>(`/liq-model?symbol=${symbol}`, { ttlMs: 60000, timeoutMs: 25000 }).catch(() => null),
    ]);
    setData(liq);
    setModel(mod);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [symbol, win]);

  const total = (data?.totals.long_usd || 0) + (data?.totals.short_usd || 0);
  const longShare = total > 0 ? (data!.totals.long_usd / total) * 100 : 50;

  return (
    <MobilePage title="Liquidations" subtitle={`${symbol} · forced orders and model levels`} onBack={onBack} onRefresh={load} loading={loading}>
      <div className="mb-3 flex gap-1 rounded-xl border border-white/10 bg-black/30 p-0.5">
        {WINDOWS.map(w => (
          <button key={w.minutes} onClick={() => setWin(w.minutes)}
            className={`flex-1 rounded-lg py-1.5 text-[10px] font-bold uppercase tracking-wider ${win === w.minutes ? 'bg-brand-accent text-white' : 'text-slate-500'}`}>
            {w.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Card>
          <Label>Longs liquidated</Label>
          <div className="mt-1 font-mono text-xl font-black text-rose-400">{usd(data?.totals.long_usd || 0)}</div>
          <div className="font-mono text-[8px] text-slate-500">{data?.totals.count || 0} forced orders</div>
        </Card>
        <Card>
          <Label>Shorts liquidated</Label>
          <div className="mt-1 font-mono text-xl font-black text-emerald-400">{usd(data?.totals.short_usd || 0)}</div>
          <div className="font-mono text-[8px] text-slate-500">{data?.buffered || 0} buffered</div>
        </Card>
      </div>

      <Card className="mt-2">
        <div className="flex items-center justify-between">
          <Label>Long / short share</Label>
          <span className="font-mono text-[9px] text-slate-500">{longShare.toFixed(0)}% long</span>
        </div>
        <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-white/5">
          <div className="bg-rose-500" style={{ width: `${longShare}%` }} />
          <div className="bg-emerald-500" style={{ width: `${100 - longShare}%` }} />
        </div>
      </Card>

      <h2 className="mt-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Flame size={12} /> Largest prints · {win === 60 ? '1h' : win === 240 ? '4h' : '24h'}</h2>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        {(data?.largest || []).map((x, i) => (
          <div key={`${x.t}-${i}`} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
            <div>
              <div className="flex items-center gap-1.5">
                <CoinIcon symbol={x.symbol} size={13} />
                <span className="font-mono text-[11px] font-bold text-white">{x.symbol.replace('USDT', '')}</span>
                <span className={`font-mono text-[8px] uppercase ${x.side === 'long' ? 'text-rose-400' : 'text-emerald-400'}`}>{x.side}</span>
              </div>
              <div className="font-mono text-[8px] text-slate-500">{x.venue || 'venue'} · ${num(x.price)} · {new Date(x.t).toLocaleTimeString([], { hour12: false })}</div>
            </div>
            <span className="font-mono text-[11px] font-bold text-slate-300">{usd(x.notional)}</span>
          </div>
        ))}
        {!data?.largest?.length && <div className="p-2"><Empty>No forced orders recorded in this window.</Empty></div>}
      </div>

      <h2 className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Forward model levels</h2>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        {(model?.levels || []).slice(0, 10).map((l, i) => (
          <div key={`${l.side}-${l.leverage}-${i}`} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
            <div className="flex items-center gap-2">
              <span className={`rounded px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase ${l.side === 'long' ? 'bg-rose-500/10 text-rose-300' : 'bg-emerald-500/10 text-emerald-300'}`}>{l.side} {l.leverage}x</span>
              <span className="font-mono text-[11px] text-slate-300">${num(l.price)}</span>
            </div>
            <div className="text-right">
              <div className="font-mono text-[9px] text-slate-400">{pct(l.distance_pct)}</div>
              <div className="font-mono text-[8px] text-slate-500">{usd(l.notional_usd)}</div>
            </div>
          </div>
        ))}
        {!model?.levels?.length && <div className="p-2"><Empty>Model levels unavailable.</Empty></div>}
      </div>
      <p className="mt-3 text-center font-mono text-[8px] text-slate-500">
        Model estimate from open interest and long/short ratio. Not exchange positions. Recorded {data?.as_of || '—'}.
      </p>
    </MobilePage>
  );
};

export default MobileLiquidations;
