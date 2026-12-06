import { API_BASE_URL } from '../constants';
import { auth } from './firebase';
import { normalizePlan, type Plan } from '../utils/entitlements';

export interface ServerEntitlements {
  active: boolean;
  tier: 'free' | 'ai' | 'desk';
  webPlan: string;
  ai: boolean;
  desk: boolean;
  source: 'revenuecat';
  expiresAt: string | null;
  entitlements: string[];
}

/** Ask the backend about the signed-in user's RevenueCat entitlements. */
export async function fetchServerEntitlements(): Promise<ServerEntitlements | null> {
  const user = auth.currentUser;
  if (!user || !API_BASE_URL) return null;
  const token = await user.getIdToken();
  const res = await fetch(`${API_BASE_URL}/entitlements`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data || typeof data !== 'object') return null;
  return data as ServerEntitlements;
}

export function planFromServerEntitlements(data: ServerEntitlements | null): Plan | null {
  if (!data?.active || !data.webPlan) return null;
  return normalizePlan(data.webPlan);
}
