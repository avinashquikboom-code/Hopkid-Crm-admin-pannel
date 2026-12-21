import { emitClientLog } from './logger';

export const logApiFailure = (params: {
  url: string;
  method: string;
  statusCode?: number;
  message: string;
  requestId?: string;
}): void => {
  if (params.url.includes('/logs/client-events')) return;
  emitClientLog({
    level: params.statusCode && params.statusCode >= 500 ? 'error' : 'warn',
    category: 'API_FAILURE',
    message: `${params.method} ${params.url} failed: ${params.message}`,
    requestId: params.requestId,
    metadata: {
      url: params.url,
      method: params.method,
      statusCode: params.statusCode,
    },
  });
};
