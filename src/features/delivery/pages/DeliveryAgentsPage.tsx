import React, { useEffect, useState } from 'react';
import { RiAddLine, RiCloseLine } from '@remixicon/react';
import { deliveryApi, type DeliveryAgent } from '../api';
import { apiRequest } from '@/shared/api/client';
import { useToast } from '@/shared/context/ToastContext';

export const DeliveryAgentsPage: React.FC = () => {
  const { showToast } = useToast();
  const [agents, setAgents] = useState<DeliveryAgent[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'OWN_EMPLOYEE' | 'THIRD_PARTY'>('OWN_EMPLOYEE');
  const [employeeId, setEmployeeId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [branchId, setBranchId] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [pincodes, setPincodes] = useState('');

  const load = async () => {
    const res = await deliveryApi.agents();
    setAgents(res.items || []);
  };

  useEffect(() => {
    void load();
    apiRequest<{ items?: any[] }>('/employees?limit=100').then((r) => setEmployees(r.items || [])).catch(() => {});
    apiRequest<{ items?: any[] }>('/branches?limit=100').then((r) => setBranches(r.items || [])).catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await deliveryApi.createAgent({
        type,
        employeeId: type === 'OWN_EMPLOYEE' && employeeId ? Number(employeeId) : null,
        name: name.trim(),
        phone: phone.trim(),
        branchId: branchId ? Number(branchId) : null,
        vehicleNumber: vehicleNumber.trim(),
        serviceablePincodes: pincodes,
        availability: 'ONLINE',
      });
      showToast('Delivery agent added');
      setOpen(false);
      setName('');
      setPhone('');
      setVehicleNumber('');
      setPincodes('');
      void load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to add agent', 'error');
    }
  };

  const toggleOnline = async (a: DeliveryAgent) => {
    const next = a.availability === 'ONLINE' ? 'OFFLINE' : 'ONLINE';
    await deliveryApi.updateAgent(a.id, { availability: next });
    showToast(`${a.name} is now ${next}`);
    void load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Delivery Agents</h1>
          <p className="text-xs font-medium text-[#6B7280]">Link HRM employees or add third-party delivery agents</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70]"
        >
          <RiAddLine className="h-4 w-4" />
          Add Delivery Agent
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#EAF6F2] text-[11px] font-extrabold uppercase text-[#057A70]">
              <tr>
                <th className="px-4 py-3">Agent</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3 text-center">Workload</th>
                <th className="px-4 py-3 text-center">Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {agents.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-[#6B7280]">No delivery agents yet. Click "Add Delivery Agent".</td></tr>
              ) : agents.map((a) => (
                <tr key={a.id} className="hover:bg-[#F8FCFA]">
                  <td className="px-4 py-3"><div className="font-bold text-[#242424]">{a.name}</div><div className="text-[11px] text-[#6B7280]">{a.code}{a.employeeCode ? ` · HRM ${a.employeeCode}` : ''}</div></td>
                  <td className="px-4 py-3"><span className="rounded-full bg-[#EAF6F2] px-2 py-0.5 text-[10px] font-bold text-[#057A70]">{a.type === 'OWN_EMPLOYEE' ? 'Own Employee' : 'Third-Party'}</span></td>
                  <td className="px-4 py-3 font-medium">{a.phone || '—'}</td>
                  <td className="px-4 py-3">{a.branchName}</td>
                  <td className="px-4 py-3">{a.vehicleNumber || a.vehicleType}</td>
                  <td className="px-4 py-3 text-center font-bold">{a.activeOrders}</td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => void toggleOnline(a)}
                      className={`rounded-full px-3 py-1 text-[10px] font-extrabold ${a.availability === 'ONLINE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
                    >
                      {a.availability}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold">Add Delivery Agent</h2>
              <button type="button" onClick={() => setOpen(false)}><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setType('OWN_EMPLOYEE')} className={`rounded-xl border px-3 py-2 text-xs font-bold ${type === 'OWN_EMPLOYEE' ? 'border-[#3C9F89] bg-[#EAF6F2] text-[#057A70]' : 'border-[#E5E7EB]'}`}>Own Employee</button>
              <button type="button" onClick={() => setType('THIRD_PARTY')} className={`rounded-xl border px-3 py-2 text-xs font-bold ${type === 'THIRD_PARTY' ? 'border-[#3C9F89] bg-[#EAF6F2] text-[#057A70]' : 'border-[#E5E7EB]'}`}>Third-Party</button>
            </div>
            {type === 'OWN_EMPLOYEE' ? (
              <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs">
                <option value="">Select HRM Employee</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeCode})</option>)}
              </select>
            ) : (
              <>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Agent Name *" required className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone Number" className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs" />
              </>
            )}
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs">
              <option value="">Select Branch</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} placeholder="Vehicle No (e.g. MH12AB1234)" className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs" />
            <input value={pincodes} onChange={(e) => setPincodes(e.target.value)} placeholder="Serviceable pincodes (comma separated)" className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white">Save Agent</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
