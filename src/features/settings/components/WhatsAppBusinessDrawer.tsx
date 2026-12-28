import React, { useEffect, useMemo, useState } from 'react';
import {
  RiCheckLine,
  RiCloseLine,
  RiFileCopyLine,
  RiPlugLine,
  RiShieldCheckLine,
  RiWhatsappLine,
} from '@remixicon/react';
import { CRM_API_BASE } from '@/shared/api/client';
import { whatsappIntegrationApi } from '@/features/settings/api';

function buildWebhookCallbackUrl(serverUrl: string | undefined, apiBase: string): string {
  const raw = String(serverUrl || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(raw)) return raw;
  const trimmedBase = String(apiBase || '').trim().replace(/\/+$/, '');
  const originMatch = trimmedBase.match(/^(https?:\/\/[^/]+)/i);
  const origin = originMatch
    ? originMatch[1]
    : typeof window !== 'undefined'
      ? window.location.origin
      : '';
  return `${origin.replace(/\/+$/, '')}/api/v1/webhooks/whatsapp`;
}

export interface SharedWhatsAppConfig {
  provider: string;
  apiBaseUrl: string;
  apiVersion?: string;
  phoneNumberId: string;
  businessAccountId: string;
  metaAppId?: string;
  webhookCallbackUrl?: string;
  enabled: boolean;
  hasAccessToken: boolean;
  accessTokenMasked: string | null;
  hasWebhookVerifyToken: boolean;
  webhookVerifyTokenMasked: string | null;
  connectionStatus: string;
  lastSuccessAt: string | null;
  lastError: string | null;
}

export interface WhatsAppSavePayload {
  accessToken?: string;
  phoneNumberId: string;
  businessAccountId: string;
  metaAppId: string;
  webhookVerifyToken?: string;
  apiVersion: string;
}

interface WhatsAppBusinessDrawerProps {
  open: boolean;
  onClose: () => void;
  config: SharedWhatsAppConfig | null;
  loading?: boolean;
  onSave: (payload: WhatsAppSavePayload) => Promise<void>;
  onTest: () => Promise<{ ok: boolean; message: string }>;
}

const API_VERSIONS = ['v21.0', 'v20.0', 'v19.0', 'v18.0'];

export const WhatsAppBusinessDrawer: React.FC<WhatsAppBusinessDrawerProps> = ({
  open,
  onClose,
  config,
  loading = false,
  onSave,
  onTest,
}) => {
  const [accessToken, setAccessToken] = useState('');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [businessAccountId, setBusinessAccountId] = useState('');
  const [metaAppId, setMetaAppId] = useState('');
  const [webhookVerifyToken, setWebhookVerifyToken] = useState('');
  const [apiVersion, setApiVersion] = useState('v20.0');

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyBusy, setCopyBusy] = useState<string | null>(null);

  const copyField = async (value: string, label: string) => {
    const text = String(value || '').trim();
    if (!text) {
      setError(`${label} is empty.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setError(null);
      setSuccess('Copied successfully');
      setTimeout(() => setSuccess((cur) => (cur === 'Copied successfully' ? null : cur)), 2500);
    } catch {
      setError(`Failed to copy ${label}.`);
    }
  };

  const copySecret = async (
    field: 'accessToken' | 'webhookVerifyToken',
    typedValue: string,
    hasSaved: boolean,
    label: string,
  ) => {
    if (typedValue.trim()) {
      await copyField(typedValue, label);
      return;
    }
    if (!hasSaved) {
      setError(`${label} is not configured.`);
      return;
    }
    setCopyBusy(field);
    try {
      const res = await whatsappIntegrationApi.reveal(field);
      const val = res.value || '';
      if (!val) throw new Error(`${label} unavailable.`);
      await navigator.clipboard.writeText(val);
      setError(null);
      setSuccess('Copied successfully');
      setTimeout(() => setSuccess((cur) => (cur === 'Copied successfully' ? null : cur)), 2500);
    } catch (err: any) {
      setError(err?.message || `Failed to copy ${label}.`);
    } finally {
      setCopyBusy(null);
    }
  };

  const renderCopyBtn = (label: string, onClick: () => void, disabled?: boolean) => (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={`Copy ${label}`}
      aria-label={`Copy ${label}`}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D1D5DB] bg-white text-[#6B7280] transition hover:border-[#3C9F89] hover:text-[#3C9F89] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
    >
      <RiFileCopyLine className="h-4 w-4" />
    </button>
  );

  const initialSnapshot = useMemo(
    () => ({
      phoneNumberId: config?.phoneNumberId || '',
      businessAccountId: config?.businessAccountId || '',
      metaAppId: config?.metaAppId || '',
      apiVersion: config?.apiVersion || 'v20.0',
    }),
    [config],
  );

  useEffect(() => {
    if (!open) return;
    setAccessToken('');
    setPhoneNumberId(initialSnapshot.phoneNumberId);
    setBusinessAccountId(initialSnapshot.businessAccountId);
    setMetaAppId(initialSnapshot.metaAppId);
    setWebhookVerifyToken('');
    setApiVersion(initialSnapshot.apiVersion);
    setError(null);
    setSuccess(null);
    setTestResult(null);
  }, [open, initialSnapshot]);

  const isDirty =
    accessToken.trim().length > 0 ||
    webhookVerifyToken.trim().length > 0 ||
    phoneNumberId !== initialSnapshot.phoneNumberId ||
    businessAccountId !== initialSnapshot.businessAccountId ||
    metaAppId !== initialSnapshot.metaAppId ||
    apiVersion !== initialSnapshot.apiVersion;

  const requestClose = () => {
    if (saving || testing) return;
    if (isDirty && !window.confirm('You have unsaved changes. Discard them and close?')) return;
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  });

  if (!open) return null;

  const isConnected = config?.connectionStatus === 'CONNECTED';
  const callbackUrl = buildWebhookCallbackUrl(config?.webhookCallbackUrl, CRM_API_BASE);

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!phoneNumberId.trim()) {
      setError('Phone Number ID is required.');
      return;
    }
    if (!config?.hasAccessToken && !accessToken.trim()) {
      setError('Access Token is required.');
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const payload: WhatsAppSavePayload = {
        phoneNumberId: phoneNumberId.trim(),
        businessAccountId: businessAccountId.trim(),
        metaAppId: metaAppId.trim(),
        apiVersion: apiVersion.trim() || 'v20.0',
      };
      if (accessToken.trim()) payload.accessToken = accessToken.trim();
      if (webhookVerifyToken.trim()) payload.webhookVerifyToken = webhookVerifyToken.trim();
      await onSave(payload);
      setAccessToken('');
      setWebhookVerifyToken('');
      setSuccess('WhatsApp Business configuration saved securely.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save WhatsApp Business configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (testing || saving) return;
    setTesting(true);
    setError(null);
    setTestResult(null);
    try {
      const res = await onTest();
      setTestResult(res);
    } catch (err: any) {
      setTestResult({ ok: false, message: err?.message || 'Connection test failed.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp Business Messaging Configuration"
      onClick={requestClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full flex-col bg-white shadow-2xl sm:w-[580px] sm:max-w-[90vw]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
              <RiWhatsappLine className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#1F2937]">WhatsApp Business</h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                    isConnected
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isConnected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  {isConnected ? 'Connected' : 'Not Connected'}
                </span>
              </div>
              <p className="text-xs font-bold text-[#3C9F89]">Messaging Configuration</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#6B7280]">
                Manage API keys, environment settings and credentials. Passwords and tokens are masked for security.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close WhatsApp Business drawer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
          >
            <RiCloseLine className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          {loading ? (
            <div className="py-12 text-center text-xs font-semibold text-[#6B7280]">
              Loading configuration...
            </div>
          ) : (
            <>
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}
              {success && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                  {success}
                </div>
              )}
              {testResult && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    testResult.ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {testResult.message}
                </div>
              )}

              <div>
                <h3 className="mb-3.5 text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                  CREDENTIALS &amp; PARAMETERS
                </h3>
                <div className="space-y-4">
                  {/* Access Token */}
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label htmlFor="wa-access-token" className="text-xs font-bold text-[#374151]">
                        Access Token {!config?.hasAccessToken && <span className="text-rose-500">*</span>}
                      </label>
                      {config?.hasAccessToken && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold text-[#3C9F89]">
                          <RiShieldCheckLine className="h-3 w-3" />
                          Saved ({config.accessTokenMasked})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="wa-access-token"
                        type="password"
                        value={accessToken}
                        onChange={(e) => setAccessToken(e.target.value)}
                        autoComplete="new-password"
                        placeholder={
                          config?.hasAccessToken
                            ? 'Leave blank to keep saved secret'
                            : 'Enter permanent Meta access token'
                        }
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
                      />
                      {renderCopyBtn(
                        'Access Token',
                        () => void copySecret('accessToken', accessToken, !!config?.hasAccessToken, 'Access Token'),
                        copyBusy === 'accessToken' || (!accessToken.trim() && !config?.hasAccessToken),
                      )}
                    </div>
                  </div>

                  {/* Phone Number ID */}
                  <div>
                    <label htmlFor="wa-phone-id" className="mb-1 block text-xs font-bold text-[#374151]">
                      Phone Number ID <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="wa-phone-id"
                        type="text"
                        value={phoneNumberId}
                        onChange={(e) => setPhoneNumberId(e.target.value)}
                        placeholder="e.g. 123456789012345"
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
                      />
                      {renderCopyBtn('Phone Number ID', () => void copyField(phoneNumberId, 'Phone Number ID'), !phoneNumberId.trim())}
                    </div>
                  </div>

                  {/* Business Account ID */}
                  <div>
                    <label htmlFor="wa-business-id" className="mb-1 block text-xs font-bold text-[#374151]">
                      Business Account ID
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="wa-business-id"
                        type="text"
                        value={businessAccountId}
                        onChange={(e) => setBusinessAccountId(e.target.value)}
                        placeholder="e.g. 987654321098765"
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
                      />
                      {renderCopyBtn('Business Account ID', () => void copyField(businessAccountId, 'Business Account ID'), !businessAccountId.trim())}
                    </div>
                  </div>

                  {/* Meta App ID */}
                  <div>
                    <label htmlFor="wa-app-id" className="mb-1 block text-xs font-bold text-[#374151]">
                      Meta App ID
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="wa-app-id"
                        type="text"
                        value={metaAppId}
                        onChange={(e) => setMetaAppId(e.target.value)}
                        placeholder="e.g. 112233445566778"
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
                      />
                      {renderCopyBtn('Meta App ID', () => void copyField(metaAppId, 'Meta App ID'), !metaAppId.trim())}
                    </div>
                  </div>

                  {/* Webhook Verify Token */}
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label htmlFor="wa-webhook-token" className="text-xs font-bold text-[#374151]">
                        Webhook Verify Token
                      </label>
                      {config?.hasWebhookVerifyToken && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold text-[#3C9F89]">
                          <RiShieldCheckLine className="h-3 w-3" />
                          Saved ({config.webhookVerifyTokenMasked})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="wa-webhook-token"
                        type="password"
                        value={webhookVerifyToken}
                        onChange={(e) => setWebhookVerifyToken(e.target.value)}
                        autoComplete="new-password"
                        placeholder={
                          config?.hasWebhookVerifyToken
                            ? 'Leave blank to keep saved secret'
                            : 'Enter webhook verify token'
                        }
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
                      />
                      {renderCopyBtn(
                        'Webhook Verify Token',
                        () => void copySecret('webhookVerifyToken', webhookVerifyToken, !!config?.hasWebhookVerifyToken, 'Webhook Verify Token'),
                        copyBusy === 'webhookVerifyToken' || (!webhookVerifyToken.trim() && !config?.hasWebhookVerifyToken),
                      )}
                    </div>
                  </div>

                  {/* API Version */}
                  <div>
                    <label htmlFor="wa-api-version" className="mb-1 block text-xs font-bold text-[#374151]">
                      API Version
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        id="wa-api-version"
                        value={apiVersion}
                        onChange={(e) => setApiVersion(e.target.value)}
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
                      >
                        {API_VERSIONS.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                      {renderCopyBtn('API Version', () => void copyField(apiVersion, 'API Version'))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Read-only Webhook Callback URL Card */}
              <div className="rounded-xl border border-[#3C9F89]/25 bg-[#EBF7F4] p-3.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#3C9F89]">
                  Meta Webhook Callback URL
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-[#3C9F89]/20 bg-white px-3 py-2">
                  <code className="min-w-0 truncate text-[11px] font-semibold text-[#1F2937]">
                    {callbackUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyCallback()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold text-[#3C9F89] hover:bg-[#EBF7F4] cursor-pointer"
                  >
                    {copied ? <RiCheckLine className="h-3.5 w-3.5" /> : <RiFileCopyLine className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#4B5563]">
                  Configure this URL inside your Meta Developer App webhook settings.
                </p>
              </div>

              {/* Test Connection */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
                <div>
                  <p className="text-xs font-bold text-[#1F2937]">Verify Connection</p>
                  <p className="text-[11px] text-[#6B7280]">
                    Tests saved credentials live against the Meta Graph API.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={testing || saving || !config?.hasAccessToken}
                  onClick={() => void handleTest()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3.5 text-xs font-bold text-[#3C9F89] hover:bg-[#EBF7F4] disabled:opacity-50 cursor-pointer"
                >
                  <RiPlugLine className="h-4 w-4" />
                  {testing ? 'Testing...' : 'Test Connection'}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            disabled={saving || testing}
            onClick={requestClose}
            className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-5 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || testing || loading}
            className="h-10 rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white shadow-sm hover:bg-[#278B77] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
};
