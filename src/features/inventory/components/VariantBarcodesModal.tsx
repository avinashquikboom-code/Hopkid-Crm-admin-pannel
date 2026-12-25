import React, { useCallback, useEffect, useState } from 'react';
import {
  RiBarcodeLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiFileCopyLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSaveLine,
} from '@remixicon/react';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';

export interface VariantBarcodeItem {
  id: number;
  item_code: string;
  barcode?: string | null;
  size_name?: string | null;
  color_name?: string | null;
  product_name?: string | null;
}

export interface VariantBarcodesModalProps {
  productId: number;
  productName: string;
  /** When provided, focuses on managing a single variant's barcode (e.g. from Product Update). */
  focusVariant?: VariantBarcodeItem | null;
  onClose: () => void;
  onBarcodeUpdated?: (variantId: number, barcode: string | null) => void;
}

/** Copies an exact barcode string to clipboard, preserving leading zeros and characters. */
async function copyExactText(value: string): Promise<boolean> {
  const text = String(value);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export const VariantBarcodesModal: React.FC<VariantBarcodesModalProps> = ({
  productId,
  productName,
  focusVariant = null,
  onClose,
  onBarcodeUpdated,
}) => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(!focusVariant);
  const [error, setError] = useState<string | null>(null);
  const [variants, setVariants] = useState<VariantBarcodeItem[]>(focusVariant ? [focusVariant] : []);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Inline edit/add barcode state
  const [editingVariantId, setEditingVariantId] = useState<number | null>(focusVariant ? focusVariant.id : null);
  const [barcodeDraft, setBarcodeDraft] = useState<string>(focusVariant?.barcode ? String(focusVariant.barcode) : '');
  const [saving, setSaving] = useState(false);

  const loadVariants = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await inventoryApi.getProductFull(productId);
      const list = (res?.variants || []).map((v: any) => ({
        id: Number(v.id),
        item_code: String(v.item_code || ''),
        barcode: v.barcode !== null && v.barcode !== undefined && String(v.barcode).trim() !== '' ? String(v.barcode) : null,
        size_name: v.size_name || '—',
        color_name: v.color_name || '—',
        product_name: v.product_name || productName,
      }));
      setVariants(focusVariant ? list.filter((v) => v.id === focusVariant.id) : list);
    } catch (err: any) {
      setError(err?.message || 'Failed to load variant barcodes.');
    } finally {
      setLoading(false);
    }
  }, [productId, productName, focusVariant]);

  useEffect(() => {
    if (productId) {
      void loadVariants();
    }
  }, [productId, loadVariants]);

  const handleCopyOne = async (value: string, key: string) => {
    const ok = await copyExactText(value);
    if (ok) {
      setCopiedKey(key);
      showToast('Barcode copied successfully');
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1500);
    } else {
      showToast('Failed to copy barcode', 'error');
    }
  };

  const handleCopyAll = async () => {
    const lines = variants
      .filter((v) => v.barcode && String(v.barcode).trim() !== '')
      .map((v) => `${v.size_name || '—'}/${v.color_name || '—'} | ${v.item_code} | ${String(v.barcode)}`);
    if (lines.length === 0) {
      showToast('No barcodes available to copy.', 'error');
      return;
    }
    const ok = await copyExactText(lines.join('\n'));
    if (ok) {
      showToast(`Copied ${lines.length} barcode(s) successfully`);
    } else {
      showToast('Failed to copy barcodes', 'error');
    }
  };

  const handleSaveBarcode = async (variant: VariantBarcodeItem, nextValue: string | null) => {
    const trimmed = nextValue !== null ? String(nextValue).trim() : '';
    const finalBarcode = trimmed === '' ? null : trimmed;
    setSaving(true);
    try {
      await inventoryApi.updateBarcode(variant.id, {
        barcode: (finalBarcode ?? '') as string,
        item_code: variant.item_code,
      });
      setVariants((prev) =>
        prev.map((v) => (v.id === variant.id ? { ...v, barcode: finalBarcode } : v)),
      );
      onBarcodeUpdated?.(variant.id, finalBarcode);
      setEditingVariantId(null);
      setBarcodeDraft('');
      showToast(finalBarcode ? 'Variant barcode saved successfully' : 'Barcode removed from variant');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update variant barcode', 'error');
    } finally {
      setSaving(false);
    }
  };

  const variantLabel = (v: VariantBarcodeItem) => `${v.size_name || '—'}/${v.color_name || '—'}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EBEBEB] bg-[#EBF7F4]/60 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#3C9F89] text-white">
              <RiBarcodeLine className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-brand text-base font-extrabold text-[#242424] truncate">
                {focusVariant ? 'Manage Variant Barcode' : 'Variant Barcodes'}
              </h3>
              <p className="truncate text-[11px] font-semibold text-[#545454]">{productName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#545454] hover:bg-white cursor-pointer"
            aria-label="Close"
          >
            <RiCloseLine className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-xs font-semibold text-[#545454]">
              <RiRefreshLine className="h-5 w-5 animate-spin text-[#3C9F89]" />
              <span className="mt-2">Loading saved variant barcodes...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center text-xs font-semibold text-red-700 space-y-2">
              <p>{error}</p>
              <button
                type="button"
                onClick={loadVariants}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : variants.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#EBEBEB] bg-[#F8FAFC] p-8 text-center text-xs font-semibold text-[#6B7280]">
              No variants saved for this product yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase tracking-wide text-[#545454]">
                    <th className="px-3 py-2.5">Variant</th>
                    <th className="px-3 py-2.5">Item Code</th>
                    <th className="px-3 py-2.5">Barcode</th>
                    <th className="px-3 py-2.5 text-right w-36">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {variants.map((v) => {
                    const hasBarcode = !!(v.barcode && String(v.barcode).trim() !== '');
                    const isEditing = editingVariantId === v.id;
                    const copyKey = `v-${v.id}`;
                    return (
                      <tr key={v.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-3 py-2.5">
                          <span className="font-bold text-[#242424]">{variantLabel(v)}</span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-[#057A70] whitespace-nowrap">
                          {v.item_code || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          {isEditing ? (
                            <input
                              type="text"
                              value={barcodeDraft}
                              onChange={(e) => setBarcodeDraft(e.target.value)}
                              placeholder="Enter barcode (leading zeros kept)"
                              className="h-8 w-full min-w-[160px] rounded-lg border border-[#3C9F89] bg-white px-2.5 font-mono text-xs font-bold outline-none"
                              autoFocus
                            />
                          ) : hasBarcode ? (
                            <span className="font-mono text-xs font-extrabold tracking-wide text-[#1F2937] whitespace-nowrap">
                              {String(v.barcode)}
                            </span>
                          ) : (
                            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                              No barcode assigned
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleSaveBarcode(v, barcodeDraft)}
                                  title="Save barcode"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#057A70] disabled:opacity-50 cursor-pointer"
                                >
                                  <RiSaveLine className="h-3.5 w-3.5" />
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingVariantId(null);
                                    setBarcodeDraft('');
                                  }}
                                  className="rounded-lg border border-[#EBEBEB] px-2 py-1 text-[10px] font-bold text-[#545454] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                {hasBarcode && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyOne(String(v.barcode), copyKey)}
                                    title={`Copy barcode ${String(v.barcode)}`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#3C9F89]/30 bg-[#EBF7F4] px-2 py-1 text-[10px] font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white cursor-pointer"
                                  >
                                    {copiedKey === copyKey ? (
                                      <RiCheckLine className="h-3.5 w-3.5" />
                                    ) : (
                                      <RiFileCopyLine className="h-3.5 w-3.5" />
                                    )}
                                    {copiedKey === copyKey ? 'Copied' : 'Copy'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingVariantId(v.id);
                                    setBarcodeDraft(hasBarcode ? String(v.barcode) : '');
                                  }}
                                  title={hasBarcode ? 'Edit barcode' : 'Assign barcode'}
                                  className="rounded-lg border border-[#EBEBEB] px-2 py-1 text-[10px] font-bold text-[#545454] hover:border-[#3C9F89] hover:text-[#057A70] cursor-pointer"
                                >
                                  {hasBarcode ? 'Edit' : 'Add'}
                                </button>
                                {hasBarcode && focusVariant && (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => {
                                      if (window.confirm(`Remove barcode "${String(v.barcode)}" from ${variantLabel(v)}?`)) {
                                        void handleSaveBarcode(v, null);
                                      }
                                    }}
                                    title="Remove barcode"
                                    className="rounded-lg p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                                  >
                                    <RiDeleteBinLine className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EBEBEB] bg-[#F8FAFC] px-5 py-3 print:hidden">
          <span className="text-[11px] font-semibold text-[#6B7280]">
            {variants.length} variant(s) · Barcodes preserved exactly as strings
          </span>
          <div className="flex items-center gap-2">
            {!focusVariant && variants.some((v) => v.barcode) && (
              <button
                type="button"
                onClick={handleCopyAll}
                className="flex items-center gap-1 rounded-xl border border-[#3C9F89]/40 bg-[#EBF7F4] px-3 py-1.5 text-xs font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white cursor-pointer"
              >
                <RiFileCopyLine className="h-3.5 w-3.5" />
                Copy All
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1 rounded-xl border border-[#EBEBEB] bg-white px-3 py-1.5 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer"
            >
              <RiPrinterLine className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#3C9F89] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#057A70] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
