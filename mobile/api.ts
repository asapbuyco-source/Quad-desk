import { mobileAuth } from './firebase';

const rawBase =
  (import.meta as any).env?.VITE_MOBILE_API_URL ||
  (import.meta as any).env?.VITE_API_URL ||
  'https://quantdeskterminal.com/api';

export const API_BASE = /^https?:\/\//.test(rawBase)
  ? rawBase.replace(/\/+$/, '')
  : 'https://quantdeskterminal.com/api';

const PREFIX = 'qdm.cache.v1:';

interface CacheEntry<T> {
  t: number;
  data: T;
}

function read<T>(key: string): CacheEntry<T> | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write<T>(key: string, data: T) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ t: Date.now(), data }));
  } catch {
    /* storage full */
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  try {
    const user = mobileAuth.currentUser;
    if (!user) return {};
    const token = await user.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export async function getAuthJson<T>(
  path: string,
  opts: { timeoutMs?: number } = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json', ...(await authHeaders()) },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function postAuthJson<T>(
  path: string,
  body: unknown,
  opts: { timeoutMs?: number } = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(await authHeaders()),
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as any)?.error || `HTTP ${res.status}`);
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function getJson<T>(
  path: string,
  opts: { ttlMs?: number; timeoutMs?: number } = {},
): Promise<T> {
  const ttl = opts.ttlMs ?? 60000;
  const hit = read<T>(path);
  if (hit && Date.now() - hit.t < ttl) return hit.data;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as T;
    write(path, data);
    return data;
  } catch (e) {
    if (hit) return hit.data;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
