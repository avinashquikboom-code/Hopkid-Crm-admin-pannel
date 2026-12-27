import React, { useCallback, useEffect, useState } from 'react';
import { RiCloseLine, RiDeleteBin6Line, RiPauseCircleLine, RiPlayLine, RiRefreshLine } from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '../api';

interface PosHoldBillModalProps {
  open: boolean;
  onClose: () => void;
  onResumeBill: (invoiceDetail: any) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PosHoldBillModal: React.FC<PosHoldBillModalProps> = ({ open, onClose, onResumeBill, onToast }) => {
  const [holds, setHolds] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadHolds = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const items = await posApi.listHolds();
      setHolds(items || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load held bills.');
    } finally {
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    if (open) void loadHolds();
  }, [open, loadHolds]);

  if (!open) return null;

  const handleResume = async (id: number) => {
    setBusyId(id);
    try {
      const detail = await posApi.getHold(id);
      onResumeBill(detail);
      onToast('Held bill loaded into POS.');
      onClose();
    } catch (err: any) {
      onToast(err?.message || 'Failed to resume held bill.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this held bill?')) return;
    setBusyId(id);
    try {
      await posApi.deleteHold(id);
      onToast('Held bill deleted.');
      await loadHolds();
    } catch (err: any) {
      onToast(err?.message || 'Failed to delete held bill.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[1px]" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[82dvh] sm:max-w-4xl sm:rounded-2xl sm:border sm:border-[#E5E7EB]">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3C9F89] text-white">
              <RiPauseCircleLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#242424]">Hold Bill List</h2>
              <p className="text-[11px] font-semibold text-[#64748B]">Resume or cancel held POS bills</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void loadHolds()} className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 text-xs font-bold cursor-pointer">
              <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer">
              <RiCloseLine className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-5 text-xs">
          {error && <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">{error}</div>}
          <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
            <table className="w-full min-w-[560px] text-left">
              <thead className="bg-[#EAF6F2] text-[11px] font-bold uppercase text-[#057A70]">
                <tr>
                  <th className="px-3 py-2.5">Invoice Date</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Mobile No</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] bg-white">
                {loading ? (
                  <tr><td colSpan={5} className="px-3 py-8 text-center text-[#64748B]">Loading held bills...</td></tr>
                ) : holds.length === 0 ? (
                  <tr><td colSpan={5} className="px-3 py-8 text-center text-[#64748B]">No held bills found.</td></tr>
                ) : (
                  holds.map((h: any) => (
                    <tr key={h.id} className="hover:bg-[#F0F8F5]">
                      <td className="px-3 py-2 whitespace-nowrap">{String(h.invoice_date || h.createdAt || '').slice(0, 10)}</td>
                      <td className="px-3 py-2 font-bold text-[#242424]">{h.customer_name || 'Walk-in Customer'}</td>
                      <td className="px-3 py-2 tabular-nums">{h.customer_mobile || '—'}</td>
                      <td className="px-3 py-2 text-right font-extrabold tabular-nums">{formatCurrency(Number(h.total_amount ?? h.grand_total ?? 0))}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === h.id}
                            onClick={() => void handleResume(Number(h.id))}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                          >
                            <RiPlayLine className="h-3.5 w-3.5" />
                            Resume
                          </button>
                          <button
                            type="button"
                            disabled={busyId === h.id}
                            onClick={() => void handleDelete(Number(h.id))}
                            className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                            title="Delete"
                          >
                            <RiDeleteBin6Line className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
