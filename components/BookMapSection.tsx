import React, { useCallback, useEffect, useState } from 'react';
import { Layers, RefreshCw, ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { apiFetch } from '../utils/apiClient';
import CoinIcon from './CoinIcon';
import BookMapHeatmap, { type BookMapFrame, type BookMapHover } from './BookMapHeatmap';

interface VenueRow {
  id: string;
  label: string;
  mid?: number;
  bids_2pct?: number;
  asks_2pct?: number;
  reach_bid_pct?: number;
  reach_ask_pct?: number;
  levels?: number;
  ok: boolean;
  error?: string;
}

interface Wall {
  side: 'bid' | 'ask';
  price: number;
  distance_pct: number;
  usd: number;
  venues: { id: string; usd: number }[];
}

interface BookMapResponse {
  as_of?: string;
  source?: string;
  symbol?: string;
  range_pct?: number;
  bucket_pct?: number;
  bins?: number;
  frames?: BookMapFrame[];
  latest?: { mid: number; bids_2pct: number; asks_2pct: number; imbalance: number; bids_total?: number; asks_total?: number };
  venues?: VenueRow[];
  walls?: Wall[];
  collecting_since?: string;
  error?: string | null;
}

const usd = (v: number) => {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${Math.round(v)}`;
};

const price = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: v >= 1000 ? 0 : v >= 1 ? 2 : 6 });

const BookMapSection: React.FC<{ symbol: string }> = ({ symbol }) => {
  const [hours, setHours] = useState(6);
  const [data, setData] = useState<BookMapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState<BookMapHover | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/bookmap?symbol=${encodeURIComponent(symbol)}&hours=${hours}`, { timeoutMs: 60000 });
      if (!res.ok) {
        setData({ error: `BookMap endpoint returned ${res.status}. The collector may still be starting.` });
        return;
      }
      setData(await res.json());
    } catch {
      setData({ error: 'BookMap data unavailable. The collector may still be starting — retry shortly.' });
    } finally {
      setLoading(false);
    }
  }, [symbol, hours]);

  useEffect(() => {
    load();
    const id = window.setInterval(load, 60_000);
    return () => window.clearInterval(id);
  }, [load]);

  const latest = data?.latest;
  const imbalance = latest?.imbalance || 0;
  const frames = data?.frames || [];
  const walls = data?.walls || [];
  const venues = data?.venues || [];
  const bids = walls.filter(w => w.side === 'bid').slice(0, 5);
  const asks = walls.filter(w => w.side === 'ask').slice(0, 5);

  return (
    <section className="mb-6 rounded-2xl border border-white/5 bg-zinc-900/30 p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
              <Layers size={15} />
            </span>
            <h2 className="text-sm font-bold text-white">Order Book Heatmap</h2>
            <span className="rounded-full border border-indigo-400/25 bg-indigo-400/10 px-2 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider text-indigo-300">
              {data?.venues?.length || 8} spot venues
            </span>
            <span className="font-mono text-[9px] text-slate-600">
              {data?.as_of ? `as of ${new Date(data.as_of).toLocaleTimeString()}` : 'waiting for snapshot'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Where spot bids and asks rest, binned into 0.1% buckets around each venue’s mid and recorded every 5 minutes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
            {[6, 24].map(h => (
              <button key={h} onClick={() => setHours(h)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  hours === h ? 'bg-brand-accent/20 text-brand-accent' : 'text-slate-500 hover:text-slate-300'
                }`}>
                {h}H
              </button>
            ))}
          </div>
          <button onClick={load} disabled={loading}
            className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/5 disabled:opacity-50">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-emerald-400">
            <ArrowDownRight size={10} /> Bids within 2%
          </div>
          <div className="mt-1 font-mono text-lg font-black text-white">{usd(latest?.bids_2pct || 0)}</div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-rose-400">
            <ArrowUpRight size={10} /> Asks within 2%
          </div>
          <div className="mt-1 font-mono text-lg font-black text-white">{usd(latest?.asks_2pct || 0)}</div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Imbalance (2%)</div>
          <div className={`mt-1 font-mono text-lg font-black ${imbalance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {imbalance >= 0 ? '+' : ''}{imbalance.toFixed(2)}%
          </div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
            <CoinIcon symbol={symbol} size={10} /> Mid
          </div>
          <div className="mt-1 font-mono text-lg font-black text-white">{latest?.mid ? price(latest.mid) : '—'}</div>
        </div>
      </div>

      {data?.error ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-3">
          <Info size={13} className="mt-0.5 shrink-0 text-amber-400" />
          <div className="text-[10px] leading-relaxed text-slate-400">{data.error}</div>
        </div>
      ) : (
        <>
          <div className="mt-3 rounded-xl border border-white/5 bg-black/30 p-3">
            <BookMapHeatmap
              frames={frames}
              bins={data?.bins || 400}
              rangePct={data?.range_pct || 20}
              height={360}
              onHover={setHover}
            />
            <div className="mt-1 flex min-h-[14px] items-center justify-between font-mono text-[9px] text-slate-600">
              {hover ? (
                <span>
                  {new Date(hover.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })} ·{' '}
                  {hover.distancePct >= 0 ? '+' : ''}{hover.distancePct.toFixed(1)}% from mid ·{' '}
                  <span className={hover.side === 'bid' ? 'text-emerald-400' : hover.side === 'ask' ? 'text-rose-400' : ''}>
                    {hover.side || 'no side'} {usd(hover.usd)}
                  </span>
                </span>
              ) : (
                <span>Hover a cell for the bucket, side and resting USD.</span>
              )}
              <span>{frames.length} snapshots</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Largest walls now</span>
                <span className="font-mono text-[8px] text-slate-600">bid / ask · price · resting · venues</span>
              </div>
              <div className="space-y-1">
                {[...bids, ...asks].map((w, i) => (
                  <div key={`${w.side}-${w.price}-${i}`} className="flex items-start justify-between gap-2 rounded-lg px-1.5 py-1 hover:bg-white/[0.03]">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-mono text-[9px] font-bold uppercase ${w.side === 'bid' ? 'text-emerald-400' : 'text-rose-400'}`}>{w.side}</span>
                        <span className="font-mono text-[10px] text-slate-200">{price(w.price)}</span>
                        <span className="font-mono text-[8px] text-slate-500">{w.distance_pct >= 0 ? '+' : ''}{w.distance_pct.toFixed(2)}%</span>
                        <span className="font-mono text-[9px] font-bold text-white">{usd(w.usd)}</span>
                      </div>
                      <div className="truncate font-mono text-[8px] text-slate-600">
                        {w.venues.slice(0, 4).map(v => `${v.id} ${usd(v.usd)}`).join(' · ')}
                        {w.venues.length > 4 ? ` +${w.venues.length - 4}` : ''}
                      </div>
                    </div>
                  </div>
                ))}
                {!walls.length && <div className="py-4 text-center text-[10px] text-slate-600">No walls recorded yet.</div>}
              </div>
            </div>

            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Depth by venue</span>
                <span className="font-mono text-[8px] text-slate-600">2% each side · reach · levels</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-[9px]">
                  <thead>
                    <tr className="border-b border-white/5 font-mono uppercase tracking-wider text-slate-600">
                      <th className="py-1.5 pr-2">Venue</th>
                      <th className="py-1.5 pr-2 text-right">Mid</th>
                      <th className="py-1.5 pr-2 text-right">Bids</th>
                      <th className="py-1.5 pr-2 text-right">Asks</th>
                      <th className="py-1.5 pr-2 text-right">Reach</th>
                      <th className="py-1.5 text-right">Levels</th>
                    </tr>
                  </thead>
                  <tbody>
                    {venues.map(v => (
                      <tr key={v.id} className="border-b border-white/[0.03] last:border-0">
                        <td className="py-1.5 pr-2 font-mono text-[9px] text-slate-300">
                          {v.label}
                          {!v.ok && <span className="ml-1 text-[7px] text-amber-500">unavailable</span>}
                        </td>
                        <td className="py-1.5 pr-2 text-right font-mono text-slate-400">{v.mid ? price(v.mid) : '—'}</td>
                        <td className="py-1.5 pr-2 text-right font-mono text-emerald-400">{v.ok ? usd(v.bids_2pct || 0) : '—'}</td>
                        <td className="py-1.5 pr-2 text-right font-mono text-rose-400">{v.ok ? usd(v.asks_2pct || 0) : '—'}</td>
                        <td className="py-1.5 pr-2 text-right font-mono text-slate-500">
                          {v.ok ? `${(v.reach_bid_pct || 0).toFixed(1)} / +${(v.reach_ask_pct || 0).toFixed(1)}%` : '—'}
                        </td>
                        <td className="py-1.5 text-right font-mono text-slate-500">{v.levels || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-start gap-2 font-mono text-[8px] leading-relaxed text-slate-600">
            <Info size={10} className="mt-0.5 shrink-0" />
            <span>
              Books are read from Binance, Coinbase, Kraken, Bybit, OKX, Bitget, Gate and MEXC spot. A shallow public book only contributes where it reaches;
              it is unknown depth beyond that, not zero. Snapshots are recorded every 5 minutes from {data?.collecting_since ? new Date(data.collecting_since).toLocaleString() : 'collector start'}.
              Walls can be pulled or spoofed; this page shows resting liquidity, not intent.
            </span>
          </div>
        </>
      )}
    </section>
  );
};

export default BookMapSection;
