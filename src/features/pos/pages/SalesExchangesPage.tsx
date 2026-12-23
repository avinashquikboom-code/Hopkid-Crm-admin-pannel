import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiDownload2Line,
  RiExchangeLine,
  RiEyeLine,
  RiHistoryLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiSubtractLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';
import { inventoryApi } from '@/features/inventory/api';
import { posApi } from '@/features/pos/api';

const RETURN_REASONS = [
  'Damaged Product',
  'Wrong Product',
  'Size Issue',
  'Color Issue',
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

export const SalesExchangesPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeBranchId, branches } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'NEW' | 'HISTORY'>('NEW');

  // Lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupDate, setLookupDate] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [selections, setSelections] = useState<Record<number, ReturnSelection>>({});

  // Replacement items state
  const [variantQuery, setVariantQuery] = useState('');
  const [variantResults, setVariantResults] = useState<any[]>([]);
  const [exchangeItems, setExchangeItems] = useState<ExchangeCartItem[]>([]);

  // Payment / Refund state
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

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLookupLoading(true);
    try {
      const res = await posApi.lookupExchangeInvoices({ q: lookupQuery.trim(), date: lookupDate });
      setLookupResults(res.items || []);
      if ((res.items || []).length === 1) {
        selectInvoice(res.items[0]);
      } else if ((res.items || []).length === 0) {
        showToast('No completed invoices found matching your search.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to lookup invoice', 'error');
    } finally {
      setLookupLoading(false);
    }
  };

  const selectInvoice = (inv: any) => {
    setSelectedInvoice(inv);
    const map: Record<number, ReturnSelection> = {};
    (inv.items || []).forEach((it: any, idx: number) => {
      map[idx] = {
        selected: false,
        qty: it.returnable_qty > 0 ? 1 : 0,
        reason: 'Size Issue',
        condition: 'SELLABLE',
      };
    });
    setSelections(map);
    setExchangeItems([]);
    setNotes('');
  };

  useEffect(() => {
    const q = variantQuery.trim();
    if (q.length < 2) {
      setVariantResults([]);
      return;
    }
    const timer = setTimeout(() => {
      inventoryApi
        .listVariants(q)
        .then((res) => setVariantResults(res.items || []))
        .catch(() => setVariantResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [variantQuery]);

  const addExchangeVariant = (v: any) => {
    const existing = exchangeItems.find((e) => e.variant_id === v.id);
    if (existing) {
      if (existing.qty >= Number(v.stock_qty || 0)) {
        showToast(`Only ${v.stock_qty} unit(s) available for ${v.item_code}.`, 'error');
        return;
      }
      setExchangeItems((prev) => prev.map((e) => (e.variant_id === v.id ? { ...e, qty: e.qty + 1 } : e)));
    } else {
      if (Number(v.stock_qty || 0) <= 0) {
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
          stock_qty: Number(v.stock_qty || 0),
          qty: 1,
        },
      ]);
    }
    setVariantQuery('');
    setVariantResults([]);
  };

  const summary = useMemo(() => {
    let returnGross = 0;
    let returnDisc = 0;
    let returnTax = 0;
    let returnCredit = 0;
    const selectedLines: any[] = [];

    if (selectedInvoice) {
      (selectedInvoice.items || []).forEach((it: any, idx: number) => {
        const sel = selections[idx];
        if (!sel?.selected || sel.qty <= 0) return;
        const qty = Math.min(sel.qty, it.returnable_qty);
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
    for (const ex of exchangeItems) {
      const lineNet = ex.unit_price * ex.qty;
      newGross += lineNet;
      newTotal += lineNet;
      newTax += lineNet - lineNet / (1 + ex.tax_rate / 100);
    }

    const diff = Number((newTotal - returnCredit).toFixed(2));
    return {
      selectedLines,
      returnGross,
      returnDisc,
      returnTax,
      returnCredit,
      newGross,
      newDisc: 0,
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
      showToast('Select at least one product to return.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `ex-${selectedInvoice.id}-${summary.selectedLines.map((l) => `${l.variant_id || l.item_code}:${l.return_qty}`).join(',')}-${exchangeItems.map((e) => `${e.variant_id}:${e.qty}`).join(',')}-${Date.now()}`;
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
        idempotency_key: idempotencyKey,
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
    const text = [
      'HOPKID RETURN & EXCHANGE RECEIPT',
      `Return ID: ${item.return_id}`,
      `Exchange No: ${item.exchange_no}`,
      `Original Invoice: ${item.invoice_no}`,
      `Date: ${item.exchange_date}`,
      `Branch: ${item.branch_name || '—'}`,
      `Customer: ${item.customer_name} (${item.customer_mobile || '—'})`,
      `Status: ${item.status} | Refund Status: ${item.refund_status || 'N/A'}`,
      '',
      'RETURNED ITEMS:',
      ...(item.returned_items || []).map((r: any) => `- ${r.product_name} (${r.item_code}) x${r.return_qty} [${r.condition}] — ${r.reason} = ₹${r.net_amount}`),
      '',
      'EXCHANGE ITEMS:',
      ...(item.exchange_items || []).map((e: any) => `- ${e.product_name} (${e.item_code}) x${e.qty} = ₹${e.net_amount}`),
      '',
      `Total Return Credit: ₹${item.return_amount}`,
      `New Exchange Total: ₹${item.new_amount}`,
      `Additional Paid: ₹${item.additional_payment || 0}`,
      `Refund Owed: ₹${item.refund_amount || 0}`,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.return_id || item.exchange_no}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
            <RiExchangeLine className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
              Order Return &amp; Sales Exchange
            </h1>
            <p className="text-xs font-semibold text-[#545454]">
              Process returns, damaged stock, replacements, refunds, and exchange receipts.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/POS/Pos1')}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4]"
          >
            <RiArrowLeftLine className="h-4 w-4" />
            Back to POS
          </button>
          <div className="flex overflow-hidden rounded-xl border border-[#EBEBEB] bg-white p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab('NEW')}
              className={`rounded-lg px-3 py-1.5 cursor-pointer ${tab === 'NEW' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}
            >
              New Return / Exchange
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
        <div className="space-y-5">
          {/* 1. Original Bill Lookup */}
          <form onSubmit={handleLookup} className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="relative sm:col-span-2">
                <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="Scan barcode or search Invoice No, Mobile, Order ID..."
                  className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>
              <input
                type="date"
                value={lookupDate}
                onChange={(e) => setLookupDate(e.target.value)}
                className="h-10 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-bold text-white hover:bg-[#057A70] disabled:opacity-60 cursor-pointer"
              >
                {lookupLoading && <RiRefreshLine className="h-4 w-4 animate-spin" />}
                Find Bill
              </button>
            </div>

            {!selectedInvoice && lookupResults.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {lookupResults.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => selectInvoice(inv)}
                    className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-3 text-left text-xs hover:border-[#3C9F89] hover:bg-[#EBF7F4]/50 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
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
              {/* 2. Original Bill Header & Items */}
              <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] pb-3">
                  <div>
                    <h2 className="font-brand text-sm font-bold text-[#242424]">
                      Original Bill: <span className="font-mono text-[#057A70]">{selectedInvoice.invoice_no}</span>
                    </h2>
                    <p className="text-[11px] font-semibold text-[#545454]">
                      {selectedInvoice.invoice_date} · {selectedInvoice.customer_name} ({selectedInvoice.customer_mobile || '—'}) · {selectedInvoice.branch_name} · {selectedInvoice.payment_mode}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-xs font-extrabold text-[#057A70]">
                      Bill Total: {formatCurrency(selectedInvoice.grand_total)}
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
                  <table className="w-full min-w-[980px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase text-[#545454]">
                        <th className="px-3 py-2.5">Select</th>
                        <th className="px-3 py-2.5">Item / Code</th>
                        <th className="px-3 py-2.5">Size / Color</th>
                        <th className="px-3 py-2.5 text-center">Bought / Ret / Left</th>
                        <th className="px-3 py-2.5 text-right">Unit Price</th>
                        <th className="px-3 py-2.5 text-right">Disc / Tax</th>
                        <th className="px-3 py-2.5 text-right">Net Amt</th>
                        <th className="px-3 py-2.5">Return Qty</th>
                        <th className="px-3 py-2.5">Reason</th>
                        <th className="px-3 py-2.5">Condition</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EBEBEB]">
                      {(selectedInvoice.items || []).map((it: any, idx: number) => {
                        const sel = selections[idx] || { selected: false, qty: 0, reason: 'Size Issue', condition: 'SELLABLE' as const };
                        const disabled = it.returnable_qty <= 0;
                        return (
                          <tr key={idx} className={sel.selected ? 'bg-[#EBF7F4]/40' : ''}>
                            <td className="px-3 py-2.5">
                              <input
                                type="checkbox"
                                disabled={disabled}
                                checked={sel.selected}
                                onChange={(e) =>
                                  setSelections((prev) => ({
                                    ...prev,
                                    [idx]: { ...sel, selected: e.target.checked, qty: e.target.checked ? Math.max(1, sel.qty) : sel.qty },
                                  }))
                                }
                                className="h-4 w-4 accent-[#3C9F89]"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-bold text-[#242424]">{it.product_name}</p>
                              <p className="font-mono text-[10px] text-[#057A70]">{it.item_code}</p>
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-[#545454]">{it.size_name} / {it.color_name}</td>
                            <td className="px-3 py-2.5 text-center font-bold">
                              {it.purchased_qty} / <span className="text-[#A7144C]">{it.returned_qty}</span> / <span className="text-[#057A70]">{it.returnable_qty}</span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold">{formatCurrency(it.unit_price)}</td>
                            <td className="px-3 py-2.5 text-right text-[11px] text-[#545454]">
                              {formatCurrency(it.discount_amount)} / {it.tax_rate}%
                            </td>
                            <td className="px-3 py-2.5 text-right font-extrabold">{formatCurrency(it.net_amount)}</td>
                            <td className="px-3 py-2.5">
                              <input
                                type="number"
                                min={1}
                                max={it.returnable_qty}
                                disabled={disabled || !sel.selected}
                                value={sel.qty}
                                onChange={(e) =>
                                  setSelections((prev) => ({
                                    ...prev,
                                    [idx]: { ...sel, qty: Math.max(1, Math.min(it.returnable_qty, Number(e.target.value) || 1)) },
                                  }))
                                }
                                className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-bold disabled:bg-[#F3F4F6]"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <select
                                disabled={disabled || !sel.selected}
                                value={sel.reason}
                                onChange={(e) => setSelections((prev) => ({ ...prev, [idx]: { ...sel, reason: e.target.value } }))}
                                className="h-8 rounded-lg border border-[#EBEBEB] px-2 text-[11px] font-semibold disabled:bg-[#F3F4F6]"
                              >
                                {RETURN_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                              </select>
                            </td>
                            <td className="px-3 py-2.5">
                              <select
                                disabled={disabled || !sel.selected}
                                value={sel.condition}
                                onChange={(e) => setSelections((prev) => ({ ...prev, [idx]: { ...sel, condition: e.target.value as 'SELLABLE' | 'DAMAGED' } }))}
                                className="h-8 rounded-lg border border-[#EBEBEB] px-2 text-[11px] font-semibold disabled:bg-[#F3F4F6]"
                              >
                                <option value="SELLABLE">Sellable (Restock)</option>
                                <option value="DAMAGED">Damaged</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 3. New Exchange Products + Summary */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm lg:col-span-2 space-y-4">
                  <h2 className="border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
                    New Exchange Products (Optional)
                  </h2>
                  <div className="relative">
                    <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    <input
                      value={variantQuery}
                      onChange={(e) => setVariantQuery(e.target.value)}
                      placeholder="Scan barcode or search replacement product name / SKU..."
                      className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                    />
                    {variantResults.length > 0 && (
                      <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-[#EBEBEB] bg-white shadow-xl">
                        {variantResults.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => addExchangeVariant(v)}
                            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs hover:bg-[#EBF7F4] cursor-pointer"
                          >
                            <div>
                              <p className="font-bold text-[#242424]">{v.product_name}</p>
                              <p className="font-mono text-[10px] text-[#057A70]">{v.item_code} · {v.size_name || 'Free'} / {v.color_name || 'Default'} · Stock: {v.stock_qty}</p>
                            </div>
                            <span className="font-extrabold text-[#242424]">{formatCurrency(v.selling_price ?? v.mrp)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {exchangeItems.length > 0 ? (
                    <div className="divide-y divide-[#EBEBEB] rounded-xl border border-[#EBEBEB]">
                      {exchangeItems.map((ex) => (
                        <div key={ex.variant_id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs">
                          <div>
                            <p className="font-bold text-[#242424]">{ex.product_name}</p>
                            <p className="font-mono text-[10px] text-[#057A70]">{ex.item_code} · {ex.size_name} / {ex.color_name}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => setExchangeItems((prev) => prev.map((x) => (x.variant_id === ex.variant_id ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))} className="rounded-lg border border-[#EBEBEB] p-1"><RiSubtractLine className="h-3 w-3" /></button>
                            <span className="w-6 text-center font-extrabold">{ex.qty}</span>
                            <button type="button" onClick={() => setExchangeItems((prev) => prev.map((x) => (x.variant_id === ex.variant_id ? { ...x, qty: Math.min(x.stock_qty, x.qty + 1) } : x)))} className="rounded-lg border border-[#EBEBEB] p-1"><RiAddLine className="h-3 w-3" /></button>
                            <span className="w-20 text-right font-extrabold">{formatCurrency(ex.unit_price * ex.qty)}</span>
                            <button type="button" onClick={() => setExchangeItems((prev) => prev.filter((x) => x.variant_id !== ex.variant_id))} className="rounded-lg p-1 text-[#A7144C] hover:bg-[#FFF2F6]"><RiDeleteBinLine className="h-4 w-4" /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-[#F8FAFC] p-4 text-center text-xs font-semibold text-[#6B7280]">
                      Leave empty for a return-only transaction, or add replacement items above.
                    </p>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#545454]">Notes (Optional)</label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Return/exchange remarks..."
                      className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                </section>

                {/* 4. Exchange Summary */}
                <section className="rounded-2xl border border-[#3C9F89]/30 bg-white p-5 shadow-sm space-y-3 text-xs">
                  <h2 className="border-b border-[#EBEBEB] pb-2.5 font-brand text-sm font-bold text-[#242424]">
                    Exchange Summary
                  </h2>
                  <div className="space-y-1.5 font-semibold text-[#545454]">
                    <div className="flex justify-between"><span>Original Return Amt</span><span>{formatCurrency(summary.returnGross)}</span></div>
                    <div className="flex justify-between"><span>Return Discount Adj.</span><span>-{formatCurrency(summary.returnDisc)}</span></div>
                    <div className="flex justify-between"><span>Return Tax Adj.</span><span>{formatCurrency(summary.returnTax)}</span></div>
                    <div className="flex justify-between border-t border-[#EBEBEB] pt-1.5 font-extrabold text-[#057A70]"><span>Total Return Credit</span><span>{formatCurrency(summary.returnCredit)}</span></div>
                    <div className="flex justify-between pt-2"><span>New Product Amt</span><span>{formatCurrency(summary.newGross)}</span></div>
                    <div className="flex justify-between"><span>New Product Tax</span><span>{formatCurrency(summary.newTax)}</span></div>
                    <div className="flex justify-between border-t border-[#EBEBEB] pt-1.5 font-extrabold text-[#242424]"><span>New Exchange Total</span><span>{formatCurrency(summary.newTotal)}</span></div>
                  </div>

                  {summary.additionalPay > 0 && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2">
                      <div className="flex justify-between font-extrabold text-amber-900">
                        <span>Additional Payable</span>
                        <span>{formatCurrency(summary.additionalPay)}</span>
                      </div>
                      <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as any)} className="h-9 w-full rounded-lg border border-amber-300 bg-white px-2 text-xs font-bold">
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                        <option value="MULTIPLE">Multiple Payment</option>
                      </select>
                    </div>
                  )}

                  {summary.refundAmount > 0 && (
                    <div className="rounded-xl bg-[#EBF7F4] border border-[#3C9F89]/40 p-3 space-y-2">
                      <div className="flex justify-between font-extrabold text-[#057A70]">
                        <span>Refund Amount</span>
                        <span>{formatCurrency(summary.refundAmount)}</span>
                      </div>
                      <select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value as any)} className="h-9 w-full rounded-lg border border-[#3C9F89]/40 bg-white px-2 text-xs font-bold">
                        <option value="CASH">Cash Refund</option>
                        <option value="UPI">UPI Refund</option>
                        <option value="CARD">Card Refund</option>
                        {selectedInvoice.customer_id && <option value="STORE_CREDIT">Store Credit</option>}
                      </select>
                    </div>
                  )}

                  {summary.selectedLines.length > 0 && summary.diff === 0 && (
                    <div className="rounded-xl bg-[#F8FAFC] p-3 text-center font-bold text-[#057A70]">
                      Even Exchange — No payment or refund due.
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting || summary.selectedLines.length === 0}
                    onClick={handleSubmitExchange}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] font-extrabold text-white hover:bg-[#057A70] disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <RiRefreshLine className="h-4 w-4 animate-spin" />}
                    {exchangeItems.length > 0 ? 'Complete Sales Exchange' : 'Complete Return'}
                  </button>
                </section>
              </div>
            </>
          )}
        </div>
      ) : (
        /* History Tab */
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input value={historySearch} onChange={(e) => { setHistorySearch(e.target.value); setHistoryPage(1); }} placeholder="Search Return ID, Invoice, Customer..." className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
            <select value={historyBranch} onChange={(e) => { setHistoryBranch(e.target.value); setHistoryPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold">
              <option value="">All Branches</option>
              {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
            </select>
            <select value={historyStatus} onChange={(e) => { setHistoryStatus(e.target.value); setHistoryPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold">
              <option value="ALL">All Statuses</option>
              <option value="RETURNED">Returned</option>
              <option value="EXCHANGED">Exchanged</option>
              <option value="REFUND_PENDING">Refund Pending</option>
              <option value="REFUNDED">Refunded</option>
            </select>
            <input type="date" value={historyFrom} onChange={(e) => { setHistoryFrom(e.target.value); setHistoryPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
            <input type="date" value={historyTo} onChange={(e) => { setHistoryTo(e.target.value); setHistoryPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold" />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EBEBEB] text-[11px] font-extrabold uppercase text-[#545454]">
                  <th className="py-2.5 pr-3">Return ID</th>
                  <th className="py-2.5 px-3">Original Invoice</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-right">Returned</th>
                  <th className="py-2.5 px-3 text-right">Exchange</th>
                  <th className="py-2.5 px-3 text-right">Refund</th>
                  <th className="py-2.5 px-3 text-right">Add. Pay</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {historyLoading ? (
                  <tr><td colSpan={10} className="py-8 text-center text-[#545454]">Loading history...</td></tr>
                ) : history.length === 0 ? (
                  <tr><td colSpan={10} className="py-8 text-center text-[#545454]">No returns or exchanges recorded yet.</td></tr>
                ) : (
                  history.map((ex) => (
                    <tr key={ex.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-3 font-mono font-extrabold text-[#057A70]">{ex.return_id || ex.exchange_no}</td>
                      <td className="py-3 px-3 font-mono font-semibold">{ex.invoice_no}</td>
                      <td className="py-3 px-3 font-bold text-[#242424]">{ex.customer_name}</td>
                      <td className="py-3 px-3 font-semibold text-[#545454]">{ex.exchange_date}</td>
                      <td className="py-3 px-3 text-right font-semibold">{formatCurrency(ex.return_amount || 0)}</td>
                      <td className="py-3 px-3 text-right font-semibold">{formatCurrency(ex.new_amount || 0)}</td>
                      <td className="py-3 px-3 text-right font-bold text-[#057A70]">{formatCurrency(ex.refund_amount || 0)}</td>
                      <td className="py-3 px-3 text-right font-bold">{formatCurrency(ex.additional_payment || 0)}</td>
                      <td className="py-3 px-3">
                        <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold text-[#057A70]">{ex.refund_status && ex.refund_status !== 'NOT_APPLICABLE' ? ex.refund_status : ex.status}</span>
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => setReceiptItem(ex)} title="View / Print" className="rounded-lg p-1.5 hover:bg-[#EBF7F4] text-[#057A70]"><RiEyeLine className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => downloadSummary(ex)} title="Download" className="rounded-lg p-1.5 hover:bg-[#EBF7F4] text-[#545454]"><RiDownload2Line className="h-3.5 w-3.5" /></button>
                          {Number(ex.refund_amount || 0) > 0 && (
                            <button type="button" onClick={() => { setRefundTarget(ex); setRefundStatusInput(ex.refund_status || 'REFUNDED'); }} title="Track Refund" className="rounded-lg px-2 py-1 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">Refund</button>
                          )}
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
                <button type="button" disabled={historyPage <= 1} onClick={() => setHistoryPage((p) => p - 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40">Prev</button>
                <button type="button" disabled={historyPage >= historyTotalPages} onClick={() => setHistoryPage((p) => p + 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40">Next</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Receipt / Details Modal */}
      {receiptItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setReceiptItem(null)}>
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl text-xs space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <div>
                <h3 className="font-brand text-base font-extrabold text-[#242424]">Return &amp; Exchange Receipt</h3>
                <p className="font-mono text-[11px] font-bold text-[#057A70]">{receiptItem.return_id} · {receiptItem.exchange_no}</p>
              </div>
              <button type="button" onClick={() => setReceiptItem(null)} className="rounded-lg p-1 hover:bg-[#F3F4F6]"><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div><span className="text-[#6B7280]">Original Bill:</span> <strong>{receiptItem.invoice_no}</strong></div>
              <div><span className="text-[#6B7280]">Date:</span> <strong>{receiptItem.exchange_date}</strong></div>
              <div><span className="text-[#6B7280]">Customer:</span> <strong>{receiptItem.customer_name}</strong></div>
              <div><span className="text-[#6B7280]">Branch:</span> <strong>{receiptItem.branch_name || '—'}</strong></div>
            </div>
            <div className="space-y-1 border-t border-[#EBEBEB] pt-2">
              <p className="font-extrabold text-[#A7144C]">Returned Products</p>
              {(receiptItem.returned_items || []).map((r: any, i: number) => (
                <div key={i} className="flex justify-between"><span>{r.product_name} × {r.return_qty} ({r.condition})</span><span className="font-bold">{formatCurrency(r.net_amount)}</span></div>
              ))}
            </div>
            {(receiptItem.exchange_items || []).length > 0 && (
              <div className="space-y-1 border-t border-[#EBEBEB] pt-2">
                <p className="font-extrabold text-[#057A70]">Replacement Products</p>
                {receiptItem.exchange_items.map((e: any, i: number) => (
                  <div key={i} className="flex justify-between"><span>{e.product_name} × {e.qty}</span><span className="font-bold">{formatCurrency(e.net_amount)}</span></div>
                ))}
              </div>
            )}
            <div className="space-y-1 border-t border-[#EBEBEB] pt-2 font-bold">
              <div className="flex justify-between"><span>Total Return Credit</span><span>{formatCurrency(receiptItem.return_amount || 0)}</span></div>
              <div className="flex justify-between"><span>Exchange Total</span><span>{formatCurrency(receiptItem.new_amount || 0)}</span></div>
              <div className="flex justify-between text-[#057A70]"><span>Refund Amount</span><span>{formatCurrency(receiptItem.refund_amount || 0)}</span></div>
              <div className="flex justify-between"><span>Additional Paid</span><span>{formatCurrency(receiptItem.additional_payment || 0)}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => downloadSummary(receiptItem)} className="flex items-center gap-1 rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold"><RiDownload2Line className="h-3.5 w-3.5" />Download</button>
              <button type="button" onClick={() => window.print()} className="flex items-center gap-1 rounded-xl bg-[#3C9F89] px-4 py-2 font-bold text-white"><RiPrinterLine className="h-3.5 w-3.5" />Print Receipt</button>
            </div>
          </div>
        </div>
      )}

      {/* Refund Tracking Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setRefundTarget(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-brand text-base font-extrabold">Update Refund Status</h3>
            <p className="font-semibold text-[#545454]">{refundTarget.return_id} · Refund: <strong>{formatCurrency(refundTarget.refund_amount || 0)}</strong></p>
            <select value={refundStatusInput} onChange={(e) => setRefundStatusInput(e.target.value)} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold">
              <option value="REFUND_PENDING">Refund Pending</option>
              <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
              <option value="REFUNDED">Refunded</option>
            </select>
            <input value={refundRefInput} onChange={(e) => setRefundRefInput(e.target.value)} placeholder="Transaction / UTR Reference (optional)" className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="rounded-xl border border-[#EBEBEB] px-3 py-1.5 font-bold">Cancel</button>
              <button type="button" onClick={handleUpdateRefund} className="rounded-xl bg-[#3C9F89] px-4 py-1.5 font-bold text-white">Save Status</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
