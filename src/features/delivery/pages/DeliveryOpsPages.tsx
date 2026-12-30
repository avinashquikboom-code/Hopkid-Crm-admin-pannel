import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { RiAddLine, RiCheckLine, RiFileExcel2Line, RiMapPinLine, RiSaveLine } from '@remixicon/react';
import { deliveryApi, type DeliveryAgent } from '../api';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';

export const DeliveryPartnersPage: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const load = async () => setItems((await deliveryApi.partners()).items || []);
  useEffect(() => { void load(); }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-[#242424]">Third-Party Partners</h1>
      <form onSubmit={async (e) => { e.preventDefault(); await deliveryApi.createPartner({ name, phone }); setName(''); setPhone(''); showToast('Partner added'); void load(); }} className="flex flex-wrap gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-4">
        <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Partner name (e.g. Delhivery, Shadowfax)" className="h-9 flex-1 min-w-[200px] rounded-xl border border-[#E5E7EB] px-3 text-xs" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Contact phone" className="h-9 w-48 rounded-xl border border-[#E5E7EB] px-3 text-xs" />
        <button type="submit" className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white"><RiAddLine className="h-4 w-4" /> Add Partner</button>
      </form>
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5E7EB] bg-[#EAF6F2] text-[11px] font-extrabold uppercase text-[#057A70]">
            <tr><th className="px-4 py-3">Partner</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Commission</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {items.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-[#6B7280]">No third-party partners added yet.</td></tr> : items.map((p) => (
              <tr key={p.id}><td className="px-4 py-3 font-bold">{p.name}</td><td className="px-4 py-3">{p.code}</td><td className="px-4 py-3">{p.phone || '—'}</td><td className="px-4 py-3">{p.commissionValue} ({p.commissionType})</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LiveTrackingPage: React.FC = () => {
  const [agents, setAgents] = useState<DeliveryAgent[]>([]);
  const load = async () => setAgents((await deliveryApi.tracking()).items || []);
  useEffect(() => { void load(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Live Tracking</h1>
          <p className="text-xs text-[#6B7280]">Real GPS locations reported by active agents (no simulated movement).</p>
        </div>
        <button type="button" onClick={() => void load()} className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-bold">Refresh</button>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {agents.length === 0 ? <div className="col-span-full rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center text-xs text-[#6B7280]">No delivery agents registered yet.</div> : agents.map((a) => (
          <div key={a.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-sm">{a.name}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${a.availability === 'ONLINE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{a.availability}</span>
            </div>
            <p className="text-xs text-[#6B7280]">{a.branchName} · {a.vehicleNumber || a.vehicleType}</p>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#057A70]">
              <RiMapPinLine className="h-4 w-4" />
              {a.lat != null && a.lng != null ? `${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}` : 'Awaiting live GPS ping from device'}
            </div>
            {a.currentOrder && <p className="rounded-lg bg-[#F8FAFC] px-3 py-2 text-[11px] font-semibold">Order: {a.currentOrder.order_no} ({a.currentOrder.delivery_status})</p>}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CodSettlementPage: React.FC<{ title: string }> = ({ title }) => {
  const { showToast } = useToast();
  const [ledger, setLedger] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const load = async () => {
    const res = await deliveryApi.cod();
    setLedger(res.ledger || []);
    setSettlements(res.settlements || []);
  };
  useEffect(() => { void load(); }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
      <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="border-b border-[#E5E7EB] bg-[#EAF6F2] px-4 py-3 text-xs font-extrabold uppercase text-[#057A70]">Agent COD Collection Ledger</div>
        <table className="w-full text-left text-xs">
          <tbody className="divide-y divide-[#E5E7EB]">
            {ledger.length === 0 ? <tr><td className="px-4 py-8 text-center text-[#6B7280]">No delivered COD orders yet.</td></tr> : ledger.map((l) => (
              <tr key={l.agentId}>
                <td className="px-4 py-3 font-bold">{l.agentName}</td>
                <td className="px-4 py-3">{l.orderCount} order(s)</td>
                <td className="px-4 py-3 font-extrabold">{formatCurrency(l.totalCod)}</td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => void deliveryApi.createSettlement({ agentId: l.agentId, agentName: l.agentName, expectedAmount: l.totalCod }).then(() => { showToast('Settlement created'); void load(); })} className="rounded-lg bg-[#3C9F89] px-3 py-1 text-[11px] font-bold text-white">Create Settlement</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 text-xs font-extrabold uppercase text-[#545454]">Settlements</div>
        <table className="w-full text-left text-xs">
          <tbody className="divide-y divide-[#E5E7EB]">
            {settlements.length === 0 ? <tr><td className="px-4 py-8 text-center text-[#6B7280]">No settlements recorded yet.</td></tr> : settlements.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-bold">{s.code}</td>
                <td className="px-4 py-3">{s.agentName}</td>
                <td className="px-4 py-3 font-bold">{formatCurrency(s.expectedAmount)}</td>
                <td className="px-4 py-3">{s.status}</td>
                <td className="px-4 py-3 text-right">
                  {s.status === 'PENDING' && (
                    <button type="button" onClick={() => void deliveryApi.approveSettlement(s.id).then(() => { showToast('Settlement approved'); void load(); })} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white"><RiCheckLine className="h-3.5 w-3.5" /> Approve</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const DeliveryReportsPage: React.FC = () => {
  const [data, setData] = useState<{ agents: any[]; branches: any[] }>({ agents: [], branches: [] });
  useEffect(() => { void deliveryApi.reports().then(setData); }, []);
  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.agents), 'By Agent');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.branches), 'By Branch');
    XLSX.writeFile(wb, 'hopkid-delivery-reports.xlsx');
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-[#242424]">Delivery Performance Reports</h1>
        <button type="button" onClick={exportExcel} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-4 text-xs font-bold text-[#057A70]"><RiFileExcel2Line className="h-4 w-4" /> Export Excel</button>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
          <div className="border-b border-[#E5E7EB] bg-[#EAF6F2] px-4 py-3 text-xs font-extrabold uppercase text-[#057A70]">Branch-Wise Summary</div>
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-[#E5E7EB]">
              {data.branches.length === 0 ? <tr><td className="px-4 py-8 text-center text-[#6B7280]">No delivery data yet.</td></tr> : data.branches.map((b) => (
                <tr key={b.name}><td className="px-4 py-3 font-bold">{b.name}</td><td className="px-4 py-3">Total: {b.total}</td><td className="px-4 py-3">Delivered: {b.delivered}</td><td className="px-4 py-3 font-bold">{formatCurrency(b.revenue)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
          <div className="border-b border-[#E5E7EB] bg-[#EAF6F2] px-4 py-3 text-xs font-extrabold uppercase text-[#057A70]">Agent-Wise Summary</div>
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-[#E5E7EB]">
              {data.agents.length === 0 ? <tr><td className="px-4 py-8 text-center text-[#6B7280]">No agent data yet.</td></tr> : data.agents.map((a) => (
                <tr key={a.name}><td className="px-4 py-3 font-bold">{a.name}</td><td className="px-4 py-3">Total: {a.total}</td><td className="px-4 py-3">Delivered: {a.delivered}</td><td className="px-4 py-3 font-bold">COD: {formatCurrency(a.cod)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const DeliverySettingsPage: React.FC = () => {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<Record<string, any>>({
    autoAssignEnabled: false, maxActiveOrdersPerAgent: 8, requireDeliveryOtp: true, requireDeliveryPhoto: false, trackingPollSeconds: 15,
  });
  useEffect(() => { void deliveryApi.settings().then((r) => setSettings(r.settings)); }, []);

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-xl font-extrabold text-[#242424]">Delivery Settings</h1>
      <div className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <label className="flex items-center justify-between text-xs font-bold"><span>Enable Automatic Assignment</span><input type="checkbox" checked={Boolean(settings.autoAssignEnabled)} onChange={(e) => setSettings({ ...settings, autoAssignEnabled: e.target.checked })} className="h-4 w-4 accent-[#3C9F89]" /></label>
        <label className="flex items-center justify-between text-xs font-bold"><span>Require Delivery OTP</span><input type="checkbox" checked={Boolean(settings.requireDeliveryOtp)} onChange={(e) => setSettings({ ...settings, requireDeliveryOtp: e.target.checked })} className="h-4 w-4 accent-[#3C9F89]" /></label>
        <label className="flex items-center justify-between text-xs font-bold"><span>Require Delivery Proof Photo</span><input type="checkbox" checked={Boolean(settings.requireDeliveryPhoto)} onChange={(e) => setSettings({ ...settings, requireDeliveryPhoto: e.target.checked })} className="h-4 w-4 accent-[#3C9F89]" /></label>
        <div>
          <label className="mb-1 block text-xs font-bold">Max Active Orders per Agent</label>
          <input type="number" min={1} max={50} value={settings.maxActiveOrdersPerAgent} onChange={(e) => setSettings({ ...settings, maxActiveOrdersPerAgent: Number(e.target.value) })} className="h-9 w-32 rounded-xl border border-[#E5E7EB] px-3 text-xs" />
        </div>
        <button type="button" onClick={() => void deliveryApi.saveSettings(settings).then(() => showToast('Delivery settings saved'))} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white"><RiSaveLine className="h-4 w-4" /> Save Settings</button>
      </div>
    </div>
  );
};
