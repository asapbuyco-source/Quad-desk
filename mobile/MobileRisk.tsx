import React, { useEffect, useState } from 'react';
import { Activity, Flame, Gauge, Landmark, Sparkles } from 'lucide-react';
import { getJson } from './api';
import { Card, Label, MobilePage, num, pct, usd } from './MobileUI';
import RiskCalculator from './RiskCalculator';

interface Props {
  symbol: string;
  onBack: () => void;
  onAskAI?: (prompt: string) => void;
}

const MobileRisk: React.FC<Props> = ({ symbol, onBack, onAskAI }) => {
  const [live, setLive] = useState<any>(null);
  const [fut, setFut] = useState<any>(null);
  const [liq, setLiq] = useState<any>(null);
  const [candles, setCandles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [l, f, q, h] = await Promise.all([
        getJson<any>(`/live-market?symbol=${symbol}`, { ttlMs: 15000, timeoutMs: 15000 }).catch(() => null),
        getJson<any>(`/coin-futures?symbol=${symbol}`, { ttlMs: 30000, timeoutMs: 18000 }).catch(() => null),
        getJson<any>(`/liquidations?symbol=${symbol}&minutes=1440&limit=3`, { ttlMs: 60000, timeoutMs: 20000 }).catch(() => null),
        getJson<any[]>(`/history?symbol=${symbol}&interval=1h&limit=48`, { ttlMs: 60000, timeoutMs: 20000 }).catch(() => []),
      ]);
      setLive(l);
      setFut(f);
      setLiq(q);
      setCandles(Array.isArray(h) ? h : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [symbol]);

  const price = Number(fut?.price || live?.venues?.binance_perp?.price || live?.venues?.binance_spot?.price || 0);
  const recent = candles.slice(-15);
  const trs = recent.map((r, i, arr) => {
    const high = Number(r[2]), low = Number(r[3]);
    if (i === 0) return high - low;
    const prevClose = Number(arr[i - 1][4]);
    return Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
  });
  const atr = trs.length ? trs.reduce((a, b) => a + b, 0) / trs.length : price * 0.01;
  const atrPct = price > 0 ? (atr / price) * 100 : 0;
  const funding = Number(fut?.funding_rate || 0) * 100;
  const longShort = Number(fut?.long_short || 0);
  const longLiq = Number(liq?.totals?.long_usd || 0);
  const shortLiq = Number(liq?.totals?.short_usd || 0);

  return (
    <MobilePage
      title="Risk management"
      subtitle={`${symbol.replace('USDT', '')} · position size, stop and liquidation`}
      onBack={onBack}
      onRefresh={load}
      loading={loading}
      right={<span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 font-mono text-[8px] text-slate-500">RISK</span>}
    >
      <RiskCalculator
        symbol={symbol}
        price={price}
        atrPct={atrPct}
      />

      <div className="mt-4">
        <Label>Market risk context</Label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Card>
            <div className="flex items-center gap-1 text-[8px] uppercase tracking-wider text-slate-500"><Activity size={9} /> 1h ATR</div>
            <div className="mt-1 font-mono text-[15px] font-black text-white">{atrPct.toFixed(2)}%</div>
            <div className="text-[7px] text-slate-600">normal noise on {symbol.replace('USDT', '')}</div>
          </Card>
          <Card>
            <div className="flex items-center gap-1 text-[8px] uppercase tracking-wider text-slate-500"><Gauge size={9} /> Funding</div>
            <div className={`mt-1 font-mono text-[15px] font-black ${funding >= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{pct(funding)}</div>
            <div className="text-[7px] text-slate-600">{funding >= 0 ? 'longs pay shorts' : 'shorts pay longs'}</div>
          </Card>
          <Card>
            <div className="flex items-center gap-1 text-[8px] uppercase tracking-wider text-slate-500"><Landmark size={9} /> Long / short</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-mono text-[15px] font-black text-white">{longShort ? longShort.toFixed(2) : '—'}</span>
              <span className="font-mono text-[8px] text-slate-500">x</span>
            </div>
            <div className="text-[7px] text-slate-600">Binance accounts</div>
          </Card>
          <Card>
            <div className="flex items-center gap-1 text-[8px] uppercase tracking-wider text-slate-500"><Flame size={9} /> 24h liquidations</div>
            <div className="mt-1 flex items-center gap-1 font-mono text-[12px] font-black">
              <span className="text-rose-400">{usd(longLiq)}</span>
              <span className="text-slate-600">/</span>
              <span className="text-emerald-400">{usd(shortLiq)}</span>
            </div>
            <div className="text-[7px] text-slate-600">longs / shorts forced</div>
          </Card>
        </div>
      </div>

      <Card className="mt-3">
        <div className="flex items-start gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-accent/10 text-brand-accent"><ShieldIcon /></span>
          <div>
            <div className="text-[10px] font-bold text-white">Risk first</div>
            <p className="mt-0.5 text-[9px] leading-relaxed text-slate-500">
              Keep risk per trade small, place the stop outside normal noise, and check the estimated liquidation distance before adding leverage.
              The calculator is an estimate; venue maintenance rules and fees can change the result.
            </p>
          </div>
        </div>
      </Card>

      {onAskAI && (
        <button
          onClick={() => onAskAI(`Review this ${symbol.replace('USDT', '')} risk setup. Current price ${num(price, 2)}, 1h ATR ${atrPct.toFixed(2)}%, funding ${funding.toFixed(4)}%, long/short ${longShort.toFixed(2)}, 24h liquidations ${usd(longLiq)} long / ${usd(shortLiq)} short. Give me a clear risk assessment: is the stop too tight, is leverage too high, and what would invalidate the setup? Do not dodge the question.`)}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-accent to-purple-500 py-2.5 text-[11px] font-bold text-white active:opacity-90"
        >
          <Sparkles size={12} /> Ask AI about this risk
        </button>
      )}
      <p className="mt-1.5 text-center font-mono text-[8px] text-slate-600">Estimates only · not personalized advice · crypto derivatives are high risk</p>
    </MobilePage>
  );
};

const ShieldIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
  </svg>
);

export default MobileRisk;
