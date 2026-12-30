import { z } from 'zod';
import { listOf, webhookLogSchema, webhookSchema } from '@/schemas';
import { apiRequest } from '@/shared/api/client';
import { http, parseResponse } from '@/shared/api/request';

const settingSchema = z.looseObject({ key: z.string(), value: z.record(z.string(), z.any()).catch({}) });
const deliverySchema = z.looseObject({
  log: z.looseObject({ status: z.string(), response_status: z.number().nullish(), duration_ms: z.number().nullish() }),
});

export interface WebhookInput {
  name: string;
  event_type: string;
  callback_url: string;
  http_method: string;
  auth_type: string;
  auth_config_json: string;
  headers_json: string;
  payload_template_json: string;
  secret_key: string;
  active: number;
}

export const settingsApi = {
  get: async (key: string) => (await http.get(`/settings/${key}`, settingSchema)).value,
  save: (key: string, category: string, value: Record<string, any>) => http.put(`/settings/${key}`, { category, value }),
};

export interface GstIntegrationConfig {
  provider: string;
  category: string;
  baseUrl: string;
  timeoutMs: number;
  enabled: boolean;
  hasApiKey: boolean;
  apiKeyMasked: string | null;
  source: 'settings' | 'env' | 'none';
  connectionStatus:
    | 'CONNECTED'
    | 'DISABLED'
    | 'CONFIGURATION_MISSING'
    | 'AUTH_FAILED'
    | 'PROVIDER_UNAVAILABLE';
  lastSuccessAt: string | null;
  lastTestAt: string | null;
  lastLookupAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  successCount: number;
  failureCount: number;
}

export const gstIntegrationApi = {
  get: () => apiRequest<{ success: boolean; config: GstIntegrationConfig }>('/settings/integrations/gstinapi'),
  save: (input: { baseUrl?: string; apiKey?: string; timeoutMs?: number; enabled?: boolean }) =>
    apiRequest<{ success: boolean; config: GstIntegrationConfig }>('/settings/integrations/gstinapi', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  test: () =>
    apiRequest<{ success: boolean; message: string; sample?: Record<string, any>; config: GstIntegrationConfig }>(
      '/settings/integrations/gstinapi/test',
      { method: 'POST', body: JSON.stringify({}) }
    ),
  reveal: () =>
    apiRequest<{ success: boolean; apiKey: string; source: 'settings' | 'env' | 'none' }>(
      '/settings/integrations/gstinapi/reveal',
      { method: 'POST', body: JSON.stringify({}) }
    ),
};

export type IntegrationConnectionStatus = GstIntegrationConfig['connectionStatus'];

export interface WhatsAppIntegrationConfig {
  provider: string;
  category: string;
  apiBaseUrl: string;
  apiVersion?: string;
  phoneNumberId: string;
  businessAccountId: string;
  metaAppId?: string;
  webhookCallbackUrl?: string;
  defaultTemplateName: string;
  defaultLanguageCode: string;
  timeoutMs: number;
  enabled: boolean;
  hasAccessToken: boolean;
  accessTokenMasked: string | null;
  hasWebhookVerifyToken: boolean;
  webhookVerifyTokenMasked: string | null;
  source: 'settings' | 'env' | 'none';
  connectionStatus: IntegrationConnectionStatus;
  lastSuccessAt: string | null;
  lastTestAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  successCount: number;
  failureCount: number;
}

export const whatsappIntegrationApi = {
  get: () => apiRequest<{ success: boolean; config: WhatsAppIntegrationConfig }>('/settings/integrations/whatsapp'),
  save: (input: {
    providerName?: string;
    apiBaseUrl?: string;
    apiVersion?: string;
    phoneNumberId?: string;
    businessAccountId?: string;
    metaAppId?: string;
    accessToken?: string;
    defaultTemplateName?: string;
    defaultLanguageCode?: string;
    webhookVerifyToken?: string;
    timeoutMs?: number;
    enabled?: boolean;
  }) =>
    apiRequest<{ success: boolean; config: WhatsAppIntegrationConfig }>('/settings/integrations/whatsapp', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  test: () =>
    apiRequest<{ success: boolean; message: string; config: WhatsAppIntegrationConfig }>(
      '/settings/integrations/whatsapp/test',
      { method: 'POST', body: JSON.stringify({}) }
    ),
  sendTest: (input: { countryCode: string; mobile: string }) =>
    apiRequest<{ success: boolean; message: string; messageId?: string | null; to?: string; config: WhatsAppIntegrationConfig }>(
      '/settings/integrations/whatsapp/send-test',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  reveal: (field: 'accessToken' | 'webhookVerifyToken' = 'accessToken') =>
    apiRequest<{ success: boolean; value: string; field: string; source: 'settings' | 'env' | 'none' }>(
      '/settings/integrations/whatsapp/reveal',
      { method: 'POST', body: JSON.stringify({ field }) }
    ),
};

export interface Msg91IntegrationConfig {
  provider: string;
  category: string;
  apiBaseUrl: string;
  senderId: string;
  otpTemplateId: string;
  invoiceTemplateId: string;
  route: string;
  timeoutMs: number;
  enabled: boolean;
  hasAuthKey: boolean;
  authKeyMasked: string | null;
  source: 'settings' | 'env' | 'none';
  connectionStatus: IntegrationConnectionStatus;
  lastSuccessAt: string | null;
  lastTestAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  successCount: number;
  failureCount: number;
}

export const msg91IntegrationApi = {
  get: () => apiRequest<{ success: boolean; config: Msg91IntegrationConfig }>('/settings/integrations/msg91'),
  save: (input: {
    apiBaseUrl?: string;
    senderId?: string;
    authKey?: string;
    otpTemplateId?: string;
    invoiceTemplateId?: string;
    route?: string;
    timeoutMs?: number;
    enabled?: boolean;
  }) =>
    apiRequest<{ success: boolean; config: Msg91IntegrationConfig }>('/settings/integrations/msg91', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  test: () =>
    apiRequest<{ success: boolean; message: string; balance?: string; config: Msg91IntegrationConfig }>(
      '/settings/integrations/msg91/test',
      { method: 'POST', body: JSON.stringify({}) }
    ),
  reveal: () =>
    apiRequest<{ success: boolean; value: string; source: 'settings' | 'env' | 'none' }>(
      '/settings/integrations/msg91/reveal',
      { method: 'POST', body: JSON.stringify({}) }
    ),
};

export interface S3IntegrationConfig {
  provider: string;
  category: string;
  region: string;
  bucket: string;
  endpoint: string;
  cdnBaseUrl: string;
  basePath: string;
  timeoutMs: number;
  enabled: boolean;
  hasAccessKeyId: boolean;
  accessKeyIdMasked: string | null;
  hasSecretAccessKey: boolean;
  secretAccessKeyMasked: string | null;
  source: 'settings' | 'env' | 'none';
  connectionStatus: 'CONNECTED' | 'NOT_CONNECTED' | 'DISABLED' | 'CONFIGURATION_ERROR';
  lastSuccessAt: string | null;
  lastTestAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  lastErrorCode: string | null;
  successCount: number;
  failureCount: number;
}

export const s3IntegrationApi = {
  get: () => apiRequest<{ success: boolean; config: S3IntegrationConfig }>('/settings/integrations/s3'),
  save: (input: {
    accessKeyId?: string;
    secretAccessKey?: string;
    region?: string;
    bucket?: string;
    endpoint?: string;
    cdnBaseUrl?: string;
    basePath?: string;
    timeoutMs?: number;
    enabled?: boolean;
  }) =>
    apiRequest<{ success: boolean; config: S3IntegrationConfig }>('/settings/integrations/s3', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  test: () =>
    apiRequest<{ success: boolean; message: string; config: S3IntegrationConfig }>(
      '/settings/integrations/s3/test',
      { method: 'POST', body: JSON.stringify({}) }
    ),
  reveal: (field: 'secretAccessKey' | 'accessKeyId' = 'secretAccessKey') =>
    apiRequest<{ success: boolean; value: string; field?: string; source: 'settings' | 'env' | 'none' }>(
      '/settings/integrations/s3/reveal',
      { method: 'POST', body: JSON.stringify({ field }) }
    ),
  upload: (file: File, module = 'uploads', access: 'public' | 'private' = 'public') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('module', module);
    fd.append('access', access);
    return apiRequest<{ success: boolean; file: Record<string, any> }>('/settings/integrations/s3/upload', {
      method: 'POST',
      body: fd,
    });
  },
  metadata: (key: string) =>
    apiRequest<{ success: boolean; metadata: Record<string, any> }>(
      `/settings/integrations/s3/metadata?key=${encodeURIComponent(key)}`
    ),
  signedUrl: (key: string, expiresIn = 300) =>
    apiRequest<{ success: boolean; key: string; url: string; expiresIn: number }>(
      `/settings/integrations/s3/signed-url?key=${encodeURIComponent(key)}&expiresIn=${expiresIn}`
    ),
  deleteObject: (key: string) =>
    apiRequest<{ success: boolean; deleted: boolean; key: string }>(
      `/settings/integrations/s3/object?key=${encodeURIComponent(key)}`,
      { method: 'DELETE' }
    ),
};

export interface RazorpayIntegrationConfig {
  provider: string;
  category: string;
  environment: 'test' | 'live';
  enabled: boolean;
  activeKeyId: string;
  activeHasKeySecret: boolean;
  testKeyId: string;
  hasTestKeySecret: boolean;
  testKeySecretMasked: string | null;
  liveKeyId: string;
  hasLiveKeySecret: boolean;
  liveKeySecretMasked: string | null;
  connectionStatus: 'CONNECTED' | 'DISABLED' | 'CONFIGURATION_MISSING' | 'AUTH_FAILED';
  lastTestAt: string | null;
  lastTestEnv: 'test' | 'live' | null;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  successCount: number;
  failureCount: number;
}

export interface RazorpayTransaction {
  id: number;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  orderId: number;
  orderNo: string;
  customerName: string;
  customerMobile: string | null;
  sourceChannel: string;
  environment: 'test' | 'live';
  isTest: boolean;
  amount: number;
  currency: string;
  status: string;
  method: string | null;
  errorDescription: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export const razorpayIntegrationApi = {
  get: () => apiRequest<{ success: boolean; config: RazorpayIntegrationConfig }>('/settings/integrations/razorpay'),
  save: (input: {
    environment?: 'test' | 'live';
    enabled?: boolean;
    testKeyId?: string;
    testKeySecret?: string;
    liveKeyId?: string;
    liveKeySecret?: string;
  }) =>
    apiRequest<{ success: boolean; config: RazorpayIntegrationConfig }>('/settings/integrations/razorpay', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  test: (environment?: 'test' | 'live') =>
    apiRequest<{ success: boolean; environment: 'test' | 'live'; message: string; config: RazorpayIntegrationConfig }>(
      '/settings/integrations/razorpay/test',
      { method: 'POST', body: JSON.stringify(environment ? { environment } : {}) }
    ),
  switchEnvironment: (environment: 'test' | 'live', confirmed = false) =>
    apiRequest<{ success: boolean; config: RazorpayIntegrationConfig }>(
      '/settings/integrations/razorpay/switch-environment',
      { method: 'POST', body: JSON.stringify({ environment, confirmed }) }
    ),
  transactions: (params: { environment?: string; status?: string; source?: string; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{ success: boolean; items: RazorpayTransaction[]; total: number }>(
      `/settings/integrations/razorpay/transactions${qs.toString() ? `?${qs}` : ''}`
    );
  },
};

export const webhooksApi = {
  list: async () => (await http.get('/webhooks', listOf(webhookSchema))).items,
  listLogs: async () => (await http.get('/webhook-logs', listOf(webhookLogSchema))).items,
  create: (input: WebhookInput) => http.post('/webhooks', input),
  update: (id: number, input: WebhookInput) => http.put(`/webhooks/${id}`, input),
  toggle: (id: number) => http.patch(`/webhooks/${id}/status`),
  remove: (id: number) => http.delete(`/webhooks/${id}`),
  test: async (id: number) => parseResponse(deliverySchema, await http.post(`/webhooks/${id}/test`, {}), '/webhooks/test').log,
  retry: async (logId: number) =>
    parseResponse(deliverySchema, await http.post(`/webhook-logs/${logId}/retry`), '/webhook-logs/retry').log,
};

/** `query` is an already encoded query string. */
export const activityLogsApi = {
  list: (query: string) => apiRequest(`/activity-logs?${query}`),
  stats: (query: string) => apiRequest(`/activity-logs/stats?${query}`),
  get: (id: number | string) => apiRequest(`/activity-logs/${id}`),
};
