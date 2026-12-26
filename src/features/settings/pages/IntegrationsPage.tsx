import React, { useEffect, useState } from 'react';
import {
  RiCheckLine,
  RiCloseLine,
  RiCloudLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiEyeOffLine,
  RiMessage2Line,
  RiRefreshLine,
  RiSaveLine,
  RiSettings3Line,
  RiShieldCheckLine,
  RiWhatsappLine,
} from '@remixicon/react';
import {
  gstIntegrationApi,
  msg91IntegrationApi,
  s3IntegrationApi,
  settingsApi,
  whatsappIntegrationApi,
  type GstIntegrationConfig,
  type IntegrationConnectionStatus,
  type Msg91IntegrationConfig,
  type S3IntegrationConfig,
  type WhatsAppIntegrationConfig,
} from '@/features/settings/api';
import { useToast } from '@/shared/context/ToastContext';

type DrawerKind = 'gstinapi' | 'whatsapp' | 'msg91' | 's3' | null;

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

const statusMeta: Record<IntegrationConnectionStatus, { label: string; badgeClass: string }> = {
  CONNECTED: { label: 'Connected', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  DISABLED: { label: 'Disabled', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  CONFIGURATION_MISSING: { label: 'Configuration Missing', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  AUTH_FAILED: { label: 'Authentication Failed', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  PROVIDER_UNAVAILABLE: { label: 'Provider Unavailable', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const s3StatusMeta: Record<S3IntegrationConfig['connectionStatus'], { label: string; badgeClass: string }> = {
  CONNECTED: { label: 'Connected', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  NOT_CONNECTED: { label: 'Not Connected', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  DISABLED: { label: 'Disabled', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  CONFIGURATION_ERROR: { label: 'Configuration Error', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const IntegrationsPage: React.FC = () => {
  const { showToast } = useToast();

  const [gstConfig, setGstConfig] = useState<GstIntegrationConfig | null>(null);
  const [waConfig, setWaConfig] = useState<WhatsAppIntegrationConfig | null>(null);
  const [msg91Config, setMsg91Config] = useState<Msg91IntegrationConfig | null>(null);
  const [s3Config, setS3Config] = useState<S3IntegrationConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<DrawerKind>(null);

  const [activeDrawer, setActiveDrawer] = useState<DrawerKind>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // GSTINAPI form state
  const [gstBaseUrl, setGstBaseUrl] = useState('https://www.gstinapi.in');
  const [gstApiKey, setGstApiKey] = useState('');
  const [showGstApiKey, setShowGstApiKey] = useState(false);
  const [gstTimeoutMs, setGstTimeoutMs] = useState('15000');
  const [gstEnabled, setGstEnabled] = useState(false);

  // WhatsApp form state
  const [waProviderName, setWaProviderName] = useState('Meta Cloud API');
  const [waBaseUrl, setWaBaseUrl] = useState('https://graph.facebook.com/v20.0');
  const [waPhoneNumberId, setWaPhoneNumberId] = useState('');
  const [waBusinessAccountId, setWaBusinessAccountId] = useState('');
  const [waAccessToken, setWaAccessToken] = useState('');
  const [showWaToken, setShowWaToken] = useState(false);
  const [waTemplateName, setWaTemplateName] = useState('');
  const [waLanguageCode, setWaLanguageCode] = useState('en');
  const [waWebhookToken, setWaWebhookToken] = useState('');
  const [showWaWebhookToken, setShowWaWebhookToken] = useState(false);
  const [waTimeoutMs, setWaTimeoutMs] = useState('15000');
  const [waEnabled, setWaEnabled] = useState(false);

  // MSG91 form state
  const [msg91BaseUrl, setMsg91BaseUrl] = useState('https://control.msg91.com/api/v5');
  const [msg91SenderId, setMsg91SenderId] = useState('');
  const [msg91AuthKey, setMsg91AuthKey] = useState('');
  const [showMsg91AuthKey, setShowMsg91AuthKey] = useState(false);
  const [msg91OtpTemplateId, setMsg91OtpTemplateId] = useState('');
  const [msg91InvoiceTemplateId, setMsg91InvoiceTemplateId] = useState('');
  const [msg91Route, setMsg91Route] = useState('4');
  const [msg91TimeoutMs, setMsg91TimeoutMs] = useState('15000');
  const [msg91Enabled, setMsg91Enabled] = useState(false);

  // Amazon S3 form state
  const [s3AccessKeyId, setS3AccessKeyId] = useState('');
  const [showS3AccessKey, setShowS3AccessKey] = useState(false);
  const [s3SecretKey, setS3SecretKey] = useState('');
  const [showS3SecretKey, setShowS3SecretKey] = useState(false);
  const [s3Region, setS3Region] = useState('ap-south-1');
  const [s3Bucket, setS3Bucket] = useState('');
  const [s3Endpoint, setS3Endpoint] = useState('');
  const [s3CdnBaseUrl, setS3CdnBaseUrl] = useState('');
  const [s3BasePath, setS3BasePath] = useState('hopkid');
  const [s3Enabled, setS3Enabled] = useState(false);

  // Existing generic CRM integrations settings
  const [otherConfig, setOtherConfig] = useState<Record<string, any>>({});

  const loadAll = async () => {
    setLoading(true);
    try {
      const [gstRes, waRes, msg91Res, s3Res, misc] = await Promise.allSettled([
        gstIntegrationApi.get(),
        whatsappIntegrationApi.get(),
        msg91IntegrationApi.get(),
        s3IntegrationApi.get(),
        settingsApi.get('integrations'),
      ]);
      if (gstRes.status === 'fulfilled' && gstRes.value?.config) {
        setGstConfig(gstRes.value.config);
      } else if (gstRes.status === 'rejected') {
        showToast(gstRes.reason?.message || 'Failed to load GSTINAPI integration.', 'error');
      }
      if (waRes.status === 'fulfilled' && waRes.value?.config) {
        setWaConfig(waRes.value.config);
      } else if (waRes.status === 'rejected') {
        showToast(waRes.reason?.message || 'Failed to load WhatsApp integration.', 'error');
      }
      if (msg91Res.status === 'fulfilled' && msg91Res.value?.config) {
        setMsg91Config(msg91Res.value.config);
      } else if (msg91Res.status === 'rejected') {
        showToast(msg91Res.reason?.message || 'Failed to load MSG91 integration.', 'error');
      }
      if (s3Res.status === 'fulfilled' && s3Res.value?.config) {
        setS3Config(s3Res.value.config);
      } else if (s3Res.status === 'rejected') {
        showToast(s3Res.reason?.message || 'Failed to load Amazon S3 integration.', 'error');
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

  const openDrawer = (kind: Exclude<DrawerKind, null>) => {
    setDrawerError(null);
    setTestResult(null);
    if (kind === 'gstinapi') {
      setGstBaseUrl(gstConfig?.baseUrl || 'https://www.gstinapi.in');
      setGstApiKey('');
      setShowGstApiKey(false);
      setGstTimeoutMs(String(gstConfig?.timeoutMs ?? 15000));
      setGstEnabled(Boolean(gstConfig?.enabled));
    } else if (kind === 'whatsapp') {
      setWaProviderName(waConfig?.provider || 'Meta Cloud API');
      setWaBaseUrl(waConfig?.apiBaseUrl || 'https://graph.facebook.com/v20.0');
      setWaPhoneNumberId(waConfig?.phoneNumberId || '');
      setWaBusinessAccountId(waConfig?.businessAccountId || '');
      setWaAccessToken('');
      setShowWaToken(false);
      setWaTemplateName(waConfig?.defaultTemplateName || '');
      setWaLanguageCode(waConfig?.defaultLanguageCode || 'en');
      setWaWebhookToken('');
      setShowWaWebhookToken(false);
      setWaTimeoutMs(String(waConfig?.timeoutMs ?? 15000));
      setWaEnabled(Boolean(waConfig?.enabled));
    } else if (kind === 'msg91') {
      setMsg91BaseUrl(msg91Config?.apiBaseUrl || 'https://control.msg91.com/api/v5');
      setMsg91SenderId(msg91Config?.senderId || '');
      setMsg91AuthKey('');
      setShowMsg91AuthKey(false);
      setMsg91OtpTemplateId(msg91Config?.otpTemplateId || '');
      setMsg91InvoiceTemplateId(msg91Config?.invoiceTemplateId || '');
      setMsg91Route(msg91Config?.route || '4');
      setMsg91TimeoutMs(String(msg91Config?.timeoutMs ?? 15000));
      setMsg91Enabled(Boolean(msg91Config?.enabled));
    } else {
      setS3AccessKeyId('');
      setShowS3AccessKey(false);
      setS3SecretKey('');
      setShowS3SecretKey(false);
      setS3Region(s3Config?.region || 'ap-south-1');
      setS3Bucket(s3Config?.bucket || '');
      setS3Endpoint(s3Config?.endpoint || '');
      setS3CdnBaseUrl(s3Config?.cdnBaseUrl || '');
      setS3BasePath(s3Config?.basePath || 'hopkid');
      setS3Enabled(Boolean(s3Config?.enabled));
    }
    setActiveDrawer(kind);
  };

  const handleToggle = async (kind: Exclude<DrawerKind, null>) => {
    if (toggling) return;
    setToggling(kind);
    try {
      if (kind === 'gstinapi' && gstConfig) {
        const res = await gstIntegrationApi.save({ enabled: !gstConfig.enabled });
        setGstConfig(res.config);
        showToast(`GSTINAPI.in ${res.config.enabled ? 'enabled' : 'disabled'}.`);
      } else if (kind === 'whatsapp' && waConfig) {
        const res = await whatsappIntegrationApi.save({ enabled: !waConfig.enabled });
        setWaConfig(res.config);
        showToast(`WhatsApp Business ${res.config.enabled ? 'enabled' : 'disabled'}.`);
      } else if (kind === 'msg91' && msg91Config) {
        const res = await msg91IntegrationApi.save({ enabled: !msg91Config.enabled });
        setMsg91Config(res.config);
        showToast(`MSG91 SMS ${res.config.enabled ? 'enabled' : 'disabled'}.`);
      } else if (kind === 's3' && s3Config) {
        const res = await s3IntegrationApi.save({ enabled: !s3Config.enabled });
        setS3Config(res.config);
        showToast(`Amazon S3 ${res.config.enabled ? 'enabled' : 'disabled'}.`);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to update integration status.', 'error');
    } finally {
      setToggling(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDrawer || saving) return;
    setSaving(true);
    setDrawerError(null);
    setTestResult(null);
    try {
      if (activeDrawer === 'gstinapi') {
        const payload: Parameters<typeof gstIntegrationApi.save>[0] = {
          baseUrl: gstBaseUrl.trim(),
          timeoutMs: Number(gstTimeoutMs) || 15000,
          enabled: gstEnabled,
        };
        if (gstApiKey.trim()) payload.apiKey = gstApiKey.trim();
        const res = await gstIntegrationApi.save(payload);
        setGstConfig(res.config);
        setGstApiKey('');
        setShowGstApiKey(false);
        showToast('GSTINAPI.in configuration saved securely.');
      } else if (activeDrawer === 'whatsapp') {
        const payload: Parameters<typeof whatsappIntegrationApi.save>[0] = {
          providerName: waProviderName.trim() || 'Meta Cloud API',
          apiBaseUrl: waBaseUrl.trim(),
          phoneNumberId: waPhoneNumberId.trim(),
          businessAccountId: waBusinessAccountId.trim(),
          defaultTemplateName: waTemplateName.trim(),
          defaultLanguageCode: waLanguageCode.trim() || 'en',
          timeoutMs: Number(waTimeoutMs) || 15000,
          enabled: waEnabled,
        };
        if (waAccessToken.trim()) payload.accessToken = waAccessToken.trim();
        if (waWebhookToken.trim()) payload.webhookVerifyToken = waWebhookToken.trim();
        const res = await whatsappIntegrationApi.save(payload);
        setWaConfig(res.config);
        setWaAccessToken('');
        setWaWebhookToken('');
        setShowWaToken(false);
        setShowWaWebhookToken(false);
        showToast('WhatsApp Business configuration saved securely.');
      } else if (activeDrawer === 'msg91') {
        const payload: Parameters<typeof msg91IntegrationApi.save>[0] = {
          apiBaseUrl: msg91BaseUrl.trim(),
          senderId: msg91SenderId.trim().toUpperCase(),
          otpTemplateId: msg91OtpTemplateId.trim(),
          invoiceTemplateId: msg91InvoiceTemplateId.trim(),
          route: msg91Route,
          timeoutMs: Number(msg91TimeoutMs) || 15000,
          enabled: msg91Enabled,
        };
        if (msg91AuthKey.trim()) payload.authKey = msg91AuthKey.trim();
        const res = await msg91IntegrationApi.save(payload);
        setMsg91Config(res.config);
        setMsg91AuthKey('');
        setShowMsg91AuthKey(false);
        showToast('MSG91 SMS configuration saved securely.');
      } else {
        const payload: Parameters<typeof s3IntegrationApi.save>[0] = {
          region: s3Region.trim(),
          bucket: s3Bucket.trim(),
          endpoint: s3Endpoint.trim(),
          cdnBaseUrl: s3CdnBaseUrl.trim(),
          basePath: s3BasePath.trim() || 'hopkid',
          enabled: s3Enabled,
        };
        if (s3AccessKeyId.trim()) payload.accessKeyId = s3AccessKeyId.trim();
        if (s3SecretKey.trim()) payload.secretAccessKey = s3SecretKey.trim();
        const res = await s3IntegrationApi.save(payload);
        setS3Config(res.config);
        setS3AccessKeyId('');
        setS3SecretKey('');
        setShowS3AccessKey(false);
        setShowS3SecretKey(false);
        showToast('Amazon S3 configuration saved securely.');
      }
    } catch (err: any) {
      setDrawerError(err?.message || 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!activeDrawer || testing) return;
    setTesting(true);
    setDrawerError(null);
    setTestResult(null);
    try {
      if (activeDrawer === 'gstinapi') {
        const res = await gstIntegrationApi.test();
        if (res.config) setGstConfig(res.config);
        setTestResult({ ok: true, message: res.message || 'GSTINAPI connection successful.' });
        showToast('GSTINAPI connection successful.');
      } else if (activeDrawer === 'whatsapp') {
        const res = await whatsappIntegrationApi.test();
        if (res.config) setWaConfig(res.config);
        setTestResult({ ok: true, message: res.message || 'WhatsApp connection successful.' });
        showToast('WhatsApp connection successful.');
      } else if (activeDrawer === 'msg91') {
        const res = await msg91IntegrationApi.test();
        if (res.config) setMsg91Config(res.config);
        setTestResult({ ok: true, message: res.message || 'MSG91 connection successful.' });
        showToast('MSG91 connection successful.');
      } else {
        const res = await s3IntegrationApi.test();
        if (res.config) setS3Config(res.config);
        setTestResult({ ok: true, message: res.message || 'Amazon S3 connection successful.' });
        showToast('Amazon S3 connection successful.');
      }
    } catch (err: any) {
      const msg = err?.message || 'Connection test failed. Please verify configuration.';
      setTestResult({ ok: false, message: msg });
      if (activeDrawer === 'gstinapi') {
        if (err?.data?.config) setGstConfig(err.data.config);
        else void gstIntegrationApi.get().then((r) => setGstConfig(r.config)).catch(() => undefined);
      } else if (activeDrawer === 'whatsapp') {
        if (err?.data?.config) setWaConfig(err.data.config);
        else void whatsappIntegrationApi.get().then((r) => setWaConfig(r.config)).catch(() => undefined);
      } else if (activeDrawer === 'msg91') {
        if (err?.data?.config) setMsg91Config(err.data.config);
        else void msg91IntegrationApi.get().then((r) => setMsg91Config(r.config)).catch(() => undefined);
      } else {
        if (err?.data?.config) setS3Config(err.data.config);
        else void s3IntegrationApi.get().then((r) => setS3Config(r.config)).catch(() => undefined);
      }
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

  const gstStatus = gstConfig ? statusMeta[gstConfig.connectionStatus] : statusMeta.CONFIGURATION_MISSING;
  const waStatus = waConfig ? statusMeta[waConfig.connectionStatus] : statusMeta.CONFIGURATION_MISSING;
  const msg91Status = msg91Config ? statusMeta[msg91Config.connectionStatus] : statusMeta.CONFIGURATION_MISSING;
  const s3Status = s3Config ? s3StatusMeta[s3Config.connectionStatus] : s3StatusMeta.NOT_CONNECTED;

  const drawerMeta = activeDrawer === 'gstinapi'
    ? { title: 'Configure GSTINAPI.in', config: gstConfig }
    : activeDrawer === 'whatsapp'
      ? { title: 'Configure WhatsApp Business', config: waConfig }
      : activeDrawer === 'msg91'
        ? { title: 'Configure MSG91 SMS', config: msg91Config }
        : activeDrawer === 's3'
          ? { title: 'Configure Amazon S3', config: s3Config }
          : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Integrations</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Manage GST verification, WhatsApp Business, MSG91 SMS, and sync settings
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-bold text-[#374151] hover:border-[#3C9F89] hover:text-[#057A70] cursor-pointer disabled:opacity-60"
        >
          <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Dedicated Integration Cards Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* GSTINAPI Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xs space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
                  <RiShieldCheckLine className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-[#242424]">GSTINAPI.in</h2>
                  <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                    Automatically fetch and verify Indian supplier GST registration details.
                  </p>
                </div>
              </div>
              <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${gstStatus.badgeClass}`}>
                {gstStatus.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-[11px]">
              <div>
                <span className="block text-[#6B7280]">Category</span>
                <span className="font-bold text-[#242424]">{gstConfig?.category || 'GST Verification'}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">API Key</span>
                <span className="font-mono font-bold text-[#242424]">{gstConfig?.apiKeyMasked || 'Not set'}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Last Verified</span>
                <span className="font-bold text-[#242424]">{formatTimestamp(gstConfig?.lastSuccessAt || null)}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Tests (OK / Fail)</span>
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
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#374151] select-none">
              <input
                type="checkbox"
                checked={Boolean(gstConfig?.enabled)}
                disabled={loading || toggling === 'gstinapi'}
                onChange={() => void handleToggle('gstinapi')}
                className="h-4 w-4 rounded accent-[#3C9F89]"
              />
              <span>{gstConfig?.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
            <button
              type="button"
              onClick={() => openDrawer('gstinapi')}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer disabled:opacity-60"
            >
              <RiSettings3Line className="h-4 w-4" />
              Configure
            </button>
          </div>
        </div>

        {/* WhatsApp Business Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xs space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
                  <RiWhatsappLine className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-[#242424]">WhatsApp Business</h2>
                  <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                    Send invoices, vouchers, stock transfers, and customer alerts via WhatsApp.
                  </p>
                </div>
              </div>
              <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${waStatus.badgeClass}`}>
                {waStatus.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-[11px]">
              <div>
                <span className="block text-[#6B7280]">Provider</span>
                <span className="font-bold text-[#242424]">{waConfig?.provider || 'Meta Cloud API'}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Phone Number ID</span>
                <span className="font-mono font-bold text-[#242424]">{waConfig?.phoneNumberId || 'Not set'}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Last Verified</span>
                <span className="font-bold text-[#242424]">{formatTimestamp(waConfig?.lastSuccessAt || null)}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Tests (OK / Fail)</span>
                <span className="font-bold text-[#242424]">
                  {waConfig?.successCount ?? 0} / {waConfig?.failureCount ?? 0}
                </span>
              </div>
              {waConfig?.lastErrorAt && (
                <div className="col-span-2 text-rose-700">
                  <span className="font-bold">Last Error ({formatTimestamp(waConfig.lastErrorAt)}):</span>{' '}
                  {waConfig.lastError || 'Unknown error'}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#374151] select-none">
              <input
                type="checkbox"
                checked={Boolean(waConfig?.enabled)}
                disabled={loading || toggling === 'whatsapp'}
                onChange={() => void handleToggle('whatsapp')}
                className="h-4 w-4 rounded accent-[#3C9F89]"
              />
              <span>{waConfig?.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
            <button
              type="button"
              onClick={() => openDrawer('whatsapp')}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer disabled:opacity-60"
            >
              <RiSettings3Line className="h-4 w-4" />
              Configure
            </button>
          </div>
        </div>

        {/* MSG91 SMS Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xs space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
                  <RiMessage2Line className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-[#242424]">MSG91 SMS</h2>
                  <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                    Send transactional SMS, billing notifications, and OTP codes using MSG91.
                  </p>
                </div>
              </div>
              <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${msg91Status.badgeClass}`}>
                {msg91Status.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-[11px]">
              <div>
                <span className="block text-[#6B7280]">Sender ID</span>
                <span className="font-mono font-bold text-[#242424]">{msg91Config?.senderId || 'Not set'}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Auth Key</span>
                <span className="font-mono font-bold text-[#242424]">{msg91Config?.authKeyMasked || 'Not set'}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Last Verified</span>
                <span className="font-bold text-[#242424]">{formatTimestamp(msg91Config?.lastSuccessAt || null)}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Tests (OK / Fail)</span>
                <span className="font-bold text-[#242424]">
                  {msg91Config?.successCount ?? 0} / {msg91Config?.failureCount ?? 0}
                </span>
              </div>
              {msg91Config?.lastErrorAt && (
                <div className="col-span-2 text-rose-700">
                  <span className="font-bold">Last Error ({formatTimestamp(msg91Config.lastErrorAt)}):</span>{' '}
                  {msg91Config.lastError || 'Unknown error'}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#374151] select-none">
              <input
                type="checkbox"
                checked={Boolean(msg91Config?.enabled)}
                disabled={loading || toggling === 'msg91'}
                onChange={() => void handleToggle('msg91')}
                className="h-4 w-4 rounded accent-[#3C9F89]"
              />
              <span>{msg91Config?.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
            <button
              type="button"
              onClick={() => openDrawer('msg91')}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer disabled:opacity-60"
            >
              <RiSettings3Line className="h-4 w-4" />
              Configure
            </button>
          </div>
        </div>

        {/* Amazon S3 Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xs space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
                  <RiCloudLine className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-[#242424]">Amazon S3</h2>
                  <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                    Store product images, documents, invoices, and banners securely in AWS S3.
                  </p>
                </div>
              </div>
              <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${s3Status.badgeClass}`}>
                {s3Status.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-[11px]">
              <div>
                <span className="block text-[#6B7280]">Bucket</span>
                <span className="font-mono font-bold text-[#242424]">{s3Config?.bucket || 'Not set'}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Region</span>
                <span className="font-mono font-bold text-[#242424]">{s3Config?.region || 'ap-south-1'}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Last Verified</span>
                <span className="font-bold text-[#242424]">{formatTimestamp(s3Config?.lastSuccessAt || null)}</span>
              </div>
              <div>
                <span className="block text-[#6B7280]">Tests (OK / Fail)</span>
                <span className="font-bold text-[#242424]">
                  {s3Config?.successCount ?? 0} / {s3Config?.failureCount ?? 0}
                </span>
              </div>
              {s3Config?.lastErrorAt && (
                <div className="col-span-2 text-rose-700">
                  <span className="font-bold">Last Error ({formatTimestamp(s3Config.lastErrorAt)}):</span>{' '}
                  {s3Config.lastError || 'Unknown error'}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#374151] select-none">
              <input
                type="checkbox"
                checked={Boolean(s3Config?.enabled)}
                disabled={loading || toggling === 's3'}
                onChange={() => void handleToggle('s3')}
                className="h-4 w-4 rounded accent-[#3C9F89]"
              />
              <span>{s3Config?.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
            <button
              type="button"
              onClick={() => openDrawer('s3')}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer disabled:opacity-60"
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
                  className="h-4 w-4 accent-[#3C9F89]"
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
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer"
            >
              <RiSaveLine className="h-4 w-4" /> Save Configuration
            </button>
          </div>
        </form>
      )}

      {/* Right-Side Configuration Drawer */}
      {activeDrawer && drawerMeta && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#242424]">{drawerMeta.title}</h2>
                <p className="text-[11px] font-medium text-[#6B7280]">
                  Credentials are encrypted at rest and never exposed in the browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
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

              {activeDrawer === 'gstinapi' && (
                <>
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
                      value={gstBaseUrl}
                      onChange={(e) => setGstBaseUrl(e.target.value)}
                      placeholder="https://www.gstinapi.in"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">
                      API Key{' '}
                      {gstConfig?.hasApiKey && (
                        <span className="ml-1 font-mono text-[10px] text-[#057A70]">
                          (Saved: {gstConfig.apiKeyMasked} · {gstConfig.source === 'env' ? 'ENV' : 'DB'})
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showGstApiKey ? 'text' : 'password'}
                        value={gstApiKey}
                        onChange={(e) => setGstApiKey(e.target.value)}
                        placeholder={gstConfig?.hasApiKey ? 'Leave blank to keep existing key' : 'Enter GSTINAPI.in API key'}
                        autoComplete="new-password"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3 pr-10 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGstApiKey((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        {showGstApiKey ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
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
                      value={gstTimeoutMs}
                      onChange={(e) => setGstTimeoutMs(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 font-bold text-[#374151]">
                    <span>Integration Status ({gstEnabled ? 'Enabled' : 'Disabled'})</span>
                    <input
                      type="checkbox"
                      checked={gstEnabled}
                      onChange={(e) => setGstEnabled(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#3C9F89]"
                    />
                  </label>
                </>
              )}

              {activeDrawer === 'whatsapp' && (
                <>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">Provider Name</label>
                    <input
                      type="text"
                      value={waProviderName}
                      onChange={(e) => setWaProviderName(e.target.value)}
                      placeholder="Meta Cloud API"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">API Base URL</label>
                    <input
                      type="url"
                      required
                      value={waBaseUrl}
                      onChange={(e) => setWaBaseUrl(e.target.value)}
                      placeholder="https://graph.facebook.com/v20.0"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Phone Number ID *</label>
                      <input
                        type="text"
                        value={waPhoneNumberId}
                        onChange={(e) => setWaPhoneNumberId(e.target.value)}
                        placeholder="e.g. 123456789012345"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Business Account ID</label>
                      <input
                        type="text"
                        value={waBusinessAccountId}
                        onChange={(e) => setWaBusinessAccountId(e.target.value)}
                        placeholder="WABA ID (optional)"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">
                      Access Token{' '}
                      {waConfig?.hasAccessToken && (
                        <span className="ml-1 font-mono text-[10px] text-[#057A70]">
                          (Saved: {waConfig.accessTokenMasked} · {waConfig.source === 'env' ? 'ENV' : 'DB'})
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showWaToken ? 'text' : 'password'}
                        value={waAccessToken}
                        onChange={(e) => setWaAccessToken(e.target.value)}
                        placeholder={waConfig?.hasAccessToken ? 'Leave blank to keep existing token' : 'Enter permanent WhatsApp token'}
                        autoComplete="new-password"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3 pr-10 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWaToken((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        {showWaToken ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Default Template</label>
                      <input
                        type="text"
                        value={waTemplateName}
                        onChange={(e) => setWaTemplateName(e.target.value)}
                        placeholder="e.g. invoice_receipt"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Language Code</label>
                      <input
                        type="text"
                        value={waLanguageCode}
                        onChange={(e) => setWaLanguageCode(e.target.value)}
                        placeholder="en"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">
                      Webhook Verify Token{' '}
                      {waConfig?.hasWebhookVerifyToken && (
                        <span className="ml-1 font-mono text-[10px] text-[#057A70]">
                          (Saved: {waConfig.webhookVerifyTokenMasked})
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showWaWebhookToken ? 'text' : 'password'}
                        value={waWebhookToken}
                        onChange={(e) => setWaWebhookToken(e.target.value)}
                        placeholder={waConfig?.hasWebhookVerifyToken ? 'Leave blank to keep existing' : 'Optional webhook verify token'}
                        autoComplete="new-password"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3 pr-10 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWaWebhookToken((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        {showWaWebhookToken ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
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
                      value={waTimeoutMs}
                      onChange={(e) => setWaTimeoutMs(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 font-bold text-[#374151]">
                    <span>Integration Status ({waEnabled ? 'Enabled' : 'Disabled'})</span>
                    <input
                      type="checkbox"
                      checked={waEnabled}
                      onChange={(e) => setWaEnabled(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#3C9F89]"
                    />
                  </label>
                </>
              )}

              {activeDrawer === 'msg91' && (
                <>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">API Provider</label>
                    <input
                      readOnly
                      disabled
                      value="MSG91"
                      className="h-10 w-full cursor-not-allowed rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-bold text-[#4B5563]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">API Base URL</label>
                    <input
                      type="url"
                      required
                      value={msg91BaseUrl}
                      onChange={(e) => setMsg91BaseUrl(e.target.value)}
                      placeholder="https://control.msg91.com/api/v5"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Sender ID *</label>
                      <input
                        type="text"
                        value={msg91SenderId}
                        onChange={(e) => setMsg91SenderId(e.target.value.toUpperCase())}
                        placeholder="e.g. HOPKID"
                        maxLength={20}
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono font-semibold uppercase outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Route</label>
                      <select
                        value={msg91Route}
                        onChange={(e) => setMsg91Route(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                      >
                        <option value="4">4 – Transactional</option>
                        <option value="1">1 – Promotional</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">
                      Auth Key{' '}
                      {msg91Config?.hasAuthKey && (
                        <span className="ml-1 font-mono text-[10px] text-[#057A70]">
                          (Saved: {msg91Config.authKeyMasked} · {msg91Config.source === 'env' ? 'ENV' : 'DB'})
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showMsg91AuthKey ? 'text' : 'password'}
                        value={msg91AuthKey}
                        onChange={(e) => setMsg91AuthKey(e.target.value)}
                        placeholder={msg91Config?.hasAuthKey ? 'Leave blank to keep existing key' : 'Enter MSG91 Auth Key'}
                        autoComplete="new-password"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3 pr-10 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMsg91AuthKey((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        {showMsg91AuthKey ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">OTP Template ID</label>
                      <input
                        type="text"
                        value={msg91OtpTemplateId}
                        onChange={(e) => setMsg91OtpTemplateId(e.target.value)}
                        placeholder="Optional DLT/Flow ID"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Invoice Template ID</label>
                      <input
                        type="text"
                        value={msg91InvoiceTemplateId}
                        onChange={(e) => setMsg91InvoiceTemplateId(e.target.value)}
                        placeholder="Optional DLT/Flow ID"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">Request Timeout (ms)</label>
                    <input
                      type="number"
                      min={3000}
                      max={30000}
                      step={1000}
                      value={msg91TimeoutMs}
                      onChange={(e) => setMsg91TimeoutMs(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 font-bold text-[#374151]">
                    <span>Integration Status ({msg91Enabled ? 'Enabled' : 'Disabled'})</span>
                    <input
                      type="checkbox"
                      checked={msg91Enabled}
                      onChange={(e) => setMsg91Enabled(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#3C9F89]"
                    />
                  </label>
                </>
              )}

              {activeDrawer === 's3' && (
                <>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">Integration Name</label>
                    <input
                      readOnly
                      disabled
                      value="Amazon S3"
                      className="h-10 w-full cursor-not-allowed rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-bold text-[#4B5563]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">S3 Bucket Name *</label>
                      <input
                        type="text"
                        required
                        value={s3Bucket}
                        onChange={(e) => setS3Bucket(e.target.value)}
                        placeholder="e.g. hopkid-media-prod"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">AWS Region *</label>
                      <input
                        type="text"
                        required
                        value={s3Region}
                        onChange={(e) => setS3Region(e.target.value)}
                        placeholder="ap-south-1"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">
                      AWS Access Key ID{' '}
                      {s3Config?.hasAccessKeyId && (
                        <span className="ml-1 font-mono text-[10px] text-[#057A70]">
                          (Saved: {s3Config.accessKeyIdMasked} · {s3Config.source === 'env' ? 'ENV' : 'DB'})
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showS3AccessKey ? 'text' : 'password'}
                        value={s3AccessKeyId}
                        onChange={(e) => setS3AccessKeyId(e.target.value)}
                        placeholder={s3Config?.hasAccessKeyId ? 'Leave blank to keep existing key' : 'Enter AWS Access Key ID'}
                        autoComplete="new-password"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3 pr-10 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowS3AccessKey((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        {showS3AccessKey ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">
                      AWS Secret Access Key{' '}
                      {s3Config?.hasSecretAccessKey && (
                        <span className="ml-1 font-mono text-[10px] text-[#057A70]">
                          (Saved: {s3Config.secretAccessKeyMasked} · {s3Config.source === 'env' ? 'ENV' : 'DB'})
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showS3SecretKey ? 'text' : 'password'}
                        value={s3SecretKey}
                        onChange={(e) => setS3SecretKey(e.target.value)}
                        placeholder={s3Config?.hasSecretAccessKey ? 'Leave blank to keep existing secret' : 'Enter AWS Secret Access Key'}
                        autoComplete="new-password"
                        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3 pr-10 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowS3SecretKey((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        {showS3SecretKey ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">Folder / Base Path</label>
                    <input
                      type="text"
                      value={s3BasePath}
                      onChange={(e) => setS3BasePath(e.target.value)}
                      placeholder="hopkid"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">CDN / CloudFront Base URL (Optional)</label>
                    <input
                      type="url"
                      value={s3CdnBaseUrl}
                      onChange={(e) => setS3CdnBaseUrl(e.target.value)}
                      placeholder="https://cdn.hopkid.in"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">Custom Endpoint (Optional)</label>
                    <input
                      type="url"
                      value={s3Endpoint}
                      onChange={(e) => setS3Endpoint(e.target.value)}
                      placeholder="https://s3-compatible.example.com"
                      className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 font-bold text-[#374151]">
                    <span>Integration Status ({s3Enabled ? 'Enabled' : 'Disabled'})</span>
                    <input
                      type="checkbox"
                      checked={s3Enabled}
                      onChange={(e) => setS3Enabled(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#3C9F89]"
                    />
                  </label>
                </>
              )}

              {/* Monitoring details */}
              <div className="space-y-1.5 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-[11px] text-[#4B5563]">
                <p className="text-[10px] font-extrabold text-[#242424] uppercase">Connection Monitoring</p>
                <div className="flex justify-between">
                  <span>Last Test:</span>
                  <span className="font-semibold">{formatTimestamp(drawerMeta.config?.lastTestAt || null)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Last Verified:</span>
                  <span className="font-semibold">{formatTimestamp(drawerMeta.config?.lastSuccessAt || null)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Last Error:</span>
                  <span className="font-semibold">{formatTimestamp(drawerMeta.config?.lastErrorAt || null)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void handleTest()}
                  disabled={testing || saving}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-4 font-bold text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer disabled:opacity-60"
                >
                  {testing && <RiRefreshLine className="h-4 w-4 animate-spin" />}
                  {testing ? 'Testing...' : 'Test Connection'}
                </button>
                <button
                  type="submit"
                  disabled={saving || testing}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 font-extrabold text-white hover:bg-[#057A70] cursor-pointer disabled:opacity-60"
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
