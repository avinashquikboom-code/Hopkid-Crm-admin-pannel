import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiDeleteBinLine,
  RiEditLine,
  RiErrorWarningLine,
  RiFileExcel2Line,
  RiPrinterLine,
  RiSearchLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { contactsApi } from '@/features/contacts/api';
import { purchaseApi } from '@/features/purchase/api';
import type { Supplier } from '@/schemas';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const PurchaseReturnListPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeBranchId } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    contactsApi.listSuppliers().then(setSuppliers).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await purchaseApi.listReturnsFiltered({
        search: search.trim() || undefined,
        supplierId: supplierId || undefined,
        branchId: activeBranchId || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      setError(err?.message || 'Failed to load purchase returns.');
    } finally {
      setLoading(false);
    }
  }, [search, supplierId, activeBranchId, startDate, endDate, page, limit]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async (row: Record<string, any>) => {
    if (!window.confirm(`Cancel Debit Note "${row.debit_note_no}" and reverse its stock?`)) return;
    try {
      await purchaseApi.cancelReturn(Number(row.id));
      showToast('Purchase return cancelled & stock restored');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Cannot cancel purchase return', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#E91E63]">Purchase Return List</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Manage debit notes, supplier returns, stock reversals and Excel exports
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              purchaseApi
                .exportReturnsCsv({ search, supplierId, startDate, endDate })
                .then(() => showToast('Purchase returns exported'))
                .catch((err: any) => showToast(err?.message || 'Export failed', 'error'))
            }
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3.5 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4]"
          >
            <RiFileExcel2Line className="h-4 w-4" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => navigate('/Product/PurchaseReturn')}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70]"
          >
            <RiAddLine className="h-4 w-4" />
            Add Purchase Return
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search debit note, supplier..."
            className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
          />
        </div>
        <select
          value={supplierId}
          onChange={(e) => { setSupplierId(e.target.value); setPage(1); }}
          className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
        >
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
          className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
          className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 11-Column Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase text-[#E91E63]">
              <tr>
                <th className="px-3 py-3 text-center">Action</th>
                <th className="px-3 py-3">Debit Note No</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Supplier Name</th>
                <th className="px-3 py-3">Supplier Bill No</th>
                <th className="px-3 py-3 text-center">Total Qty</th>
                <th className="px-3 py-3 text-right">Total Amount</th>
                <th className="px-3 py-3">Created By</th>
                <th className="px-3 py-3">Created Date</th>
                <th className="px-3 py-3">Updated By</th>
                <th className="px-3 py-3">Updated Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse"><td colSpan={11} className="px-4 py-3"><div className="h-4 rounded bg-[#F1F5F9]" /></td></tr>
                ))
              ) : items.length === 0 ? (
                <tr><td colSpan={11} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">No purchase returns found.</td></tr>
              ) : (
                items.map((r, idx) => (
                  <tr key={r.id} className={idx % 2 === 1 ? 'bg-[#FFFBF6] hover:bg-[#EBF7F4]/40' : 'bg-white hover:bg-[#EBF7F4]/40'}>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1">
                        <button type="button" onClick={() => navigate(`/purchase/returns/${r.id}/edit`)} title="Edit" className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4]"><RiEditLine className="h-4 w-4" /></button>
                        <button type="button" onClick={() => window.print()} title="Print" className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F1F5F9]"><RiPrinterLine className="h-4 w-4" /></button>
                        {r.status !== 'CANCELLED' && (
                          <button type="button" onClick={() => handleCancel(r)} title="Cancel & Reverse Stock" className="rounded-lg p-1.5 text-[#A7144C] hover:bg-[#FFF2F6]"><RiDeleteBinLine className="h-4 w-4" /></button>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-[#057A70]">
                      {r.debit_note_no}
                      {r.status === 'CANCELLED' && <span className="ml-1.5 rounded bg-rose-50 px-1.5 py-0.5 text-[9px] text-rose-600">CANCELLED</span>}
                    </td>
                    <td className="px-3 py-2.5 font-semibold">{r.return_date}</td>
                    <td className="px-3 py-2.5 font-bold text-[#242424]">{r.supplier_name}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#545454]">{r.supplier_bill_no || '—'}</td>
                    <td className="px-3 py-2.5 text-center font-bold">{r.total_qty ?? 0}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-[#242424]">{formatCurrency(Number(r.total_amount || 0))}</td>
                    <td className="px-3 py-2.5 text-[#545454]">{r.created_by || 'Admin'}</td>
                    <td className="px-3 py-2.5 text-[#545454]">{fmtDate(r.createdAt)}</td>
                    <td className="px-3 py-2.5 text-[#545454]">{r.updated_by || r.created_by || 'Admin'}</td>
                    <td className="px-3 py-2.5 text-[#545454]">{fmtDate(r.updatedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBEB] bg-[#F8FAFC] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#545454]">
            <span>Showing {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}</span>
            <select value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }} className="rounded-lg border border-[#EBEBEB] bg-white px-2 py-1 text-xs font-bold">
              {[10, 25, 50, 100].map((sz) => <option key={sz} value={sz}>{sz} / page</option>)}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white hover:bg-[#EBF7F4] disabled:opacity-40"><RiArrowLeftSLine className="h-4 w-4" /></button>
            <span className="px-2 font-bold">Page {page} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white hover:bg-[#EBF7F4] disabled:opacity-40"><RiArrowRightSLine className="h-4 w-4" /></button>
          </div>
        </div>
      </div>
    </div>
  );
};
