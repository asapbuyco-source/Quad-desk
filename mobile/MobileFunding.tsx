import React, { useEffect, useState } from 'react';
import { Gauge } from 'lucide-react';
import { getJson } from './api';
import { Card, Empty, Label, MobilePage, num, pct, usd } from './MobileUI';
import CoinIcon from '../components/CoinIcon';

interface FundingRow { symbol: string; funding_rate: number; mark_price: number }
interface Heat { highest: FundingRow[]; lowest: FundingRow[]; count: number; as_of?: string }
interface FundingPoint { t: number; rate: number; mark: number }
interface History { latest?: FundingPoint; accumulated_pct?: number; annualized_pct?: number; settlements?: number; history?: FundingPoint[] }
interface OiRow { symbol: string; oi_usd: number; oi_change_pct: number; price_change_pct: number }
interface Oi { window?: string; rows: OiRow[]; as_of?: string }

const OI_WINDOWS = ['1h', '4h', '12h', '24h'] as const;

const MobileFunding: React.FC<{ symbol: string; onBack: () => void }> = ({ symbol, onBack }) => {
  const [heat, setHeat] = useState<Heat | null>(null);
  const [hist, setHist] = useState<History | null>(null);
  const [oi, setOi] = useState<Oi | null>(null);
  const [win, setWin] = useState<typeof OI_WINDOWS[number]>('24h');
  const [live, setLive] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [h, f, o, l] = await Promise.all([
      getJson<Heat>('/funding-heatmap', { ttlMs: 60000, timeoutMs: 20000 }).catch(() => null),
      getJson<History>(`/funding-history?symbol=${symbol}&limit=42`, { ttlMs: 60000, timeoutMs: 20000 }).catch(() => null),
      getJson<Oi>(`/oi-leaderboard?symbol=${symbol}&window=${win}`, { ttlMs: 60000, timeoutMs: 20000 }).catch(() => null),
      getJson<any>(`/live-market?symbol=${symbol}`, { ttlMs: 15000, timeoutMs: 15000 }).catch(() => null),
    ]);
    setHeat(h);
    setHist(f);
    setOi(o);
    setLive(l);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [symbol, win]);

  const latest = hist?.latest;
  const ratePct = latest ? latest.rate * 100 : null;
  const venues = live?.venues || {};

  return (
    <MobilePage title="Funding & OI" subtitle={`${symbol} · cross-venue funding, open interest`} onBack={onBack} onRefresh={load} loading={loading}>
      <div className="grid grid-cols-2 gap-2">
        <Card>
          <Label>Funding · latest</Label>
          <div className={`mt-1 font-mono text-2xl font-black ${ratePct == null ? 'text-slate-400' : ratePct >= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {ratePct == null ? '—' : `${ratePct >= 0 ? '+' : ''}${ratePct.toFixed(4)}%`}
          </div>
          <div className="font-mono text-[8px] text-slate-500">per settlement</div>
        </Card>
        <Card>
          <Label>Accumulated</Label>
          <div className={`mt-1 font-mono text-2xl font-black ${(hist?.accumulated_pct || 0) >= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {hist?.accumulated_pct == null ? '—' : `${hist.accumulated_pct >= 0 ? '+' : ''}${hist.accumulated_pct.toFixed(3)}%`}
          </div>
          <div className="font-mono text-[8px] text-slate-500">{hist?.settlements || 0} settlements</div>
        </Card>
      </div>

      <Card className="mt-2">
        <div className="flex items-center justify-between">
          <Label>Annualised</Label>
          <span className="font-mono text-[12px] font-bold text-slate-200">{pct(hist?.annualized_pct)}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/5">
          <div className="h-full bg-brand-accent" style={{ width: `${Math.min(100, Math.abs(hist?.annualized_pct || 0) / 2)}%` }} />
        </div>
        <div className="mt-1 font-mono text-[8px] text-slate-500">Mark ${num(latest?.mark)} · source binance-fapi</div>
      </Card>

      <h2 className="mt-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Gauge size={12} /> Cross-venue funding</h2>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        {Object.entries(venues).map(([name, v]: any) => (
          <div key={name} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
            <span className="text-[11px] text-slate-300">{name.replace('_', ' ')}</span>
            <div className="flex items-center gap-3 font-mono text-[10px]">
              <span className="text-slate-500">{v?.price ? `$${num(v.price)}` : '—'}</span>
              <span className={Number(v?.funding_rate) >= 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {v?.funding_rate == null ? '—' : pct(Number(v.funding_rate) * 100, 4)}
              </span>
            </div>
          </div>
        ))}
        {!Object.keys(venues).length && <div className="p-2"><Empty>Venue funding unavailable.</Empty></div>}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Card>
          <Label>Crowded longs</Label>
          {(heat?.highest || []).slice(0, 4).map(r => (
            <div key={r.symbol} className="mt-1 flex items-center justify-between font-mono text-[10px]">
              <span className="flex items-center gap-1.5 text-slate-300"><CoinIcon symbol={r.symbol} size={12} />{r.symbol.replace('USDT', '')}</span>
              <span className="text-rose-400">{pct(r.funding_rate * 100, 3)}</span>
            </div>
          ))}
        </Card>
        <Card>
          <Label>Crowded shorts</Label>
          {(heat?.lowest || []).slice(0, 4).map(r => (
            <div key={r.symbol} className="mt-1 flex items-center justify-between font-mono text-[10px]">
              <span className="flex items-center gap-1.5 text-slate-300"><CoinIcon symbol={r.symbol} size={12} />{r.symbol.replace('USDT', '')}</span>
              <span className="text-emerald-400">{pct(r.funding_rate * 100, 3)}</span>
            </div>
          ))}
        </Card>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Open interest · {win}</h2>
        <div className="flex gap-0.5 rounded-lg border border-white/10 p-0.5">
          {OI_WINDOWS.map(w => (
            <button key={w} onClick={() => setWin(w)}
              className={`rounded px-1.5 py-0.5 text-[8px] font-bold uppercase ${win === w ? 'bg-brand-accent text-white' : 'text-slate-500'}`}>{w}</button>
          ))}
        </div>
      </div>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        {(oi?.rows || []).slice(0, 10).map(r => (
          <div key={r.symbol} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
            <div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-white"><CoinIcon symbol={r.symbol} size={13} />{r.symbol.replace('USDT', '')}</div>
              <div className="font-mono text-[8px] text-slate-500">OI {usd(r.oi_usd)}</div>
            </div>
            <div className="text-right">
              <div className={`font-mono text-[10px] ${r.oi_change_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{pct(r.oi_change_pct)}</div>
              <div className={`font-mono text-[8px] ${r.price_change_pct >= 0 ? 'text-emerald-400/70' : 'text-rose-400/70'}`}>px {pct(r.price_change_pct)}</div>
            </div>
          </div>
        ))}
        {!oi?.rows?.length && <div className="p-2"><Empty>No OI rows.</Empty></div>}
      </div>
    </MobilePage>
  );
};

export default MobileFunding;
