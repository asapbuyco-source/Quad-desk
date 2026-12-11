import { getJson } from './api';
import { summarizeTechnicals } from '../utils/aiMarketData';

/**
 * Compact live snapshot for the mobile assistant. Same sources as the web
 * terminal, trimmed so a mobile answer stays fast.
 */
export async function buildAIContext(symbol: string): Promise<string> {
  const sym = (symbol || 'BTCUSDT').toUpperCase();
  const base = sym.replace('USDT', '').replace('/USDT', '');
  const [fut, pos, fund, heat, news, macro, fx, liq, rsi, alt, whales, live, cvd, flow, opt, depth, hist, bookmap, liqmap, liqModel, heatmap] =
    await Promise.all([
      getJson<any>(`/coin-futures?symbol=${sym}`, { ttlMs: 45000, timeoutMs: 15000 }).catch(() => null),
      getJson<any>(`/positioning?symbol=${sym}&period=1h&limit=24`, { ttlMs: 45000, timeoutMs: 15000 }).catch(() => null),
      getJson<any>(`/funding-history?symbol=${sym}&limit=21`, { ttlMs: 90000, timeoutMs: 15000 }).catch(() => null),
      getJson<any>('/funding-heatmap', { ttlMs: 120000, timeoutMs: 15000 }).catch(() => null),
      getJson<any>(`/headlines?symbol=${sym}`, { ttlMs: 240000, timeoutMs: 12000 }).catch(() => null),
      getJson<any>('/macro', { ttlMs: 600000, timeoutMs: 15000 }).catch(() => null),
      getJson<any>('/fx', { ttlMs: 600000, timeoutMs: 12000 }).catch(() => null),
      getJson<any>('/liquidations?minutes=1440&limit=3', { ttlMs: 90000, timeoutMs: 15000 }).catch(() => null),
      getJson<any>('/rsi-screener?universe=20', { ttlMs: 240000, timeoutMs: 18000 }).catch(() => null),
      getJson<any>('/altseason?days=30', { ttlMs: 240000, timeoutMs: 18000 }).catch(() => null),
      getJson<any>('/whales?limit=4', { ttlMs: 300000, timeoutMs: 18000 }).catch(() => null),
      getJson<any>(`/live-market?symbol=${sym}`, { ttlMs: 12000, timeoutMs: 12000 }).catch(() => null),
      getJson<any>(`/cvd?symbol=${sym}&interval=5m&limit=96`, { ttlMs: 25000, timeoutMs: 15000 }).catch(() => null),
      getJson<any>(`/order-flow?symbol=${sym}`, { ttlMs: 25000, timeoutMs: 15000 }).catch(() => null),
      (base === 'BTC' || base === 'ETH')
        ? getJson<any>(`/options?currency=${base}`, { ttlMs: 120000, timeoutMs: 18000 }).catch(() => null)
        : Promise.resolve(null),
      getJson<any>(`/depth?symbol=${sym}`, { ttlMs: 8000, timeoutMs: 12000 }).catch(() => null),
      getJson<any>(`/history?symbol=${sym}&interval=1h&limit=120`, { ttlMs: 60000, timeoutMs: 15000 }).catch(() => null),
      getJson<any>(`/bookmap?symbol=${sym}&hours=6`, { ttlMs: 120000, timeoutMs: 30000 }).catch(() => null),
      getJson<any>(`/liqmap?symbol=${sym}&window=24h&zoom=14`, { ttlMs: 120000, timeoutMs: 30000 }).catch(() => null),
      getJson<any>(`/liq-model?symbol=${sym}`, { ttlMs: 60000, timeoutMs: 20000 }).catch(() => null),
      getJson<any>('/heatmap', { ttlMs: 120000, timeoutMs: 20000 }).catch(() => null),
    ]);

  const rsiRows = rsi?.rows || [];
  return JSON.stringify({
    app: {
      name: 'Quant Desk AI',
      boards: 'AI chat, live cross-venue market, depth, bookmap, liqmap, liquidations, CVD, order flow, funding, positioning, whales, RSI, macro, plans',
      free: 'AI 5 questions/day, live market snapshot',
      ai_pro: 'AI 100 questions/day, macro trends, CVD and cross-venue context',
      desk_pro: 'full web terminal plus AI 200/day',
      disclaimer: 'data only, not investment advice',
    },
    current: { symbol: sym },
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
    funding_extremes: heat ? {
      highest: (heat.highest || []).slice(0, 2),
      lowest: (heat.lowest || []).slice(0, 2),
      count: heat.count,
    } : null,
    news: news?.articles ? news.articles.slice(0, 3).map((a: any) => ({
      title: a.title, source: a.source, published: a.published_at, sentiment: a.sentiment,
    })) : null,
    macro: macro?.series ? Object.fromEntries(Object.entries(macro.series).map(([k, v]: any) => [k, {
      value: v.value,
      change_1m: v.change_1m,
      change_3m: v.change_3m,
      change_1m_pct: v.change_1m_pct,
      trend: v.trend,
      trend_3m: v.trend_3m,
      yoy_pct: v.yoy_pct,
      date: v.date,
      history: (v.history || []).slice(0, 2),
    }])) : null,
    macro_curve: macro?.curve ?? null,
    macro_summary: macro?.summary ?? null,
    fx: fx?.rates ? { base: fx.base, date: fx.date, rates: fx.rates } : null,
    liquidations_24h: liq ? { totals: liq.totals, largest: (liq.largest || []).slice(0, 2) } : null,
    rsi_screener: rsiRows.length ? {
      count: rsiRows.length,
      overbought: rsiRows.filter((r: any) => (r.rsi_avg || 0) >= 70).slice(0, 2),
      oversold: rsiRows.filter((r: any) => (r.rsi_avg || 100) <= 30).slice(0, 2),
    } : null,
    altseason: alt ? { index: alt.index, label: alt.label, beating: alt.beating, count: alt.count } : null,
    whales: whales?.whales ? whales.whales.slice(0, 3).map((w: any) => ({
      account_value: w.account_value, long_usd: w.long_usd, short_usd: w.short_usd, position_count: w.position_count,
    })) : null,
    live_market: live ? {
      as_of: live.as_of,
      cross: live.cross,
      venues: Object.fromEntries(Object.entries(live.venues || {}).map(([k, v]: any) => [k, {
        price: v.price, bid: v.bid, ask: v.ask, funding_rate: v.funding_rate,
        oi_usd: v.oi_usd, volume_24h: v.volume_24h, error: v.error,
      }])),
    } : null,
    order_book: depth ? {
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
    technicals_1h: (hist as any[])?.length ? summarizeTechnicals(hist as any[]) : null,
    cvd: cvd ? {
      as_of: cvd.as_of, interval: cvd.interval, summary: cvd.summary, venues: cvd.venues,
      recent: (cvd.series || []).slice(-4).map((s: any) => ({
        t: s.t, close: s.close, delta_usd: s.delta_usd, cvd_usd: s.cvd_usd,
      })),
    } : null,
    order_flow: flow ? {
      intervals: flow.intervals,
      perp_approx: flow.perp?.approx ?? false,
    } : null,
    options: opt ? {
      dvol: opt.dvol, dvol_percentile_1y: opt.dvol_percentile_1y, rv_30d: opt.rv_30d,
      put_call_ratio: opt.put_call_ratio, max_pain: opt.max_pain, total_oi_usd: opt.total_oi_usd,
    } : null,
  });
}
