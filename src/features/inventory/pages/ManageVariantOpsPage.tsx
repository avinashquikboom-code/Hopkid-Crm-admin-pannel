import React, { useEffect, useState } from 'react';
import { RiPrinterLine } from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';
import type { Variant } from '@/schemas';

export const ManageVariantOpsPage: React.FC<{
  mode: 'barcode' | 'mrp' | 'commission';
  title: string;
  subtitle: string;
}> = ({ mode, title, subtitle }) => {
  const { showToast } = useToast();
  const [variants, setVariants] = useState<Variant[]>([]);
  const [edits, setEdits] = useState<Record<number, any>>({});

  const load = async () => {
    setVariants((await inventoryApi.listVariants()).items);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [mode]);

  const handleSave = async (v: Variant) => {
    const val = edits[v.id] || {};
    try {
      if (mode === 'barcode') {
        await inventoryApi.updateBarcode(v.id, { barcode: val.barcode ?? v.barcode, item_code: val.item_code ?? v.item_code });
      } else if (mode === 'mrp') {
        await inventoryApi.updatePrice(v.id, { mrp: val.mrp ?? v.mrp, selling_price: val.selling_price ?? v.selling_price });
      } else {
        await inventoryApi.updateCommission(v.product_id, val.commission_percent ?? v.commission_percent);
      }
      showToast('Updated successfully');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Update failed', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
        <p className="text-xs font-semibold text-[#545454]">{subtitle}</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Product</th>
                <th className="px-4 py-3 font-extrabold">Item Code</th>
                <th className="px-4 py-3 font-extrabold">
                  {mode === 'barcode' ? 'Barcode' : mode === 'mrp' ? 'MRP & Selling Price' : 'Commission %'}
                </th>
                <th className="px-4 py-3 text-right font-extrabold">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {variants.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-3 font-extrabold">{v.product_name}</td>
                  <td className="px-4 py-3 font-bold text-[#057A70]">{v.item_code}</td>
                  <td className="px-4 py-3">
                    {mode === 'barcode' && (
                      <input
                        defaultValue={v.barcode}
                        onChange={(e) => setEdits({ ...edits, [v.id]: { ...edits[v.id], barcode: e.target.value } })}
                        className="rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2.5 py-1 font-mono text-xs"
                      />
                    )}
                    {mode === 'mrp' && (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          defaultValue={v.mrp}
                          onChange={(e) => setEdits({ ...edits, [v.id]: { ...edits[v.id], mrp: Number(e.target.value) } })}
                          className="w-24 rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2 py-1 text-xs font-bold"
                        />
                        <input
                          type="number"
                          defaultValue={v.selling_price}
                          onChange={(e) => setEdits({ ...edits, [v.id]: { ...edits[v.id], selling_price: Number(e.target.value) } })}
                          className="w-24 rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2 py-1 text-xs font-bold"
                        />
                      </div>
                    )}
                    {mode === 'commission' && (
                      <input
                        type="number"
                        step="0.5"
                        defaultValue={v.commission_percent}
                        onChange={(e) => setEdits({ ...edits, [v.id]: { ...edits[v.id], commission_percent: Number(e.target.value) } })}
                        className="w-24 rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2 py-1 text-xs font-bold"
                      />
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => handleSave(v)} className="rounded-lg bg-[#3BA38B] px-3 py-1 text-[11px] font-extrabold text-white hover:bg-[#057A70]">
                      Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
