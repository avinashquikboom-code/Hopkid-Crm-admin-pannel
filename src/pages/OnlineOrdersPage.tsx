import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatCurrency } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  RiCloseLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiRefreshLine,
  RiSearchLine,
  RiShoppingBag3Line,
  RiStore2Line,
  RiTruckLine,
} from '../components/common/FaIcons';

interface OnlineOrder {
  id: number;
  order_no: string;
  source_channel: string;
  customer_name: string;
  customer_mobile?: string | null;
  customer_email?: string | null;
  delivery_address?: Record<string, any> | null;
  items: any[];
  subtotal: number;
  discount_amount: number;
  shipping_charges: number;
  tax_amount: number;
  grand_total: number;
  payment_mode: string;
  payment_status: string;
  payment_txn_id?: string | null;
  paid_amount: number;
  assigned_branch_id?: number | null;
  assigned_branch_name?: string | null;
  assigned_branch_address?: string | null;
  assigned_at?: string | null;
  assigned_by?: string | null;
  delivery_agent_name?: string | null;
  order_status: string;
  rejection_reason?: string | null;
  cancel_reason?: string | null;
  special_instructions?: string | null;
  stock_reserved?: boolean;
  createdAt: string;
}

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  PENDING_STORE_ASSIGNMENT: { label: 'Pending Assignment', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  ASSIGNED_TO_STORE: { label: 'Assigned to Store', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  ACCEPTED_BY_STORE: { label: 'Accepted', className: 'bg-[#EBF7F4] text-[#057A70] border-[#3C9F89]/30' },
  PREPARING: { label: 'Preparing', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  PACKED: { label: 'Packed', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  READY_FOR_DISPATCH: { label: 'Ready for Dispatch', className: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  DISPATCHED: { label: 'Dispatched', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  DELIVERED: { label: 'Delivered', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  REJECTED: { label: 'Rejected', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const getStatusBadge = (status: string) =>
  STATUS_BADGES[status] || { label: status.replace(/_/g, ' '), className: 'bg-slate-50 text-slate-700 border-slate-200' };

const formatAddress = (addr?: Record<string, any> | null) => {
  if (!addr) return '—';
  if (typeof addr === 'string') return addr;
  return [addr.line1 || addr.address, addr.line2, addr.city, addr.state, addr.pincode || addr.zip]
    .filter(Boolean)
    .join(', ') || '—';
};

export const OnlineOrdersPage: React.FC = () => {
  const { branches } = useAuth();
  const [items, setItems] = useState<OnlineOrder[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentMode, setPaymentMode] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [selected, setSelected] = useState<{ order: OnlineOrder; history: any[] } | null>(null);
  const [assignBranchId, setAssignBranchId] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [stockCheck, setStockCheck] = useState<{ ok: boolean; unavailable: any[] } | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [agentName, setAgentName] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(page));
      qs.set('limit', String(limit));
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (paymentMode !== 'ALL') qs.set('paymentMode', paymentMode);
      if (paymentStatus !== 'ALL') qs.set('paymentStatus', paymentStatus);
      if (branchFilter !== 'ALL') qs.set('branchId', branchFilter);
      if (unassignedOnly) qs.set('unassignedOnly', 'true');
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);

      const res = await apiRequest<{
        items: OnlineOrder[];
        total: number;
        totalPages: number;
        summary: Record<string, number>;
      }>(`/online-orders?${qs.toString()}`);

      setItems(Array.isArray(res.items) ? res.items : []);
      setTotal(Number(res.total || 0));
      setTotalPages(Math.max(1, Number(res.totalPages || 1)));
      setSummary(res.summary || {});
    } catch (err: any) {
      setError(err?.message || 'Failed to load online orders.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, statusFilter, paymentMode, paymentStatus, branchFilter, unassignedOnly, startDate, endDate]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const openOrderDrawer = async (order: OnlineOrder) => {
    try {
      const res = await apiRequest<{ order: OnlineOrder; history: any[] }>(`/online-orders/${order.id}`);
      setSelected(res);
      setAssignBranchId(res.order.assigned_branch_id ? String(res.order.assigned_branch_id) : '');
      setAssignReason('');
      setStockCheck(null);
    } catch (err: any) {
      showToast(err?.message || 'Unable to load order details.');
    }
  };

  const handleBranchSelect = async (bId: string) => {
    setAssignBranchId(bId);
    setStockCheck(null);
    if (!selected || !bId) return;
    try {
      const res = await apiRequest<{ ok: boolean; unavailable: any[] }>(
        `/online-orders/${selected.order.id}/check-stock?branchId=${bId}`
      );
      setStockCheck({ ok: res.ok, unavailable: res.unavailable || [] });
    } catch {
      // ignore preview error
    }
  };

  const handleAssignStore = async (force = false) => {
    if (!selected || !assignBranchId) return;
    setAssigning(true);
    try {
      await apiRequest(`/online-orders/${selected.order.id}/assign-store`, {
        method: 'PATCH',
        body: JSON.stringify({ branchId: Number(assignBranchId), reason: assignReason.trim() || undefined, force }),
      });
      showToast(`Order ${selected.order.order_no} assigned to store.`);
      await fetchOrders();
      await openOrderDrawer(selected.order);
    } catch (err: any) {
      showToast(err?.message || 'Store assignment failed.');
    } finally {
      setAssigning(false);
    }
  };

  const handleAssignDelivery = async () => {
    if (!selected || !agentName.trim()) return;
    try {
      await apiRequest(`/online-orders/${selected.order.id}/assign-delivery`, {
        method: 'POST',
        body: JSON.stringify({ agentName: agentName.trim() }),
      });
      setAgentName('');
      showToast(`Delivery agent assigned to ${selected.order.order_no}.`);
      await fetchOrders();
      await openOrderDrawer(selected.order);
    } catch (err: any) {
      showToast(err?.message || 'Failed to assign delivery agent.');
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setPaymentMode('ALL');
    setPaymentStatus('ALL');
    setBranchFilter('ALL');
    setUnassignedOnly(false);
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#1F2937]">Online Orders</h1>
          <p className="text-xs text-[#6B7280]">
            Assign website and app orders to active Hopkid stores and monitor fulfillment.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {toast && (
            <span className="rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4] px-3 py-1.5 text-xs font-bold text-[#057A70]">
              {toast}
            </span>
          )}
          <button
            type="button"
            onClick={fetchOrders}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-bold text-[#374151] hover:border-[#3C9F89] hover:text-[#3C9F89] cursor-pointer"
          >
            <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Orders', value: summary.total ?? 0, tone: 'text-[#1F2937]' },
          { label: 'Pending Assignment', value: summary.pending_assignment ?? 0, tone: 'text-amber-700' },
          { label: 'Assigned to Store', value: summary.assigned ?? 0, tone: 'text-sky-700' },
          { label: 'Ready for Dispatch', value: summary.ready_for_dispatch ?? 0, tone: 'text-cyan-700' },
          { label: 'Completed', value: summary.completed ?? 0, tone: 'text-[#057A70]' },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs">
            <p className="text-[11px] font-semibold text-[#6B7280]">{card.label}</p>
            <p className={`mt-1 text-2xl font-extrabold tabular-nums ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
          <div className="relative lg:col-span-2">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search order no, customer, mobile..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] pl-9 pr-3 py-2 text-xs focus:border-[#3C9F89] focus:bg-white focus:outline-none"
            />
          </div>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2 text-xs">
            <option value="ALL">All Statuses</option>
            <option value="PENDING_STORE_ASSIGNMENT">Pending Assignment</option>
            <option value="ASSIGNED_TO_STORE">Assigned to Store</option>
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
          <select value={branchFilter} onChange={(e) => { setBranchFilter(e.target.value); setPage(1); }} className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2 text-xs">
            <option value="ALL">All Stores</option>
            {branches.map((b: any) => (
              <option key={b.id} value={String(b.id)}>{b.name}</option>
            ))}
          </select>
          <select value={paymentMode} onChange={(e) => { setPaymentMode(e.target.value); setPage(1); }} className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2 text-xs">
            <option value="ALL">All Payment Modes</option>
            <option value="PREPAID">Prepaid</option>
            <option value="RAZORPAY">Razorpay</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="COD">Cash on Delivery</option>
          </select>
          <select value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value); setPage(1); }} className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2 text-xs">
            <option value="ALL">All Payment Status</option>
            <option value="PAID">Paid</option>
            <option value="COD_PENDING">COD Pending</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5" />
            <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5" />
            <label className="inline-flex items-center gap-1.5 font-semibold text-[#374151] cursor-pointer">
              <input type="checkbox" checked={unassignedOnly} onChange={(e) => { setUnassignedOnly(e.target.checked); setPage(1); }} className="rounded border-[#D1D5DB] text-[#3C9F89]" />
              Unassigned Only
            </label>
          </div>
          <button type="button" onClick={resetFilters} className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 font-bold text-[#6B7280] hover:border-[#3C9F89] hover:text-[#3C9F89] cursor-pointer">
            Reset Filters
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        {error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <RiErrorWarningLine className="h-9 w-9 text-rose-500 mb-2" />
            <p className="text-sm font-bold text-[#1F2937]">{error}</p>
            <button type="button" onClick={fetchOrders} className="mt-3 rounded-xl bg-[#3C9F89] px-4 py-1.5 text-xs font-bold text-white cursor-pointer">
              Retry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-xs">
              <thead className="bg-[#EBF7F4] text-[#057A70]">
                <tr>
                  <th className="px-3.5 py-2.5 font-extrabold">Order No</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Date</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Customer</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Mobile</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Address</th>
                  <th className="px-3.5 py-2.5 font-extrabold text-center">Items</th>
                  <th className="px-3.5 py-2.5 font-extrabold text-right">Amount</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Payment</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Assigned Store</th>
                  <th className="px-3.5 py-2.5 font-extrabold">Status</th>
                  <th className="px-3.5 py-2.5 font-extrabold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {loading && items.length === 0 ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      {Array.from({ length: 11 }).map((__, j) => (
                        <td key={j} className="px-3.5 py-3"><div className="h-3.5 rounded bg-[#E5E7EB]" /></td>
                      ))}
                    </tr>
                  ))
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-14 text-center">
                      <RiShoppingBag3Line className="mx-auto h-9 w-9 text-[#D1D5DB] mb-2" />
                      <p className="text-sm font-bold text-[#374151]">No online orders found</p>
                      <p className="text-xs text-[#6B7280] mt-1">New Website and Flutter App orders will appear here automatically.</p>
                    </td>
                  </tr>
                ) : (
                  items.map((ord) => {
                    const badge = getStatusBadge(ord.order_status);
                    const totalQty = (ord.items || []).reduce((s, it) => s + Number(it.qty || 1), 0);
                    return (
                      <tr key={ord.id} className="hover:bg-[#F9FAFB]">
                        <td className="px-3.5 py-2.5 font-extrabold text-[#057A70] whitespace-nowrap">
                          <button type="button" onClick={() => openOrderDrawer(ord)} className="hover:underline cursor-pointer">
                            {ord.order_no}
                          </button>
                        </td>
                        <td className="px-3.5 py-2.5 text-[#4B5563] whitespace-nowrap">
                          {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-[#1F2937]">{ord.customer_name}</td>
                        <td className="px-3.5 py-2.5 text-[#4B5563] tabular-nums">{ord.customer_mobile || '—'}</td>
                        <td className="px-3.5 py-2.5 text-[#6B7280] max-w-[180px] truncate">{formatAddress(ord.delivery_address)}</td>
                        <td className="px-3.5 py-2.5 text-center font-bold tabular-nums">{totalQty}</td>
                        <td className="px-3.5 py-2.5 text-right font-extrabold tabular-nums">{formatCurrency(ord.grand_total)}</td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-bold text-[#374151]">{ord.payment_mode}</div>
                          <div className="text-[10px] text-[#6B7280]">{ord.payment_status}</div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          {ord.assigned_branch_name ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#1F2937]">
                              <RiStore2Line className="h-3.5 w-3.5 text-[#3C9F89]" />
                              {ord.assigned_branch_name}
                            </span>
                          ) : (
                            <span className="text-amber-600 font-semibold">Unassigned</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => openOrderDrawer(ord)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[11px] font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white transition-colors cursor-pointer"
                          >
                            <RiEyeLine className="h-3.5 w-3.5" />
                            {ord.assigned_branch_id ? 'Details' : 'Assign'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5 text-xs">
          <span className="text-[#6B7280]">Total: <strong className="text-[#1F2937]">{total}</strong> orders</span>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer">Prev</button>
            <span className="font-bold">Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      </div>

      {/* Right-Side Order Details & Store Assignment Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-[#1F2937]">{selected.order.order_no}</h3>
                <p className="text-[11px] text-[#6B7280]">
                  {selected.order.source_channel} · {new Date(selected.order.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-1.5 hover:bg-[#F3F4F6] cursor-pointer">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 space-y-1">
                <p className="font-extrabold text-[#1F2937] mb-1">Customer & Delivery</p>
                <p><strong>{selected.order.customer_name}</strong> · {selected.order.customer_mobile || '—'}</p>
                <p className="text-[#4B5563]">{selected.order.customer_email || ''}</p>
                <p className="text-[#4B5563]">{formatAddress(selected.order.delivery_address)}</p>
              </div>

              {/* Store Assignment */}
              {!['COMPLETED', 'CANCELLED', 'DELIVERED'].includes(selected.order.order_status) && (
                <div className="rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/50 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#057A70] flex items-center gap-1.5">
                      <RiStore2Line className="h-4 w-4" /> Store Assignment
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getStatusBadge(selected.order.order_status).className}`}>
                      {getStatusBadge(selected.order.order_status).label}
                    </span>
                  </div>
                  <select
                    value={assignBranchId}
                    onChange={(e) => handleBranchSelect(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value="">Select active store/branch...</option>
                    {branches.map((b: any) => (
                      <option key={b.id} value={String(b.id)}>{b.name} ({b.code})</option>
                    ))}
                  </select>
                  <input
                    value={assignReason}
                    onChange={(e) => setAssignReason(e.target.value)}
                    placeholder="Assignment / reassignment note (optional)"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                  />
                  {stockCheck && !stockCheck.ok && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-rose-700 space-y-1">
                      <p className="font-bold">Insufficient stock in selected store:</p>
                      {stockCheck.unavailable.map((u, idx) => (
                        <p key={idx}>• {u.product_name} ({u.sku}): Need {u.required}, Available {u.available}</p>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={!assignBranchId || assigning}
                    onClick={() => handleAssignStore(false)}
                    className="w-full rounded-xl bg-[#3C9F89] py-2 font-bold text-white hover:bg-[#318572] disabled:opacity-50 cursor-pointer"
                  >
                    {assigning ? 'Assigning...' : selected.order.assigned_branch_id ? 'Reassign Store' : 'Assign Store'}
                  </button>
                </div>
              )}

              {/* Delivery Agent Assignment */}
              {selected.order.order_status === 'READY_FOR_DISPATCH' && (
                <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-3.5 space-y-2">
                  <p className="font-extrabold text-cyan-800 flex items-center gap-1.5">
                    <RiTruckLine className="h-4 w-4" /> Assign Delivery Agent
                  </p>
                  <div className="flex gap-2">
                    <input
                      value={agentName}
                      onChange={(e) => setAgentName(e.target.value)}
                      placeholder="Delivery agent name..."
                      className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!agentName.trim()}
                      onClick={handleAssignDelivery}
                      className="rounded-xl bg-cyan-700 px-3 py-1.5 font-bold text-white disabled:opacity-50 cursor-pointer"
                    >
                      Dispatch
                    </button>
                  </div>
                </div>
              )}

              {/* Items */}
              <div>
                <p className="font-extrabold text-[#1F2937] mb-2">Order Items</p>
                <div className="rounded-xl border border-[#E5E7EB] divide-y divide-[#F3F4F6]">
                  {(selected.order.items || []).map((it: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-2.5">
                      <div>
                        <p className="font-bold text-[#1F2937]">{it.product_name || it.name}</p>
                        <p className="text-[11px] text-[#6B7280]">{it.sku || ''} · Qty {it.qty} × {formatCurrency(it.unit_price)}</p>
                      </div>
                      <span className="font-extrabold tabular-nums">{formatCurrency(it.total)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment Summary */}
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 space-y-1">
                <div className="flex justify-between"><span>Payment Mode</span><strong>{selected.order.payment_mode} ({selected.order.payment_status})</strong></div>
                <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(selected.order.subtotal)}</span></div>
                <div className="flex justify-between"><span>Discount</span><span>-{formatCurrency(selected.order.discount_amount)}</span></div>
                <div className="flex justify-between"><span>Shipping</span><span>{formatCurrency(selected.order.shipping_charges)}</span></div>
                <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(selected.order.tax_amount)}</span></div>
                <div className="flex justify-between border-t border-[#E5E7EB] pt-1.5 text-sm font-extrabold text-[#057A70]">
                  <span>Grand Total</span>
                  <span>{formatCurrency(selected.order.grand_total)}</span>
                </div>
              </div>

              {/* History */}
              <div>
                <p className="font-extrabold text-[#1F2937] mb-2">Assignment & Status History</p>
                <div className="space-y-2">
                  {(selected.history || []).map((h: any) => (
                    <div key={h.id} className="rounded-xl border border-[#E5E7EB] p-2.5">
                      <div className="flex justify-between font-bold text-[#1F2937]">
                        <span>{h.action} → {h.new_status}</span>
                        <span className="text-[10px] text-[#6B7280]">{new Date(h.createdAt).toLocaleString('en-IN')}</span>
                      </div>
                      <p className="text-[11px] text-[#6B7280]">
                        {h.actor_name}{h.to_branch_name ? ` · Store: ${h.to_branch_name}` : ''}{h.reason ? ` · ${h.reason}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
