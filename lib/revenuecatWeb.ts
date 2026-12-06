import { Purchases } from '@revenuecat/purchases-js';
import type { Plan } from '../utils/entitlements';

const env = (key: string): string => (import.meta as any).env?.[key] || '';

export const WEB_RC_KEY = env('VITE_REVENUECAT_WEB_API_KEY');

export const WEB_PRODUCTS = {
  starter: {
    month: env('VITE_RC_WEB_STARTER_MONTHLY') || 'starter_monthly',
    year: env('VITE_RC_WEB_STARTER_ANNUAL') || 'starter_annual',
  },
  pro: {
    month: env('VITE_RC_WEB_PRO_MONTHLY') || 'pro_monthly',
    year: env('VITE_RC_WEB_PRO_ANNUAL') || 'pro_annual',
  },
};

export function webBillingReady(): boolean {
  return !!WEB_RC_KEY;
}

/** Configure the Web Billing SDK with the Firebase UID as app user ID. */
export async function configureWebBilling(appUserId: string): Promise<Purchases | null> {
  if (!WEB_RC_KEY || !appUserId) return null;
  if (!Purchases.isConfigured()) {
    return Purchases.configure({ apiKey: WEB_RC_KEY, appUserId });
  }
  const instance = Purchases.getSharedInstance();
  if (instance.getAppUserId() !== appUserId) {
    await instance.changeUser(appUserId);
  }
  return instance;
}

function planFromCustomer(info: any): Exclude<Plan, 'free'> | 'free' {
  const active = info?.entitlements?.active || {};
  if (active['desk_pro']) return 'pro';
  if (active['ai_pro']) return 'starter';
  return 'free';
}

export async function webPlanForUser(appUserId: string): Promise<Plan> {
  const instance = await configureWebBilling(appUserId);
  if (!instance) return 'free';
  const info = await instance.getCustomerInfo();
  return planFromCustomer(info);
}

export interface WebPurchaseResult {
  plan: Plan;
  error?: string;
}

export async function purchaseWebTier(
  tier: 'starter' | 'pro',
  annual: boolean,
  appUserId: string,
  email?: string | null,
): Promise<WebPurchaseResult> {
  const instance = await configureWebBilling(appUserId);
  if (!instance) return { plan: 'free', error: 'Web checkout is not configured yet.' };

  const offerings = await instance.getOfferings();
  const productId = annual ? WEB_PRODUCTS[tier].year : WEB_PRODUCTS[tier].month;
  const pools = [offerings.current, ...Object.values(offerings.all || {})].filter(Boolean) as any[];
  let pkg: any = null;
  for (const offering of pools) {
    pkg = (offering.availablePackages || []).find((candidate: any) => {
      const identifier = candidate?.rcBillingProduct?.identifier
        || candidate?.webBillingProduct?.identifier
        || candidate?.product?.identifier;
      return identifier === productId;
    });
    if (pkg) break;
  }
  if (!pkg) {
    return { plan: 'free', error: `Web plan “${productId}” is not available yet.` };
  }

  const result = await instance.purchase({
    rcPackage: pkg,
    customerEmail: email || undefined,
  });
  return { plan: planFromCustomer(result.customerInfo) };
}
