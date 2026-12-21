import { emitClientLog } from './logger';

/**
 * Emits a client-side diagnostic marker for important admin actions.
 * Authoritative business audit records are always created by the backend.
 */
export const logAdminActionHint = (
  module: string,
  action: string,
  description: string,
  requestId?: string
): void => {
  emitClientLog({
    level: 'info',
    category: 'ADMIN_ACTION_HINT',
    message: description,
    requestId,
    metadata: { module, action },
  });
};
