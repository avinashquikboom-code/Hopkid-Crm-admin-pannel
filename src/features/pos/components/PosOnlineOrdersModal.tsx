import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/shared/api/client';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import {
  RiCloseLine,
  RiRefreshLine,
  RiShoppingBag3Line,
  RiStore2Line,
} from '@/shared/components/FaIcons';
import { posApi } from '@/features/pos/api';

interface PosOnlineOrdersModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId: number | string | null;
  branchName?: string;
}

const FILTER_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING_STORE_ASSIGNMENT', label: 'Pending Assignment' },
  { key: 'ASSIGNED_TO_STORE', label: 'New Orders' },
  { key: 'ACCEPTED_BY_STORE', label: 'Accepted' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'PACKED', label: 'Packed' },
  { key: 'READY_FOR_DISPATCH', label: 'Ready' },
  { key: 'DISPATCHED', label: 'Dispatched' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export const PosOnlineOrdersModal: React.FC<PosOnlineOrdersModalProps> = ({
  isOpen,
  onClose,
  branchId,
  branchName,
}) => {
  const { branches, user, hasPermission } = useAuth();
  const canAssignStore =
    String(user?.roleName || '').toLowerCase().includes('admin') ||
    hasPermission('pos', 'canEdit');

  const [orders, setOrders] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [handoverTarget, setHandoverTarget] = useState<any | null>(null);
  const [agentName, setAgentName] = useState('');
  const [assignTarget, setAssignTarget] = useState<any | null>(null);
  const [assignBranchId, setAssignBranchId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadOrders = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (branchId) qs.set('branchId', String(branchId));
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      const res = await apiRequest<{ items: any[] }>(`/pos/online-orders?${qs.toString()}`);
      setOrders(Array.isArray(res.items) ? res.items : []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load store online orders.');
    } finally {
      setLoading(false);
    }
  }, [isOpen, branchId, statusFilter, canAssignStore]);

  useEffect(() => {
    if (!isOpen) return;
    loadOrders();
    const timer = setInterval(loadOrders, 15000);
    return () => clearInterval(timer);
  }, [isOpen, loadOrders]);

  if (!isOpen) return null;

  const updateStatus = async (orderId: number, status: string, reason?: string) => {
    try {
      await posApi.updateOnlineOrderStatus(orderId, {
        status,
        reason,
        branchId: branchId ? Number(branchId) : undefined,
      });
      showToast(`Order updated to ${status.replace(/_/g, ' ')}.`);
      setRejectTarget(null);
      setRejectReason('');
      loadOrders();
    } catch (err: any) {
      showToast(err?.message || 'Status update failed.');
    }
  };

  const handoverOrder = async () => {
    if (!handoverTarget || !agentName.trim()) return;
    try {
      await posApi.handoverOnlineOrder(handoverTarget.id, agentName.trim());
      showToast(`Order handed over to ${agentName.trim()}.`);
      setHandoverTarget(null);
      setAgentName('');
      loadOrders();
    } catch (err: any) {
      showToast(err?.message || 'Handover failed.');
    }
  };

  const confirmAssignStore = async () => {
    if (!assignTarget || !assignBranchId || assigning) return;
    setAssigning(true);
    try {
      await apiRequest(`/online-orders/${assignTarget.id}/assign-store`, {
        method: 'PATCH',
        body: JSON.stringify({ branchId: Number(assignBranchId) }),
      });
      showToast(`Order ${assignTarget.order_no} assigned to store.`);
      setAssignTarget(null);
      setAssignBranchId('');
      loadOrders();
    } catch (err: any) {
      showToast(err?.message || 'Store assignment failed.');
    } finally {
      setAssigning(false);
    }
  };

  const visibleTabs = canAssignStore
    ? FILTER_TABS
    : FILTER_TABS.filter((t) => t.key !== 'PENDING_STORE_ASSIGNMENT');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 no-print">
      <div className="flex w-[95vw] sm:w-[90vw] max-w-[1280px] max-h-[88vh] flex-col rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
              <RiShoppingBag3Line className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#1F2937]">Online Orders</h2>
              <p className="text-[11px] text-[#6B7280] flex items-center gap-1">
                <RiStore2Line className="h-3.5 w-3.5 text-[#3C9F89]" />
                {statusFilter === 'PENDING_STORE_ASSIGNMENT'
                  ? 'Assign pending orders to an active store'
                  : `${branchName || 'Assigned Store'} · Branch-isolated view`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {toast && (
              <span className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-xs font-bold text-[#057A70] border border-[#3C9F89]/30">
                {toast}
              </span>
            )}
            <button type="button" onClick={loadOrders} className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] px-3 py-1.5 text-xs font-bold cursor-pointer hover:border-[#3C9F89]">
              <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" onClick={onClose} className="rounded-xl p-1.5 hover:bg-[#F3F4F6] cursor-pointer">
              <RiCloseLine className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto border-b border-[#E5E7EB] bg-[#F9FAFB] px-5 py-2 shrink-0">
          {visibleTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                statusFilter === t.key ? 'bg-[#3C9F89] text-white' : 'bg-white border border-[#E5E7EB] text-[#4B5563]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-2.5 text-xs">
          {orders.length === 0 ? (
            <div className="py-16 text-center text-[#6B7280]">
              <RiShoppingBag3Line className="mx-auto h-10 w-10 text-[#D1D5DB] mb-2" />
              <p className="font-bold text-[#374151]">
                {statusFilter === 'PENDING_STORE_ASSIGNMENT'
                  ? 'No unassigned online orders right now'
                  : 'No online orders assigned to this store'}
              </p>
              <p className="mt-1">
                {statusFilter === 'PENDING_STORE_ASSIGNMENT'
                  ? 'New orders from Website and Flutter App will appear here for store assignment.'
                  : 'Only orders assigned to this branch appear here.'}
              </p>
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-[#057A70] text-sm">{ord.order_no}</span>
                    <span className="rounded-full bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold text-[#057A70]">{ord.order_status.replace(/_/g, ' ')}</span>
                    <span className="rounded-full border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-bold">{ord.payment_mode} · {ord.payment_status}</span>
                  </div>
                  <p className="font-semibold text-[#1F2937]">{ord.customer_name} · {ord.customer_mobile || '—'}</p>
                  <p className="text-[#6B7280]">
                    {(ord.items || []).map((i: any) => `${i.product_name} × ${i.qty}`).join(', ')} · <strong className="text-[#1F2937]">{formatCurrency(ord.grand_total)}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {ord.order_status === 'PENDING_STORE_ASSIGNMENT' && canAssignStore && (
                    <button
                      type="button"
                      onClick={() => {
                        setAssignTarget(ord);
                        setAssignBranchId(branchId ? String(branchId) : String(branches[0]?.id || ''));
                      }}
                      className="rounded-lg bg-[#3C9F89] px-3 py-1.5 font-bold text-white cursor-pointer hover:bg-[#318572]"
                    >
                      Assign to Store
                    </button>
                  )}
                  {ord.order_status === 'ASSIGNED_TO_STORE' && (
                    <>
                      <button type="button" onClick={() => updateStatus(ord.id, 'ACCEPTED_BY_STORE')} className="rounded-lg bg-[#3C9F89] px-3 py-1.5 font-bold text-white cursor-pointer">Accept</button>
                      <button type="button" onClick={() => setRejectTarget(ord)} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-bold text-rose-700 cursor-pointer">Reject</button>
                    </>
                  )}
                  {ord.order_status === 'ACCEPTED_BY_STORE' && (
                    <button type="button" onClick={() => updateStatus(ord.id, 'PREPARING')} className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white cursor-pointer">Start Preparing</button>
                  )}
                  {ord.order_status === 'PREPARING' && (
                    <button type="button" onClick={() => updateStatus(ord.id, 'PACKED')} className="rounded-lg bg-purple-600 px-3 py-1.5 font-bold text-white cursor-pointer">Mark Packed</button>
                  )}
                  {ord.order_status === 'PACKED' && (
                    <button type="button" onClick={() => updateStatus(ord.id, 'READY_FOR_DISPATCH')} className="rounded-lg bg-cyan-600 px-3 py-1.5 font-bold text-white cursor-pointer">Ready for Dispatch</button>
                  )}
                  {ord.order_status === 'READY_FOR_DISPATCH' && (
                    <button type="button" onClick={() => setHandoverTarget(ord)} className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white cursor-pointer">Hand Over</button>
                  )}
                  {ord.order_status === 'DELIVERED' && (
                    <button type="button" onClick={() => updateStatus(ord.id, 'COMPLETED')} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white cursor-pointer">Mark Completed</button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Assign to Store Modal */}
      {assignTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-[#1F2937]">Assign {assignTarget.order_no} to Store</h3>
            <p className="text-[#6B7280]">
              {assignTarget.customer_name} · {formatCurrency(assignTarget.grand_total)}
            </p>
            <select
              value={assignBranchId}
              onChange={(e) => setAssignBranchId(e.target.value)}
              className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="">Select active store/branch...</option>
              {branches.map((b: any) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setAssignTarget(null)} className="rounded-xl border border-[#E5E7EB] px-3 py-1.5 font-bold cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={!assignBranchId || assigning}
                onClick={confirmAssignStore}
                className="rounded-xl bg-[#3C9F89] px-3.5 py-1.5 font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                {assigning ? 'Assigning...' : 'Confirm Assign'}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-rose-700">Reject {rejectTarget.order_no}?</h3>
            <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Mandatory rejection reason..." className="w-full rounded-xl border border-[#E5E7EB] p-2.5" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="rounded-xl border border-[#E5E7EB] px-3 py-1.5 font-bold cursor-pointer">Cancel</button>
              <button type="button" disabled={!rejectReason.trim()} onClick={() => updateStatus(rejectTarget.id, 'REJECTED', rejectReason.trim())} className="rounded-xl bg-rose-600 px-3 py-1.5 font-bold text-white disabled:opacity-50 cursor-pointer">Confirm Reject</button>
            </div>
          </div>
        </div>
      )}

      {handoverTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-[#1F2937]">Hand Over {handoverTarget.order_no}</h3>
            <input value={agentName} onChange={(e) => setAgentName(e.target.value)} placeholder="Delivery Agent Name" className="w-full rounded-xl border border-[#E5E7EB] p-2.5" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setHandoverTarget(null)} className="rounded-xl border border-[#E5E7EB] px-3 py-1.5 font-bold cursor-pointer">Cancel</button>
              <button type="button" disabled={!agentName.trim()} onClick={handoverOrder} className="rounded-xl bg-[#3C9F89] px-3 py-1.5 font-bold text-white disabled:opacity-50 cursor-pointer">Dispatch</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
