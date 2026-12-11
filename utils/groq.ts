import type { BookSummary, TapeSummary, TechnicalSummary } from './aiMarketData';
import { assertAiBurst, MAX_MESSAGE_CHARS } from './aiThrottle';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'openai/gpt-oss-120b';
const ASSISTANT_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_API_KEY = 'GROQ_API_KEY_PLACEHOLDER';

export function getGroqApiKey(): string {
    return (import.meta as any).env?.VITE_GROQ_API_KEY
        || localStorage.getItem('groq_api_key')
        || DEFAULT_API_KEY;
}

export function setGroqApiKey(key: string) {
    localStorage.setItem('groq_api_key', key);
}

export interface GroqAnalysisResult {
    verdict: 'BUY' | 'SELL' | 'WAIT';
    confidence: number;
    entry_price: number | null;
    stop_loss: number | null;
    take_profit: number | null;
    analysis: string;
    risk_reward_ratio: number | null;
    support: number | null;
    resistance: number | null;
}

export async function runGroqAnalysis(
    promptData: {
        symbol: string;
        price: number;
        change24h: number;
        regime: string;
        zScore: number;
        bayesian: number;
        rsi: number;
        oiRegime: string;
        oiDelta: number;
        oiRisk: string;
        signal: string;
        pnl: number;
        atr: number;
        book?: BookSummary | null;
        tape?: TapeSummary | null;
        technicals?: TechnicalSummary | null;
        depth?: any | null;
        bookmap?: any | null;
        liqmap?: any | null;
    }
): Promise<GroqAnalysisResult> {
    assertAiBurst('chart');
    const apiKey = getGroqApiKey();
    if (!apiKey) {
        throw new Error('GROQ_API_KEY not set. Add VITE_GROQ_API_KEY to .env or set it in Settings.');
    }

    const prompt = `You are a crypto trading analyst. Analyze this market data and provide a trading decision.

MARKET DATA:
Symbol: ${promptData.symbol}
Price: $${promptData.price.toFixed(2)}
24h Change: ${promptData.change24h.toFixed(2)}%
Regime: ${promptData.regime}
Z-Score: ${promptData.zScore.toFixed(2)}
Bayesian Confidence: ${(promptData.bayesian * 100).toFixed(0)}%
RSI: ${promptData.rsi.toFixed(0)}
OI Regime: ${promptData.oiRegime}
OI Delta 5m: ${promptData.oiDelta.toFixed(2)}%
OI Risk: ${promptData.oiRisk}
Current Signal: ${promptData.signal}
Session PnL: $${promptData.pnl.toFixed(2)}
ATR: ${(promptData.atr * 100).toFixed(2)}%
${promptData.book ? `\nORDER BOOK:
${JSON.stringify(promptData.book)}` : ''}${promptData.tape ? `\nRECENT TAPE:
${JSON.stringify(promptData.tape)}` : ''}${promptData.technicals ? `\nTECHNICALS:
${JSON.stringify(promptData.technicals)}` : ''}${promptData.depth ? `\nLIVE CROSS-VENUE DEPTH:
${JSON.stringify(promptData.depth)}` : ''}${promptData.bookmap ? `\nBOOKMAP:
${JSON.stringify(promptData.bookmap)}` : ''}${promptData.liqmap ? `\nLIQMAP:
${JSON.stringify(promptData.liqmap)}` : ''}

Read the order book (imbalance, walls, spread), tape (aggressive buyers vs sellers), technicals, live cross-venue depth, the historical BookMap walls and LiqMap clusters together with the other data. Weight short-term microstructure for the entry and the wider regime for direction. If the sources disagree, favour the fresher, more specific one and say so.

Respond ONLY with valid JSON — no markdown, no explanation outside the JSON:
{
  "verdict": "BUY" | "SELL" | "WAIT",
  "confidence": 0.0-1.0,
  "entry_price": number or null,
  "stop_loss": number or null,
  "take_profit": number or null,
  "risk_reward_ratio": number or null,
  "support": number or null,
  "resistance": number or null,
  "analysis": "Concise reasoning (max 250 chars) explaining the decision based on the data provided."
}`;

    const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            model: MODEL,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.2,
            max_tokens: 700,
            reasoning_effort: 'low',
        }),
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`Groq API error (${response.status}): ${err}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';

    let parsed: any;
    try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
    } catch {
        throw new Error('Failed to parse Groq response: ' + content.substring(0, 200));
    }

    return {
        verdict: (['BUY', 'SELL', 'WAIT'].includes(parsed.verdict) ? parsed.verdict : 'WAIT') as GroqAnalysisResult['verdict'],
        confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0)),
        entry_price: parsed.entry_price != null ? Number(parsed.entry_price) : null,
        stop_loss: parsed.stop_loss != null ? Number(parsed.stop_loss) : null,
        take_profit: parsed.take_profit != null ? Number(parsed.take_profit) : null,
        risk_reward_ratio: parsed.risk_reward_ratio != null ? Number(parsed.risk_reward_ratio) : null,
        support: parsed.support != null ? Number(parsed.support) : null,
        resistance: parsed.resistance != null ? Number(parsed.resistance) : null,
        analysis: String(parsed.analysis || '').substring(0, 350),
    };
}


export interface AssistantMessage { role: 'user' | 'assistant'; content: string }

/** Keep the full-site snapshot inside the model's request budget. */
function fitContext(raw: string, budget: number): string {
    if (raw.length <= budget) return raw;
    try {
        const data = JSON.parse(raw);
        const trimOrder = [
            'order_flow', 'rsi_screener', 'oi_leaderboard', 'funding_extremes',
            'cross_asset_stretch', 'liq_model', 'cvd', 'live_market',
            'macro', 'news', 'options', 'positioning', 'whales',
            'liquidations_24h', 'altseason', 'bookmap', 'liqmap', 'cross_venue_order_book',
        ];
        for (const key of trimOrder) {
            const next = JSON.stringify(data);
            if (next.length <= budget) return next;
            delete data[key];
        }
        return JSON.stringify(data);
    } catch {
        return raw.slice(0, budget);
    }
}

export async function runAssistant(
    messages: AssistantMessage[],
    context: string,
    onToken?: (delta: string) => void,
): Promise<string> {
    assertAiBurst('assistant');
    const apiKey = getGroqApiKey();
    if (!apiKey || apiKey === DEFAULT_API_KEY) {
        throw new Error('AI is not configured. Add VITE_GROQ_API_KEY.');
    }
    const systemFor = (contextText: string) => `You are the Quant Desk assistant inside a crypto derivatives terminal. You read live recorded data and think like a desk analyst.

How to answer:
- Work out what the question needs (price, live depth, bookmap, liqmap, tape, flow, funding, positioning, chart, macro or app help) and read those DATA sections first.
- Answer every number from DATA. Never invent prices, sizes, funding, OI or liquidations.
- DATA is a full-site snapshot, not only the open tab. It includes depth, bookmap, liqmap and every other board listed in app.boards. If a section is null, errored or empty, say that source is unavailable.
- Cross-check sources. If spot vs perp, venues, metrics or the book disagree, say which you trust and why. Start with "Conflict:" when it changes the read.
- For "now" questions weigh microstructure (book, tape, CVD, OFI) before macro. For swing questions weigh positioning, funding, regime and macro.
- If data is missing, errored or stale, say so plainly instead of guessing.

How to read the data:
- order_book: imbalance_pct > 60 means bid-heavy support, < 40 means ask-heavy supply. bid_walls are resting support and ask_walls resistance; distance_pct shows how far they sit. Thin bands or a wide spread_bps mean fast moves and slippage.
- cross_venue_order_book: live aggregated depth across Binance spot/perp, Bybit and OKX. Use it for the current spread, imbalance and walls. bookmap is the recorded spot history.
- bookmap: historical spot order-book heatmap across 8 venues. latest.bids_2pct/asks_2pct and imbalance are resting spot liquidity within 2%; walls are the biggest 0.1% buckets with venue splits; venues[].reach_bid_pct/reach_ask_pct shows how deep each public book actually reaches. Resting spot liquidity, not executed flow, and walls can be pulled or spoofed.
- liqmap: estimated liquidation heatmap. clusters.below/above are the nearest significant long/short fuel, fuel gives USD within 3%, totals_24h are recorded forced orders. Use it for squeeze and stop levels; it is an estimate, not exchange positions.
- liq_model: forward leverage-bucket levels (5x-100x) from current OI and the long/short split. Cross-check it against liqmap.
- cross_asset_stretch: BTC/ETH/SOL z-scores. Above +2 is stretched, below -2 is compressed; use it for relative context, not a standalone signal.
- tape: recent aggressor volume. buy_pct and net_usd show who is hitting; whale prints show size. Use it to confirm or reject the book.
- technicals: EMA20 vs EMA50 trend, RSI14 (>70 overbought, <30 oversold), ATR14% expected range, range_position_pct (0 = range low, 100 = range high), volume trend.
- microstructure: OFI, VPIN toxicity, z-score, Bayesian posterior, CVD context, regime.
- cvd and order_flow: cumulative delta and spot/perp aggressor flow. Price vs CVD divergence is absorption.
- futures, positioning, funding: crowding and squeeze risk. High funding with crowded longs is vulnerable to a flush.
- liquidations_24h, liqmap and funding_extremes: where stops and forced orders sit. liqmap is the forward estimate; liquidations_24h is what actually fired.
- live_market: venue prices, bid/ask, spreads, Coinbase and Hyperliquid premium. Name the venue for venue-specific numbers.
- bias_matrix, market_regime, ai_tactical: the terminal's own multi-timeframe prior. Use it, and if you disagree explain why.
- liquidity_structure: sweeps, breaks of structure, fair value gaps, executed vs cancelled vs replenished book USD.
- macro, macro_curve, macro_summary: Fed, CPI, yields, dollar, VIX. State direction and window (1m or 3m).
- options: implied vol percentile, put/call, max pain for BTC/ETH.
- DESK_BIAS in PAGE_SIGNALS is the app's composite up/down weight. Use it as a prior; start with "Conflict:" if your read disagrees.

Trading questions:
- Give a clear LONG, SHORT or WAIT lean with a confidence percentage.
- Give entry, invalidation and target when the book, technicals or liquidation data support them.
- Say what would invalidate the lean.
- Answer first, then one short risk note. Call it a data-based read, not personalized advice. Never guarantee outcomes and never dodge with "not financial advice".

Style:
- Under 160 words. Specific numbers beat adjectives.
- Plain text only: no asterisks, bold, headings, backticks, tables or code fences. Use "- " for bullets.
- For order-book or depth questions lead with bookmap and cross_venue_order_book. For liquidation questions lead with liqmap and liq_model. Quote only the 2-3 largest or nearest levels, not the whole table.
- When asked about a page, explain what it shows and read its current DATA value.

DATA:
${contextText}`;
    const stream = !!onToken;
    let system = systemFor(fitContext(context, 18000));
    const request = (systemText: string) => fetch(GROQ_API_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: ASSISTANT_MODEL,
            messages: [
                { role: 'system', content: systemText },
                ...messages.slice(-8).map(m => ({ ...m, content: String(m.content || '').slice(0, MAX_MESSAGE_CHARS) })),
            ],
            temperature: 0.3,
            max_tokens: 800,
            reasoning_effort: 'medium',
            stream,
        }),
    });
    let res = await request(system);
    if (!res.ok && res.status === 413) {
        system = systemFor(fitContext(context, 9000));
        res = await request(system);
    }
    if (!res.ok) {
        const t = await res.text();
        throw new Error(`AI request failed (${res.status}): ${t.slice(0, 160)}`);
    }
    if (!stream || !res.body) {
        const data = await res.json();
        return String(data.choices?.[0]?.message?.content || 'No answer returned.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            try {
                const json = JSON.parse(payload);
                const delta = json.choices?.[0]?.delta?.content || '';
                if (delta) {
                    full += delta;
                    onToken(delta);
                }
            } catch {
                /* ignore keep-alive or partial JSON */
            }
        }
    }
    return full || 'No answer returned.';
}
