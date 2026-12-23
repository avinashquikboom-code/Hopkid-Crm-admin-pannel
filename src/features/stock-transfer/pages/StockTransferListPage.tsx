import React, { useEffect, useState } from 'react';
import { RiAddLine, RiCloseLine, RiEyeLine, RiPrinterLine } from '@remixicon/react';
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
  const [detailModal, setDetailModal] = useState<{ item: Record<string, any>; items: Array<Record<string, any>> } | null>(null);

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

  const openTransferDetails = async (id: number) => {
    try {
      setDetailModal(await stockTransferApi.getTransfer(id));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load transfer details', 'error');
    }
  };

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailModal(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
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
              <th className="px-4 py-3 text-right font-extrabold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {transfers.map((t) => (
              <tr key={t.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{t.transfer_no}</td>
                <td className="px-4 py-3">{t.transfer_date}</td>
                <td className="px-4 py-3">{t.source_branch_name}</td>
                <td className="px-4 py-3">{t.dest_branch_name}</td>
                <td className="px-4 py-3 font-bold">{t.total_qty}</td>
                <td className="px-4 py-3"><span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">{t.status}</span></td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-1">
                    <button type="button" onClick={() => openTransferDetails(t.id)} title="View Details" className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4]">
                      <RiEyeLine className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => window.print()} title="Print" className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F1F5F9]">
                      <RiPrinterLine className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {transfers.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-[#545454]">No transfers recorded yet.</td></tr>}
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
      {/* Stock Transfer Details Modal */}
      {detailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <div>
                <h2 className="font-brand text-lg font-extrabold text-[#242424]">Stock Transfer Details</h2>
                <p className="text-xs font-semibold text-[#6B7280]">
                  {detailModal.item.transfer_no} · {detailModal.item.source_branch_name} → {detailModal.item.dest_branch_name}
                </p>
              </div>
              <button type="button" onClick={() => setDetailModal(null)} className="rounded-lg p-1.5 hover:bg-[#F8FAFC]">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 flex-1 overflow-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase text-[#E91E63]">
                  <tr>
                    <th className="px-3 py-2.5">Barcode</th>
                    <th className="px-3 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Pattern</th>
                    <th className="px-3 py-2.5 text-right">Price</th>
                    <th className="px-3 py-2.5 text-center">Status</th>
                    <th className="px-3 py-2.5">Received On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {detailModal.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-mono text-[11px] font-bold text-[#057A70]">{it.barcode}</td>
                      <td className="px-3 py-2 font-bold text-[#242424]">{it.product_name} (Qty: {it.qty})</td>
                      <td className="px-3 py-2 text-[#545454]">{it.pattern_code || '—'}</td>
                      <td className="px-3 py-2 text-right font-semibold">₹{Number(it.price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                      <td className="px-3 py-2 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          it.status === 'RECEIVED' ? 'bg-emerald-50 text-emerald-700' : it.status === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {it.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[#545454]">
                        {it.received_on ? new Date(it.received_on).toLocaleString('en-IN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end border-t border-[#EBEBEB] pt-3">
              <button type="button" onClick={() => setDetailModal(null)} className="rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

