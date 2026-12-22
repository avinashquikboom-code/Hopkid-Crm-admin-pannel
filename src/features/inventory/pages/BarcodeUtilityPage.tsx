import React, { useEffect, useState } from 'react';
import { RiPrinterLine } from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';
import type { Variant } from '@/schemas';

export const BarcodeUtilityPage: React.FC = () => {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [selected, setSelected] = useState<Variant | null>(null);
  const [copies, setCopies] = useState(4);

  useEffect(() => {
    inventoryApi
      .listVariants()
      .then(({ items }) => {
        setVariants(items);
        setSelected(items[0] ?? null);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between no-print">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Barcode Utility</h1>
          <p className="text-xs font-semibold text-[#545454]">Generate and print retail garment barcode stickers</p>
        </div>
        <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white">
          <RiPrinterLine className="h-4 w-4" /> Print Labels
        </button>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 no-print">
        <select
          value={selected?.id || ''}
          onChange={(e) => setSelected(variants.find((v) => v.id === Number(e.target.value)) ?? null)}
          className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
        >
          {variants.map((v) => <option key={v.id} value={v.id}>{v.product_name} ({v.item_code})</option>)}
        </select>
        <input type="number" min={1} max={24} value={copies} onChange={(e) => setCopies(Number(e.target.value))} className="w-24 rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-bold" />
      </div>

      {selected && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: copies }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-dashed border-[#EBEBEB] bg-white p-3 text-center">
              <p className="text-[11px] font-extrabold text-[#057A70]">HOPKID RETAIL</p>
              <p className="text-xs font-bold truncate">{selected.product_name}</p>
              <p className="my-1.5 font-mono text-sm font-extrabold tracking-widest border-y border-[#EBEBEB] py-1">
                *{selected.barcode}*
              </p>
              <p className="text-[11px] font-bold">MRP: {formatCurrency(selected.mrp)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

