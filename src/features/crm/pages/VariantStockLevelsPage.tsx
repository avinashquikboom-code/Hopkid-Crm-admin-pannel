import React, { useEffect, useState } from 'react';
import { CrudModulePage } from '@/shared/components/CrudModulePage';
import { formatCurrency } from '@/shared/lib/format';
import { inventoryApi } from '@/features/inventory/api';
import type { Variant } from '@/schemas';

export const VariantStockLevelsPage: React.FC = () => {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [q, setQ] = useState('');

  useEffect(() => {
    inventoryApi
      .listVariants(q)
      .then(({ items }) => setVariants(items))
      .catch(() => {});
  }, [q]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">Variant Stock Levels</h1>
        <p className="text-xs font-semibold text-[#545454]">Monitor SKU-level stock across branches and sizes</p>
      </div>
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by product, SKU, or barcode..."
          className="w-full max-w-sm rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
        />
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Item Code</th>
                <th className="px-4 py-3 font-extrabold">Product</th>
                <th className="px-4 py-3 font-extrabold">Color / Size</th>
                <th className="px-4 py-3 font-extrabold">Branch</th>
                <th className="px-4 py-3 font-extrabold">MRP</th>
                <th className="px-4 py-3 font-extrabold">Stock Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {variants.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-3 font-bold text-[#057A70]">{v.item_code}</td>
                  <td className="px-4 py-3 font-extrabold">{v.product_name}</td>
                  <td className="px-4 py-3">{v.color_name || '—'} / {v.size_name || '—'}</td>
                  <td className="px-4 py-3">{v.branch_name || 'All'}</td>
                  <td className="px-4 py-3">{formatCurrency(v.mrp)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${v.stock_qty <= 15 ? 'bg-rose-50 text-[#DB1215]' : 'bg-[#EBF7F4] text-[#057A70]'}`}>
                      {v.stock_qty}
                    </span>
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

