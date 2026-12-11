export type PageTier = 'free' | 'ai' | 'desk';

export const PAGE_TIERS: Record<string, PageTier> = {
  ai: 'free',
  chart: 'free',
  market: 'free',
  cvd: 'free',
  alerts: 'free',
  more: 'free',
  plans: 'free',
  intel: 'free',
  risk: 'free',
  settings: 'free',
  liquidations: 'ai',
  liqmap: 'ai',
  funding: 'ai',
  positioning: 'ai',
  screener: 'ai',
  markets: 'ai',
  macro: 'ai',
  strategy: 'ai',
  whales: 'desk',
  ulis: 'desk',
};

export function canAccess(tier: PageTier, plan: 'free' | 'ai' | 'desk'): boolean {
  if (tier === 'free') return true;
  if (tier === 'ai') return plan === 'ai' || plan === 'desk';
  return plan === 'desk';
}

export function tierLabel(tier: PageTier): string {
  return tier === 'desk' ? 'Desk Pro' : tier === 'ai' ? 'AI Pro' : 'Free';
}
