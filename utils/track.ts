import { track } from '@vercel/analytics';

type Props = Record<string, string | number | boolean | null | undefined>;

/** Fire-and-forget product analytics. Safe on localhost and when blocked. */
export function trackEvent(name: string, props: Props = {}) {
  try {
    track(name, props as any);
  } catch {
    /* analytics is optional */
  }
}
