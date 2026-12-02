export type ChartTool = 'cursor' | 'hline' | 'trend' | 'zone';

export interface ChartPoint {
  t: number;
  p: number;
}

export interface ChartDrawing {
  id: string;
  type: Exclude<ChartTool, 'cursor'>;
  points: ChartPoint[];
  color: string;
}

export interface AiChartRead {
  action: 'long' | 'short' | 'wait';
  bias: 'bullish' | 'bearish' | 'neutral';
  confidence: number;
  support: number[];
  resistance: number[];
  entry?: number;
  stop?: number;
  target?: number;
  invalidation?: number;
  forecast: string;
}

const KEY = 'qdm.chart.drawings.v1';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function readDrawings(symbol: string, tf: string): ChartDrawing[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    const rows = all?.[`${symbol}:${tf}`];
    if (!Array.isArray(rows)) return [];
    return rows.filter((d: any) =>
      d && typeof d.id === 'string' &&
      (d.type === 'hline' || d.type === 'trend' || d.type === 'zone') &&
      Array.isArray(d.points) &&
      d.points.every((p: any) => Number.isFinite(Number(p.t)) && Number.isFinite(Number(p.p))),
    );
  } catch {
    return [];
  }
}

export function saveDrawings(symbol: string, tf: string, drawings: ChartDrawing[]) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    all[`${symbol}:${tf}`] = drawings;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage full */
  }
}

export function drawingColor(type: ChartDrawing['type']): string {
  if (type === 'hline') return '#a1a1aa';
  if (type === 'trend') return '#38bdf8';
  return '#a855f7';
}

export function computeLevels(
  candles: { high: number; low: number; close: number }[],
  price: number,
): { support: number[]; resistance: number[] } {
  const recent = candles.slice(-80);
  if (!recent.length || !price) return { support: [], resistance: [] };
  const last20 = recent.slice(-20);
  const trs = recent.slice(-15).map((c, i, arr) => {
    if (i === 0) return c.high - c.low;
    const prev = arr[i - 1];
    return Math.max(c.high - c.low, Math.abs(c.high - prev.close), Math.abs(c.low - prev.close));
  });
  const atr = trs.reduce((a, b) => a + b, 0) / Math.max(1, trs.length);
  const supports = [
    Math.max(...last20.map(c => c.low)),
    Math.min(...recent.map(c => c.low)),
    price - atr * 1.5,
    price - atr * 3,
  ].filter(p => p > 0 && p < price);
  const resistances = [
    Math.min(...last20.map(c => c.high)),
    Math.max(...recent.map(c => c.high)),
    price + atr * 1.5,
    price + atr * 3,
  ].filter(p => p > price);
  const uniq = (arr: number[]) => Array.from(new Set(arr.map(p => Number(p.toFixed(2)))));
  return {
    support: uniq(supports).sort((a, b) => b - a).slice(0, 3),
    resistance: uniq(resistances).sort((a, b) => a - b).slice(0, 3),
  };
}

export function parseAiRead(
  raw: string,
  fallback: { support: number[]; resistance: number[] },
  price: number,
): AiChartRead {
  let obj: any = null;
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) {
    try { obj = JSON.parse(match[0]); } catch { obj = null; }
  }
  const nums = (v: any) => Array.isArray(v)
    ? v.map(Number).filter((n: number) => Number.isFinite(n) && n > 0)
    : [];
  const biasRaw = String(obj?.bias || '').toLowerCase();
  const bias: AiChartRead['bias'] = biasRaw.includes('bull') ? 'bullish'
    : biasRaw.includes('bear') ? 'bearish' : 'neutral';
  const actionRaw = String(obj?.action || '').toLowerCase();
  const action: AiChartRead['action'] = actionRaw.includes('long') ? 'long'
    : actionRaw.includes('short') ? 'short'
      : bias === 'bullish' ? 'long' : bias === 'bearish' ? 'short' : 'wait';
  const supportRaw = nums(obj?.support).filter(p => p < price).sort((a, b) => b - a);
  const resistanceRaw = nums(obj?.resistance).filter(p => p > price).sort((a, b) => a - b);
  const minGap = price * 0.0025;
  const dedupe = (arr: number[], side: 'support' | 'resistance') => {
    const sorted = [...arr].sort((a, b) => side === 'support' ? b - a : a - b);
    const out: number[] = [];
    for (const p of sorted) {
      if (Math.abs(p - price) < minGap) continue;
      if (out.some(x => Math.abs(x - p) < minGap)) continue;
      out.push(p);
      if (out.length === 2) break;
    }
    return out;
  };
  const merge = (primary: number[], backup: number[], side: 'support' | 'resistance') => {
    const out = dedupe([...primary, ...backup], side);
    return out.length ? out : dedupe(backup, side);
  };
  const support = merge(supportRaw, fallback.support, 'support');
  const resistance = merge(resistanceRaw, fallback.resistance, 'resistance');
  const targetRaw = Number(obj?.target);
  const targetCandidate = Number.isFinite(targetRaw) && targetRaw > 0 ? targetRaw : undefined;
  const target = targetCandidate && Math.abs(targetCandidate - price) >= minGap
    ? targetCandidate
    : action === 'long' ? resistance[0] : action === 'short' ? support[0] : undefined;
  const confidence = clamp(Number(obj?.confidence) || 50, 0, 100);
  const forecast = String(obj?.forecast || obj?.note || raw || '')
    .replace(/[{}"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
  return {
    action,
    bias,
    confidence,
    support,
    resistance,
    entry: Number(obj?.entry) || undefined,
    stop: Number(obj?.stop) || undefined,
    target,
    invalidation: Number(obj?.invalidation) || undefined,
    forecast: forecast || 'No narrative returned.',
  };
}
