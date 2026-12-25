import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiArrowGoBackLine,
  RiArrowLeftLine,
  RiCheckLine,
  RiCloseCircleLine,
  RiCloseLine,
  RiDownload2Line,
  RiEyeLine,
  RiHistoryLine,
  RiMoneyRupeeCircleLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiShieldCheckLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '@/features/pos/api';

const RETURN_REASONS = [
  'Wrong Size',
  'Wrong Product',
  'Defective Product',
  'Damaged Product',
  'Quality Issue',
  'Customer Changed Mind',
  'Other',
];

const INSPECTION_OPTIONS = [
  { value: 'GOOD_RESTOCKABLE', label: 'Good Condition – Restockable' },
  { value: 'DAMAGED_NON_RESTOCKABLE', label: 'Damaged – Non-Restockable' },
  { value: 'DEFECTIVE_NON_RESTOCKABLE', label: 'Defective – Non-Restockable' },
  { value: 'OTHER_MANAGER_APPROVAL', label: 'Other – Requires Manager Approval' },
] as const;

const STATUS_OPTIONS = [
  'ALL',
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'RECEIVED',
  'UNDER_INSPECTION',
  'REFUND_PENDING',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
  'COMPLETED',
  'CANCELLED',
];

type InspectionCondition = (typeof INSPECTION_OPTIONS)[number]['value'];

interface ReturnLineState {
  selected: boolean;
  returnQty: number;
  inspectionCondition: InspectionCondition;
  inspectedQty: number;
  acceptedQty: number;
  inspectionRemarks: string;
}

const conditionLabel = (val: string) =>
  INSPECTION_OPTIONS.find((o) => o.value === val)?.label || val;

const statusBadgeClass = (status: string) => {
  switch (String(status).toUpperCase()) {
    case 'COMPLETED':
    case 'REFUNDED':
    case 'APPROVED':
      return 'bg-[#EBF7F4] text-[#057A70] border-[#3C9F89]/30';
    case 'PENDING_APPROVAL':
    case 'REFUND_PENDING':
    case 'PARTIALLY_REFUNDED':
    case 'UNDER_INSPECTION':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'REJECTED':
    case 'CANCELLED':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-[#F8FAFC] text-[#545454] border-[#EBEBEB]';
  }
};

export interface SaleReturnPageProps {
  embedded?: boolean;
  onBackToBilling?: () => void;
}

export const SaleReturnPage: React.FC<SaleReturnPageProps> = ({ embedded = false, onBackToBilling }) => {
  const navigate = useNavigate();
  const { activeBranchId, branches, user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'NEW' | 'HISTORY'>('NEW');

  // Search state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupDate, setLookupDate] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [lineState, setLineState] = useState<Record<number, ReturnLineState>>({});

  // Return form state
  const [returnReason, setReturnReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [refundMethod, setRefundMethod] = useState<'CASH' | 'ORIGINAL_PAYMENT' | 'STORE_CREDIT'>('CASH');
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

  // Refund processing modal
  const [refundTarget, setRefundTarget] = useState<any | null>(null);
  const [modalRefundMethod, setModalRefundMethod] = useState<'CASH' | 'ORIGINAL_PAYMENT' | 'STORE_CREDIT'>('CASH');
  const [modalRefundRef, setModalRefundRef] = useState('');
  const [modalConfirm, setModalConfirm] = useState(true);
  const [processingAction, setProcessingAction] = useState(false);

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLookupLoading(true);
    try {
      const res = await posApi.lookupWalkinReturnInvoices({
        q: lookupQuery.trim(),
        date: lookupDate,
        ...(activeBranchId ? { branch_id: activeBranchId } : {}),
      });
      const items = res.items || [];
      setLookupResults(items);
      if (items.length === 1) {
        selectInvoice(items[0]);
      } else if (items.length === 0) {
        showToast('No eligible completed walk-in POS invoices found.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to search walk-in invoices', 'error');
    } finally {
      setLookupLoading(false);
    }
  };

  const selectInvoice = (inv: any) => {
    setSelectedInvoice(inv);
    const map: Record<number, ReturnLineState> = {};
    (inv.items || []).forEach((it: any, idx: number) => {
      const defaultQty = it.remaining_qty > 0 ? 1 : 0;
      map[idx] = {
        selected: false,
        returnQty: defaultQty,
        inspectionCondition: 'GOOD_RESTOCKABLE',
        inspectedQty: defaultQty,
        acceptedQty: defaultQty,
        inspectionRemarks: '',
      };
    });
    setLineState(map);
    setReturnReason('');
    setRemarks('');
    setRefundMethod(inv.customer_id ? 'CASH' : 'CASH');
  };

  const updateLine = (idx: number, patch: Partial<ReturnLineState>, maxQty: number) => {
    setLineState((prev) => {
      const cur = prev[idx];
      if (!cur) return prev;
      const next = { ...cur, ...patch };
      if (patch.returnQty !== undefined) {
        const clamped = Math.max(1, Math.min(maxQty, Number(patch.returnQty) || 1));
        next.returnQty = clamped;
        next.inspectedQty = clamped;
        next.acceptedQty = clamped;
      }
      if (patch.acceptedQty !== undefined) {
        next.acceptedQty = Math.max(0, Math.min(next.returnQty, Number(patch.acceptedQty) || 0));
      }
      if (patch.inspectedQty !== undefined) {
        next.inspectedQty = Math.max(0, Math.min(next.returnQty, Number(patch.inspectedQty) || 0));
      }
      return { ...prev, [idx]: next };
    });
  };

  const summary = useMemo(() => {
    let subtotal = 0;
    let discountAdj = 0;
    let taxAdj = 0;
    let eligibleRefund = 0;
    let needsManagerApproval = false;
    const selectedLines: any[] = [];

    if (selectedInvoice) {
      (selectedInvoice.items || []).forEach((it: any, idx: number) => {
        const st = lineState[idx];
        if (!st?.selected || st.returnQty <= 0) return;
        const accepted = Math.min(st.acceptedQty, it.remaining_qty);
        subtotal += Number(it.original_rate || 0) * accepted;
        discountAdj += Number(it.per_unit_discount || 0) * accepted;
        taxAdj += Number(it.per_unit_tax || 0) * accepted;
        eligibleRefund += Number(it.per_unit_net || 0) * accepted;
        if (st.inspectionCondition === 'OTHER_MANAGER_APPROVAL') needsManagerApproval = true;
        selectedLines.push({
          ...it,
          return_qty: Math.min(st.returnQty, it.remaining_qty),
          inspection_condition: st.inspectionCondition,
          inspected_qty: Math.min(st.inspectedQty, st.returnQty),
          accepted_qty: accepted,
          rejected_qty: Math.max(0, st.returnQty - accepted),
          inspection_remarks: st.inspectionRemarks,
        });
      });
    }

    if (eligibleRefund >= 2000) needsManagerApproval = true;
    const maxPaid = Number(selectedInvoice?.grand_total || eligibleRefund);
    if (eligibleRefund > maxPaid) eligibleRefund = maxPaid;

    return {
      selectedLines,
      subtotal,
      discountAdj,
      taxAdj,
      eligibleRefund,
      needsManagerApproval,
    };
  }, [selectedInvoice, lineState]);

  const handleSubmitReturn = async () => {
    if (submitting || !selectedInvoice) return;
    if (summary.selectedLines.length === 0) {
      showToast('Select at least one product to return.', 'error');
      return;
    }
    if (!returnReason) {
      showToast('Please select a return reason.', 'error');
      return;
    }
    if (refundMethod === 'STORE_CREDIT' && !selectedInvoice.customer_id) {
      showToast('Store Credit refund requires a linked customer on the invoice.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `wret-${selectedInvoice.id}-${summary.selectedLines
        .map((l) => `${l.variant_id || l.item_code}:${l.return_qty}:${l.accepted_qty}`)
        .join(',')}-${Date.now()}`;

      const res = await posApi.createWalkinReturn({
        invoice_id: selectedInvoice.id,
        return_reason: returnReason,
        remarks: remarks.trim(),
        refund_method: refundMethod,
        returned_items: summary.selectedLines.map((l) => ({
          variant_id: l.variant_id,
          item_code: l.item_code,
          return_qty: l.return_qty,
          inspection_condition: l.inspection_condition,
          inspected_qty: l.inspected_qty,
          accepted_qty: l.accepted_qty,
          inspection_remarks: l.inspection_remarks,
        })),
        idempotency_key: idempotencyKey,
      });

      const created = res.item;
      showToast(`Return ${created.return_no} created (${created.status})`);
      setReceiptItem(created);
      setSelectedInvoice(null);
      setLookupResults([]);
      setReturnReason('');
      setRemarks('');
      if (created.status === 'PENDING_APPROVAL') {
        setTab('HISTORY');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to submit walk-in sale return', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await posApi.listWalkinReturns({
        page: historyPage,
        limit: 10,
        search: historySearch,
        status: historyStatus,
        branch_id: historyBranch || undefined,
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

  const handleApprove = async (item: any) => {
    setProcessingAction(true);
    try {
      await posApi.approveWalkinReturn(item.id);
      showToast(`Return ${item.return_no} approved.`);
      loadHistory();
    } catch (err: any) {
      showToast(err?.message || 'Approval failed', 'error');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget) return;
    setProcessingAction(true);
    try {
      await posApi.rejectWalkinReturn(rejectTarget.id, rejectReason.trim() || 'Rejected by manager');
      showToast(`Return ${rejectTarget.return_no} rejected.`);
      setRejectTarget(null);
      setRejectReason('');
      loadHistory();
    } catch (err: any) {
      showToast(err?.message || 'Reject failed', 'error');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleRefundConfirm = async () => {
    if (!refundTarget) return;
    setProcessingAction(true);
    try {
      const res = await posApi.refundWalkinReturn(refundTarget.id, {
        refund_method: modalRefundMethod,
        refund_reference: modalRefundRef.trim() || undefined,
        confirm_refunded: modalConfirm,
      });
      showToast(`Return ${res.item.return_no} updated (${res.item.status}).`);
      setReceiptItem(res.item);
      setRefundTarget(null);
      setModalRefundRef('');
      loadHistory();
    } catch (err: any) {
      showToast(err?.message || 'Refund processing failed', 'error');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleCancel = async (item: any) => {
    try {
      await posApi.cancelWalkinReturn(item.id, 'Cancelled from POS');
      showToast(`Return ${item.return_no} cancelled.`);
      loadHistory();
    } catch (err: any) {
      showToast(err?.message || 'Failed to cancel return', 'error');
    }
  };

  const downloadReceipt = (item: any) => {
    const lines = [
      'HOPKID WALK-IN SALE RETURN RECEIPT',
      `Store / Branch: ${item.branch_name || '—'}`,
      `Return Ref No: ${item.return_no}`,
      `Original Invoice: ${item.invoice_no} (${item.invoice_date || '—'})`,
      `Return Date: ${item.return_date}`,
      `Customer: ${item.customer_name} (${item.customer_mobile || '—'})`,
      `Reason: ${item.return_reason}`,
      `Status: ${item.status} | Refund Status: ${item.refund_status}`,
      '',
      'RETURNED PRODUCTS:',
      ...(item.returned_items || []).map(
        (r: any) =>
          `- ${r.product_name} [${r.sku || r.item_code}] (${r.size_name}/${r.color_name}) | Qty: ${r.return_qty} (Acc: ${r.accepted_qty}, Rej: ${r.rejected_qty}) | Rate: ₹${r.original_rate} | Cond: ${r.inspection_condition} | Net: ₹${r.net_amount}`,
      ),
      '',
      `Return Subtotal: ₹${item.return_subtotal || 0}`,
      `Discount Adjustment: -₹${item.discount_adjustment || 0}`,
      `Tax Adjustment: ₹${item.tax_adjustment || 0}`,
      `Eligible Refund: ₹${item.eligible_refund_amount || 0}`,
      `Refunded Amount: ₹${item.refund_amount || 0} via ${item.refund_method || '—'}`,
      `Transaction Ref: ${item.refund_reference || '—'}`,
      `Processed By: ${item.created_by || '—'} | Approved By: ${item.approved_by || '—'}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.return_no}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={embedded ? 'h-full overflow-y-auto space-y-3 pr-0.5' : 'space-y-4'}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3C9F89] text-white shadow-sm">
            <RiArrowGoBackLine className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
                Walk-in Sale Return
              </h1>
              <span className="rounded-full border border-[#3C9F89]/30 bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#057A70]">
                Store Walk-in Only
              </span>
            </div>
            <p className="text-xs font-semibold text-[#545454]">
              Process returns, inspections, approvals, and refunds exclusively for physical POS sales.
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
              New Return
            </button>
            <button
              type="button"
              onClick={() => setTab('HISTORY')}
              className={`flex items-center gap-1 rounded-lg px-3 py-1.5 cursor-pointer ${tab === 'HISTORY' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}
            >
              <RiHistoryLine className="h-3.5 w-3.5" />
              Returns &amp; Approvals
            </button>
          </div>
        </div>
      </div>

      {tab === 'NEW' ? (
        <div className="space-y-4">
          {/* A. Original Invoice Search */}
          <form onSubmit={handleLookup} className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-6">
                <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="Search walk-in Bill Number or Customer Mobile Number..."
                  className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>
              <input
                type="date"
                value={lookupDate}
                onChange={(e) => setLookupDate(e.target.value)}
                className="h-10 sm:col-span-3 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="flex h-10 sm:col-span-3 items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-bold text-white hover:bg-[#057A70] disabled:opacity-60 cursor-pointer"
              >
                {lookupLoading ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSearchLine className="h-4 w-4" />}
                Search Walk-in Bill
              </button>
            </div>

            {!selectedInvoice && lookupResults.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {lookupResults.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => selectInvoice(inv)}
                    className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-3 text-left text-xs hover:border-[#3C9F89] hover:bg-[#EBF7F4]/50 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-[#057A70]">{inv.invoice_no}</span>
                      <span className="font-extrabold text-[#242424]">{formatCurrency(inv.grand_total)}</span>
                    </div>
                    <p className="mt-1 font-bold text-[#242424]">{inv.customer_name}</p>
                    <p className="text-[11px] font-semibold text-[#6B7280]">
                      {inv.invoice_date} · {inv.customer_mobile || 'No mobile'} · {inv.branch_name}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </form>

          {selectedInvoice && (
            <>
              {/* B. Original Invoice Info & Products Table */}
              <section className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] pb-3">
                  <div>
                    <h2 className="font-brand text-sm font-extrabold text-[#242424]">
                      Invoice <span className="font-mono text-[#057A70]">{selectedInvoice.invoice_no}</span>
                    </h2>
                    <p className="text-[11px] font-semibold text-[#545454]">
                      {selectedInvoice.invoice_date} · {selectedInvoice.customer_name} ({selectedInvoice.customer_mobile || '—'}) · {selectedInvoice.branch_name} · Paid via {selectedInvoice.payment_mode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {selectedInvoice.previous_returns?.length > 0 && (
                      <span className="rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-[10px] font-bold text-amber-800">
                        {selectedInvoice.previous_returns.length} prior return(s)
                      </span>
                    )}
                    <span className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-xs font-extrabold text-[#057A70]">
                      Paid Total: {formatCurrency(selectedInvoice.grand_total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(null)}
                      className="text-xs font-bold text-[#A7144C] hover:underline cursor-pointer"
                    >
                      Change Bill
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[960px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase text-[#545454]">
                        <th className="px-2.5 py-2.5 text-center w-10">Sel</th>
                        <th className="px-2.5 py-2.5">Product</th>
                        <th className="px-2.5 py-2.5">SKU</th>
                        <th className="px-2.5 py-2.5">Size / Color</th>
                        <th className="px-2.5 py-2.5 text-center">Orig. Qty</th>
                        <th className="px-2.5 py-2.5 text-center">Prev. Ret</th>
                        <th className="px-2.5 py-2.5 text-center">Eligible</th>
                        <th className="px-2.5 py-2.5 text-right">Orig. Rate</th>
                        <th className="px-2.5 py-2.5 text-center">Return Qty</th>
                        <th className="px-2.5 py-2.5 text-right">Return Amt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EBEBEB]">
                      {(selectedInvoice.items || []).map((it: any, idx: number) => {
                        const st = lineState[idx];
                        const disabled = it.remaining_qty <= 0;
                        const rowAmt = st?.selected ? Number(it.per_unit_net || 0) * Math.min(st.acceptedQty, it.remaining_qty) : 0;
                        return (
                          <tr key={idx} className={st?.selected ? 'bg-[#EBF7F4]/40' : disabled ? 'opacity-50' : ''}>
                            <td className="px-2.5 py-2.5 text-center">
                              <input
                                type="checkbox"
                                disabled={disabled}
                                checked={!!st?.selected}
                                onChange={(e) => updateLine(idx, { selected: e.target.checked }, it.remaining_qty)}
                                className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                              />
                            </td>
                            <td className="px-2.5 py-2.5">
                              <div className="flex items-center gap-2">
                                {it.image_url ? (
                                  <img src={it.image_url} alt={it.product_name} className="h-8 w-8 rounded-lg object-cover border border-[#EBEBEB]" />
                                ) : (
                                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3F4F6] text-[10px] font-bold text-[#9CA3AF]">
                                    IMG
                                  </div>
                                )}
                                <span className="font-bold text-[#242424]">{it.product_name}</span>
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 font-mono text-[11px] text-[#057A70]">{it.sku || it.item_code}</td>
                            <td className="px-2.5 py-2.5 font-semibold text-[#545454]">{it.size_name} / {it.color_name}</td>
                            <td className="px-2.5 py-2.5 text-center font-bold">{it.original_qty}</td>
                            <td className="px-2.5 py-2.5 text-center font-bold text-[#A7144C]">{it.returned_qty}</td>
                            <td className="px-2.5 py-2.5 text-center font-extrabold text-[#057A70]">{it.remaining_qty}</td>
                            <td className="px-2.5 py-2.5 text-right font-semibold">{formatCurrency(it.per_unit_net)}</td>
                            <td className="px-2.5 py-2.5 text-center">
                              <input
                                type="number"
                                min={1}
                                max={it.remaining_qty}
                                disabled={disabled || !st?.selected}
                                value={st?.returnQty || 0}
                                onChange={(e) => updateLine(idx, { returnQty: Number(e.target.value) }, it.remaining_qty)}
                                className="h-8 w-16 rounded-lg border border-[#EBEBEB] bg-white px-2 text-center text-xs font-bold disabled:bg-[#F3F4F6]"
                              />
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-extrabold text-[#057A70]">{formatCurrency(rowAmt)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* C. Return Reason + Inspection + Refund Summary */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="space-y-4 lg:col-span-2">
                  {/* Return Reason */}
                  <section className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#242424]">
                        Return Reason <span className="text-[#A7144C]">*</span>
                      </label>
                      <select
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                        className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                      >
                        <option value="">-- Select Reason --</option>
                        {RETURN_REASONS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#242424]">Remarks (Optional)</label>
                      <input
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        placeholder="Additional notes about the return..."
                        className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                  </section>

                  {/* Product Inspection */}
                  <section className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
                    <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-2">
                      <h2 className="flex items-center gap-1.5 font-brand text-sm font-extrabold text-[#242424]">
                        <RiShieldCheckLine className="h-4 w-4 text-[#057A70]" />
                        Product Inspection
                      </h2>
                      <span className="text-[11px] font-semibold text-[#545454]">
                        Inspector: <strong>{user?.name || 'Current Staff'}</strong>
                      </span>
                    </div>

                    {summary.selectedLines.length === 0 ? (
                      <p className="rounded-xl bg-[#F8FAFC] p-4 text-center text-xs font-semibold text-[#6B7280]">
                        Select products above to record inspection details.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {(selectedInvoice.items || []).map((it: any, idx: number) => {
                          const st = lineState[idx];
                          if (!st?.selected) return null;
                          const rejected = Math.max(0, st.returnQty - st.acceptedQty);
                          return (
                            <div key={idx} className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-3 text-xs space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-[#242424]">
                                  {it.product_name} <span className="font-mono text-[#057A70]">({it.sku || it.item_code})</span>
                                </span>
                                <span className="text-[11px] font-bold text-[#545454]">Return Qty: {st.returnQty}</span>
                              </div>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                                <select
                                  value={st.inspectionCondition}
                                  onChange={(e) => updateLine(idx, { inspectionCondition: e.target.value as InspectionCondition }, it.remaining_qty)}
                                  className="h-8 sm:col-span-5 rounded-lg border border-[#EBEBEB] bg-white px-2 text-[11px] font-semibold"
                                >
                                  {INSPECTION_OPTIONS.map((o) => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                  ))}
                                </select>
                                <div className="sm:col-span-2 flex items-center gap-1">
                                  <span className="text-[10px] font-bold text-[#545454]">Insp:</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={st.returnQty}
                                    value={st.inspectedQty}
                                    onChange={(e) => updateLine(idx, { inspectedQty: Number(e.target.value) }, it.remaining_qty)}
                                    className="h-8 w-full rounded-lg border border-[#EBEBEB] bg-white px-2 text-center font-bold"
                                  />
                                </div>
                                <div className="sm:col-span-2 flex items-center gap-1">
                                  <span className="text-[10px] font-bold text-[#057A70]">Acc:</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={st.returnQty}
                                    value={st.acceptedQty}
                                    onChange={(e) => updateLine(idx, { acceptedQty: Number(e.target.value) }, it.remaining_qty)}
                                    className="h-8 w-full rounded-lg border border-[#EBEBEB] bg-white px-2 text-center font-bold"
                                  />
                                </div>
                                <div className="sm:col-span-3 flex items-center justify-end gap-1 font-bold">
                                  <span className="text-[10px] text-[#A7144C]">Rejected: {rejected}</span>
                                </div>
                              </div>
                              <input
                                value={st.inspectionRemarks}
                                onChange={(e) => updateLine(idx, { inspectionRemarks: e.target.value }, it.remaining_qty)}
                                placeholder="Inspection remarks (condition, tags, packaging)..."
                                className="h-8 w-full rounded-lg border border-[#EBEBEB] bg-white px-2.5 text-[11px] font-semibold"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>

                {/* Refund Summary Card */}
                <section className="rounded-2xl border border-[#3C9F89]/35 bg-white p-4 shadow-sm space-y-3 text-xs h-fit">
                  <h2 className="flex items-center gap-1.5 border-b border-[#EBEBEB] pb-2 font-brand text-sm font-extrabold text-[#242424]">
                    <RiMoneyRupeeCircleLine className="h-4 w-4 text-[#057A70]" />
                    Refund Summary
                  </h2>
                  <div className="space-y-1.5 font-semibold text-[#545454]">
                    <div className="flex justify-between"><span>Return Subtotal</span><span>{formatCurrency(summary.subtotal)}</span></div>
                    <div className="flex justify-between"><span>Original Discount Adj.</span><span>-{formatCurrency(summary.discountAdj)}</span></div>
                    <div className="flex justify-between"><span>Applicable Tax Adj.</span><span>{formatCurrency(summary.taxAdj)}</span></div>
                    <div className="flex justify-between border-t border-[#EBEBEB] pt-2 text-sm font-extrabold text-[#057A70]">
                      <span>Eligible Refund</span>
                      <span>{formatCurrency(summary.eligibleRefund)}</span>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold text-[#242424]">Refund Method</label>
                    <select
                      value={refundMethod}
                      onChange={(e) => setRefundMethod(e.target.value as any)}
                      className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-bold"
                    >
                      <option value="CASH">Cash Refund (Store Register)</option>
                      <option value="ORIGINAL_PAYMENT">Original Payment Method ({selectedInvoice.payment_mode})</option>
                      {selectedInvoice.customer_id && <option value="STORE_CREDIT">Store Credit / Wallet</option>}
                    </select>
                  </div>

                  {summary.needsManagerApproval && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] font-bold text-amber-800">
                      Manager approval required (value ≥ ₹2,000 or &ldquo;Other&rdquo; inspection condition).
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting || summary.selectedLines.length === 0 || !returnReason}
                    onClick={handleSubmitReturn}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] font-extrabold text-white hover:bg-[#057A70] disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiArrowGoBackLine className="h-4 w-4" />}
                    Submit Sale Return
                  </button>
                </section>
              </div>
            </>
          )}
        </div>
      ) : (
        /* History & Approval Tab */
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <input
              value={historySearch}
              onChange={(e) => { setHistorySearch(e.target.value); setHistoryPage(1); }}
              placeholder="Search Return No, Invoice, Customer..."
              className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
            />
            <select
              value={historyBranch}
              onChange={(e) => { setHistoryBranch(e.target.value); setHistoryPage(1); }}
              className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>{b.name}</option>
              ))}
            </select>
            <select
              value={historyStatus}
              onChange={(e) => { setHistoryStatus(e.target.value); setHistoryPage(1); }}
              className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s === 'ALL' ? 'All Statuses' : s.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <input type="date" value={historyFrom} onChange={(e) => { setHistoryFrom(e.target.value); setHistoryPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
            <input type="date" value={historyTo} onChange={(e) => { setHistoryTo(e.target.value); setHistoryPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EBEBEB] text-[10px] font-extrabold uppercase text-[#545454]">
                  <th className="py-2.5 pr-3">Return No</th>
                  <th className="py-2.5 px-3">Invoice</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3 text-right">Eligible</th>
                  <th className="py-2.5 px-3 text-right">Refunded</th>
                  <th className="py-2.5 px-3">Method</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {historyLoading ? (
                  <tr><td colSpan={9} className="py-8 text-center text-[#545454]">Loading walk-in returns...</td></tr>
                ) : history.length === 0 ? (
                  <tr><td colSpan={9} className="py-8 text-center text-[#545454]">No walk-in sale returns found.</td></tr>
                ) : (
                  history.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-3 font-mono font-extrabold text-[#057A70]">{r.return_no}</td>
                      <td className="py-3 px-3 font-mono font-semibold">{r.invoice_no}</td>
                      <td className="py-3 px-3 font-bold text-[#242424]">{r.customer_name}</td>
                      <td className="py-3 px-3 font-semibold text-[#545454]">{r.return_reason}</td>
                      <td className="py-3 px-3 text-right font-semibold">{formatCurrency(r.eligible_refund_amount || 0)}</td>
                      <td className="py-3 px-3 text-right font-extrabold text-[#057A70]">{formatCurrency(r.refund_amount || 0)}</td>
                      <td className="py-3 px-3 font-semibold text-[#545454]">{String(r.refund_method || '—').replace(/_/g, ' ')}</td>
                      <td className="py-3 px-3">
                        <span className={`inline-block rounded-lg border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass(r.status)}`}>
                          {String(r.status).replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-1">
                          {r.status === 'PENDING_APPROVAL' && (
                            <>
                              <button
                                type="button"
                                disabled={processingAction}
                                onClick={() => handleApprove(r)}
                                title="Approve"
                                className="rounded-lg bg-[#EBF7F4] p-1.5 text-[#057A70] hover:bg-[#3C9F89] hover:text-white cursor-pointer"
                              >
                                <RiCheckLine className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={processingAction}
                                onClick={() => { setRejectTarget(r); setRejectReason(''); }}
                                title="Reject"
                                className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-600 hover:text-white cursor-pointer"
                              >
                                <RiCloseCircleLine className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {['APPROVED', 'UNDER_INSPECTION', 'REFUND_PENDING', 'PARTIALLY_REFUNDED'].includes(r.status) && (
                            <button
                              type="button"
                              onClick={() => {
                                setRefundTarget(r);
                                setModalRefundMethod(r.refund_method || 'CASH');
                                setModalRefundRef(r.refund_reference || '');
                                setModalConfirm(true);
                              }}
                              className="rounded-lg bg-[#3C9F89] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#057A70] cursor-pointer"
                            >
                              Process Refund
                            </button>
                          )}
                          {!r.inventory_updated && !['CANCELLED', 'REJECTED', 'COMPLETED'].includes(r.status) && (
                            <button
                              type="button"
                              onClick={() => handleCancel(r)}
                              className="rounded-lg border border-[#EBEBEB] px-2 py-1 text-[10px] font-bold text-[#545454] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                          <button type="button" onClick={() => setReceiptItem(r)} title="View / Print Receipt" className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer">
                            <RiEyeLine className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <div className="mt-3 flex items-center justify-between border-t border-[#EBEBEB] pt-3 text-xs font-semibold text-[#545454]">
              <span>Page {historyPage} of {historyTotalPages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={historyPage <= 1} onClick={() => setHistoryPage((p) => p - 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer">Prev</button>
                <button type="button" disabled={historyPage >= historyTotalPages} onClick={() => setHistoryPage((p) => p + 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer">Next</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Return Receipt Modal */}
      {receiptItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setReceiptItem(null)}>
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl text-xs space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <div>
                <h3 className="font-brand text-base font-extrabold text-[#242424]">Hopkid Walk-in Return Receipt</h3>
                <p className="font-mono text-[11px] font-bold text-[#057A70]">{receiptItem.return_no}</p>
              </div>
              <button type="button" onClick={() => setReceiptItem(null)} className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer"><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div><span className="text-[#6B7280]">Store:</span> <strong>{receiptItem.branch_name || '—'}</strong></div>
              <div><span className="text-[#6B7280]">Return Date:</span> <strong>{receiptItem.return_date}</strong></div>
              <div><span className="text-[#6B7280]">Original Bill:</span> <strong className="font-mono">{receiptItem.invoice_no}</strong></div>
              <div><span className="text-[#6B7280]">Bill Date:</span> <strong>{receiptItem.invoice_date || '—'}</strong></div>
              <div><span className="text-[#6B7280]">Customer:</span> <strong>{receiptItem.customer_name}</strong></div>
              <div><span className="text-[#6B7280]">Mobile:</span> <strong>{receiptItem.customer_mobile || '—'}</strong></div>
              <div><span className="text-[#6B7280]">Reason:</span> <strong>{receiptItem.return_reason}</strong></div>
              <div><span className="text-[#6B7280]">Status:</span> <strong>{String(receiptItem.status).replace(/_/g, ' ')}</strong></div>
            </div>
            <div className="space-y-1.5 border-t border-[#EBEBEB] pt-2">
              <p className="font-extrabold text-[#057A70]">Returned Items &amp; Inspection</p>
              {(receiptItem.returned_items || []).map((r: any, i: number) => (
                <div key={i} className="rounded-lg bg-[#F8FAFC] p-2">
                  <div className="flex justify-between gap-2 font-bold">
                    <span>{r.product_name} ({r.sku || r.item_code}) × {r.return_qty}</span>
                    <span>{formatCurrency(r.net_amount)}</span>
                  </div>
                  <p className="text-[10px] text-[#545454]">
                    {r.size_name} / {r.color_name} · {conditionLabel(r.inspection_condition)} · Acc: {r.accepted_qty}, Rej: {r.rejected_qty}
                  </p>
                </div>
              ))}
            </div>
            <div className="space-y-1 border-t border-[#EBEBEB] pt-2 font-bold">
              <div className="flex justify-between"><span>Eligible Refund</span><span>{formatCurrency(receiptItem.eligible_refund_amount || 0)}</span></div>
              <div className="flex justify-between text-[#057A70]"><span>Refunded Amount</span><span>{formatCurrency(receiptItem.refund_amount || 0)}</span></div>
              <div className="flex justify-between text-[11px] text-[#545454]"><span>Refund Method</span><span>{String(receiptItem.refund_method || '—').replace(/_/g, ' ')}</span></div>
              {receiptItem.refund_reference && (
                <div className="flex justify-between text-[11px] text-[#545454]"><span>Txn Reference</span><span className="font-mono">{receiptItem.refund_reference}</span></div>
              )}
              <div className="flex justify-between text-[10px] text-[#6B7280] pt-1 border-t border-[#EBEBEB]">
                <span>Staff: {receiptItem.created_by || '—'}</span>
                <span>Approved By: {receiptItem.approved_by || '—'}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button type="button" onClick={() => downloadReceipt(receiptItem)} className="flex items-center gap-1 rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold cursor-pointer"><RiDownload2Line className="h-3.5 w-3.5" />Download</button>
              <button type="button" onClick={() => window.print()} className="flex items-center gap-1 rounded-xl bg-[#3C9F89] px-4 py-2 font-bold text-white cursor-pointer"><RiPrinterLine className="h-3.5 w-3.5" />Print Receipt</button>
            </div>
          </div>
        </div>
      )}

      {/* Process Refund Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setRefundTarget(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-brand text-base font-extrabold">Process Return Refund</h3>
            <p className="font-semibold text-[#545454]">
              {refundTarget.return_no} · Eligible: <strong>{formatCurrency(refundTarget.eligible_refund_amount || 0)}</strong>
            </p>
            <select value={modalRefundMethod} onChange={(e) => setModalRefundMethod(e.target.value as any)} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold">
              <option value="CASH">Cash Refund (Deduct from Register)</option>
              <option value="ORIGINAL_PAYMENT">Original Payment Method</option>
              {refundTarget.customer_id && <option value="STORE_CREDIT">Store Credit / Wallet</option>}
            </select>
            {modalRefundMethod === 'ORIGINAL_PAYMENT' && (
              <>
                <input value={modalRefundRef} onChange={(e) => setModalRefundRef(e.target.value)} placeholder="Payment Refund Transaction Reference" className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold" />
                <label className="flex items-center gap-2 text-[11px] font-semibold text-[#545454]">
                  <input type="checkbox" checked={modalConfirm} onChange={(e) => setModalConfirm(e.target.checked)} className="accent-[#3C9F89]" />
                  Confirm refund succeeded (otherwise stays Pending)
                </label>
              </>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="rounded-xl border border-[#EBEBEB] px-3 py-1.5 font-bold cursor-pointer">Cancel</button>
              <button type="button" disabled={processingAction} onClick={handleRefundConfirm} className="rounded-xl bg-[#3C9F89] px-4 py-1.5 font-bold text-white disabled:opacity-50 cursor-pointer">
                Confirm Refund
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setRejectTarget(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-brand text-base font-extrabold text-red-700">Reject Sale Return</h3>
            <p className="font-semibold text-[#545454]">{rejectTarget.return_no}</p>
            <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Reason for rejection..." className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="rounded-xl border border-[#EBEBEB] px-3 py-1.5 font-bold cursor-pointer">Cancel</button>
              <button type="button" disabled={processingAction} onClick={handleRejectConfirm} className="rounded-xl bg-red-600 px-4 py-1.5 font-bold text-white disabled:opacity-50 cursor-pointer">
                Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
