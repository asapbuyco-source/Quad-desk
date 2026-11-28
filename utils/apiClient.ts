import { API_BASE_URL } from '../constants';
import { auth } from '../lib/firebase';

type ApiFetchOptions = RequestInit & {
  timeoutMs?: number;
};

const joinUrl = (path: string) => {
  if (path.startsWith('http')) return path;
  if (!API_BASE_URL) return ''; // no backend — skip silently
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

async function withAuthHeaders(headers: Headers) {
  try {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      if (token) headers.set('Authorization', `Bearer ${token}`);
    }
  } catch {
    /* token refresh failed — let the API return 401 */
  }
}

async function request(path: string, options: ApiFetchOptions = {}, authed = false) {
  const url = joinUrl(path);
  if (!url) {
    return new Response(JSON.stringify({ disabled: true, reason: 'backend_off' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { timeoutMs = 60000, headers, signal, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true });

  const mergedHeaders = new Headers(headers || {});
  if (authed) await withAuthHeaders(mergedHeaders);
  if (rest.body && !mergedHeaders.has('Content-Type')) {
    mergedHeaders.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(url, {
      ...rest,
      headers: mergedHeaders,
      signal: controller.signal,
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      throw new Error('API URL misconfigured: backend returned HTML.');
    }
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/** Public read-only market data. */
export const apiFetch = (path: string, options?: ApiFetchOptions) => request(path, options, false);

/** Authenticated call — sends the Firebase ID token. */
export const authedFetch = (path: string, options?: ApiFetchOptions) => request(path, options, true);

/** Admin pages use the same Firebase identity; the backend checks the email claim. */
export const adminFetch = authedFetch;
