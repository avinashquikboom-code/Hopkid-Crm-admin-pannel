import React, { useEffect, useState } from 'react';
import { RiAddLine, RiCheckLine, RiCloseLine } from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';
import { stockTransferApi } from '@/features/stock-transfer/api';
import type { StockMovement, StockTransfer, Variant } from '@/schemas';

export const StockTransferListPage: React.FC = () => {
  const { branches } = useAuth();
  const { showToast } = useToast();
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [sourceId, setSourceId] = useState<number>(branches[1]?.id || branches[0]?.id || 1);
  const [destId, setDestId] = useState<number>(branches[0]?.id || 1);
  const [variantId, setVariantId] = useState<number>(0);
  const [qty, setQty] = useState<number>(5);

  const load = async () => {
    // Loaded independently so one unavailable list does not blank the others.
    const [transfersRes, movementsRes, variantsRes] = await Promise.allSettled([
      stockTransferApi.listTransfers(),
      stockTransferApi.listMovements(),
      inventoryApi.listVariants(),
    ]);
    if (transfersRes.status === 'fulfilled') setTransfers(transfersRes.value);
    if (movementsRes.status === 'fulfilled') setMovements(movementsRes.value);
    if (variantsRes.status === 'fulfilled') {
      const { items } = variantsRes.value;
      setVariants(items);
      if (items[0]) setVariantId(items[0].id);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockTransferApi.createTransfer({
        source_branch_id: sourceId,
        dest_branch_id: destId,
        items: [{ variant_id: variantId, qty }],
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
                  <td className="px-3 py-2 font-bold">{m.balance_after ?? '—'}</td>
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

