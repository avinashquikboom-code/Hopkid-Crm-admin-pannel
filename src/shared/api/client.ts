import { generateRequestId, logApiFailure } from '@/shared/logging';

const TOKEN_KEY = 'hopkid_crm_token';
const REFRESH_TOKEN_KEY = 'hopkid_crm_refresh_token';
export const CRM_SESSION_EXPIRED_EVENT = 'hopkid_crm_session_expired';
export const CRM_SESSION_EXPIRED_REASON_KEY = 'hopkid_crm_session_expired_reason';

export class CrmAuthError extends Error {
  readonly isAuthError = true;
  readonly status = 401;
  constructor(message = 'Your session has expired. Please log in again.') {
    super(message);
    this.name = 'CrmAuthError';
  }
}

export class CrmApiError extends Error {
  readonly status: number;
  readonly requestId?: string;
  constructor(message: string, status: number, requestId?: string, cause?: unknown) {
    super(message);
    this.name = 'CrmApiError';
    this.status = status;
    this.requestId = requestId;
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

export const CRM_API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  (import.meta.env.VITE_CRM_API_URL as string | undefined)?.replace(/\/$/, '') ||
  (import.meta.env.DEV ? '/api/v1/crm' : 'https://api.hopkid.hariharibol.com/api/v1/crm');

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null, refreshToken?: string | null): void {
  if (!token) {
    // Invalidate any in-flight refresh so it cannot restore a cleared session.
    sessionGeneration += 1;
  }
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
    if (refreshToken !== undefined) {
      if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      else localStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

type RefreshResult =
  | { status: 'ok'; token: string }
  | { status: 'expired' }
  | { status: 'error'; message: string };

let sessionGeneration = 0;
let refreshPromise: Promise<RefreshResult> | null = null;

export function getSessionGeneration(): number {
  return sessionGeneration;
}

function notifySessionExpired(reason = 'Your session has expired. Please log in again.'): void {
  setToken(null, null);
  try {
    sessionStorage.setItem(CRM_SESSION_EXPIRED_REASON_KEY, reason);
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(CRM_SESSION_EXPIRED_EVENT, { detail: { reason } }));
}

export async function refreshAccessToken(): Promise<RefreshResult> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return { status: 'expired' };

  if (!refreshPromise) {
    const gen = sessionGeneration;
    refreshPromise = fetch(`${CRM_API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res): Promise<RefreshResult> => {
        if (gen !== sessionGeneration) {
          return { status: 'expired' };
        }
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          return { status: 'expired' };
        }
        if (!res.ok) {
          return { status: 'error', message: `Session refresh unavailable (${res.status})` };
        }
        const data = await res.json().catch(() => null);
        if (!data?.token || gen !== sessionGeneration) {
          return { status: 'expired' };
        }
        setToken(data.token, data.refreshToken ?? refreshToken);
        return { status: 'ok', token: data.token as string };
      })
      .catch((): RefreshResult => ({
        status: 'error',
        message: 'Unable to reach authentication server. Please check your connection.',
      }))
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise!;
}

function normalizePath(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/api/v1/crm')) {
    return `${CRM_API_BASE}${path.slice('/api/v1/crm'.length)}`;
  }
  if (path.startsWith('/api')) return `${CRM_API_BASE}${path.replace(/^\/api/, '')}`;
  return `${CRM_API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {},
  _retried = false
): Promise<T> {
  const token = getToken();
  const requestId = generateRequestId();
  const method = (options.method || 'GET').toUpperCase();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    'X-Request-Id': requestId,
    'X-Source-App': 'CRM_ADMIN',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = normalizePath(path);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers,
      signal: options.signal ?? controller.signal,
    });
  } catch (err: any) {
    clearTimeout(timer);
    const msg =
      err?.name === 'AbortError'
        ? 'Request timed out. Please try again.'
        : 'Unable to reach CRM backend server. Please check your connection.';
    logApiFailure({ url, method, message: msg, requestId });
    throw new CrmApiError(msg, 0, requestId, err);
  }
  clearTimeout(timer);

  const responseRequestId = res.headers.get('X-Request-Id') || requestId;

  const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh');
  if (res.status === 401 && !isAuthEndpoint) {
    if (!_retried) {
      const refreshed = await refreshAccessToken();
      if (refreshed.status === 'ok') {
        return apiRequest<T>(path, options, true);
      }
      if (refreshed.status === 'expired') {
        logApiFailure({ url, method, statusCode: 401, message: 'Session expired', requestId: responseRequestId });
        notifySessionExpired();
        throw new CrmAuthError('Your session has expired. Please log in again.');
      }
      throw new Error(refreshed.message);
    }
    notifySessionExpired();
    throw new CrmAuthError('Your session has expired. Please log in again.');
  }

  const rawText = await res.text().catch(() => '');
  let data: any = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = {};
    }
  }
  if (!res.ok) {
    const message = data?.error || data?.message || `Request failed (${res.status})`;
    const serverReqId = data?.requestId || responseRequestId;
    logApiFailure({ url, method, statusCode: res.status, message, requestId: serverReqId });
    throw new CrmApiError(message, res.status, serverReqId);
  }
  return data as T;
}

/** Downloads a binary response, refreshing the session once if the access token has expired. */
export async function downloadFile(path: string, _retried = false): Promise<Blob> {
  const token = getToken();
  const res = await fetch(normalizePath(path), {
    headers: { 'X-Source-App': 'CRM_ADMIN', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (res.status === 401) {
    const refreshed: RefreshResult = _retried ? { status: 'expired' } : await refreshAccessToken();
    if (refreshed.status === 'ok') return downloadFile(path, true);
    if (refreshed.status === 'error') throw new CrmApiError(refreshed.message, 0);
    notifySessionExpired();
    throw new CrmAuthError();
  }
  if (!res.ok) throw new CrmApiError(`Download failed (${res.status})`, res.status);
  return res.blob();
}
