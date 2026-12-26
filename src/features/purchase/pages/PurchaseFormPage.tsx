import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiDownloadLine,
  RiErrorWarningLine,
  RiFileExcel2Line,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiUpload2Line,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { contactsApi } from '@/features/contacts/api';
import { inventoryApi } from '@/features/inventory/api';
import { branchesApi } from '@/features/masters/api';
import { purchaseApi } from '@/features/purchase/api';
import { PurchaseExcelImportModal, type ImportedPurchaseRow } from '@/features/purchase/components/PurchaseExcelImportModal';
import type { Supplier, Variant } from '@/schemas';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';

interface RowState {
  localId: string;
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

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const fmtInr = (n: number) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function calcRow(row: RowState, taxType: 'EXCLUSIVE' | 'INCLUSIVE') {
  const qty = Math.max(0, Number(row.qty) || 0);
  const unitCost = Math.max(0, Number(row.unitCost) || 0);
  const discPct = Math.min(100, Math.max(0, Number(row.discountPercent) || 0));
  const taxPct = Math.min(100, Math.max(0, Number(row.taxPercent) || 0));
  const gross = qty * unitCost;
  const discountAmount = r2(gross * (discPct / 100));
  const afterDiscount = Math.max(0, gross - discountAmount);
  const inclusive = taxType === 'INCLUSIVE';
  const taxable = inclusive && taxPct > 0 ? r2(afterDiscount / (1 + taxPct / 100)) : r2(afterDiscount);
  const taxAmount = inclusive && taxPct > 0 ? r2(afterDiscount - taxable) : r2(taxable * (taxPct / 100));
  const total = inclusive ? r2(afterDiscount) : r2(taxable + taxAmount);
  const landingCost = qty > 0 ? r2(total / qty) : 0;
  const sellingPrice = Math.max(0, Number(row.sellingPrice) || 0);
  const marginPct = landingCost > 0 && sellingPrice > 0 ? r2(((sellingPrice - landingCost) / landingCost) * 100) : 0;
  return { qty, gross, discountAmount, taxable, taxAmount, cgst: r2(taxAmount / 2), sgst: r2(taxAmount / 2), landingCost, marginPct, total };
}

export const PurchaseFormPage: React.FC = () => {
  const { activeBranchId, financialYear } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  // Master data
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([]);
  const [variants, setVariants] = useState<Variant[]>([]);

  // Header fields
  const [supplierId, setSupplierId] = useState('');
  const [supplierBillNo, setSupplierBillNo] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [refBillNo, setRefBillNo] = useState('');
  const [branchId, setBranchId] = useState(activeBranchId ? String(activeBranchId) : '');
  const [taxType, setTaxType] = useState<'EXCLUSIVE' | 'INCLUSIVE'>('EXCLUSIVE');
  const [seasonCode, setSeasonCode] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [otherCharges, setOtherCharges] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');

  const [rows, setRows] = useState<RowState[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showImportExcel, setShowImportExcel] = useState(false);

  // Import modals
  const [showImportProducts, setShowImportProducts] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [selectedVariantIds, setSelectedVariantIds] = useState<number[]>([]);

  const [showImportPurchase, setShowImportPurchase] = useState(false);
  const [prevPurchases, setPrevPurchases] = useState<Array<Record<string, any>>>([]);
  const [prevSearch, setPrevSearch] = useState('');

  useEffect(() => {
    Promise.all([
      contactsApi.listSuppliers(),
      inventoryApi.listVariants(),
      branchesApi.list(new URLSearchParams({ limit: '100' })),
    ])
      .then(([s, vRes, bRes]: any) => {
        setSuppliers(s || []);
        setVariants(vRes?.items || []);
        const bList = bRes?.data || bRes?.items || [];
        setBranches(bList.map((b: any) => ({ id: Number(b.id), name: b.name || b.branchName || `Branch ${b.id}` })));
        if (!branchId && bList[0]) setBranchId(String(bList[0].id));
      })
      .catch(() => {});
  }, []);

  const supplierOptions = useMemo<SearchableOption[]>(
    () => suppliers.map((s) => ({ value: String(s.id), label: `${s.name}${s.mobile ? ` (${s.mobile})` : ''}` })),
    [suppliers]
  );

  const branchOptions = useMemo<SearchableOption[]>(
    () => branches.map((b) => ({ value: String(b.id), label: b.name })),
    [branches]
  );

  const variantOptions = useMemo<SearchableOption[]>(
    () => variants.map((v) => ({ value: String(v.id), label: `${v.product_name} (${v.item_code})` })),
    [variants]
  );

  const toRowState = (v: Variant, overrides?: Partial<RowState>): RowState => ({
    localId: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    variantId: v.id,
    itemCode: v.item_code || '',
    productName: v.product_name || '',
    qty: '1',
    printQty: '1',
    unitCost: String(v.purchase_price || 0),
    mrp: String(v.mrp || 0),
    sellingPrice: String(v.selling_price || v.mrp || 0),
    discountPercent: '0',
    taxPercent: String(v.tax_rate ?? 5),
    companyBarcode: v.barcode || v.item_code || '',
    note: '',
    ...overrides,
  });

  const addEmptyRow = () => {
    setRows((prev) => [
      ...prev,
      {
        localId: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        variantId: 0,
        itemCode: '',
        productName: '',
        qty: '1',
        printQty: '1',
        unitCost: '0',
        mrp: '0',
        sellingPrice: '0',
        discountPercent: '0',
        taxPercent: '5',
        companyBarcode: '',
        note: '',
      },
    ]);
    setDirty(true);
  };

  const updateRow = (localId: string, patch: Partial<RowState>) => {
    setRows((prev) => prev.map((r) => (r.localId === localId ? { ...r, ...patch } : r)));
    setDirty(true);
  };

  const selectVariantForRow = (localId: string, variantIdStr: string) => {
    const v = variants.find((x) => String(x.id) === variantIdStr);
    if (!v) return;
    updateRow(localId, {
      variantId: v.id,
      itemCode: v.item_code,
      productName: v.product_name,
      unitCost: String(v.purchase_price || 0),
      mrp: String(v.mrp || 0),
      sellingPrice: String(v.selling_price || v.mrp || 0),
      taxPercent: String(v.tax_rate ?? 5),
      companyBarcode: v.barcode || v.item_code || '',
    });
  };

  const removeRow = (localId: string) => {
    if (!window.confirm('Remove this product row?')) return;
    setRows((prev) => prev.filter((r) => r.localId !== localId));
    setDirty(true);
  };

  const handleImportProducts = () => {
    const toAdd = selectedVariantIds
      .filter((vid) => !rows.some((r) => r.variantId === vid))
      .map((vid) => variants.find((v) => v.id === vid))
      .filter(Boolean) as Variant[];
    if (toAdd.length === 0) {
      showToast('No new products selected (duplicates skipped).', 'error');
      return;
    }
    setRows((prev) => [...prev, ...toAdd.map((v) => toRowState(v))]);
    setSelectedVariantIds([]);
    setShowImportProducts(false);
    setDirty(true);
    showToast(`Added ${toAdd.length} product(s) to purchase.`);
  };

  const openImportPrevious = async () => {
    setShowImportPurchase(true);
    try {
      const res = await purchaseApi.listPrevious({ search: prevSearch });
      setPrevPurchases(res.items || []);
    } catch {
      setPrevPurchases([]);
    }
  };

  const importFromPurchase = (p: Record<string, any>) => {
    const pItems = Array.isArray(p.items) ? p.items : [];
    const mapped: RowState[] = pItems
      .map((it: any) => {
        const v = variants.find((x) => x.id === Number(it.variant_id));
        if (!v) return null;
        return toRowState(v, {
          qty: String(it.qty || 1),
          printQty: String(it.print_qty || it.qty || 1),
          unitCost: String(it.unit_cost ?? v.purchase_price ?? 0),
          taxPercent: String(it.tax_percent ?? v.tax_rate ?? 5),
        });
      })
      .filter(Boolean) as RowState[];
    if (!mapped.length) {
      showToast('No matching active product variants found in that bill.', 'error');
      return;
    }
    setRows((prev) => [...prev, ...mapped]);
    setShowImportPurchase(false);
    setDirty(true);
    showToast(`Imported ${mapped.length} item(s) from ${p.bill_no}.`);
  };

  const handleDocUpload = async (file?: File) => {
    if (!file) return;
    setUploadingDoc(true);
    try {
      const url = await purchaseApi.uploadDocument(file);
      if (url) {
        setDocumentUrl(url);
        showToast('Document uploaded');
        setDirty(true);
      }
    } catch (err: any) {
      showToast(err?.message || 'Document upload failed', 'error');
    } finally {
      setUploadingDoc(false);
    }
  };

  // Summary calculations
  const summary = useMemo(() => {
    let totalQty = 0;
    let totalPrintQty = 0;
    let gross = 0;
    let discount = 0;
    let taxable = 0;
    let tax = 0;
    let subtotal = 0;
    for (const row of rows) {
      const c = calcRow(row, taxType);
      totalQty += c.qty;
      totalPrintQty += Math.max(0, Number(row.printQty) || 0);
      gross += c.gross;
      discount += c.discountAmount;
      taxable += c.taxable;
      tax += c.taxAmount;
      subtotal += c.total;
    }
    const charges = Math.max(0, Number(otherCharges) || 0);
    const exactNet = subtotal + charges;
    const roundedNet = Math.round(exactNet);
    const roundOff = r2(roundedNet - exactNet);
    return {
      totalQty,
      totalPrintQty,
      gross: r2(gross),
      discount: r2(discount),
      taxable: r2(taxable),
      tax: r2(tax),
      cgst: r2(tax / 2),
      sgst: r2(tax / 2),
      igst: 0,
      charges: r2(charges),
      roundOff,
      netTotal: r2(exactNet),
    };
  }, [rows, taxType, otherCharges]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!supplierId) {
      setError('Please select a Supplier.');
      return;
    }
    if (!branchId) {
      setError('Please select a Branch Location.');
      return;
    }
    const validRows = rows.filter((r) => r.variantId > 0 && Number(r.qty) > 0);
    if (validRows.length === 0) {
      setError('Add at least one valid product with quantity greater than 0.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await purchaseApi.create({
        supplier_id: Number(supplierId),
        branch_id: Number(branchId),
        bill_no: refBillNo.trim() || undefined,
        supplier_bill_no: supplierBillNo.trim() || undefined,
        purchase_date: purchaseDate,
        financial_year: financialYear,
        tax_type: taxType,
        other_charges: Number(otherCharges) || 0,
        season_code: seasonCode.trim() || undefined,
        document_url: documentUrl || undefined,
        paid_amount: Math.min(summary.netTotal, Math.max(0, Number(paidAmount) || 0)),
        items: validRows.map((r) => ({
          variant_id: r.variantId,
          product_name: r.productName,
          item_code: r.itemCode,
          qty: Math.max(1, Math.floor(Number(r.qty) || 1)),
          print_qty: Math.max(0, Math.floor(Number(r.printQty) || 0)),
          unit_cost: Math.max(0, Number(r.unitCost) || 0),
          mrp: Math.max(0, Number(r.mrp) || 0),
          selling_price: Math.max(0, Number(r.sellingPrice) || 0),
          discount_percent: Math.min(100, Math.max(0, Number(r.discountPercent) || 0)),
          tax_percent: Math.min(100, Math.max(0, Number(r.taxPercent) || 0)),
          company_barcode: r.companyBarcode.trim() || undefined,
          note: r.note.trim() || undefined,
        })),
      });
      showToast('Purchase bill created & inventory updated');
      setDirty(false);
      navigate('/purchase/list', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Failed to save purchase.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    navigate('/purchase/list');
  };

  const filteredModalVariants = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return variants.slice(0, 60);
    return variants
      .filter((v) => `${v.product_name} ${v.item_code} ${v.barcode}`.toLowerCase().includes(q))
      .slice(0, 60);
  }, [variants, productSearch]);

  return (
    <form onSubmit={handleSave} className="space-y-4 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#E91E63]">Product Purchase</h1>
          <nav className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]">Home</Link>
            <span>/</span>
            <Link to="/purchase/list" className="hover:text-[#057A70]">Purchase</Link>
            <span>/</span>
            <span className="text-[#242424]">Add Purchase</span>
          </nav>
        </div>
        <button
          type="button"
          onClick={handleCancel}
          className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-4 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]"
        >
          <RiArrowLeftLine className="h-4 w-4" />
          Back to List
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Purchase Header Section */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <h2 className="mb-4 border-b border-[#EBEBEB] pb-2.5 text-xs font-extrabold uppercase tracking-wide text-[#057A70]">
          Purchase Information
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Supplier *</label>
            <SearchableSelect value={supplierId} onChange={(v) => { setSupplierId(v); setDirty(true); }} options={supplierOptions} placeholder="Select Supplier" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Suppliers Bill No</label>
            <input value={supplierBillNo} onChange={(e) => { setSupplierBillNo(e.target.value); setDirty(true); }} placeholder="Supplier invoice no" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Purchase Date *</label>
            <input type="date" value={purchaseDate} onChange={(e) => { setPurchaseDate(e.target.value); setDirty(true); }} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Reference Bill No</label>
            <input value={refBillNo} onChange={(e) => { setRefBillNo(e.target.value); setDirty(true); }} placeholder="Auto-generated if blank" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Branch Location *</label>
            <SearchableSelect value={branchId} onChange={(v) => { setBranchId(v); setDirty(true); }} options={branchOptions} placeholder="Select Branch" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Tax Type</label>
            <select value={taxType} onChange={(e) => { setTaxType(e.target.value as 'EXCLUSIVE' | 'INCLUSIVE'); setDirty(true); }} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]">
              <option value="EXCLUSIVE">Tax Exclusive</option>
              <option value="INCLUSIVE">Tax Inclusive</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Invoice Amount</label>
            <input readOnly value={fmtInr(summary.netTotal)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#EBF7F4] px-3 text-xs font-extrabold text-[#057A70]" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Attach Document</label>
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#3C9F89] bg-[#F8FAFC] px-3 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4]">
              <RiUpload2Line className="h-4 w-4 shrink-0" />
              <span className="truncate">{uploadingDoc ? 'Uploading...' : documentUrl ? 'Document attached' : 'Upload PDF / JPG / PNG'}</span>
              <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleDocUpload(e.target.files?.[0])} />
            </label>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Season Code</label>
            <input value={seasonCode} onChange={(e) => { setSeasonCode(e.target.value); setDirty(true); }} placeholder="e.g. SS26" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
          </div>
          <div className="flex h-10 items-center self-end">
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[#3C9F89]" />
              <span className="text-xs font-bold text-[#242424]">Is Active</span>
            </label>
          </div>
        </div>
      </section>

      {/* Product Action Buttons + Table */}
      <section className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] px-4 py-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-[#057A70]">Purchase Items</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setShowImportProducts(true)} className="flex h-8 items-center gap-1.5 rounded-lg border border-[#3C9F89] bg-[#EBF7F4] px-3 text-xs font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white">
              <RiDownloadLine className="h-3.5 w-3.5" /> Import Product
            </button>
            <button type="button" onClick={openImportPrevious} className="flex h-8 items-center gap-1.5 rounded-lg border border-[#EBEBEB] bg-white px-3 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]">
              <RiDownloadLine className="h-3.5 w-3.5 text-[#057A70]" /> Import Purchase Product
            </button>
            <button type="button" onClick={() => setShowImportExcel(true)} className="flex h-8 items-center gap-1.5 rounded-lg border border-[#3C9F89] bg-[#EBF7F4] px-3 text-xs font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white cursor-pointer">
              <RiFileExcel2Line className="h-3.5 w-3.5" /> Import Excel
            </button>
            <button type="button" onClick={() => window.open('/Product/ProductAdd', '_blank')} className="flex h-8 items-center gap-1.5 rounded-lg border border-[#EBEBEB] bg-white px-3 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]">
              <RiAddLine className="h-3.5 w-3.5 text-[#3C9F89]" /> Add New Product
            </button>
            <button type="button" onClick={addEmptyRow} className="flex h-8 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-3 text-xs font-extrabold text-white hover:bg-[#057A70]">
              <RiAddLine className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[2050px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase text-[#E91E63]">
              <tr>
                <th className="w-12 px-2.5 py-2.5 text-center">Sr</th>
                <th className="w-12 px-2.5 py-2.5 text-center">Action</th>
                <th className="px-2.5 py-2.5">Item Code</th>
                <th className="min-w-[220px] px-2.5 py-2.5">Product Name</th>
                <th className="px-2.5 py-2.5">Qty</th>
                <th className="px-2.5 py-2.5">Print Qty</th>
                <th className="px-2.5 py-2.5">Unit Cost</th>
                <th className="px-2.5 py-2.5">MRP</th>
                <th className="px-2.5 py-2.5">Selling Price</th>
                <th className="px-2.5 py-2.5">Disc (%)</th>
                <th className="px-2.5 py-2.5 text-right">Taxable</th>
                <th className="px-2.5 py-2.5">Tax (%)</th>
                <th className="px-2.5 py-2.5 text-right">Landing Cost</th>
                <th className="px-2.5 py-2.5 text-right">Margin (%)</th>
                <th className="px-2.5 py-2.5 text-right">Total</th>
                <th className="px-2.5 py-2.5">Company Barcode</th>
                <th className="px-2.5 py-2.5">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={17} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                    No items added yet. Click <strong>Add Row</strong>, <strong>Import Product</strong>, or <strong>Import Purchase Product</strong>.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => {
                  const c = calcRow(row, taxType);
                  return (
                    <tr key={row.localId} className="hover:bg-[#F8FAFC]">
                      <td className="px-2.5 py-2 text-center font-bold text-[#545454]">{idx + 1}</td>
                      <td className="px-2.5 py-2 text-center">
                        <button type="button" onClick={() => removeRow(row.localId)} className="rounded-lg p-1 text-[#A7144C] hover:bg-[#FFF2F6]">
                          <RiDeleteBinLine className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[11px] font-bold text-[#057A70]">{row.itemCode || '—'}</td>
                      <td className="px-2.5 py-2">
                        <SearchableSelect
                          value={row.variantId ? String(row.variantId) : ''}
                          onChange={(val) => selectVariantForRow(row.localId, val)}
                          options={variantOptions}
                          placeholder="Select product..."
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <input type="number" min="1" value={row.qty} onChange={(e) => updateRow(row.localId, { qty: e.target.value, printQty: e.target.value })} className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" />
                      </td>
                      <td className="px-2.5 py-2">
                        <input type="number" min="0" value={row.printQty} onChange={(e) => updateRow(row.localId, { printQty: e.target.value })} className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" />
                      </td>
                      <td className="px-2.5 py-2">
                        <input type="number" min="0" step="0.01" value={row.unitCost} onChange={(e) => updateRow(row.localId, { unitCost: e.target.value })} className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" />
                      </td>
                      <td className="px-2.5 py-2">
                        <input type="number" min="0" step="0.01" value={row.mrp} onChange={(e) => updateRow(row.localId, { mrp: e.target.value })} className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" />
                      </td>
                      <td className="px-2.5 py-2">
                        <input type="number" min="0" step="0.01" value={row.sellingPrice} onChange={(e) => updateRow(row.localId, { sellingPrice: e.target.value })} className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" />
                      </td>
                      <td className="px-2.5 py-2">
                        <input type="number" min="0" max="100" step="0.01" value={row.discountPercent} onChange={(e) => updateRow(row.localId, { discountPercent: e.target.value })} className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" />
                      </td>
                      <td className="px-2.5 py-2 text-right font-semibold">{fmtInr(c.taxable)}</td>
                      <td className="px-2.5 py-2">
                        <input type="number" min="0" max="100" step="0.01" value={row.taxPercent} onChange={(e) => updateRow(row.localId, { taxPercent: e.target.value })} className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" />
                      </td>
                      <td className="px-2.5 py-2 text-right font-semibold">{fmtInr(c.landingCost)}</td>
                      <td className="px-2.5 py-2 text-right font-bold text-[#057A70]">{c.marginPct.toFixed(1)}%</td>
                      <td className="px-2.5 py-2 text-right font-extrabold text-[#242424]">{fmtInr(c.total)}</td>
                      <td className="px-2.5 py-2">
                        <input value={row.companyBarcode} onChange={(e) => updateRow(row.localId, { companyBarcode: e.target.value })} className="h-8 w-28 rounded-lg border border-[#EBEBEB] px-2 font-mono text-[11px]" />
                      </td>
                      <td className="px-2.5 py-2">
                        <input value={row.note} onChange={(e) => updateRow(row.localId, { note: e.target.value })} placeholder="Add note..." className="h-8 w-28 rounded-lg border border-[#EBEBEB] px-2 text-xs" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Summary Section */}
      <section className="grid grid-cols-1 gap-4 rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm lg:grid-cols-2">
        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[10px] font-bold uppercase text-[#6B7280]">Total Qty</div><div className="mt-1 text-base font-extrabold">{summary.totalQty}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[10px] font-bold uppercase text-[#6B7280]">Print Qty</div><div className="mt-1 text-base font-extrabold">{summary.totalPrintQty}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[10px] font-bold uppercase text-[#6B7280]">Gross Amount</div><div className="mt-1 text-base font-extrabold">{fmtInr(summary.gross)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[10px] font-bold uppercase text-[#6B7280]">Discount</div><div className="mt-1 text-base font-extrabold text-[#A7144C]">{fmtInr(summary.discount)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[10px] font-bold uppercase text-[#6B7280]">Taxable</div><div className="mt-1 text-base font-extrabold">{fmtInr(summary.taxable)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[10px] font-bold uppercase text-[#6B7280]">CGST / SGST</div><div className="mt-1 text-sm font-extrabold">{fmtInr(summary.cgst)} / {fmtInr(summary.sgst)}</div></div>
        </div>
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-[#545454]">Other Charges</span>
            <input type="number" min="0" step="0.01" value={otherCharges} onChange={(e) => setOtherCharges(e.target.value)} className="h-9 w-36 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-right font-bold" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-[#545454]">Round Off</span>
            <span className="font-bold">{fmtInr(summary.roundOff)}</span>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#EBF7F4] px-4 py-2.5 text-sm font-extrabold text-[#057A70]">
            <span>Net Invoice Amount</span>
            <span>{fmtInr(summary.netTotal)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-[#545454]">Paid Amount</span>
            <input type="number" min="0" step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="h-9 w-36 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-right font-bold" />
          </div>
        </div>
      </section>

      {/* Footer Actions */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-[#EBEBEB] bg-white/95 px-5 py-3 shadow-sm backdrop-blur">
        <button type="button" disabled={saving} onClick={handleCancel} className="rounded-xl border border-[#EBEBEB] bg-white px-5 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-6 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60">
          {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
          {saving ? 'Saving...' : 'Save Purchase'}
        </button>
      </div>

      {/* Import Product Modal */}
      {showImportProducts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h3 className="font-brand text-base font-extrabold">Import Existing Products</h3>
              <button type="button" onClick={() => setShowImportProducts(false)}><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="relative mt-3">
              <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search by name, SKU or barcode..." className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold" />
            </div>
            <div className="mt-3 flex-1 overflow-y-auto divide-y divide-[#EBEBEB]">
              {filteredModalVariants.map((v) => {
                const checked = selectedVariantIds.includes(v.id);
                return (
                  <label key={v.id} className="flex cursor-pointer items-center justify-between gap-3 py-2.5 text-xs hover:bg-[#F8FAFC]">
                    <div className="flex items-center gap-2.5">
                      <input type="checkbox" checked={checked} onChange={() => setSelectedVariantIds((prev) => checked ? prev.filter((id) => id !== v.id) : [...prev, v.id])} className="h-4 w-4 accent-[#3C9F89]" />
                      <div>
                        <div className="font-bold text-[#242424]">{v.product_name}</div>
                        <div className="font-mono text-[10px] text-[#6B7280]">{v.item_code} · MRP {fmtInr(v.mrp)}</div>
                      </div>
                    </div>
                    <span className="font-bold text-[#057A70]">Stock: {v.stock_qty}</span>
                  </label>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2 border-t border-[#EBEBEB] pt-3">
              <button type="button" onClick={() => setShowImportProducts(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="button" onClick={handleImportProducts} className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white">Add Selected ({selectedVariantIds.length})</button>
            </div>
          </div>
        </div>
      )}

      {/* Import Previous Purchase Modal */}
      {showImportPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h3 className="font-brand text-base font-extrabold">Import From Previous Purchase</h3>
              <button type="button" onClick={() => setShowImportPurchase(false)}><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="mt-3 flex gap-2">
              <input value={prevSearch} onChange={(e) => setPrevSearch(e.target.value)} placeholder="Search bill no or supplier..." className="h-9 flex-1 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
              <button type="button" onClick={openImportPrevious} className="rounded-xl bg-[#3C9F89] px-4 text-xs font-bold text-white">Search</button>
            </div>
            <div className="mt-3 flex-1 overflow-y-auto divide-y divide-[#EBEBEB]">
              {prevPurchases.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <div className="font-bold text-[#057A70]">{p.bill_no} — {p.supplier_name}</div>
                    <div className="text-[11px] text-[#6B7280]">{p.purchase_date} · Total: {fmtInr(p.total_amount)} · {Array.isArray(p.items) ? p.items.length : 0} items</div>
                  </div>
                  <button type="button" onClick={() => importFromPurchase(p)} className="rounded-lg bg-[#EBF7F4] px-3 py-1.5 text-xs font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white">Import</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <PurchaseExcelImportModal
        open={showImportExcel}
        onClose={() => setShowImportExcel(false)}
        variants={variants}
        existingVariantIds={new Set(rows.map((r) => r.variantId).filter(Boolean))}
        taxType={taxType}
        onImport={(imported: ImportedPurchaseRow[]) => {
          setRows((prev) => [
            ...prev,
            ...imported.map((item, i) => ({
              localId: `xl-${Date.now()}-${i}-${item.variantId}`,
              ...item,
            })),
          ]);
          setDirty(true);
          showToast(`Imported ${imported.length} row(s) from Excel.`, 'success');
        }}
      />
    </form>
  );
};
