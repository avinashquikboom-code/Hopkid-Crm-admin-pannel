import React, { useEffect, useState } from 'react';
import { RiAddLine, RiEyeLine, RiSearchLine } from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { contactsApi } from '@/features/contacts/api';
import { inventoryApi } from '@/features/inventory/api';
import { purchaseApi } from '@/features/purchase/api';
import type { PurchaseReturn, Supplier, Variant } from '@/schemas';

export const PurchaseReturnListPage: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<PurchaseReturn[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [supplierId, setSupplierId] = useState(0);
  const [variantId, setVariantId] = useState(0);
  const [qty, setQty] = useState(2);
  const [reason, setReason] = useState('Damaged stock');

  const load = async () => {
    setItems(await purchaseApi.listReturns());
  };

  useEffect(() => {
    load().catch(() => {});
    Promise.all([contactsApi.listSuppliers(), inventoryApi.listVariants()])
      .then(([suppliers, { items: variants }]) => {
        setSuppliers(suppliers);
        setVariants(variants);
        if (suppliers[0]) setSupplierId(suppliers[0].id);
        if (variants[0]) setVariantId(variants[0].id);
      })
      .catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = variants.find((x) => x.id === variantId);
    if (!supplierId || !v) return;
    try {
      await purchaseApi.createReturn({
        supplier_id: supplierId,
        reason,
        items: [{ variant_id: v.id, qty, unit_cost: v.purchase_price }],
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
