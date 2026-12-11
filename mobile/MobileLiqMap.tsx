import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Flame, Info, Sparkles } from 'lucide-react';
import { getJson } from './api';
import { Card, Empty, Label, MobilePage, usd } from './MobileUI';
import CoinIcon from '../components/CoinIcon';
import LiqMapHeatmap, { type LiqMapPrint } from '../components/LiqMapHeatmap';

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
  symbol?: string;
  window?: string;
  price?: number;
  oi_usd?: number;
  long_share?: number;
  frames?: number;
  rows?: number[];
  cols?: number[];
  long?: number[][];
  short?: number[][];
  profile?: ProfileRow[];
  clusters?: { above?: Cluster | null; below?: Cluster | null };
  fuel?: { within_pct?: number; long_usd?: number; short_usd?: number; heavier?: string };
  totals_24h?: { long_usd?: number; short_usd?: number; count?: number };
  prints?: LiqMapPrint[];
  disabled?: boolean;
  error?: string;
}

const WINDOWS = [
  { id: '4h', label: '4H' },
  { id: '12h', label: '12H' },
  { id: '24h', label: '24H' },
  { id: '3d', label: '3D' },
  { id: '7d', label: '1W' },
  { id: '30d', label: '30D' },
];

const px = (v: number) => {
  const abs = Math.abs(v);
  const digits = abs >= 1000 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6;
  return v.toLocaleString(undefined, { maximumFractionDigits: digits });
};

const MobileLiqMap: React.FC<{
  symbol: string;
  onBack: () => void;
  onAskAI?: (prompt: string) => void;
}> = ({ symbol, onBack, onAskAI }) => {
  const [win, setWin] = useState('24h');
  const [side, setSide] = useState<'both' | 'long' | 'short'>('both');
  const [zoom, setZoom] = useState(14);
  const [data, setData] = useState<LiqMapResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const body = await getJson<LiqMapResponse>(`/liqmap?symbol=${symbol}&window=${win}&zoom=${zoom}`, {
        ttlMs: 90_000,
        timeoutMs: 65_000,
      });
      if (body?.disabled) {
        setData({ error: 'LiqMap backend is not configured for this build.' });
        return;
      }
      setData(body);
    } catch {
      setData({ error: 'LiqMap data unavailable. The data source may be rate limited — retry shortly.' });
    } finally {
      setLoading(false);
    }
  }, [symbol, win, zoom]);

  useEffect(() => { load(); }, [load]);

  const profile = useMemo(() => {
    const rows = data?.profile || [];
    const p = data?.price || 0;
    return rows.filter(r => r.l > 0 || r.s > 0).sort((a, b) => Math.abs(a.p - p) - Math.abs(b.p - p)).slice(0, 8);
  }, [data]);

  const above = data?.clusters?.above || null;
  const below = data?.clusters?.below || null;
  const total24 = (data?.totals_24h?.long_usd || 0) + (data?.totals_24h?.short_usd || 0);
  const fuelLong = data?.fuel?.long_usd || 0;
  const fuelShort = data?.fuel?.short_usd || 0;

  return (
    <MobilePage
      title="LiqMap"
      subtitle={`${symbol} · liquidation heatmap and fuel`}
      onBack={onBack}
      onRefresh={load}
      loading={loading}
    >
      <div className="mb-2 flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-black/30 p-0.5">
        {WINDOWS.map(w => (
          <button
            key={w.id}
            onClick={() => setWin(w.id)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${
              win === w.id ? 'bg-brand-accent text-white' : 'text-slate-500'
            }`}
          >
            {w.label}
          </button>
        ))}
      </div>

      <div className="mb-3 flex items-center gap-1.5">
        <div className="flex flex-1 gap-1 rounded-xl border border-white/10 bg-black/30 p-0.5">
          {([['both', 'Both'], ['long', 'Longs'], ['short', 'Shorts']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setSide(id)}
              className={`flex-1 rounded-lg py-1.5 text-[9px] font-bold uppercase tracking-wider ${
                side === id ? 'bg-white/10 text-white' : 'text-slate-500'
              }`}>
              {label}
            </button>
          ))}
        </div>
        <button onClick={() => setZoom(z => (z === 14 ? 6 : 14))}
          className="rounded-xl border border-white/10 bg-black/30 px-2.5 py-1.5 font-mono text-[9px] font-bold text-slate-300">
          {zoom === 14 ? '±14%' : '±6%'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Card>
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-emerald-400">
            <ArrowUpRight size={10} /> Cluster above
          </div>
          {above ? (
            <>
              <div className="mt-1 font-mono text-[16px] font-black text-white">{px(above.price)}</div>
              <div className="font-mono text-[9px] text-slate-500">{usd(above.notional)} · +{above.distance_pct.toFixed(2)}%</div>
            </>
          ) : <div className="mt-2 text-[10px] text-slate-600">No short fuel</div>}
        </Card>
        <Card>
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-rose-400">
            <ArrowDownRight size={10} /> Cluster below
          </div>
          {below ? (
            <>
              <div className="mt-1 font-mono text-[16px] font-black text-white">{px(below.price)}</div>
              <div className="font-mono text-[9px] text-slate-500">{usd(below.notional)} · {below.distance_pct.toFixed(2)}%</div>
            </>
          ) : <div className="mt-2 text-[10px] text-slate-600">No long fuel</div>}
        </Card>
        <Card>
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
            <Flame size={10} /> Liquidated 24h
          </div>
          <div className="mt-1 font-mono text-[16px] font-black text-white">{usd(total24)}</div>
          <div className="font-mono text-[8px] text-slate-500">
            <span className="text-rose-400">{usd(data?.totals_24h?.long_usd || 0)}</span> L ·{' '}
            <span className="text-emerald-400">{usd(data?.totals_24h?.short_usd || 0)}</span> S
          </div>
        </Card>
        <Card>
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Fuel within 3%</div>
          <div className="mt-1 font-mono text-[10px] text-rose-400">{usd(fuelLong)} <span className="text-slate-600">longs</span></div>
          <div className="font-mono text-[10px] text-emerald-400">{usd(fuelShort)} <span className="text-slate-600">shorts</span></div>
          <div className="mt-0.5 font-mono text-[8px] uppercase text-slate-500">
            {data?.fuel?.heavier === 'even' ? 'balanced' : `${data?.fuel?.heavier || '—'} heavier`}
          </div>
        </Card>
      </div>

      {data?.error ? (
        <Card className="mt-3">
          <div className="flex items-start gap-2">
            <Info size={13} className="mt-0.5 shrink-0 text-amber-400" />
            <div>
              <div className="text-[11px] font-bold text-white">LiqMap unavailable</div>
              <div className="mt-1 text-[10px] leading-relaxed text-slate-500">{data.error}</div>
            </div>
          </div>
        </Card>
      ) : (
        <>
          <div className="mt-3 overflow-hidden rounded-xl border border-white/5 bg-black/30">
            <div className="flex items-center justify-between px-3 pb-1 pt-2.5">
              <div className="flex items-center gap-1.5">
                <CoinIcon symbol={symbol} size={13} />
                <span className="text-[10px] font-bold text-white">{symbol.replace('USDT', '')} heatmap</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[8px] text-slate-600">
                <span className="flex items-center gap-0.5"><span className="h-1 w-1 rounded-full bg-rose-500" /> long</span>
                <span className="flex items-center gap-0.5"><span className="h-1 w-1 rounded-full bg-emerald-400" /> short</span>
                <span className="flex items-center gap-0.5"><span className="h-1 w-1 rounded-full bg-orange-400" /> print</span>
              </div>
            </div>
            <LiqMapHeatmap
              rows={data?.rows || []}
              cols={data?.cols || []}
              long={data?.long || []}
              short={data?.short || []}
              price={data?.price || 0}
              side={side}
              prints={data?.prints || []}
              height={230}
            />
            <div className="flex items-center justify-between px-3 py-1.5 font-mono text-[8px] text-slate-600">
              <span>{data?.frames || 0} frames · OI {data?.oi_usd ? usd(data.oi_usd) : '—'} · {data?.long_share ?? '—'}% long</span>
              <span>{win.toUpperCase()}</span>
            </div>
          </div>

          <div className="mt-3">
            <Label>Nearest fuel</Label>
            <Card className="mt-2 overflow-hidden !p-0">
              {profile.map((r, i) => {
                const isLong = r.l >= r.s;
                const dist = data?.price ? (r.p / data.price - 1) * 100 : 0;
                return (
                  <div key={`${r.p}-${i}`} className="flex items-center justify-between border-b border-white/[0.04] px-3 py-2 last:border-0">
                    <div className="flex items-center gap-1.5">
                      {isLong ? <ArrowDownRight size={10} className="text-rose-400" /> : <ArrowUpRight size={10} className="text-emerald-400" />}
                      <span className="font-mono text-[10px] text-slate-300">{px(r.p)}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[9px]">
                      <span className={isLong ? 'text-rose-400' : 'text-emerald-400'}>{usd(r.l + r.s)}</span>
                      <span className="text-slate-500">{dist >= 0 ? '+' : ''}{dist.toFixed(2)}%</span>
                    </div>
                  </div>
                );
              })}
              {!profile.length && <div className="p-2"><Empty>No model levels in range.</Empty></div>}
            </Card>
          </div>

          {onAskAI && (
            <button
              onClick={() => onAskAI(
                `Read this ${symbol.replace('USDT', '')} LiqMap. Price ${px(data?.price || 0)}. ` +
                `Fuel within 3%: ${usd(fuelLong)} long / ${usd(fuelShort)} short. ` +
                `Cluster below ${below ? `${px(below.price)} (${usd(below.notional)})` : 'none'}, ` +
                `cluster above ${above ? `${px(above.price)} (${usd(above.notional)})` : 'none'}. ` +
                `Recorded 24h liquidations ${usd(total24)}. Give a clear long, short or wait lean with confidence, ` +
                `the key invalidation level and one risk. Do not dodge the question.`
              )}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2 text-[10px] text-slate-400 active:bg-white/5"
            >
              <Sparkles size={11} /> Ask AI about this map
            </button>
          )}
        </>
      )}

      <div className="mt-3 px-1 text-[9px] leading-relaxed text-slate-600">
        The colour field is an estimate built from open interest, the long/short ratio and a 5x–100x leverage
        distribution. Orange ticks are recorded Binance and OKX forced orders. Not an exchange liquidation order
        book and not a forecast.
      </div>
    </MobilePage>
  );
};

export default MobileLiqMap;
