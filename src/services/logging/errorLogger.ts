import { emitClientLog } from './logger';

export const logFrontendError = (error: unknown, context = 'RUNTIME_ERROR'): void => {
  const err = error instanceof Error ? error : new Error(String(error));
  emitClientLog({
    level: 'error',
    category: context,
    message: err.message || 'Unexpected frontend error',
    metadata: {
      name: err.name,
    },
  });
};

export const installGlobalErrorHandlers = (): void => {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (event) => {
    logFrontendError(event.error || event.message, 'WINDOW_ERROR');
  });
  window.addEventListener('unhandledrejection', (event) => {
    logFrontendError(event.reason, 'UNHANDLED_REJECTION');
  });
};
