import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Bell, BellRing, Loader2, Plus, Trash2 } from 'lucide-react';
import { getJson } from './api';

type Direction = 'above' | 'below';

interface PriceAlert {
  id: string;
  symbol: string;
  direction: Direction;
  price: number;
  createdAt: number;
  triggeredAt?: number;
}

const KEY = 'qdm.alerts.v1';
const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT'];

function readAlerts(): PriceAlert[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

function saveAlerts(alerts: PriceAlert[]) {
  try { localStorage.setItem(KEY, JSON.stringify(alerts)); } catch { /* ignore */ }
}

async function notify(title: string, body: string) {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
    if (perm.display === 'granted') {
      await LocalNotifications.schedule({
        notifications: [{
          id: Math.floor(Math.random() * 2_000_000_000),
          title,
          body,
          schedule: { at: new Date(Date.now() + 500) },
        }],
      });
      return;
    }
  } catch { /* fall through to browser notification */ }
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch { /* ignore */ }
}

const MobileAlerts: React.FC<{ symbol: string; onBack?: () => void }> = ({ symbol, onBack }) => {
  const [alerts, setAlerts] = useState<PriceAlert[]>(readAlerts);
  const [form, setForm] = useState<{ symbol: string; direction: Direction; price: string }>({
    symbol, direction: 'above', price: '',
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<string, number>>({});

  useEffect(() => { setForm(f => ({ ...f, symbol })); }, [symbol]);

  const active = useMemo(() => alerts.filter(a => !a.triggeredAt), [alerts]);
  const triggered = useMemo(() => alerts.filter(a => a.triggeredAt), [alerts]);

  const checkPrices = async () => {
    const symbols = [...new Set(alerts.filter(a => !a.triggeredAt).map(a => a.symbol))];
    if (!symbols.length) return;
    const next: Record<string, number> = { ...prices };
    await Promise.all(symbols.map(async s => {
      try {
        const live = await getJson<any>(`/live-market?symbol=${s}`, { ttlMs: 12000, timeoutMs: 15000 });
        const p = Number(live?.venues?.binance_perp?.price || live?.venues?.binance_spot?.price || 0);
        if (p > 0) next[s] = p;
      } catch { /* keep last */ }
    }));
    setPrices(next);

    const hits: PriceAlert[] = [];
    const updated = alerts.map(a => {
      if (a.triggeredAt) return a;
      const p = next[a.symbol];
      if (!p) return a;
      const hit = a.direction === 'above' ? p >= a.price : p <= a.price;
      if (!hit) return a;
      const done = { ...a, triggeredAt: Date.now() };
      hits.push(done);
      return done;
    });
    if (hits.length) {
      setAlerts(updated);
      saveAlerts(updated);
      hits.forEach(h => {
        notify(
          `${h.symbol.replace('USDT', '')} ${h.direction} ${h.price}`,
          `Price is now ${next[h.symbol]?.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
        );
      });
    }
  };

  useEffect(() => {
    checkPrices();
    const id = setInterval(checkPrices, 20000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerts]);

  const loadPrice = async (s: string) => {
    try {
      const live = await getJson<any>(`/live-market?symbol=${s}`, { ttlMs: 12000, timeoutMs: 15000 });
      const p = Number(live?.venues?.binance_perp?.price || live?.venues?.binance_spot?.price || 0);
      if (p > 0) {
        setPrices(prev => ({ ...prev, [s]: p }));
        setForm(f => ({ ...f, price: f.price || p.toFixed(2) }));
      }
    } catch { /* ignore */ }
  };

  useEffect(() => { loadPrice(form.symbol); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [form.symbol]);

  const add = async () => {
    const price = Number(form.price);
    if (!Number.isFinite(price) || price <= 0) {
      setMessage('Enter a valid price.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') await LocalNotifications.requestPermissions();
    } catch { /* browser fallback */ }

    const next: PriceAlert[] = [{
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      symbol: form.symbol,
      direction: form.direction,
      price,
      createdAt: Date.now(),
    }, ...alerts];
    setAlerts(next);
    saveAlerts(next);
    setForm(f => ({ ...f, price: '' }));
    setMessage(`Alert set: ${form.symbol.replace('USDT', '')} ${form.direction} ${price}`);
    setBusy(false);
  };

  const remove = (id: string) => {
    const next = alerts.filter(a => a.id !== id);
    setAlerts(next);
    saveAlerts(next);
  };

  const clearTriggered = () => {
    const next = alerts.filter(a => !a.triggeredAt);
    setAlerts(next);
    saveAlerts(next);
  };

  const current = prices[form.symbol];

  return (
    <div className="h-full overflow-y-auto px-4 pb-6">
      <div className="flex items-center justify-between py-3">
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button onClick={onBack} className="rounded-lg border border-white/10 p-1.5 text-slate-400 active:bg-white/10" aria-label="Back">
              <ArrowLeft size={15} />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-[15px] font-bold text-white">Price alerts</h1>
            <p className="truncate font-mono text-[9px] text-slate-500">
              {current ? `${form.symbol.replace('USDT', '')} $${current.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : 'checked every 20s while the app is open'}
            </p>
          </div>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1 font-mono text-[9px] text-slate-400">
          <BellRing size={11} /> {active.length} active
        </span>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Symbol</label>
            <select
              value={form.symbol}
              onChange={e => setForm(f => ({ ...f, symbol: e.target.value, price: '' }))}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 font-mono text-[12px] text-slate-200 outline-none"
            >
              {SYMBOLS.map(s => <option key={s} value={s}>{s.replace('USDT', '')}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Price</label>
            <input
              value={form.price}
              onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
              inputMode="decimal"
              placeholder="0.00"
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 font-mono text-[12px] text-slate-200 outline-none focus:border-brand-accent/50"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {(['above', 'below'] as Direction[]).map(d => (
            <button
              key={d}
              onClick={() => setForm(f => ({ ...f, direction: d }))}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-bold uppercase tracking-wider ${
                form.direction === d
                  ? d === 'above' ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  : 'border-white/10 text-slate-500'
              }`}
            >
              {d === 'above' ? <ArrowUp size={12} /> : <ArrowDown size={12} />} {d}
            </button>
          ))}
        </div>

        <button
          onClick={add}
          disabled={busy || !form.price}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-accent py-2.5 text-[11px] font-bold text-white active:bg-brand-accent/80 disabled:opacity-50"
        >
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Set alert
        </button>
        {message && <div className="mt-2 text-center font-mono text-[9px] text-slate-400">{message}</div>}
      </div>

      <h2 className="mt-5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        <Bell size={12} /> Active
      </h2>
      <div className="mt-2 space-y-2">
        {active.map(a => (
          <div key={a.id} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12px] font-bold text-white">{a.symbol.replace('USDT', '')}</span>
                <span className={`font-mono text-[9px] uppercase ${a.direction === 'above' ? 'text-emerald-400' : 'text-rose-400'}`}>{a.direction}</span>
              </div>
              <div className="font-mono text-[10px] text-slate-500">${a.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
            </div>
            <button onClick={() => remove(a.id)} className="rounded-lg p-2 text-slate-500 active:text-rose-400">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        {!active.length && <div className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-[11px] text-slate-500">No active alerts.</div>}
      </div>

      {triggered.length > 0 && (
        <div className="mt-5 flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Triggered</h2>
          <button onClick={clearTriggered} className="text-[9px] text-slate-500 underline">Clear</button>
        </div>
      )}
      <div className="mt-2 space-y-2">
        {triggered.slice(0, 10).map(a => (
          <div key={a.id} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2 opacity-70">
            <div>
              <span className="font-mono text-[11px] text-slate-300">{a.symbol.replace('USDT', '')}</span>
              <span className="ml-2 font-mono text-[9px] text-slate-500">{a.direction} ${a.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
            </div>
            <span className="font-mono text-[8px] uppercase text-amber-400">triggered</span>
          </div>
        ))}
      </div>

      <p className="mt-5 text-center font-mono text-[8px] leading-relaxed text-slate-500">
        Alerts are checked every 20 seconds while the app is open. Local notifications need Android notification permission.
        This is not a server-side 24/7 alert service.
      </p>
    </div>
  );
};

export default MobileAlerts;
