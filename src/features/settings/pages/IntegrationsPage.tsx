import React, { useEffect, useState } from 'react';
import {
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiEyeOffLine,
  RiRefreshLine,
  RiSaveLine,
  RiSettings3Line,
  RiShieldCheckLine,
} from '@remixicon/react';
import { gstIntegrationApi, settingsApi, type GstIntegrationConfig } from '@/features/settings/api';
import { useToast } from '@/shared/context/ToastContext';

const formatTimestamp = (iso: string | null) => {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const statusMeta: Record<
  GstIntegrationConfig['connectionStatus'],
  { label: string; badgeClass: string }
> = {
  CONNECTED: { label: 'Connected', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  DISABLED: { label: 'Disabled', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  CONFIGURATION_MISSING: { label: 'Configuration Missing', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  AUTH_FAILED: { label: 'Authentication Failed', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  PROVIDER_UNAVAILABLE: { label: 'Provider Unavailable', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const IntegrationsPage: React.FC = () => {
  const { showToast } = useToast();

  const [gstConfig, setGstConfig] = useState<GstIntegrationConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  // Configuration Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [baseUrl, setBaseUrl] = useState('https://www.gstinapi.in');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [timeoutMs, setTimeoutMs] = useState('15000');
  const [enabled, setEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Existing generic CRM integrations settings
  const [otherConfig, setOtherConfig] = useState<Record<string, any>>({});

  const loadAll = async () => {
    setLoading(true);
    try {
      const [gstRes, misc] = await Promise.allSettled([
        gstIntegrationApi.get(),
        settingsApi.get('integrations'),
      ]);
      if (gstRes.status === 'fulfilled' && gstRes.value?.config) {
        setGstConfig(gstRes.value.config);
      } else if (gstRes.status === 'rejected') {
        showToast(gstRes.reason?.message || 'Failed to load GSTINAPI integration.', 'error');
      }
      if (misc.status === 'fulfilled') {
        setOtherConfig(misc.value || {});
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const openDrawer = () => {
    setBaseUrl(gstConfig?.baseUrl || 'https://www.gstinapi.in');
    setApiKey('');
    setShowApiKey(false);
    setTimeoutMs(String(gstConfig?.timeoutMs ?? 15000));
    setEnabled(Boolean(gstConfig?.enabled));
    setDrawerError(null);
    setTestResult(null);
    setDrawerOpen(true);
  };

  const handleToggleEnabled = async () => {
    if (!gstConfig || toggling) return;
    setToggling(true);
    try {
      const res = await gstIntegrationApi.save({ enabled: !gstConfig.enabled });
      setGstConfig(res.config);
      showToast(`GSTINAPI.in ${res.config.enabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update integration status.', 'error');
    } finally {
      setToggling(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setDrawerError(null);
    setTestResult(null);
    try {
      const payload: { baseUrl: string; timeoutMs: number; enabled: boolean; apiKey?: string } = {
        baseUrl: baseUrl.trim(),
        timeoutMs: Number(timeoutMs) || 15000,
        enabled,
      };
      if (apiKey.trim()) payload.apiKey = apiKey.trim();
      const res = await gstIntegrationApi.save(payload);
      setGstConfig(res.config);
      setApiKey('');
      setShowApiKey(false);
      showToast('GSTINAPI.in configuration saved securely.');
    } catch (err: any) {
      setDrawerError(err?.message || 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    if (testing) return;
    setTesting(true);
    setDrawerError(null);
    setTestResult(null);
    try {
      const res = await gstIntegrationApi.test();
      if (res.config) setGstConfig(res.config);
      setTestResult({ ok: true, message: res.message || 'GSTINAPI connection successful.' });
      showToast('GSTINAPI connection successful.');
    } catch (err: any) {
      const msg = err?.message || 'Unable to connect to GSTINAPI. Please verify API configuration.';
      setTestResult({ ok: false, message: msg });
      if (err?.data?.config) setGstConfig(err.data.config);
      void gstIntegrationApi.get().then((r) => setGstConfig(r.config)).catch(() => undefined);
    } finally {
      setTesting(false);
    }
  };

  const handleSaveOtherConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await settingsApi.save('integrations', 'integration', otherConfig);
      showToast('Integrations saved');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save settings', 'error');
    }
  };

  const status = gstConfig ? statusMeta[gstConfig.connectionStatus] : statusMeta.CONFIGURATION_MISSING;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Integrations</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Manage GST verification, HK E-Commerce, HRM Commission, and Barcode sync
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-bold text-[#374151] hover:border-[#3BA38B] hover:text-[#057A70] cursor-pointer disabled:opacity-60"
        >
          <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Dedicated Integration Cards Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
                <RiShieldCheckLine className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#242424]">GSTINAPI.in – GST Verification</h2>
                <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                  Automatically fetch and verify Indian supplier GST registration details using GSTIN.
                </p>
              </div>
            </div>
            <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${status.badgeClass}`}>
              {status.label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-[11px]">
            <div>
              <span className="block text-[#6B7280]">Provider</span>
              <span className="font-bold text-[#242424]">{gstConfig?.provider || 'GSTINAPI.in'}</span>
            </div>
            <div>
              <span className="block text-[#6B7280]">Category</span>
              <span className="font-bold text-[#242424]">{gstConfig?.category || 'GST Verification'}</span>
            </div>
            <div>
              <span className="block text-[#6B7280]">Last Verified</span>
              <span className="font-bold text-[#242424]">{formatTimestamp(gstConfig?.lastSuccessAt || null)}</span>
            </div>
            <div>
              <span className="block text-[#6B7280]">Lookups (OK / Fail)</span>
              <span className="font-bold text-[#242424]">
                {gstConfig?.successCount ?? 0} / {gstConfig?.failureCount ?? 0}
              </span>
            </div>
            {gstConfig?.lastErrorAt && (
              <div className="col-span-2 text-rose-700">
                <span className="font-bold">Last Error ({formatTimestamp(gstConfig.lastErrorAt)}):</span>{' '}
                {gstConfig.lastError || 'Unknown error'}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#374151] select-none">
              <input
                type="checkbox"
                checked={Boolean(gstConfig?.enabled)}
                disabled={loading || toggling}
                onChange={() => void handleToggleEnabled()}
                className="h-4 w-4 rounded accent-[#2A9D8F]"
              />
              <span>{gstConfig?.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
            <button
              type="button"
              onClick={openDrawer}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2A9D8F] px-4 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer disabled:opacity-60"
            >
              <RiSettings3Line className="h-4 w-4" />
              Configure
            </button>
          </div>
        </div>
      </div>

      {/* Existing Generic Integration Settings (preserved) */}
      {Object.keys(otherConfig).length > 0 && (
        <form onSubmit={handleSaveOtherConfig} className="max-w-2xl rounded-2xl border border-[#EBEBEB] bg-white p-6 space-y-4">
          <h2 className="text-sm font-extrabold text-[#242424]">Other Integration Settings</h2>
          {Object.entries(otherConfig).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 border-b border-[#EBEBEB] pb-3">
              <label className="text-xs font-extrabold text-[#242424] uppercase">{k.replace(/([A-Z])/g, ' $1')}</label>
              {typeof v === 'boolean' ? (
                <input
                  type="checkbox"
                  checked={v}
                  onChange={(e) => setOtherConfig({ ...otherConfig, [k]: e.target.checked })}
                  className="h-4 w-4 accent-[#3BA38B]"
                />
              ) : (
                <input
                  type="text"
                  value={Array.isArray(v) ? v.join(', ') : String(v ?? '')}
                  onChange={(e) =>
                    setOtherConfig({
                      ...otherConfig,
                      [k]: Array.isArray(v) ? e.target.value.split(',').map((s) => s.trim()) : e.target.value,
                    })
                  }
                  className="w-72 rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-1.5 text-xs font-semibold"
                />
              )}
            </div>
          ))}
          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer"
            >
              <RiSaveLine className="h-4 w-4" /> Save Configuration
            </button>
          </div>
        </form>
      )}

      {/* Right-Side Configuration Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#242424]">Configure GSTINAPI.in</h2>
                <p className="text-[11px] font-medium text-[#6B7280]">
                  Credentials are encrypted at rest and never exposed in the browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {drawerError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 font-semibold text-rose-700">
                  <RiErrorWarningLine className="h-4 w-4 shrink-0" />
                  <span>{drawerError}</span>
                </div>
              )}

              {testResult && (
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 font-semibold ${
                    testResult.ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {testResult.ok ? (
                    <RiCheckLine className="h-4 w-4 shrink-0" />
                  ) : (
                    <RiErrorWarningLine className="h-4 w-4 shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}

              <div>
                <label className="mb-1 block font-bold text-[#374151]">API Provider</label>
                <input
                  readOnly
                  disabled
                  value="GSTINAPI.in"
                  className="h-10 w-full cursor-not-allowed rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-bold text-[#4B5563]"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#374151]">API Base URL</label>
                <input
                  type="url"
                  required
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://www.gstinapi.in"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#2A9D8F]"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#374151]">
                  API Key {gstConfig?.hasApiKey && (
                    <span className="ml-1 font-mono text-[10px] text-[#057A70]">
                      (Saved: {gstConfig.apiKeyMasked} · {gstConfig.source === 'env' ? 'ENV' : 'DB'})
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={gstConfig?.hasApiKey ? 'Leave blank to keep existing key' : 'Enter GSTINAPI.in API key'}
                    autoComplete="new-password"
                    className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3 pr-10 font-mono font-semibold outline-none focus:border-[#2A9D8F]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((s) => !s)}
                    title={showApiKey ? 'Hide API Key' : 'Show API Key'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    {showApiKey ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#374151]">Request Timeout (ms)</label>
                <input
                  type="number"
                  min={3000}
                  max={30000}
                  step={1000}
                  value={timeoutMs}
                  onChange={(e) => setTimeoutMs(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#2A9D8F]"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 font-bold text-[#374151]">
                <span>Integration Status ({enabled ? 'Enabled' : 'Disabled'})</span>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#2A9D8F]"
                />
              </label>

              {/* Monitoring details */}
              <div className="space-y-1.5 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-[11px] text-[#4B5563]">
                <p className="font-extrabold text-[#242424] uppercase text-[10px]">Connection Monitoring</p>
                <div className="flex justify-between"><span>Last Test:</span><span className="font-semibold">{formatTimestamp(gstConfig?.lastTestAt || null)}</span></div>
                <div className="flex justify-between"><span>Last Lookup:</span><span className="font-semibold">{formatTimestamp(gstConfig?.lastLookupAt || null)}</span></div>
                <div className="flex justify-between"><span>Last Error:</span><span className="font-semibold">{formatTimestamp(gstConfig?.lastErrorAt || null)}</span></div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void handleTestConnection()}
                  disabled={testing || saving}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2A9D8F] bg-white px-4 font-bold text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer disabled:opacity-60"
                >
                  {testing && <RiRefreshLine className="h-4 w-4 animate-spin" />}
                  {testing ? 'Testing...' : 'Test Connection'}
                </button>
                <button
                  type="submit"
                  disabled={saving || testing}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2A9D8F] px-5 font-extrabold text-white hover:bg-[#057A70] cursor-pointer disabled:opacity-60"
                >
                  {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
                  {saving ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
