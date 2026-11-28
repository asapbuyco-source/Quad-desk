import { authedFetch } from './apiClient';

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

async function readJson(res: Response): Promise<any> {
    return res.json().catch(() => ({}));
}

function errorFrom(data: any, fallback: string): string {
    return data?.error || data?.detail || fallback;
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
    }
): Promise<GroqAnalysisResult> {
    const res = await authedFetch('/ai/analyze', {
        method: 'POST',
        body: JSON.stringify(promptData),
        timeoutMs: 70000,
    });
    const data = await readJson(res);
    if (!res.ok) {
        const message = res.status === 401
            ? 'Sign in to use AI analysis.'
            : res.status === 429
                ? errorFrom(data, 'Daily AI limit reached.')
                : errorFrom(data, 'AI analysis failed.');
        throw new Error(message);
    }
    return {
        verdict: (['BUY', 'SELL', 'WAIT'].includes(data.verdict) ? data.verdict : 'WAIT') as GroqAnalysisResult['verdict'],
        confidence: Math.min(1, Math.max(0, Number(data.confidence) || 0)),
        entry_price: data.entry_price != null ? Number(data.entry_price) : null,
        stop_loss: data.stop_loss != null ? Number(data.stop_loss) : null,
        take_profit: data.take_profit != null ? Number(data.take_profit) : null,
        risk_reward_ratio: data.risk_reward_ratio != null ? Number(data.risk_reward_ratio) : null,
        support: data.support != null ? Number(data.support) : null,
        resistance: data.resistance != null ? Number(data.resistance) : null,
        analysis: String(data.analysis || '').substring(0, 350),
    };
}

export interface AssistantMessage { role: 'user' | 'assistant'; content: string }

export async function runAssistant(messages: AssistantMessage[], context: string): Promise<string> {
    const res = await authedFetch('/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ messages: messages.slice(-8), context }),
        timeoutMs: 70000,
    });
    const data = await readJson(res);
    if (!res.ok) {
        const message = res.status === 401
            ? 'Sign in to use the AI assistant.'
            : res.status === 429
                ? errorFrom(data, 'Daily AI limit reached.')
                : errorFrom(data, 'AI request failed.');
        throw new Error(message);
    }
    return String(data.answer || 'No answer returned.');
}
