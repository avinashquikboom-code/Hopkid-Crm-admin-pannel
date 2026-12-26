import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RiBarcodeLine,
  RiCheckLine,
  RiCloseLine,
  RiEyeLine,
  RiFileCopyLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiSettings3Line,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';
import { inventoryApi } from '@/features/inventory/api';

type SearchMode = 'product' | 'barcode' | 'designNo' | 'purchase' | 'stockTransfer';

interface BarcodeRow {
  id: number;
  variant_id: number;
  product_id: number;
  barcode: string;
  design_no: string;
  product_name: string;
  size_name: string;
  color_name: string;
  variant_label: string;
  item_code: string;
  sku: string;
  mrp: number;
  selling_price: number;
  stock_qty: number;
  source_ref?: string | null;
  is_active: boolean;
}

interface PrinterSettings {
  printerName: string;
  printerType: 'THERMAL' | 'LASER_INKJET';
  paperSize: string;
  stickerWidthMm: number;
  stickerHeightMm: number;
  marginXMm: number;
  marginYMm: number;
  columns: number;
  barcodeWidth: number;
  barcodeHeight: number;
  fontSize: number;
  printQty: number;
}

const PRINTER_STORAGE_KEY = 'hopkid_barcode_printer_settings_v1';

const DEFAULT_PRINTER: PrinterSettings = {
  printerName: 'Default System Printer',
  printerType: 'THERMAL',
  paperSize: 'Custom Sticker Roll',
  stickerWidthMm: 50,
  stickerHeightMm: 25,
  marginXMm: 2,
  marginYMm: 2,
  columns: 2,
  barcodeWidth: 160,
  barcodeHeight: 40,
  fontSize: 10,
  printQty: 1,
};

const SEARCH_MODES: Array<{ key: SearchMode; label: string; placeholder: string }> = [
  { key: 'product', label: 'By Product', placeholder: 'Search Products by ItemCode / DesignNo / Name / Variant' },
  { key: 'barcode', label: 'By Barcode', placeholder: 'Scan or enter exact / partial barcode...' },
  { key: 'designNo', label: 'By Design No', placeholder: 'Search by design / pattern number...' },
  { key: 'purchase', label: 'By Purchase', placeholder: 'Search purchase bill no or supplier name...' },
  { key: 'stockTransfer', label: 'By Stock Transfer', placeholder: 'Search transfer no, reference, or branch...' },
];

/** Renders a clean deterministic inline SVG barcode graphic from the exact saved barcode string. */
const InlineBarcodeSvg: React.FC<{ value: string; width: number; height: number }> = ({
  value,
  width,
  height,
}) => {
  const bars = useMemo(() => {
    const code = String(value || '');
    const pattern: number[] = [2, 1, 2]; // start guard
    for (let i = 0; i < code.length; i += 1) {
      const c = code.charCodeAt(i);
      pattern.push(((c >> 0) & 1) + 1, ((c >> 1) & 1) + 1, ((c >> 2) & 1) + 1, ((c >> 3) & 1) + 1);
    }
    pattern.push(2, 1, 2); // end guard
    const totalUnits = pattern.reduce((s, w) => s + w, 0);
    let x = 0;
    const rects: Array<{ x: number; w: number }> = [];
    for (let i = 0; i < pattern.length; i += 1) {
      const w = (pattern[i] / totalUnits) * width;
      if (i % 2 === 0) rects.push({ x, w });
      x += w;
    }
    return rects;
  }, [value, width]);

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="mx-auto block">
      <rect width={width} height={height} fill="#ffffff" />
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={Math.max(1, b.w)} height={height} fill="#111827" />
      ))}
    </svg>
  );
};

async function copyExactBarcode(text: string): Promise<boolean> {
  const str = String(text);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(str);
      return true;
    }
  } catch {
    // fallback
  }
  try {
    const el = document.createElement('textarea');
    el.value = str;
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

export const BarcodeUtilityPage: React.FC = () => {
  const { activeBranchId } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<SearchMode>('product');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [rows, setRows] = useState<BarcodeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Preview / Print Modal
  const [previewItems, setPreviewItems] = useState<BarcodeRow[] | null>(null);
  const [previewMode, setPreviewMode] = useState<'BARCODE' | 'STICKER'>('STICKER');
  const [viewItem, setViewItem] = useState<BarcodeRow | null>(null);

  // Printer Setup Modal
  const [printerOpen, setPrinterOpen] = useState(false);
  const [printer, setPrinter] = useState<PrinterSettings>(() => {
    try {
      const saved = localStorage.getItem(PRINTER_STORAGE_KEY);
      if (saved) return { ...DEFAULT_PRINTER, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_PRINTER;
  });

  const activeMode = SEARCH_MODES.find((m) => m.key === mode) || SEARCH_MODES[0];

  const fetchRows = useCallback(
    async (signal?: { cancelled: boolean }) => {
      setLoading(true);
      setError(null);
      try {
        const res = await inventoryApi.searchBarcodeUtility({
          mode,
          q: query.trim() || undefined,
          page,
          limit,
          branchId: activeBranchId,
        });
        if (signal?.cancelled) return;
        setRows((res.items || []) as BarcodeRow[]);
        setTotal(Number(res.total || 0));
        setTotalPages(Number(res.totalPages || 1));
      } catch (err: any) {
        if (signal?.cancelled) return;
        setError(err?.message || 'Failed to search barcode records.');
        setRows([]);
      } finally {
        if (!signal?.cancelled) setLoading(false);
      }
    },
    [mode, query, page, limit, activeBranchId],
  );

  useEffect(() => {
    const signal = { cancelled: false };
    const timer = setTimeout(() => {
      void fetchRows(signal);
    }, query.trim() ? 250 : 0);
    return () => {
      signal.cancelled = true;
      clearTimeout(timer);
    };
  }, [fetchRows, query]);

  const allSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(rows.map((r) => r.id)));
    }
  };

  const toggleRow = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedRows = useMemo(
    () => rows.filter((r) => selectedIds.has(r.id)),
    [rows, selectedIds],
  );

  const handleCopy = async (row: BarcodeRow) => {
    if (!row.barcode) {
      showToast('No barcode assigned to this variant.', 'error');
      return;
    }
    const ok = await copyExactBarcode(row.barcode);
    if (ok) {
      setCopiedId(row.id);
      showToast('Barcode copied successfully');
      setTimeout(() => setCopiedId((cur) => (cur === row.id ? null : cur)), 1500);
    } else {
      showToast('Failed to copy barcode', 'error');
    }
  };

  const openPrintPreview = (items: BarcodeRow[], type: 'BARCODE' | 'STICKER') => {
    const printable = items.filter((r) => r.barcode && r.barcode.trim() !== '');
    if (printable.length === 0) {
      showToast('Select at least one variant with a valid saved barcode.', 'error');
      return;
    }
    setPreviewMode(type);
    setPreviewItems(printable);
  };

  const savePrinterSettings = () => {
    try {
      localStorage.setItem(PRINTER_STORAGE_KEY, JSON.stringify(printer));
      showToast('Printer settings saved successfully');
      setPrinterOpen(false);
    } catch {
      showToast('Unable to save printer settings', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Main White Card */}
      <div className="rounded-2xl border border-[#EBE4D8] bg-white shadow-sm overflow-hidden no-print">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8DA] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <RiBarcodeLine className="h-5 w-5 text-[#B8326A]" />
            <h1 className="font-brand text-lg sm:text-xl font-extrabold text-[#B8326A]">
              Barcode Utility
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setPrinterOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3C9F89] to-[#2C8270] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
          >
            <RiSettings3Line className="h-4 w-4" />
            Printer Setup
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* 5 Horizontally Aligned Radio Options */}
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-6">
            {SEARCH_MODES.map((m) => (
              <label
                key={m.key}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#374151] cursor-pointer select-none"
              >
                <input
                  type="radio"
                  name="barcode_search_mode"
                  value={m.key}
                  checked={mode === m.key}
                  onChange={() => {
                    setMode(m.key);
                    setPage(1);
                    setSelectedIds(new Set());
                  }}
                  className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                />
                <span className={mode === m.key ? 'font-bold text-[#0F5144]' : ''}>{m.label}</span>
              </label>
            ))}
          </div>

          {/* Wide Search Input with separate left icon section & teal border */}
          <div className="flex items-stretch gap-2">
            <div className="flex flex-1 min-w-0 items-stretch overflow-hidden rounded-lg border border-[#3C9F89] bg-white focus-within:ring-2 focus-within:ring-[#3C9F89]/25">
              <div className="flex items-center justify-center border-r border-[#3C9F89]/30 bg-[#F4FBF9] px-3 text-[#3C9F89]">
                <RiSearchLine className="h-4 w-4" />
              </div>
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={activeMode.placeholder}
                className="h-10 flex-1 min-w-0 bg-white px-3 text-xs sm:text-sm font-medium text-[#1F2937] outline-none placeholder:text-[#9CA3AF]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setPage(1);
                  }}
                  className="px-2.5 text-[#9CA3AF] hover:text-[#242424] cursor-pointer"
                >
                  <RiCloseLine className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchRows()}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3C9F89] to-[#2C8270] px-4 text-xs font-bold text-white hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              <RiRefreshLine className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Search
            </button>
          </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => void fetchRows()} className="font-bold underline cursor-pointer">
              Retry
            </button>
          </div>
        )}

        {/* Results Table */}
        <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] bg-[#FAF5E9] text-[10px] font-extrabold uppercase tracking-wide text-[#A7144C]">
                <th className="px-3 py-2.5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                  />
                </th>
                <th className="px-2.5 py-2.5 w-12">Sr.</th>
                <th className="px-2.5 py-2.5">Barcode</th>
                <th className="px-2.5 py-2.5">Design No.</th>
                <th className="px-2.5 py-2.5">Product</th>
                <th className="px-2.5 py-2.5">Variant</th>
                <th className="px-2.5 py-2.5">Item Code</th>
                <th className="px-2.5 py-2.5 text-right">MRP</th>
                <th className="px-3 py-2.5 text-right w-32">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[#545454] font-semibold">
                    Loading barcode records...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[#6B7280] font-semibold">
                    No matching barcode records found.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={`${r.id}-${r.barcode}`} className={selectedIds.has(r.id) ? 'bg-[#EBF7F4]/40' : 'hover:bg-[#F8FAFC]'}>
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(r.id)}
                        onChange={() => toggleRow(r.id)}
                        className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                      />
                    </td>
                    <td className="px-2.5 py-2.5 font-semibold text-[#6B7280]">{(page - 1) * limit + idx + 1}</td>
                    <td className="px-2.5 py-2.5 font-mono font-extrabold text-[#1F2937] whitespace-nowrap">
                      {r.barcode ? (
                        r.barcode
                      ) : (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                          No barcode
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 font-mono text-[11px] font-semibold text-[#545454]">
                      {r.design_no || '—'}
                    </td>
                    <td className="px-2.5 py-2.5">
                      <p className="font-bold text-[#242424]">{r.product_name}</p>
                      {r.source_ref && (
                        <span className="text-[10px] font-semibold text-[#057A70]">Ref: {r.source_ref}</span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 font-semibold text-[#545454]">{r.variant_label}</td>
                    <td className="px-2.5 py-2.5 font-mono text-[11px] font-bold text-[#057A70] whitespace-nowrap">
                      {r.item_code || '—'}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-extrabold tabular-nums text-[#242424]">
                      {formatCurrency(r.mrp)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewItem(r)}
                          title="View Barcode"
                          className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70] cursor-pointer"
                        >
                          <RiEyeLine className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(r)}
                          title="Copy Barcode"
                          className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer"
                        >
                          {copiedId === r.id ? <RiCheckLine className="h-3.5 w-3.5" /> : <RiFileCopyLine className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openPrintPreview([r], 'STICKER')}
                          title="Print Barcode Sticker"
                          className="rounded-lg p-1.5 text-[#A7144C] hover:bg-rose-50 cursor-pointer"
                        >
                          <RiPrinterLine className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination + Bottom-Right Print Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#545454]">
            <span>{total} record(s) · Page {page} of {totalPages}</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 rounded-lg border border-[#EBEBEB] bg-white px-2 text-xs font-bold"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-[#EBEBEB] px-2.5 py-1 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#EBEBEB] px-2.5 py-1 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={() => openPrintPreview(selectedRows, 'BARCODE')}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3C9F89] to-[#2C8270] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45 cursor-pointer"
            >
              <RiPrinterLine className="h-3.5 w-3.5" />
              Print Selected Barcodes
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => openPrintPreview(rows, 'BARCODE')}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3C9F89] to-[#2C8270] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45 cursor-pointer"
            >
              <RiPrinterLine className="h-3.5 w-3.5" />
              Print All Barcodes
            </button>
            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={() => openPrintPreview(selectedRows, 'STICKER')}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3C9F89] to-[#2C8270] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45 cursor-pointer"
            >
              <RiPrinterLine className="h-3.5 w-3.5" />
              Print Selected Stickers
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => openPrintPreview(rows, 'STICKER')}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3C9F89] to-[#2C8270] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45 cursor-pointer"
            >
              <RiPrinterLine className="h-3.5 w-3.5" />
              Print All Stickers
            </button>
          </div>
        </div>
        </div>
      </div>

      {/* View Single Barcode Modal */}
      {viewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print" onClick={() => setViewItem(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-2.5">
              <h3 className="font-brand text-base font-extrabold text-[#242424]">Barcode Details</h3>
              <button type="button" onClick={() => setViewItem(null)} className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-xl border border-dashed border-[#3C9F89] bg-[#F8FAFC] p-4 text-center space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#057A70]">Hopkid Retail</p>
              <p className="font-bold text-[#242424]">{viewItem.product_name}</p>
              {viewItem.barcode ? (
                <>
                  <InlineBarcodeSvg value={viewItem.barcode} width={printer.barcodeWidth} height={printer.barcodeHeight} />
                  <p className="font-mono text-sm font-extrabold tracking-widest text-[#111827]">{viewItem.barcode}</p>
                </>
              ) : (
                <p className="py-3 font-bold text-amber-700">No barcode assigned</p>
              )}
              <p className="text-[11px] font-semibold text-[#545454]">
                {viewItem.variant_label} · {viewItem.item_code}
              </p>
              <p className="font-extrabold text-[#057A70]">MRP: {formatCurrency(viewItem.mrp)}</p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => handleCopy(viewItem)} className="rounded-xl border border-[#3C9F89] px-3 py-1.5 font-bold text-[#057A70] cursor-pointer">
                Copy
              </button>
              <button type="button" onClick={() => { openPrintPreview([viewItem], 'STICKER'); setViewItem(null); }} className="rounded-xl bg-[#3C9F89] px-4 py-1.5 font-bold text-white cursor-pointer">
                Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Preview Modal */}
      {previewItems && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-3 no-print">
              <div>
                <h3 className="font-brand text-base font-extrabold text-[#242424]">
                  {previewMode === 'STICKER' ? 'Sticker Print Preview' : 'Barcode Print Preview'}
                </h3>
                <p className="text-[11px] font-semibold text-[#545454]">
                  {previewItems.length} item(s) × {printer.printQty} copy(s) · {printer.stickerWidthMm}×{printer.stickerHeightMm}mm · {printer.columns} col(s)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer"
                >
                  <RiPrinterLine className="h-4 w-4" />
                  Print Now
                </button>
                <button type="button" onClick={() => setPreviewItems(null)} className="rounded-lg p-1.5 hover:bg-[#F3F4F6] cursor-pointer">
                  <RiCloseLine className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 bg-[#F8FAFC]">
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, printer.columns)}, minmax(0, 1fr))`,
                  columnGap: `${printer.marginXMm}mm`,
                  rowGap: `${printer.marginYMm}mm`,
                }}
              >
                {previewItems.flatMap((item) =>
                  Array.from({ length: Math.max(1, printer.printQty) }).map((_, copyIdx) => (
                    <div
                      key={`${item.id}-${copyIdx}`}
                      className="rounded-lg border border-dashed border-[#CBD5E1] bg-white p-2 text-center break-inside-avoid"
                      style={{
                        minHeight: `${printer.stickerHeightMm}mm`,
                        fontSize: `${printer.fontSize}px`,
                      }}
                    >
                      {previewMode === 'STICKER' && (
                        <p className="font-extrabold text-[#057A70] leading-tight">HOPKID</p>
                      )}
                      <p className="font-bold text-[#1F2937] truncate leading-tight">{item.product_name}</p>
                      <div className="my-1">
                        <InlineBarcodeSvg
                          value={item.barcode}
                          width={printer.barcodeWidth}
                          height={printer.barcodeHeight}
                        />
                      </div>
                      <p className="font-mono font-extrabold tracking-wider text-[#111827] leading-tight">{item.barcode}</p>
                      {previewMode === 'STICKER' && (
                        <p className="text-[#545454] leading-tight">
                          {item.variant_label} {item.design_no ? `· ${item.design_no}` : ''}
                        </p>
                      )}
                      <p className="font-extrabold text-[#111827] leading-tight">
                        MRP: {formatCurrency(item.mrp)} · {item.item_code}
                      </p>
                    </div>
                  )),
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printer Setup Modal */}
      {printerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print" onClick={() => setPrinterOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h3 className="font-brand text-base font-extrabold text-[#242424]">Printer Setup</h3>
              <button type="button" onClick={() => setPrinterOpen(false)} className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 font-bold text-[#545454]">
                Printer Name
                <input value={printer.printerName} onChange={(e) => setPrinter((p) => ({ ...p, printerName: e.target.value }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Printer Type
                <select value={printer.printerType} onChange={(e) => setPrinter((p) => ({ ...p, printerType: e.target.value as any }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]">
                  <option value="THERMAL">Thermal Label Printer</option>
                  <option value="LASER_INKJET">Laser / Inkjet A4</option>
                </select>
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Sticker Width (mm)
                <input type="number" min={20} max={200} value={printer.stickerWidthMm} onChange={(e) => setPrinter((p) => ({ ...p, stickerWidthMm: Number(e.target.value) || 50 }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Sticker Height (mm)
                <input type="number" min={15} max={200} value={printer.stickerHeightMm} onChange={(e) => setPrinter((p) => ({ ...p, stickerHeightMm: Number(e.target.value) || 25 }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Horizontal Margin (mm)
                <input type="number" min={0} max={20} value={printer.marginXMm} onChange={(e) => setPrinter((p) => ({ ...p, marginXMm: Number(e.target.value) || 0 }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Vertical Margin (mm)
                <input type="number" min={0} max={20} value={printer.marginYMm} onChange={(e) => setPrinter((p) => ({ ...p, marginYMm: Number(e.target.value) || 0 }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Columns
                <input type="number" min={1} max={6} value={printer.columns} onChange={(e) => setPrinter((p) => ({ ...p, columns: Math.max(1, Number(e.target.value) || 1) }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Print Quantity (per item)
                <input type="number" min={1} max={100} value={printer.printQty} onChange={(e) => setPrinter((p) => ({ ...p, printQty: Math.max(1, Number(e.target.value) || 1) }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Barcode Height (px)
                <input type="number" min={20} max={120} value={printer.barcodeHeight} onChange={(e) => setPrinter((p) => ({ ...p, barcodeHeight: Number(e.target.value) || 40 }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Font Size (px)
                <input type="number" min={7} max={20} value={printer.fontSize} onChange={(e) => setPrinter((p) => ({ ...p, fontSize: Number(e.target.value) || 10 }))} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold text-[#242424]" />
              </label>
            </div>

            <p className="rounded-xl bg-[#FAF5E9] border border-[#EBE3D2] p-2.5 text-[11px] font-medium text-[#545454]">
              Browser printing opens your OS print dialog. Select your thermal printer there and set margins to &ldquo;None&rdquo; for exact sticker sizing. Direct silent USB/raw printing requires a local print agent.
            </p>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => openPrintPreview(rows.slice(0, 1), 'STICKER')} className="rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold text-[#242424] cursor-pointer">
                Test Print
              </button>
              <button type="button" onClick={savePrinterSettings} className="rounded-xl bg-[#3C9F89] px-4 py-2 font-extrabold text-white hover:bg-[#057A70] cursor-pointer">
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
