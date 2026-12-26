import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  RiCheckLine,
  RiCloseLine,
  RiDownload2Line,
  RiErrorWarningLine,
  RiFileExcel2Line,
  RiUpload2Line,
} from '@remixicon/react';
import type { Variant } from '@/schemas';

export interface ImportedPurchaseRow {
  variantId: number;
  itemCode: string;
  productName: string;
  qty: string;
  printQty: string;
  unitCost: string;
  mrp: string;
  sellingPrice: string;
  discountPercent: string;
  taxPercent: string;
  companyBarcode: string;
  note: string;
}

interface ParsedRow {
  excelRow: number;
  productCode: string;
  productName: string;
  designNo: string;
  sku: string;
  barcode: string;
  size: string;
  color: string;
  qty: number;
  unitCost: number;
  mrp: number;
  sellingPrice: number;
  discountPercent: number;
  taxPercent: number;
  companyBarcode: string;
  matchedVariant: Variant | null;
  errors: string[];
}

export interface PurchaseExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  variants: Variant[];
  existingVariantIds: Set<number>;
  taxType: 'EXCLUSIVE' | 'INCLUSIVE';
  onImport: (rows: ImportedPurchaseRow[]) => void;
}

const TEMPLATE_HEADERS = [
  'Product Code',
  'Product Name',
  'Design Number',
  'SKU / Item Code',
  'Barcode',
  'Size',
  'Colour',
  'Quantity',
  'Unit Cost',
  'MRP',
  'Selling Price',
  'Discount (%)',
  'Taxable Amount',
  'Tax (%)',
  'Landing Cost',
  'Margin (%)',
  'Total',
  'Company Barcode',
];

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const pickVal = (raw: Record<string, any>, ...keys: string[]) => {
  const normKeys = Object.keys(raw).reduce<Record<string, any>>((acc, k) => {
    acc[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = raw[k];
    return acc;
  }, {});
  for (const key of keys) {
    const val = normKeys[key.toLowerCase().replace(/[^a-z0-9]/g, '')];
    if (val !== undefined && val !== null && String(val).trim() !== '') return String(val).trim();
  }
  return '';
};

const toNumOrNaN = (s: string, defaultZero = false) => {
  if (!s) return defaultZero ? 0 : NaN;
  const cleaned = s.replace(/[₹,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
};

export const PurchaseExcelImportModal: React.FC<PurchaseExcelImportModalProps> = ({
  open,
  onClose,
  variants,
  existingVariantIds,
  taxType,
  onImport,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const summary = useMemo(() => {
    const total = parsedRows.length;
    const valid = parsedRows.filter((r) => r.errors.length === 0).length;
    return { total, valid, invalid: total - valid };
  }, [parsedRows]);

  if (!open) return null;

  const reset = () => {
    setFileName('');
    setParsedRows([]);
    setParseError(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleDownloadTemplate = () => {
    const sampleRow = TEMPLATE_HEADERS.map((h) => {
      if (h === 'Quantity') return 10;
      if (h === 'Unit Cost') return 250;
      if (h === 'MRP') return 499;
      if (h === 'Selling Price') return 399;
      if (h === 'Discount (%)') return 0;
      if (h === 'Tax (%)') return 5;
      return '';
    });
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, sampleRow]);
    ws['!cols'] = TEMPLATE_HEADERS.map((h) => ({ wch: Math.max(14, h.length + 3) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Purchase Items');
    XLSX.writeFile(wb, 'hopkid-purchase-items-template.xlsx');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setFileName(file.name);
    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      setParseError('Please upload a valid .xlsx or .xls Excel file.');
      setParsedRows([]);
      return;
    }

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        setParseError('The Excel file does not contain any sheets.');
        return;
      }
      const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[firstSheet], {
        defval: '',
        raw: false,
      });
      if (!rawRows.length) {
        setParseError('The uploaded sheet has no data rows.');
        return;
      }

      const byBarcode = new Map<string, Variant>();
      const byCode = new Map<string, Variant>();
      const byName = new Map<string, Variant>();
      for (const v of variants) {
        const bc = String((v as any).barcode || '').trim().toLowerCase();
        const ic = String(v.item_code || '').trim().toLowerCase();
        const nm = String(v.product_name || '').trim().toLowerCase();
        if (bc) byBarcode.set(bc, v);
        if (ic) byCode.set(ic, v);
        if (nm && !byName.has(nm)) byName.set(nm, v);
      }

      const seenInFile = new Set<number>();
      const mapped: ParsedRow[] = [];

      rawRows.forEach((raw, idx) => {
        const allEmpty = Object.values(raw).every((val) => String(val ?? '').trim() === '');
        if (allEmpty) return;

        const excelRow = idx + 2;
        const productCode = pickVal(raw, 'Product Code', 'product_code');
        const productName = pickVal(raw, 'Product Name', 'product_name', 'name');
        const designNo = pickVal(raw, 'Design Number', 'Design No', 'design_no');
        const sku = pickVal(raw, 'SKU / Item Code', 'SKU', 'Item Code', 'item_code');
        const barcode = pickVal(raw, 'Barcode', 'barcode');
        const size = pickVal(raw, 'Size', 'size');
        const color = pickVal(raw, 'Colour', 'Color', 'color');
        const companyBarcode = pickVal(raw, 'Company Barcode', 'company_barcode');

        const qty = toNumOrNaN(pickVal(raw, 'Quantity', 'Qty', 'qty'));
        const unitCostRaw = pickVal(raw, 'Unit Cost', 'unit_cost', 'Rate', 'Cost');
        const mrpRaw = pickVal(raw, 'MRP', 'mrp');
        const spRaw = pickVal(raw, 'Selling Price', 'selling_price');
        const discPct = toNumOrNaN(pickVal(raw, 'Discount (%)', 'Discount', 'discount_percent'), true);
        const taxPct = toNumOrNaN(pickVal(raw, 'Tax (%)', 'Tax', 'GST', 'tax_percent', 'tax_rate'), true);

        const errors: string[] = [];
        const matched =
          (barcode && byBarcode.get(barcode.toLowerCase())) ||
          (sku && byCode.get(sku.toLowerCase())) ||
          (productCode && byCode.get(productCode.toLowerCase())) ||
          (productName && byName.get(productName.toLowerCase())) ||
          null;

        if (!barcode && !sku && !productCode && !productName) {
          errors.push('Missing product identifier (Barcode / SKU / Product Code / Name)');
        } else if (!matched) {
          errors.push('Product/variant not found in master catalog');
        } else if (seenInFile.has(matched.id)) {
          errors.push('Duplicate product/variant row in Excel file');
        } else if (existingVariantIds.has(matched.id)) {
          errors.push('Already exists in Purchase Items table');
        } else {
          seenInFile.add(matched.id);
        }

        if (!Number.isFinite(qty) || qty <= 0) errors.push('Quantity must be > 0');

        const unitCost = unitCostRaw ? toNumOrNaN(unitCostRaw) : Number((matched as any)?.purchase_price ?? 0);
        if (!Number.isFinite(unitCost) || unitCost < 0) errors.push('Invalid Unit Cost');

        const mrp = mrpRaw ? toNumOrNaN(mrpRaw) : Number(matched?.mrp ?? 0);
        if (!Number.isFinite(mrp) || mrp < 0) errors.push('Invalid MRP');

        const sellingPrice = spRaw ? toNumOrNaN(spRaw) : Number(matched?.selling_price ?? mrp ?? 0);
        if (!Number.isFinite(sellingPrice) || sellingPrice < 0) errors.push('Invalid Selling Price');

        if (!Number.isFinite(discPct) || discPct < 0 || discPct > 100) errors.push('Discount % must be 0–100');
        const resolvedTax = Number.isFinite(taxPct) ? taxPct : Number(matched?.tax_rate ?? 0);
        if (!Number.isFinite(resolvedTax) || resolvedTax < 0 || resolvedTax > 100) errors.push('Tax % must be 0–100');

        mapped.push({
          excelRow,
          productCode,
          productName: matched?.product_name || productName,
          designNo,
          sku: matched?.item_code || sku,
          barcode: String((matched as any)?.barcode || barcode),
          size: matched?.size_name || size,
          color: matched?.color_name || color,
          qty: Number.isFinite(qty) ? qty : 0,
          unitCost: Number.isFinite(unitCost) ? unitCost : 0,
          mrp: Number.isFinite(mrp) ? mrp : 0,
          sellingPrice: Number.isFinite(sellingPrice) ? sellingPrice : 0,
          discountPercent: Number.isFinite(discPct) ? discPct : 0,
          taxPercent: Number.isFinite(resolvedTax) ? resolvedTax : 0,
          companyBarcode,
          matchedVariant: matched,
          errors,
        });
      });

      setParsedRows(mapped);
    } catch (err: any) {
      setParseError(err?.message || 'Unable to parse the Excel file.');
      setParsedRows([]);
    }
  };

  const handleConfirmImport = () => {
    if (importing) return;
    const valid = parsedRows.filter((r) => r.errors.length === 0 && r.matchedVariant);
    if (!valid.length) return;
    setImporting(true);
    try {
      const converted: ImportedPurchaseRow[] = valid.map((r) => ({
        variantId: r.matchedVariant!.id,
        itemCode: r.matchedVariant!.item_code,
        productName: r.matchedVariant!.product_name,
        qty: String(r.qty),
        printQty: String(Math.ceil(r.qty)),
        unitCost: String(r.unitCost),
        mrp: String(r.mrp),
        sellingPrice: String(r.sellingPrice),
        discountPercent: String(r.discountPercent),
        taxPercent: String(r.taxPercent),
        companyBarcode: r.companyBarcode || r.barcode,
        note: '',
      }));
      onImport(converted);
      reset();
      onClose();
    } finally {
      setImporting(false);
    }
  };

  const previewTotal = (r: ParsedRow) => {
    const afterDisc = Math.max(0, r.qty * r.unitCost * (1 - r.discountPercent / 100));
    if (taxType === 'INCLUSIVE') return r2(afterDisc);
    return r2(afterDisc * (1 + r.taxPercent / 100));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Import Purchase Items from Excel"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-5xl max-h-[92vh] rounded-2xl border border-[#EBEBEB] bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EBEBEB] px-5 py-3.5 bg-[#FAFDFC]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
              <RiFileExcel2Line className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#111827]">
                Import Purchase Items (Excel)
              </h3>
              <p className="text-[11px] text-[#6B7280]">
                Upload .xlsx / .xls file to preview, validate, and add rows to this purchase
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
          >
            <RiCloseLine className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Upload + Template bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-dashed border-[#3C9F89]/50 bg-[#F4FBF9] p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-4 text-xs font-bold text-white hover:bg-[#057A70] cursor-pointer"
              >
                <RiUpload2Line className="h-4 w-4" />
                Choose Excel File
              </button>
              <span className="text-xs font-medium text-[#374151]">
                {fileName || 'Accepts .xlsx and .xls files'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#3C9F89] bg-white px-3.5 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer"
            >
              <RiDownload2Line className="h-4 w-4" />
              Download Excel Template
            </button>
          </div>

          {parseError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <RiErrorWarningLine className="h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {parsedRows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-[#F1F5F9] px-3 py-1 font-bold text-[#334155]">
                  Total Rows: {summary.total}
                </span>
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 font-bold text-emerald-700">
                  Valid: {summary.valid}
                </span>
                <span className="rounded-full bg-rose-50 border border-rose-200 px-3 py-1 font-bold text-rose-700">
                  Invalid: {summary.invalid}
                </span>
                {summary.invalid > 0 && (
                  <button
                    type="button"
                    onClick={() => setParsedRows((prev) => prev.filter((r) => r.errors.length === 0))}
                    className="ml-auto text-xs font-bold text-[#057A70] hover:underline cursor-pointer"
                  >
                    Remove Invalid Rows
                  </button>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-[#FFF8F1] text-[#E91E63] text-[10px] font-extrabold uppercase border-b border-[#EBEBEB]">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Product / SKU</th>
                      <th className="px-3 py-2">Barcode</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit Cost</th>
                      <th className="px-3 py-2 text-right">MRP</th>
                      <th className="px-3 py-2 text-right">Tax %</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2">Validation Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {parsedRows.map((r) => {
                      const valid = r.errors.length === 0;
                      return (
                        <tr key={r.excelRow} className={valid ? 'bg-white' : 'bg-rose-50/40'}>
                          <td className="px-3 py-2 font-mono font-bold text-[#6B7280]">#{r.excelRow}</td>
                          <td className="px-3 py-2">
                            <p className="font-bold text-[#111827]">{r.productName || '—'}</p>
                            <p className="font-mono text-[10px] text-[#057A70]">{r.sku || '—'}</p>
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">{r.barcode || '—'}</td>
                          <td className="px-3 py-2 text-right font-bold">{r.qty}</td>
                          <td className="px-3 py-2 text-right">{r.unitCost.toFixed(2)}</td>
                          <td className="px-3 py-2 text-right">{r.mrp.toFixed(2)}</td>
                          <td className="px-3 py-2 text-right">{r.taxPercent}%</td>
                          <td className="px-3 py-2 text-right font-extrabold">₹{previewTotal(r).toFixed(2)}</td>
                          <td className="px-3 py-2">
                            {valid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 border border-emerald-200">
                                <RiCheckLine className="h-3 w-3" /> Valid
                              </span>
                            ) : (
                              <div className="text-[10.5px] font-semibold text-rose-700 space-y-0.5">
                                {r.errors.map((err, i) => (
                                  <div key={i}>• {err}</div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EBEBEB] bg-[#FAFDFC] px-5 py-3">
          <button
            type="button"
            onClick={() => {
              reset();
              onClose();
            }}
            className="h-9 rounded-lg border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing || summary.valid === 0}
            onClick={handleConfirmImport}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-5 text-xs font-extrabold text-white hover:bg-[#057A70] disabled:opacity-45 cursor-pointer"
          >
            <RiCheckLine className="h-4 w-4" />
            Import Valid Rows ({summary.valid})
          </button>
        </div>
      </div>
    </div>
  );
};
