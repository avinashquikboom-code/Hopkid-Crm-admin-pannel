import React, { useCallback, useEffect, useState } from 'react';
import { RiAddLine, RiCheckLine, RiCloseLine, RiDeleteBin6Line, RiRefreshLine, RiSaveLine, RiTruckLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { POSActionModal } from './POSActionModal';

type StockTab = 'LIST' | 'APPROVAL' | 'ADD';

interface PosStockRequestModalProps {
  open: boolean;
  onClose: () => void;
  branchId: number | null;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PosStockRequestModal: React.FC<PosStockRequestModalProps> = ({ open, onClose, branchId, onToast }) => {
  const [tab, setTab] = useState<StockTab>('LIST');
  const [requests, setRequests] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedReq, setSelectedReq] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add request form
  const [toBranchId, setToBranchId] = useState('');
  const [reqDate, setReqDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [refNo, setRefNo] = useState('');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const [reqRes, brRes] = await Promise.allSettled([
        apiRequest<{ items?: any[] }>('/stock-requests?limit=100'),
        apiRequest<{ items?: any[]; data?: any[] }>('/branches?limit=100'),
      ]);
      if (reqRes.status === 'fulfilled') setRequests(reqRes.value.items || []);
      else setError(reqRes.reason?.message || 'Failed to load stock requests.');
      if (brRes.status === 'fulfilled') setBranches(brRes.value.items || brRes.value.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock requests.');
    } finally {
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    if (open) void loadData();
  }, [open, loadData]);

  if (!open) return null;

  const searchProducts = async (q: string) => {
    setSearch(q);
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    try {
      const res = await apiRequest<{ items?: any[] }>(`/inventory/products?search=${encodeURIComponent(q.trim())}&limit=15`);
      setResults(res.items || []);
    } catch {
      setResults([]);
    }
  };

  const addProduct = (p: any) => {
    const id = p.variant_id || p.id;
    setItems((prev) => {
      if (prev.some((x) => x.key === id)) return prev;
      return [...prev, { key: id, product_id: p.product_id || p.id, variant_id: p.variant_id || null, name: p.name || p.product_name, stock: Number(p.stock_qty ?? p.on_hand ?? 0), qty: 1 }];
    });
    setResults([]);
    setSearch('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!toBranchId) {
      onToast('Select a destination branch.', 'error');
      return;
    }
    const sourceId = Number(branchId || branches.find((b: any) => String(b.id) !== String(toBranchId))?.id || 0);
    const destId = Number(toBranchId);
    if (!sourceId || !destId) {
      onToast('Both source and destination branches are required.', 'error');
      return;
    }
    if (sourceId === destId) {
      onToast('Choose two different branches.', 'error');
      return;
    }
    if (items.length === 0) {
      onToast('Add at least one product.', 'error');
      return;
    }
    const invalidItem = items.find((it) => !it.variant_id || Number(it.variant_id) <= 0 || Number(it.qty) <= 0);
    if (invalidItem) {
      onToast(`Select a valid variant and positive quantity for "${invalidItem.name}".`, 'error');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/stock-requests', {
        method: 'POST',
        body: JSON.stringify({
          source_branch_id: sourceId,
          dest_branch_id: destId,
          notes: refNo.trim() ? `Ref: ${refNo.trim()} (${reqDate})` : `Request Date: ${reqDate}`,
          items: items.map((it) => ({ variant_id: Number(it.variant_id), qty: Math.max(1, Number(it.qty) || 1) })),
        }),
      });
      onToast('Stock request submitted.');
      setItems([]);
      setRefNo('');
      setTab('LIST');
      await loadData();
    } catch (err: any) {
      onToast(err?.message || 'Failed to create stock request.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (id: number, action: 'approve' | 'reject') => {
    try {
      await apiRequest(`/stock-requests/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision: action === 'approve' ? 'APPROVED' : 'REJECTED' }),
      });
      onToast(`Stock request ${action === 'approve' ? 'approved' : 'rejected'}.`);
      await loadData();
    } catch (err: any) {
      onToast(err?.message || `Failed to ${action} request.`, 'error');
    }
  };

  return (
    <POSActionModal
      open={open}
      onClose={onClose}
      title="Stock Request"
      subtitle="Request, track & approve inter-branch stock"
      icon={RiTruckLine}
      error={error}
      headerActions={
        <button type="button" onClick={() => void loadData()} className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 text-xs font-bold cursor-pointer">
          <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      }
    >
      <div className="flex h-full flex-col">
        <div className="flex gap-1 overflow-x-auto border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2">
          {([
            { key: 'LIST', label: 'Stock Request List' },
            { key: 'APPROVAL', label: 'Stock Approval List' },
            { key: 'ADD', label: 'Add Stock Request' },
          ] as const).map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${tab === t.key ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 text-xs space-y-4">

          {tab === 'LIST' && (
            <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-[#EAF6F2] text-[#057A70] uppercase text-[11px] font-bold">
                  <tr>
                    <th className="px-3 py-2.5">Request No</th>
                    <th className="px-3 py-2.5">Request Date</th>
                    <th className="px-3 py-2.5">From Branch</th>
                    <th className="px-3 py-2.5">To Branch</th>
                    <th className="px-3 py-2.5">Reference No</th>
                    <th className="px-3 py-2.5 text-right">Requested Qty</th>
                    <th className="px-3 py-2.5 text-right">Received Qty</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {requests.length === 0 ? (
                    <tr><td colSpan={8} className="px-3 py-8 text-center text-[#64748B]">No stock requests found.</td></tr>
                  ) : (
                    requests.map((r: any) => (
                      <tr key={r.id} className="hover:bg-[#F0F8F5]">
                        <td className="px-3 py-2 font-mono font-bold text-[#057A70]">{r.request_no || `SR-${r.id}`}</td>
                        <td className="px-3 py-2">{String(r.request_date || r.createdAt || '').slice(0, 10)}</td>
                        <td className="px-3 py-2">{r.source_branch_name || r.from_branch_name || '—'}</td>
                        <td className="px-3 py-2">{r.dest_branch_name || r.branch_name || r.to_branch_name || '—'}</td>
                        <td className="px-3 py-2">{r.notes || r.reference_no || '—'}</td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">{r.requested_qty ?? r.total_qty ?? 0}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.received_qty ?? r.transferred_qty ?? 0}</td>
                        <td className="px-3 py-2 font-bold">{r.status || 'PENDING'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'APPROVAL' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full min-w-[520px] text-left">
                  <thead className="bg-[#EAF6F2] text-[#057A70] uppercase text-[11px] font-bold">
                    <tr>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Request No</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">From</th>
                      <th className="px-3 py-2">To</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {requests.length === 0 ? (
                      <tr><td colSpan={6} className="px-3 py-8 text-center text-[#64748B]">No requests pending approval.</td></tr>
                    ) : (
                      requests.map((r: any) => (
                        <tr key={r.id} onClick={() => setSelectedReq(r)} className={`cursor-pointer hover:bg-[#F0F8F5] ${selectedReq?.id === r.id ? 'bg-[#EAF6F2]/60' : ''}`}>
                          <td className="px-3 py-2">
                            <div className="flex gap-1">
                              <button type="button" onClick={(e) => { e.stopPropagation(); void handleApprove(r.id, 'approve'); }} className="rounded bg-[#3C9F89] p-1 text-white cursor-pointer" title="Approve">
                                <RiCheckLine className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" onClick={(e) => { e.stopPropagation(); void handleApprove(r.id, 'reject'); }} className="rounded bg-rose-500 p-1 text-white cursor-pointer" title="Reject">
                                <RiCloseLine className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-2 font-mono font-bold">{r.request_no || `SR-${r.id}`}</td>
                          <td className="px-3 py-2">{String(r.request_date || '').slice(0, 10)}</td>
                          <td className="px-3 py-2">{r.source_branch_name || r.from_branch_name || '—'}</td>
                          <td className="px-3 py-2">{r.dest_branch_name || r.branch_name || r.to_branch_name || '—'}</td>
                          <td className="px-3 py-2 text-right font-bold">{r.requested_qty ?? 0}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="lg:col-span-5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                <h3 className="mb-2 font-extrabold text-[#242424]">Product Details</h3>
                {!selectedReq ? (
                  <p className="text-[#64748B]">Select a request row to inspect its items.</p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
                    <table className="w-full text-left">
                      <thead className="bg-[#EAF6F2] text-[10px] font-bold uppercase text-[#057A70]">
                        <tr>
                          <th className="px-2.5 py-2">Item Code</th>
                          <th className="px-2.5 py-2">Design No</th>
                          <th className="px-2.5 py-2">Variant</th>
                          <th className="px-2.5 py-2 text-right">Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {(selectedReq.items || []).map((it: any, i: number) => (
                          <tr key={i}>
                            <td className="px-2.5 py-1.5 font-mono">{it.item_code || '—'}</td>
                            <td className="px-2.5 py-1.5">{it.design_no || '—'}</td>
                            <td className="px-2.5 py-1.5">{it.variant_name || it.size_name || '—'}</td>
                            <td className="px-2.5 py-1.5 text-right font-bold">{it.requested_qty ?? it.qty ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'ADD' && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold">To Branch *</label>
                  <select required value={toBranchId} onChange={(e) => setToBranchId(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5">
                    <option value="">Select branch</option>
                    {branches.map((b: any) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Request Date</label>
                  <input type="date" value={reqDate} onChange={(e) => setReqDate(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Reference No</label>
                  <input type="text" value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="Optional ref" className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                </div>
              </div>

              <div className="relative">
                <input type="text" value={search} onChange={(e) => void searchProducts(e.target.value)} placeholder="Search product or barcode..." className="h-9 w-full rounded-lg border border-[#E5E7EB] px-3" />
                {results.length > 0 && (
                  <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-lg divide-y divide-[#F1F5F9]">
                    {results.map((p: any, idx: number) => (
                      <button key={p.variant_id || p.id || idx} type="button" onClick={() => addProduct(p)} className="flex w-full items-center justify-between px-3 py-2 hover:bg-[#EAF6F2] cursor-pointer text-left">
                        <span className="font-bold">{p.name || p.product_name}</span>
                        <span className="text-[#057A70] font-semibold">Stock: {p.stock_qty ?? p.on_hand ?? 0}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full text-left">
                  <thead className="bg-[#EAF6F2] text-[11px] font-bold uppercase text-[#057A70]">
                    <tr>
                      <th className="w-12 px-3 py-2">#</th>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Available</th>
                      <th className="w-16 px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] bg-white">
                    {items.length === 0 ? (
                      <tr><td colSpan={5} className="px-3 py-6 text-center text-[#64748B]">Search and add products above.</td></tr>
                    ) : (
                      items.map((it, i) => (
                        <tr key={it.key}>
                          <td className="px-3 py-2">{i + 1}</td>
                          <td className="px-3 py-2 font-bold">{it.name}</td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={1}
                              value={it.qty}
                              onChange={(e) => setItems((prev) => prev.map((x) => (x.key === it.key ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x)))}
                              className="h-7 w-16 rounded border border-[#E5E7EB] px-2 text-right font-bold"
                            />
                          </td>
                          <td className="px-3 py-2 text-right">{it.stock}</td>
                          <td className="px-3 py-2 text-right">
                            <button type="button" onClick={() => setItems((prev) => prev.filter((x) => x.key !== it.key))} className="text-rose-600 cursor-pointer">
                              <RiDeleteBin6Line className="h-4 w-4 inline" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={saving || items.length === 0} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer disabled:opacity-50">
                  {items.length === 0 ? <RiAddLine className="h-4 w-4" /> : <RiSaveLine className="h-4 w-4" />}
                  {saving ? 'Submitting...' : 'Submit Stock Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </POSActionModal>
  );
};
