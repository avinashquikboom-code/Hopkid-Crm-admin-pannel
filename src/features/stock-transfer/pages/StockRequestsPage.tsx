import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RiAddLine, RiCheckLine, RiCloseLine, RiEyeLine, RiSearchLine } from '@remixicon/react';
import { useToast } from '@/shared/context/ToastContext';
import { stockTransferApi } from '@/features/stock-transfer/api';
import type { StockRequest } from '@/schemas';

export const StockRequestsPage: React.FC<{ approvalMode?: boolean }> = ({ approvalMode = false }) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<StockRequest[]>([]);
  const [search, setSearch] = useState('');
  const [viewReq, setViewReq] = useState<StockRequest | null>(null);

  const load = async () => {
    const reqList = await stockTransferApi.listRequests();
    setRequests(approvalMode ? reqList.filter((r) => r.status === 'PENDING') : reqList);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [approvalMode]);

  const handleDecision = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await stockTransferApi.decideRequest(id, decision);
      showToast(`Stock request ${decision.toLowerCase()}`);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Action failed', 'error');
    }
  };

  const handleCancelReq = async (id: number) => {
    if (!window.confirm('Cancel this pending stock request?')) return;
    try {
      await stockTransferApi.cancelRequest(id);
      showToast('Stock request cancelled');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Cancel failed', 'error');
    }
  };

  const filteredRequests = requests.filter(
    (r) =>
      !search.trim() ||
      `${r.request_no} ${r.source_branch_name} ${r.dest_branch_name}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#E91E63]">
            {approvalMode ? 'Stock Request Approval List' : 'Stock Request List'}
          </h1>
          <p className="text-xs font-semibold text-[#545454]">
            {approvalMode
              ? 'Approve or reject pending inter-branch stock requests'
              : 'Request stock replenishment from central warehouse or branches'}
          </p>
        </div>
        {!approvalMode && (
          <button
            type="button"
            onClick={() => navigate('/StockRequest/StockRequest')}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70]"
          >
            <RiAddLine className="h-4 w-4" />
            Add Stock Request
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5 shadow-sm">
        <div className="relative max-w-sm">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search request no or branch..."
            className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase text-[#E91E63]">
              <tr>
                <th className="px-4 py-3 text-center">Action</th>
                <th className="px-4 py-3">Request No</th>
                <th className="px-4 py-3">Request Date</th>
                <th className="px-4 py-3">{approvalMode ? 'Requested From' : 'From Branch'}</th>
                <th className="px-4 py-3">{approvalMode ? 'Requested To' : 'To Branch'}</th>
                <th className="px-4 py-3 text-center">Requested Qty</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {filteredRequests.map((r) => (
                <tr key={r.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewReq(r)}
                        title="View Details"
                        className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
                      >
                        <RiEyeLine className="h-4 w-4" />
                      </button>
                      {r.status === 'PENDING' && approvalMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDecision(r.id, 'APPROVED')}
                            className="flex items-center gap-1 rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#057A70]"
                          >
                            <RiCheckLine className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(r.id, 'REJECTED')}
                            className="flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-[#DB1215] hover:bg-rose-100"
                          >
                            <RiCloseLine className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {r.status === 'PENDING' && !approvalMode && (
                        <button
                          type="button"
                          onClick={() => handleCancelReq(r.id)}
                          title="Cancel"
                          className="rounded-lg p-1.5 text-[#A7144C] hover:bg-[#FFF2F6]"
                        >
                          <RiCloseLine className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] font-extrabold text-[#057A70]">{r.request_no}</td>
                  <td className="px-4 py-2.5">{r.request_date}</td>
                  <td className="px-4 py-2.5">{r.source_branch_name}</td>
                  <td className="px-4 py-2.5">{r.dest_branch_name}</td>
                  <td className="px-4 py-2.5 text-center font-bold">{r.total_qty}</td>
                  <td className="px-4 py-2.5 text-center">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        r.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : r.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredRequests.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#545454]">
                    No stock requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {viewReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h3 className="font-brand text-base font-extrabold">{viewReq.request_no} Details</h3>
              <button type="button" onClick={() => setViewReq(null)}>
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 space-y-1.5 text-xs">
              <div><strong>From:</strong> {viewReq.source_branch_name}</div>
              <div><strong>To:</strong> {viewReq.dest_branch_name}</div>
              <div><strong>Date:</strong> {viewReq.request_date}</div>
              <div><strong>Status:</strong> {viewReq.status}</div>
              <div><strong>Total Qty:</strong> {viewReq.total_qty}</div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setViewReq(null)}
                className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
