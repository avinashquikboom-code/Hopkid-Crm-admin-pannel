export type ClientLogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface ClientLogEvent {
  sourceApplication?: string;
  level: ClientLogLevel;
  category: string;
  message: string;
  requestId?: string;
  route?: string;
  metadata?: Record<string, unknown>;
}

const LOG_ENDPOINT = (() => {
  const configured =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    (import.meta.env.VITE_CRM_API_URL as string | undefined);
  if (configured) {
    return `${configured.replace(/\/api\/v1(\/crm)?\/?$/, '').replace(/\/$/, '')}/api/v1/logs/client-events`;
  }
  return import.meta.env.DEV
    ? '/api/v1/logs/client-events'
    : 'https://api.hopkid.hariharibol.com/api/v1/logs/client-events';
})();
const MAX_QUEUE_SIZE = 25;
const SENSITIVE_KEY_RE = /^(password|token|accesstoken|refreshtoken|secret|authorization|card|cvv|pin|otp)$/i;

const redact = (value: unknown, depth = 0): unknown => {
  if (depth > 4 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : redact(v, depth + 1);
    }
    return out;
  }
  return value;
};

let queue: ClientLogEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

export const generateRequestId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const flush = async (): Promise<void> => {
  if (queue.length === 0) return;
  const batch = queue.splice(0, MAX_QUEUE_SIZE);
  const token = (() => {
    try {
      return localStorage.getItem('hopkid_crm_token');
    } catch {
      return null;
    }
  })();

  try {
    await fetch(LOG_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Source-App': 'CRM_ADMIN',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ events: batch }),
      keepalive: true,
    });
  } catch {
    // Drop silently on diagnostic transport failure so UI workflows are never blocked
  }
};

export const emitClientLog = (event: ClientLogEvent): void => {
  const safeEvent: ClientLogEvent = {
    sourceApplication: event.sourceApplication || 'CRM_ADMIN',
    level: event.level,
    category: event.category,
    message: event.message.slice(0, 500),
    requestId: event.requestId,
    route: event.route || (typeof window !== 'undefined' ? window.location.pathname : undefined),
    metadata: event.metadata ? (redact(event.metadata) as Record<string, unknown>) : undefined,
  };

  if (queue.length >= MAX_QUEUE_SIZE) queue.shift();
  queue.push(safeEvent);

  if (event.level === 'error') {
    void flush();
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      void flush();
    }, 3000);
  }
};

export const logger = {
  info: (category: string, message: string, metadata?: Record<string, unknown>, requestId?: string) =>
    emitClientLog({ level: 'info', category, message, metadata, requestId }),
  warn: (category: string, message: string, metadata?: Record<string, unknown>, requestId?: string) =>
    emitClientLog({ level: 'warn', category, message, metadata, requestId }),
  error: (category: string, message: string, metadata?: Record<string, unknown>, requestId?: string) =>
    emitClientLog({ level: 'error', category, message, metadata, requestId }),
};
