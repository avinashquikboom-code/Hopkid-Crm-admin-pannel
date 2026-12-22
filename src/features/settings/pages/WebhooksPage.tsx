import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiDeleteBinLine,
  RiEditLine,
  RiHistoryLine,
  RiPlayLine,
  RiRefreshLine,
} from '@/shared/components/FaIcons';
import { useToast } from '@/shared/context/ToastContext';
import { webhooksApi } from '@/features/settings/api';
import type { Webhook, WebhookLog } from '@/schemas';

const WEBHOOK_EVENTS = [
  'invoice.created',
  'invoice.updated',
  'credit_note.created',
  'sales_exchange.created',
  'purchase.created',
  'stock_transfer.completed',
  'customer.created',
  'product.updated',
  'ecom_order.created',
];

export const WebhooksPage: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const isAddRoute = pathname.toLowerCase().includes('webhookadd');

  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [showForm, setShowForm] = useState(isAddRoute);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showLogsModal, setShowLogsModal] = useState(false);

  const [form, setForm] = useState({
    name: '',
    event_type: 'invoice.created',
    callback_url: '',
    http_method: 'POST',
    auth_type: 'NONE',
    auth_config_json: '{}',
    headers_json: '{"Content-Type":"application/json"}',
    payload_template_json: '{"event":"{{event}}","data":"{{data}}"}',
    secret_key: '',
    active: 1,
  });

  const load = async () => {
    // The delivery log is secondary: list the webhooks even when it cannot be loaded.
    const [webhooksRes, logsRes] = await Promise.allSettled([webhooksApi.list(), webhooksApi.listLogs()]);
    if (webhooksRes.status === 'fulfilled') setWebhooks(webhooksRes.value);
    if (logsRes.status === 'fulfilled') setLogs(logsRes.value);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  useEffect(() => {
    if (isAddRoute) {
      setEditingId(null);
      setShowForm(true);
    }
  }, [isAddRoute]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.callback_url.trim()) {
      showToast('Webhook name and callback URL are required', 'error');
      return;
    }
    try {
      if (editingId) {
        await webhooksApi.update(editingId, form);
        showToast('Webhook updated');
      } else {
        await webhooksApi.create(form);
        showToast('Webhook created');
      }
      setShowForm(false);
      if (isAddRoute) navigate('/settings/webhooks');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save webhook', 'error');
    }
  };

  const toggleStatus = async (w: Webhook) => {
    try {
      await webhooksApi.toggle(w.id);
      showToast(`Webhook ${w.active ? 'disabled' : 'enabled'}`);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update webhook', 'error');
    }
  };

  const testWebhook = async (id: number) => {
    try {
      const log = await webhooksApi.test(id);
      showToast(
        `Test ${log.status}: HTTP ${log.response_status || 'ERR'} (${log.duration_ms}ms)`,
        log.status === 'SUCCESS' ? 'success' : 'error'
      );
      load();
    } catch (err: any) {
      showToast(err?.message || 'Test failed', 'error');
    }
  };

  const retryLog = async (logId: number) => {
    try {
      const log = await webhooksApi.retry(logId);
      showToast(`Retry ${log.status} (HTTP ${log.response_status || 'ERR'})`);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Retry failed', 'error');
    }
  };

  const deleteWebhook = async (id: number) => {
    if (!confirm('Delete this webhook?')) return;
    try {
      await webhooksApi.remove(id);
      showToast('Webhook deleted');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete webhook', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Webhook Management</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Configure event callbacks, authentication headers, secrets, test payloads, and delivery logs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowLogsModal(true)} className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold hover:bg-[#EBF7F4]">
            <RiHistoryLine className="h-4 w-4 text-[#3BA38B]" /> Delivery History ({logs.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm({
                name: '',
                event_type: 'invoice.created',
                callback_url: '',
                http_method: 'POST',
                auth_type: 'NONE',
                auth_config_json: '{}',
                headers_json: '{"Content-Type":"application/json"}',
                payload_template_json: '{"event":"{{event}}","data":"{{data}}"}',
                secret_key: `whsec_${Math.random().toString(36).slice(2, 14)}`,
                active: 1,
              });
              setShowForm(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]"
          >
            <RiAddLine className="h-4 w-4" />
            Add Webhook
          </button>
        </div>
      </div>

      {/* Add / Edit Webhook Form */}
      {showForm && (
        <form onSubmit={handleSave} className="rounded-2xl border border-[#EBEBEB] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-2">
            <h2 className="text-sm font-extrabold text-[#242424]">
              {editingId ? 'Edit Webhook' : 'Add New Webhook (/Webhook/WebhookAdd)'}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs font-bold text-[#545454] hover:underline">
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold">Webhook Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. HRM Invoice Sync" className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Event Type *</label>
              <select value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {WEBHOOK_EVENTS.map((ev) => <option key={ev} value={ev}>{ev}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">HTTP Method</label>
              <select value={form.http_method} onChange={(e) => setForm({ ...form, http_method: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="GET">GET</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold">Callback URL *</label>
              <input value={form.callback_url} onChange={(e) => setForm({ ...form, callback_url: e.target.value })} placeholder="https://example.com/api/webhook" className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Authentication</label>
              <select value={form.auth_type} onChange={(e) => setForm({ ...form, auth_type: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                <option value="NONE">None</option>
                <option value="BEARER">Bearer Token</option>
                <option value="API_KEY">API Key Header</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Secret Key</label>
              <input value={form.secret_key} onChange={(e) => setForm({ ...form, secret_key: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Request Headers (JSON)</label>
              <input value={form.headers_json} onChange={(e) => setForm({ ...form, headers_json: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Auth Config (JSON)</label>
              <input value={form.auth_config_json} onChange={(e) => setForm({ ...form, auth_config_json: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-mono" />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-bold">Payload Template (JSON)</label>
              <textarea rows={2} value={form.payload_template_json} onChange={(e) => setForm({ ...form, payload_template_json: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-mono" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
              Save Webhook
            </button>
          </div>
        </form>
      )}

      {/* Webhooks Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Name</th>
                <th className="px-4 py-3 font-extrabold">Event</th>
                <th className="px-4 py-3 font-extrabold">Method & URL</th>
                <th className="px-4 py-3 font-extrabold">Auth</th>
                <th className="px-4 py-3 font-extrabold">Status</th>
                <th className="px-4 py-3 text-right font-extrabold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {webhooks.map((w) => (
                <tr key={w.id} className="hover:bg-[#F8F8F8]">
                  <td className="px-4 py-3 font-extrabold">{w.name}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#057A70]">{w.event_type}</td>
                  <td className="px-4 py-3 max-w-xs truncate">
                    <span className="font-bold mr-1">{w.http_method}</span>
                    {w.callback_url}
                  </td>
                  <td className="px-4 py-3">{w.auth_type}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleStatus(w)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        w.active ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-rose-50 text-[#DB1215]'
                      }`}
                    >
                      {w.active ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => testWebhook(w.id)} className="flex items-center gap-1 rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[11px] font-bold text-[#057A70]" title="Test Webhook">
                        <RiPlayLine className="h-3.5 w-3.5" /> Test
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(w.id);
                          setForm((prev) => ({ ...prev, ...w }));
                          setShowForm(true);
                        }}
                        className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4]"
                      >
                        <RiEditLine className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => deleteWebhook(w.id)} className="rounded-lg p-1.5 text-[#545454] hover:bg-rose-50 hover:text-[#DB1215]">
                        <RiDeleteBinLine className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delivery Logs Modal */}
      {showLogsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold">Webhook Delivery History</h3>
              <button type="button" onClick={() => setShowLogsModal(false)} className="rounded-xl border border-[#EBEBEB] px-3 py-1 text-xs font-bold">Close</button>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
                <tr>
                  <th className="px-3 py-2 font-bold">Webhook</th>
                  <th className="px-3 py-2 font-bold">Event</th>
                  <th className="px-3 py-2 font-bold">HTTP</th>
                  <th className="px-3 py-2 font-bold">Duration</th>
                  <th className="px-3 py-2 font-bold">Status</th>
                  <th className="px-3 py-2 text-right font-bold">Retry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3 py-2 font-bold">{l.webhook_name}</td>
                    <td className="px-3 py-2 font-mono">{l.event_type}</td>
                    <td className="px-3 py-2">{l.response_status || 'ERR'}</td>
                    <td className="px-3 py-2">{l.duration_ms}ms</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${l.status === 'SUCCESS' ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-rose-50 text-[#DB1215]'}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button type="button" onClick={() => retryLog(l.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#EBEBEB] px-2 py-1 text-[11px] font-bold hover:bg-[#EBF7F4]">
                        <RiRefreshLine className="h-3 w-3" /> Retry
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
