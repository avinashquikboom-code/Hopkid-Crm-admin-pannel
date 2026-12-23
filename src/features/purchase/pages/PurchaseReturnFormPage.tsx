import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiArrowLeftLine,
  RiArrowUpSLine,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiUpload2Line,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { contactsApi } from '@/features/contacts/api';
import { inventoryApi } from '@/features/inventory/api';
import { purchaseApi } from '@/features/purchase/api';
import type { Supplier, Variant } from '@/schemas';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';

interface ReturnRow {
  localId: string;
  variantId: number;
  barcode: string;
  productName: string;
  supplierBillNo: string;
  referenceBillNo: string;
  maxQty?: number;
  qty: string;
  unitCost: string;
  mrp: string;
  discountPercent: string;
  taxPercent: string;
}

interface ExpenseRow {
  localId: string;
  type: string;
  description: string;
  amount: string;
  taxPercent: string;
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const fmtInr = (n: number) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const PurchaseReturnFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { activeBranchId } = useAuth();
  const { showToast } = useToast();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [expenseOptions, setExpenseOptions] = useState<Array<{ id: number; name: string }>>([]);
  const [ledgerOptions, setLedgerOptions] = useState<Array<{ id: number; name: string }>>([]);

  // Header
  const [supplierId, setSupplierId] = useState('');
  const [debitNoteNo, setDebitNoteNo] = useState('');
  const [supplierBillNo, setSupplierBillNo] = useState('');
  const [returnDate, setReturnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payTerm, setPayTerm] = useState('Net 30');
  const [dueDate, setDueDate] = useState('');
  const [reverseCharge, setReverseCharge] = useState(false);
  const [accountLedger, setAccountLedger] = useState('Purchase Return Ledger');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [flatDiscountPercent, setFlatDiscountPercent] = useState('0');
  const [isActive, setIsActive] = useState(true);

  // Documents
  const [lrDocs, setLrDocs] = useState<string[]>([]);
  const [cnDocs, setCnDocs] = useState<string[]>([]);

  // Shipping & Expenses
  const [showShipping, setShowShipping] = useState(false);
  const [shipping, setShipping] = useState({
    shippingType: 'Delivery',
    shippingDate: '',
    referenceNo: '',
    transportDate: '',
    modeOfTransport: 'Road',
    transporterName: '',
    vehicleNo: '',
    weight: '',
  });
  const [showExpenses, setShowExpenses] = useState(false);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);

  // Product search / rows
  const [prodQuery, setProdQuery] = useState('');
  const [eligibleResults, setEligibleResults] = useState<Array<Record<string, any>>>([]);
  const [rows, setRows] = useState<ReturnRow[]>([]);

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      contactsApi.listSuppliers(),
      inventoryApi.listVariants(),
      purchaseApi.getReturnFormOptions().catch(() => ({ expenseTypes: [], accountLedgers: [] })),
    ])
      .then(([s, vRes, opts]: any) => {
        setSuppliers(s || []);
        setVariants(vRes?.items || []);
        setExpenseOptions(opts?.expenseTypes || []);
        setLedgerOptions(opts?.accountLedgers || []);
      })
      .catch(() => {});
  }, []);

  // Auto-calculate due date from pay term
  useEffect(() => {
    if (!returnDate) return;
    const days = Number((payTerm.match(/\d+/) || [0])[0]);
    if (days > 0) {
      const d = new Date(`${returnDate}T00:00:00`);
      d.setDate(d.getDate() + days);
      setDueDate(d.toISOString().slice(0, 10));
    }
  }, [returnDate, payTerm]);

  useEffect(() => {
    if (!isEdit || !id) return;
    purchaseApi
      .getReturn(Number(id))
      .then(({ item }) => {
        setSupplierId(item.supplier_id ? String(item.supplier_id) : '');
        setDebitNoteNo(item.debit_note_no || '');
        setSupplierBillNo(item.supplier_bill_no || '');
        setReturnDate(item.return_date || returnDate);
        setPayTerm(item.pay_term || 'Net 30');
        setDueDate(item.due_date || '');
        setReverseCharge(Boolean(item.reverse_charge));
        setAccountLedger(item.account_ledger || 'Purchase Return Ledger');
        setReason(item.reason || '');
        setNote(item.note || '');
        setFlatDiscountPercent(String(item.flat_discount_percent || 0));
        setIsActive(Boolean(item.active));
        setLrDocs(item.lr_documents || []);
        setCnDocs(item.cn_documents || []);
        if (item.shipping_details) setShipping((p) => ({ ...p, ...item.shipping_details }));
        setExpenses(
          (item.additional_expenses || []).map((e: any, idx: number) => ({
            localId: `exp-${idx}`,
            type: e.type || '',
            description: e.description || '',
            amount: String(e.cost ?? e.amount ?? 0),
            taxPercent: String(e.tax_percent ?? 0),
          }))
        );
        setRows(
          (item.items || []).map((it: any, idx: number) => ({
            localId: `row-${idx}`,
            variantId: Number(it.variant_id),
            barcode: it.barcode || it.item_code || '',
            productName: it.product_name || '',
            supplierBillNo: it.supplier_bill_no || '',
            referenceBillNo: it.reference_bill_no || '',
            qty: String(it.qty || 1),
            unitCost: String(it.unit_cost || 0),
            mrp: String(it.mrp || 0),
            discountPercent: String(it.discount_percent || 0),
            taxPercent: String(it.tax_percent || 0),
          }))
        );
      })
      .catch((err: any) => setError(err?.message || 'Failed to load purchase return.'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  // Search eligible items for selected supplier (with fallback to all active variants)
  useEffect(() => {
    const q = prodQuery.trim();
    if (!q) {
      setEligibleResults([]);
      return;
    }
    const timer = setTimeout(() => {
      purchaseApi
        .getEligibleReturnItems({ supplierId: supplierId || undefined, branchId: activeBranchId || undefined, search: q })
        .then((res) => {
          if (res.items && res.items.length > 0) {
            setEligibleResults(res.items.slice(0, 12));
          } else {
            const fallback = variants
              .filter((v) => `${v.product_name} ${v.item_code} ${v.barcode}`.toLowerCase().includes(q.toLowerCase()))
              .slice(0, 10)
              .map((v) => ({
                variant_id: v.id,
                barcode: v.barcode || v.item_code,
                item_code: v.item_code,
                product_name: v.product_name,
                supplier_bill_no: supplierBillNo,
                reference_bill_no: supplierBillNo,
                remaining_qty: v.stock_qty,
                unit_cost: v.purchase_price,
                mrp: v.mrp,
                discount_percent: 0,
                tax_percent: v.tax_rate || 5,
              }));
            setEligibleResults(fallback);
          }
        })
        .catch(() => setEligibleResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [prodQuery, supplierId, activeBranchId, variants, supplierBillNo]);

  const supplierOptions = useMemo<SearchableOption[]>(
    () => suppliers.map((s) => ({ value: String(s.id), label: `${s.name}${s.mobile ? ` (${s.mobile})` : ''}` })),
    [suppliers]
  );

  const addItem = (it: Record<string, any>) => {
    setRows((prev) => [
      ...prev,
      {
        localId: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        variantId: Number(it.variant_id),
        barcode: it.barcode || it.item_code || '',
        productName: it.product_name || '',
        supplierBillNo: it.supplier_bill_no || supplierBillNo,
        referenceBillNo: it.reference_bill_no || '',
        maxQty: Number(it.remaining_qty) || undefined,
        qty: '1',
        unitCost: String(it.unit_cost || 0),
        mrp: String(it.mrp || 0),
        discountPercent: String(it.discount_percent || 0),
        taxPercent: String(it.tax_percent || 5),
      },
    ]);
    setProdQuery('');
    setEligibleResults([]);
  };

  const handleUploadDoc = async (kind: 'lr' | 'cn', files: FileList | null) => {
    if (!files || !files.length) return;
    for (const file of Array.from(files)) {
      try {
        const url = await purchaseApi.uploadReturnDocument(file);
        if (url) {
          if (kind === 'lr') setLrDocs((p) => [...p, url]);
          else setCnDocs((p) => [...p, url]);
        }
      } catch (err: any) {
        showToast(err?.message || 'Upload failed', 'error');
      }
    }
  };

  const summary = useMemo(() => {
    let gross = 0;
    let lineDisc = 0;
    let taxable = 0;
    let tax = 0;
    for (const r of rows) {
      const q = Math.max(0, Number(r.qty) || 0);
      const c = Math.max(0, Number(r.unitCost) || 0);
      const dp = Math.min(100, Math.max(0, Number(r.discountPercent) || 0));
      const tp = Math.min(100, Math.max(0, Number(r.taxPercent) || 0));
      const lg = q * c;
      const ld = r2(lg * (dp / 100));
      const tx = r2(Math.max(0, lg - ld));
      const ta = r2(tx * (tp / 100));
      gross += lg;
      lineDisc += ld;
      taxable += tx;
      tax += ta;
    }
    const expTotal = r2(
      expenses.reduce((s, e) => {
        const cost = Math.max(0, Number(e.amount) || 0);
        const tp = Math.min(100, Math.max(0, Number(e.taxPercent) || 0));
        return s + cost + cost * (tp / 100);
      }, 0)
    );
    const flatDiscAmt = r2((taxable + tax) * (Math.min(100, Math.max(0, Number(flatDiscountPercent) || 0)) / 100));
    const exactNet = Math.max(0, taxable + tax - flatDiscAmt + expTotal);
    const roundOff = r2(Math.round(exactNet) - exactNet);
    return {
      totalItems: rows.length,
      gross: r2(gross),
      discount: r2(lineDisc + flatDiscAmt),
      taxable: r2(taxable),
      tax: r2(tax),
      expenseTotal: expTotal,
      roundOff,
      netAmount: r2(exactNet),
    };
  }, [rows, expenses, flatDiscountPercent]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!supplierId) {
      setError('Please select a Supplier.');
      return;
    }
    if (!isEdit && rows.length === 0) {
      setError('Add at least one product to return.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        supplier_id: Number(supplierId),
        branch_id: activeBranchId || undefined,
        debit_note_no: debitNoteNo.trim() || undefined,
        supplier_bill_no: supplierBillNo.trim(),
        return_date: returnDate,
        pay_term: payTerm,
        due_date: dueDate,
        reverse_charge: reverseCharge,
        account_ledger: accountLedger,
        reason,
        note: note.slice(0, 200),
        flat_discount_percent: Number(flatDiscountPercent) || 0,
        active: isActive,
        lr_documents: lrDocs,
        cn_documents: cnDocs,
        shipping_details: shipping,
        additional_expenses: expenses.map((ex) => ({
          type: ex.type,
          description: ex.description,
          cost: Number(ex.amount) || 0,
          amount: Number(ex.amount) || 0,
          tax_percent: Number(ex.taxPercent) || 0,
        })),
        items: rows.map((r) => ({
          variant_id: r.variantId,
          barcode: r.barcode,
          supplier_bill_no: r.supplierBillNo,
          reference_bill_no: r.referenceBillNo,
          qty: Math.max(1, Math.floor(Number(r.qty) || 1)),
          unit_cost: Number(r.unitCost) || 0,
          mrp: Number(r.mrp) || 0,
          discount_percent: Number(r.discountPercent) || 0,
          tax_percent: Number(r.taxPercent) || 0,
        })),
      };
      if (isEdit && id) {
        await purchaseApi.updateReturn(Number(id), payload);
        showToast('Purchase return updated');
      } else {
        await purchaseApi.createReturn(payload);
        showToast('Purchase return created & stock adjusted');
      }
      navigate('/Product/PurchaseReturnList', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Failed to save purchase return.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-white" />;

  return (
    <form onSubmit={handleSave} className="space-y-4 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#E91E63]">
            {isEdit ? 'Edit Purchase Return' : 'Create Purchase Return'}
          </h1>
          <nav className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]">Home</Link>
            <span>/</span>
            <Link to="/Product/PurchaseReturnList" className="hover:text-[#057A70]">Purchase Returns</Link>
            <span>/</span>
            <span className="text-[#242424]">{isEdit ? 'Edit' : 'New'}</span>
          </nav>
        </div>
        <button type="button" onClick={() => navigate('/Product/PurchaseReturnList')} className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-4 text-xs font-bold hover:bg-[#F8FAFC]">
          <RiArrowLeftLine className="h-4 w-4" /> Back to List
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header Fields */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Supplier *</label>
            <SearchableSelect value={supplierId} onChange={setSupplierId} options={supplierOptions} placeholder="Select Supplier" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Debit Note No</label>
            <input readOnly={!isEdit} value={debitNoteNo} placeholder="Auto-generated" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#EBF7F4] px-3 text-xs font-bold text-[#057A70]" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Supplier Bill No</label>
            <input value={supplierBillNo} onChange={(e) => setSupplierBillNo(e.target.value)} placeholder="Original bill no" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Debit Note Date *</label>
            <input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Pay Term</label>
            <select value={payTerm} onChange={(e) => setPayTerm(e.target.value)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold">
              {['Net 7', 'Net 15', 'Net 30', 'Net 45', 'Net 60'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Due Date</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Reverse Charge</label>
            <select value={reverseCharge ? 'yes' : 'no'} onChange={(e) => setReverseCharge(e.target.value === 'yes')} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold">
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Account Ledger</label>
            <select value={accountLedger} onChange={(e) => setAccountLedger(e.target.value)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold">
              <option value="Purchase Return Ledger">Purchase Return Ledger</option>
              {ledgerOptions.map((l) => (
                <option key={l.id} value={l.name}>{l.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Reason for Return</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged / defective goods" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">LR Documents ({lrDocs.length})</label>
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#3C9F89] bg-[#F8FAFC] px-3 text-xs font-bold text-[#057A70]">
              <RiUpload2Line className="h-4 w-4" /> Upload LR
              <input type="file" multiple accept="image/*,.pdf" className="hidden" onChange={(e) => handleUploadDoc('lr', e.target.files)} />
            </label>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">CN Documents ({cnDocs.length})</label>
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#3C9F89] bg-[#F8FAFC] px-3 text-xs font-bold text-[#057A70]">
              <RiUpload2Line className="h-4 w-4" /> Upload CN
              <input type="file" multiple accept="image/*,.pdf" className="hidden" onChange={(e) => handleUploadDoc('cn', e.target.files)} />
            </label>
          </div>
        </div>
      </section>

      {/* Product Barcode Search */}
      {!isEdit && (
        <section className="relative rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="relative">
            <RiSearchLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#057A70]" />
            <input
              value={prodQuery}
              onChange={(e) => setProdQuery(e.target.value)}
              placeholder="Scan Barcode / Search Products for Purchase Return"
              className="h-11 w-full rounded-xl border border-[#3C9F89]/40 bg-[#F8FAFC] pl-10 pr-4 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>
          {eligibleResults.length > 0 && (
            <div className="absolute left-4 right-4 top-16 z-30 max-h-64 overflow-y-auto rounded-xl border border-[#EBEBEB] bg-white shadow-xl divide-y divide-[#EBEBEB]">
              {eligibleResults.map((it, i) => (
                <button
                  key={`${it.variant_id}-${it.reference_bill_no}-${i}`}
                  type="button"
                  onClick={() => addItem(it)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs hover:bg-[#EBF7F4]"
                >
                  <div>
                    <div className="font-bold text-[#242424]">{it.product_name}</div>
                    <div className="font-mono text-[10px] text-[#6B7280]">{it.barcode} · Bill: {it.supplier_bill_no || '—'}</div>
                  </div>
                  <span className="font-extrabold text-[#057A70]">Avail: {it.remaining_qty} · {fmtInr(it.unit_cost)}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 14-Column Table */}
      <section className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1350px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase text-[#E91E63]">
              <tr>
                <th className="px-3 py-2.5">Barcode</th>
                <th className="px-3 py-2.5">Product</th>
                <th className="px-3 py-2.5">Supplier Bill</th>
                <th className="px-3 py-2.5">Reference Bill</th>
                <th className="px-3 py-2.5">Quantity</th>
                <th className="px-3 py-2.5">Unit Cost</th>
                <th className="px-3 py-2.5">MRP</th>
                <th className="px-3 py-2.5">Disc (%)</th>
                <th className="px-3 py-2.5">Tax (%)</th>
                <th className="px-3 py-2.5 text-right">Tax Amt</th>
                <th className="px-3 py-2.5 text-right">Taxable</th>
                <th className="px-3 py-2.5 text-right">Landing</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {rows.length === 0 ? (
                <tr><td colSpan={14} className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">No items added for return yet.</td></tr>
              ) : (
                rows.map((r) => {
                  const q = Math.max(0, Number(r.qty) || 0);
                  const c = Math.max(0, Number(r.unitCost) || 0);
                  const dp = Math.min(100, Math.max(0, Number(r.discountPercent) || 0));
                  const tp = Math.min(100, Math.max(0, Number(r.taxPercent) || 0));
                  const taxable = r2(Math.max(0, q * c * (1 - dp / 100)));
                  const taxAmt = r2(taxable * (tp / 100));
                  const total = r2(taxable + taxAmt);
                  const landing = q > 0 ? r2(total / q) : 0;
                  return (
                    <tr key={r.localId}>
                      <td className="px-3 py-2 font-mono text-[11px] font-bold text-[#057A70]">{r.barcode}</td>
                      <td className="px-3 py-2 font-bold">{r.productName}</td>
                      <td className="px-3 py-2">{r.supplierBillNo || '—'}</td>
                      <td className="px-3 py-2">{r.referenceBillNo || '—'}</td>
                      <td className="px-3 py-2"><input disabled={isEdit} type="number" min="1" max={r.maxQty} value={r.qty} onChange={(e) => setRows((p) => p.map((x) => x.localId === r.localId ? { ...x, qty: e.target.value } : x))} className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" /></td>
                      <td className="px-3 py-2"><input disabled={isEdit} type="number" min="0" step="0.01" value={r.unitCost} onChange={(e) => setRows((p) => p.map((x) => x.localId === r.localId ? { ...x, unitCost: e.target.value } : x))} className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" /></td>
                      <td className="px-3 py-2">{fmtInr(Number(r.mrp || 0))}</td>
                      <td className="px-3 py-2"><input disabled={isEdit} type="number" min="0" max="100" step="0.01" value={r.discountPercent} onChange={(e) => setRows((p) => p.map((x) => x.localId === r.localId ? { ...x, discountPercent: e.target.value } : x))} className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold" /></td>
                      <td className="px-3 py-2">
                        <select disabled={isEdit} value={r.taxPercent} onChange={(e) => setRows((p) => p.map((x) => x.localId === r.localId ? { ...x, taxPercent: e.target.value } : x))} className="h-8 rounded-lg border border-[#EBEBEB] px-1.5 text-xs font-semibold">
                          {[0, 5, 12, 18, 28].map((t) => <option key={t} value={t}>{t}%</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">{fmtInr(taxAmt)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{fmtInr(taxable)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{fmtInr(landing)}</td>
                      <td className="px-3 py-2 text-right font-extrabold">{fmtInr(total)}</td>
                      <td className="px-3 py-2 text-center">
                        {!isEdit && <button type="button" onClick={() => setRows((p) => p.filter((x) => x.localId !== r.localId))} className="rounded-lg p-1 text-[#A7144C] hover:bg-[#FFF2F6]"><RiDeleteBinLine className="h-4 w-4" /></button>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Expandable Shipping Details & Additional Expenses */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
            <button type="button" onClick={() => setShowShipping((s) => !s)} className="flex w-full items-center justify-between text-xs font-extrabold uppercase text-[#057A70]">
              <span>Shipping Details</span>
              {showShipping ? <RiArrowUpSLine className="h-4 w-4" /> : <RiArrowDownSLine className="h-4 w-4" />}
            </button>
            {showShipping && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input value={shipping.shippingType} onChange={(e) => setShipping({ ...shipping, shippingType: e.target.value })} placeholder="Shipping Type" className="h-9 rounded-xl border border-[#EBEBEB] px-3 text-xs" />
                <input type="date" value={shipping.shippingDate} onChange={(e) => setShipping({ ...shipping, shippingDate: e.target.value })} className="h-9 rounded-xl border border-[#EBEBEB] px-3 text-xs" />
                <input value={shipping.transporterName} onChange={(e) => setShipping({ ...shipping, transporterName: e.target.value })} placeholder="Transporter Name" className="h-9 rounded-xl border border-[#EBEBEB] px-3 text-xs" />
                <input value={shipping.vehicleNo} onChange={(e) => setShipping({ ...shipping, vehicleNo: e.target.value })} placeholder="Vehicle No" className="h-9 rounded-xl border border-[#EBEBEB] px-3 text-xs" />
                <input value={shipping.modeOfTransport} onChange={(e) => setShipping({ ...shipping, modeOfTransport: e.target.value })} placeholder="Mode of Transport" className="h-9 rounded-xl border border-[#EBEBEB] px-3 text-xs" />
                <input value={shipping.weight} onChange={(e) => setShipping({ ...shipping, weight: e.target.value })} placeholder="Weight" className="h-9 rounded-xl border border-[#EBEBEB] px-3 text-xs" />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
            <button type="button" onClick={() => setShowExpenses((s) => !s)} className="flex w-full items-center justify-between text-xs font-extrabold uppercase text-[#057A70]">
              <span>Add Additional Expense ({expenses.length})</span>
              {showExpenses ? <RiArrowUpSLine className="h-4 w-4" /> : <RiArrowDownSLine className="h-4 w-4" />}
            </button>
            {showExpenses && (
              <div className="mt-3 space-y-2 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase text-[#E91E63]">
                    <tr>
                      <th className="w-12 px-2 py-2 text-center">SR</th>
                      <th className="w-12 px-2 py-2 text-center">Act</th>
                      <th className="px-2 py-2">Additional Expense</th>
                      <th className="w-28 px-2 py-2">Additional Cost</th>
                      <th className="w-24 px-2 py-2">Tax (%)</th>
                      <th className="w-28 px-2 py-2 text-right">Total (Incl. Tax)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBEBEB]">
                    {expenses.map((ex, idx) => {
                      const cost = Math.max(0, Number(ex.amount) || 0);
                      const tp = Math.min(100, Math.max(0, Number(ex.taxPercent) || 0));
                      const incl = r2(cost + cost * (tp / 100));
                      return (
                        <tr key={ex.localId}>
                          <td className="px-2 py-2 text-center font-bold text-[#545454]">{idx + 1}</td>
                          <td className="px-2 py-2 text-center">
                            <button type="button" onClick={() => setExpenses((p) => p.filter((x) => x.localId !== ex.localId))} className="text-[#A7144C]">
                              <RiDeleteBinLine className="h-4 w-4" />
                            </button>
                          </td>
                          <td className="px-2 py-2">
                            <select
                              value={ex.type}
                              onChange={(e) => setExpenses((p) => p.map((x) => x.localId === ex.localId ? { ...x, type: e.target.value } : x))}
                              className="h-8 w-full rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold"
                            >
                              <option value="">Select expense...</option>
                              {expenseOptions.map((o) => (
                                <option key={o.id} value={o.name}>{o.name}</option>
                              ))}
                              {ex.type && !expenseOptions.some((o) => o.name === ex.type) && (
                                <option value={ex.type}>{ex.type}</option>
                              )}
                            </select>
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={ex.amount}
                              onChange={(e) => setExpenses((p) => p.map((x) => x.localId === ex.localId ? { ...x, amount: e.target.value } : x))}
                              className="h-8 w-full rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <select
                              value={ex.taxPercent}
                              onChange={(e) => setExpenses((p) => p.map((x) => x.localId === ex.localId ? { ...x, taxPercent: e.target.value } : x))}
                              className="h-8 w-full rounded-lg border border-[#EBEBEB] px-1.5 text-xs font-semibold"
                            >
                              {[0, 5, 12, 18, 28].map((t) => <option key={t} value={t}>{t}%</option>)}
                            </select>
                          </td>
                          <td className="px-2 py-2 text-right font-extrabold text-[#057A70]">{fmtInr(incl)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <button
                  type="button"
                  onClick={() =>
                    setExpenses((p) => [
                      ...p,
                      {
                        localId: `exp-${Date.now()}`,
                        type: expenseOptions[0]?.name || '',
                        description: '',
                        amount: '0',
                        taxPercent: '0',
                      },
                    ])
                  }
                  className="flex items-center gap-1 pt-1 text-xs font-bold text-[#057A70]"
                >
                  <RiAddLine className="h-4 w-4" /> Add Additional Expense
                </button>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-2">
            <label className="block text-[11px] font-bold text-[#545454]">Note ({note.length}/200)</label>
            <textarea maxLength={200} rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-2.5 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
          </div>
        </div>

        {/* Summary Panel */}
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm space-y-2.5 text-xs">
          <h3 className="border-b border-[#EBEBEB] pb-2 text-xs font-extrabold uppercase text-[#057A70]">Purchase Return Summary</h3>
          <div className="flex justify-between"><span>Total Items</span><span className="font-bold">{summary.totalItems}</span></div>
          <div className="flex justify-between"><span>Gross Amount</span><span className="font-bold">{fmtInr(summary.gross)}</span></div>
          <div className="flex items-center justify-between">
            <span>Flat Discount (%)</span>
            <input disabled={isEdit} type="number" min="0" max="100" step="0.1" value={flatDiscountPercent} onChange={(e) => setFlatDiscountPercent(e.target.value)} className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-right font-bold" />
          </div>
          <div className="flex justify-between"><span>Discount</span><span className="font-bold text-[#A7144C]">{fmtInr(summary.discount)}</span></div>
          <div className="flex justify-between"><span>Taxable Amount</span><span className="font-bold">{fmtInr(summary.taxable)}</span></div>
          <div className="flex justify-between"><span>Tax</span><span className="font-bold">{fmtInr(summary.tax)}</span></div>
          <div className="flex justify-between"><span>Additional Expense</span><span className="font-bold">{fmtInr(summary.expenseTotal)}</span></div>
          <div className="flex justify-between"><span>Round Off</span><span className="font-bold">{fmtInr(summary.roundOff)}</span></div>
          <div className="flex justify-between rounded-xl bg-[#EBF7F4] px-4 py-3 text-sm font-extrabold text-[#057A70]">
            <span>Net Amount</span>
            <span>{fmtInr(summary.netAmount)}</span>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-10 flex justify-end gap-2 rounded-2xl border border-[#EBEBEB] bg-white/95 px-5 py-3 shadow-sm">
        <button type="button" onClick={() => navigate('/Product/PurchaseReturnList')} className="rounded-xl border border-[#EBEBEB] bg-white px-5 py-2 text-xs font-bold text-[#545454]">Cancel</button>
        <button type="submit" disabled={saving} className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-6 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] disabled:opacity-60">
          {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
          {saving ? 'Saving...' : isEdit ? 'Update Return' : 'Save Purchase Return'}
        </button>
      </div>
    </form>
  );
};
