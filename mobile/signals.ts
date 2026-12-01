import { getJson } from './api';

export type Direction = 'up' | 'down' | 'flat';

export interface SignalItem {
  id: string;
  label: string;
  value: string;
  detail: string;
  direction: Direction;
  contribution: number;
  weight: string;
}

export interface SignalBundle {
  score: number;
  up: number;
  down: number;
  items: SignalItem[];
  asOf: string;
  price: number;
  funding: any;
  positioning: any;
  liquidations: any;
  cvd: any;
  flow: any;
  futures: any;
  intel: any;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const money = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
};

export async function loadSignals(symbol: string): Promise<SignalBundle> {
  const sym = (symbol || 'BTCUSDT').toUpperCase();
  const [cvd, flow, funding, positioning, liquidations, futures, intel] = await Promise.all([
    getJson<any>(`/cvd?symbol=${sym}&interval=5m&limit=96`, { ttlMs: 25000, timeoutMs: 18000 }).catch(() => null),
    getJson<any>(`/order-flow?symbol=${sym}`, { ttlMs: 25000, timeoutMs: 18000 }).catch(() => null),
    getJson<any>(`/funding-history?symbol=${sym}&limit=21`, { ttlMs: 90000, timeoutMs: 18000 }).catch(() => null),
    getJson<any>(`/positioning?symbol=${sym}&period=1h&limit=24`, { ttlMs: 45000, timeoutMs: 18000 }).catch(() => null),
    getJson<any>(`/liquidations?symbol=${sym}&minutes=1440&limit=20`, { ttlMs: 30000, timeoutMs: 22000 }).catch(() => null),
    getJson<any>(`/coin-futures?symbol=${sym}`, { ttlMs: 30000, timeoutMs: 18000 }).catch(() => null),
    getJson<any>(`/market-intelligence?symbol=${sym}`, { ttlMs: 120000, timeoutMs: 18000 }).catch(() => null),
  ]);

  const price = Number(futures?.price || cvd?.series?.[cvd.series.length - 1]?.close || 0);

  const cvdSummary = cvd?.summary || {};
  const cvdDelta = Number(cvdSummary.delta_usd || 0);
  const cvdCumulative = Number(cvdSummary.cvd_usd || 0);
  const cvdBuyRatio = Number(cvdSummary.buy_ratio ?? 0.5);
  const cvdRatio = clamp((cvdBuyRatio - 0.5) * 2, -1, 1);
  const divergence = String(cvdSummary.divergence || 'neutral');

  const perp = flow?.perp?.intervals?.['5m'] || flow?.perp?.intervals?.['15m'] || null;
  const flowNet = Number(perp?.net || 0);
  const flowNotional = Number(perp?.notional_usd || 0);
  const flowRatio = flowNotional > 0 ? clamp(flowNet * price / flowNotional, -1, 1) : 0;

  const fundRate = Number(funding?.latest?.rate ?? futures?.funding_rate ?? 0);
  const annualized = fundRate * 3 * 365 * 100;
  const fundPressure = clamp(annualized / 50, -1, 1);

  const longShare = Number(
    positioning?.series?.global_accounts?.latest?.long ??
    (futures?.long_short ? Number(futures.long_short) / (1 + Number(futures.long_short)) : 0.5),
  );
  const positioningPressure = clamp((longShare - 0.5) * 4, -1, 1);

  const longLiq = Number(liquidations?.totals?.long_usd || 0);
  const shortLiq = Number(liquidations?.totals?.short_usd || 0);
  const liqTotal = longLiq + shortLiq;
  const liqBias = liqTotal > 0 ? clamp((shortLiq - longLiq) / liqTotal, -1, 1) : 0;

  const sentiment = clamp(Number(intel?.intelligence?.ai_sentiment_score || 0), -1, 1);
  const narrative = String(intel?.intelligence?.main_narrative || 'No fresh narrative.');
  const priceChange = Number(futures?.change_24h || 0);

  let score = 50;
  const cvdPts = cvdRatio * 18;
  const flowPts = flowRatio * 12;
  const fundingPts = -fundPressure * 10;
  const positioningPts = -positioningPressure * 12;
  const liqPts = liqBias * 10;
  const sentimentPts = sentiment * 8;
  const trendPts = clamp(priceChange / 5, -1, 1) * 5;
  score += cvdPts + flowPts + fundingPts + positioningPts + liqPts + sentimentPts + trendPts;
  score = clamp(score, 5, 95);
  const up = Math.round(score);

  const dir = (n: number): Direction => n > 0.8 ? 'up' : n < -0.8 ? 'down' : 'flat';

  const items: SignalItem[] = [
    {
      id: 'cvd',
      label: 'CVD',
      value: `${cvdCumulative >= 0 ? '+' : ''}${money(cvdCumulative)}`,
      detail: `Δ ${cvdDelta >= 0 ? '+' : ''}${money(cvdDelta)} · buy ${(cvdBuyRatio * 100).toFixed(0)}% · ${divergence.replace(/_/g, ' ')}`,
      direction: dir(cvdRatio * 20),
      contribution: cvdPts,
      weight: 'Flow',
    },
    {
      id: 'flow',
      label: 'Taker flow',
      value: `${flowNet >= 0 ? '+' : ''}${money(flowNet * price)}`,
      detail: `5m perp net · ${(flow?.perp?.approx ? 'proxy' : 'executed')} tape`,
      direction: dir(flowRatio * 20),
      contribution: flowPts,
      weight: 'Flow',
    },
    {
      id: 'funding',
      label: 'Funding',
      value: `${annualized >= 0 ? '+' : ''}${annualized.toFixed(0)}% APR`,
      detail: `8h ${(fundRate * 100).toFixed(4)}% · ${annualized > 0 ? 'longs pay shorts' : 'shorts pay longs'}`,
      direction: dir(-fundPressure * 20),
      contribution: fundingPts,
      weight: 'Crowding',
    },
    {
      id: 'positioning',
      label: 'Long / short',
      value: `${(longShare * 100).toFixed(0)}% long`,
      detail: `Retail accounts · ratio ${Number(futures?.long_short || 0).toFixed(2)}`,
      direction: dir(-positioningPressure * 20),
      contribution: positioningPts,
      weight: 'Crowding',
    },
    {
      id: 'liquidations',
      label: 'Liquidations',
      value: `${money(shortLiq)} shorts`,
      detail: `${money(longLiq)} longs forced · 24h`,
      direction: dir(liqBias * 20),
      contribution: liqPts,
      weight: 'Forced flow',
    },
    {
      id: 'sentiment',
      label: 'Sentiment',
      value: sentiment >= 0 ? `+${sentiment.toFixed(2)}` : sentiment.toFixed(2),
      detail: narrative,
      direction: dir(sentiment * 20),
      contribution: sentimentPts,
      weight: 'Narrative',
    },
    {
      id: 'trend',
      label: '24h trend',
      value: `${priceChange >= 0 ? '+' : ''}${priceChange.toFixed(2)}%`,
      detail: `Binance perp · OI ${money(Number(futures?.oi_usd || 0))}`,
      direction: dir(trendPts / 5),
      contribution: trendPts,
      weight: 'Trend',
    },
  ];

  return {
    score,
    up,
    down: 100 - up,
    items,
    asOf: String(cvd?.as_of || futures?.as_of || new Date().toISOString()),
    price,
    funding,
    positioning,
    liquidations,
    cvd,
    flow,
    futures,
    intel,
  };
}

export function biasLabel(up: number): string {
  if (up >= 62) return 'Bullish';
  if (up <= 38) return 'Bearish';
  return 'Neutral';
}

export { money };
