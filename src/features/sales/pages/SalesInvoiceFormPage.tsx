import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiTruckLine,
  RiBox3Line,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { inventoryApi } from '@/features/inventory/api';
import { mastersApi } from '@/features/masters/api';
import { posApi } from '@/features/pos/api';
import type { MasterRecord, Variant } from '@/schemas';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { PrimaryButton } from '@/shared/components/ui';

interface InvoiceLine {
  variantId: number;
  salesmanName: string;
  itemCode: string;
  productName: string;
  qty: number;
  freeQty: number;
  price: number;
  dis1: number;
  dis2: number;
  taxPercent: number;
}

interface ChargeLine {
  id: number;
  name: string;
  amount: number;
}

const INPUT_CLS =
  'h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#30343B] outline-none transition placeholder:text-[#6B7280] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15';
const LABEL_CLS = 'mb-1 block text-xs font-semibold text-[#30343B]';

const PAYMENT_TERMS = [
  { label: 'Immediate', days: 0 },
  { label: 'Net 7 Days', days: 7 },
  { label: 'Net 15 Days', days: 15 },
  { label: 'Net 30 Days', days: 30 },
  { label: 'Net 45 Days', days: 45 },
  { label: 'Net 60 Days', days: 60 },
];

const addDays = (dateStr: string, days: number): string => {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const SalesInvoiceFormPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeBranchId, financialYear, user } = useAuth();
  const { showToast } = useToast();
  const searchRef = useRef<HTMLInputElement>(null);

  // Invoice header state
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState<Array<Record<string, any>>>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Record<string, any> | null>(null);
  const [customerAddress, setCustomerAddress] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reverseCharge, setReverseCharge] = useState('NO');
  const [paymentTermDays, setPaymentTermDays] = useState(0);
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [taxType, setTaxType] = useState<'EXCLUSIVE' | 'INCLUSIVE'>('EXCLUSIVE');
  const [invoiceFrom, setInvoiceFrom] = useState('DIRECT');
  const [salesmanId, setSalesmanId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSez, setIsSez] = useState(false);
  const [paymentReminder, setPaymentReminder] = useState(false);
  const [ledgerId, setLedgerId] = useState('');

  // Masters
  const [employees, setEmployees] = useState<Array<Record<string, any>>>([]);
  const [ledgers, setLedgers] = useState<MasterRecord[]>([]);
  const [chargeMasters, setChargeMasters] = useState<MasterRecord[]>([]);

  // Tabs & Products
  const [activeTab, setActiveTab] = useState<'PRODUCT' | 'SHIPPING'>('PRODUCT');
  const [prodQuery, setProdQuery] = useState('');
  const [variantSuggestions, setVariantSuggestions] = useState<Variant[]>([]);
  const [showProdDropdown, setShowProdDropdown] = useState(false);
  const [lines, setLines] = useState<InvoiceLine[]>([]);

  // Shipping
  const [shipAddress, setShipAddress] = useState('');
  const [shipState, setShipState] = useState('');
  const [shipCity, setShipCity] = useState('');
  const [shipPincode, setShipPincode] = useState('');
  const [shipContact, setShipContact] = useState('');
  const [shipMobile, setShipMobile] = useState('');
  const [shipNotes, setShipNotes] = useState('');

  // Charges, notes & flat discount
  const [charges, setCharges] = useState<ChargeLine[]>([]);
  const [selectedChargeId, setSelectedChargeId] = useState('');
  const [flatDiscountPercent, setFlatDiscountPercent] = useState<number>(0);
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedInvoiceNo, setSavedInvoiceNo] = useState<string>('');

  // Load masters
  useEffect(() => {
    Promise.allSettled([
      mastersApi.list('banks'),
      mastersApi.list('additional-charges'),
      posApi.salesmen(new URLSearchParams(activeBranchId ? { branchId: String(activeBranchId) } : {})),
    ]).then(([banksRes, chargesRes, salesmenRes]) => {
      if (banksRes.status === 'fulfilled') {
        setLedgers(banksRes.value);
        if (banksRes.value[0]) setLedgerId(String(banksRes.value[0].id));
      }
      if (chargesRes.status === 'fulfilled') {
        setChargeMasters(chargesRes.value);
        if (chargesRes.value[0]) setSelectedChargeId(String(chargesRes.value[0].id));
      }
      if (salesmenRes.status === 'fulfilled') {
        const list = Array.isArray((salesmenRes.value as any)?.items)
          ? (salesmenRes.value as any).items
          : Array.isArray(salesmenRes.value)
          ? salesmenRes.value
          : [];
        setEmployees(list);
      }
    });
  }, [activeBranchId]);

  // Customer search
  useEffect(() => {
    if (customerQuery.trim().length < 2) {
      setCustomerSuggestions([]);
      return;
    }
    const t = window.setTimeout(() => {
      posApi
        .searchPosCustomers(customerQuery.trim(), 10)
        .then((res) => setCustomerSuggestions(res?.items || []))
        .catch(() => setCustomerSuggestions([]));
    }, 250);
    return () => window.clearTimeout(t);
  }, [customerQuery]);

  // Product / barcode search
  useEffect(() => {
    if (!prodQuery.trim()) {
      setVariantSuggestions([]);
      return;
    }
    const t = window.setTimeout(() => {
      inventoryApi
        .listVariants(prodQuery.trim(), { branchId: activeBranchId })
        .then(({ items }) => setVariantSuggestions((items || []).slice(0, 10)))
        .catch(() => setVariantSuggestions([]));
    }, 200);
    return () => window.clearTimeout(t);
  }, [prodQuery, activeBranchId]);

  const handlePaymentTermChange = (days: number) => {
    setPaymentTermDays(days);
    setDueDate(addDays(invoiceDate, days));
  };

  const handleInvoiceDateChange = (dateStr: string) => {
    setInvoiceDate(dateStr);
    setDueDate(addDays(dateStr, paymentTermDays));
  };

  const pickCustomer = (c: Record<string, any>) => {
    setSelectedCustomer(c);
    setCustomerQuery(`${c.name}${c.mobile ? ` (${c.mobile})` : ''}`);
    setCustomerAddress(String(c.address || ''));
    setShipAddress(String(c.address || ''));
    setShipCity(String(c.city || ''));
    setShipContact(String(c.name || ''));
    setShipMobile(String(c.mobile || ''));
    setCustomerSuggestions([]);
  };

  const addProductRow = (v: Variant) => {
    const raw = v as Record<string, any>;
    const defaultSalesman = employees.find((e) => String(e.id) === salesmanId)?.name || user?.name || '';
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.variantId === v.id);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          variantId: v.id,
          salesmanName: defaultSalesman,
          itemCode: v.item_code || '',
          productName: v.product_name || 'Product',
          qty: 1,
          freeQty: 0,
          price: Number(raw.selling_price ?? raw.mrp ?? 0),
          dis1: 0,
          dis2: 0,
          taxPercent: Number(raw.tax_percent ?? raw.gst_percent ?? 0),
        },
      ];
    });
    setProdQuery('');
    setVariantSuggestions([]);
    setShowProdDropdown(false);
  };

  const updateLine = (variantId: number, patch: Partial<InvoiceLine>) => {
    setLines((prev) => prev.map((l) => (l.variantId === variantId ? { ...l, ...patch } : l)));
  };

  const removeLine = (variantId: number) => {
    setLines((prev) => prev.filter((l) => l.variantId !== variantId));
  };

  const addAdditionalCharge = () => {
    const m = chargeMasters.find((c) => String(c.id) === selectedChargeId);
    if (!m) return;
    if (charges.some((c) => c.id === m.id)) return;
    setCharges((prev) => [...prev, { id: m.id, name: m.name, amount: Number((m as any).amount ?? 0) }]);
  };

  // Dynamic Invoice Summary Calculation
  const summary = useMemo(() => {
    let gross = 0;
    let lineDiscount = 0;
    let taxable = 0;
    let taxAmount = 0;

    for (const l of lines) {
      const lineGross = l.qty * l.price;
      const afterDis1 = lineGross * (1 - Math.max(0, Math.min(100, l.dis1)) / 100);
      const afterDis2 = afterDis1 * (1 - Math.max(0, Math.min(100, l.dis2)) / 100);
      const disc = lineGross - afterDis2;
      const lineTaxable = taxType === 'INCLUSIVE' ? afterDis2 / (1 + l.taxPercent / 100) : afterDis2;
      const lineTax = isSez || reverseCharge === 'YES' ? 0 : lineTaxable * (l.taxPercent / 100);

      gross += lineGross;
      lineDiscount += disc;
      taxable += lineTaxable;
      taxAmount += lineTax;
    }

    const flatDiscAmt = round2((taxable * Math.max(0, Math.min(100, flatDiscountPercent))) / 100);
    const totalDiscount = round2(lineDiscount + flatDiscAmt);
    const finalTaxable = round2(Math.max(0, taxable - flatDiscAmt));
    const additionalCharges = round2(charges.reduce((s, c) => s + (Number(c.amount) || 0), 0));
    const rawTotal = finalTaxable + round2(taxAmount) + additionalCharges;
    const netAmount = Math.round(rawTotal);
    const roundOff = round2(netAmount - rawTotal);

    return {
      gross: round2(gross),
      discount: totalDiscount,
      taxable: finalTaxable,
      taxAmount: round2(taxAmount),
      additionalCharges,
      roundOff,
      netAmount,
    };
  }, [lines, taxType, isSez, reverseCharge, flatDiscountPercent, charges]);

  const handleClear = () => {
    const dirty = lines.length > 0 || selectedCustomer || notes.trim();
    if (dirty && !window.confirm('Clear all entered invoice data?')) return;
    setSelectedCustomer(null);
    setCustomerQuery('');
    setCustomerAddress('');
    setLines([]);
    setCharges([]);
    setFlatDiscountPercent(0);
    setNotes('');
    setError(null);
    setSavedInvoiceNo('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!selectedCustomer) {
      setError('Please select a customer.');
      return;
    }
    if (!ledgerId) {
      setError('Please select an Account Ledger.');
      return;
    }
    if (lines.length === 0) {
      setError('Please add at least one product to the invoice.');
      return;
    }
    if (lines.some((l) => l.qty <= 0)) {
      setError('All product quantities must be greater than zero.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        branch_id: activeBranchId || 1,
        financial_year: financialYear,
        customer_id: selectedCustomer.id || null,
        customer_name: selectedCustomer.name,
        customer_mobile: selectedCustomer.mobile || '',
        invoice_date: invoiceDate,
        due_date: dueDate,
        salesman_id: salesmanId ? Number(salesmanId) : null,
        salesman_name: employees.find((emp) => String(emp.id) === salesmanId)?.name || '',
        payment_mode: 'PAY_LATER',
        paid_amount: 0,
        account_id: Number(ledgerId),
        tax_type: taxType,
        reverse_charge: reverseCharge === 'YES',
        sez: isSez,
        additional_charges: summary.additionalCharges,
        flat_discount_percent: flatDiscountPercent,
        notes: [
          notes.trim(),
          shipAddress ? `Ship: ${shipAddress}${shipCity ? `, ${shipCity}` : ''}${shipPincode ? ` - ${shipPincode}` : ''}` : '',
          shipNotes ? `Ship Note: ${shipNotes}` : '',
        ]
          .filter(Boolean)
          .join(' | '),
        items: lines.map((l) => ({
          variant_id: l.variantId,
          qty: l.qty,
          free_qty: l.freeQty,
          unit_price: l.price,
          discount_percent: l.dis1,
          discount2_percent: l.dis2,
          tax_percent: l.taxPercent,
        })),
      };
      const res = await posApi.checkout(payload);
      const invNo = String((res as any)?.invoice?.invoice_no || (res as any)?.item?.invoice_no || '');
      setSavedInvoiceNo(invNo);
      showToast(`Sales invoice ${invNo || 'saved'} created successfully`);
      navigate('/sales/invoices');
    } catch (err: any) {
      setError(err?.message || 'Failed to save sales invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="min-w-0 space-y-4 pb-8">
      {/* Page Title & Breadcrumb */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold tracking-tight text-[#30343B]">Sales Invoice</h1>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
          <Link to="/" className="hover:text-[#3C9F89]">
            Home
          </Link>
          <span>/</span>
          <Link to="/sales/invoices" className="hover:text-[#3C9F89]">
            Sales Invoice List
          </Link>
          <span>/</span>
          <span className="font-bold text-[#3C9F89]">Sales Invoice</span>
        </nav>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-[#DC3545]">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Card 1: Invoice Information */}
      <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        {/* Row 1 */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <label className={LABEL_CLS}>
              Select Customer <span className="text-[#DC3545]">*</span>
            </label>
            <input
              type="text"
              value={customerQuery}
              onChange={(e) => {
                setCustomerQuery(e.target.value);
                setSelectedCustomer(null);
              }}
              placeholder="Search name or mobile..."
              className={INPUT_CLS}
            />
            {customerSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-[62px] z-30 max-h-56 divide-y divide-[#E5E7EB] overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-xl">
                {customerSuggestions.map((c, idx) => (
                  <button
                    key={`${c.id ?? 'leg'}-${idx}`}
                    type="button"
                    onClick={() => pickCustomer(c)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#F0F8F5]"
                  >
                    <span className="font-bold text-[#30343B]">{c.name}</span>
                    <span className="text-[#6B7280]">{c.mobile || '—'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className={LABEL_CLS}>
              Invoice Date <span className="text-[#DC3545]">*</span>
            </label>
            <input
              type="date"
              required
              value={invoiceDate}
              onChange={(e) => handleInvoiceDateChange(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Reverse Charge</label>
            <select value={reverseCharge} onChange={(e) => setReverseCharge(e.target.value)} className={INPUT_CLS}>
              <option value="NO">No</option>
              <option value="YES">Yes</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>
              Invoice No. <span className="text-[#DC3545]">*</span>
            </label>
            <input
              readOnly
              value={savedInvoiceNo}
              placeholder="Auto-generated by server"
              className={`${INPUT_CLS} cursor-not-allowed bg-[#F8FAFC] font-bold text-[#3C9F89]`}
            />
          </div>
        </div>

        {/* Row 2 */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={LABEL_CLS}>Customer Address</label>
            <input
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              placeholder="Loaded from customer"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Payment Term</label>
            <select
              value={paymentTermDays}
              onChange={(e) => handlePaymentTermChange(Number(e.target.value))}
              className={INPUT_CLS}
            >
              {PAYMENT_TERMS.map((t) => (
                <option key={t.days} value={t.days}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>
              Due Date <span className="text-[#DC3545]">*</span>
            </label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Tax Type</label>
            <select
              value={taxType}
              onChange={(e) => setTaxType(e.target.value as 'EXCLUSIVE' | 'INCLUSIVE')}
              className={INPUT_CLS}
            >
              <option value="EXCLUSIVE">Exclusive</option>
              <option value="INCLUSIVE">Inclusive</option>
            </select>
          </div>
        </div>

        {/* Row 3 */}
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={LABEL_CLS}>Create Invoice From</label>
            <select value={invoiceFrom} onChange={(e) => setInvoiceFrom(e.target.value)} className={INPUT_CLS}>
              <option value="DIRECT">Direct</option>
              <option value="WALKIN">Walk-in</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Sales Man</label>
            <select value={salesmanId} onChange={(e) => setSalesmanId(e.target.value)} className={INPUT_CLS}>
              <option value="">Select Sales Man</option>
              {employees.map((emp) => (
                <option key={emp.id} value={String(emp.id)}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>
              Select Account Ledger <span className="text-[#DC3545]">*</span>
            </label>
            <select required value={ledgerId} onChange={(e) => setLedgerId(e.target.value)} className={INPUT_CLS}>
              <option value="">Select Ledger</option>
              {ledgers.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-4 pb-2 text-xs font-semibold text-[#30343B]">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#3C9F89] focus:ring-[#3C9F89]"
              />
              Is Active
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={isSez}
                onChange={(e) => setIsSez(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#3C9F89] focus:ring-[#3C9F89]"
              />
              SEZ
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={paymentReminder}
                onChange={(e) => setPaymentReminder(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#3C9F89] focus:ring-[#3C9F89]"
              />
              Reminder
            </label>
          </div>
        </div>
      </section>

      {/* Card 2: Product Details & Shipping Details Tabs */}
      <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex items-center gap-1 border-b border-[#E5E7EB] px-5">
          <button
            type="button"
            onClick={() => setActiveTab('PRODUCT')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs font-bold transition ${
              activeTab === 'PRODUCT'
                ? 'border-[#3C9F89] text-[#3C9F89]'
                : 'border-transparent text-[#6B7280] hover:text-[#30343B]'
            }`}
          >
            <RiBox3Line className="h-4 w-4" />
            Product Details
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('SHIPPING')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs font-bold transition ${
              activeTab === 'SHIPPING'
                ? 'border-[#3C9F89] text-[#3C9F89]'
                : 'border-transparent text-[#6B7280] hover:text-[#30343B]'
            }`}
          >
            <RiTruckLine className="h-4 w-4" />
            Shipping Details
          </button>
        </div>

        {activeTab === 'PRODUCT' ? (
          <div>
            <div className="relative border-b border-[#E5E7EB] px-5 py-3.5">
              <div className="relative max-w-md">
                <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3C9F89]" />
                <input
                  ref={searchRef}
                  value={prodQuery}
                  onFocus={() => setShowProdDropdown(true)}
                  onBlur={() => window.setTimeout(() => setShowProdDropdown(false), 180)}
                  onChange={(e) => {
                    setProdQuery(e.target.value);
                    setShowProdDropdown(true);
                  }}
                  placeholder="Scan Barcode / Enter Product Name"
                  className={`${INPUT_CLS} pl-9`}
                />
                {showProdDropdown && variantSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-10 z-30 max-h-60 divide-y divide-[#E5E7EB] overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-xl">
                    {variantSuggestions.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => addProductRow(v)}
                        className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs hover:bg-[#F0F8F5]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#30343B]">{v.product_name}</p>
                          <p className="text-[11px] text-[#6B7280]">
                            {v.item_code} · {v.barcode || 'No barcode'}
                          </p>
                        </div>
                        <span className="shrink-0 font-bold text-[#3C9F89] tabular-nums">
                          Avail: {v.stock_qty ?? 0}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#EAF6F2] text-[11px] font-bold uppercase tracking-wide text-[#057A70]">
                  <tr>
                    <th className="w-10 px-3 py-3 text-center">#</th>
                    <th className="px-3 py-3">Sales Man</th>
                    <th className="px-3 py-3">Item Code</th>
                    <th className="px-3 py-3">Product</th>
                    <th className="w-20 px-3 py-3 text-center">Qty</th>
                    <th className="w-20 px-3 py-3 text-center">Free Qty</th>
                    <th className="w-24 px-3 py-3 text-right">Price</th>
                    <th className="w-20 px-3 py-3 text-center">Dis1 %</th>
                    <th className="w-20 px-3 py-3 text-center">Dis2 %</th>
                    <th className="w-20 px-3 py-3 text-center">Tax %</th>
                    <th className="w-28 px-3 py-3 text-right">Total</th>
                    <th className="w-14 px-3 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {lines.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center font-medium text-[#6B7280]">
                        No products added yet. Scan a barcode or search above.
                      </td>
                    </tr>
                  ) : (
                    lines.map((l, idx) => {
                      const gross = l.qty * l.price;
                      const afterDis = gross * (1 - l.dis1 / 100) * (1 - l.dis2 / 100);
                      const base = taxType === 'INCLUSIVE' ? afterDis / (1 + l.taxPercent / 100) : afterDis;
                      const tax = isSez || reverseCharge === 'YES' ? 0 : base * (l.taxPercent / 100);
                      const lineTotal = base + tax;
                      return (
                        <tr key={l.variantId} className="bg-white even:bg-[#F8FCFA] hover:bg-[#F0F8F5]">
                          <td className="px-3 py-2 text-center font-semibold text-[#6B7280]">{idx + 1}</td>
                          <td className="px-3 py-2 text-[#6B7280]">{l.salesmanName || '—'}</td>
                          <td className="px-3 py-2 font-semibold text-[#3C9F89] tabular-nums">{l.itemCode}</td>
                          <td className="px-3 py-2 font-bold text-[#30343B]">{l.productName}</td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={1}
                              value={l.qty}
                              onChange={(e) => updateLine(l.variantId, { qty: Math.max(1, Number(e.target.value) || 1) })}
                              className="h-8 w-full rounded-md border border-[#E5E7EB] px-2 text-center text-xs font-bold tabular-nums focus:border-[#3C9F89] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              value={l.freeQty}
                              onChange={(e) => updateLine(l.variantId, { freeQty: Math.max(0, Number(e.target.value) || 0) })}
                              className="h-8 w-full rounded-md border border-[#E5E7EB] px-2 text-center text-xs tabular-nums focus:border-[#3C9F89] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={l.price}
                              onChange={(e) => updateLine(l.variantId, { price: Math.max(0, Number(e.target.value) || 0) })}
                              className="h-8 w-full rounded-md border border-[#E5E7EB] px-2 text-right text-xs font-semibold tabular-nums focus:border-[#3C9F89] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.1"
                              value={l.dis1}
                              onChange={(e) => updateLine(l.variantId, { dis1: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                              className="h-8 w-full rounded-md border border-[#E5E7EB] px-2 text-center text-xs tabular-nums focus:border-[#3C9F89] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.1"
                              value={l.dis2}
                              onChange={(e) => updateLine(l.variantId, { dis2: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                              className="h-8 w-full rounded-md border border-[#E5E7EB] px-2 text-center text-xs tabular-nums focus:border-[#3C9F89] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2 text-center font-semibold tabular-nums text-[#6B7280]">
                            {l.taxPercent}%
                          </td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums text-[#30343B]">
                            {formatCurrency(lineTotal)}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeLine(l.variantId)}
                              className="rounded-lg p-1.5 text-[#DC3545] hover:bg-rose-50"
                              title="Remove"
                            >
                              <RiDeleteBinLine className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <label className={LABEL_CLS}>Shipping Address</label>
              <input value={shipAddress} onChange={(e) => setShipAddress(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Contact Person</label>
              <input value={shipContact} onChange={(e) => setShipContact(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>State</label>
              <input value={shipState} onChange={(e) => setShipState(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>City</label>
              <input value={shipCity} onChange={(e) => setShipCity(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Pincode</label>
              <input value={shipPincode} maxLength={6} onChange={(e) => setShipPincode(e.target.value.replace(/\D/g, ''))} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Mobile Number</label>
              <input value={shipMobile} onChange={(e) => setShipMobile(e.target.value)} className={INPUT_CLS} />
            </div>
            <div className="lg:col-span-2">
              <label className={LABEL_CLS}>Shipping Instructions</label>
              <input value={shipNotes} onChange={(e) => setShipNotes(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>
        )}
      </section>

      {/* Card 3: Additional Charges, Notes & Invoice Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Additional Charges & Notes */}
        <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-7">
          <div>
            <label className={LABEL_CLS}>Add Additional Charges</label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedChargeId}
                onChange={(e) => setSelectedChargeId(e.target.value)}
                className={`${INPUT_CLS} max-w-xs`}
              >
                {chargeMasters.length === 0 && <option value="">No charge types configured</option>}
                {chargeMasters.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
              <PrimaryButton variant="secondary" onClick={addAdditionalCharge}>
                <RiAddLine className="h-4 w-4" /> Add Charge
              </PrimaryButton>
            </div>
            {charges.length > 0 && (
              <div className="mt-3 space-y-2">
                {charges.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F8FCFA] px-3 py-2 text-xs">
                    <span className="font-semibold text-[#30343B]">{c.name}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={c.amount}
                        onChange={(e) =>
                          setCharges((prev) =>
                            prev.map((x) => (x.id === c.id ? { ...x, amount: Math.max(0, Number(e.target.value) || 0) } : x))
                          )
                        }
                        className="h-8 w-24 rounded-md border border-[#E5E7EB] bg-white px-2 text-right font-semibold tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setCharges((prev) => prev.filter((x) => x.id !== c.id))}
                        className="text-[#DC3545] hover:opacity-80"
                      >
                        <RiDeleteBinLine className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-[#30343B]">Notes</label>
              <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">{notes.length}/500</span>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 500))}
              placeholder="Enter invoice notes (max 500 characters)..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#30343B] placeholder:text-[#6B7280] outline-none focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>
        </section>

        {/* Right: Invoice Calculation Summary */}
        <section className="space-y-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
            <span className="font-semibold text-[#30343B]">Flat Discount (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={flatDiscountPercent}
              onChange={(e) => setFlatDiscountPercent(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
              className="h-8 w-24 rounded-md border border-[#E5E7EB] px-2 text-right font-bold tabular-nums focus:border-[#3C9F89] focus:outline-none"
            />
          </div>
          {[
            ['Gross Amount', summary.gross],
            ['Discount', -summary.discount],
            ['Taxable Amount', summary.taxable],
            ['Tax Amount', summary.taxAmount],
            ['Additional Charges', summary.additionalCharges],
            ['Roundoff', summary.roundOff],
          ].map(([label, val]) => (
            <div key={String(label)} className="flex items-center justify-between">
              <span className="font-medium text-[#6B7280]">{label}</span>
              <span className="font-semibold tabular-nums text-[#30343B]">{formatCurrency(Number(val))}</span>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-base font-bold text-[#3C9F89]">
            <span>Net Amount</span>
            <span className="tabular-nums">{formatCurrency(summary.netAmount)}</span>
          </div>
        </section>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white px-5 py-3.5 shadow-sm">
        <PrimaryButton variant="cancel" onClick={() => navigate('/sales/invoices')}>
          Cancel
        </PrimaryButton>
        <PrimaryButton variant="secondary" onClick={handleClear}>
          Clear
        </PrimaryButton>
        <PrimaryButton type="submit" disabled={saving}>
          {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
          {saving ? 'Saving...' : 'Save'}
        </PrimaryButton>
      </div>
    </form>
  );
};
