import React, { useEffect, useState } from 'react';
import { RiAddLine, RiEyeLine, RiSearchLine } from '../components/common/FaIcons';
import { apiRequest, formatCurrency } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const PurchaseListPage: React.FC = () => {
  const { activeBranchId, financialYear } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [details, setDetails] = useState<any>(null);

  const [supplierId, setSupplierId] = useState<number>(0);
  const [variantId, setVariantId] = useState<number>(0);
  const [qty, setQty] = useState<number>(10);
  const [unitCost, setUnitCost] = useState<number>(300);
  const [paidAmount, setPaidAmount] = useState<number>(0);

  const load = async () => {
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (activeBranchId) qs.set('branchId', String(activeBranchId));
    const res = await apiRequest<{ items: any[] }>(`/purchases?${qs.toString()}`);
    setItems(res.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [search, activeBranchId]);

  useEffect(() => {
    Promise.all([
      apiRequest('/contacts/suppliers?pageSize=100'),
      apiRequest('/inventory/variants/search'),
    ])
      .then(([s, v]: any[]) => {
        setSuppliers(s.items || []);
        setVariants(v.items || []);
        if (s.items?.[0]) setSupplierId(s.items[0].id);
        if (v.items?.[0]) {
          setVariantId(v.items[0].id);
          setUnitCost(v.items[0].purchase_price);
        }
      })
      .catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = variants.find((x) => x.id === variantId);
    if (!supplierId || !v) {
      showToast('Select supplier and product variant', 'error');
      return;
    }
    try {
      await apiRequest('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          supplier_id: supplierId,
          branch_id: activeBranchId || 1,
          financial_year: financialYear,
          paid_amount: paidAmount,
          items: [
            {
              variant_id: v.id,
              product_name: v.product_name,
              item_code: v.item_code,
              qty,
              unit_cost: unitCost,
              tax_percent: v.tax_rate || 5,
            },
          ],
        }),
      });
      showToast('Purchase bill created & stock updated');
      setShowCreate(false);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create purchase', 'error');
    }
  };

  const openDetails = async (id: number) => {
    const res = await apiRequest(`/purchases/${id}`);
    setDetails(res);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Purchase List</h1>
          <p className="text-xs font-semibold text-[#545454]">Manage supplier purchase bills and stock inward</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPaidAmount(qty * unitCost);
            setShowCreate(true);
          }}
          className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]"
        >
          <RiAddLine className="h-4 w-4" />
          New Purchase
        </button>
      </div>

      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
        <div className="relative max-w-sm">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#545454]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bill no or supplier..."
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2 pl-9 pr-3 text-xs font-semibold"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Bill No</th>
                <th className="px-4 py-3 font-extrabold">Date</th>
                <th className="px-4 py-3 font-extrabold">Supplier</th>
                <th className="px-4 py-3 font-extrabold">Total</th>
                <th className="px-4 py-3 font-extrabold">Paid</th>
                <th className="px-4 py-3 font-extrabold">Due</th>
                <th className="px-4 py-3 font-extrabold">Status</th>
                <th className="px-4 py-3 text-right font-extrabold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8F8F8]">
                  <td className="px-4 py-3 font-extrabold text-[#057A70]">{p.bill_no}</td>
                  <td className="px-4 py-3">{p.purchase_date}</td>
                  <td className="px-4 py-3 font-bold">{p.supplier_name}</td>
                  <td className="px-4 py-3 font-extrabold">{formatCurrency(p.total_amount)}</td>
                  <td className="px-4 py-3">{formatCurrency(p.paid_amount)}</td>
                  <td className="px-4 py-3 font-bold text-[#DB1215]">{formatCurrency(p.due_amount)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">{p.payment_status}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => openDetails(p.id)} className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]">
                      <RiEyeLine className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#242424]">Create Purchase Bill</h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold">Supplier *</label>
                <select value={supplierId} onChange={(e) => setSupplierId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Product Variant *</label>
                <select
                  value={variantId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setVariantId(id);
                    const found = variants.find((x) => x.id === id);
                    if (found) setUnitCost(found.purchase_price);
                  }}
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
                >
                  {variants.map((v) => <option key={v.id} value={v.id}>{v.product_name} ({v.item_code})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">Qty</label>
                  <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Unit Cost</label>
                  <input type="number" value={unitCost} onChange={(e) => setUnitCost(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Paid Amount</label>
                  <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
                <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">Save Purchase</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {details && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xl rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold">{details.item.bill_no} — {details.item.supplier_name}</h2>
            <p className="text-xs text-[#545454]">Date: {details.item.purchase_date} · Total: {formatCurrency(details.item.total_amount)}</p>
            <table className="mt-4 w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
                <tr>
                  <th className="px-3 py-2 font-bold">Item</th>
                  <th className="px-3 py-2 font-bold">Qty</th>
                  <th className="px-3 py-2 font-bold">Cost</th>
                  <th className="px-3 py-2 font-bold">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {(details.items || []).map((i: any) => (
                  <tr key={i.id}>
                    <td className="px-3 py-2 font-bold">{i.product_name} ({i.item_code})</td>
                    <td className="px-3 py-2">{i.qty}</td>
                    <td className="px-3 py-2">{formatCurrency(i.unit_cost)}</td>
                    <td className="px-3 py-2 font-extrabold">{formatCurrency(i.net_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setDetails(null)} className="rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const PurchaseReturnListPage: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [supplierId, setSupplierId] = useState(0);
  const [variantId, setVariantId] = useState(0);
  const [qty, setQty] = useState(2);
  const [reason, setReason] = useState('Damaged stock');

  const load = async () => {
    const res = await apiRequest<{ items: any[] }>('/purchases/returns');
    setItems(res.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
    Promise.all([apiRequest('/contacts/suppliers?pageSize=100'), apiRequest('/inventory/variants/search')])
      .then(([s, v]: any[]) => {
        setSuppliers(s.items || []);
        setVariants(v.items || []);
        if (s.items?.[0]) setSupplierId(s.items[0].id);
        if (v.items?.[0]) setVariantId(v.items[0].id);
      })
      .catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = variants.find((x) => x.id === variantId);
    if (!supplierId || !v) return;
    try {
      await apiRequest('/purchases/returns', {
        method: 'POST',
        body: JSON.stringify({
          supplier_id: supplierId,
          reason,
          items: [{ variant_id: v.id, qty, unit_cost: v.purchase_price }],
        }),
      });
      showToast('Purchase return recorded');
      setShowCreate(false);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to record return', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Purchase Return List</h1>
          <p className="text-xs font-semibold text-[#545454]">Return defective or excess stock to suppliers</p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          <RiAddLine className="h-4 w-4" />
          New Return
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Return No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">Supplier</th>
              <th className="px-4 py-3 font-extrabold">Reason</th>
              <th className="px-4 py-3 font-extrabold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {items.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{r.return_no}</td>
                <td className="px-4 py-3">{r.return_date}</td>
                <td className="px-4 py-3 font-bold">{r.supplier_name}</td>
                <td className="px-4 py-3">{r.reason}</td>
                <td className="px-4 py-3 font-extrabold">{formatCurrency(r.total_amount)}</td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-[#545454]">No purchase returns yet.</td></tr>}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-3xl border border-[#EBEBEB] bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-lg font-extrabold">Create Purchase Return</h2>
            <div>
              <label className="mb-1 block text-xs font-bold">Supplier</label>
              <select value={supplierId} onChange={(e) => setSupplierId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Variant</label>
              <select value={variantId} onChange={(e) => setVariantId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {variants.map((v) => <option key={v.id} value={v.id}>{v.product_name} ({v.item_code})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Return Qty</label>
              <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Reason</label>
              <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white">Submit Return</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
