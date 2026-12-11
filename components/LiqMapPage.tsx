import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Flame, Grid2X2, Info, Lock, RefreshCw } from 'lucide-react';
import { apiFetch } from '../utils/apiClient';
import { PageHeader } from './Premium';
import CoinIcon from './CoinIcon';
import LiqMapHeatmap, { type LiqMapPrint } from './LiqMapHeatmap';
import { useStore } from '../store';

interface Cluster {
  price: number;
  notional: number;
  distance_pct: number;
}

interface ProfileRow {
  p: number;
  l: number;
  s: number;
}

interface LiqMapResponse {
  as_of?: string;
  source?: string;
  model?: string;
  symbol?: string;
  window?: string;
  zoom_pct?: number;
  price?: number;
  oi_usd?: number;
  long_share?: number;
  frames?: number;
  rows?: number[];
  cols?: number[];
  long?: number[][];
  short?: number[][];
  max?: number;
  profile?: ProfileRow[];
  clusters?: { above?: Cluster | null; below?: Cluster | null };
  fuel?: { within_pct?: number; long_usd?: number; short_usd?: number; heavier?: string };
  totals_24h?: { long_usd?: number; short_usd?: number; count?: number };
  prints?: LiqMapPrint[];
  disabled?: boolean;
  error?: string;
}

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT', 'LINKUSDT', 'SUIUSDT', 'HYPEUSDT'];

const WINDOWS: { id: string; label: string; paid?: boolean }[] = [
  { id: '4h', label: '4H' },
  { id: '12h', label: '12H' },
  { id: '24h', label: '24H' },
  { id: '3d', label: '3D', paid: true },
  { id: '7d', label: '1W', paid: true },
  { id: '30d', label: '30D', paid: true },
];

const usd = (v: number) => {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${Math.round(v)}`;
};

const price = (v: number) => {
  const abs = Math.abs(v);
  const digits = abs >= 1000 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6;
  return v.toLocaleString(undefined, { maximumFractionDigits: digits });
};

const when = (t: number) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

const LiqMapPage: React.FC = () => {
  const symbol = useStore(s => s.config.activeSymbol);
  const setSymbol = useStore(s => s.setSymbol);
  const plan = useStore(s => s.auth.plan);
  const paid = plan !== 'free';

  const [win, setWin] = useState('24h');
  const [zoom, setZoom] = useState(14);
  const [side, setSide] = useState<'both' | 'long' | 'short'>('both');
  const [data, setData] = useState<LiqMapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState<{ price: number; t: number; long: number; short: number } | null>(null);

  const [posSide, setPosSide] = useState<'long' | 'short'>('long');
  const [entry, setEntry] = useState('');
  const [leverage, setLeverage] = useState(25);
  const [showCheck, setShowCheck] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/liqmap?symbol=${encodeURIComponent(symbol)}&window=${win}&zoom=${zoom}`, { timeoutMs: 65000 });
      if (!res.ok) {
        setData({ error: `LiqMap endpoint returned ${res.status}. The backend may still be deploying — retry in a minute.` });
        return;
      }
      const body = await res.json();
      if (body?.disabled) {
        setData({ error: 'LiqMap backend is not configured. Set VITE_API_URL or use the production API.' });
        return;
      }
      setData(body);
    } catch {
      setData({ error: 'LiqMap data unavailable. The data source may be rate limited — retry shortly.' });
    } finally {
      setLoading(false);
    }
  }, [symbol, win, zoom]);

  useEffect(() => {
    load();
    const id = window.setInterval(load, 120_000);
    return () => window.clearInterval(id);
  }, [load]);

  const pickWindow = (id: string) => {
    const cfg = WINDOWS.find(w => w.id === id);
    if (cfg?.paid && !paid) {
      window.dispatchEvent(new CustomEvent('qd-upgrade', { detail: { tier: 'starter' } }));
      return;
    }
    setWin(id);
  };

  const profile = useMemo(() => {
    const rows = data?.profile || [];
    const p = data?.price || 0;
    return rows
      .filter(r => r.l > 0 || r.s > 0)
      .sort((a, b) => Math.abs(a.p - p) - Math.abs(b.p - p))
      .slice(0, 10);
  }, [data]);

  const entryN = Number(entry) || data?.price || 0;
  const lev = Math.max(1, Math.min(125, Number(leverage) || 25));
  const liqPrice = entryN > 0
    ? (posSide === 'long' ? entryN * (1 - 1 / lev + 0.005) : entryN * (1 + 1 / lev - 0.005))
    : 0;
  const liqDistance = data?.price && liqPrice ? ((liqPrice / data.price) - 1) * 100 : 0;

  const total24 = (data?.totals_24h?.long_usd || 0) + (data?.totals_24h?.short_usd || 0);
  const fuelLong = data?.fuel?.long_usd || 0;
  const fuelShort = data?.fuel?.short_usd || 0;
  const rows = data?.rows || [];
  const cols = data?.cols || [];
  const printCount = data?.prints?.length || 0;
  const clusterAbove = data?.clusters?.above || null;
  const clusterBelow = data?.clusters?.below || null;

  return (
    <div className="h-full overflow-y-auto p-5 pb-28 lg:p-6 lg:pb-6">
      <div className="mx-auto max-w-7xl">
        <PageHeader
          icon={<Grid2X2 size={16} />}
          title="LiqMap"
          badge="MODEL + REAL PRINTS"
          source={data?.source}
          asOf={data?.as_of}
          subtitle="Estimated liquidation heatmap from recorded open interest and long/short positioning — with real forced orders printed on top"
        >
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/40 pl-2">
            <CoinIcon symbol={symbol} size={14} />
            <select
              value={symbol}
              onChange={e => setSymbol(e.target.value)}
              className="bg-transparent py-1.5 pr-2 font-mono text-[11px] text-slate-200 outline-none"
            >
              {SYMBOLS.map(s => <option key={s} value={s}>{s.replace('USDT', '')}</option>)}
            </select>
          </div>
          <button onClick={load} disabled={loading}
            className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/5 disabled:opacity-50">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </PageHeader>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
            {WINDOWS.map(w => (
              <button
                key={w.id}
                onClick={() => pickWindow(w.id)}
                title={w.paid && !paid ? 'AI Pro window' : undefined}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  win === w.id ? 'bg-brand-accent/20 text-brand-accent' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {w.paid && !paid && <Lock size={8} />}
                {w.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
            {([['both', 'Both'], ['long', 'Longs'], ['short', 'Shorts']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setSide(id)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  side === id ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
                }`}>
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
            {[6, 14].map(z => (
              <button key={z} onClick={() => setZoom(z)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  zoom === z ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
                }`}>
                {z === 6 ? 'Near ±6%' : 'Full ±14%'}
              </button>
            ))}
          </div>

          <span className="font-mono text-[10px] text-slate-600">
            {data?.frames || 0} hourly frames · OI {data?.oi_usd ? usd(data.oi_usd) : '—'} · {data?.long_share ?? '—'}% long
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="premium-card p-4">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              <ArrowUpRight size={11} /> Cluster above
            </div>
            {clusterAbove ? (
              <>
                <div className="mt-1 font-mono text-lg font-black text-white">{price(clusterAbove.price)}</div>
                <div className="font-mono text-[10px] text-slate-500">
                  {usd(clusterAbove.notional)} · {clusterAbove.distance_pct >= 0 ? '+' : ''}{clusterAbove.distance_pct.toFixed(2)}%
                </div>
              </>
            ) : <div className="mt-2 text-xs text-slate-600">No short fuel in range</div>}
          </div>

          <div className="premium-card p-4">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-400">
              <ArrowDownRight size={11} /> Cluster below
            </div>
            {clusterBelow ? (
              <>
                <div className="mt-1 font-mono text-lg font-black text-white">{price(clusterBelow.price)}</div>
                <div className="font-mono text-[10px] text-slate-500">
                  {usd(clusterBelow.notional)} · {clusterBelow.distance_pct >= 0 ? '+' : ''}{clusterBelow.distance_pct.toFixed(2)}%
                </div>
              </>
            ) : <div className="mt-2 text-xs text-slate-600">No long fuel in range</div>}
          </div>

          <div className="premium-card p-4">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Flame size={11} /> Liquidated 24h
            </div>
            <div className="mt-1 font-mono text-lg font-black text-white">{usd(total24)}</div>
            <div className="font-mono text-[10px] text-slate-500">
              <span className="text-rose-400">{usd(data?.totals_24h?.long_usd || 0)}</span> longs ·{' '}
              <span className="text-emerald-400">{usd(data?.totals_24h?.short_usd || 0)}</span> shorts
            </div>
            <div className="font-mono text-[9px] text-slate-600">{data?.totals_24h?.count || 0} recorded prints · {printCount} on map</div>
          </div>

          <div className="premium-card p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fuel within {data?.fuel?.within_pct || 3}%</div>
            <div className="mt-1 flex items-baseline gap-2 font-mono text-[11px]">
              <span className="text-rose-400">{usd(fuelLong)}</span>
              <span className="text-slate-600">longs</span>
            </div>
            <div className="font-mono text-[11px] text-emerald-400">{usd(fuelShort)} <span className="text-slate-600">shorts</span></div>
            <div className="mt-1 font-mono text-[9px] uppercase tracking-wider text-slate-500">
              {data?.fuel?.heavier === 'even' ? 'Balanced near price' : `${data?.fuel?.heavier || '—'} side heavier`}
            </div>
          </div>
        </div>

        {data?.error ? (
          <div className="mt-4 premium-card flex items-start gap-3 p-5">
            <Info size={16} className="mt-0.5 shrink-0 text-amber-400" />
            <div>
              <div className="text-xs font-bold text-white">LiqMap unavailable</div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{data.error}</p>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="premium-card p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CoinIcon symbol={symbol} size={15} />
                  <span className="text-xs font-bold text-white">{symbol.replace('USDT', '')} liquidation heatmap</span>
                  <span className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[8px] uppercase text-slate-500">
                    {win}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[9px] text-slate-600">
                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> longs</span>
                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> shorts</span>
                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-orange-400" /> prints</span>
                </div>
              </div>

              {loading && !rows.length ? (
                <div className="flex h-[360px] items-center justify-center rounded-lg border border-white/5 bg-black/30">
                  <RefreshCw size={16} className="animate-spin text-brand-accent" />
                </div>
              ) : (
                <LiqMapHeatmap
                  rows={rows}
                  cols={cols}
                  long={data?.long || []}
                  short={data?.short || []}
                  price={data?.price || 0}
                  side={side}
                  prints={data?.prints || []}
                  height={380}
                  markerPrice={showCheck && liqPrice > 0 ? liqPrice : null}
                  onHover={setHover}
                />
              )}

              <div className="mt-2 flex min-h-[16px] flex-wrap items-center justify-between gap-2 font-mono text-[9px] text-slate-600">
                {hover ? (
                  <span>
                    {when(hover.t)} · {price(hover.price)} · long {usd(hover.long)} · short {usd(hover.short)}
                  </span>
                ) : (
                  <span>Hover the map for the level and the fuel at that time.</span>
                )}
                <span>right edge = latest frame</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="premium-card p-4">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Nearest fuel</div>
                <div className="space-y-1">
                  {profile.map((r, i) => {
                    const isLong = r.l >= r.s;
                    const dist = data?.price ? (r.p / data.price - 1) * 100 : 0;
                    return (
                      <div key={`${r.p}-${i}`} className="flex items-center justify-between rounded-lg px-1.5 py-1 hover:bg-white/[0.03]">
                        <span className="flex items-center gap-1.5">
                          {isLong ? <ArrowDownRight size={10} className="text-rose-400" /> : <ArrowUpRight size={10} className="text-emerald-400" />}
                          <span className="font-mono text-[10px] text-slate-300">{price(r.p)}</span>
                        </span>
                        <span className="flex items-center gap-2 font-mono text-[9px]">
                          <span className={isLong ? 'text-rose-400' : 'text-emerald-400'}>{usd(r.l + r.s)}</span>
                          <span className={dist >= 0 ? 'text-slate-500' : 'text-slate-500'}>
                            {dist >= 0 ? '+' : ''}{dist.toFixed(2)}%
                          </span>
                        </span>
                      </div>
                    );
                  })}
                  {!profile.length && <div className="py-4 text-center text-[10px] text-slate-600">No model levels in range.</div>}
                </div>
              </div>

              <div className="premium-card p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Am I fuel?</span>
                  <button onClick={() => setShowCheck(v => !v)} className="font-mono text-[9px] text-brand-accent hover:underline">
                    {showCheck ? 'hide' : 'check position'}
                  </button>
                </div>
                {showCheck ? (
                  <div className="space-y-2">
                    <div className="flex gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
                      {(['long', 'short'] as const).map(s => (
                        <button key={s} onClick={() => setPosSide(s)}
                          className={`flex-1 rounded-md py-1 text-[9px] font-bold uppercase ${
                            posSide === s ? 'bg-white/10 text-white' : 'text-slate-500'
                          }`}>{s}</button>
                      ))}
                    </div>
                    <label className="block font-mono text-[9px] text-slate-500">
                      entry
                      <input
                        value={entry}
                        onChange={e => setEntry(e.target.value)}
                        placeholder={String(data?.price || '')}
                        inputMode="decimal"
                        className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-[11px] text-white outline-none"
                      />
                    </label>
                    <label className="block font-mono text-[9px] text-slate-500">
                      leverage {lev}x
                      <input
                        type="range" min={1} max={100} value={leverage}
                        onChange={e => setLeverage(Number(e.target.value))}
                        className="mt-1 w-full accent-rose-500"
                      />
                    </label>
                    <div className="rounded-lg border border-white/10 bg-black/30 px-2 py-2 font-mono text-[10px]">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">liquidation</span>
                        <span className="font-bold text-amber-300">{liqPrice ? price(liqPrice) : '—'}</span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between">
                        <span className="text-slate-500">distance</span>
                        <span className={liqDistance < 0 ? 'text-rose-400' : 'text-emerald-400'}>
                          {liqPrice ? `${liqDistance >= 0 ? '+' : ''}${liqDistance.toFixed(2)}%` : '—'}
                        </span>
                      </div>
                      <div className="mt-1 text-[8px] leading-relaxed text-slate-600">
                        Isolated-margin estimate with 0.5% maintenance. Nothing is stored.
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    Enter a position and see where it would liquidate on this map. The yellow line shows it on the heatmap.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="premium-card p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">How to read this</div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              The colour field is an estimate of where leveraged positions would be forced out, built from recorded
              open interest, the long/short account ratio and a 5x–100x leverage distribution. Long fuel sits below
              price, short fuel above. The orange ticks are real forced orders recorded from Binance and OKX. This is
              not an exchange liquidation order book, and it is not a forecast.
            </p>
          </div>
          <div className="premium-card p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <Info size={12} /> Data and limits
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              The model reads Binance open interest, long/short account ratio and candles for each frame, with a Bybit
              fallback. The 4H, 12H and 24H windows are free. 3D, 1W and 30D are AI Pro windows. Prints are recorded
              while the backend collector is connected, so the orange overlay deepens over time.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiqMapPage;
