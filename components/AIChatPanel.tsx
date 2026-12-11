import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Send, Sparkles, Loader2 } from 'lucide-react';
import { useStore } from '../store';
import { isAdminEmail, AI_DAILY_LIMIT } from '../utils/entitlements';
import { cachedJson } from '../utils/cachedFetch';
import { runAssistant, AssistantMessage } from '../utils/groq';
import { summarizeBook, summarizeTape, summarizeTechnicals } from '../utils/aiMarketData';
import { trackEvent } from '../utils/track';

const USAGE_KEY = 'qd.ai.usage.v1';

const readUsage = (): { day: string; count: number } => {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const raw = JSON.parse(localStorage.getItem(USAGE_KEY) || '{}');
    return raw.day === day ? { day, count: Number(raw.count) || 0 } : { day, count: 0 };
  } catch { return { day, count: 0 }; }
};

const cleanAnswer = (text: string): string => text
  .replace(/\*\*(.*?)\*\*/gs, '$1')
  .replace(/__(.*?)__/gs, '$1')
  .replace(/`{1,3}([^`]*)`{1,3}/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/^\s*[-*]\s+/gm, '• ')
  .replace(/\*/g, '')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

const AIChatPanel: React.FC = () => {
  const metrics = useStore(s => s.market.metrics);
  const activeSymbol = useStore(s => s.config.activeSymbol);
  const activeTab = useStore(s => s.ui.activeTab);
  const watchlist = useStore(s => s.watchlist);
  const priceAlerts = useStore(s => s.priceAlerts);
  const plan = useStore(s => s.auth.plan);
  const admin = isAdminEmail(useStore(s => s.auth.user?.email));
  const setActiveTab = useStore(s => s.setActiveTab);

  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([{
    role: 'assistant',
    content: 'Ask me about this chart, the current board or the market. I read the same recorded feeds as the terminal and will say when data is missing.',
  }]);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState(readUsage);
  const listRef = useRef<HTMLDivElement>(null);

  const limit = admin ? Infinity : AI_DAILY_LIMIT[plan];
  const left = Math.max(0, limit - usage.count);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  const context = async (): Promise<string> => {
    const sym = activeSymbol || 'BTCUSDT';
    const base = sym.replace('USDT', '');
    const s = useStore.getState();
    const [fut, pos, fund, opt, news, macro, fx, heat, oi, alt, whales, liq, rsi, live, cvd, flow, depth, bookmap, liqmap, liqModel, heatmap] = await Promise.all([
      cachedJson<any>(`/coin-futures?symbol=${sym}`, { ttlMs: 60000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>(`/positioning?symbol=${sym}&period=1h&limit=24`, { ttlMs: 60000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>(`/funding-history?symbol=${sym}&limit=21`, { ttlMs: 120000, timeoutMs: 20000 }).catch(() => null),
      (base === 'BTC' || base === 'ETH')
        ? cachedJson<any>(`/options?currency=${base}`, { ttlMs: 120000, timeoutMs: 20000 }).catch(() => null)
        : Promise.resolve(null),
      cachedJson<any>(`/headlines?symbol=${sym}`, { ttlMs: 300000, timeoutMs: 15000 }).catch(() => null),
      cachedJson<any>('/macro', { ttlMs: 600000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>('/fx', { ttlMs: 600000, timeoutMs: 15000 }).catch(() => null),
      cachedJson<any>('/funding-heatmap', { ttlMs: 180000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>('/oi-leaderboard?window=24h&limit=5', { ttlMs: 180000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>('/altseason?days=30', { ttlMs: 300000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>('/whales?limit=4', { ttlMs: 600000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>('/liquidations?minutes=1440&limit=3', { ttlMs: 120000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>('/rsi-screener?universe=20', { ttlMs: 300000, timeoutMs: 25000 }).catch(() => null),
      cachedJson<any>(`/live-market?symbol=${sym}`, { ttlMs: 15000, timeoutMs: 15000 }).catch(() => null),
      cachedJson<any>(`/cvd?symbol=${sym}&interval=5m&limit=96`, { ttlMs: 30000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>(`/order-flow?symbol=${sym}`, { ttlMs: 30000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>(`/depth?symbol=${sym}`, { ttlMs: 30000, timeoutMs: 25000 }).catch(() => null),
      cachedJson<any>(`/bookmap?symbol=${sym}&hours=6`, { ttlMs: 120000, timeoutMs: 30000 }).catch(() => null),
      cachedJson<any>(`/liqmap?symbol=${sym}&window=24h&zoom=14`, { ttlMs: 120000, timeoutMs: 30000 }).catch(() => null),
      cachedJson<any>(`/liq-model?symbol=${sym}`, { ttlMs: 60000, timeoutMs: 20000 }).catch(() => null),
      cachedJson<any>('/heatmap', { ttlMs: 120000, timeoutMs: 20000 }).catch(() => null),
    ]);
    const rsiRows = rsi?.rows || [];
    const tf = (t: any) => (t ? { bias: t.bias, spark: (t.sparkline || []).slice(-5) } : null);
    const liqEvents = (s.liquidityEvents || []).slice(0, 100).reduce(
      (acc: any, e: any) => {
        const usd = Math.abs((e.after || 0) - (e.before || 0)) * (e.price || 0);
        const key = (e.kind || 'OTHER').toLowerCase();
        acc[key] = Math.round((acc[key] || 0) + usd);
        return acc;
      },
      {},
    );
    return JSON.stringify({
      app: {
        boards: 'Desk, AI Workspace, Chart, Coin Explorer, Markets, Positioning, RSI Screener, Liquidations, LiqMap, Whales, Funding & OI, Order Flow, Depth (live depth + BookMap heatmap), Liquidity, Bias, Regime, Macro, Intel, Analytics, Pricing, Settings',
        free: 'prices, chart, funding, positioning, RSI, liquidations, macro, news, watchlist, 3 alerts, AI 5/day',
        starter: '$9/mo: order flow, whales, depth, unlimited alerts, AI 50/day',
        pro: '$24/mo: liquidity, bias, regime, sentinel, ULIS, analytics, AI scans, AI 100/day',
        team: '$79/mo: Pro plus API access, team seats, priority support, AI 200/day',
        disclaimer: 'data only, not investment advice',
      },
      current: {
        tab: activeTab, symbol: sym, price: metrics.price, change24h: metrics.change,
        watchlist, activeAlerts: priceAlerts.filter(a => !a.triggeredAt).length,
        alert_levels: priceAlerts.filter(a => !a.triggeredAt).slice(0, 5).map(a => ({ symbol: a.symbol, direction: a.direction, price: a.price })),
      },
      order_book: summarizeBook(s.market.bids, s.market.asks, s.market.metrics.price),
      cross_venue_order_book: depth ? {
        as_of: depth.as_of,
        aggregate: depth.aggregate,
        venues: Object.fromEntries(Object.entries(depth.venues || {}).map(([k, v]: any) => [k, v?.error
          ? { error: v.error }
          : {
              best_bid: v.best_bid, best_ask: v.best_ask, spread_bps: v.spread_bps,
              imbalance_pct: v.imbalance_pct, bid_usd_top10: v.bid_usd_top10, ask_usd_top10: v.ask_usd_top10,
              bid_wall: (v.bid_walls || [])[0] || null, ask_wall: (v.ask_walls || [])[0] || null,
            }])),
      } : null,
      bookmap: bookmap ? {
        as_of: bookmap.as_of,
        source: bookmap.source,
        snapshots: (bookmap.frames || []).length,
        collecting_since: bookmap.collecting_since,
        latest: bookmap.latest,
        walls: (bookmap.walls || []).slice(0, 4).map((w: any) => ({
          side: w.side, price: w.price, distance_pct: w.distance_pct, usd: w.usd,
          venues: (w.venues || []).slice(0, 3),
        })),
        venues: (bookmap.venues || []).slice(0, 4).map((v: any) => ({
          id: v.id, mid: v.mid, bids_2pct: v.bids_2pct, asks_2pct: v.asks_2pct,
          reach_bid_pct: v.reach_bid_pct, reach_ask_pct: v.reach_ask_pct,
          ok: v.ok, error: v.ok ? undefined : v.error,
        })),
      } : null,
      liqmap: liqmap ? {
        as_of: liqmap.as_of,
        price: liqmap.price,
        oi_usd: liqmap.oi_usd,
        long_share: liqmap.long_share,
        snapshots: (liqmap.frames || []).length,
        clusters: liqmap.clusters,
        fuel: liqmap.fuel,
        totals_24h: liqmap.totals_24h,
        largest_prints: [...(liqmap.prints || [])].sort((a: any, b: any) => (b.n || 0) - (a.n || 0)).slice(0, 3),
      } : null,
      liq_model: liqModel ? {
        price: liqModel.price,
        oi_usd: liqModel.oi_usd,
        long_share: liqModel.long_share,
        levels: (liqModel.levels || []).slice(0, 6),
      } : null,
      cross_asset_stretch: Array.isArray(heatmap)
        ? heatmap.map((h: any) => ({ pair: h.pair, z_score: h.zScore, price: h.price }))
        : null,
      tape: summarizeTape(s.market.recentTrades),
      technicals: s.market.candles.length
        ? { interval: s.config.interval, ...(summarizeTechnicals(s.market.candles) || {}) }
        : null,
      microstructure: {
        ofi: s.market.metrics.ofi,
        vpin_toxicity: s.market.metrics.toxicity,
        institutional_cvd: s.market.metrics.institutionalCVD,
        retail_long_pct: s.market.metrics.retailSentiment,
        z_score: s.market.metrics.zScore,
        bayesian_posterior: s.market.metrics.bayesianPosterior,
        skewness: s.market.metrics.skewness,
        kurtosis: s.market.metrics.kurtosis,
        regime: s.market.metrics.regime,
        cvd_context: s.market.metrics.cvdContext,
        session: s.market.metrics.session,
        safety: s.market.metrics.safetyStatus,
        cofi: s.cofi,
      },
      market_regime: {
        type: s.regime.regimeType, trend: s.regime.trendDirection, atr: s.regime.atr,
        range: s.regime.rangeSize, volatility_percentile: s.regime.volatilityPercentile,
      },
      bias_matrix: {
        daily: tf(s.biasMatrix.daily), h4: tf(s.biasMatrix.h4),
        h1: tf(s.biasMatrix.h1), m5: tf(s.biasMatrix.m5),
      },
      ai_tactical: {
        probability: s.aiTactical.probability, scenario: s.aiTactical.scenario,
        entry: s.aiTactical.entryLevel, exit: s.aiTactical.exitLevel, stop: s.aiTactical.stopLevel,
      },
      liquidity_structure: {
        sweep_count: s.liquidity.sweeps.length,
        last_sweeps: s.liquidity.sweeps.slice(-3).map((x: any) => ({ side: x.side, price: x.price })),
        bos_count: s.liquidity.bos.length,
        last_bos: s.liquidity.bos.slice(-3).map((x: any) => ({ direction: x.direction, price: x.price })),
        fvg_count: s.liquidity.fvg.length,
        last_fvg: s.liquidity.fvg.slice(-3).map((x: any) => ({ direction: x.direction, start: x.startPrice, end: x.endPrice, resolved: x.resolved })),
        book_events_usd_100: liqEvents,
      },
      futures: fut ? {
        price: fut.price, basis_pct: fut.basis_pct, funding_rate: fut.funding_rate,
        oi_usd: fut.oi_usd, oi_change_24h: fut.oi_change_24h, volume_24h: fut.volume_24h,
        long_short: fut.long_short, taker_ratio: fut.taker_ratio, liq_24h: fut.liq_24h,
      } : null,
      positioning: pos?.series ? {
        retail: pos.series.global_accounts?.latest,
        top_accounts: pos.series.top_accounts?.latest,
        top_positions: pos.series.top_positions?.latest,
        taker: pos.series.taker?.latest,
        as_of: pos.as_of,
      } : null,
      funding: fund ? { latest: fund.latest, accumulated_pct: fund.accumulated_pct, settlements: fund.settlements } : null,
      options: opt ? {
        dvol: opt.dvol, dvol_percentile_1y: opt.dvol_percentile_1y, rv_30d: opt.rv_30d,
        put_call_ratio: opt.put_call_ratio, max_pain: opt.max_pain, total_oi_usd: opt.total_oi_usd,
        expiries: (opt.expiries || []).slice(0, 3),
      } : null,
      news: news?.articles ? news.articles.slice(0, 3).map((a: any) => ({ title: a.title, source: a.source, published: a.published_at, sentiment: a.sentiment })) : null,
      macro: macro?.series ? Object.fromEntries(Object.entries(macro.series).map(([k, v]: any) => [k, {
        value: v.value,
        change: v.change,
        change_1m: v.change_1m,
        change_3m: v.change_3m,
        change_1m_pct: v.change_1m_pct,
        change_3m_pct: v.change_3m_pct,
        trend: v.trend,
        trend_3m: v.trend_3m,
        date: v.date,
        yoy_pct: v.yoy_pct,
        history: (v.history || []).slice(0, 2),
      }])) : null,
      macro_curve: macro?.curve ?? null,
      macro_summary: macro?.summary ?? null,
      fx: fx?.rates ? { base: fx.base, date: fx.date, rates: Object.fromEntries(Object.entries(fx.rates).filter(([k]) => ['EUR', 'GBP', 'JPY', 'CNY', 'NOK'].includes(k))) } : null,
      funding_extremes: heat ? { highest: (heat.highest || []).slice(0, 2), lowest: (heat.lowest || []).slice(0, 2), count: heat.count } : null,
      oi_leaderboard: oi?.rows ? oi.rows.slice(0, 3) : null,
      altseason: alt ? { index: alt.index, label: alt.label, beating: alt.beating, count: alt.count, top: (alt.alts || []).slice(0, 2) } : null,
      whales: whales?.whales ? whales.whales.slice(0, 3).map((w: any) => ({ account_value: w.account_value, long_usd: w.long_usd, short_usd: w.short_usd, position_count: w.position_count })) : null,
      liquidations_24h: liq ? { totals: liq.totals, largest: (liq.largest || []).slice(0, 2) } : null,
      rsi_screener: rsiRows.length ? {
        count: rsiRows.length,
        overbought: rsiRows.filter((r: any) => (r.rsi_avg || 0) >= 70).slice(0, 2),
        oversold: rsiRows.filter((r: any) => (r.rsi_avg || 100) <= 30).slice(0, 2),
      } : null,
      live_market: live ? {
        as_of: live.as_of,
        cross: live.cross,
        venues: Object.fromEntries(Object.entries(live.venues || {}).map(([k, v]: any) => [k, {
          price: v.price, bid: v.bid, ask: v.ask, funding_rate: v.funding_rate,
          oi_usd: v.oi_usd, volume_24h: v.volume_24h, error: v.error,
        }])),
      } : null,
      cvd: cvd ? {
        as_of: cvd.as_of,
        interval: cvd.interval,
        summary: cvd.summary,
        venues: cvd.venues,
        recent: (cvd.series || []).slice(-4).map((s: any) => ({
          t: s.t, close: s.close, delta_usd: s.delta_usd, cvd_usd: s.cvd_usd,
        })),
      } : null,
      order_flow: flow ? {
        intervals: flow.intervals,
        perp_approx: flow.perp?.approx ?? false,
      } : null,
    });
  };

  const send = async (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    if (left <= 0) { setError('Daily AI limit reached. Upgrade for more requests.'); return; }
    setError(null);
    setBusy(true);
    setInput('');
    const next = [...messages, { role: 'user' as const, content: q }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    try {
      const answer = await runAssistant(next, await context(), (delta) => {
        setMessages(m => {
          const last = m[m.length - 1];
          if (last?.role !== 'assistant') return m;
          return [...m.slice(0, -1), { ...last, content: last.content + delta }];
        });
      });
      trackEvent('ai_question', { plan, tab: activeTab, symbol: activeSymbol || 'BTCUSDT' });
      setMessages(m => {
        const last = m[m.length - 1];
        if (last?.role !== 'assistant') return m;
        return [...m.slice(0, -1), { role: 'assistant', content: cleanAnswer(answer) }];
      });
      const u = { day: usage.day, count: usage.count + 1 };
      setUsage(u);
      try { localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch { /* ignore */ }
    } catch (e: any) {
      setMessages(m => {
        const last = m[m.length - 1];
        return last?.role === 'assistant' && !last.content ? m.slice(0, -1) : m;
      });
      setError(e?.message || 'AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  // Warm the data cache when the AI workspace opens so the first answer is fast.
  useEffect(() => {
    context().catch(() => { /* best-effort */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSymbol, activeTab]);

  const suggestions = useMemo(() => [
    `Read this ${activeSymbol.replace('USDT', '')} chart`,
    'Where are liquidations clustered?',
    'What does funding say right now?',
    'Which Pro boards should I use?',
  ], [activeSymbol]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-white/5 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-accent/15 text-brand-accent"><Sparkles size={14} /></span>
          <div>
            <div className="text-[12px] font-bold text-white">Desk AI</div>
            <div className="font-mono text-[9px] text-slate-500">{admin ? 'admin · unlimited' : `${left}/${limit} left today`}</div>
          </div>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-slate-500">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> live data
        </span>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {messages.map((m, i) => (
          <div key={i} className={`rounded-lg px-3 py-2 text-[12px] leading-relaxed ${m.role === 'user' ? 'ml-6 bg-brand-accent/15 text-slate-100' : 'mr-2 bg-white/[0.04] text-slate-300'}`}>
            <div className="whitespace-pre-wrap">{m.content}</div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 px-2 text-[11px] text-slate-500"><Loader2 size={12} className="animate-spin" /> reading live data…</div>}
        {error && <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">{error}</div>}
      </div>

      {messages.length <= 1 && (
        <div className="flex flex-wrap gap-1.5 px-3 pb-2">
          {suggestions.map(s => (
            <button key={s} onClick={() => send(s)} className="rounded-full border border-white/10 px-2 py-1 text-[9px] text-slate-400 hover:bg-white/5 hover:text-slate-200">{s}</button>
          ))}
        </div>
      )}

      <div className="border-t border-white/5 p-2">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            maxLength={1200}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            rows={1}
            placeholder={left > 0 ? 'Ask about the chart, app or market…' : 'Daily limit reached'}
            disabled={left <= 0}
            className="max-h-28 flex-1 resize-none rounded-lg border border-white/10 bg-black/40 px-2.5 py-2 text-[12px] text-slate-200 outline-none focus:border-brand-accent/50 disabled:opacity-60"
          />
          <button onClick={() => send()} disabled={busy || !input.trim() || left <= 0}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-accent text-white hover:bg-brand-accent/90 disabled:opacity-40">
            <Send size={14} />
          </button>
        </div>
        <div className="mt-1 flex items-center justify-between font-mono text-[8px] text-slate-600">
          <span>Recorded data · not investment advice</span>
          {plan === 'free' && !admin && left <= 0 && (
            <button onClick={() => setActiveTab('pricing')} className="text-brand-accent hover:underline">Upgrade</button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AIChatPanel;
