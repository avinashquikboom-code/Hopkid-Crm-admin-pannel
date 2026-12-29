import React, { useEffect, useState } from 'react';
import {
  RiBankCardLine,
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiFileCopyLine,
  RiRefreshLine,
  RiSaveLine,
  RiShieldCheckLine,
} from '@remixicon/react';
import {
  razorpayIntegrationApi,
  type RazorpayIntegrationConfig,
} from '@/features/settings/api';
import { useToast } from '@/shared/context/ToastContext';

interface RazorpayDrawerProps {
  open: boolean;
  config: RazorpayIntegrationConfig | null;
  onClose: () => void;
  onUpdated: (config: RazorpayIntegrationConfig) => void;
}

const statusMeta: Record<
  RazorpayIntegrationConfig['connectionStatus'],
  { label: string; badgeClass: string }
> = {
  CONNECTED: { label: 'Connected', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  DISABLED: { label: 'Disabled', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  CONFIGURATION_MISSING: { label: 'Configuration Missing', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  AUTH_FAILED: { label: 'Authentication Failed', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const RazorpayDrawer: React.FC<RazorpayDrawerProps> = ({
  open,
  config,
  onClose,
  onUpdated,
}) => {
  const { showToast } = useToast();

  const [environment, setEnvironment] = useState<'test' | 'live'>('test');
  const [enabled, setEnabled] = useState(false);
  const [testKeyId, setTestKeyId] = useState('');
  const [testKeySecret, setTestKeySecret] = useState('');
  const [liveKeyId, setLiveKeyId] = useState('');
  const [liveKeySecret, setLiveKeySecret] = useState('');

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setEnvironment(config?.environment || 'test');
    setEnabled(Boolean(config?.enabled));
    setTestKeyId(config?.testKeyId || '');
    setTestKeySecret('');
    setLiveKeyId(config?.liveKeyId || '');
    setLiveKeySecret('');
    setError(null);
    setTestMessage(null);
  }, [open, config]);

  if (!open) return null;

  const badge = config ? statusMeta[config.connectionStatus] : statusMeta.CONFIGURATION_MISSING;

  const copyText = async (value: string, label: string) => {
    const text = value.trim();
    if (!text) {
      showToast(`${label} is empty.`, 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied successfully');
    } catch {
      showToast(`Failed to copy ${label}.`, 'error');
    }
  };

  const handleEnvironmentSelect = (nextEnv: 'test' | 'live') => {
    if (nextEnv === environment) return;
    if (nextEnv === 'live') {
      const ok = window.confirm(
        'Switch to LIVE MODE?\n\nLive Mode uses production Razorpay credentials and processes real customer payments. Make sure your Live Key ID and Key Secret are properly configured.'
      );
      if (!ok) return;
    }
    setEnvironment(nextEnv);
    setError(null);
    setTestMessage(null);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    setError(null);
    setTestMessage(null);

    const activeKeyId = (environment === 'live' ? liveKeyId : testKeyId).trim();
    if (environment === 'test' && activeKeyId && !activeKeyId.startsWith('rzp_test_')) {
      setError('Razorpay Test Key ID must start with "rzp_test_".');
      return;
    }
    if (environment === 'live' && activeKeyId && !activeKeyId.startsWith('rzp_live_')) {
      setError('Razorpay Live Key ID must start with "rzp_live_".');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, any> = {
        environment,
        enabled,
        testKeyId: testKeyId.trim(),
        liveKeyId: liveKeyId.trim(),
      };
      if (testKeySecret.trim()) payload.testKeySecret = testKeySecret.trim();
      if (liveKeySecret.trim()) payload.liveKeySecret = liveKeySecret.trim();

      const res = await razorpayIntegrationApi.save(payload);
      onUpdated(res.config);
      setTestKeySecret('');
      setLiveKeySecret('');
      showToast(`Razorpay configuration saved (${res.config.environment.toUpperCase()} MODE).`);
    } catch (err: any) {
      setError(err?.message || 'Failed to save Razorpay configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (testing) return;
    setError(null);
    setTestMessage(null);
    setTesting(true);
    try {
      const res = await razorpayIntegrationApi.test(environment);
      onUpdated(res.config);
      setTestMessage({ ok: true, text: res.message });
      showToast(res.message);
    } catch (err: any) {
      const msg = err?.message || 'Razorpay connection test failed.';
      setTestMessage({ ok: false, text: msg });
      // Refresh status counts from backend
      razorpayIntegrationApi.get().then((r) => onUpdated(r.config)).catch(() => {});
    } finally {
      setTesting(false);
    }
  };

  const isLive = environment === 'live';
  const currentKeyId = isLive ? liveKeyId : testKeyId;
  const setCurrentKeyId = isLive ? setLiveKeyId : setTestKeyId;
  const currentKeySecret = isLive ? liveKeySecret : testKeySecret;
  const setCurrentKeySecret = isLive ? setLiveKeySecret : setTestKeySecret;
  const hasSavedSecret = isLive ? Boolean(config?.hasLiveKeySecret) : Boolean(config?.hasTestKeySecret);
  const maskedSecret = isLive ? config?.liveKeySecretMasked : config?.testKeySecretMasked;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <form
        onSubmit={handleSave}
        role="dialog"
        aria-modal="true"
        aria-label="Configure Razorpay"
        className="relative z-10 flex h-full w-full max-w-[540px] flex-col bg-white shadow-2xl"
      >
        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF6F2] text-[#057A70]">
              <RiBankCardLine className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#242424]">Razorpay</h2>
                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.badgeClass}`}>
                  {badge.label}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold tracking-wide ${
                    config?.environment === 'live'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {config?.environment === 'live' ? 'LIVE MODE' : 'TEST MODE'}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                Payment Gateway Configuration
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Razorpay configuration"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] transition hover:bg-[#F1F5F9] hover:text-[#242424]"
          >
            <RiCloseLine className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <p className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-xs leading-relaxed text-[#545454]">
            Manage separate credentials for <strong>Test Mode</strong> and <strong>Live Mode</strong>. Secrets are encrypted at rest and never exposed to the browser. Leaving a secret blank retains the saved value.
          </p>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}

          {testMessage && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                testMessage.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {testMessage.ok ? (
                <RiCheckLine className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span className="min-w-0 break-words">{testMessage.text}</span>
            </div>
          )}

          {/* Environment Selection */}
          <div>
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
              Environment Selection
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleEnvironmentSelect('test')}
                className={`flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition ${
                  environment === 'test'
                    ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-300/30'
                    : 'border-[#E5E7EB] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <span className="text-xs font-extrabold text-[#242424]">Test Mode</span>
                <span className="mt-0.5 text-[11px] font-medium text-[#6B7280]">
                  Sandbox keys (`rzp_test_`)
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleEnvironmentSelect('live')}
                className={`flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition ${
                  environment === 'live'
                    ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-400/30'
                    : 'border-[#E5E7EB] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <span className="text-xs font-extrabold text-[#242424]">Live Mode</span>
                <span className="mt-0.5 text-[11px] font-medium text-[#6B7280]">
                  Production keys (`rzp_live_`)
                </span>
              </button>
            </div>
            {isLive && (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                <RiShieldCheckLine className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Live Mode processes real payments and never falls back to Test Mode.</span>
              </div>
            )}
          </div>

          {/* Selected Environment Credentials */}
          <div className="space-y-4 border-t border-[#E5E7EB] pt-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
              {isLive ? 'Live Credentials' : 'Test Credentials'}
            </p>

            <div>
              <label
                htmlFor="razorpay-key-id"
                className="mb-1.5 block text-xs font-bold text-[#545454]"
              >
                {isLive ? 'Razorpay Live Key ID' : 'Razorpay Test Key ID'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="razorpay-key-id"
                  type="text"
                  value={currentKeyId}
                  onChange={(e) => setCurrentKeyId(e.target.value)}
                  placeholder={isLive ? 'rzp_live_xxxxxxxxxxxx' : 'rzp_test_xxxxxxxxxxxx'}
                  autoComplete="off"
                  className="h-10 w-full min-w-0 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#242424] outline-none transition focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
                />
                <button
                  type="button"
                  onClick={() => void copyText(currentKeyId, isLive ? 'Live Key ID' : 'Test Key ID')}
                  title={`Copy ${isLive ? 'Live' : 'Test'} Key ID`}
                  aria-label={`Copy ${isLive ? 'Live' : 'Test'} Key ID`}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#6B7280] transition hover:border-[#3C9F89] hover:text-[#3C9F89]"
                >
                  <RiFileCopyLine className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="razorpay-key-secret"
                className="mb-1.5 block text-xs font-bold text-[#545454]"
              >
                {isLive ? 'Razorpay Live Key Secret' : 'Razorpay Test Key Secret'}
              </label>
              <input
                id="razorpay-key-secret"
                type="password"
                value={currentKeySecret}
                onChange={(e) => setCurrentKeySecret(e.target.value)}
                placeholder={
                  hasSavedSecret
                    ? `Saved (${maskedSecret || '••••'}) — leave blank to keep`
                    : `Enter ${isLive ? 'Live' : 'Test'} Key Secret`
                }
                autoComplete="new-password"
                className="h-10 w-full min-w-0 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#242424] outline-none transition focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
              />
              {hasSavedSecret && (
                <p className="mt-1 text-[11px] font-medium text-[#6B7280]">
                  Encrypted secret is stored ({maskedSecret || '••••'}). Leave blank to retain the existing secret.
                </p>
              )}
            </div>

            <label className="inline-flex cursor-pointer select-none items-center gap-2.5 pt-1">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] accent-[#3C9F89]"
              />
              <span className="text-xs font-bold text-[#242424]">Enable Integration</span>
            </label>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            disabled={testing || saving}
            onClick={() => void handleTest()}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#3C9F89] bg-white px-3.5 text-xs font-bold text-[#057A70] transition hover:bg-[#EAF6F2] disabled:opacity-60"
          >
            <RiRefreshLine className={`h-4 w-4 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'Testing...' : 'Test Connection'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving || testing}
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#545454] transition hover:bg-[#F1F5F9] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || testing}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#3C9F89] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#057A70] disabled:opacity-60"
            >
              {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
