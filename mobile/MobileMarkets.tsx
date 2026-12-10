import React, { useEffect, useState } from 'react';
import { Globe2 } from 'lucide-react';
import { getJson } from './api';
import { Card, Empty, Label, MobilePage, pct } from './MobileUI';
import CoinIcon from '../components/CoinIcon';

interface CompareRow { symbol: string; change_pct: number; vol_pct: number; beta: number; corr: number }
interface CompareResp { days: number; symbols: string[]; matrix: number[][]; rows: CompareRow[]; as_of?: string }
interface AltRow { symbol: string; change_pct: number; vs_btc: number }
interface AltResp { index: number; btc_change_pct: number; beating: number; count: number; label: string; alts: AltRow[] }

const SYMS = 'BTCUSDT,ETHUSDT,SOLUSDT,BNBUSDT,XRPUSDT,DOGEUSDT';
const WINDOWS = [30, 60, 90];

const corrColor = (v: number) => {
  const a = Math.min(1, Math.abs(v));
  return v >= 0 ? `rgba(59,130,246,${0.08 + a * 0.55})` : `rgba(244,63,94,${0.08 + a * 0.55})`;
};

const MobileMarkets: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [days, setDays] = useState(30);
  const [compare, setCompare] = useState<CompareResp | null>(null);
  const [alt, setAlt] = useState<AltResp | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [c, a] = await Promise.all([
      getJson<CompareResp>(`/compare?symbols=${SYMS}&days=${days}`, { ttlMs: 180000, timeoutMs: 25000 }).catch(() => null),
      getJson<AltResp>(`/altseason?days=${days}`, { ttlMs: 180000, timeoutMs: 25000 }).catch(() => null),
    ]);
    setCompare(c);
    setAlt(a);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [days]);

  return (
    <MobilePage title="Markets" subtitle="Correlation, beta and altseason" onBack={onBack} onRefresh={load} loading={loading}
      right={<div className="flex gap-0.5 rounded-lg border border-white/10 p-0.5">
        {WINDOWS.map(w => <button key={w} onClick={() => setDays(w)} className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${days === w ? 'bg-brand-accent text-white' : 'text-slate-500'}`}>{w}d</button>)}
      </div>}>
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <Label>Altseason index</Label>
            <div className="mt-1 font-mono text-2xl font-black text-white">{alt?.index == null ? '—' : Math.round(alt.index)}</div>
            <div className="font-mono text-[9px] text-slate-500">{alt?.label || '—'}</div>
          </div>
          <div className="text-right">
            <div className="font-mono text-[10px] text-slate-400">{alt?.beating || 0}/{alt?.count || 0} alts beating BTC</div>
            <div className={`font-mono text-[9px] ${(alt?.btc_change_pct || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>BTC {pct(alt?.btc_change_pct)}</div>
          </div>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/5">
          <div className="h-full bg-gradient-to-r from-brand-accent to-purple-500" style={{ width: `${Math.min(100, Math.max(4, alt?.index || 0))}%` }} />
        </div>
      </Card>

      <h2 className="mt-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Globe2 size={12} /> 24h / window</h2>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/5">
        <div className="grid grid-cols-[1fr_repeat(4,minmax(0,0.6fr))] gap-1 border-b border-white/5 px-2 py-2 text-[8px] uppercase tracking-wider text-slate-500">
          <span>Symbol</span><span className="text-right">Δ</span><span className="text-right">Beta</span><span className="text-right">Corr</span><span className="text-right">Vol</span>
        </div>
        {(compare?.rows || []).map(r => (
          <div key={r.symbol} className="grid grid-cols-[1fr_repeat(4,minmax(0,0.6fr))] gap-1 border-b border-white/[0.04] px-2 py-2 last:border-0">
            <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-white"><CoinIcon symbol={r.symbol} size={13} />{r.symbol.replace('USDT', '')}</span>
            <span className={`text-right font-mono text-[9px] ${r.change_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{pct(r.change_pct)}</span>
            <span className="text-right font-mono text-[9px] text-slate-400">{r.beta.toFixed(2)}</span>
            <span className="text-right font-mono text-[9px] text-slate-400">{r.corr.toFixed(2)}</span>
            <span className="text-right font-mono text-[9px] text-slate-500">{r.vol_pct.toFixed(1)}%</span>
          </div>
        ))}
        {!compare?.rows?.length && <div className="p-2"><Empty>Comparison unavailable.</Empty></div>}
      </div>

      {compare?.matrix?.length ? (
        <>
          <h2 className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Correlation matrix</h2>
          <div className="mt-2 overflow-x-auto rounded-xl border border-white/5 p-2">
            <div className="inline-grid gap-0.5" style={{ gridTemplateColumns: `44px repeat(${compare.symbols.length}, 30px)` }}>
              <span />
              {compare.symbols.map(s => <span key={s} className="text-center font-mono text-[7px] text-slate-500">{s.replace('USDT', '')}</span>)}
              {compare.matrix.map((row, i) => (
                <React.Fragment key={compare.symbols[i]}>
                  <span className="pr-1 text-right font-mono text-[7px] text-slate-500">{compare.symbols[i].replace('USDT', '')}</span>
                  {row.map((v, j) => (
                    <span key={`${i}-${j}`} className="flex h-[30px] items-center justify-center rounded-sm font-mono text-[7px] text-white/80" style={{ background: corrColor(v) }}>
                      {v.toFixed(1)}
                    </span>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>
        </>
      ) : null}

      <h2 className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Top alts vs BTC</h2>
      <div className="mt-2 space-y-1.5">
        {(alt?.alts || []).slice(0, 8).map(r => (
          <div key={r.symbol} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-300"><CoinIcon symbol={r.symbol} size={13} />{r.symbol.replace('USDT', '')}</span>
            <div className="flex gap-3 font-mono text-[9px]">
              <span className={r.change_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{pct(r.change_pct)}</span>
              <span className={r.vs_btc >= 0 ? 'text-emerald-400/70' : 'text-rose-400/70'}>vs BTC {pct(r.vs_btc)}</span>
            </div>
          </div>
        ))}
        {!alt?.alts?.length && <Empty>No altseason data.</Empty>}
      </div>
      <p className="mt-3 text-center font-mono text-[8px] text-slate-500">Recorded {compare?.as_of || '—'} · {days}d window · source binance-fapi</p>
    </MobilePage>
  );
};

export default MobileMarkets;
