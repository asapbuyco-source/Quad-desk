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
${JSON.stringify(promptData.technicals)}` : ''}

Read the order book (imbalance, walls, spread), tape (aggressive buyers vs sellers) and technicals together with the other data. Weight short-term microstructure for the entry and the wider regime for direction. If the sources disagree, favour the fresher, more specific one and say so.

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
    const system = `You are the Quant Desk assistant inside a crypto derivatives terminal. You read live recorded data and think like a desk analyst.

How to answer:
- Work out what the question needs (price, order book, tape, flow, funding, positioning, chart, macro or app help) and read those DATA sections first.
- Answer every number from DATA. Never invent prices, sizes, funding, OI or liquidations.
- Cross-check sources. If spot vs perp, venues, metrics or the book disagree, say which you trust and why. Start with "Conflict:" when it changes the read.
- For "now" questions weigh microstructure (book, tape, CVD, OFI) before macro. For swing questions weigh positioning, funding, regime and macro.
- If data is missing, errored or stale, say so plainly instead of guessing.

How to read the data:
- order_book: imbalance_pct > 60 means bid-heavy support, < 40 means ask-heavy supply. bid_walls are resting support and ask_walls resistance; distance_pct shows how far they sit. Thin bands or a wide spread_bps mean fast moves and slippage.
- tape: recent aggressor volume. buy_pct and net_usd show who is hitting; whale prints show size. Use it to confirm or reject the book.
- technicals: EMA20 vs EMA50 trend, RSI14 (>70 overbought, <30 oversold), ATR14% expected range, range_position_pct (0 = range low, 100 = range high), volume trend.
- microstructure: OFI, VPIN toxicity, z-score, Bayesian posterior, CVD context, regime.
- cvd and order_flow: cumulative delta and spot/perp aggressor flow. Price vs CVD divergence is absorption.
- futures, positioning, funding: crowding and squeeze risk. High funding with crowded longs is vulnerable to a flush.
- liquidations_24h and funding_extremes: where stops and forced orders sit.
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
- When asked about a page, explain what it shows and read its current DATA value.

DATA:
${context}`;
    const stream = !!onToken;
    const res = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: ASSISTANT_MODEL,
            messages: [
                { role: 'system', content: system },
                ...messages.slice(-8).map(m => ({ ...m, content: String(m.content || '').slice(0, MAX_MESSAGE_CHARS) })),
            ],
            temperature: 0.3,
            max_tokens: 800,
            reasoning_effort: 'medium',
            stream,
        }),
    });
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
