/**
 * Client-side AI throttles shared by every model call (chat, support, chart).
 * Plan quotas are separate daily limits; these stop rapid-fire requests and
 * runaway support sessions that burn tokens.
 */
const BURST_KEY = 'qd.ai.burst.v1';
const DAILY_KEY = 'qd.ai.daily.v1';

export interface BurstResult {
  ok: boolean;
  retryAfterMs: number;
}

/** Sliding-window burst limiter: max requests per window per kind. */
export function checkAiBurst(kind = 'ai', max = 6, windowMs = 60_000): BurstResult {
  try {
    const now = Date.now();
    const all = JSON.parse(localStorage.getItem(BURST_KEY) || '{}');
    const hits: number[] = (Array.isArray(all[kind]) ? all[kind] : [])
      .filter((t: number) => now - t < windowMs);
    if (hits.length >= max) {
      return { ok: false, retryAfterMs: Math.max(0, windowMs - (now - hits[0])) };
    }
    all[kind] = [...hits, now];
    localStorage.setItem(BURST_KEY, JSON.stringify(all));
    return { ok: true, retryAfterMs: 0 };
  } catch {
    return { ok: true, retryAfterMs: 0 };
  }
}

export function assertAiBurst(kind = 'ai'): void {
  const res = checkAiBurst(kind);
  if (!res.ok) {
    const secs = Math.max(1, Math.ceil(res.retryAfterMs / 1000));
    throw new Error(`Too many AI requests. Wait ${secs}s and try again.`);
  }
}

/** Simple per-day counter for AI features that have no plan quota. */
export function checkAiDaily(kind: string, max: number): { ok: boolean; used: number; left: number } {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const all = JSON.parse(localStorage.getItem(DAILY_KEY) || '{}');
    const entry = all[kind]?.day === day ? all[kind] : { day, count: 0 };
    if (entry.count >= max) return { ok: false, used: entry.count, left: 0 };
    all[kind] = { day, count: entry.count + 1 };
    localStorage.setItem(DAILY_KEY, JSON.stringify(all));
    return { ok: true, used: entry.count + 1, left: Math.max(0, max - entry.count - 1) };
  } catch {
    return { ok: true, used: 0, left: max };
  }
}

/** Hard cap on a single prompt so a pasted wall of text cannot blow the context. */
export const MAX_PROMPT_CHARS = 1200;
export const MAX_MESSAGE_CHARS = 4000;

export function clampPrompt(text: string): string {
  return (text || '').slice(0, MAX_PROMPT_CHARS);
}
