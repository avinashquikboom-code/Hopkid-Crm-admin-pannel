import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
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
  const [savedRequestNo, setSavedRequestNo] = useState('');

  const [variants, setVariants] = useState<Variant[]>([]);
  const [prodQuery, setProdQuery] = useState('');
  const [rows, setRows] = useState<ReqRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const branchIdNum = sourceBranchId ? Number(sourceBranchId) : null;
    inventoryApi
      .listVariants('', { branchId: branchIdNum })
      .then(({ items }) => setVariants(items || []))
      .catch(() => {});
  }, [sourceBranchId]);

  useEffect(() => {
    if (branches.length === 0) return;
    if (!sourceBranchId) {
      const preferred =
        activeBranchId && branches.some((b) => b.id === activeBranchId)
          ? String(activeBranchId)
          : String(branches[0].id);
      setSourceBranchId(preferred);
    }
  }, [branches, activeBranchId, sourceBranchId]);

  useEffect(() => {
    if (branches.length < 2) return;
    if (!destBranchId || destBranchId === sourceBranchId) {
      const other = branches.find((b) => String(b.id) !== sourceBranchId);
      if (other) setDestBranchId(String(other.id));
    }
  }, [branches, sourceBranchId, destBranchId]);

  const toBranchOptions = useMemo<SearchableOption[]>(
    () =>
      branches
        .filter((b) => branches.length < 2 || String(b.id) !== sourceBranchId)
        .map((b) => ({ value: String(b.id), label: b.name })),
    [branches, sourceBranchId]
  );

  const searchResults = useMemo(() => {
    const q = prodQuery.trim().toLowerCase();
    if (!q) return [];
    return variants
      .filter((v) => `${v.product_name} ${v.item_code} ${v.barcode}`.toLowerCase().includes(q))
      .slice(0, 10);
  }, [prodQuery, variants]);

  const addProduct = (v: Variant) => {
    setSavedRequestNo('');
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
    return `Hopkid Stock Request${savedRequestNo ? ` ${savedRequestNo}` : ''} (${requestDate})\nFrom: ${src}\nTo: ${dst}${
      referenceNo ? `\nRef: ${referenceNo}` : ''
    }\n\nItems:\n${lines}`;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!sourceBranchId || !destBranchId) {
      setError('Please select a valid To Branch.');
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
      const res = await stockTransferApi.createRequest({
        source_branch_id: Number(sourceBranchId),
        dest_branch_id: Number(destBranchId),
        notes: referenceNo.trim() ? `Ref: ${referenceNo.trim()}` : undefined,
        items: rows.map((r) => ({ variant_id: r.variantId, requested_qty: Math.max(1, r.qty) })),
      });
      const reqNo = String((res as any)?.item?.request_no || (res as any)?.request_no || '');
      if (reqNo) setSavedRequestNo(reqNo);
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
    <form onSubmit={handleSave} className="min-w-0 space-y-5 pb-6">
      {/* Page Header & Breadcrumb */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#057A70]">
          Stock Request
        </h1>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
          <Link to="/" className="hover:text-[#057A70]">
            Home
          </Link>
          <span>/</span>
          <Link to="/stock-transfer/list" className="hover:text-[#057A70]">
            Stock Transfer
          </Link>
          <span>/</span>
          <span className="font-bold text-[#057A70]">Stock Request</span>
        </nav>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Card 1: Stock Request Information (4 Equal Columns) */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Request No.<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <input
              readOnly
              value={savedRequestNo}
              placeholder="Auto-generated on save"
              className="h-10 w-full cursor-not-allowed rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] px-3 text-xs font-extrabold text-[#057A70] placeholder:font-medium placeholder:text-[#9CA3AF] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              To Branch<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <SearchableSelect
              value={destBranchId}
              onChange={(v) => {
                setDestBranchId(v);
                setDirty(true);
              }}
              options={toBranchOptions}
              placeholder="Select Branch"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Request Date<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <input
              type="date"
              value={requestDate}
              onChange={(e) => {
                setRequestDate(e.target.value);
                setDirty(true);
              }}
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#242424] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Reference No
            </label>
            <input
              value={referenceNo}
              onChange={(e) => {
                setReferenceNo(e.target.value);
                setDirty(true);
              }}
              placeholder="Optional reference number"
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#242424] placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Card 2: Product Selection, Table & Bottom Action Buttons */}
      <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {/* Centered Search Input */}
        <div className="relative border-b border-[#E5E7EB] px-5 py-4">
          <div className="relative mx-auto w-full max-w-xl">
            <RiSearchLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#057A70]" />
            <input
              value={prodQuery}
              onChange={(e) => setProdQuery(e.target.value)}
              placeholder="Enter Barcode or Search Product"
              className="h-10 w-full rounded-xl border border-[#3C9F89]/60 bg-[#F8FAFC] pl-10 pr-4 text-xs font-semibold text-[#242424] placeholder:text-[#9CA3AF] outline-none focus:border-[#057A70] focus:bg-white"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-30 max-h-64 divide-y divide-[#E5E7EB] overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-xl">
                {searchResults.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => addProduct(v)}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs transition hover:bg-[#EBF7F4]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#242424]">{v.product_name}</div>
                      <div className="font-mono text-[10px] text-[#6B7280]">
                        {v.item_code} · {v.barcode}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-extrabold text-[#057A70]">
                      Avail: {v.stock_qty}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#EBF7F4] text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">
              <tr>
                <th className="w-20 px-4 py-3 text-center">SR. NO.</th>
                <th className="px-4 py-3">PRODUCT</th>
                <th className="w-28 px-4 py-3 text-center">QTY</th>
                <th className="w-40 px-4 py-3 text-center">AVAILABLE STOCK</th>
                <th className="w-24 px-4 py-3 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs font-semibold text-[#6B7280]">
                    No data found
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.variantId} className="bg-white transition even:bg-[#FFFFFF] hover:bg-[#EBF7F4]/60">
                    <td className="px-4 py-2.5 text-center font-bold text-[#545454]">{idx + 1}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-bold text-[#242424]">{r.productName}</div>
                      <div className="font-mono text-[10px] text-[#6B7280]">{r.barcode || r.itemCode}</div>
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
                        className="h-8 w-20 rounded-lg border border-[#E5E7EB] bg-white px-2 text-center text-xs font-extrabold text-[#057A70] focus:border-[#3C9F89] focus:outline-none"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">
                        {r.availableStock}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => setRows((p) => p.filter((x) => x.variantId !== r.variantId))}
                        className="rounded-lg p-1.5 text-rose-600 transition hover:bg-rose-50"
                        title="Remove"
                      >
                        <RiDeleteBinLine className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="divide-y divide-[#E5E7EB] md:hidden">
          {rows.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">No data found</div>
          ) : (
            rows.map((r, idx) => (
              <div key={r.variantId} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-[#057A70]">#{idx + 1} · {r.itemCode}</p>
                    <p className="truncate text-sm font-bold text-[#242424]">{r.productName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRows((p) => p.filter((x) => x.variantId !== r.variantId))}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <RiDeleteBinLine className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs">
                  <span className="font-semibold text-[#545454]">
                    Avail: <strong className="text-[#057A70]">{r.availableStock}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#545454]">Qty</span>
                    <input
                      type="number"
                      min={1}
                      value={r.qty}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value) || 1);
                        setRows((prev) => prev.map((x) => (x.variantId === r.variantId ? { ...x, qty: val } : x)));
                        setDirty(true);
                      }}
                      className="h-8 w-16 rounded-lg border border-[#E5E7EB] bg-white px-2 text-center text-xs font-extrabold text-[#057A70]"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bottom Action Area */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E7EB] bg-[#FFFFFF] px-5 py-3.5">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          >
            {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(buildShareText())}`, '_blank')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#059669] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-50"
          >
            <RiWhatsappLine className="h-4 w-4" /> Send WhatsApp
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => {
              window.location.href = `mailto:?subject=${encodeURIComponent('Hopkid Stock Request')}&body=${encodeURIComponent(buildShareText())}`;
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-50"
          >
            <RiMailLine className="h-4 w-4" /> Send Email
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex h-9 items-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 text-xs font-extrabold text-[#374151] transition hover:bg-[#EBF7F4]"
          >
            Cancel
          </button>
        </div>
      </section>
    </form>
  );
};
