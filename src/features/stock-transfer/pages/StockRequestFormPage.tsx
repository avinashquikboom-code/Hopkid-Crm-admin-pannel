import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiMailLine,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiWhatsappLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { inventoryApi } from '@/features/inventory/api';
import { stockTransferApi } from '@/features/stock-transfer/api';
import type { Variant } from '@/schemas';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';

interface ReqRow {
  variantId: number;
  productName: string;
  itemCode: string;
  barcode: string;
  qty: number;
  availableStock: number;
}

export const StockRequestFormPage: React.FC = () => {
  const { branches, activeBranchId } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [sourceBranchId, setSourceBranchId] = useState(activeBranchId ? String(activeBranchId) : '');
  const [destBranchId, setDestBranchId] = useState('');
  const [requestDate, setRequestDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState('');

  const [variants, setVariants] = useState<Variant[]>([]);
  const [prodQuery, setProdQuery] = useState('');
  const [rows, setRows] = useState<ReqRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    inventoryApi.listVariants().then(({ items }) => setVariants(items || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!sourceBranchId && branches[0]) setSourceBranchId(String(branches[0].id));
    if (!destBranchId && branches[1]) setDestBranchId(String(branches[1].id));
  }, [branches, sourceBranchId, destBranchId]);

  const branchOptions = useMemo<SearchableOption[]>(
    () => branches.map((b) => ({ value: String(b.id), label: b.name })),
    [branches]
  );

  const searchResults = useMemo(() => {
    const q = prodQuery.trim().toLowerCase();
    if (!q) return [];
    return variants
      .filter((v) => `${v.product_name} ${v.item_code} ${v.barcode}`.toLowerCase().includes(q))
      .slice(0, 10);
  }, [prodQuery, variants]);

  const addProduct = (v: Variant) => {
    if (rows.some((r) => r.variantId === v.id)) {
      setRows((prev) => prev.map((r) => (r.variantId === v.id ? { ...r, qty: r.qty + 1 } : r)));
    } else {
      setRows((prev) => [
        ...prev,
        {
          variantId: v.id,
          productName: v.product_name,
          itemCode: v.item_code,
          barcode: v.barcode || v.item_code,
          qty: 1,
          availableStock: Number(v.stock_qty || 0),
        },
      ]);
    }
    setProdQuery('');
    setDirty(true);
  };

  const buildShareText = () => {
    const src = branches.find((b) => String(b.id) === sourceBranchId)?.name || 'Source';
    const dst = branches.find((b) => String(b.id) === destBranchId)?.name || 'Destination';
    const lines = rows.map((r, i) => `${i + 1}. ${r.productName} (${r.itemCode}) - Qty: ${r.qty}`).join('\n');
    return `Hopkid Stock Request (${requestDate})\nFrom: ${src}\nTo: ${dst}${referenceNo ? `\nRef: ${referenceNo}` : ''}\n\nItems:\n${lines}`;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!sourceBranchId || !destBranchId) {
      setError('Select both From Branch and To Branch.');
      return;
    }
    if (sourceBranchId === destBranchId) {
      setError('From Branch and To Branch must be different.');
      return;
    }
    if (rows.length === 0) {
      setError('Add at least one product to request.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await stockTransferApi.createRequest({
        source_branch_id: Number(sourceBranchId),
        dest_branch_id: Number(destBranchId),
        notes: referenceNo.trim() ? `Ref: ${referenceNo.trim()}` : undefined,
        items: rows.map((r) => ({ variant_id: r.variantId, requested_qty: Math.max(1, r.qty) })),
      });
      showToast('Stock request submitted successfully');
      setDirty(false);
      navigate('/StockRequest/StockRequestlist');
    } catch (err: any) {
      setError(err?.message || 'Failed to save stock request.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    navigate('/StockRequest/StockRequestlist');
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#E91E63]">Create Stock Request</h1>
          <nav className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]">Home</Link>
            <span>/</span>
            <Link to="/StockRequest/StockRequestlist" className="hover:text-[#057A70]">Stock Requests</Link>
            <span>/</span>
            <span className="text-[#242424]">New Request</span>
          </nav>
        </div>
        <button type="button" onClick={handleCancel} className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-4 text-xs font-bold hover:bg-[#F8FAFC]">
          <RiArrowLeftLine className="h-4 w-4" /> Back to List
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Request Info */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Request No.</label>
            <input readOnly placeholder="Auto-generated (SR-...)" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#EBF7F4] px-3 text-xs font-bold text-[#057A70]" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">From Branch *</label>
            <SearchableSelect value={sourceBranchId} onChange={(v) => { setSourceBranchId(v); setDirty(true); }} options={branchOptions} placeholder="Select Source Branch" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">To Branch *</label>
            <SearchableSelect value={destBranchId} onChange={(v) => { setDestBranchId(v); setDirty(true); }} options={branchOptions} placeholder="Select Destination Branch" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Request Date *</label>
            <input type="date" value={requestDate} onChange={(e) => { setRequestDate(e.target.value); setDirty(true); }} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Reference No.</label>
            <input value={referenceNo} onChange={(e) => { setReferenceNo(e.target.value); setDirty(true); }} placeholder="Optional reference note or number" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
          </div>
        </div>
      </section>

      {/* Product Search */}
      <section className="relative rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
        <div className="relative">
          <RiSearchLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#057A70]" />
          <input
            value={prodQuery}
            onChange={(e) => setProdQuery(e.target.value)}
            placeholder="Enter Barcode or Search Product"
            className="h-11 w-full rounded-xl border border-[#3C9F89]/40 bg-[#F8FAFC] pl-10 pr-4 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
          />
        </div>
        {searchResults.length > 0 && (
          <div className="absolute left-4 right-4 top-16 z-30 max-h-64 overflow-y-auto rounded-xl border border-[#EBEBEB] bg-white shadow-xl divide-y divide-[#EBEBEB]">
            {searchResults.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => addProduct(v)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs hover:bg-[#EBF7F4]"
              >
                <div>
                  <div className="font-bold text-[#242424]">{v.product_name}</div>
                  <div className="font-mono text-[10px] text-[#6B7280]">{v.item_code} · {v.barcode}</div>
                </div>
                <span className="font-extrabold text-[#057A70]">Avail: {v.stock_qty}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 5-Column Product Table */}
      <section className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase text-[#E91E63]">
              <tr>
                <th className="w-16 px-4 py-3 text-center">Sr. No.</th>
                <th className="px-4 py-3">Product</th>
                <th className="w-28 px-4 py-3 text-center">Qty</th>
                <th className="w-36 px-4 py-3 text-center">Available Stock</th>
                <th className="w-20 px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {rows.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-xs font-semibold text-[#6B7280]">Scan a barcode or search above to add products.</td></tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.variantId} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 text-center font-bold text-[#545454]">{idx + 1}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-bold text-[#242424]">{r.productName}</div>
                      <div className="font-mono text-[10px] text-[#6B7280]">{r.itemCode}</div>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <input
                        type="number"
                        min={1}
                        value={r.qty}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 1);
                          setRows((prev) => prev.map((x) => (x.variantId === r.variantId ? { ...x, qty: val } : x)));
                          setDirty(true);
                        }}
                        className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-center text-xs font-bold"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">{r.availableStock}</span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <button type="button" onClick={() => setRows((p) => p.filter((x) => x.variantId !== r.variantId))} className="rounded-lg p-1.5 text-[#A7144C] hover:bg-[#FFF2F6]">
                        <RiDeleteBinLine className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Action Buttons */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-[#EBEBEB] bg-white/95 px-5 py-3 shadow-sm">
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(buildShareText())}`, '_blank')}
          className="flex h-9 items-center gap-1.5 rounded-xl bg-[#22C55E] px-4 text-xs font-bold text-white hover:bg-[#16A34A] disabled:opacity-50"
        >
          <RiWhatsappLine className="h-4 w-4" /> Send WhatsApp
        </button>
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={() => {
            window.location.href = `mailto:?subject=${encodeURIComponent('Hopkid Stock Request')}&body=${encodeURIComponent(buildShareText())}`;
          }}
          className="flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-4 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] disabled:opacity-50"
        >
          <RiMailLine className="h-4 w-4" /> Send Email
        </button>
        <button type="button" onClick={handleCancel} className="h-9 rounded-xl border border-[#EBEBEB] bg-white px-4 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white hover:bg-[#057A70] disabled:opacity-60">
          {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </form>
  );
};
