import React, { useEffect, useState } from 'react';
import { RiAddLine, RiCheckLine, RiCloseLine } from '../components/common/FaIcons';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const StockTransferListPage: React.FC = () => {
  const { branches } = useAuth();
  const { showToast } = useToast();
  const [transfers, setTransfers] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [sourceId, setSourceId] = useState<number>(branches[1]?.id || branches[0]?.id || 1);
  const [destId, setDestId] = useState<number>(branches[0]?.id || 1);
  const [variantId, setVariantId] = useState<number>(0);
  const [qty, setQty] = useState<number>(5);

  const load = async () => {
    const [tRes, mRes, vRes]: any[] = await Promise.all([
      apiRequest('/stock-transfer/transfers'),
      apiRequest('/stock-transfer/movements'),
      apiRequest('/inventory/variants/search'),
    ]);
    setTransfers(tRes.items || []);
    setMovements(mRes.items || []);
    setVariants(vRes.items || []);
    if (vRes.items?.[0]) setVariantId(vRes.items[0].id);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/stock-transfer/transfers', {
        method: 'POST',
        body: JSON.stringify({
          source_branch_id: sourceId,
          dest_branch_id: destId,
          items: [{ variant_id: variantId, qty }],
        }),
      });
      showToast('Stock transfer completed');
      setShowCreate(false);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Transfer failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Stock Transfer List</h1>
          <p className="text-xs font-semibold text-[#545454]">Transfer inventory between warehouses and retail stores</p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          <RiAddLine className="h-4 w-4" />
          New Transfer
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Transfer No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">Source</th>
              <th className="px-4 py-3 font-extrabold">Destination</th>
              <th className="px-4 py-3 font-extrabold">Qty</th>
              <th className="px-4 py-3 font-extrabold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {transfers.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{t.transfer_no}</td>
                <td className="px-4 py-3">{t.transfer_date}</td>
                <td className="px-4 py-3">{t.source_branch_name}</td>
                <td className="px-4 py-3">{t.dest_branch_name}</td>
                <td className="px-4 py-3 font-bold">{t.total_qty}</td>
                <td className="px-4 py-3"><span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">{t.status}</span></td>
              </tr>
            ))}
            {transfers.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-[#545454]">No transfers recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Stock Movement History */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4">
        <h2 className="text-sm font-extrabold text-[#242424] mb-3">Recent Stock Movement History</h2>
        <div className="overflow-x-auto max-h-64">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-3 py-2 font-bold">Type</th>
                <th className="px-3 py-2 font-bold">Ref</th>
                <th className="px-3 py-2 font-bold">Product</th>
                <th className="px-3 py-2 font-bold">Change</th>
                <th className="px-3 py-2 font-bold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {movements.slice(0, 15).map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-2 font-bold">{m.movement_type}</td>
                  <td className="px-3 py-2 text-[#057A70]">{m.ref_no}</td>
                  <td className="px-3 py-2">{m.product_name} ({m.item_code})</td>
                  <td className={`px-3 py-2 font-extrabold ${m.qty_change >= 0 ? 'text-[#22C55E]' : 'text-[#DB1215]'}`}>
                    {m.qty_change >= 0 ? `+${m.qty_change}` : m.qty_change}
                  </td>
                  <td className="px-3 py-2 font-bold">{m.balance_after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-3xl border border-[#EBEBEB] bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-lg font-extrabold">Create Stock Transfer</h2>
            <div>
              <label className="mb-1 block text-xs font-bold">Source Warehouse / Branch</label>
              <select value={sourceId} onChange={(e) => setSourceId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Destination Warehouse / Branch</label>
              <select value={destId} onChange={(e) => setDestId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Product Variant</label>
              <select value={variantId} onChange={(e) => setVariantId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {variants.map((v) => <option key={v.id} value={v.id}>{v.product_name} ({v.item_code}) · Avail: {v.stock_qty}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Transfer Qty</label>
              <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white">Transfer Stock</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const StockRequestsPage: React.FC<{ approvalMode?: boolean }> = ({ approvalMode = false }) => {
  const { branches } = useAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [sourceId, setSourceId] = useState<number>(branches[1]?.id || 2);
  const [destId, setDestId] = useState<number>(branches[0]?.id || 1);
  const [variantId, setVariantId] = useState<number>(0);
  const [qty, setQty] = useState<number>(10);

  const load = async () => {
    const qs = approvalMode ? '?status=PENDING' : '';
    const [rRes, vRes]: any[] = await Promise.all([
      apiRequest(`/stock-transfer/requests${qs}`),
      apiRequest('/inventory/variants/search'),
    ]);
    setRequests(rRes.items || []);
    setVariants(vRes.items || []);
    if (vRes.items?.[0]) setVariantId(vRes.items[0].id);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [approvalMode]);

  const handleDecision = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await apiRequest(`/stock-transfer/requests/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      showToast(`Stock request ${decision.toLowerCase()}`);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Action failed', 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/stock-transfer/requests', {
        method: 'POST',
        body: JSON.stringify({
          source_branch_id: sourceId,
          dest_branch_id: destId,
          items: [{ variant_id: variantId, requested_qty: qty }],
        }),
      });
      showToast('Stock request submitted');
      setShowCreate(false);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create request', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">
            {approvalMode ? 'Stock Request Approval' : 'Stock Request List'}
          </h1>
          <p className="text-xs font-semibold text-[#545454]">
            {approvalMode ? 'Approve or reject pending inter-branch stock requests' : 'Request stock replenishment from central warehouse'}
          </p>
        </div>
        {!approvalMode && (
          <button type="button" onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
            <RiAddLine className="h-4 w-4" />
            New Request
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Request No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">From</th>
              <th className="px-4 py-3 font-extrabold">To</th>
              <th className="px-4 py-3 font-extrabold">Qty</th>
              <th className="px-4 py-3 font-extrabold">Status</th>
              <th className="px-4 py-3 text-right font-extrabold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {requests.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{r.request_no}</td>
                <td className="px-4 py-3">{r.request_date}</td>
                <td className="px-4 py-3">{r.source_branch_name}</td>
                <td className="px-4 py-3">{r.dest_branch_name}</td>
                <td className="px-4 py-3 font-bold">{r.total_qty}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    r.status === 'APPROVED' ? 'bg-[#EBF7F4] text-[#057A70]' : r.status === 'REJECTED' ? 'bg-rose-50 text-[#DB1215]' : 'bg-[#F1F3CD] text-[#242424]'
                  }`}>
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {r.status === 'PENDING' && (
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => handleDecision(r.id, 'APPROVED')} className="flex items-center gap-1 rounded-lg bg-[#3BA38B] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#057A70]">
                        <RiCheckLine className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button type="button" onClick={() => handleDecision(r.id, 'REJECTED')} className="flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-[#DB1215] hover:bg-rose-100">
                        <RiCloseLine className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {requests.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-[#545454]">No stock requests found.</td></tr>}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-3xl border border-[#EBEBEB] bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-lg font-extrabold">New Stock Request</h2>
            <div>
              <label className="mb-1 block text-xs font-bold">Source Warehouse</label>
              <select value={sourceId} onChange={(e) => setSourceId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Destination Store</label>
              <select value={destId} onChange={(e) => setDestId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Product Variant</label>
              <select value={variantId} onChange={(e) => setVariantId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {variants.map((v) => <option key={v.id} value={v.id}>{v.product_name} ({v.item_code})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Requested Qty</label>
              <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white">Submit Request</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
