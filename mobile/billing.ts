import { Purchases } from '@revenuecat/purchases-capacitor';

const env = (key: string): string => (import.meta as any).env?.[key] || '';

export const RC_ANDROID_KEY = env('VITE_REVENUECAT_ANDROID_KEY');
export const ENTITLEMENT_AI = env('VITE_RC_ENTITLEMENT_AI') || 'ai_pro';
export const ENTITLEMENT_DESK = env('VITE_RC_ENTITLEMENT_DESK') || 'desk_pro';

export const PLAY_PRODUCTS = {
  aiMonthly: env('VITE_PLAY_AI_MONTHLY_ID') || 'qd_ai_pro:monthly',
  aiAnnual: env('VITE_PLAY_AI_ANNUAL_ID') || 'qd_ai_pro:annual',
  deskMonthly: env('VITE_PLAY_DESK_MONTHLY_ID') || 'qd_desk_pro:monthly',
  deskAnnual: env('VITE_PLAY_DESK_ANNUAL_ID') || 'qd_desk_pro:annual',
};

export type PlanTier = 'free' | 'ai' | 'desk';

export interface PlanState {
  tier: PlanTier;
  ai: boolean;
  desk: boolean;
  source: 'play' | 'local' | 'none' | 'account';
}

export const FREE_PLAN: PlanState = { tier: 'free', ai: false, desk: false, source: 'none' };

let configured = false;

export function localPlan(): PlanState {
  try {
    const raw = localStorage.getItem('qdm.plan');
    if (!raw) return FREE_PLAN;
    const parsed = JSON.parse(raw);
    if (parsed?.tier === 'ai' || parsed?.tier === 'desk') {
      return {
        tier: parsed.tier,
        ai: parsed.tier === 'ai' || parsed.tier === 'desk',
        desk: parsed.tier === 'desk',
        source: 'local',
      };
    }
  } catch {
    /* ignore */
  }
  return FREE_PLAN;
}

export function savePlan(plan: PlanState) {
  try {
    localStorage.setItem('qdm.plan', JSON.stringify(plan));
  } catch {
    /* ignore */
  }
}

export function clearLocalPlan() {
  try {
    localStorage.removeItem('qdm.plan');
  } catch {
    /* ignore */
  }
}

export function planFromCustomer(info: any): PlanState {
  const active = info?.entitlements?.active || {};
  const desk = !!active[ENTITLEMENT_DESK];
  const ai = desk || !!active[ENTITLEMENT_AI];
  const plan: PlanState = {
    tier: desk ? 'desk' : ai ? 'ai' : 'free',
    ai,
    desk,
    source: 'play',
  };
  savePlan(plan);
  return plan;
}

export async function initBilling(appUserId?: string): Promise<boolean> {
  if (!RC_ANDROID_KEY) return false;
  if (!configured) {
    await Purchases.configure({
      apiKey: RC_ANDROID_KEY,
      appUserID: appUserId || null,
    });
    configured = true;
  } else if (appUserId) {
    await Purchases.logIn({ appUserID: appUserId });
  }
  return true;
}

/** Link RevenueCat to the signed-in Firebase account used on the website. */
export async function identifyBilling(appUserId: string): Promise<boolean> {
  return initBilling(appUserId);
}

/** Return to the anonymous RevenueCat customer after sign-out. */
export async function signOutBilling(): Promise<void> {
  if (!RC_ANDROID_KEY || !configured) return;
  try {
    await Purchases.logOut();
  } catch {
    /* already anonymous */
  }
}

export async function getOfferings(): Promise<any | null> {
  if (!RC_ANDROID_KEY) return null;
  try {
    const { current, all } = await Purchases.getOfferings();
    return current || Object.values(all || {})[0] || null;
  } catch {
    return null;
  }
}

export function findPackage(offering: any, productId: string): any | null {
  const packages = offering?.availablePackages || [];
  return packages.find((p: any) => p?.product?.identifier === productId) || null;
}

export async function purchase(productId: string): Promise<PlanState> {
  const offering = await getOfferings();
  const pkg = findPackage(offering, productId);
  if (!pkg) throw new Error('This plan is not available in Google Play yet.');
  const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg });
  return planFromCustomer(customerInfo);
}

export async function restore(): Promise<PlanState> {
  const { customerInfo } = await Purchases.restorePurchases();
  return planFromCustomer(customerInfo);
}

export async function getCustomerPlan(): Promise<PlanState> {
  if (!RC_ANDROID_KEY) return localPlan();
  try {
    const { customerInfo } = await Purchases.getCustomerInfo();
    return planFromCustomer(customerInfo);
  } catch {
    return localPlan();
  }
}

export function manageSubscriptionUrl(): string {
  return 'https://play.google.com/store/account/subscriptions?package=com.quantdesk.ai';
}
