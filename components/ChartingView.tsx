
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import PriceChart from './PriceChart';
import VolumeProfile from './VolumeProfile';
import PeriodSelector from './PeriodSelector';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Sparkles, Layers, Zap } from 'lucide-react';
import { useStore } from '../store';
import { PeriodType } from '../types';
import { runGroqAnalysis } from '../utils/groq';
import { summarizeBook, summarizeTape, summarizeTechnicals } from '../utils/aiMarketData';
import { cachedJson } from '../utils/cachedFetch';

const motion = m as any;

interface ChartingViewProps {
    currentPeriod?: PeriodType;
    onPeriodChange?: (period: PeriodType) => void;
}

const ChartingView: React.FC<ChartingViewProps> = ({ currentPeriod: propCurrentPeriod, onPeriodChange: propOnPeriodChange }) => {
  const { candles, signals, levels: marketLevels, metrics } = useStore(state => state.market);
  const { scanResult, isScanning, cooldownRemaining } = useStore(state => state.ai);
  const { interval, activeSymbol } = useStore(state => state.config);
  const { activePosition } = useStore(state => state.trading);
  const { liquidity, regime, aiTactical } = useStore(state => state);
  const botTrades = useStore(state => state.botTrades);
  const botSettings = useStore(state => state.botSettings);
  const bids = useStore(state => state.market.bids);
  const asks = useStore(state => state.market.asks);
  const recentTrades = useStore(state => state.market.recentTrades);
  
  // Local state if not provided by props (for standalone usage if needed)
  const [localPeriod, setLocalPeriod] = useState<PeriodType>('20-PERIOD');
  
  const currentPeriod = propCurrentPeriod || localPeriod;
  const onPeriodChange = propOnPeriodChange || setLocalPeriod;

  const { 
      setInterval: setChartInterval, 
      startAiScan, 
      completeAiScan, 
      addNotification 
  } = useStore();

  const [layers, setLayers] = useState({
    zScore: false,
    levels: true,
    signals: true,
    volumeProfile: false 
  });

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const toggleLayer = (key: keyof typeof layers) => {
    setLayers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const chartLevels = useMemo(() => {
      const currentPrice = metrics.price;
      if (!currentPrice) return [];

      const rangeFilter = (p: number) => Math.abs((p - currentPrice) / currentPrice) < 0.15;
      
      const supports = marketLevels
        .filter(l => l.type === 'SUPPORT' && rangeFilter(l.price))
        .sort((a, b) => b.price - a.price)
        .slice(0, 3);

      const resistances = marketLevels
        .filter(l => l.type === 'RESISTANCE' && rangeFilter(l.price))
        .sort((a, b) => a.price - b.price) 
        .slice(0, 3);

      const otherLevels = marketLevels.filter(l => l.type !== 'SUPPORT' && l.type !== 'RESISTANCE');

      const baseLevels = [...supports, ...resistances, ...otherLevels];
      
      if (activePosition && activePosition.isOpen) {
          baseLevels.push(
              { price: activePosition.entry, type: 'ENTRY', label: 'OPEN' },
              { price: activePosition.stop, type: 'STOP_LOSS', label: 'SL' },
              { price: activePosition.target, type: 'TAKE_PROFIT', label: 'TP' }
          );
      }

      if (aiTactical.probability > 60) {
          baseLevels.push(
              { price: aiTactical.entryLevel, type: 'TACTICAL_ENTRY', label: `PLAN (${aiTactical.probability}%)` },
              { price: aiTactical.stopLevel, type: 'TACTICAL_STOP', label: 'PLAN SL' },
              { price: aiTactical.exitLevel, type: 'TACTICAL_TARGET', label: 'PLAN TP' }
          );
      }

      return baseLevels;
  }, [marketLevels, activePosition, aiTactical, metrics.price]);

  const handleAiScan = useCallback(async () => {
      if (isScanning) return;
      if (cooldownRemaining > 0) {
          addNotification({ 
              id: Date.now().toString(), 
              type: 'warning', 
              title: 'Cooldown Active', 
              message: `System cooling down. Wait ${cooldownRemaining}s.` 
          });
          return;
      }

      startAiScan();
      
      try {
          const [depth, bookmap, liqmap] = await Promise.all([
              cachedJson<any>(`/depth?symbol=${activeSymbol}`, { ttlMs: 30000, timeoutMs: 20000 }).catch(() => null),
              cachedJson<any>(`/bookmap?symbol=${activeSymbol}&hours=6`, { ttlMs: 120000, timeoutMs: 30000 }).catch(() => null),
              cachedJson<any>(`/liqmap?symbol=${activeSymbol}&window=24h&zoom=14`, { ttlMs: 120000, timeoutMs: 30000 }).catch(() => null),
          ]);
          const result = await runGroqAnalysis({
              symbol: activeSymbol,
              price: metrics.price,
              change24h: metrics.change,
              regime: botSettings.currentRegime || 'UNKNOWN',
              zScore: botSettings.currentZScore || 0,
              bayesian: botSettings.currentBayes || 0.5,
              rsi: botSettings.currentRSI || 50,
              oiRegime: botSettings.priceOIRegime || 'UNKNOWN',
              oiDelta: botSettings.oiDelta5mPct || 0,
              oiRisk: botSettings.oiRiskLabel || 'UNKNOWN',
              signal: botSettings.lastSignal || 'WAIT',
              pnl: botSettings.globalSessionPnl || 0,
              atr: botSettings.currentATR || 0,
              book: summarizeBook(bids, asks, metrics.price),
              tape: summarizeTape(recentTrades),
              technicals: summarizeTechnicals(candles),
              depth: depth ? { aggregate: depth.aggregate, venues: depth.venues } : null,
              bookmap: bookmap ? {
                  latest: bookmap.latest,
                  walls: (bookmap.walls || []).slice(0, 10),
                  venues: (bookmap.venues || []).slice(0, 8),
                  snapshots: (bookmap.frames || []).length,
              } : null,
              liqmap: liqmap ? {
                  price: liqmap.price,
                  clusters: liqmap.clusters,
                  fuel: liqmap.fuel,
                  totals_24h: liqmap.totals_24h,
              } : null,
          });
          completeAiScan({
              verdict: result.verdict as any,
              confidence: result.confidence,
              entry_price: result.entry_price ?? undefined,
              stop_loss: result.stop_loss ?? undefined,
              take_profit: result.take_profit ?? undefined,
              risk_reward_ratio: result.risk_reward_ratio ?? undefined,
              support: result.support != null ? [result.support] : [],
              resistance: result.resistance != null ? [result.resistance] : [],
              analysis: result.analysis,
              decision_price: result.entry_price ?? 0,
          });
          addNotification({ 
              id: Date.now().toString(), 
              type: 'success', 
              title: 'Groq Analysis', 
              message: result.analysis.substring(0, 80) + '...' 
          });
      } catch (e: any) {
          console.error("Groq Analysis Failed", e);
          addNotification({ 
              id: Date.now().toString(), 
              type: 'error', 
              title: 'Analysis Failed', 
              message: e.message?.substring(0, 100) || 'Unknown error'
          });
      }
  }, [isScanning, cooldownRemaining, activeSymbol, metrics.price, metrics.change, botSettings, bids, asks, recentTrades, candles, startAiScan, completeAiScan, addNotification]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="h-full w-full flex flex-col p-0 pb-24 lg:p-2 lg:pb-0"
    >
      <div className="flex-1 w-full h-full relative overflow-hidden flex gap-2">
        
        <div className="flex-1 min-w-0 h-full fintech-card overflow-hidden relative z-10 border-x-0 lg:border-x border-t-0 lg:border-t rounded-none lg:rounded-xl">
             <PriceChart 
                data={candles} 
                signals={signals} 
                levels={chartLevels}
                aiScanResult={scanResult}
                liquidity={liquidity}
                regime={regime}
                botTrades={botTrades}
                botSettings={botSettings}
                onScan={handleAiScan}
                isScanning={isScanning || cooldownRemaining > 0}
                showZScore={layers.zScore}
                showLevels={layers.levels}
                showSignals={layers.signals}
                onToggleSidePanel={() => toggleLayer('volumeProfile')}
                isSidePanelOpen={layers.volumeProfile}
                interval={interval}
                onIntervalChange={setChartInterval}
                currentPeriod={currentPeriod} // Pass period type to chart
            >
                <div className="flex gap-1 bg-zinc-900/50 p-0.5 rounded-full border border-white/5 items-center overflow-x-auto scrollbar-hide max-w-full">
                    <button
                        onClick={() => toggleLayer('zScore')}
                        title={layers.zScore ? 'Hide AI bands' : 'Show AI bands'}
                        aria-label={layers.zScore ? 'Hide AI bands' : 'Show AI bands'}
                        aria-pressed={layers.zScore}
                        className={`
                            flex h-7 w-7 items-center justify-center rounded-full transition-all border
                            ${layers.zScore 
                                ? 'bg-brand-accent/20 text-brand-accent border-brand-accent/30 shadow-[0_0_10px_rgba(59,130,246,0.2)]' 
                                : 'bg-transparent text-slate-500 border-transparent hover:bg-white/5 hover:text-slate-300'}
                        `}
                    >
                        <Sparkles size={12} />
                    </button>
                    
                    <button
                        onClick={() => toggleLayer('levels')}
                        title={layers.levels ? 'Hide levels' : 'Show levels'}
                        aria-label={layers.levels ? 'Hide levels' : 'Show levels'}
                        aria-pressed={layers.levels}
                        className={`
                            flex h-7 w-7 items-center justify-center rounded-full transition-all border
                            ${layers.levels 
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.2)]' 
                                : 'bg-transparent text-slate-500 border-transparent hover:bg-white/5 hover:text-slate-300'}
                        `}
                    >
                        <Layers size={12} />
                    </button>

                    <button
                        onClick={() => toggleLayer('signals')}
                        title={layers.signals ? 'Hide signals' : 'Show signals'}
                        aria-label={layers.signals ? 'Hide signals' : 'Show signals'}
                        aria-pressed={layers.signals}
                        className={`
                            flex h-7 w-7 items-center justify-center rounded-full transition-all border
                            ${layers.signals 
                                ? 'bg-amber-500/20 text-amber-400 border-amber-500/30 shadow-[0_0_10px_rgba(245,158,11,0.2)]' 
                                : 'bg-transparent text-slate-500 border-transparent hover:bg-white/5 hover:text-slate-300'}
                        `}
                    >
                        <Zap size={12} />
                    </button>

                    {/* Separator */}
                    <div className="w-px h-4 bg-white/10 mx-1"></div>

                    {/* Period Selector Component */}
                    <PeriodSelector currentPeriod={currentPeriod} onPeriodChange={onPeriodChange} />
                </div>
            </PriceChart>
        </div>

        <AnimatePresence>
            {layers.volumeProfile && (
                <motion.div 
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: isMobile ? "200px" : "280px", opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    style={{ maxWidth: '60vw' }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    className="h-full shrink-0 absolute right-0 top-0 bottom-0 z-20 md:static bg-[#09090b] md:bg-transparent shadow-2xl md:shadow-none border-l border-white/10 md:border-none"
                >
                     <VolumeProfile data={candles} />
                </motion.div>
            )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default ChartingView;
