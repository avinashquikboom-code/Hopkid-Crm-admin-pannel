import React, { useCallback, useEffect, useState } from 'react';
import {
  RiCheckLine,
  RiCloseLine,
  RiComputerLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiShoppingBag3Line,
  RiStore2Line,
  RiTruckLine,
  RiWallet3Line,
} from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { posApi } from '@/features/pos/api';
import { salesApi } from '@/features/sales/api';
import type { InvoiceDetail } from '@/schemas';

interface PosOrderRow {
  row_id: string;
  record_type: 'POS_INVOICE' | 'ONLINE_ORDER';
  id: number;
  order_no: string;
  order_date: string;
  created_at: string;
  customer_name: string;
  customer_mobile: string | null;
  customer_email: string | null;
  salesman_name: string | null;
  channel: string;
  branch_id: number | null;
  branch_name: string | null;
  branch_code: string | null;
  payment_mode: string;
  payment_status: string;
  order_status: string;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  item_count: number;
  items: any[];
  delivery_address: Record<string, any> | null;
  delivery_agent_name: string | null;
  delivery_status: string | null;
  payment_txn_id: string | null;
  rejection_reason: string | null;
  cancel_reason: string | null;
  special_instructions: string | null;
  invoice_no: string | null;
}

interface Summary {
  totalOrders: number;
  posCount: number;
  onlineCount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  pendingOnlineCount: number;
  inProgressOnlineCount: number;
  readyOnlineCount: number;
}

const EMPTY_SUMMARY: Summary = {
  totalOrders: 0,
  posCount: 0,
  onlineCount: 0,
  totalAmount: 0,
  paidAmount: 0,
  dueAmount: 0,
  pendingOnlineCount: 0,
  inProgressOnlineCount: 0,
  readyOnlineCount: 0,
};

const CHANNEL_BADGE: Record<string, { label: string; cls: string }> = {
  POS: { label: 'POS', cls: 'bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]' },
  WEBSITE: { label: 'Website', cls: 'bg-[#EBF7F4] text-[#057A70] border border-[#3C9F89]/30' },
  CUSTOMER_APP: { label: 'Customer App', cls: 'bg-indigo-50 text-indigo-700 border border-indigo-200' },
};

const PAYMENT_BADGE: Record<string, string> = {
  PAID: 'bg-[#EBF7F4] text-[#057A70]',
  PARTIAL: 'bg-amber-50 text-amber-700',
  DUE: 'bg-[#FFE4D4] text-[#A7144C]',
  PENDING: 'bg-amber-50 text-amber-700',
  COD_PENDING: 'bg-orange-50 text-orange-700',
  FAILED: 'bg-rose-50 text-rose-700',
  REFUNDED: 'bg-slate-100 text-slate-600',
};

const ORDER_STATUS_BADGE: Record<string, string> = {
  ASSIGNED_TO_STORE: 'bg-blue-50 text-blue-700 border border-blue-200',
  ACCEPTED_BY_STORE: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  PREPARING: 'bg-violet-50 text-violet-700 border border-violet-200',
  PACKED: 'bg-purple-50 text-purple-700 border border-purple-200',
  READY_FOR_DISPATCH: 'bg-cyan-50 text-cyan-700 border border-cyan-200',
  DISPATCHED: 'bg-sky-50 text-sky-700 border border-sky-200',
  DELIVERED: 'bg-[#EBF7F4] text-[#057A70] border border-[#3C9F89]/30',
  COMPLETED: 'bg-[#EBF7F4] text-[#057A70] border border-[#3C9F89]/30',
  REJECTED: 'bg-rose-50 text-rose-700 border border-rose-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border border-rose-200',
};

const formatLabel = (status: string) =>
  String(status || '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const formatAddress = (addr: Record<string, any> | null) => {
  if (!addr || typeof addr !== 'object') return 'No delivery address provided.';
  const parts = [
    addr.fullName || addr.recipientName || addr.name,
    addr.line1 || addr.houseNumber || addr.address,
    addr.line2 || addr.streetAddress || addr.street,
    addr.landmark,
    [addr.city, addr.state].filter(Boolean).join(', '),
    addr.postalCode || addr.pincode || addr.zip,
  ].filter((p) => p && String(p).trim());
  return parts.length ? parts.join(' · ') : 'No delivery address provided.';
};

export const PosOrdersPage: React.FC<{ title?: string }> = ({ title = 'POS Order List' }) => {
  const { activeBranchId, branches, user } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<PosOrderRow[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [channel, setChannel] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [orderStatus, setOrderStatus] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Detail modals
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceDetail | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [selectedOnline, setSelectedOnline] = useState<{ order: PosOrderRow; history: any[] } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState<PosOrderRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const activeBranch = branches.find((b) => b.id === activeBranchId) || null;

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await posApi.listCombinedOrders({
        branchId: activeBranchId,
        search: debouncedSearch,
        channel,
        paymentStatus,
        orderStatus,
        startDate,
        endDate,
        page,
        limit: 25,
      });
      setItems(Array.isArray(res.items) ? res.items : []);
      setSummary(res.summary || EMPTY_SUMMARY);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      setError(err?.message || 'Failed to load POS orders. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, debouncedSearch, channel, paymentStatus, orderStatus, startDate, endDate, page]);

  useEffect(() => {
    load();
  }, [load]);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setChannel('ALL');
    setPaymentStatus('ALL');
    setOrderStatus('ALL');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const openRow = async (row: PosOrderRow) => {
    try {
      if (row.record_type === 'POS_INVOICE') {
        const detail = await salesApi.getInvoice(row.id);
        setSelectedInvoice(detail);
        setPayAmount(detail.invoice.due_amount);
      } else {
        let history: any[] = [];
        try {
          const detail = await posApi.getOnlineOrder(row.id);
          history = Array.isArray(detail.history) ? detail.history : [];
        } catch {
          // Keep drawer usable with list row data if history fetch fails
        }
        setSelectedOnline({ order: row, history });
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load order details', 'error');
    }
  };

  const handleReceivePayment = async () => {
    if (!selectedInvoice || payAmount <= 0) return;
    try {
      await salesApi.receivePayment(selectedInvoice.invoice.id, { amount: payAmount, payment_mode: 'CASH' });
      showToast('Due payment received');
      const updated = await salesApi.getInvoice(selectedInvoice.invoice.id);
      setSelectedInvoice(updated);
      setPayAmount(updated.invoice.due_amount);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Payment failed', 'error');
    }
  };

  const updateOnlineStatus = async (order: PosOrderRow, nextStatus: string, reason?: string) => {
    setActionBusy(true);
    try {
      await posApi.updateOnlineOrderStatus(order.id, {
        status: nextStatus,
        reason,
        branchId: activeBranchId || order.branch_id || undefined,
      });
      showToast(`Order ${order.order_no} updated to ${formatLabel(nextStatus)}`);
      setRejectTarget(null);
      setRejectReason('');
      if (selectedOnline?.order.id === order.id) {
        setSelectedOnline({ ...selectedOnline, order: { ...selectedOnline.order, order_status: nextStatus, rejection_reason: reason || selectedOnline.order.rejection_reason } });
      }
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update order status', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const renderOnlineActionButtons = (ord: PosOrderRow) => {
    const s = ord.order_status;
    return (
      <>
        {s === 'ASSIGNED_TO_STORE' && (
          <>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => updateOnlineStatus(ord, 'ACCEPTED_BY_STORE')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#318572] disabled:opacity-50 cursor-pointer"
            >
              <RiCheckLine className="h-3.5 w-3.5" /> Accept
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setRejectTarget(ord)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
            >
              <RiCloseLine className="h-3.5 w-3.5" /> Reject
            </button>
          </>
        )}
        {s === 'ACCEPTED_BY_STORE' && (
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => updateOnlineStatus(ord, 'PREPARING')}
            className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            Mark Preparing
          </button>
        )}
        {s === 'PREPARING' && (
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => updateOnlineStatus(ord, 'PACKED')}
            className="rounded-lg bg-purple-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
          >
            Mark Packed
          </button>
        )}
        {s === 'PACKED' && (
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => updateOnlineStatus(ord, 'READY_FOR_DISPATCH')}
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-cyan-700 disabled:opacity-50 cursor-pointer"
          >
            <RiTruckLine className="h-3.5 w-3.5" /> Ready for Dispatch
          </button>
        )}
      </>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-[#545454]">
            <RiStore2Line className="h-3.5 w-3.5 text-[#3C9F89]" />
            {activeBranch ? `${activeBranch.name} (${activeBranch.code})` : user?.branchId ? `Branch #${user.branchId}` : 'All Branches'}
            <span>·</span>
            <span>POS invoices & assigned online orders</span>
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#242424] hover:border-[#3C9F89] hover:text-[#057A70] cursor-pointer"
        >
          <RiRefreshLine className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
          <p className="text-[11px] font-bold text-[#6B7280]">Total Orders</p>
          <p className="mt-1 text-xl font-extrabold text-[#242424]">{summary.totalOrders}</p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
          <p className="flex items-center gap-1 text-[11px] font-bold text-[#6B7280]">
            <RiComputerLine className="h-3.5 w-3.5" /> POS Invoices
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#242424]">{summary.posCount}</p>
        </div>
        <div className="rounded-2xl border border-[#3C9F89]/30 bg-[#EBF7F4]/60 p-3.5">
          <p className="flex items-center gap-1 text-[11px] font-bold text-[#057A70]">
            <RiShoppingBag3Line className="h-3.5 w-3.5" /> Online Orders
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#057A70]">{summary.onlineCount}</p>
          {summary.pendingOnlineCount > 0 && (
            <p className="text-[10px] font-bold text-blue-700">{summary.pendingOnlineCount} awaiting accept</p>
          )}
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
          <p className="flex items-center gap-1 text-[11px] font-bold text-[#6B7280]">
            <RiWallet3Line className="h-3.5 w-3.5" /> Order Value
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#242424]">{formatCurrency(summary.totalAmount)}</p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
          <p className="text-[11px] font-bold text-[#6B7280]">Total Due</p>
          <p className="mt-1 text-xl font-extrabold text-[#DB1215]">{formatCurrency(summary.dueAmount)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
        <div className="relative flex-1 min-w-[210px] max-w-xs">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order/invoice no, customer, mobile..."
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2 pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
          />
        </div>
        <select
          value={channel}
          onChange={(e) => { setChannel(e.target.value); setPage(1); }}
          className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">All Channels</option>
          <option value="POS">POS</option>
          <option value="ONLINE">All Online</option>
          <option value="WEBSITE">Website</option>
          <option value="CUSTOMER_APP">Customer App</option>
        </select>
        <select
          value={paymentStatus}
          onChange={(e) => { setPaymentStatus(e.target.value); setPage(1); }}
          className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">All Payment Status</option>
          <option value="PAID">Paid</option>
          <option value="PARTIAL">Partial</option>
          <option value="DUE">Due</option>
          <option value="PENDING">Pending</option>
          <option value="COD_PENDING">COD Pending</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>
        <select
          value={orderStatus}
          onChange={(e) => { setOrderStatus(e.target.value); setPage(1); }}
          className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">All Order Status</option>
          <option value="ASSIGNED_TO_STORE">Assigned (New)</option>
          <option value="ACCEPTED_BY_STORE">Accepted</option>
          <option value="PREPARING">Preparing</option>
          <option value="PACKED">Packed</option>
          <option value="READY_FOR_DISPATCH">Ready for Dispatch</option>
          <option value="DISPATCHED">Dispatched</option>
          <option value="DELIVERED">Delivered</option>
          <option value="COMPLETED">Completed</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
          className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-2.5 py-2 text-xs font-semibold"
          title="Start Date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
          className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-2.5 py-2 text-xs font-semibold"
          title="End Date"
        />
        <button
          type="button"
          onClick={resetFilters}
          className="rounded-xl border border-[#EBEBEB] px-3 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8F8F8] cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          <div className="flex items-center gap-2">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={load}
            className="rounded-lg bg-white px-3 py-1 text-[11px] font-bold text-rose-700 border border-rose-200 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#F8F8F8]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Order / Invoice No</th>
                <th className="px-4 py-3 font-extrabold">Date</th>
                <th className="px-4 py-3 font-extrabold">Customer</th>
                <th className="px-4 py-3 font-extrabold">Salesman</th>
                <th className="px-4 py-3 font-extrabold">Mode / Channel</th>
                <th className="px-4 py-3 font-extrabold">Total</th>
                <th className="px-4 py-3 font-extrabold">Due</th>
                <th className="px-4 py-3 font-extrabold">Payment</th>
                <th className="px-4 py-3 font-extrabold">Order Status</th>
                <th className="px-4 py-3 text-right font-extrabold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-xs font-semibold text-[#6B7280]">
                    Loading orders...
                  </td>
                </tr>
              ) : !error && items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-14 text-center">
                    <RiShoppingBag3Line className="mx-auto mb-2 h-8 w-8 text-[#D1D5DB]" />
                    <p className="text-xs font-bold text-[#374151]">No POS invoices or assigned online orders found</p>
                    <p className="mt-0.5 text-[11px] text-[#6B7280]">
                      Orders assigned to this branch from E-commerce Admin will appear here automatically.
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const ch = CHANNEL_BADGE[row.channel] || { label: formatLabel(row.channel), cls: 'bg-[#EBF7F4] text-[#057A70] border border-[#3C9F89]/30' };
                  const payCls = PAYMENT_BADGE[row.payment_status] || 'bg-slate-100 text-slate-600';
                  const ordCls = ORDER_STATUS_BADGE[row.order_status] || 'bg-slate-100 text-slate-700 border border-slate-200';
                  return (
                    <tr key={row.row_id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3">
                        <div className="font-extrabold text-[#057A70]">{row.order_no}</div>
                        <div className="text-[10px] font-semibold text-[#6B7280]">{row.item_count} item{row.item_count === 1 ? '' : 's'}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{row.order_date}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#242424]">{row.customer_name}</div>
                        <div className="text-[10px] text-[#6B7280]">{row.customer_mobile || '—'}</div>
                      </td>
                      <td className="px-4 py-3">{row.salesman_name || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold ${ch.cls}`}>
                            {ch.label}
                          </span>
                          <span className="text-[10px] font-semibold text-[#6B7280]">{row.payment_mode}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-extrabold whitespace-nowrap">{formatCurrency(row.total_amount)}</td>
                      <td className="px-4 py-3 font-bold text-[#DB1215] whitespace-nowrap">{formatCurrency(row.due_amount)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${payCls}`}>
                          {formatLabel(row.payment_status)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${ordCls}`}>
                          {formatLabel(row.order_status)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {row.record_type === 'ONLINE_ORDER' && renderOnlineActionButtons(row)}
                          <button
                            type="button"
                            onClick={() => openRow(row)}
                            className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70] cursor-pointer"
                            title="View details"
                          >
                            <RiEyeLine className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[#EBEBEB] px-4 py-3 text-xs">
          <span className="font-semibold text-[#6B7280]">
            Showing {items.length} of {total} orders
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#EBEBEB] px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <span className="font-bold text-[#242424]">Page {page} / {totalPages}</span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[#EBEBEB] px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* POS Invoice Detail Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#EBEBEB] pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#242424]">{selectedInvoice.invoice.invoice_no}</h2>
                <p className="text-xs text-[#545454]">
                  {selectedInvoice.invoice.branch_name} · {selectedInvoice.invoice.invoice_date} · Customer: {selectedInvoice.invoice.customer_name}
                </p>
              </div>
              <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] px-3 py-1.5 text-xs font-bold hover:bg-[#EBF7F4] no-print cursor-pointer">
                <RiPrinterLine className="h-4 w-4 text-[#3C9F89]" /> Print
              </button>
            </div>

            <table className="mt-4 w-full text-left text-xs">
              <thead className="border-b border-[#EBEBEB] bg-[#F8F8F8]">
                <tr>
                  <th className="px-3 py-2 font-bold">Item</th>
                  <th className="px-3 py-2 font-bold">Qty</th>
                  <th className="px-3 py-2 font-bold">MRP</th>
                  <th className="px-3 py-2 font-bold">Rate</th>
                  <th className="px-3 py-2 text-right font-bold">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {selectedInvoice.items.map((i, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2 font-bold">{i.product_name} {i.item_code ? `(${i.item_code})` : ''}</td>
                    <td className="px-3 py-2">{i.qty}</td>
                    <td className="px-3 py-2">{formatCurrency(i.mrp)}</td>
                    <td className="px-3 py-2">{formatCurrency(i.unit_cost)}</td>
                    <td className="px-3 py-2 text-right font-extrabold">{formatCurrency(i.net_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBEB] pt-4 text-xs">
              <div>
                <p className="font-bold">Paid: {formatCurrency(selectedInvoice.invoice.paid_amount)}</p>
                <p className="font-bold text-[#DB1215]">Due: {formatCurrency(selectedInvoice.invoice.due_amount)}</p>
              </div>
              <p className="text-sm font-extrabold text-[#057A70]">Total: {formatCurrency(selectedInvoice.invoice.total_amount)}</p>
            </div>

            {selectedInvoice.invoice.due_amount > 0 && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-[#F8F8F8] p-3 no-print">
                <input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-32 rounded-xl border border-[#EBEBEB] bg-white px-3 py-1.5 text-xs font-bold"
                />
                <button type="button" onClick={handleReceivePayment} className="rounded-xl bg-[#3C9F89] px-4 py-1.5 text-xs font-extrabold text-white cursor-pointer">
                  Receive Due Payment
                </button>
              </div>
            )}

            <div className="mt-4 flex justify-end no-print">
              <button type="button" onClick={() => setSelectedInvoice(null)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Online Order Detail Modal */}
      {selectedOnline && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-[#EBEBEB] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold text-[#057A70]">{selectedOnline.order.order_no}</h2>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${(CHANNEL_BADGE[selectedOnline.order.channel] || CHANNEL_BADGE.WEBSITE).cls}`}>
                    {(CHANNEL_BADGE[selectedOnline.order.channel] || { label: formatLabel(selectedOnline.order.channel) }).label}
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${ORDER_STATUS_BADGE[selectedOnline.order.order_status] || 'bg-slate-100 text-slate-700'}`}>
                    {formatLabel(selectedOnline.order.order_status)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#545454]">
                  {selectedOnline.order.branch_name || 'Assigned Store'} · {selectedOnline.order.order_date}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedOnline(null)} className="rounded-xl p-1.5 hover:bg-[#F3F4F6] cursor-pointer">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-2xl border border-[#EBEBEB] bg-[#F9FAFB] p-3.5 space-y-1">
                <p className="font-extrabold text-[#242424]">Customer & Delivery Address</p>
                <p className="font-bold">{selectedOnline.order.customer_name}</p>
                <p className="text-[#545454]">{selectedOnline.order.customer_mobile || '—'} {selectedOnline.order.customer_email ? `· ${selectedOnline.order.customer_email}` : ''}</p>
                <p className="pt-1 text-[#4B5563]">{formatAddress(selectedOnline.order.delivery_address)}</p>
                {selectedOnline.order.special_instructions && (
                  <p className="pt-1 text-[11px] font-semibold text-amber-700">Note: {selectedOnline.order.special_instructions}</p>
                )}
              </div>
              <div className="rounded-2xl border border-[#EBEBEB] bg-[#F9FAFB] p-3.5 space-y-1">
                <p className="font-extrabold text-[#242424]">Payment Details</p>
                <p>Mode: <strong>{selectedOnline.order.payment_mode}</strong></p>
                <p>Status: <strong>{formatLabel(selectedOnline.order.payment_status)}</strong></p>
                <p>Total: <strong>{formatCurrency(selectedOnline.order.total_amount)}</strong></p>
                <p>Paid: <strong>{formatCurrency(selectedOnline.order.paid_amount)}</strong></p>
                <p className="text-[#DB1215]">Due: <strong>{formatCurrency(selectedOnline.order.due_amount)}</strong></p>
                {selectedOnline.order.payment_txn_id && (
                  <p className="text-[11px] text-[#6B7280] break-all">Txn Ref: {selectedOnline.order.payment_txn_id}</p>
                )}
              </div>
            </div>

            {selectedOnline.order.rejection_reason && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                Rejection Reason: {selectedOnline.order.rejection_reason}
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-extrabold text-[#242424]">Order Items</p>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EBEBEB] bg-[#F8F8F8]">
                  <tr>
                    <th className="px-3 py-2 font-bold">Item</th>
                    <th className="px-3 py-2 font-bold">Qty</th>
                    <th className="px-3 py-2 font-bold">Price</th>
                    <th className="px-3 py-2 text-right font-bold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {selectedOnline.order.items.map((it: any, idx: number) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-bold">
                        {it.product_name}
                        {it.variant_label ? <span className="font-normal text-[#6B7280]"> ({it.variant_label})</span> : null}
                      </td>
                      <td className="px-3 py-2">{it.qty}</td>
                      <td className="px-3 py-2">{formatCurrency(Number(it.unit_price) || 0)}</td>
                      <td className="px-3 py-2 text-right font-extrabold">{formatCurrency(Number(it.total) || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EBEBEB] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {renderOnlineActionButtons(selectedOnline.order)}
              </div>
              <button type="button" onClick={() => setSelectedOnline(null)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Order Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-2xl space-y-3">
            <h3 className="text-base font-extrabold text-[#242424]">Reject Order {rejectTarget.order_no}</h3>
            <p className="text-xs text-[#545454]">Please enter a reason so the admin team can reassign this order to another store.</p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Item out of stock at this store"
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] p-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setRejectTarget(null); setRejectReason(''); }}
                className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim() || actionBusy}
                onClick={() => updateOnlineStatus(rejectTarget, 'REJECTED', rejectReason.trim())}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
