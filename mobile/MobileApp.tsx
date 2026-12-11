import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Activity, Bell, CandlestickChart, LayoutDashboard, Loader2, Menu, Sparkles } from 'lucide-react';
import { StatusBar, Style } from '@capacitor/status-bar';
import MobileDesk from './MobileDesk';
import MobileChat from './MobileChat';
import MobileChart from './MobileChart';
import MobileMarket from './MobileMarket';
import MobileMore from './MobileMore';
import MobileLockedPage from './MobileLockedPage';
import MobileSubscribeModal from './MobileSubscribeModal';
import MobileOnboarding from './MobileOnboarding';
import MobileAuth from './MobileAuth';
import MobileAlertWatcher from './MobileAlertWatcher';
import { PAGE_TIERS, canAccess } from './access';
import {
  FREE_PLAN, clearLocalPlan, getCustomerPlan, identifyBilling, initBilling, localPlan, restore,
  signOutBilling, type PlanState,
} from './billing';
import { getAuthJson } from './api';
import { mobileAuth } from './firebase';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import logoMark from './assets/logo-mark.png';
import CoinIcon from '../components/CoinIcon';

const MobileAlerts = lazy(() => import('./MobileAlerts'));
const MobileCVD = lazy(() => import('./MobileCVD'));
const MobileLiquidations = lazy(() => import('./MobileLiquidations'));
const MobileLiqMap = lazy(() => import('./MobileLiqMap'));
const MobileFunding = lazy(() => import('./MobileFunding'));
const MobilePositioning = lazy(() => import('./MobilePositioning'));
const MobileScreener = lazy(() => import('./MobileScreener'));
const MobileWhales = lazy(() => import('./MobileWhales'));
const MobileMarkets = lazy(() => import('./MobileMarkets'));
const MobileIntel = lazy(() => import('./MobileIntel'));
const MobileMacro = lazy(() => import('./MobileMacro'));
const MobileStrategy = lazy(() => import('./MobileStrategy'));
const MobileULIS = lazy(() => import('./MobileULIS'));
const MobilePlans = lazy(() => import('./MobilePlans'));
const MobileSettings = lazy(() => import('./MobileSettings'));
const MobileRisk = lazy(() => import('./MobileRisk'));
const MobileSupport = lazy(() => import('./MobileSupport'));

type Tab =
  | 'desk' | 'ai' | 'chart' | 'market' | 'cvd' | 'alerts' | 'more' | 'plans'
  | 'liquidations' | 'liqmap' | 'funding' | 'positioning' | 'screener' | 'whales' | 'markets' | 'intel'
  | 'macro' | 'strategy' | 'ulis' | 'risk' | 'settings' | 'support';

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT'];

function planFromEntitlements(data: any): PlanState | null {
  if (!data?.active) return null;
  const tier = data.plan === 'desk' ? 'desk' : data.plan === 'ai' ? 'ai' : 'free';
  if (tier === 'free') return null;
  return { tier, ai: true, desk: tier === 'desk', source: 'account' };
}

const MobileApp: React.FC = () => {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const shot = params.get('screenshot');
  const initialTab: Tab =
    shot === 'ai' ? 'ai' :
    shot === 'market' ? 'market' :
    shot === 'chart' ? 'chart' :
    shot === 'cvd' ? 'cvd' :
    shot === 'alerts' ? 'alerts' :
    shot === 'plans' ? 'plans' :
    shot === 'liquidations' ? 'liquidations' :
    shot === 'liqmap' ? 'liqmap' :
    shot === 'funding' ? 'funding' :
    shot === 'positioning' ? 'positioning' :
    shot === 'screener' ? 'screener' :
    shot === 'whales' ? 'whales' :
    shot === 'markets' ? 'markets' :
    shot === 'intel' ? 'intel' :
    shot === 'macro' ? 'macro' :
    shot === 'strategy' ? 'strategy' :
    shot === 'ulis' ? 'ulis' :
    shot === 'risk' ? 'risk' :
    shot === 'settings' ? 'settings' :
    shot === 'support' ? 'support' :
    shot === 'more' ? 'more' : 'desk';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [plan, setPlan] = useState<PlanState>(localPlan());
  const [seed, setSeed] = useState<string>('');
  const [alertsReturn, setAlertsReturn] = useState<Tab>('ai');
  const [alertCount, setAlertCount] = useState(0);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [subscribeContext, setSubscribeContext] = useState<string | undefined>(undefined);
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [onboarded, setOnboarded] = useState(() => {
    try { return localStorage.getItem('qdm.onboarded.v1') === '1'; } catch { return true; }
  });
  const tabRef = useRef(tab);

  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);

  useEffect(() => {
    if (!onboarded || plan.tier !== 'free') return;
    const KEY = 'qdm.upsell.v1';
    let last = 0;
    try { last = Number(localStorage.getItem(KEY) || 0); } catch { /* ignore */ }
    if (Date.now() - last < 24 * 60 * 60 * 1000) return;

    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (document.visibilityState !== 'visible' || tabRef.current === 'plans') {
          schedule();
          return;
        }
        setSubscribeContext('Long/short, liquidity and buyer/seller control');
        setSubscribeOpen(true);
        try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
      }, 60000);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [onboarded, plan.tier]);

  useEffect(() => {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#050505' }).catch(() => {});
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  }, []);

  useEffect(() => {
    const vv = window.visualViewport;
    const apply = () => {
      const h = vv?.height || window.innerHeight;
      document.documentElement.style.setProperty('--app-height', `${Math.round(h)}px`);
    };
    apply();
    vv?.addEventListener('resize', apply);
    vv?.addEventListener('scroll', apply);
    window.addEventListener('resize', apply);
    return () => {
      vv?.removeEventListener('resize', apply);
      vv?.removeEventListener('scroll', apply);
      window.removeEventListener('resize', apply);
    };
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      import('./MobileCVD').catch(() => {});
      import('./MobilePlans').catch(() => {});
      import('./MobileSettings').catch(() => {});
      import('./MobileRisk').catch(() => {});
      import('./MobileSupport').catch(() => {});
    }, 1500);
    return () => window.clearTimeout(id);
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

  useEffect(() => {
    let alive = true;
    const unsubscribe = onAuthStateChanged(mobileAuth, async nextUser => {
      if (!alive) return;
      setUser(nextUser);
      if (!nextUser) {
        await signOutBilling();
        clearLocalPlan();
        if (alive) setPlan(FREE_PLAN);
        return;
      }
      try {
        await identifyBilling(nextUser.uid);
        const server = await getAuthJson<any>('/entitlements', { timeoutMs: 15000 }).catch(() => null);
        const fromServer = planFromEntitlements(server);
        const current = fromServer || await getCustomerPlan();
        if (alive) setPlan(current);
      } catch {
        try {
          const current = await getCustomerPlan();
          if (alive) setPlan(current);
        } catch { /* keep current */ }
      }
    });
    return () => { alive = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    const read = () => {
      try {
        const raw = JSON.parse(localStorage.getItem('qdm.alerts.v1') || '[]');
        setAlertCount(Array.isArray(raw) ? raw.filter((a: any) => !a.triggeredAt).length : 0);
      } catch {
        setAlertCount(0);
      }
    };
    read();
    const id = window.setInterval(read, 5000);
    return () => window.clearInterval(id);
  }, [tab]);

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

  const openAlerts = () => {
    if (tab !== 'alerts') setAlertsReturn(tab);
    setTab('alerts');
  };

  const back = () => setTab('more');
  const morePages: Tab[] = ['more', 'plans', 'liquidations', 'liqmap', 'funding', 'positioning', 'screener', 'whales', 'markets', 'intel', 'macro', 'strategy', 'ulis', 'risk', 'settings', 'support'];
  const navActive = morePages.includes(tab) ? 'more' : tab === 'cvd' ? 'desk' : tab;

  const finishOnboarding = (goPlans = false) => {
    try { localStorage.setItem('qdm.onboarded.v1', '1'); } catch { /* ignore */ }
    setOnboarded(true);
    if (goPlans) setTab('plans');
  };

  const gated = (target: Tab, title: string, element: React.ReactNode) => {
    const tier = PAGE_TIERS[target] || 'free';
    if (canAccess(tier, plan.tier)) return element;
    return (
      <MobileLockedPage
        title={title}
        tier={tier}
        onBack={back}
        onSubscribe={() => { setSubscribeContext(title); setSubscribeOpen(true); }}
      >
        {element}
      </MobileLockedPage>
    );
  };

  if (!onboarded) {
    return <MobileOnboarding onDone={() => finishOnboarding(false)} onPlans={() => finishOnboarding(true)} />;
  }

  return (
    <div className="flex h-[var(--app-height,100dvh)] flex-col overflow-hidden bg-[#050505] text-slate-200">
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
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/40 pl-1.5">
              <CoinIcon symbol={symbol} size={14} />
              <select
                value={symbol}
                onChange={e => setSymbol(e.target.value)}
                className="bg-transparent py-1.5 pr-1.5 font-mono text-[10px] text-slate-300 outline-none"
              >
                {SYMBOLS.map(s => <option key={s} value={s}>{s.replace('USDT', '')}</option>)}
              </select>
            </div>
            <button
              onClick={openAlerts}
              aria-label="Price alerts"
              className={`relative rounded-lg border p-1.5 ${
                tab === 'alerts'
                  ? 'border-brand-accent/40 bg-brand-accent/15 text-brand-accent'
                  : 'border-white/10 bg-black/30 text-slate-400 active:bg-white/10'
              }`}
            >
              <Bell size={14} />
              {alertCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-brand-accent px-1 font-mono text-[7px] font-black text-white">
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </button>
            <button
              onClick={() => { setSubscribeContext(undefined); setSubscribeOpen(true); }}
              className={`rounded-full border px-1.5 py-1 font-mono text-[7px] font-bold uppercase tracking-wider ${
                plan.tier === 'free'
                  ? 'border-white/10 bg-white/5 text-slate-400'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {plan.tier === 'free' ? 'Free' : plan.tier === 'ai' ? 'AI' : 'Desk'}
            </button>
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1">
        <Suspense fallback={<div className="flex h-full items-center justify-center"><Loader2 size={20} className="animate-spin text-brand-accent" /></div>}>
          {tab === 'desk' && (
            <MobileDesk
              symbol={symbol}
              plan={plan}
              onAskAI={askAI}
              onUpgrade={() => { setSubscribeContext('Long/short and liquidity data'); setSubscribeOpen(true); }}
              onOpen={t => setTab(t)}
            />
          )}
          {tab === 'ai' && <MobileChat symbol={symbol} plan={plan} seed={seed} onUpgrade={() => setTab('plans')} />}
          {tab === 'chart' && <MobileChart symbol={symbol} plan={plan} onAskAI={askAI} onUpgrade={() => { setSubscribeContext('Chart AI read'); setSubscribeOpen(true); }} onOpenRisk={() => setTab('risk')} />}
          {tab === 'market' && (
            <MobileMarket
              symbol={symbol}
              plan={plan}
              onUpgrade={() => { setSubscribeContext('Buyer/seller control'); setSubscribeOpen(true); }}
            />
          )}
          {tab === 'cvd' && <MobileCVD symbol={symbol} onAskAI={askAI} />}
          {tab === 'alerts' && <MobileAlerts symbol={symbol} onBack={() => setTab(alertsReturn)} />}
          {tab === 'more' && (
            <MobileMore
              plan={plan}
              userEmail={user?.email || null}
              onSignIn={() => setAuthOpen(true)}
              onSignOut={() => { signOut(mobileAuth).catch(() => {}); }}
              onRestore={restorePlan}
              onOpen={t => { if (t === 'alerts') setAlertsReturn('more'); setTab(t); }}
            />
          )}
          {tab === 'plans' && (
            <MobilePlans
              plan={plan}
              userEmail={user?.email || null}
              onSignIn={() => setAuthOpen(true)}
              onPlan={setPlan}
            />
          )}
          {tab === 'liquidations' && gated('liquidations', 'Liquidations', <MobileLiquidations symbol={symbol} onBack={back} />)}
          {tab === 'liqmap' && gated('liqmap', 'LiqMap', <MobileLiqMap symbol={symbol} onBack={back} onAskAI={askAI} />)}
          {tab === 'funding' && gated('funding', 'Funding & OI', <MobileFunding symbol={symbol} onBack={back} />)}
          {tab === 'positioning' && gated('positioning', 'Positioning', <MobilePositioning symbol={symbol} onBack={back} />)}
          {tab === 'screener' && gated('screener', 'RSI Screener', <MobileScreener onBack={back} />)}
          {tab === 'whales' && gated('whales', 'Whales', <MobileWhales onBack={back} />)}
          {tab === 'markets' && gated('markets', 'Markets', <MobileMarkets onBack={back} />)}
          {tab === 'intel' && <MobileIntel symbol={symbol} onBack={back} />}
          {tab === 'macro' && gated('macro', 'Macro & FX', <MobileMacro onBack={back} onAskAI={askAI} />)}
          {tab === 'strategy' && gated('strategy', 'Macro Strategy', <MobileStrategy symbol={symbol} onBack={back} onAskAI={askAI} />)}
          {tab === 'ulis' && gated('ulis', 'ULIS', <MobileULIS symbol={symbol} onBack={back} onAskAI={askAI} />)}
          {tab === 'risk' && <MobileRisk symbol={symbol} onBack={back} onAskAI={askAI} />}
          {tab === 'support' && <MobileSupport plan={plan} userEmail={user?.email || null} onBack={back} />}
          {tab === 'settings' && (
            <MobileSettings
              plan={plan}
              userEmail={user?.email || null}
              onSignIn={() => setAuthOpen(true)}
              onSignOut={() => { signOut(mobileAuth).catch(() => {}); }}
              onBack={back}
              onPlans={() => setTab('plans')}
              onRestore={restorePlan}
              onResetOnboarding={() => {
                try { localStorage.removeItem('qdm.onboarded.v1'); } catch { /* ignore */ }
                setOnboarded(false);
              }}
            />
          )}
        </Suspense>
      </main>

      <nav className="shrink-0 border-t border-white/5 bg-[#09090b]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
        <div className="grid grid-cols-5">
          {([
            { id: 'desk', label: 'Desk', icon: <LayoutDashboard size={17} /> },
            { id: 'ai', label: 'AI', icon: <Sparkles size={17} /> },
            { id: 'chart', label: 'Chart', icon: <CandlestickChart size={17} /> },
            { id: 'market', label: 'Market', icon: <Activity size={17} /> },
            { id: 'more', label: 'More', icon: <Menu size={17} /> },
          ] as { id: Tab; label: string; icon: React.ReactNode }[]).map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
                navActive === item.id ? 'text-brand-accent' : 'text-slate-200 active:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      <MobileSubscribeModal
        open={subscribeOpen}
        plan={plan}
        context={subscribeContext}
        onClose={() => setSubscribeOpen(false)}
        onPlans={() => { setSubscribeOpen(false); setTab('plans'); }}
      />

      <MobileAuth
        open={authOpen}
        initialEmail={user?.email || ''}
        onClose={() => setAuthOpen(false)}
      />

      <MobileAlertWatcher />
    </div>
  );
};

export default MobileApp;
