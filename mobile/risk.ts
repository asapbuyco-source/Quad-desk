export interface RiskInputs {
  account: number;
  riskPct: number;
  leverage: number;
  entry: number;
  stop: number;
  target: number;
}

export interface RiskResult {
  riskUsd: number;
  stopPct: number;
  notional: number;
  size: number;
  margin: number;
  rr: number;
  liqLong: number;
  liqShort: number;
  warnings: string[];
}

export function calcRisk(i: RiskInputs): RiskResult {
  const entry = Number(i.entry) || 0;
  const stop = Number(i.stop) || 0;
  const target = Number(i.target) || 0;
  const account = Number(i.account) || 0;
  const riskPct = Number(i.riskPct) || 0;
  const leverage = Math.max(1, Number(i.leverage) || 1);
  const riskUsd = account * (riskPct / 100);
  const stopPct = entry > 0 ? (Math.abs(entry - stop) / entry) * 100 : 0;
  const notional = stopPct > 0 ? riskUsd / (stopPct / 100) : 0;
  const size = entry > 0 ? notional / entry : 0;
  const margin = notional / leverage;
  const rr = Math.abs(entry - stop) > 0 ? Math.abs(target - entry) / Math.abs(entry - stop) : 0;
  const liqLong = entry * (1 - 1 / leverage);
  const liqShort = entry * (1 + 1 / leverage);

  const warnings: string[] = [];
  if (riskPct > 2) warnings.push('Risk is above 2% of the account.');
  if (leverage > 10) warnings.push('Leverage is high. A small move can liquidate the position.');
  if (stopPct > 0 && stopPct < 0.5) warnings.push('Stop is very tight. Normal noise can hit it.');
  if (rr > 0 && rr < 1.5) warnings.push('Reward/risk is below 1.5. The setup needs a higher target or a tighter stop.');
  if (leverage > 0 && Math.abs(entry - liqLong) / entry * 100 < stopPct) {
    warnings.push('The stop is beyond the estimated long liquidation price.');
  }

  return { riskUsd, stopPct, notional, size, margin, rr, liqLong, liqShort, warnings };
}
