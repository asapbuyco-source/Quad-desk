import React, { useEffect, useState } from 'react';
import { Activity, Bell, CandlestickChart, Sparkles, User } from 'lucide-react';
import { StatusBar, Style } from '@capacitor/status-bar';
import MobileChat from './MobileChat';
import MobileChart from './MobileChart';
import MobileMarket from './MobileMarket';
import MobileAlerts from './MobileAlerts';
import MobileLiquidations from './MobileLiquidations';
import MobileFunding from './MobileFunding';
import MobilePositioning from './MobilePositioning';
import MobileScreener from './MobileScreener';
import MobileWhales from './MobileWhales';
import MobileMarkets from './MobileMarkets';
import MobileIntel from './MobileIntel';
import MobileMore from './MobileMore';
import MobilePlans from './MobilePlans';
import { getCustomerPlan, initBilling, localPlan, restore, type PlanState } from './billing';
import logoMark from './assets/logo-mark.png';

type Tab =
  | 'ai' | 'chart' | 'market' | 'alerts' | 'more' | 'plans'
  | 'liquidations' | 'funding' | 'positioning' | 'screener' | 'whales' | 'markets' | 'intel';

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT'];

const MobileApp: React.FC = () => {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const shot = params.get('screenshot');
  const initialTab: Tab =
    shot === 'market' ? 'market' :
    shot === 'chart' ? 'chart' :
    shot === 'alerts' ? 'alerts' :
    shot === 'plans' ? 'plans' :
    shot === 'liquidations' ? 'liquidations' :
    shot === 'funding' ? 'funding' :
    shot === 'positioning' ? 'positioning' :
    shot === 'screener' ? 'screener' :
    shot === 'whales' ? 'whales' :
    shot === 'markets' ? 'markets' :
    shot === 'intel' ? 'intel' :
    shot === 'more' ? 'more' : 'ai';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [plan, setPlan] = useState<PlanState>(localPlan());
  const [seed, setSeed] = useState<string>('');

  useEffect(() => {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#050505' }).catch(() => {});
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await initBilling();
        if (!alive) return;
        const current = await getCustomerPlan();
        if (alive) setPlan(current);
      } catch {
        if (alive) setPlan(localPlan());
      }
    })();
    return () => { alive = false; };
  }, []);

  const restorePlan = async () => {
    try {
      const next = await restore();
      setPlan(next);
    } catch { /* keep current */ }
  };

  const askAI = (prompt: string) => {
    setSeed(prompt);
    setTab('ai');
  };

  const planLabel = plan.tier === 'desk' ? 'Desk Pro' : plan.tier === 'ai' ? 'AI Pro' : 'Free';
  const back = () => setTab('more');
  const morePages: Tab[] = ['more', 'plans', 'liquidations', 'funding', 'positioning', 'screener', 'whales', 'markets', 'intel'];
  const navActive = morePages.includes(tab) ? 'more' : tab;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#050505] text-slate-200">
      <header className="shrink-0 border-b border-white/5 px-4 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-12 items-center justify-center overflow-hidden">
              <img src={logoMark} alt="" className="h-8 w-auto object-contain" />
            </span>
            <div className="leading-tight">
              <div className="text-[12px] font-black tracking-[0.12em] text-white">QUANT DESK AI</div>
              <div className="flex items-center gap-1 font-mono text-[8px] text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> live market
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={symbol}
              onChange={e => setSymbol(e.target.value)}
              className="rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-[10px] text-slate-300 outline-none"
            >
              {SYMBOLS.map(s => <option key={s} value={s}>{s.replace('USDT', '')}</option>)}
            </select>
            <button
              onClick={() => setTab('plans')}
              className={`rounded-full border px-2 py-1 font-mono text-[8px] uppercase tracking-wider ${
                plan.tier === 'free'
                  ? 'border-white/10 bg-white/5 text-slate-400'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {planLabel}
            </button>
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1">
        {tab === 'ai' && <MobileChat symbol={symbol} plan={plan} seed={seed} onUpgrade={() => setTab('plans')} />}
        {tab === 'chart' && <MobileChart symbol={symbol} onAskAI={askAI} />}
        {tab === 'market' && <MobileMarket symbol={symbol} />}
        {tab === 'alerts' && <MobileAlerts symbol={symbol} />}
        {tab === 'more' && <MobileMore plan={plan} onRestore={restorePlan} onOpen={t => setTab(t)} />}
        {tab === 'plans' && <MobilePlans plan={plan} onPlan={setPlan} />}
        {tab === 'liquidations' && <MobileLiquidations symbol={symbol} onBack={back} />}
        {tab === 'funding' && <MobileFunding symbol={symbol} onBack={back} />}
        {tab === 'positioning' && <MobilePositioning symbol={symbol} onBack={back} />}
        {tab === 'screener' && <MobileScreener onBack={back} />}
        {tab === 'whales' && <MobileWhales onBack={back} />}
        {tab === 'markets' && <MobileMarkets onBack={back} />}
        {tab === 'intel' && <MobileIntel symbol={symbol} onBack={back} />}
      </main>

      <nav className="shrink-0 border-t border-white/5 bg-[#09090b]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
        <div className="grid grid-cols-5">
          {([
            { id: 'ai', label: 'AI', icon: <Sparkles size={17} /> },
            { id: 'chart', label: 'Chart', icon: <CandlestickChart size={17} /> },
            { id: 'market', label: 'Market', icon: <Activity size={17} /> },
            { id: 'alerts', label: 'Alerts', icon: <Bell size={17} /> },
            { id: 'more', label: 'More', icon: <User size={17} /> },
          ] as { id: Tab; label: string; icon: React.ReactNode }[]).map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
                navActive === item.id ? 'text-brand-accent' : 'text-slate-600'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default MobileApp;
