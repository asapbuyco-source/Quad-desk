import React, { useEffect, useState, useRef, Suspense } from 'react';
import Header from './components/Header';
import NavBar from './components/NavBar';
import DashboardView from './components/DashboardView';
import LandingPage from './components/LandingPage';
import AuthOverlay from './components/AuthOverlay';
import AdminControl from './components/AdminControl';
import AlertEngine from './components/AlertEngine';
import { ToastContainer } from './components/Toast';
import BackendWakeGate from './components/BackendWakeGate';
import TrialBanner from './components/TrialBanner';
import PriceAlertWatcher from './components/PriceAlertWatcher';
import CommandPalette from './components/CommandPalette';
import AIAssistant from './components/AIAssistant';
import { Analytics } from '@vercel/analytics/react';
import ConsentBanner from './components/ConsentBanner';
import UpgradeModal from './components/UpgradeModal';

// ── Route-level code splitting ───────────────────────────────────────────────
// The shell + Desk load eagerly; every other tab is fetched on first visit so
// the initial JS payload stays small (the old single bundle was ~1.8 MB).
const AnalyticsView = React.lazy(() => import('./components/AnalyticsView'));
const IntelView = React.lazy(() => import('./components/IntelView'));
const ChartingView = React.lazy(() => import('./components/ChartingView'));
const GuideView = React.lazy(() => import('./components/GuideView'));
const BiasMatrixView = React.lazy(() => import('./components/BiasMatrixView'));
const LiquidityPage = React.lazy(() => import('./components/LiquidityPage'));
const MacroStrategyView = React.lazy(() => import('./components/MacroStrategyView'));
const DepthPage = React.lazy(() => import('./components/DepthPage'));
const AdminBotControl = React.lazy(() => import('./components/AdminBotControl'));
const RegimePage = React.lazy(() => import('./components/RegimePage'));
const AITacticalPage = React.lazy(() => import('./components/AITacticalPage'));
const SentinelEdgePage = React.lazy(() => import('./components/SentinelEdgePage'));
const ULISView = React.lazy(() => import('./components/ULISView'));
const BotMindView = React.lazy(() => import('./components/BotMindView'));
const SettingsView = React.lazy(() => import('./components/SettingsView'));
const MacroView = React.lazy(() => import('./components/MacroView'));
const DerivativesView = React.lazy(() => import('./components/DerivativesView'));
const PositioningPage = React.lazy(() => import('./components/PositioningPage'));
const ScreenerPage = React.lazy(() => import('./components/ScreenerPage'));
const LiquidationPage = React.lazy(() => import('./components/LiquidationPage'));
const LiqMapPage = React.lazy(() => import('./components/LiqMapPage'));
const WhalesPage = React.lazy(() => import('./components/WhalesPage'));
const AdminUsers = React.lazy(() => import('./components/AdminUsers'));
const NewsletterAdmin = React.lazy(() => import('./components/NewsletterAdmin'));
const WatchlistPage = React.lazy(() => import('./components/WatchlistPage'));
const ProfilePage = React.lazy(() => import('./components/ProfilePage'));
const MarketsPage = React.lazy(() => import('./components/MarketsPage'));
const CoinPage = React.lazy(() => import('./components/CoinPage'));
const AIWorkspace = React.lazy(() => import('./components/AIWorkspace'));
const OrderFlowPage = React.lazy(() => import('./components/OrderFlowPage'));
const PricingPage = React.lazy(() => import('./components/PricingPage'));
const ContactPage = React.lazy(() => import('./components/ContactPage'));
import type { CandleData, RecentTrade, PeriodType, OrderBookLevel } from './types';
import { AnimatePresence, motion as m } from 'framer-motion';
import { Loader2, Lock, Sparkles } from 'lucide-react';
import { useStore } from './store';
import * as firebaseAuth from 'firebase/auth';
import { auth } from './lib/firebase';
import { calculateADX, calculateZScoreBands } from './utils/analytics';
import { BookSync } from './utils/bookSync';
import { canAccessTab, isAdminEmail, isAdminOnlyTab, isStarterTab, PAYWALL_ENABLED, PLAN_RANK, PRO_TAB_INFO, GENERIC_PRO_INFO } from './utils/entitlements';
import { configureWebBilling, webBillingReady, webPlanForUser } from './lib/revenuecatWeb';
import { useSeo } from './hooks/useSeo';

const motion = m as any;
const { onAuthStateChanged } = firebaseAuth;

const SCAN_COOLDOWN = 60;

const App: React.FC = () => {
    const ui = useStore(state => state.ui);
    const config = useStore(state => state.config);
    const market = useStore(state => state.market);
    const ai = useStore(state => state.ai);
    const authState = useStore(state => state.auth);
    const notifications = useStore(state => state.notifications);
    const adminUser = isAdminEmail(authState.user?.email);
    const [clock, setClock] = useState(Date.now());
    const trialActive = !!authState.trialUntil && authState.trialUntil > clock && !adminUser;
    useEffect(() => {
        if (!authState.trialUntil) return;
        const id = setInterval(() => setClock(Date.now()), 15000);
        return () => clearInterval(id);
    }, [authState.trialUntil]);

    const tabAllowed = canAccessTab(ui.activeTab, authState.plan, {
        isAdmin: adminUser,
        previewAsUser: authState.previewAsUser,
        trialActive,
    });
    const lockedInfo = PRO_TAB_INFO[ui.activeTab] || GENERIC_PRO_INFO;

    useSeo(ui.hasEntered ? ui.activeTab : 'home');

    // Deep link into the LiqMap board (shareable as /?tab=liqmap).
    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (new URLSearchParams(window.location.search).get('tab') !== 'liqmap') return;
        const store = useStore.getState();
        store.setActiveTab('liqmap');
        if (!store.ui.hasEntered) store.setHasEntered(true);
    }, []);

    useEffect(() => {
        if (!authState.user) return;
        const id = setInterval(() => { useStore.getState().syncEntitlements().catch(() => null); }, 5 * 60 * 1000);
        return () => clearInterval(id);
    }, [authState.user?.uid]);
    const [currentPeriod, setCurrentPeriod] = useState<PeriodType>('20-PERIOD');
    const [connectionError, setConnectionError] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const lastDispatchedBookRef = useRef<{ asks: Map<number, number>, bids: Map<number, number> }>({ asks: new Map(), bids: new Map() });
    const wsRef = useRef<WebSocket | null>(null);
    const perpWsRef = useRef<WebSocket | null>(null);
    // Holds the latest fetchHistory fn so the WS reconnect handler can call it
    // without creating a closure dependency cycle between the two useEffects.
    const fetchHistoryFnRef = useRef<(() => Promise<void>) | null>(null);

    const {
        setHasEntered,
        setActiveTab,
        setMarketHistory,
        updateAiCooldown,
        addNotification,
        removeNotification,
        setUser,
        initSystemConfig,
        loadUserPreferences,
        processWsTick,
        processTradeTick,
        processDepthUpdate,
        processDepthDiff,
        refreshHeatmap,
        refreshRegimeAnalysis,
        refreshTacticalAnalysis,
        refreshLiquidityAnalysis,
        startTrial,
    } = useStore();

    const handlePeriodChange = (period: PeriodType) => {
        setCurrentPeriod(period);
    };

    useEffect(() => {
        initSystemConfig();
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                setUser(user);
                useStore.getState().setGuest(false);
                loadUserPreferences();
                if (webBillingReady()) {
                    configureWebBilling(user.uid)
                        .then(() => webPlanForUser(user.uid))
                        .then(plan => {
                            const current = useStore.getState().auth.plan;
                            if (plan !== 'free' && PLAN_RANK[plan] > PLAN_RANK[current]) {
                                useStore.getState().setSubscription(plan, 'active');
                            }
                        })
                        .catch(() => { /* server entitlements remain the fallback */ });
                }
                addNotification({
                    id: 'auth-success',
                    type: 'success',
                    title: 'Identity Verified',
                    message: `Welcome back, Operator. Uplink established.`
                });
            } else {
                setUser(null);
            }
        });
        return () => { unsubscribe(); };
    }, []);

    useEffect(() => {
        refreshHeatmap();
        const interval = setInterval(refreshHeatmap, 60000);
        return () => clearInterval(interval);
    }, [config.activeSymbol]);

    useEffect(() => {
        refreshRegimeAnalysis();
        refreshTacticalAnalysis();
        refreshLiquidityAnalysis();
        const interval = setInterval(() => {
            refreshRegimeAnalysis();
            refreshTacticalAnalysis();
            refreshLiquidityAnalysis();
        }, 5000);
        return () => clearInterval(interval);
    }, [config.activeSymbol]);

    useEffect(() => {
        let retryTimer: ReturnType<typeof setTimeout>;
        const fetchHistory = async () => {
            try {
                const intervalMapping: Record<string, string> = { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d' };
                const interval = intervalMapping[config.interval] || '1m';
                const symbol = config.activeSymbol.toUpperCase();

                // Fetch directly from Binance API since the backend is disabled
                const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=200`);
                if (!res.ok) throw new Error(`HTTP Status ${res.status}`);
                const data = await res.json();
                if (!Array.isArray(data)) throw new Error("Invalid history data format");

                let runningCVD = 0;
                const formattedCandles: CandleData[] = data.map((k: any) => {
                    const vol = parseFloat(k[5]) || 0;
                    const close = parseFloat(k[4]) || 0;
                    const open = parseFloat(k[1]) || 0;
                    const high = parseFloat(k[2]) || 0;
                    const low = parseFloat(k[3]) || 0;

                    // Accurate delta using real taker buy volume from Binance (k[9])
                    // delta = takerBuyVol * 2 - totalVol (same formula as live WebSocket stream)
                    const takerBuyVol = parseFloat(k[9]) || 0;
                    const delta = (2 * takerBuyVol) - vol;
                    runningCVD += delta;

                    return {
                        time: k[0] / 1000,
                        open, high, low, close, volume: vol,
                        delta,
                        cvd: runningCVD,
                        zScoreUpper1: 0, zScoreLower1: 0,
                        zScoreUpper2: 0, zScoreLower2: 0,
                        adx: 0
                    };
                }).filter((c: CandleData) => !isNaN(c.close) && c.close > 0);

                if (formattedCandles.length === 0) throw new Error("No valid candle data received");

                const candlesWithADX = calculateADX(formattedCandles, 14);
                const candlesWithBands = calculateZScoreBands(candlesWithADX, 20);
                setMarketHistory({ candles: candlesWithBands, initialCVD: runningCVD });
                setIsLoading(false);
                setConnectionError(false);
            } catch (e: any) {
                console.warn("fetchHistory failed:", e);
                setConnectionError(true);
                setIsLoading(true);
                retryTimer = setTimeout(fetchHistory, 5000);
            }
        };
        // Keep ref current so the WS reconnect handler can call the latest version
        fetchHistoryFnRef.current = fetchHistory;
        setIsLoading(true);
        fetchHistory();
        return () => clearTimeout(retryTimer);
    }, [config.interval, config.activeSymbol]);

    useEffect(() => {
        if (connectionError || isLoading) return;

        const MAX_RETRIES = 10;
        const symbol = config.activeSymbol.toLowerCase();
        const intervalMapping: Record<string, string> = { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d' };
        const interval = intervalMapping[config.interval] || '1m';

        // Book-sync instances (one per venue) — created below, referenced here.
        const syncs: Record<'SPOT' | 'PERP', BookSync | null> = { SPOT: null, PERP: null };

        // Shared message handler. `market` tags every print with its venue class so
        // spot and perp aggressive flow can be measured separately.
        const handleMessage = (event: MessageEvent, market: 'SPOT' | 'PERP') => {
            let payload: any;
            try { payload = JSON.parse(event.data); } catch { return; }
            const stream: string = payload.stream || '';
            const data = payload.data ?? payload;
            if (!data) return;

            if (stream.includes('@kline')) {
                const k = data.k;
                if (!k) return;
                const tick = { t: k.t, o: parseFloat(k.o), h: parseFloat(k.h), l: parseFloat(k.l), c: parseFloat(k.c), v: parseFloat(k.v) };
                const klineDelta = (2 * parseFloat(k.V)) - parseFloat(k.v);
                processWsTick(tick, klineDelta);
            } else if (stream.includes('@trade')) {
                // Binance `m` = "buyer is the maker" → m=true means the SELLER
                // crossed the spread. This is true taker-side (aggressor)
                // classification, not price-tick direction.
                const trade: RecentTrade = {
                    id: (data.a ?? data.t).toString(),
                    price: parseFloat(data.p),
                    size: parseFloat(data.q),
                    side: data.m ? 'SELL' : 'BUY',
                    time: data.T,
                    isWhale: (parseFloat(data.p) * parseFloat(data.q)) > 50000,
                    exchange: 'BINANCE',
                    market,
                };
                processTradeTick(trade);
            } else if (stream.includes('@depth') && data.e === 'depthUpdate') {
                // Hand the raw diff to the book-sync layer, which validates the
                // U/u sequence against a REST snapshot before emitting changes.
                syncs[market]?.push({
                    U: Number(data.U) || 0,
                    u: Number(data.u) || 0,
                    pu: data.pu !== undefined ? Number(data.pu) : undefined,
                    b: data.b || [],
                    a: data.a || [],
                    E: Number(data.E) || Date.now(),
                });
            } else if (stream.includes('@depth')) {
                const rawAsks = data.asks || data.a || [];
                const rawBids = data.bids || data.b || [];
                const asks: OrderBookLevel[] = rawAsks.map((a: any) => {
                    const price = parseFloat(a[0]);
                    const size = parseFloat(a[1]);
                    const prevSize = lastDispatchedBookRef.current.asks.get(price) ?? size;
                    return { price, size, total: 0, delta: size - prevSize, classification: 'NORMAL' };
                });
                const bids: OrderBookLevel[] = rawBids.map((b: any) => {
                    const price = parseFloat(b[0]);
                    const size = parseFloat(b[1]);
                    const prevSize = lastDispatchedBookRef.current.bids.get(price) ?? size;
                    return { price, size, total: 0, delta: size - prevSize, classification: 'NORMAL' };
                });
                rawAsks.forEach((a: any) => lastDispatchedBookRef.current.asks.set(parseFloat(a[0]), parseFloat(a[1])));
                rawBids.forEach((b: any) => lastDispatchedBookRef.current.bids.set(parseFloat(b[0]), parseFloat(b[1])));
                // SPOT book drives the visible depth engine; PERP depth is
                // consumed only for the order-flow page's liquidity log.
                if (market === 'SPOT') processDepthUpdate({ asks, bids, metrics: {} });
            }
        };

        // One reconnectable socket per venue. Spot is primary (drives chart/CVD).
        const openSocket = (url: string, market: 'SPOT' | 'PERP') => {
            let retryCount = 0;
            let timer: ReturnType<typeof setTimeout> | null = null;
            let torn = false;

            const connect = () => {
                const ws = new WebSocket(url);
                if (market === 'SPOT') wsRef.current = ws; else perpWsRef.current = ws;

                ws.onopen = () => {
                    const wasReconnect = retryCount > 0;
                    retryCount = 0;
                    console.log(`✅ ${market} WS connected`);
                    if (market === 'SPOT' && wasReconnect && fetchHistoryFnRef.current) {
                        console.warn('🔄 SPOT WS reconnected — backfilling candle history…');
                        fetchHistoryFnRef.current();
                    }
                };
                ws.onmessage = (e) => handleMessage(e, market);
                ws.onclose = () => {
                    if (torn) return;
                    if (retryCount < MAX_RETRIES) {
                        const delay = Math.min(1000 * Math.pow(1.5, retryCount), 15000);
                        retryCount++;
                        timer = setTimeout(connect, delay);
                    }
                };
                ws.onerror = (e) => console.warn(`${market} WebSocket error:`, e);
            };
            connect();
            return () => { torn = true; if (timer) clearTimeout(timer); };
        };

        const spotUrl = `wss://stream.binance.com:9443/stream?streams=${[
            `${symbol}@kline_${interval}`,
            `${symbol}@trade`,
            `${symbol}@depth20@100ms`,   // top-20 snapshot → visible Depth Engine
            `${symbol}@depth@100ms`,     // diff-depth → event-level liquidity log
        ].join('/')}`;

        const perpUrl = `wss://fstream.binance.com/stream?streams=${[
            `${symbol}@aggTrade`,
            `${symbol}@depth20@100ms`,
            `${symbol}@depth@100ms`,     // diff-depth → perp liquidity events
        ].join('/')}`;

        // Snapshot + sequence validation per venue.
        const spotSync = new BookSync({
            symbol,
            restUrl: 'https://api.binance.com/api/v3/depth',
            onChanges: (changes, seq, ts) => processDepthDiff({ changes, seq, ts, market: 'SPOT' }),
        });
        const perpSync = new BookSync({
            symbol,
            restUrl: 'https://fapi.binance.com/fapi/v1/depth',
            onChanges: (changes, seq, ts) => processDepthDiff({ changes, seq, ts, market: 'PERP' }),
        });
        syncs.SPOT = spotSync;
        syncs.PERP = perpSync;
        void spotSync.start();
        void perpSync.start();

        const stopSpot = openSocket(spotUrl, 'SPOT');
        const stopPerp = openSocket(perpUrl, 'PERP');

        return () => {
            stopSpot();
            stopPerp();
            spotSync.stop();
            perpSync.stop();
            if (wsRef.current) wsRef.current.close();
            if (perpWsRef.current) perpWsRef.current.close();
        };
    }, [config.interval, config.activeSymbol, connectionError, isLoading]);

    useEffect(() => {
        if (ai.lastScanTime === 0) return;
        const i = setInterval(() => {
            const elapsed = (Date.now() - ai.lastScanTime) / 1000;
            const remaining = Math.max(0, SCAN_COOLDOWN - elapsed);
            updateAiCooldown(Math.ceil(remaining));
        }, 1000);
        return () => clearInterval(i);
    }, [ai.lastScanTime]);

    return (
        <div className={`h-screen h-[100dvh] w-screen bg-transparent text-slate-200 font-sans overflow-hidden ${market.metrics.circuitBreakerTripped ? 'grayscale opacity-80' : ''}`}>
            <AnimatePresence mode='wait'>
                {!ui.hasEntered ? (
                    <motion.div key="landing" exit={{ opacity: 0, y: -50 }} className="absolute inset-0 z-50">
                        <LandingPage onEnter={() => setHasEntered(true)} />
                    </motion.div>
                ) : !authState.user && !ui.guest ? (
                    <motion.div key="auth" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-50">
                        <AuthOverlay />
                    </motion.div>
                ) : isLoading ? (
                    <motion.div key="loader" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#09090b]">
                        <Loader2 size={48} className="text-brand-accent animate-spin" />
                        <div className="mt-8 text-center px-4">
                            <h2 className="text-xl font-bold tracking-widest uppercase">SYNCHRONIZING CHRONOS</h2>
                            <p className="text-zinc-500 font-mono text-xs">Uplinking to Data Grids...</p>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div key="app" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} className="flex h-full w-full">
                        <NavBar activeTab={ui.activeTab} setActiveTab={setActiveTab} />
                        <AdminControl />
                        <AlertEngine />
                        <div className="flex-1 flex flex-col h-full overflow-hidden relative">
                            <Header />
                            <main className="flex-1 overflow-hidden p-0 lg:p-4 lg:pl-0 relative">
                                <Suspense fallback={
                                    <div className="flex h-full w-full items-center justify-center">
                                        <Loader2 size={30} className="animate-spin text-brand-accent" />
                                    </div>
                                }>
                                {!tabAllowed ? (
                                    <div className="relative flex h-full items-center justify-center overflow-y-auto p-6">
                                        <div className="pointer-events-none absolute inset-0 select-none p-6 opacity-20 blur-[6px]">
                                            <div className="grid h-full grid-cols-12 gap-3">
                                                <div className="col-span-9 grid grid-rows-3 gap-3">
                                                    <div className="rounded-lg border border-white/5 bg-white/[0.05]" />
                                                    <div className="rounded-lg border border-white/5 bg-white/[0.04]" />
                                                    <div className="rounded-lg border border-white/5 bg-white/[0.03]" />
                                                </div>
                                                <div className="col-span-3 rounded-lg border border-white/5 bg-white/[0.04]" />
                                            </div>
                                        </div>
                                        <div className="premium-card relative z-10 w-full max-w-md p-6 text-center">
                                            <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[9px]">
                                                <span className="rounded bg-white/5 px-2 py-0.5 text-slate-300">
                                                    {market.metrics.pair} ${market.metrics.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                                </span>
                                                <span className={`rounded px-2 py-0.5 ${market.metrics.change >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                                                    {market.metrics.change >= 0 ? '+' : ''}{market.metrics.change.toFixed(2)}%
                                                </span>
                                                <span className="rounded bg-brand-accent/10 px-2 py-0.5 text-brand-accent">live feed</span>
                                            </div>
                                            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent">
                                                <Lock size={22} />
                                            </div>
                                            <div className="mb-1 text-[9px] font-black uppercase tracking-[0.2em] text-brand-accent">
                                                {isStarterTab(ui.activeTab) ? 'Starter desk' : 'Pro desk'}
                                            </div>
                                            <h2 className="text-lg font-bold text-white">
                                                {isAdminOnlyTab(ui.activeTab) ? 'Admin only' : lockedInfo.label}
                                            </h2>
                                            <p className="mt-2 text-xs leading-relaxed text-slate-400">
                                                {isAdminOnlyTab(ui.activeTab)
                                                    ? 'This workspace is restricted to administrator accounts.'
                                                    : lockedInfo.blurb}
                                            </p>

                                            {!isAdminOnlyTab(ui.activeTab) && (
                                                <>
                                                    <ul className="mx-auto mt-4 max-w-xs space-y-1.5 text-left">
                                                        {lockedInfo.bullets.map(b => (
                                                            <li key={b} className="flex items-start gap-2 text-[11px] text-slate-300">
                                                                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-accent" />
                                                                {b}
                                                            </li>
                                                        ))}
                                                    </ul>

                                                    {PAYWALL_ENABLED && !authState.trialUsed && (
                                                        <button
                                                            onClick={() => startTrial(15)}
                                                            className="mt-5 w-full rounded-lg border border-brand-accent/40 bg-brand-accent/10 py-2.5 text-xs font-bold text-brand-accent hover:bg-brand-accent/20"
                                                        >
                                                            Try this desk free for 15 minutes
                                                        </button>
                                                    )}
                                                    {PAYWALL_ENABLED && authState.trialUsed && (
                                                        <p className="mt-4 font-mono text-[10px] text-slate-600">
                                                            Demo trial used — upgrade for permanent access.
                                                        </p>
                                                    )}

                                                    <button
                                                        onClick={() => window.dispatchEvent(new CustomEvent('qd-upgrade', {
                                                            detail: { tier: isStarterTab(ui.activeTab) ? 'starter' : 'pro', source: 'locked-desk' },
                                                        }))}
                                                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-accent px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-accent/90"
                                                    >
                                                        <Sparkles size={14} /> Unlock with {isStarterTab(ui.activeTab) ? 'Starter' : 'Pro'}
                                                    </button>
                                                    <button
                                                        onClick={() => setActiveTab('pricing')}
                                                        className="mt-2 text-[10px] text-slate-500 hover:text-slate-300"
                                                    >
                                                        Compare every plan
                                                    </button>
                                                    <button
                                                        onClick={() => setActiveTab('dashboard')}
                                                        className="mt-2 block w-full text-[10px] text-slate-600 hover:text-slate-300"
                                                    >
                                                        Back to the free desk
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                <>
                                {ui.activeTab === 'dashboard' && <DashboardView />}
                                {ui.activeTab === 'watchlist' && <WatchlistPage />}
                                {ui.activeTab === 'profile' && <ProfilePage />}
                                {ui.activeTab === 'markets' && <MarketsPage />}
                                {ui.activeTab === 'coins' && <CoinPage />}
                                {ui.activeTab === 'ai' && <AIWorkspace />}
                                {ui.activeTab === 'charting' && <ChartingView currentPeriod={currentPeriod} onPeriodChange={handlePeriodChange} />}
                                {ui.activeTab === 'depth' && <DepthPage />}
                                {ui.activeTab === 'bias' && <BiasMatrixView />}
                                {ui.activeTab === 'liquidity' && <LiquidityPage />}
                                {ui.activeTab === 'regime' && <RegimePage />}
                                {ui.activeTab === 'macro-strategy' && <MacroStrategyView />}
                                {ui.activeTab === 'macro' && <MacroView />}
                                {ui.activeTab === 'funding' && <DerivativesView />}
                                {ui.activeTab === 'positioning' && <PositioningPage />}
                                {ui.activeTab === 'screener' && <ScreenerPage />}
                                {ui.activeTab === 'liquidations' && <LiquidationPage />}
                                {ui.activeTab === 'liqmap' && <LiqMapPage />}
                                {ui.activeTab === 'whales' && <WhalesPage />}
                                {ui.activeTab === 'admin-users' && <AdminUsers />}
                                {ui.activeTab === 'newsletter' && <NewsletterAdmin />}
                                {ui.activeTab === 'order-flow' && <OrderFlowPage />}
                                {ui.activeTab === 'sentinel' && <SentinelEdgePage />}
                                {ui.activeTab === 'bot-control' && <AdminBotControl />}
                                {ui.activeTab === 'ai-tactical' && <AITacticalPage />}
                                {ui.activeTab === 'bot-mind' && <BotMindView />}
                                {ui.activeTab === 'settings' && <SettingsView />}
                                {ui.activeTab === 'analytics' && <AnalyticsView />}
                                {ui.activeTab === 'intel' && <IntelView />}
                                {ui.activeTab === 'guide' && <GuideView />}
                                {ui.activeTab === 'ulis' && <ULISView />}
                                {ui.activeTab === 'pricing' && <PricingPage />}
                                {ui.activeTab === 'contact' && <ContactPage />}
                                </>
                                )}
                                </Suspense>
                            </main>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            <BackendWakeGate />
            <TrialBanner />
            <PriceAlertWatcher />
            <CommandPalette />
            <UpgradeModal />
            {ui.hasEntered && <AIAssistant />}
            <Analytics />
            <ConsentBanner />
            <ToastContainer toasts={notifications} removeToast={removeNotification} />
        </div>
    );
};

export default App;
