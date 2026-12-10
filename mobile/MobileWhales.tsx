import React, { useEffect, useState } from 'react';
import { ExternalLink, Wallet } from 'lucide-react';
import { getJson } from './api';
import { Card, Empty, Label, MobilePage, usd } from './MobileUI';
import CoinIcon from '../components/CoinIcon';

interface Position { coin: string; side: 'long' | 'short'; notional: number; entry: number; pnl: number; leverage?: number | null; liq?: string | null }
interface Whale { address: string; account_value: number; position_count: number; long_usd: number; short_usd: number; positions: Position[] }
interface WhalesResponse { as_of: string; whales: Whale[]; count: number }

const MobileWhales: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [data, setData] = useState<WhalesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const d = await getJson<WhalesResponse>('/whales?limit=8', { ttlMs: 300000, timeoutMs: 30000 }).catch(() => null);
    setData(d);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <MobilePage title="Whales" subtitle="Hyperliquid · largest public accounts" onBack={onBack} onRefresh={load} loading={loading}>
      <div className="grid grid-cols-2 gap-2">
        <Card>
          <Label>Tracked accounts</Label>
          <div className="mt-1 font-mono text-xl font-black text-white">{data?.count || 0}</div>
          <div className="font-mono text-[8px] text-slate-500">public leaderboard</div>
        </Card>
        <Card>
          <Label>Total shown</Label>
          <div className="mt-1 font-mono text-xl font-black text-white">{usd((data?.whales || []).reduce((a, w) => a + w.account_value, 0))}</div>
          <div className="font-mono text-[8px] text-slate-500">account value</div>
        </Card>
      </div>

      <div className="mt-3 space-y-3">
        {(data?.whales || []).map((w, i) => {
          const net = w.long_usd - w.short_usd;
          return (
            <div key={w.address} className="rounded-2xl border border-white/5 bg-white/[0.03] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-accent/15 text-brand-accent"><Wallet size={11} /></span>
                    <span className="font-mono text-[11px] font-bold text-white">#{i + 1}</span>
                    <span className="truncate font-mono text-[9px] text-slate-500">{w.address.slice(0, 6)}…{w.address.slice(-4)}</span>
                  </div>
                  <div className="mt-1 font-mono text-lg font-black text-white">{usd(w.account_value)}</div>
                </div>
                <a href={`https://app.hyperliquid.xyz/explorer/address/${w.address}`} target="_blank" rel="noopener noreferrer"
                  className="rounded-lg border border-white/10 p-1.5 text-slate-500 active:bg-white/10">
                  <ExternalLink size={12} />
                </a>
              </div>

              <div className="mt-2 flex items-center gap-2">
                <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-white/5">
                  <div className="bg-emerald-500" style={{ width: `${(w.long_usd / Math.max(1, w.long_usd + w.short_usd)) * 100}%` }} />
                  <div className="bg-rose-500" style={{ width: `${(w.short_usd / Math.max(1, w.long_usd + w.short_usd)) * 100}%` }} />
                </div>
                <span className={`font-mono text-[9px] ${net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{net >= 0 ? 'net long' : 'net short'} {usd(Math.abs(net))}</span>
              </div>

              <div className="mt-2 space-y-1">
                {w.positions.slice(0, 4).map((p, j) => (
                  <div key={`${w.address}-${j}`} className="flex items-center justify-between font-mono text-[9px]">
                    <span className="flex items-center gap-1 text-slate-300"><CoinIcon symbol={p.coin} size={11} />{p.coin} <span className={p.side === 'long' ? 'text-emerald-400' : 'text-rose-400'}>{p.side}</span>{p.leverage ? ` ${p.leverage}x` : ''}</span>
                    <span className="text-slate-500">{usd(p.notional)} <span className={p.pnl >= 0 ? 'text-emerald-400/70' : 'text-rose-400/70'}>{p.pnl >= 0 ? '+' : ''}{usd(p.pnl)}</span></span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {!data?.whales?.length && <Empty>{loading ? 'Loading whale positions…' : 'No whale data returned.'}</Empty>}
      </div>
      <p className="mt-3 text-center font-mono text-[8px] text-slate-500">Public Hyperliquid accounts · recorded {data?.as_of || '—'} · not investment advice</p>
    </MobilePage>
  );
};

export default MobileWhales;
