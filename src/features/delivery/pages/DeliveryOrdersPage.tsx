import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { RiFileExcel2Line, RiMagicLine, RiUserAddLine } from '@remixicon/react';
import { deliveryApi, type DeliveryAgent } from '../api';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';

interface Props {
  bucket: 'unassigned' | 'assigned' | 'history' | 'failed' | 'returns';
  title: string;
}

export const DeliveryOrdersPage: React.FC<Props> = ({ bucket, title }) => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<any[]>([]);
  const [agents, setAgents] = useState<DeliveryAgent[]>([]);
  const [search, setSearch] = useState('');
  const [assigning, setAssigning] = useState<any | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState('');

  const load = async () => {
    const [oRes, aRes] = await Promise.all([deliveryApi.orders(bucket, search), deliveryApi.agents()]);
    setOrders(oRes.items || []);
    setAgents(aRes.items || []);
  };

  useEffect(() => {
    void load();
  }, [bucket]);

  const handleAssign = async () => {
    if (!assigning || !selectedAgentId) return;
    try {
      await deliveryApi.assignOrder(assigning.id, Number(selectedAgentId));
      showToast(`Assigned ${assigning.order_no}`);
      setAssigning(null);
      setSelectedAgentId('');
      void load();
    } catch (err: any) {
      showToast(err?.message || 'Assignment failed', 'error');
    }
  };

  const handleAutoAssign = async (order: any) => {
    try {
      const res = await deliveryApi.autoAssignOrder(order.id);
      if (res.assigned) {
        showToast(`Auto-assigned ${order.order_no} to ${res.agentName}`);
        void load();
      } else {
        showToast(res.message || 'No eligible online agent available', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Auto-assign failed', 'error');
    }
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(orders.map((o) => ({
      'Order No': o.order_no,
      Customer: o.customer_name,
      Branch: o.assigned_branch_name || '',
      Agent: o.delivery_agent_name || '',
      Amount: o.grand_total,
      Payment: `${o.payment_mode} (${o.payment_status})`,
      Status: o.delivery_status || o.order_status,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    XLSX.writeFile(wb, `hopkid-delivery-${bucket}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
        <div className="flex items-center gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void load()} placeholder="Search order / customer..." className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs" />
          <button type="button" onClick={exportExcel} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3 text-xs font-bold text-[#057A70]"><RiFileExcel2Line className="h-4 w-4" /> Export</button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#EAF6F2] text-[11px] font-extrabold uppercase text-[#057A70]">
              <tr>
                <th className="px-4 py-3">Order No</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Agent</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {orders.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-[#6B7280]">No orders found in this queue.</td></tr>
              ) : orders.map((o) => (
                <tr key={o.id} className="hover:bg-[#F8FCFA]">
                  <td className="px-4 py-3 font-extrabold text-[#057A70]">{o.order_no}</td>
                  <td className="px-4 py-3"><div className="font-bold">{o.customer_name}</div><div className="text-[11px] text-[#6B7280]">{o.customer_mobile || ''}</div></td>
                  <td className="px-4 py-3">{o.assigned_branch_name || 'Unassigned'}</td>
                  <td className="px-4 py-3 font-semibold">{o.delivery_agent_name || '—'}</td>
                  <td className="px-4 py-3 text-right font-bold">{formatCurrency(o.grand_total)}</td>
                  <td className="px-4 py-3 text-center"><span className="rounded-full bg-[#EAF6F2] px-2.5 py-0.5 text-[10px] font-bold text-[#057A70]">{o.delivery_status || o.order_status}</span></td>
                  <td className="px-4 py-3 text-center">
                    {bucket === 'unassigned' && (
                      <div className="flex items-center justify-center gap-1.5">
                        <button type="button" onClick={() => setAssigning(o)} className="inline-flex items-center gap-1 rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[11px] font-bold text-white"><RiUserAddLine className="h-3.5 w-3.5" /> Assign</button>
                        <button type="button" onClick={() => void handleAutoAssign(o)} className="inline-flex items-center gap-1 rounded-lg border border-[#3C9F89] px-2.5 py-1 text-[11px] font-bold text-[#057A70]"><RiMagicLine className="h-3.5 w-3.5" /> Auto</button>
                      </div>
                    )}
                    {bucket === 'assigned' && (
                      <button type="button" onClick={() => void deliveryApi.updateStatus(o.id, { status: 'OUT_FOR_DELIVERY' }).then(() => { showToast('Marked Out for Delivery'); void load(); })} className="rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[11px] font-bold text-white">Start Delivery</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {assigning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-2xl">
            <h2 className="text-base font-extrabold">Assign {assigning.order_no}</h2>
            <select value={selectedAgentId} onChange={(e) => setSelectedAgentId(e.target.value)} className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs">
              <option value="">Select Delivery Agent</option>
              {agents.filter((a) => a.isActive).map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.availability} · {a.activeOrders} active)</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssigning(null)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="button" onClick={() => void handleAssign()} className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white">Confirm</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
