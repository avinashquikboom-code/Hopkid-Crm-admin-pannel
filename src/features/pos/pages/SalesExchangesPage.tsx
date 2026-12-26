import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiBarcodeLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiDownload2Line,
  RiExchangeLine,
  RiEyeLine,
  RiHistoryLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiShoppingBag3Line,
  RiSubtractLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';
import { inventoryApi } from '@/features/inventory/api';
import { contactsApi } from '@/features/contacts/api';
import { posApi } from '@/features/pos/api';

const RETURN_REASONS = [
  'Size Issue',
  'Color Issue',
  'Damaged Product',
  'Wrong Product',
  'Customer Not Satisfied',
  'Other',
];

interface ReturnSelection {
  selected: boolean;
  qty: number;
  reason: string;
  condition: 'SELLABLE' | 'DAMAGED';
}

interface ExchangeCartItem {
  variant_id: number;
  item_code: string;
  product_name: string;
  size_name: string;
  color_name: string;
  unit_price: number;
  tax_rate: number;
  stock_qty: number;
  qty: number;
}

export interface SalesExchangesPageProps {
  embedded?: boolean;
  onBackToBilling?: () => void;
}

export const SalesExchangesPage: React.FC<SalesExchangesPageProps> = ({ embedded = false, onBackToBilling }) => {
  const navigate = useNavigate();
  const { activeBranchId, branches } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'NEW' | 'HISTORY'>('NEW');
  const [mobilePanel, setMobilePanel] = useState<'OLD' | 'NEW'>('OLD');

  // Customer Selector state (invoices NEVER load until a customer is selected)
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerOptions, setCustomerOptions] = useState<Array<{ id: number | null; code?: string; name: string; mobile: string; source?: string }>>([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerError, setCustomerError] = useState<string | null>(null);
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<{ id: number | null; code?: string; name: string; mobile: string; source?: string } | null>(null);
  const customerBoxRef = useRef<HTMLDivElement | null>(null);
  const customerSeqRef = useRef(0);
  const [invoiceDetailLoading, setInvoiceDetailLoading] = useState(false);

  // Left Panel: Eligible Bills List & Original Invoice Lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupDate, setLookupDate] = useState('');
  const [lookupEligibility, setLookupEligibility] = useState('ELIGIBLE');
  const [lookupPage, setLookupPage] = useState(1);
  const [lookupLimit, setLookupLimit] = useState(10);
  const [lookupTotalPages, setLookupTotalPages] = useState(1);
  const [lookupTotal, setLookupTotal] = useState(0);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [selections, setSelections] = useState<Record<number, ReturnSelection>>({});

  // Right Panel: New Exchange Products state
  const [variantQuery, setVariantQuery] = useState('');
  const [variantLoading, setVariantLoading] = useState(false);
  const [variantResults, setVariantResults] = useState<any[]>([]);
  const [exchangeItems, setExchangeItems] = useState<ExchangeCartItem[]>([]);

  // Settlement state
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CARD' | 'MULTIPLE'>('CASH');
  const [refundMethod, setRefundMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'STORE_CREDIT'>('CASH');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptItem, setReceiptItem] = useState<any | null>(null);

  // History state
  const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('ALL');
  const [historyBranch, setHistoryBranch] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [refundTarget, setRefundTarget] = useState<any | null>(null);
  const [refundStatusInput, setRefundStatusInput] = useState('REFUNDED');
  const [refundRefInput, setRefundRefInput] = useState('');

  // Close customer dropdown on outside click
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (customerBoxRef.current && !customerBoxRef.current.contains(e.target as Node)) {
        setCustomerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Search real customers via POS-permissioned API (name, partial name, mobile, partial mobile, or code) — >= 2 chars, 300ms debounce
  useEffect(() => {
    const q = customerSearch.trim();
    if (selectedCustomer && q === (selectedCustomer.mobile ? `${selectedCustomer.name} (${selectedCustomer.mobile})` : selectedCustomer.name)) {
      return;
    }
    if (q.length < 2) {
      setCustomerOptions([]);
      setCustomerLoading(false);
      setCustomerError(null);
      return;
    }
    const seq = ++customerSeqRef.current;
    setCustomerLoading(true);
    setCustomerError(null);
    const timer = setTimeout(() => {
      posApi
        .searchPosCustomers(q, 20)
        .then((res) => {
          if (seq !== customerSeqRef.current) return;
          setCustomerOptions(Array.isArray(res?.items) ? res.items : []);
        })
        .catch((err: any) => {
          if (seq !== customerSeqRef.current) return;
          setCustomerError(err?.message || 'Failed to search customers. Please check your connection or permissions.');
          setCustomerOptions([]);
        })
        .finally(() => {
          if (seq === customerSeqRef.current) setCustomerLoading(false);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [customerSearch, selectedCustomer]);

  const handleSelectCustomer = (cust: { id: number | null; name: string; mobile: string } | null) => {
    setSelectedCustomer(cust);
    setCustomerDropdownOpen(false);
    setSelectedInvoice(null);
    setSelections({});
    setExchangeItems([]);
    setLookupResults([]);
    setLookupTotal(0);
    setLookupTotalPages(1);
    setLookupPage(1);
    setLookupError(null);
    setLookupQuery('');
    if (cust) {
      setCustomerSearch(cust.mobile ? `${cust.name} (${cust.mobile})` : cust.name);
    } else {
      setCustomerSearch('');
    }
  };

  const fetchEligibleBills = useCallback(
    async (opts?: { q?: string; date?: string; eligibility?: string; page?: number; limit?: number; signal?: { cancelled: boolean } }) => {
      // STRICT RULE: never load invoices for all customers automatically.
      if (!selectedCustomer) {
        setLookupResults([]);
        setLookupTotal(0);
        setLookupTotalPages(1);
        setLookupLoading(false);
        return;
      }
      const q = opts?.q ?? lookupQuery;
      const date = opts?.date ?? lookupDate;
      const eligibility = opts?.eligibility ?? lookupEligibility;
      const page = opts?.page ?? lookupPage;
      const limit = opts?.limit ?? lookupLimit;
      setLookupLoading(true);
      setLookupError(null);
      try {
        const res = await posApi.listEligibleExchangeBills({
          q: q.trim() || undefined,
          date: date || undefined,
          eligibility,
          page,
          limit,
          ...(selectedCustomer.id !== null
            ? { customer_id: selectedCustomer.id }
            : selectedCustomer.source === 'INVOICE'
              ? { walk_in: 'true', ...(selectedCustomer.mobile ? { customer_mobile: selectedCustomer.mobile } : { q: selectedCustomer.name }) }
              : { walk_in: 'true' }),
          ...(activeBranchId ? { branch_id: activeBranchId } : {}),
        });
        if (opts?.signal?.cancelled) return;
        setLookupResults(res.items || []);
        setLookupTotal(Number(res.total || 0));
        setLookupTotalPages(Number(res.pagination?.totalPages || 1));
      } catch (err: any) {
        if (opts?.signal?.cancelled) return;
        setLookupError(err?.message || 'Failed to load eligible bills.');
        setLookupResults([]);
      } finally {
        if (!opts?.signal?.cancelled) setLookupLoading(false);
      }
    },
    [selectedCustomer, lookupQuery, lookupDate, lookupEligibility, lookupPage, lookupLimit, activeBranchId],
  );

  // Load ONLY the selected customer's eligible bills (never auto-load all customers)
  useEffect(() => {
    if (tab !== 'NEW' || selectedInvoice || !selectedCustomer) return;
    const signal = { cancelled: false };
    const timer = setTimeout(() => {
      void fetchEligibleBills({ signal });
    }, lookupQuery.trim() ? 250 : 0);
    return () => {
      signal.cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, selectedInvoice, selectedCustomer, lookupQuery, lookupDate, lookupEligibility, lookupPage, lookupLimit, activeBranchId, fetchEligibleBills]);

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLookupPage(1);
    await fetchEligibleBills({ page: 1 });
  };

  const applySelectedInvoice = (inv: any) => {
    setSelectedInvoice(inv);
    const items = inv.items || [];
    const eligibleIndices = items
      .map((it: any, idx: number) => (it.returnable_qty > 0 ? idx : -1))
      .filter((idx: number) => idx >= 0);
    // Auto-select when the invoice has a single eligible item so qty=1 immediately reflects in Total (A).
    const autoSelectAll = eligibleIndices.length === 1;
    const map: Record<number, ReturnSelection> = {};
    items.forEach((it: any, idx: number) => {
      map[idx] = {
        selected: autoSelectAll && it.returnable_qty > 0,
        qty: it.returnable_qty > 0 ? 1 : 0,
        reason: 'Size Issue',
        condition: 'SELLABLE',
      };
    });
    setSelections(map);
    setExchangeItems([]);
    setNotes('');
    setMobilePanel('OLD');
  };

  // Always fetch fresh original invoice details by its real ID when selected
  const selectInvoice = async (inv: any) => {
    applySelectedInvoice(inv);
    if (!inv?.id) return;
    setInvoiceDetailLoading(true);
    try {
      const res = await posApi.getExchangeInvoice(Number(inv.id));
      if (res?.item) {
        applySelectedInvoice(res.item);
      }
    } catch {
      // Keep the row-level enriched invoice already applied if detail call fails transiently
    } finally {
      setInvoiceDetailLoading(false);
    }
  };

  useEffect(() => {
    const q = variantQuery.trim();
    if (q.length < 2) {
      setVariantResults([]);
      setVariantLoading(false);
      return;
    }
    const branchId = activeBranchId || selectedInvoice?.branch_id || null;
    setVariantLoading(true);
    const timer = setTimeout(() => {
      inventoryApi
        .listVariants(q, { branchId, activeOnly: true })
        .then((res) => setVariantResults(res.items || []))
        .catch(() => setVariantResults([]))
        .finally(() => setVariantLoading(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [variantQuery, activeBranchId, selectedInvoice?.branch_id]);

  const addExchangeVariant = (v: any) => {
    const stockQty = Number(v.branch_stock ?? v.available_stock ?? v.stock_qty ?? 0);
    const existing = exchangeItems.find((e) => e.variant_id === v.id);
    if (existing) {
      if (existing.qty >= stockQty) {
        showToast(`Only ${stockQty} unit(s) available for ${v.item_code}.`, 'error');
        return;
      }
      setExchangeItems((prev) =>
        prev.map((e) => (e.variant_id === v.id ? { ...e, qty: e.qty + 1 } : e)),
      );
    } else {
      if (stockQty <= 0) {
        showToast(`${v.product_name} (${v.item_code}) is out of stock.`, 'error');
        return;
      }
      setExchangeItems((prev) => [
        ...prev,
        {
          variant_id: v.id,
          item_code: v.item_code,
          product_name: v.product_name,
          size_name: v.size_name || '—',
          color_name: v.color_name || '—',
          unit_price: Number(v.selling_price ?? v.mrp ?? 0),
          tax_rate: Number(v.tax_rate || 0),
          stock_qty: stockQty,
          qty: 1,
        },
      ]);
    }
    setVariantQuery('');
    setVariantResults([]);
  };

  // Supports barcode scanner Enter key fast-add
  const handleVariantSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = variantQuery.trim().toLowerCase();
    if (!q) return;
    const exact = variantResults.find(
      (v) =>
        String(v.item_code || '').toLowerCase() === q ||
        String(v.barcode || '').toLowerCase() === q ||
        String(v.sku || '').toLowerCase() === q,
    );
    if (exact) {
      addExchangeVariant(exact);
    } else if (variantResults.length === 1) {
      addExchangeVariant(variantResults[0]);
    }
  };

  const summary = useMemo(() => {
    let returnGross = 0;
    let returnDisc = 0;
    let returnTax = 0;
    let returnCredit = 0;
    let returnQtyTotal = 0;
    const selectedLines: any[] = [];

    if (selectedInvoice) {
      (selectedInvoice.items || []).forEach((it: any, idx: number) => {
        const sel = selections[idx];
        if (!sel?.selected || sel.qty <= 0) return;
        const qty = Math.min(sel.qty, it.returnable_qty);
        returnQtyTotal += qty;
        returnGross += Number(it.unit_price || 0) * qty;
        returnDisc += Number(it.per_unit_discount || 0) * qty;
        returnTax += Number(it.per_unit_tax || 0) * qty;
        returnCredit += Number(it.per_unit_net || 0) * qty;
        selectedLines.push({ ...it, return_qty: qty, reason: sel.reason, condition: sel.condition });
      });
    }

    let newGross = 0;
    let newTax = 0;
    let newTotal = 0;
    let newQtyTotal = 0;
    for (const ex of exchangeItems) {
      const lineNet = ex.unit_price * ex.qty;
      newQtyTotal += ex.qty;
      newGross += lineNet;
      newTotal += lineNet;
      newTax += lineNet - lineNet / (1 + ex.tax_rate / 100);
    }

    const diff = Number((newTotal - returnCredit).toFixed(2));
    return {
      selectedLines,
      returnQtyTotal,
      returnGross,
      returnDisc,
      returnTax,
      returnCredit,
      newQtyTotal,
      newGross,
      newTax,
      newTotal,
      diff,
      additionalPay: diff > 0 ? diff : 0,
      refundAmount: diff < 0 ? Math.abs(diff) : 0,
    };
  }, [selectedInvoice, selections, exchangeItems]);

  const handleSubmitExchange = async () => {
    if (submitting || !selectedInvoice) return;
    if (summary.selectedLines.length === 0) {
      showToast('Select at least one old product to return or exchange.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const sig = `${selectedInvoice.id}-${summary.selectedLines
        .map((l) => `${l.variant_id || l.item_code}:${l.return_qty}:${l.condition}`)
        .join(',')}-${exchangeItems.map((e) => `${e.variant_id}:${e.qty}`).join(',')}-${Date.now()}`;
      const res = await posApi.createExchange({
        invoice_id: selectedInvoice.id,
        branch_id: activeBranchId || selectedInvoice.branch_id || undefined,
        returned_items: summary.selectedLines.map((l) => ({
          variant_id: l.variant_id,
          item_code: l.item_code,
          return_qty: l.return_qty,
          reason: l.reason,
          condition: l.condition,
        })),
        exchange_items: exchangeItems.map((e) => ({
          variant_id: e.variant_id,
          qty: e.qty,
          unit_price: e.unit_price,
        })),
        payment_mode: summary.additionalPay > 0 ? paymentMode : undefined,
        refund_method: summary.refundAmount > 0 ? refundMethod : undefined,
        notes,
        idempotency_key: `ex-${sig}`,
      });
      showToast(`${res.item.status}: ${res.item.return_id} / ${res.item.exchange_no}`);
      setReceiptItem(res.item);
      setSelectedInvoice(null);
      setLookupResults([]);
      setExchangeItems([]);
      setNotes('');
      if (tab === 'HISTORY') loadHistory();
    } catch (err: any) {
      showToast(err?.message || 'Failed to complete return/exchange', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await posApi.listExchangesFull({
        page: historyPage,
        limit: 10,
        search: historySearch,
        status: historyStatus,
        branchId: historyBranch || undefined,
        fromDate: historyFrom || undefined,
        toDate: historyTo || undefined,
      });
      setHistory(res.items || []);
      setHistoryTotalPages(Number(res.pagination?.totalPages || 1));
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage, historySearch, historyStatus, historyBranch, historyFrom, historyTo]);

  useEffect(() => {
    if (tab === 'HISTORY') loadHistory();
  }, [tab, loadHistory]);

  const handleUpdateRefund = async () => {
    if (!refundTarget) return;
    try {
      await posApi.updateExchangeRefund(refundTarget.id, {
        refund_status: refundStatusInput,
        refund_reference: refundRefInput.trim() || undefined,
      });
      showToast(`Refund status updated to ${refundStatusInput}`);
      setRefundTarget(null);
      setRefundRefInput('');
      loadHistory();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update refund status', 'error');
    }
  };

  const downloadSummary = (item: any) => {
    const netDiff = Number(item.net_difference ?? Number(item.new_amount || 0) - Number(item.return_amount || 0));
    const text = [
      'HOPKID SALE EXCHANGE RECEIPT',
      `Exchange No: ${item.exchange_no}`,
      `Return ID: ${item.return_id}`,
      `Original Invoice: ${item.invoice_no}`,
      `Date: ${item.exchange_date}`,
      `Branch: ${item.branch_name || '—'}`,
      `Customer: ${item.customer_name} (${item.customer_mobile || '—'})`,
      `Status: ${item.status} | Refund Status: ${item.refund_status || 'N/A'}`,
      '',
      'OLD / RETURNED ITEMS (A):',
      ...(item.returned_items || []).map(
        (r: any) =>
          `- ${r.product_name} (${r.item_code}) x${r.return_qty} [${r.condition}] — ${r.reason} = ₹${r.net_amount}`,
      ),
      '',
      'NEW / EXCHANGE ITEMS (B):',
      ...(item.exchange_items || []).map(
        (e: any) => `- ${e.product_name} (${e.item_code}) x${e.qty} = ₹${e.net_amount}`,
      ),
      '',
      `Total (A) Return Value: ₹${item.return_amount}`,
      `Total (B) New Value: ₹${item.new_amount}`,
      `Net Difference (B - A): ₹${netDiff.toFixed(2)}`,
      `Additional Paid (${item.payment_mode || '—'}): ₹${item.additional_payment || 0}`,
      `Refund Owed (${item.refund_method || '—'}): ₹${item.refund_amount || 0}`,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.exchange_no || item.return_id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={embedded ? 'h-full overflow-y-auto space-y-3 pr-0.5' : 'space-y-4'}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3C9F89] text-white shadow-sm">
            <RiExchangeLine className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
              Sale Exchange &amp; Return
            </h1>
            <p className="text-xs font-semibold text-[#545454]">
              Select old invoice items on the left and add replacement products on the right.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (embedded && onBackToBilling ? onBackToBilling() : navigate('/POS/Pos1'))}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer"
          >
            <RiArrowLeftLine className="h-4 w-4" />
            {embedded ? 'Back to Billing' : 'Back to POS'}
          </button>
          <div className="flex overflow-hidden rounded-xl border border-[#EBEBEB] bg-white p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab('NEW')}
              className={`rounded-lg px-3 py-1.5 cursor-pointer ${tab === 'NEW' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}
            >
              Sale Exchange
            </button>
            <button
              type="button"
              onClick={() => setTab('HISTORY')}
              className={`flex items-center gap-1 rounded-lg px-3 py-1.5 cursor-pointer ${tab === 'HISTORY' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}
            >
              <RiHistoryLine className="h-3.5 w-3.5" />
              History
            </button>
          </div>
        </div>
      </div>

      {tab === 'NEW' ? (
        <div className="space-y-4">
          {/* Customer Selector Bar — Invoices load ONLY after selecting a customer */}
          <div ref={customerBoxRef} className="relative rounded-2xl border border-[#3C9F89]/30 bg-white p-3 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="text-xs font-extrabold text-[#143E35] shrink-0">
                Select Customer:
              </div>
              <div className="relative flex-1">
                <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3C9F89]" />
                <input
                  value={customerSearch}
                  onFocus={() => setCustomerDropdownOpen(true)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomerSearch(val);
                    setCustomerDropdownOpen(true);
                    if (selectedCustomer && val !== (selectedCustomer.mobile ? `${selectedCustomer.name} (${selectedCustomer.mobile})` : selectedCustomer.name)) {
                      setSelectedCustomer(null);
                      setSelectedInvoice(null);
                      setSelections({});
                      setLookupResults([]);
                    }
                  }}
                  placeholder="Type at least 2 characters (name, mobile e.g. 7058, or CUST-1)..."
                  className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-8 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                />
                {selectedCustomer && (
                  <button
                    type="button"
                    onClick={() => handleSelectCustomer(null)}
                    title="Clear customer"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <RiCloseLine className="h-4 w-4" />
                  </button>
                )}
                {customerDropdownOpen && (
                  <div className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#EBEBEB] bg-white shadow-xl">
                    {customerLoading ? (
                      <div className="flex items-center justify-center gap-2 px-3 py-3 text-xs text-[#545454]">
                        <RiRefreshLine className="h-3.5 w-3.5 animate-spin text-[#3C9F89]" />
                        Searching customers...
                      </div>
                    ) : customerError ? (
                      <div className="px-3 py-3 text-xs font-semibold text-rose-600">{customerError}</div>
                    ) : customerSearch.trim().length < 2 ? (
                      <div className="px-3 py-3 text-xs text-[#6B7280]">
                        Type at least 2 characters to search customers, or click <strong>Walk-in Customer</strong>.
                      </div>
                    ) : customerOptions.length === 0 ? (
                      <div className="px-3 py-3 text-xs font-semibold text-[#6B7280]">
                        No matching customers found for "{customerSearch.trim()}".
                      </div>
                    ) : (
                      customerOptions.map((c, idx) => (
                        <button
                          key={c.id ?? `INV-${c.name}-${idx}`}
                          type="button"
                          onClick={() => handleSelectCustomer(c)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[#EBF7F4] cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-[#1F2937]">{c.name}</span>
                            {c.code && (
                              <span className="ml-2 rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#475569]">
                                {c.code}
                              </span>
                            )}
                            {c.source === 'INVOICE' && (
                              <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800 border border-amber-200">
                                From Invoice
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 text-[11px] font-semibold text-[#057A70] tabular-nums">
                            {c.mobile || '—'}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleSelectCustomer({ id: null, name: 'Walk-in Customer', mobile: '' })}
                className={`h-9 rounded-xl border px-3 text-xs font-bold shrink-0 cursor-pointer ${
                  selectedCustomer && selectedCustomer.id === null
                    ? 'border-[#3C9F89] bg-[#3C9F89] text-white'
                    : 'border-[#EBEBEB] bg-[#F8FAFC] text-[#374151] hover:bg-[#EBF7F4]'
                }`}
              >
                Walk-in Customer
              </button>
            </div>
            {selectedCustomer && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-[#EBF7F4]/60 px-3 py-1.5 text-[11px]">
                <span className="font-bold text-[#083D31]">Selected Customer:</span>
                <span className="font-extrabold text-[#057A70]">{selectedCustomer.name}</span>
                {selectedCustomer.id !== null && (
                  <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#374151] border border-[#3C9F89]/25">
                    CUST-{selectedCustomer.id}
                  </span>
                )}
                {selectedCustomer.mobile && (
                  <span className="font-semibold text-[#374151] tabular-nums">{selectedCustomer.mobile}</span>
                )}
                {invoiceDetailLoading && (
                  <span className="ml-auto inline-flex items-center gap-1 text-[#057A70] font-semibold">
                    <RiRefreshLine className="h-3 w-3 animate-spin" /> Loading invoice items...
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Mobile / Tablet panel toggle (< 1280px) */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#EBEBEB] bg-white p-1.5 shadow-sm xl:hidden">
            <button
              type="button"
              onClick={() => setMobilePanel('OLD')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                mobilePanel === 'OLD' ? 'bg-[#3C9F89] text-white shadow-sm' : 'text-[#545454] hover:bg-[#F8FAFC]'
              }`}
            >
              <RiExchangeLine className="h-3.5 w-3.5" />
              Old ({summary.selectedLines.length}) · {formatCurrency(summary.returnCredit)}
            </button>
            <button
              type="button"
              onClick={() => setMobilePanel('NEW')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                mobilePanel === 'NEW' ? 'bg-[#057A70] text-white shadow-sm' : 'text-[#545454] hover:bg-[#F8FAFC]'
              }`}
            >
              <RiShoppingBag3Line className="h-3.5 w-3.5" />
              New ({exchangeItems.length}) · {formatCurrency(summary.newTotal)}
            </button>
          </div>

          {/* Two-Part Side-by-Side Workspace */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 items-stretch">
            {/* LEFT PANEL: Old Product (From Invoice) */}
            <section className={`${mobilePanel === 'NEW' ? 'hidden xl:flex' : 'flex'} flex-col overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm`}>
              {/* Panel Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] bg-[#EBF7F4]/70 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3C9F89] text-white">
                    <RiExchangeLine className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-brand text-sm font-extrabold text-[#1F2937]">
                      Old Product (From Invoice)
                    </h2>
                    <p className="text-[11px] font-semibold text-[#545454]">
                      Select items to exchange / return
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-[#3C9F89]/30 bg-white px-3 py-1 text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#545454]">Total (A)</p>
                  <p className="text-sm font-extrabold text-[#057A70]">{formatCurrency(summary.returnCredit)}</p>
                </div>
              </div>

              {/* Invoice & Customer Search + Filters */}
              <div className="border-b border-[#EBEBEB] p-3 space-y-2">
                {!selectedInvoice ? (
                  <>
                    <form onSubmit={handleLookup} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <div className="relative sm:col-span-5">
                        <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                        <input
                          value={lookupQuery}
                          onChange={(e) => {
                            setLookupQuery(e.target.value);
                            setLookupPage(1);
                          }}
                          placeholder="Bill No, Customer Name, Mobile..."
                          className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                        />
                      </div>
                      <input
                        type="date"
                        value={lookupDate}
                        onChange={(e) => {
                          setLookupDate(e.target.value);
                          setLookupPage(1);
                        }}
                        className="h-9 sm:col-span-3 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                      />
                      <select
                        value={lookupEligibility}
                        onChange={(e) => {
                          setLookupEligibility(e.target.value);
                          setLookupPage(1);
                        }}
                        className="h-9 sm:col-span-2 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-2 text-[11px] font-semibold outline-none focus:border-[#3C9F89]"
                      >
                        <option value="ELIGIBLE">Eligible</option>
                        <option value="PARTIALLY_RETURNED">Partial Ret.</option>
                        <option value="ALL">All Bills</option>
                      </select>
                      <button
                        type="submit"
                        disabled={lookupLoading}
                        className="flex h-9 sm:col-span-2 items-center justify-center gap-1 rounded-xl bg-[#3C9F89] px-2 text-xs font-bold text-white hover:bg-[#057A70] disabled:opacity-60 cursor-pointer"
                      >
                        <RiRefreshLine className={`h-3.5 w-3.5 ${lookupLoading ? 'animate-spin' : ''}`} />
                        Refresh
                      </button>
                    </form>

                    {lookupError && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
                        <span>{lookupError}</span>
                        <button type="button" onClick={() => fetchEligibleBills()} className="font-bold underline cursor-pointer">
                          Retry
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/40 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-[#057A70]">{selectedInvoice.invoice_no}</span>
                        <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#242424]">
                          {selectedInvoice.payment_mode}
                        </span>
                        {selectedInvoice.previous_exchanges?.length > 0 && (
                          <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            {selectedInvoice.previous_exchanges.length} previous return/exch.
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] font-semibold text-[#545454]">
                        {selectedInvoice.customer_name} ({selectedInvoice.customer_mobile || '—'}) · {selectedInvoice.invoice_date} · {selectedInvoice.branch_name}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-extrabold text-[#242424]">Bill: {formatCurrency(selectedInvoice.grand_total)}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(null)}
                        className="rounded-lg border border-[#3C9F89]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer"
                      >
                        ← Back to Bills
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Left Panel Table */}
              <div className="flex-1 overflow-x-auto">
                {selectedInvoice ? (
                  <>
                    {summary.selectedLines.length === 0 && (
                      <div className="mx-3 mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800">
                        Select at least one old product below (click a row, check the box, or adjust Exch Qty) to calculate Return Total (A).
                      </div>
                    )}
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase text-[#545454]">
                          <th className="px-2.5 py-2 w-10 text-center">
                            <input
                              type="checkbox"
                              title="Select all eligible items"
                              checked={
                                (selectedInvoice.items || []).some((it: any) => it.returnable_qty > 0) &&
                                (selectedInvoice.items || []).every(
                                  (it: any, i: number) => it.returnable_qty <= 0 || selections[i]?.selected,
                                )
                              }
                              onChange={(e) => {
                                const check = e.target.checked;
                                setSelections((prev) => {
                                  const next = { ...prev };
                                  (selectedInvoice.items || []).forEach((it: any, i: number) => {
                                    if (it.returnable_qty <= 0) return;
                                    const cur = prev[i] || {
                                      selected: false,
                                      qty: 1,
                                      reason: 'Size Issue',
                                      condition: 'SELLABLE' as const,
                                    };
                                    next[i] = { ...cur, selected: check, qty: check ? Math.max(1, cur.qty) : cur.qty };
                                  });
                                  return next;
                                });
                              }}
                              className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                            />
                          </th>
                          <th className="px-2.5 py-2">Product</th>
                          <th className="px-2.5 py-2">Size / Variant</th>
                          <th className="px-2 py-2 text-center">Sold / Left</th>
                          <th className="px-2 py-2 text-center">Exch Qty</th>
                          <th className="px-2 py-2 text-right">Orig. Rate</th>
                          <th className="px-2.5 py-2 text-right">Return Amt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBEBEB]">
                        {(selectedInvoice.items || []).map((it: any, idx: number) => {
                          const sel = selections[idx] || {
                            selected: false,
                            qty: it.returnable_qty > 0 ? 1 : 0,
                            reason: 'Size Issue',
                            condition: 'SELLABLE' as const,
                          };
                          const disabled = it.returnable_qty <= 0;
                          const effectiveQty = Math.min(Math.max(1, sel.qty || 1), Math.max(0, it.returnable_qty));
                          const rowTotal = sel.selected ? Number(it.per_unit_net || 0) * effectiveQty : 0;
                          const toggleRow = () => {
                            if (disabled) return;
                            setSelections((prev) => ({
                              ...prev,
                              [idx]: {
                                ...sel,
                                selected: !sel.selected,
                                qty: !sel.selected ? Math.max(1, sel.qty || 1) : sel.qty,
                              },
                            }));
                          };
                          return (
                            <tr
                              key={idx}
                              onClick={toggleRow}
                              className={`transition-colors ${
                                sel.selected
                                  ? 'bg-[#EBF7F4]/55 border-l-4 border-l-[#3C9F89]'
                                  : disabled
                                    ? 'opacity-50'
                                    : 'hover:bg-[#F8FAFC] cursor-pointer'
                              }`}
                            >
                              <td className="px-2.5 py-2 text-center align-top" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  disabled={disabled}
                                  checked={sel.selected}
                                  onChange={toggleRow}
                                  className="mt-1 h-4 w-4 accent-[#3C9F89] cursor-pointer"
                                />
                              </td>
                              <td className="px-2.5 py-2 align-top">
                                <p className="font-bold text-[#242424]">{it.product_name}</p>
                                <p className="font-mono text-[10px] text-[#057A70]">{it.item_code}</p>
                                {sel.selected && (
                                  <div className="mt-1.5 flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
                                    <select
                                      value={sel.reason}
                                      onChange={(e) =>
                                        setSelections((prev) => ({
                                          ...prev,
                                          [idx]: { ...sel, reason: e.target.value },
                                        }))
                                      }
                                      className="h-6 rounded-md border border-[#EBEBEB] bg-white px-1.5 text-[10px] font-semibold"
                                    >
                                      {RETURN_REASONS.map((r) => (
                                        <option key={r} value={r}>{r}</option>
                                      ))}
                                    </select>
                                    <select
                                      value={sel.condition}
                                      onChange={(e) =>
                                        setSelections((prev) => ({
                                          ...prev,
                                          [idx]: { ...sel, condition: e.target.value as 'SELLABLE' | 'DAMAGED' },
                                        }))
                                      }
                                      className={`h-6 rounded-md border px-1.5 text-[10px] font-bold ${
                                        sel.condition === 'DAMAGED'
                                          ? 'border-red-200 bg-red-50 text-red-700'
                                          : 'border-[#3C9F89]/30 bg-[#EBF7F4] text-[#057A70]'
                                      }`}
                                    >
                                      <option value="SELLABLE">Restockable</option>
                                      <option value="DAMAGED">Damaged</option>
                                    </select>
                                  </div>
                                )}
                              </td>
                              <td className="px-2.5 py-2 align-top font-semibold text-[#545454]">
                                {it.size_name} / {it.color_name}
                              </td>
                              <td className="px-2 py-2 align-top text-center font-bold">
                                <span>{it.purchased_qty}</span>
                                <span className="text-[#9CA3AF]"> / </span>
                                <span className={disabled ? 'text-[#A7144C]' : 'text-[#057A70]'}>{it.returnable_qty}</span>
                                {it.returned_qty > 0 && (
                                  <p className="text-[9px] font-semibold text-[#A7144C]">{it.returned_qty} prev ret.</p>
                                )}
                              </td>
                              <td className="px-2 py-2 align-top text-center" onClick={(e) => e.stopPropagation()}>
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() =>
                                      setSelections((prev) => ({
                                        ...prev,
                                        [idx]: {
                                          ...sel,
                                          selected: true,
                                          qty: Math.max(1, (sel.qty || 1) - 1),
                                        },
                                      }))
                                    }
                                    className="flex h-6 w-6 items-center justify-center rounded-md border border-[#EBEBEB] bg-white hover:bg-[#EBF7F4] disabled:opacity-40 cursor-pointer"
                                  >
                                    <RiSubtractLine className="h-3 w-3" />
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    max={it.returnable_qty}
                                    disabled={disabled}
                                    value={sel.qty}
                                    onChange={(e) => {
                                      const nextQty = Math.max(1, Math.min(it.returnable_qty, Number(e.target.value) || 1));
                                      setSelections((prev) => ({
                                        ...prev,
                                        [idx]: { ...sel, selected: true, qty: nextQty },
                                      }));
                                    }}
                                    className="h-6 w-11 rounded-md border border-[#EBEBEB] bg-white px-1 text-center text-xs font-extrabold disabled:bg-[#F3F4F6]"
                                  />
                                  <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() =>
                                      setSelections((prev) => ({
                                        ...prev,
                                        [idx]: {
                                          ...sel,
                                          selected: true,
                                          qty: Math.min(it.returnable_qty, (sel.qty || 0) + 1),
                                        },
                                      }))
                                    }
                                    className="flex h-6 w-6 items-center justify-center rounded-md border border-[#EBEBEB] bg-white hover:bg-[#EBF7F4] disabled:opacity-40 cursor-pointer"
                                  >
                                    <RiAddLine className="h-3 w-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="px-2 py-2 align-top text-right font-semibold text-[#545454]">
                                {formatCurrency(it.per_unit_net)}
                              </td>
                              <td className="px-2.5 py-2 align-top text-right font-extrabold text-[#057A70]">
                                {formatCurrency(rowTotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </>
                ) : lookupLoading ? (
                  <div className="p-4 space-y-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-11 animate-pulse rounded-xl bg-[#F1F5F9]" />
                    ))}
                  </div>
                ) : lookupResults.length > 0 ? (
                  <div className="flex flex-col">
                    <table className="w-full min-w-[560px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase text-[#545454]">
                          <th className="px-3 py-2">Bill No.</th>
                          <th className="px-2 py-2">Date</th>
                          <th className="px-2 py-2">Customer</th>
                          <th className="px-2 py-2 text-right">Amount</th>
                          <th className="px-2 py-2 text-center">Status</th>
                          <th className="px-3 py-2 text-right">Select</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBEBEB]">
                        {lookupResults.map((inv) => (
                          <tr key={inv.id} className="hover:bg-[#EBF7F4]/40 transition-colors">
                            <td className="px-3 py-2 font-mono font-extrabold text-[#057A70] whitespace-nowrap">
                              {inv.invoice_no}
                            </td>
                            <td className="px-2 py-2 text-[11px] font-semibold text-[#545454] whitespace-nowrap">
                              {inv.invoice_date}
                            </td>
                            <td className="px-2 py-2">
                              <p className="font-bold text-[#242424] truncate max-w-[140px]">{inv.customer_name}</p>
                              <p className="text-[10px] text-[#6B7280] tabular-nums">{inv.customer_mobile || 'Walk-in'}</p>
                            </td>
                            <td className="px-2 py-2 text-right font-extrabold tabular-nums text-[#242424]">
                              {formatCurrency(inv.grand_total)}
                            </td>
                            <td className="px-2 py-2 text-center">
                              <span
                                className={`inline-block rounded-md px-1.5 py-0.5 text-[9.5px] font-bold ${
                                  inv.eligibility_status === 'PARTIALLY_RETURNED'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : inv.eligibility_status === 'FULLY_RETURNED'
                                      ? 'bg-red-50 text-red-700 border border-red-200'
                                      : 'bg-[#EBF7F4] text-[#057A70]'
                                }`}
                              >
                                {inv.eligibility_status === 'PARTIALLY_RETURNED'
                                  ? `Partial (${inv.total_remaining_qty} left)`
                                  : inv.eligibility_status === 'FULLY_RETURNED'
                                    ? 'Returned'
                                    : `Eligible (${inv.total_remaining_qty})`}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                disabled={inv.total_remaining_qty <= 0}
                                onClick={() => selectInvoice(inv)}
                                className="rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#057A70] disabled:opacity-40 cursor-pointer"
                              >
                                Select
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-[11px] font-semibold text-[#545454]">
                      <span>
                        {lookupTotal} bill(s) · Page {lookupPage} of {lookupTotalPages}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={lookupLimit}
                          onChange={(e) => {
                            setLookupLimit(Number(e.target.value));
                            setLookupPage(1);
                          }}
                          className="h-6 rounded-md border border-[#EBEBEB] bg-white px-1.5 text-[10px] font-bold"
                        >
                          <option value={10}>10</option>
                          <option value={20}>20</option>
                          <option value={50}>50</option>
                        </select>
                        <button
                          type="button"
                          disabled={lookupPage <= 1}
                          onClick={() => setLookupPage((p) => p - 1)}
                          className="rounded-md border border-[#EBEBEB] bg-white px-2 py-0.5 text-[10px] font-bold disabled:opacity-40 cursor-pointer"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={lookupPage >= lookupTotalPages}
                          onClick={() => setLookupPage((p) => p + 1)}
                          className="rounded-md border border-[#EBEBEB] bg-white px-2 py-0.5 text-[10px] font-bold disabled:opacity-40 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </div>
                ) : !selectedCustomer ? (
                  <div className="flex h-full min-h-[220px] flex-col items-center justify-center p-6 text-center">
                    <RiSearchLine className="h-8 w-8 text-[#3C9F89]/60" />
                    <p className="mt-2 text-xs font-extrabold text-[#143E35]">
                      Please select a customer to view invoices.
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#6B7280]">
                      Use the customer selector above to search by name, mobile number, or choose Walk-in Customer.
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[200px] flex-col items-center justify-center p-6 text-center">
                    <RiSearchLine className="h-8 w-8 text-[#CBD5E1]" />
                    <p className="mt-2 text-xs font-bold text-[#545454]">
                      No eligible invoices found for this customer.
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#9CA3AF]">
                      Try selecting another customer or adjusting the date / eligibility filter.
                    </p>
                  </div>
                )}
              </div>

              {/* Left Panel Footer */}
              <div className="flex items-center justify-between border-t border-[#EBEBEB] bg-[#F8FAFC] px-4 py-2.5 text-xs">
                <span className="font-bold text-[#545454]">
                  Selected Items: <strong className="text-[#242424]">{summary.selectedLines.length}</strong> ({summary.returnQtyTotal} qty)
                </span>
                <span className="font-extrabold text-[#057A70]">
                  Total (A): {formatCurrency(summary.returnCredit)}
                </span>
              </div>
            </section>

            {/* RIGHT PANEL: New Product (Add for Exchange) */}
            <section className={`${mobilePanel === 'OLD' ? 'hidden xl:flex' : 'flex'} flex-col overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm`}>
              {/* Panel Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] bg-[#F8FAFC] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#057A70] text-white">
                    <RiShoppingBag3Line className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-brand text-sm font-extrabold text-[#1F2937]">
                      New Product (Add for Exchange)
                    </h2>
                    <p className="text-[11px] font-semibold text-[#545454]">
                      Search by name, SKU, or scan barcode
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-[#057A70]/25 bg-white px-3 py-1 text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#545454]">Total (B)</p>
                  <p className="text-sm font-extrabold text-[#242424]">{formatCurrency(summary.newTotal)}</p>
                </div>
              </div>

              {/* Product / Barcode Search */}
              <div className="border-b border-[#EBEBEB] p-3.5">
                <div className="relative">
                  <RiBarcodeLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#057A70]" />
                  <input
                    value={variantQuery}
                    onChange={(e) => setVariantQuery(e.target.value)}
                    onKeyDown={handleVariantSearchKeyDown}
                    placeholder="Scan barcode or search product name / SKU..."
                    className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-8 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                  {variantLoading && (
                    <RiRefreshLine className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#3C9F89]" />
                  )}
                  {variantResults.length > 0 && (
                    <div className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#EBEBEB] bg-white shadow-xl">
                      {variantResults.map((v) => {
                        const branchQty = Number(v.branch_stock ?? v.available_stock ?? v.stock_qty ?? 0);
                        const oos = branchQty <= 0;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            disabled={oos}
                            onClick={() => addExchangeVariant(v)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[#EBF7F4] disabled:opacity-50 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#242424]">{v.product_name}</p>
                              <p className="font-mono text-[10px] text-[#057A70]">
                                {v.item_code} · {v.size_name || 'Free'} / {v.color_name || 'Default'} ·{' '}
                                <span className={oos ? 'text-[#A7144C] font-bold' : ''}>
                                  Branch Stock: {branchQty}
                                </span>
                              </p>
                            </div>
                            <span className="shrink-0 font-extrabold text-[#242424]">
                              {formatCurrency(v.selling_price ?? v.mrp)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Panel Table */}
              <div className="flex-1 overflow-x-auto">
                {exchangeItems.length > 0 ? (
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase text-[#545454]">
                        <th className="px-3 py-2">Product</th>
                        <th className="px-2.5 py-2">Size / Variant</th>
                        <th className="px-2 py-2 text-center">Quantity</th>
                        <th className="px-2 py-2 text-right">Rate</th>
                        <th className="px-2.5 py-2 text-right">Amount</th>
                        <th className="px-2 py-2 text-center w-12">Act</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EBEBEB]">
                      {exchangeItems.map((ex) => (
                        <tr key={ex.variant_id} className="hover:bg-[#F8FAFC]">
                          <td className="px-3 py-2.5">
                            <p className="font-bold text-[#242424]">{ex.product_name}</p>
                            <p className="font-mono text-[10px] text-[#057A70]">
                              {ex.item_code} · Avail: {ex.stock_qty}
                            </p>
                          </td>
                          <td className="px-2.5 py-2.5 font-semibold text-[#545454]">
                            {ex.size_name} / {ex.color_name}
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setExchangeItems((prev) =>
                                    prev.map((x) =>
                                      x.variant_id === ex.variant_id ? { ...x, qty: Math.max(1, x.qty - 1) } : x,
                                    ),
                                  )
                                }
                                className="flex h-6 w-6 items-center justify-center rounded-md border border-[#EBEBEB] bg-white hover:bg-[#EBF7F4] cursor-pointer"
                              >
                                <RiSubtractLine className="h-3 w-3" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={ex.stock_qty}
                                value={ex.qty}
                                onChange={(e) => {
                                  const next = Math.max(1, Math.min(ex.stock_qty, Number(e.target.value) || 1));
                                  setExchangeItems((prev) =>
                                    prev.map((x) => (x.variant_id === ex.variant_id ? { ...x, qty: next } : x)),
                                  );
                                }}
                                className="h-6 w-10 rounded-md border border-[#EBEBEB] text-center text-xs font-extrabold"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setExchangeItems((prev) =>
                                    prev.map((x) =>
                                      x.variant_id === ex.variant_id
                                        ? { ...x, qty: Math.min(x.stock_qty, x.qty + 1) }
                                        : x,
                                    ),
                                  )
                                }
                                className="flex h-6 w-6 items-center justify-center rounded-md border border-[#EBEBEB] bg-white hover:bg-[#EBF7F4] cursor-pointer"
                              >
                                <RiAddLine className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-right font-semibold text-[#545454]">
                            {formatCurrency(ex.unit_price)}
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-extrabold text-[#242424]">
                            {formatCurrency(ex.unit_price * ex.qty)}
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setExchangeItems((prev) => prev.filter((x) => x.variant_id !== ex.variant_id))
                              }
                              title="Remove item"
                              className="rounded-lg p-1.5 text-[#A7144C] hover:bg-[#FFF2F6] cursor-pointer"
                            >
                              <RiDeleteBinLine className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex h-full min-h-[220px] flex-col items-center justify-center p-6 text-center">
                    <RiShoppingBag3Line className="h-8 w-8 text-[#CBD5E1]" />
                    <p className="mt-2 text-xs font-bold text-[#545454]">No replacement items added yet</p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#9CA3AF]">
                      Leave empty for a return-only transaction, or scan/search new products above.
                    </p>
                  </div>
                )}
              </div>

              {/* Right Panel Footer */}
              <div className="flex items-center justify-between border-t border-[#EBEBEB] bg-[#F8FAFC] px-4 py-2.5 text-xs">
                <span className="font-bold text-[#545454]">
                  New Items: <strong className="text-[#242424]">{exchangeItems.length}</strong> ({summary.newQtyTotal} qty)
                </span>
                <span className="font-extrabold text-[#242424]">
                  Total (B): {formatCurrency(summary.newTotal)}
                </span>
              </div>
            </section>
          </div>

          {/* BOTTOM SETTLEMENT BAR */}
          <section className="rounded-2xl border border-[#3C9F89]/35 bg-white p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
              {/* Totals A / B / Net Difference */}
              <div className="grid grid-cols-3 gap-2.5 lg:col-span-5">
                <div className="rounded-xl bg-[#EBF7F4]/60 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase text-[#545454]">Return Total (A)</p>
                  <p className="text-sm sm:text-base font-extrabold text-[#057A70]">
                    {formatCurrency(summary.returnCredit)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                  <p className="text-[10px] font-bold uppercase text-[#545454]">New Total (B)</p>
                  <p className="text-sm sm:text-base font-extrabold text-[#242424]">
                    {formatCurrency(summary.newTotal)}
                  </p>
                </div>
                <div
                  className={`rounded-xl px-3 py-2 ${
                    summary.diff > 0
                      ? 'bg-amber-50 border border-amber-200'
                      : summary.diff < 0
                        ? 'bg-[#EBF7F4] border border-[#3C9F89]/40'
                        : 'bg-[#F8FAFC] border border-[#EBEBEB]'
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase text-[#545454]">
                    {summary.diff > 0 ? 'Payable (B−A)' : summary.diff < 0 ? 'Refund (A−B)' : 'Net Diff'}
                  </p>
                  <p
                    className={`text-sm sm:text-base font-extrabold ${
                      summary.diff > 0 ? 'text-amber-900' : 'text-[#057A70]'
                    }`}
                  >
                    {formatCurrency(Math.abs(summary.diff))}
                  </p>
                </div>
              </div>

              {/* Payment / Refund Method + Notes */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-4">
                {summary.additionalPay > 0 ? (
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as any)}
                    className="h-10 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900"
                  >
                    <option value="CASH">Collect Cash</option>
                    <option value="UPI">Collect UPI</option>
                    <option value="CARD">Collect Card</option>
                    <option value="MULTIPLE">Multiple Payment</option>
                  </select>
                ) : summary.refundAmount > 0 ? (
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value as any)}
                    className="h-10 rounded-xl border border-[#3C9F89]/40 bg-[#EBF7F4] px-3 text-xs font-bold text-[#057A70]"
                  >
                    <option value="CASH">Refund Cash</option>
                    <option value="UPI">Refund UPI</option>
                    <option value="CARD">Refund Card</option>
                    {selectedInvoice?.customer_id && <option value="STORE_CREDIT">Issue Store Credit</option>}
                  </select>
                ) : (
                  <div className="flex h-10 items-center justify-center rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-bold text-[#057A70]">
                    Even Exchange — ₹0.00
                  </div>
                )}

                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Exchange remarks (optional)..."
                  className="h-10 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                />
              </div>

              {/* Complete Button */}
              <div className="lg:col-span-3">
                <button
                  type="button"
                  disabled={submitting || !selectedInvoice || summary.selectedLines.length === 0}
                  onClick={handleSubmitExchange}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <RiRefreshLine className="h-4 w-4 animate-spin" />
                  ) : (
                    <RiExchangeLine className="h-4 w-4" />
                  )}
                  {exchangeItems.length > 0 ? 'Complete Sale Exchange' : 'Complete Return'}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* History Tab */
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              value={historySearch}
              onChange={(e) => {
                setHistorySearch(e.target.value);
                setHistoryPage(1);
              }}
              placeholder="Search Return ID, Exchange No, Invoice..."
              className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
            />
            <select
              value={historyBranch}
              onChange={(e) => {
                setHistoryBranch(e.target.value);
                setHistoryPage(1);
              }}
              className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={historyStatus}
              onChange={(e) => {
                setHistoryStatus(e.target.value);
                setHistoryPage(1);
              }}
              className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
            >
              <option value="ALL">All Statuses</option>
              <option value="RETURNED">Returned</option>
              <option value="EXCHANGED">Exchanged</option>
              <option value="REFUND_PENDING">Refund Pending</option>
              <option value="REFUNDED">Refunded</option>
            </select>
            <input
              type="date"
              value={historyFrom}
              onChange={(e) => {
                setHistoryFrom(e.target.value);
                setHistoryPage(1);
              }}
              className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
            />
            <input
              type="date"
              value={historyTo}
              onChange={(e) => {
                setHistoryTo(e.target.value);
                setHistoryPage(1);
              }}
              className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EBEBEB] text-[11px] font-extrabold uppercase text-[#545454]">
                  <th className="py-2.5 pr-3">Exchange / Return ID</th>
                  <th className="py-2.5 px-3">Original Invoice</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-right">Return (A)</th>
                  <th className="py-2.5 px-3 text-right">New (B)</th>
                  <th className="py-2.5 px-3 text-right">Refund</th>
                  <th className="py-2.5 px-3 text-right">Add. Pay</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {historyLoading ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-[#545454]">
                      Loading history...
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-[#545454]">
                      No returns or exchanges recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((ex) => (
                    <tr key={ex.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-3 font-mono font-extrabold text-[#057A70]">
                        {ex.exchange_no || ex.return_id}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold">{ex.invoice_no}</td>
                      <td className="py-3 px-3 font-bold text-[#242424]">{ex.customer_name}</td>
                      <td className="py-3 px-3 font-semibold text-[#545454]">{ex.exchange_date}</td>
                      <td className="py-3 px-3 text-right font-semibold">{formatCurrency(ex.return_amount || 0)}</td>
                      <td className="py-3 px-3 text-right font-semibold">{formatCurrency(ex.new_amount || 0)}</td>
                      <td className="py-3 px-3 text-right font-bold text-[#057A70]">
                        {formatCurrency(ex.refund_amount || 0)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold">
                        {formatCurrency(ex.additional_payment || 0)}
                      </td>
                      <td className="py-3 px-3">
                        <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold text-[#057A70]">
                          {ex.refund_status && ex.refund_status !== 'NOT_APPLICABLE' ? ex.refund_status : ex.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setReceiptItem(ex)}
                            title="View / Print Receipt"
                            className="rounded-lg p-1.5 hover:bg-[#EBF7F4] text-[#057A70] cursor-pointer"
                          >
                            <RiEyeLine className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadSummary(ex)}
                            title="Download Summary"
                            className="rounded-lg p-1.5 hover:bg-[#EBF7F4] text-[#545454] cursor-pointer"
                          >
                            <RiDownload2Line className="h-3.5 w-3.5" />
                          </button>
                          {Number(ex.refund_amount || 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setRefundTarget(ex);
                                setRefundStatusInput(ex.refund_status || 'REFUNDED');
                              }}
                              title="Track Refund"
                              className="rounded-lg px-2 py-1 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 cursor-pointer"
                            >
                              Refund
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <div className="mt-3 flex items-center justify-between border-t border-[#EBEBEB] pt-3 text-xs font-semibold text-[#545454]">
              <span>
                Page {historyPage} of {historyTotalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={historyPage <= 1}
                  onClick={() => setHistoryPage((p) => p - 1)}
                  className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={historyPage >= historyTotalPages}
                  onClick={() => setHistoryPage((p) => p + 1)}
                  className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt / Details Modal */}
      {receiptItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setReceiptItem(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl text-xs space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <div>
                <h3 className="font-brand text-base font-extrabold text-[#242424]">
                  Sale Exchange Receipt
                </h3>
                <p className="font-mono text-[11px] font-bold text-[#057A70]">
                  {receiptItem.exchange_no} · {receiptItem.return_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptItem(null)}
                className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-[#6B7280]">Original Bill:</span>{' '}
                <strong className="font-mono">{receiptItem.invoice_no}</strong>
              </div>
              <div>
                <span className="text-[#6B7280]">Date:</span>{' '}
                <strong>{receiptItem.exchange_date}</strong>
              </div>
              <div>
                <span className="text-[#6B7280]">Customer:</span>{' '}
                <strong>{receiptItem.customer_name}</strong>
              </div>
              <div>
                <span className="text-[#6B7280]">Branch:</span>{' '}
                <strong>{receiptItem.branch_name || '—'}</strong>
              </div>
            </div>
            <div className="space-y-1 border-t border-[#EBEBEB] pt-2">
              <p className="font-extrabold text-[#A7144C]">Old / Returned Items (A)</p>
              {(receiptItem.returned_items || []).map((r: any, i: number) => (
                <div key={i} className="flex justify-between gap-2">
                  <span>
                    {r.product_name} × {r.return_qty} ({r.condition})
                  </span>
                  <span className="font-bold">{formatCurrency(r.net_amount)}</span>
                </div>
              ))}
            </div>
            {(receiptItem.exchange_items || []).length > 0 && (
              <div className="space-y-1 border-t border-[#EBEBEB] pt-2">
                <p className="font-extrabold text-[#057A70]">New / Exchange Items (B)</p>
                {receiptItem.exchange_items.map((e: any, i: number) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span>
                      {e.product_name} × {e.qty}
                    </span>
                    <span className="font-bold">{formatCurrency(e.net_amount)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-1 border-t border-[#EBEBEB] pt-2 font-bold">
              <div className="flex justify-between">
                <span>Total (A) Return Value</span>
                <span>{formatCurrency(receiptItem.return_amount || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span>Total (B) New Value</span>
                <span>{formatCurrency(receiptItem.new_amount || 0)}</span>
              </div>
              <div className="flex justify-between border-t border-[#EBEBEB] pt-1">
                <span>Net Difference (B − A)</span>
                <span>
                  {formatCurrency(
                    Number(
                      receiptItem.net_difference ??
                        Number(receiptItem.new_amount || 0) - Number(receiptItem.return_amount || 0),
                    ),
                  )}
                </span>
              </div>
              <div className="flex justify-between text-[#057A70]">
                <span>Refund Amount {receiptItem.refund_method ? `(${receiptItem.refund_method})` : ''}</span>
                <span>{formatCurrency(receiptItem.refund_amount || 0)}</span>
              </div>
              <div className="flex justify-between text-amber-800">
                <span>Additional Paid {receiptItem.payment_mode ? `(${receiptItem.payment_mode})` : ''}</span>
                <span>{formatCurrency(receiptItem.additional_payment || 0)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => downloadSummary(receiptItem)}
                className="flex items-center gap-1 rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold cursor-pointer"
              >
                <RiDownload2Line className="h-3.5 w-3.5" />
                Download
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1 rounded-xl bg-[#3C9F89] px-4 py-2 font-bold text-white cursor-pointer"
              >
                <RiPrinterLine className="h-3.5 w-3.5" />
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refund Tracking Modal */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setRefundTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-brand text-base font-extrabold">Update Refund Status</h3>
            <p className="font-semibold text-[#545454]">
              {refundTarget.return_id} · Refund:{' '}
              <strong>{formatCurrency(refundTarget.refund_amount || 0)}</strong>
            </p>
            <select
              value={refundStatusInput}
              onChange={(e) => setRefundStatusInput(e.target.value)}
              className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold"
            >
              <option value="REFUND_PENDING">Refund Pending</option>
              <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
              <option value="REFUNDED">Refunded</option>
            </select>
            <input
              value={refundRefInput}
              onChange={(e) => setRefundRefInput(e.target.value)}
              placeholder="Transaction / UTR Reference (optional)"
              className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="rounded-xl border border-[#EBEBEB] px-3 py-1.5 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdateRefund}
                className="rounded-xl bg-[#3C9F89] px-4 py-1.5 font-bold text-white cursor-pointer"
              >
                Save Status
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
