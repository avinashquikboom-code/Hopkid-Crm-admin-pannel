import React, { useEffect, useState } from 'react';
import {
  RiAddLine,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeLine,
  RiSearchLine,
} from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';
import type { Variant } from '@/schemas';

export const StockVerificationPage: React.FC = () => {
  const { showToast } = useToast();
  const [list, setList] = useState<any[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<number>(0);
  const [physicalQty, setPhysicalQty] = useState<number>(0);
  const [notes, setNotes] = useState('');

  const load = async () => {
    const [verifications, { items }] = await Promise.all([
      inventoryApi.listStockVerifications(),
      inventoryApi.listVariants(),
    ]);
    setList(verifications.items);
    setVariants(items);
    if (items[0]) {
      setSelectedVariantId(items[0].id);
      setPhysicalQty(items[0].stock_qty);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = variants.find((x) => x.id === selectedVariantId);
    if (!v) return;
    try {
      await inventoryApi.createStockVerification({
        notes,
        items: [{ variant_id: v.id, system_qty: v.stock_qty, physical_qty: physicalQty }],
      });
      showToast('Stock verification recorded and stock adjusted');
      setNotes('');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Verification failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">Stock Verification</h1>
        <p className="text-xs font-semibold text-[#545454]">Audit physical stock against system quantities</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 sm:grid-cols-4 items-end">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold">Select Product Variant</label>
          <select
            value={selectedVariantId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedVariantId(id);
              const found = variants.find((x) => x.id === id);
              if (found) setPhysicalQty(found.stock_qty);
            }}
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.product_name} ({v.item_code}) · System: {v.stock_qty}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Physical Count</label>
          <input
            type="number"
            value={physicalQty}
            onChange={(e) => setPhysicalQty(Number(e.target.value))}
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
          />
        </div>
        <button type="submit" className="rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          Verify & Adjust
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Verification No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">Branch</th>
              <th className="px-4 py-3 font-extrabold">Items</th>
              <th className="px-4 py-3 font-extrabold">Variance Qty</th>
              <th className="px-4 py-3 font-extrabold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {list.map((sv) => (
              <tr key={sv.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{sv.verification_no}</td>
                <td className="px-4 py-3">{sv.verification_date}</td>
                <td className="px-4 py-3">{sv.branch_name || '—'}</td>
                <td className="px-4 py-3">{sv.total_items}</td>
                <td className="px-4 py-3 font-bold">{sv.variance_qty}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">{sv.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
