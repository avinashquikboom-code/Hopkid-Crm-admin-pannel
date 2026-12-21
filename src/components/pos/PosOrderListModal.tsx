import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatCurrency, getToken } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ThermalReceiptModal, type ThermalInvoiceData } from './ThermalReceipt';
import {
  RiCloseLine,
  RiDownload2Line,
  RiEditLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiFileList3Line,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiWhatsappLine,
} from '../common/FaIcons';

interface PosOrderListModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultBranchId?: number | string | null;
  refreshSignal?: number;
}

interface InvoiceRow {
  id: number;
  invoice_no: string;
  invoice_date: string;
  customer_id?: number | null;
  customer_name: string;
  customer_mobile?: string | null;
  salesman_id?: number | null;
  salesman_code?: string | null;
  salesman_name?: string | null;
  branch_id?: number | null;
  branch_name?: string | null;
  created_by_name?: string | null;
  ref_no?: string | null;
  notes?: string | null;
  payment_mode: string;
  payment_status?: string;
  status: string;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  items?: any[];
  adjustments?: Record<string, any> | null;
  cancel_reason?: string | null;
  cancelled_by?: string | null;
  cancelled_at?: string | null;
  branch_address?: string | null;
  branch_city?: string | null;
  branch_state?: string | null;
  branch_phone?: string | null;
  branch_email?: string | null;
  branch_gstin?: string | null;
}

const CRM_API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  (import.meta.env.VITE_CRM_API_URL as string | undefined)?.replace(/\/$/, '') ||
  (import.meta.env.DEV ? '/api/v1/crm' : 'https://api.hopkid.hariharibol.com/api/v1/crm');

const PAYMENT_MODE_BADGES: Record<string, { label: string; className: string }> = {
  CASH: { label: 'Cash', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  UPI: { label: 'UPI', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  CARD: { label: 'Card', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  MULTIPLE: { label: 'Multiple', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  ONLINE: { label: 'Online', className: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  CREDIT: { label: 'Credit / Pay Later', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  PAY_LATER: { label: 'Credit / Pay Later', className: 'bg-amber-50 text-amber-700 border-amber-200' },
};

const getPaymentBadge = (mode: string) => {
  const key = String(mode || 'CASH').toUpperCase();
  return (
    PAYMENT_MODE_BADGES[key] || {
      label: key.replace(/_/g, ' '),
      className: 'bg-slate-50 text-slate-700 border-slate-200',
    }
  );
};

const getStatusBadge = (status: string) => {
  const key = String(status || 'COMPLETED').toUpperCase();
  if (key === 'CANCELLED') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (key === 'HOLD') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-[#EBF7F4] text-[#057A70] border-[#3C9F89]/30';
};

export const PosOrderListModal: React.FC<PosOrderListModalProps> = ({
  isOpen,
  onClose,
  defaultBranchId = null,
  refreshSignal = 0,
}) => {
  const { branches } = useAuth();

  const [items, setItems] = useState<InvoiceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [createdByOptions, setCreatedByOptions] = useState<string[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [branchId, setBranchId] = useState<string>(defaultBranchId ? String(defaultBranchId) : '');
  const [paymentMode, setPaymentMode] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createdBy, setCreatedBy] = useState('ALL');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const [viewData, setViewData] = useState<{ invoice: InvoiceRow; items: any[]; branch: any } | null>(null);
  const [printData, setPrintData] = useState<ThermalInvoiceData | null>(null);
  const [editInvoice, setEditInvoice] = useState<InvoiceRow | null>(null);
  const [editForm, setEditForm] = useState({
    customer_name: '',
    customer_mobile: '',
    salesman_name: '',
    payment_mode: 'CASH',
    ref_no: '',
    notes: '',
  });
  const [editSaving, setEditSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<InvoiceRow | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const showToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 3200);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !viewData && !printData && !editInvoice && !cancelTarget) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, viewData, printData, editInvoice, cancelTarget]);

  const fetchInvoices = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(page));
      qs.set('limit', String(limit));
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      if (branchId) qs.set('branchId', branchId);
      if (paymentMode && paymentMode !== 'ALL') qs.set('paymentMode', paymentMode);
      if (statusFilter && statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (createdBy && createdBy !== 'ALL') qs.set('createdBy', createdBy);

      const res = await apiRequest<{
        items: InvoiceRow[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        filters?: { createdByOptions?: string[] };
      }>(`/pos/invoices?${qs.toString()}`);

      setItems(Array.isArray(res.items) ? res.items : []);
      setTotal(Number(res.total || 0));
      setTotalPages(Math.max(1, Number(res.totalPages || 1)));
      if (res.filters?.createdByOptions) {
        setCreatedByOptions(res.filters.createdByOptions);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load POS orders.');
    } finally {
      setLoading(false);
    }
  }, [isOpen, page, limit, debouncedSearch, startDate, endDate, branchId, paymentMode, statusFilter, createdBy, refreshSignal]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  if (!isOpen) return null;

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStartDate('');
    setEndDate('');
    setBranchId('');
    setPaymentMode('ALL');
    setStatusFilter('ALL');
    setCreatedBy('ALL');
    setPage(1);
  };

  const handleViewInvoice = async (row: InvoiceRow) => {
    setBusyId(row.id);
    try {
      const res = await apiRequest<{ invoice: InvoiceRow; items: any[]; branch: any }>(`/pos/invoices/${row.id}`);
      setViewData(res);
    } catch (err: any) {
      showToast(err?.message || 'Unable to load invoice details.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePrintInvoice = async (row: InvoiceRow) => {
    setBusyId(row.id);
    try {
      const res = await apiRequest<{
        invoice: InvoiceRow;
        items: any[];
        branch: any;
        adjustments?: any;
      }>(`/pos/invoices/${row.id}/print`);
      setPrintData({
        invoice: res.invoice,
        items: res.items || [],
        branch: res.branch || null,
        adjustments: res.adjustments || {},
        isReprint: true,
      });
    } catch (err: any) {
      showToast(err?.message || 'Unable to prepare thermal invoice.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadPdf = async (row: InvoiceRow) => {
    setBusyId(row.id);
    try {
      const token = getToken();
      const resp = await fetch(`${CRM_API_BASE}/pos/invoices/${row.id}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error(`PDF download failed (${resp.status})`);
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Invoice-${row.invoice_no}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded Invoice-${row.invoice_no}.pdf`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to download PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const handleWhatsAppShare = (row: InvoiceRow) => {
    const rawPhone = String(row.customer_mobile || '').replace(/\D/g, '');
    if (!rawPhone) {
      showToast('No customer mobile number recorded on this invoice.');
      return;
    }
    const phone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const msg = [
      `Hello ${row.customer_name || 'Customer'},`,
      `Thank you for shopping at Hopkid!`,
      ``,
      `Invoice No: ${row.invoice_no}`,
      `Date: ${row.invoice_date}`,
      `Amount: ${formatCurrency(row.total_amount)}`,
      `Payment Mode: ${getPaymentBadge(row.payment_mode).label}`,
      `Status: ${row.status}`,
      ``,
      `We look forward to seeing you again!`,
    ].join('\n');
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const openEditModal = (row: InvoiceRow) => {
    setEditInvoice(row);
    setEditForm({
      customer_name: row.customer_name || '',
      customer_mobile: row.customer_mobile || '',
      salesman_name: row.salesman_name || '',
      payment_mode: String(row.payment_mode || 'CASH').toUpperCase(),
      ref_no: row.ref_no || '',
      notes: row.notes || '',
    });
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editInvoice) return;
    setEditSaving(true);
    try {
      await apiRequest(`/pos/invoices/${editInvoice.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      });
      setEditInvoice(null);
      showToast(`Invoice ${editInvoice.invoice_no} updated.`);
      fetchInvoices();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update invoice.');
    } finally {
      setEditSaving(false);
    }
  };

  const submitCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || !cancelReason.trim()) return;
    setCancelling(true);
    try {
      await apiRequest(`/pos/invoices/${cancelTarget.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      setCancelTarget(null);
      setCancelReason('');
      showToast(`Invoice ${cancelTarget.invoice_no} cancelled.`);
      fetchInvoices();
    } catch (err: any) {
      showToast(err?.message || 'Failed to cancel invoice.');
    } finally {
      setCancelling(false);
    }
  };

  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 no-print">
      <div className="flex w-[95vw] sm:w-[90vw] xl:w-[88vw] max-w-[1440px] max-h-[90vh] flex-col rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl overflow-hidden">
        {/* Fixed Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-white px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
              <RiFileList3Line className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-[#1F2937]">Order List</h2>
                <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-bold text-[#057A70] tabular-nums">
                  {total} {total === 1 ? 'Invoice' : 'Invoices'}
                </span>
              </div>
              <p className="text-[11px] text-[#6B7280]">
                All authorized POS invoices synced directly from PostgreSQL
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {actionToast && (
              <span className="hidden sm:inline-flex items-center rounded-lg bg-[#EBF7F4] px-3 py-1 text-xs font-bold text-[#057A70] border border-[#3C9F89]/30">
                {actionToast}
              </span>
            )}
            <button
              type="button"
              onClick={fetchInvoices}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#374151] hover:border-[#3C9F89] hover:text-[#3C9F89] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors cursor-pointer"
              aria-label="Close Order List"
            >
              <RiCloseLine className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="border-b border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3 shrink-0 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
            <div className="relative lg:col-span-2">
              <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search invoice no, customer, mobile, salesman..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 py-2 text-xs font-medium text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              />
            </div>

            <input
              type="date"
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-medium text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              aria-label="Start Date"
              title="From Date"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-medium text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              aria-label="End Date"
              title="To Date"
            />

            <select
              value={branchId}
              onChange={(e) => { setBranchId(e.target.value); setPage(1); }}
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-medium text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
            >
              <option value="">All Branches</option>
              {branches.map((b: any) => (
                <option key={b.id} value={String(b.id)}>{b.name}</option>
              ))}
            </select>

            <select
              value={paymentMode}
              onChange={(e) => { setPaymentMode(e.target.value); setPage(1); }}
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-medium text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
            >
              <option value="ALL">All Payment Modes</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="MULTIPLE">Multiple Payment</option>
              <option value="ONLINE">Online Payment</option>
              <option value="CREDIT">Credit / Pay Later</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="HOLD">Hold</option>
              </select>

              <select
                value={createdBy}
                onChange={(e) => { setCreatedBy(e.target.value); setPage(1); }}
                className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              >
                <option value="ALL">All Created By</option>
                {createdByOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#6B7280] hover:border-[#3C9F89] hover:text-[#3C9F89] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        </div>

        {/* Scrollable Invoice Table */}
        <div className="flex-1 overflow-auto min-h-0">
          {error ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <RiErrorWarningLine className="h-10 w-10 text-rose-500 mb-2" />
              <p className="text-sm font-bold text-[#1F2937]">Failed to load invoices</p>
              <p className="text-xs text-[#6B7280] mt-1 mb-4">{error}</p>
              <button
                type="button"
                onClick={fetchInvoices}
                className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white hover:bg-[#318572] cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#EBF7F4] text-[#057A70]">
                <tr>
                  <th className="px-3.5 py-2.5 font-extrabold w-12">Sr.</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Invoice No</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Date</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Customer</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Mobile No</th>
                  <th className="px-3.5 py-2.5 font-extrabold text-right">Amount</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Mode</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Salesman</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Created By</th>
                  <th className="px-3.5 py-2.5 font-extrabold text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {loading && items.length === 0 ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      {Array.from({ length: 10 }).map((__, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-3">
                          <div className="h-3.5 rounded bg-[#E5E7EB]" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-16 text-center">
                      <RiFileList3Line className="mx-auto h-10 w-10 text-[#D1D5DB] mb-2" />
                      <p className="text-sm font-bold text-[#374151]">No invoices found</p>
                      <p className="text-xs text-[#6B7280] mt-1">
                        Try adjusting your search or filter criteria.
                      </p>
                    </td>
                  </tr>
                ) : (
                  items.map((row, idx) => {
                    const badge = getPaymentBadge(row.payment_mode);
                    const isCancelled = String(row.status).toUpperCase() === 'CANCELLED';
                    return (
                      <tr
                        key={row.id}
                        className={`hover:bg-[#F9FAFB] transition-colors ${isCancelled ? 'opacity-65' : ''}`}
                      >
                        <td className="px-3.5 py-2.5 font-semibold text-[#6B7280] tabular-nums">
                          {startIdx + idx}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleViewInvoice(row)}
                            className="font-extrabold text-[#057A70] hover:underline cursor-pointer"
                          >
                            {row.invoice_no}
                          </button>
                          {isCancelled && (
                            <span className="ml-1.5 inline-flex rounded border border-rose-200 bg-rose-50 px-1.5 py-0.2 text-[9px] font-bold text-rose-700">
                              CANCELLED
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#374151] tabular-nums whitespace-nowrap">
                          {row.invoice_date}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-[#1F2937]">
                          {row.customer_name || 'Walk-in Customer'}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#4B5563] tabular-nums">
                          {row.customer_mobile || '—'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-extrabold text-[#1F2937] tabular-nums">
                          {formatCurrency(row.total_amount)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-[#374151]">
                          {row.salesman_name || '—'}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#6B7280]">
                          {row.created_by_name || '—'}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewInvoice(row)}
                              disabled={busyId === row.id}
                              title="View Invoice"
                              className="rounded-lg p-1.5 text-[#4B5563] hover:bg-[#EBF7F4] hover:text-[#057A70] cursor-pointer"
                            >
                              <RiEyeLine className="h-3.5 w-3.5" />
                            </button>
                            {!isCancelled && (
                              <button
                                type="button"
                                onClick={() => openEditModal(row)}
                                title="Edit Invoice"
                                className="rounded-lg p-1.5 text-[#4B5563] hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                              >
                                <RiEditLine className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handlePrintInvoice(row)}
                              disabled={busyId === row.id}
                              title="Print Thermal Receipt (58mm/80mm)"
                              className="rounded-lg p-1.5 text-[#4B5563] hover:bg-sky-50 hover:text-sky-700 cursor-pointer"
                            >
                              <RiPrinterLine className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadPdf(row)}
                              disabled={busyId === row.id}
                              title="Download PDF"
                              className="rounded-lg p-1.5 text-[#4B5563] hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                            >
                              <RiDownload2Line className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleWhatsAppShare(row)}
                              title="Share on WhatsApp"
                              className="rounded-lg p-1.5 text-[#4B5563] hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                            >
                              <RiWhatsappLine className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Fixed Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-2.5 text-xs shrink-0">
          <div className="flex items-center gap-3 text-[#6B7280]">
            <span>
              Showing <strong className="text-[#1F2937]">{startIdx}–{endIdx}</strong> of{' '}
              <strong className="text-[#1F2937]">{total}</strong>
            </span>
            <label className="inline-flex items-center gap-1.5">
              <span>Per page:</span>
              <select
                value={limit}
                onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-semibold text-[#1F2937]"
              >
                {[10, 20, 50, 100].map((sz) => (
                  <option key={sz} value={sz}>{sz}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 font-bold text-[#374151] hover:border-[#3C9F89] disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <span className="font-bold text-[#1F2937] tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 font-bold text-[#374151] hover:border-[#3C9F89] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* View Invoice Details Modal */}
      {viewData && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-[#1F2937]">
                  Invoice {viewData.invoice.invoice_no}
                </h3>
                <p className="text-[11px] text-[#6B7280]">
                  {viewData.invoice.invoice_date} · {viewData.branch?.name || viewData.invoice.branch_name}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getStatusBadge(viewData.invoice.status)}`}>
                  {viewData.invoice.status}
                </span>
                <button
                  type="button"
                  onClick={() => setViewData(null)}
                  className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer"
                >
                  <RiCloseLine className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-3">
                <div><span className="block text-[#6B7280]">Customer</span><strong className="text-[#1F2937]">{viewData.invoice.customer_name}</strong></div>
                <div><span className="block text-[#6B7280]">Mobile</span><strong className="text-[#1F2937]">{viewData.invoice.customer_mobile || '—'}</strong></div>
                <div><span className="block text-[#6B7280]">Salesman</span><strong className="text-[#1F2937]">{viewData.invoice.salesman_name || '—'}</strong></div>
                <div><span className="block text-[#6B7280]">Payment Mode</span><strong className="text-[#1F2937]">{getPaymentBadge(viewData.invoice.payment_mode).label}</strong></div>
                <div><span className="block text-[#6B7280]">Created By</span><strong className="text-[#1F2937]">{viewData.invoice.created_by_name || '—'}</strong></div>
                <div><span className="block text-[#6B7280]">Ref No</span><strong className="text-[#1F2937]">{viewData.invoice.ref_no || '—'}</strong></div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EBF7F4] text-[#057A70]">
                    <tr>
                      <th className="px-3 py-2 font-bold">Item</th>
                      <th className="px-3 py-2 font-bold text-center">Qty</th>
                      <th className="px-3 py-2 font-bold text-right">MRP</th>
                      <th className="px-3 py-2 font-bold text-right">Rate</th>
                      <th className="px-3 py-2 font-bold text-right">Net Amt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {viewData.items.map((it: any, i: number) => {
                      const qty = Number(it.qty || 1);
                      const mrp = Number(it.mrp ?? it.unit_cost ?? it.selling_price ?? 0);
                      const rate = Number(it.unit_cost ?? it.selling_price ?? mrp);
                      const net = Number(it.net_amount ?? it.total ?? rate * qty);
                      return (
                        <tr key={i}>
                          <td className="px-3 py-2 font-semibold text-[#1F2937]">{it.product_name || it.name || it.item_code || 'Item'}</td>
                          <td className="px-3 py-2 text-center tabular-nums">{qty}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(mrp)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(rate)}</td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(net)}</td>
                        </tr>
                      );
                    })}
                    {viewData.items.length === 0 && (
                      <tr><td colSpan={5} className="px-3 py-4 text-center text-[#6B7280]">No line items recorded.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col items-end gap-1 text-xs">
                <div className="flex w-56 justify-between"><span className="text-[#6B7280]">Grand Total</span><strong className="text-sm text-[#057A70]">{formatCurrency(viewData.invoice.total_amount)}</strong></div>
                <div className="flex w-56 justify-between"><span className="text-[#6B7280]">Paid Amount</span><strong>{formatCurrency(viewData.invoice.paid_amount)}</strong></div>
                <div className="flex w-56 justify-between"><span className="text-[#6B7280]">Balance Due</span><strong className={Number(viewData.invoice.due_amount) > 0 ? 'text-rose-600' : ''}>{formatCurrency(viewData.invoice.due_amount)}</strong></div>
              </div>

              {viewData.invoice.cancel_reason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700">
                  <p className="font-bold">Cancelled by {viewData.invoice.cancelled_by || 'Admin'}</p>
                  <p className="mt-0.5">Reason: {viewData.invoice.cancel_reason}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3">
              <div>
                {String(viewData.invoice.status).toUpperCase() !== 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={() => { setCancelTarget(viewData.invoice); setViewData(null); }}
                    className="rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Cancel Invoice
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleWhatsAppShare(viewData.invoice)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  <RiWhatsappLine className="h-3.5 w-3.5" /> WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(viewData.invoice)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#374151] hover:border-[#3C9F89] cursor-pointer"
                >
                  <RiDownload2Line className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintInvoice(viewData.invoice)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#318572] cursor-pointer"
                >
                  <RiPrinterLine className="h-3.5 w-3.5" /> Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Invoice Modal (Non-destructive metadata edit) */}
      {editInvoice && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={submitEdit} className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-2">
              <h3 className="text-sm font-extrabold text-[#1F2937]">Edit {editInvoice.invoice_no}</h3>
              <button type="button" onClick={() => setEditInvoice(null)} className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer"><RiCloseLine className="h-4 w-4" /></button>
            </div>
            <p className="text-[11px] text-[#6B7280]">
              Invoice totals ({formatCurrency(editInvoice.total_amount)}) and line items are locked to preserve financial integrity.
            </p>
            <div>
              <label className="block font-bold mb-1">Customer Name</label>
              <input value={editForm.customer_name} onChange={(e) => setEditForm({ ...editForm, customer_name: e.target.value })} className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:border-[#3C9F89] focus:outline-none" />
            </div>
            <div>
              <label className="block font-bold mb-1">Customer Mobile</label>
              <input value={editForm.customer_mobile} onChange={(e) => setEditForm({ ...editForm, customer_mobile: e.target.value })} className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:border-[#3C9F89] focus:outline-none" />
            </div>
            <div>
              <label className="block font-bold mb-1">Salesman Name</label>
              <input value={editForm.salesman_name} onChange={(e) => setEditForm({ ...editForm, salesman_name: e.target.value })} className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:border-[#3C9F89] focus:outline-none" />
            </div>
            <div>
              <label className="block font-bold mb-1">Payment Mode</label>
              <select value={editForm.payment_mode} onChange={(e) => setEditForm({ ...editForm, payment_mode: e.target.value })} className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:border-[#3C9F89] focus:outline-none">
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="MULTIPLE">Multiple Payment</option>
                <option value="ONLINE">Online Payment</option>
                <option value="CREDIT">Credit / Pay Later</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Reference No</label>
              <input value={editForm.ref_no} onChange={(e) => setEditForm({ ...editForm, ref_no: e.target.value })} className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:border-[#3C9F89] focus:outline-none" />
            </div>
            <div>
              <label className="block font-bold mb-1">Notes</label>
              <textarea rows={2} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:border-[#3C9F89] focus:outline-none" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditInvoice(null)} className="rounded-xl border border-[#E5E7EB] px-4 py-2 font-bold text-[#4B5563] cursor-pointer">Cancel</button>
              <button type="submit" disabled={editSaving} className="rounded-xl bg-[#3C9F89] px-4 py-2 font-bold text-white hover:bg-[#318572] disabled:opacity-60 cursor-pointer">
                {editSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Invoice Modal (with required reason & audit trail) */}
      {cancelTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={submitCancel} className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-rose-700">Cancel Invoice {cancelTarget.invoice_no}?</h3>
            <p className="text-[#6B7280]">
              Invoices cannot be permanently deleted. Cancelling keeps the historical record with a full audit trail.
            </p>
            <div>
              <label className="block font-bold mb-1">Cancellation Reason *</label>
              <textarea
                required
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Enter reason for cancellation..."
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => { setCancelTarget(null); setCancelReason(''); }} className="rounded-xl border border-[#E5E7EB] px-4 py-2 font-bold text-[#4B5563] cursor-pointer">Back</button>
              <button type="submit" disabled={cancelling || !cancelReason.trim()} className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer">
                {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Thermal Receipt Print Preview */}
      {printData && (
        <div className="fixed inset-0 z-[70]">
          <ThermalReceiptModal data={printData} onClose={() => setPrintData(null)} />
        </div>
      )}
    </div>
  );
};
