import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RiAddLine,
  RiArrowGoBackLine,
  RiBarcodeLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiSubtractLine,
  RiUser3Line,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';
import { inventoryApi } from '@/features/inventory/api';
import { posApi } from '@/features/pos/api';

interface ReturnRow {
  variant_id: number;
  selected: boolean;
  product_name: string;
  item_code: string;
  barcode: string;
  image_url: string | null;
  size_name: string;
  color_name: string;
  sold_qty: number;
  returned_qty: number;
  returnable_qty: number;
  return_qty: number;
  rate: number;
  tax_rate: number;
  condition: 'GOOD_RESTOCKABLE' | 'DAMAGED_NON_RESTOCKABLE';
}

interface CustomerOption {
  id: number | null;
  name: string;
  mobile: string;
}

const DEFAULT_REASONS = [
  'Size Issue',
  'Defective Product',
  'Wrong Product',
  'Customer Changed Mind',
  'Quality Issue',
  'Damaged Product',
  'Other',
];

const WALK_IN_CUSTOMER: CustomerOption = {
  id: null,
  name: 'Walk-in Customer',
  mobile: '',
};

const todayInput = () => new Date().toISOString().slice(0, 10);

export interface DirectProductReturnModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (returnRecord: any) => void;
}

export const DirectProductReturnModal: React.FC<DirectProductReturnModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const { activeBranchId, branches, user } = useAuth();
  const { showToast } = useToast();

  // Customer state
  const [customers, setCustomers] = useState<CustomerOption[]>([WALK_IN_CUSTOMER]);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption>(WALK_IN_CUSTOMER);
  const [customerMobile, setCustomerMobile] = useState('');
  const [returnDate, setReturnDate] = useState(todayInput);

  // Original invoice selector state
  const [customerInvoices, setCustomerInvoices] = useState<any[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [selectedInvoiceNo, setSelectedInvoiceNo] = useState<string>('');
  const [invoiceItemsLoading, setInvoiceItemsLoading] = useState(false);

  // Return reasons master
  const [reasons, setReasons] = useState<string[]>(DEFAULT_REASONS);
  const [returnReason, setReturnReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [refundMethod, setRefundMethod] = useState<'CASH' | 'ORIGINAL_PAYMENT' | 'STORE_CREDIT'>('CASH');
  const [deductionInput, setDeductionInput] = useState('0');

  // Product search & rows
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [rows, setRows] = useState<ReturnRow[]>([]);

  // Submission & receipt state
  const [submitting, setSubmitting] = useState(false);
  const [completedRecord, setCompletedRecord] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const submitKeyRef = useRef<string>('');

  const activeBranchName = useMemo(() => {
    const found = (branches || []).find((b) => Number(b.id) === Number(activeBranchId));
    return found?.name || (user as any)?.branchName || 'Store Branch';
  }, [branches, activeBranchId, user]);

  const resetForm = useCallback(() => {
    setSelectedCustomer(WALK_IN_CUSTOMER);
    setCustomerMobile('');
    setCustomerInvoices([]);
    setSelectedInvoiceId('');
    setSelectedInvoiceNo('');
    setReturnDate(todayInput());
    setSearchQuery('');
    setSearchResults([]);
    setRows([]);
    setReturnReason('');
    setRemarks('');
    setRefundMethod('CASH');
    setDeductionInput('0');
    setCompletedRecord(null);
    setErrorMsg(null);
    submitKeyRef.current = `dret-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }, []);

  // Load real customers (via POS-permissioned API) & return reasons when modal opens
  const loadMasters = useCallback(async () => {
    const [custRes, reasonRes] = await Promise.allSettled([
      posApi.searchPosCustomers('aa', 1).catch(() => ({ items: [] })),
      posApi.getReturnReasons(),
    ]);
    if (reasonRes.status === 'fulfilled' && Array.isArray(reasonRes.value?.items) && reasonRes.value.items.length > 0) {
      setReasons(reasonRes.value.items);
    }
    // Load full customer list using existing POS-safe contacts fallback
    try {
      const { apiRequest } = await import('@/shared/api/client');
      const res = await apiRequest<{ items?: any[] }>('/contacts/customers?limit=100');
      if (Array.isArray(res?.items)) {
        const mapped: CustomerOption[] = res.items.map((c: any) => ({
          id: Number(c.id),
          name: String(c.name || 'Customer'),
          mobile: String(c.mobile || ''),
        }));
        setCustomers([WALK_IN_CUSTOMER, ...mapped]);
      }
    } catch {
      void custRes;
      setCustomers([WALK_IN_CUSTOMER]);
    }
  }, []);

  // Load original invoice products into the Return table using the canonical invoice detail API
  const loadInvoiceItems = useCallback(async (invoiceId: number) => {
    if (!invoiceId) {
      setRows([]);
      setSelectedInvoiceNo('');
      return;
    }
    setInvoiceItemsLoading(true);
    setErrorMsg(null);
    try {
      const res = await posApi.getExchangeInvoice(invoiceId);
      const inv = res?.item;
      if (!inv) {
        setRows([]);
        return;
      }
      setSelectedInvoiceNo(String(inv.invoice_no || ''));
      const mapped: ReturnRow[] = (inv.items || []).map((it: any, idx: number) => {
        const sold = Math.max(0, Number(it.purchased_qty || 0));
        const returned = Math.max(0, Number(it.returned_qty || 0));
        const returnable = Math.max(0, Number(it.returnable_qty ?? sold - returned));
        return {
          variant_id: Number(it.variant_id || -(idx + 1)),
          selected: false,
          product_name: String(it.product_name || 'Product'),
          item_code: String(it.item_code || ''),
          barcode: String(it.barcode || ''),
          image_url: it.image_url || null,
          size_name: String(it.size_name || '—'),
          color_name: String(it.color_name || '—'),
          sold_qty: sold,
          returned_qty: returned,
          returnable_qty: returnable,
          return_qty: returnable > 0 ? 1 : 0,
          rate: Number(it.per_unit_net ?? it.unit_price ?? 0),
          tax_rate: Number(it.tax_rate || 0),
          condition: 'GOOD_RESTOCKABLE',
        };
      });
      setRows(mapped);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load original invoice products.');
      setRows([]);
    } finally {
      setInvoiceItemsLoading(false);
    }
  }, []);

  // Automatically fetch eligible invoices whenever the selected customer changes
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setInvoicesLoading(true);
    setSelectedInvoiceId('');
    setSelectedInvoiceNo('');
    setRows([]);
    posApi
      .listEligibleExchangeBills({
        eligibility: 'ELIGIBLE',
        limit: 50,
        ...(selectedCustomer.id !== null
          ? { customer_id: selectedCustomer.id }
          : { walk_in: 'true' }),
        ...(activeBranchId ? { branch_id: activeBranchId } : {}),
      })
      .then((res) => {
        if (cancelled) return;
        const list = res.items || [];
        setCustomerInvoices(list);
        if (list.length === 1 && list[0]?.id) {
          setSelectedInvoiceId(String(list[0].id));
          void loadInvoiceItems(Number(list[0].id));
        }
      })
      .catch(() => {
        if (!cancelled) setCustomerInvoices([]);
      })
      .finally(() => {
        if (!cancelled) setInvoicesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, selectedCustomer, activeBranchId, loadInvoiceItems]);

  useEffect(() => {
    if (!open) return;
    resetForm();
    void loadMasters();
  }, [open, resetForm, loadMasters]);

  // Escape key closes modal unless processing
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  // Debounced product search (barcode / name / SKU)
  useEffect(() => {
    if (!open) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    const timer = setTimeout(() => {
      inventoryApi
        .listVariants(q, { branchId: activeBranchId || null, activeOnly: true })
        .then((res) => {
          if (!cancelled) setSearchResults(res.items || []);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, searchQuery, activeBranchId]);

  // Totals
  const totals = useMemo(() => {
    const selectedRows = rows.filter((r) => r.selected && r.return_qty > 0);
    const totalReturn = selectedRows.reduce((sum, r) => sum + r.rate * r.return_qty, 0);
    const rawDed = Math.max(0, Number(deductionInput) || 0);
    const deduction = Math.min(totalReturn, rawDed);
    const refundAmount = Math.max(0, Number((totalReturn - deduction).toFixed(2)));
    return {
      selectedRows,
      totalQty: selectedRows.reduce((sum, r) => sum + r.return_qty, 0),
      totalReturn: Number(totalReturn.toFixed(2)),
      deduction: Number(deduction.toFixed(2)),
      refundAmount,
    };
  }, [rows, deductionInput]);

  if (!open) return null;

  const addProduct = (v: any) => {
    const vid = Number(v.id);
    if (!vid) return;
    if (rows.some((r) => r.variant_id === vid)) {
      showToast(`${v.product_name} (${v.item_code}) is already added.`, 'error');
      setSearchQuery('');
      setSearchResults([]);
      return;
    }
    const branchStock = Number(v.branch_stock ?? v.available_stock ?? v.stock_qty ?? 0);
    setRows((prev) => [
      ...prev,
      {
        variant_id: vid,
        selected: true,
        product_name: String(v.product_name || 'Product'),
        item_code: String(v.item_code || ''),
        barcode: String(v.barcode || ''),
        image_url: v.image_url || v.imageUrl || null,
        size_name: String(v.size_name || '—'),
        color_name: String(v.color_name || '—'),
        sold_qty: Math.max(1, branchStock || 1),
        returned_qty: 0,
        returnable_qty: 999,
        return_qty: 1,
        rate: Number(v.selling_price ?? v.mrp ?? 0),
        tax_rate: Number(v.tax_rate || 0),
        condition: 'GOOD_RESTOCKABLE',
      },
    ]);
    setSearchQuery('');
    setSearchResults([]);
    setErrorMsg(null);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const exact = searchResults.find(
      (v) =>
        String(v.barcode || '').toLowerCase() === q ||
        String(v.item_code || '').toLowerCase() === q ||
        String(v.sku || '').toLowerCase() === q,
    );
    if (exact) addProduct(exact);
    else if (searchResults.length === 1) addProduct(searchResults[0]);
  };

  const updateRowQty = (variantId: number, qty: number) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.variant_id !== variantId) return r;
        const maxQty = r.returnable_qty > 0 ? r.returnable_qty : 0;
        const safe = Math.max(0, Math.min(maxQty, Math.floor(qty || 0)));
        return { ...r, return_qty: safe, selected: safe > 0 };
      }),
    );
  };

  const toggleRow = (variantId: number) => {
    setRows((prev) =>
      prev.map((r) =>
        r.variant_id === variantId
          ? { ...r, selected: !r.selected, return_qty: !r.selected ? Math.max(1, r.return_qty) : r.return_qty }
          : r,
      ),
    );
  };

  const removeRow = (variantId: number) => {
    setRows((prev) => prev.filter((r) => r.variant_id !== variantId));
  };

  const handleProcessReturn = async () => {
    if (submitting) return;
    setErrorMsg(null);

    if (totals.selectedRows.length === 0) {
      setErrorMsg('Please add and select at least one product to return.');
      return;
    }
    if (!returnReason) {
      setErrorMsg('Please select a return reason.');
      return;
    }
    if (refundMethod === 'STORE_CREDIT' && !selectedCustomer.id) {
      setErrorMsg('Select a registered customer to issue Store Credit.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await posApi.createDirectReturn({
        direct_return: true,
        invoice_id: selectedInvoiceId ? Number(selectedInvoiceId) : undefined,
        invoice_no: selectedInvoiceNo || undefined,
        branch_id: activeBranchId || undefined,
        customer_id: selectedCustomer.id || undefined,
        customer_name: selectedCustomer.name,
        customer_mobile: customerMobile.trim() || selectedCustomer.mobile || '',
        return_date: returnDate,
        return_reason: returnReason,
        remarks: remarks.trim(),
        refund_method: refundMethod,
        deduction_amount: totals.deduction,
        idempotency_key: submitKeyRef.current,
        items: totals.selectedRows.map((r) => ({
          variant_id: r.variant_id,
          return_qty: r.return_qty,
          condition: r.condition,
        })),
      });
      setCompletedRecord(res.item);
      showToast(
        res.duplicate
          ? `Return already processed: ${res.item.return_no}`
          : `Return processed: ${res.item.return_no}`,
        'success',
      );
      onSuccess?.(res.item);
    } catch (err: any) {
      const msg = err?.message || 'Failed to process direct product return.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintSlip = () => {
    const rec = completedRecord;
    const slipLines = rec
      ? (rec.returned_items || []).map(
          (it: any) =>
            `<tr>
              <td style="padding:6px;border-bottom:1px solid #eee">${it.product_name}<br/><small>${it.item_code || ''}</small></td>
              <td style="padding:6px;border-bottom:1px solid #eee;text-align:center">${it.size_name || '—'}</td>
              <td style="padding:6px;border-bottom:1px solid #eee;text-align:center">${it.return_qty}</td>
              <td style="padding:6px;border-bottom:1px solid #eee;text-align:right">₹${Number(it.unit_price || 0).toFixed(2)}</td>
              <td style="padding:6px;border-bottom:1px solid #eee;text-align:right">₹${Number(it.net_amount || 0).toFixed(2)}</td>
            </tr>`,
        )
      : totals.selectedRows.map(
          (r) =>
            `<tr>
              <td style="padding:6px;border-bottom:1px solid #eee">${r.product_name}<br/><small>${r.item_code}</small></td>
              <td style="padding:6px;border-bottom:1px solid #eee;text-align:center">${r.size_name}</td>
              <td style="padding:6px;border-bottom:1px solid #eee;text-align:center">${r.return_qty}</td>
              <td style="padding:6px;border-bottom:1px solid #eee;text-align:right">₹${r.rate.toFixed(2)}</td>
              <td style="padding:6px;border-bottom:1px solid #eee;text-align:right">₹${(r.rate * r.return_qty).toFixed(2)}</td>
            </tr>`,
        );

    const win = window.open('', '_blank', 'width=460,height=680');
    if (!win) {
      showToast('Please allow popups to print the return slip.', 'error');
      return;
    }
    win.document.write(`
      <html>
        <head><title>Hopkid Return Slip</title></head>
        <body style="font-family:Inter,Arial,sans-serif;padding:20px;color:#1f2937;font-size:12px;">
          <div style="text-align:center;border-bottom:2px solid #3C9F89;padding-bottom:10px;margin-bottom:12px;">
            <h2 style="margin:0;color:#3C9F89;letter-spacing:0.5px;">HOPKID</h2>
            <div style="font-size:11px;color:#545454;">Product Return Slip (Direct Return)</div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px;font-size:11px;">
            <div><strong>Return Ref:</strong> ${rec?.return_no || 'DRAFT'}</div>
            <div><strong>Date:</strong> ${rec?.return_date || returnDate}</div>
            <div><strong>Customer:</strong> ${rec?.customer_name || selectedCustomer.name}</div>
            <div><strong>Mobile:</strong> ${rec?.customer_mobile || customerMobile || '—'}</div>
            <div><strong>Branch:</strong> ${rec?.branch_name || activeBranchName}</div>
            <div><strong>Cashier:</strong> ${rec?.processed_by || (user as any)?.name || 'Cashier'}</div>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:12px;">
            <thead>
              <tr style="background:#f1faf7;color:#3C9F89;">
                <th style="padding:6px;text-align:left;">Product</th>
                <th style="padding:6px;text-align:center;">Size</th>
                <th style="padding:6px;text-align:center;">Qty</th>
                <th style="padding:6px;text-align:right;">Rate</th>
                <th style="padding:6px;text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>${slipLines.join('')}</tbody>
          </table>
          <div style="border-top:1px solid #e5e7eb;padding-top:8px;font-size:12px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Total Return Amount</span><strong>₹${Number(rec?.return_subtotal ?? totals.totalReturn).toFixed(2)}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Deduction</span><strong>-₹${Number(rec?.deduction_amount ?? totals.deduction).toFixed(2)}</strong></div>
            <div style="display:flex;justify-content:space-between;font-size:14px;color:#3C9F89;background:#EBF7F4;padding:8px;border-radius:6px;margin-top:6px;">
              <strong>Refund Amount (${rec?.refund_method || refundMethod})</strong>
              <strong>₹${Number(rec?.refund_amount ?? totals.refundAmount).toFixed(2)}</strong>
            </div>
            <div style="margin-top:8px;font-size:11px;color:#545454;"><strong>Reason:</strong> ${rec?.return_reason || returnReason || '—'}</div>
            ${rec?.remarks || remarks ? `<div style="margin-top:3px;font-size:11px;color:#545454;"><strong>Remarks:</strong> ${rec?.remarks || remarks}</div>` : ''}
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Product Return (Direct Return)"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full h-[100dvh] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:pt-0 sm:pb-0 sm:w-[90vw] sm:max-w-[1280px] sm:h-[88dvh] bg-white sm:rounded-2xl shadow-2xl overflow-hidden border-0 sm:border sm:border-[#E5E7EB]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#E5E7EB] bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
              <RiArrowGoBackLine className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-brand text-base sm:text-lg font-extrabold text-[#111827] truncate">
                Product Return (Direct Return)
              </h2>
              <p className="text-[11px] sm:text-xs font-medium text-[#6B7280] truncate">
                Return product(s) directly without exchange
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                resetForm();
                void loadMasters();
              }}
              title="Refresh"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#374151] hover:bg-[#EBF7F4] hover:text-[#3C9F89] cursor-pointer"
            >
              <RiRefreshLine className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#374151] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              <RiCloseLine className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto bg-[#F8FAFC] p-3 sm:p-5 space-y-4">
          {completedRecord && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#3C9F89]/40 bg-[#EBF7F4] px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-[#3C9F89] font-bold">
                <RiCheckLine className="h-5 w-5 text-[#3C9F89]" />
                <span>
                  Direct Return <span className="font-mono">{completedRecord.return_no}</span> processed successfully! Refund Amount:{' '}
                  <strong>{formatCurrency(completedRecord.refund_amount || 0)}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg bg-[#3C9F89] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#3C9F89] cursor-pointer"
              >
                New Return
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Customer Header */}
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 sm:p-4 shadow-2xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
              <div className="sm:col-span-5">
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4B5563]">
                  <RiUser3Line className="h-3.5 w-3.5 text-[#3C9F89]" />
                  Customer
                </label>
                <select
                  value={selectedCustomer.id === null ? 'WALK_IN' : String(selectedCustomer.id)}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'WALK_IN') {
                      setSelectedCustomer(WALK_IN_CUSTOMER);
                      setCustomerMobile('');
                    } else {
                      const found = customers.find((c) => String(c.id) === val) || WALK_IN_CUSTOMER;
                      setSelectedCustomer(found);
                      setCustomerMobile(found.mobile || '');
                    }
                  }}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#111827] outline-none focus:border-[#3C9F89] focus:bg-white"
                >
                  {customers.map((c) => (
                    <option key={c.id ?? 'WALK_IN'} value={c.id === null ? 'WALK_IN' : String(c.id)}>
                      {c.name} {c.mobile ? `(${c.mobile})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#4B5563]">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={customerMobile}
                  onChange={(e) => setCustomerMobile(e.target.value)}
                  placeholder="Enter mobile number"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#111827] outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#4B5563]">
                  Return Date
                </label>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#111827] outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>
            </div>

            {/* Original Sales Invoice Selector */}
            <div className="mt-3 pt-3 border-t border-[#F1F5F9]">
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#4B5563]">
                Original Sales Invoice
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <select
                  value={selectedInvoiceId}
                  disabled={invoicesLoading}
                  onChange={(e) => {
                    const idVal = e.target.value;
                    setSelectedInvoiceId(idVal);
                    if (idVal) void loadInvoiceItems(Number(idVal));
                    else {
                      setSelectedInvoiceNo('');
                      setRows([]);
                    }
                  }}
                  className="h-10 flex-1 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#111827] outline-none focus:border-[#3C9F89] focus:bg-white disabled:opacity-60"
                >
                  <option value="">
                    {invoicesLoading
                      ? 'Loading customer invoices...'
                      : customerInvoices.length === 0
                        ? 'No eligible invoices found for this customer'
                        : `-- Select Original Invoice (${customerInvoices.length} available) --`}
                  </option>
                  {customerInvoices.map((inv) => (
                    <option key={inv.id} value={String(inv.id)}>
                      {inv.invoice_no} · {inv.invoice_date} · {formatCurrency(inv.grand_total)} ·{' '}
                      {inv.total_remaining_qty} item(s) eligible
                    </option>
                  ))}
                </select>
                {invoiceItemsLoading && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3C9F89] shrink-0">
                    <RiRefreshLine className="h-3.5 w-3.5 animate-spin" /> Loading products...
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Select Product to Return */}
          <section className="rounded-2xl border border-[#E5E7EB] bg-white shadow-2xs overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-[#E5E7EB] px-4 py-3 bg-[#FAFDFC]">
              <h3 className="text-sm font-extrabold text-[#111827]">
                Select Product to Return
              </h3>
              <div className="relative w-full sm:w-80 md:w-96">
                <RiBarcodeLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3C9F89]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search by barcode, product name or SKU..."
                  className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-white pl-9 pr-8 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                />
                {searchLoading && (
                  <RiRefreshLine className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#3C9F89]" />
                )}
                {searchResults.length > 0 && (
                  <div className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-xl">
                    {searchResults.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => addProduct(v)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[#EBF7F4] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#111827]">{v.product_name}</p>
                          <p className="font-mono text-[10px] text-[#3C9F89]">
                            {v.item_code} · {v.size_name || 'Free'} / {v.color_name || 'Default'}
                          </p>
                        </div>
                        <span className="shrink-0 font-extrabold text-[#111827]">
                          {formatCurrency(v.selling_price ?? v.mrp ?? 0)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[10.5px] font-extrabold uppercase tracking-wide text-[#4B5563]">
                    <th className="w-10 px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={rows.length > 0 && rows.every((r) => r.selected)}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r) => ({ ...r, selected: e.target.checked })))
                        }
                        className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                      />
                    </th>
                    <th className="px-3 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Size</th>
                    <th className="px-3 py-2.5 text-center">Sold Qty</th>
                    <th className="px-3 py-2.5 text-center">Return Qty</th>
                    <th className="px-3 py-2.5 text-right">Rate</th>
                    <th className="px-3 py-2.5 text-right">Return Amount</th>
                    <th className="w-16 px-3 py-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center">
                        <RiSearchLine className="mx-auto h-7 w-7 text-[#CBD5E1]" />
                        <p className="mt-2 text-xs font-bold text-[#4B5563]">No products added yet</p>
                        <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                          Scan a barcode or search by product name / SKU above to start a return.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.variant_id} className={r.selected ? 'bg-[#EBF7F4]/35' : 'hover:bg-[#F9FAFB]'}>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={r.selected}
                            onChange={() => toggleRow(r.variant_id)}
                            className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            {r.image_url ? (
                              <img
                                src={r.image_url}
                                alt={r.product_name}
                                className="h-9 w-9 shrink-0 rounded-lg border border-[#E5E7EB] object-cover"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] text-[10px] font-bold text-[#9CA3AF]">
                                HK
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-bold text-[#111827] truncate max-w-[220px]">{r.product_name}</p>
                              <p className="font-mono text-[10px] text-[#3C9F89]">{r.item_code}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[#4B5563]">
                          {r.size_name} {r.color_name !== '—' ? `/ ${r.color_name}` : ''}
                        </td>
                        <td className="px-3 py-2.5 text-center font-bold text-[#374151]">{r.sold_qty}</td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateRowQty(r.variant_id, r.return_qty - 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#EBF7F4] cursor-pointer"
                            >
                              <RiSubtractLine className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={999}
                              value={r.return_qty}
                              onChange={(e) => updateRowQty(r.variant_id, Number(e.target.value))}
                              className="h-7 w-12 rounded-lg border border-[#D1D5DB] bg-white text-center text-xs font-extrabold"
                            />
                            <button
                              type="button"
                              onClick={() => updateRowQty(r.variant_id, r.return_qty + 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#EBF7F4] cursor-pointer"
                            >
                              <RiAddLine className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-[#374151]">
                          {formatCurrency(r.rate)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-[#3C9F89]">
                          {formatCurrency(r.selected ? r.rate * r.return_qty : 0)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeRow(r.variant_id)}
                            title="Remove product"
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 cursor-pointer"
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
          </section>

          {/* Return Details & Refund Summary */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Left Card: Return Details */}
            <section className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs space-y-3">
              <h3 className="text-sm font-extrabold text-[#111827] border-b border-[#F1F5F9] pb-2">
                Return Details
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#4B5563]">
                    Return Reason <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                  >
                    <option value="">-- Select Reason --</option>
                    {reasons.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-[#4B5563]">
                    Refund Mode
                  </label>
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value as any)}
                    className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                  >
                    <option value="CASH">Cash Refund</option>
                    <option value="ORIGINAL_PAYMENT">Original Payment</option>
                    <option value="STORE_CREDIT" disabled={!selectedCustomer.id}>
                      Store Credit {selectedCustomer.id ? '' : '(Select customer)'}
                    </option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-[#4B5563]">
                  Remarks (Optional)
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter additional return remarks or condition notes..."
                  className="w-full rounded-xl border border-[#D1D5DB] bg-[#F8FAFC] px-3 py-2 text-xs font-medium outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>
            </section>

            {/* Right Card: Refund / Adjustment Summary */}
            <section className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs flex flex-col justify-between space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#111827] border-b border-[#F1F5F9] pb-2 mb-3">
                  Refund / Adjustment Summary
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#4B5563]">
                      Total Return Amount ({totals.totalQty} qty)
                    </span>
                    <span className="font-extrabold text-[#111827]">
                      {formatCurrency(totals.totalReturn)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <label className="font-semibold text-[#4B5563]">Deduction (if any)</label>
                    <input
                      type="number"
                      min={0}
                      max={totals.totalReturn || undefined}
                      step="0.01"
                      value={deductionInput}
                      onChange={(e) => setDeductionInput(e.target.value)}
                      className="h-8 w-28 rounded-lg border border-[#D1D5DB] bg-[#F8FAFC] px-2.5 text-right text-xs font-bold outline-none focus:border-[#3C9F89] focus:bg-white"
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#3C9F89]/35 bg-[#EBF7F4] px-4 py-3">
                <span className="text-xs sm:text-sm font-extrabold text-[#3C9F89]">Refund Amount</span>
                <span className="text-lg sm:text-xl font-extrabold text-[#3C9F89] tabular-nums">
                  {formatCurrency(totals.refundAmount)}
                </span>
              </div>
            </section>
          </div>
        </div>

        {/* Sticky Footer */}
        <footer className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-[#E5E7EB] bg-white px-4 sm:px-6 py-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-5 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
          >
            Cancel
          </button>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={!completedRecord && totals.selectedRows.length === 0}
              onClick={handlePrintSlip}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#3C9F89]/40 bg-[#EBF7F4] px-4 text-xs font-extrabold text-[#3C9F89] hover:bg-[#D7F0E8] disabled:opacity-45 cursor-pointer"
            >
              <RiPrinterLine className="h-4 w-4" />
              Print Return Slip
            </button>
            <button
              type="button"
              disabled={submitting || Boolean(completedRecord) || totals.selectedRows.length === 0}
              onClick={handleProcessReturn}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-6 text-xs font-extrabold text-white shadow-sm hover:bg-[#3C9F89] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiArrowGoBackLine className="h-4 w-4" />}
              {submitting ? 'Processing...' : 'Process Return'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
