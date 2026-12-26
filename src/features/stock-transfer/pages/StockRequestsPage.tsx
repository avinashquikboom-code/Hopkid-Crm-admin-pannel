import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RiAddLine, RiCheckLine, RiCloseLine, RiEyeLine, RiSearchLine } from '@remixicon/react';
import { useToast } from '@/shared/context/ToastContext';
import { stockTransferApi } from '@/features/stock-transfer/api';
import type { StockRequest } from '@/schemas';

const getField = (r: StockRequest, key: string): unknown => (r as Record<string, unknown>)[key];

const extractRefNo = (r: StockRequest): string => {
  const direct = getField(r, 'reference_no') || getField(r, 'ref_no');
  if (direct) return String(direct);
  const notes = String(getField(r, 'notes') || '').trim();
  if (notes.startsWith('Ref:')) return notes.slice(4).trim() || '—';
  return notes || '—';
};

export const StockRequestsPage: React.FC<{ approvalMode?: boolean }> = ({ approvalMode = false }) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<StockRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewReq, setViewReq] = useState<StockRequest | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const reqList = await stockTransferApi.listRequests();
      setRequests(approvalMode ? reqList.filter((r) => r.status === 'PENDING') : reqList);
    } finally {
      setLoading(false);
    }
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
      `${r.request_no} ${r.source_branch_name} ${r.dest_branch_name} ${extractRefNo(r)}`
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  // Screen 2: Stock Request Approval List (exact reference card with teal left border accent)
  if (approvalMode) {
    return (
      <div className="min-w-0">
        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] border-l-4 border-l-[#057A70] bg-white shadow-sm">
          {/* Header */}
          <div className="border-b border-[#E5E7EB] px-5 py-4">
            <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#057A70]">
              Stock Approval List
            </h1>
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-[#E5E7EB] bg-[#EBF7F4] text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">
                <tr>
                  <th className="px-4 py-3 text-center">ACTION</th>
                  <th className="px-4 py-3">REQUESTNO</th>
                  <th className="px-4 py-3">REQUEST DATE</th>
                  <th className="px-4 py-3">REQUESTED FROM</th>
                  <th className="px-4 py-3">REQUESTED TO</th>
                  <th className="px-4 py-3">REFERENCE NO</th>
                  <th className="px-4 py-3 text-right">REQUESTEDQTY</th>
                  <th className="px-4 py-3 text-right">TRANSFEREDQTY</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                      Loading...
                    </td>
                  </tr>
                ) : filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                      No data found
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((r) => {
                    const transferredQty = Number(getField(r, 'transferred_qty') ?? getField(r, 'transfered_qty') ?? 0);
                    return (
                      <tr key={r.id} className="bg-white transition even:bg-[#FFFFFF] hover:bg-[#EBF7F4]/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewReq(r)}
                              title="View Request"
                              className="rounded-lg p-1.5 text-[#057A70] transition hover:bg-[#EBF7F4]"
                            >
                              <RiEyeLine className="h-4 w-4" />
                            </button>
                            {r.status === 'PENDING' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleDecision(r.id, 'APPROVED')}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#057A70]"
                                >
                                  <RiCheckLine className="h-3.5 w-3.5" /> Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDecision(r.id, 'REJECTED')}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100"
                                >
                                  <RiCloseLine className="h-3.5 w-3.5" /> Reject
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] font-extrabold text-[#057A70]">{r.request_no}</td>
                        <td className="px-4 py-3 font-medium text-[#374151]">{r.request_date}</td>
                        <td className="px-4 py-3 font-semibold text-[#242424]">{r.source_branch_name}</td>
                        <td className="px-4 py-3 font-semibold text-[#242424]">{r.dest_branch_name}</td>
                        <td className="px-4 py-3 font-medium text-[#545454]">{extractRefNo(r)}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#242424]">{r.total_qty ?? 0}</td>
                        <td className="px-4 py-3 text-right font-bold text-[#057A70]">{transferredQty}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="divide-y divide-[#E5E7EB] md:hidden">
            {loading ? (
              <div className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">Loading...</div>
            ) : filteredRequests.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">No data found</div>
            ) : (
              filteredRequests.map((r) => {
                const transferredQty = Number(getField(r, 'transferred_qty') ?? getField(r, 'transfered_qty') ?? 0);
                return (
                  <div key={r.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-extrabold text-[#057A70]">{r.request_no}</p>
                        <p className="text-[11px] font-medium text-[#6B7280]">{r.request_date}</p>
                      </div>
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-700">
                        {r.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-[#057A70]">Requested From</p>
                        <p className="font-semibold text-[#242424]">{r.source_branch_name}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-[#057A70]">Requested To</p>
                        <p className="font-semibold text-[#242424]">{r.dest_branch_name}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-[#057A70]">Reference No</p>
                        <p className="font-medium text-[#374151]">{extractRefNo(r)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-[#057A70]">Qty (Req / Trf)</p>
                        <p className="font-extrabold text-[#057A70]">
                          {r.total_qty ?? 0} / {transferredQty}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setViewReq(r)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#3C9F89] px-3 py-1.5 text-xs font-bold text-[#057A70]"
                      >
                        <RiEyeLine className="h-3.5 w-3.5" /> View
                      </button>
                      {r.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDecision(r.id, 'APPROVED')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#3C9F89] px-3 py-1.5 text-xs font-bold text-white"
                          >
                            <RiCheckLine className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(r.id, 'REJECTED')}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"
                          >
                            <RiCloseLine className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {viewReq && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                <h3 className="font-brand text-base font-extrabold text-[#057A70]">{viewReq.request_no} Details</h3>
                <button type="button" onClick={() => setViewReq(null)}>
                  <RiCloseLine className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-3 space-y-1.5 text-xs">
                <div><strong>Requested From:</strong> {viewReq.source_branch_name}</div>
                <div><strong>Requested To:</strong> {viewReq.dest_branch_name}</div>
                <div><strong>Reference No:</strong> {extractRefNo(viewReq)}</div>
                <div><strong>Date:</strong> {viewReq.request_date}</div>
                <div><strong>Status:</strong> {viewReq.status}</div>
                <div><strong>Requested Qty:</strong> {viewReq.total_qty}</div>
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewReq(null)}
                  className="rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 py-2 text-xs font-bold text-white"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Standard Stock Request List view
  return (
    <div className="min-w-0 space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#057A70]">
              Stock Request List
            </h1>
            <p className="text-xs font-medium text-[#6B7280]">
              Request stock replenishment from central warehouse or branches
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/StockRequest/StockRequest')}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 text-xs font-extrabold text-white shadow-sm hover:opacity-95"
          >
            <RiAddLine className="h-4 w-4" />
            Add Stock Request
          </button>
        </div>

        <div className="border-b border-[#E5E7EB] px-5 py-3">
          <div className="relative max-w-sm">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search request no or branch..."
              className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#EBF7F4] text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">
              <tr>
                <th className="px-4 py-3 text-center">ACTION</th>
                <th className="px-4 py-3">REQUEST NO</th>
                <th className="px-4 py-3">REQUEST DATE</th>
                <th className="px-4 py-3">FROM BRANCH</th>
                <th className="px-4 py-3">TO BRANCH</th>
                <th className="px-4 py-3 text-center">REQUESTED QTY</th>
                <th className="px-4 py-3 text-center">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredRequests.map((r) => (
                <tr key={r.id} className="bg-white transition even:bg-[#FFFFFF] hover:bg-[#EBF7F4]/60">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewReq(r)}
                        title="View Details"
                        className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4]"
                      >
                        <RiEyeLine className="h-4 w-4" />
                      </button>
                      {r.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => handleCancelReq(r.id)}
                          title="Cancel"
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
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
                  <td colSpan={7} className="py-10 text-center text-xs font-semibold text-[#6B7280]">
                    No data found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {viewReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="font-brand text-base font-extrabold text-[#057A70]">{viewReq.request_no} Details</h3>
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
                className="rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 py-2 text-xs font-bold text-white"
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
