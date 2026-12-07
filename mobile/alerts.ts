import { getJson } from './api';

export type AlertDirection = 'above' | 'below';

export interface PriceAlert {
  id: string;
  symbol: string;
  direction: AlertDirection;
  price: number;
  createdAt: number;
  triggeredAt?: number;
}

export const ALERTS_KEY = 'qdm.alerts.v1';

export function readAlerts(): PriceAlert[] {
  try {
    const raw = JSON.parse(localStorage.getItem(ALERTS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveAlerts(alerts: PriceAlert[]) {
  try {
    localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  } catch {
    /* ignore */
  }
}

export async function notify(title: string, body: string) {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
    if (perm.display === 'granted') {
      await LocalNotifications.schedule({
        notifications: [{
          id: Math.floor(Math.random() * 2_000_000_000),
          title,
          body,
          schedule: { at: new Date(Date.now() + 500) },
        }],
      });
      return;
    }
  } catch {
    /* fall through to browser notification */
  }
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch {
    /* ignore */
  }
}

export interface AlertCheckResult {
  alerts: PriceAlert[];
  prices: Record<string, number>;
  hits: PriceAlert[];
}

/** Check every active alert against the live cross-venue price. */
export async function checkAlerts(alerts: PriceAlert[]): Promise<AlertCheckResult> {
  const symbols = [...new Set(alerts.filter(alert => !alert.triggeredAt).map(alert => alert.symbol))];
  const prices: Record<string, number> = {};
  await Promise.all(symbols.map(async symbol => {
    try {
      const live = await getJson<any>(`/live-market?symbol=${symbol}`, { ttlMs: 12000, timeoutMs: 15000 });
      const price = Number(live?.venues?.binance_perp?.price || live?.venues?.binance_spot?.price || 0);
      if (price > 0) prices[symbol] = price;
    } catch {
      /* keep missing */
    }
  }));

  const hits: PriceAlert[] = [];
  const updated = alerts.map(alert => {
    if (alert.triggeredAt) return alert;
    const price = prices[alert.symbol];
    if (!price) return alert;
    const hit = alert.direction === 'above' ? price >= alert.price : price <= alert.price;
    if (!hit) return alert;
    const done = { ...alert, triggeredAt: Date.now() };
    hits.push(done);
    return done;
  });

  if (hits.length) {
    saveAlerts(updated);
    window.dispatchEvent(new Event('qdm-alert-triggered'));
    hits.forEach(alert => {
      notify(
        `${alert.symbol.replace('USDT', '')} ${alert.direction} ${alert.price}`,
        `Price is now ${prices[alert.symbol]?.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
      );
    });
  }

  return { alerts: updated, prices, hits };
}

export function requestAlertPermission() {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  } catch {
    /* ignore */
  }
}
