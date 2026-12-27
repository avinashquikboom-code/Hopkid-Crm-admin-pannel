import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiDeleteBinLine,
  RiEditLine,
  RiFileExcel2Line,
  RiHistoryLine,
  RiSearchLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { contactsApi } from '@/features/contacts/api';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import type { CustomerHistory } from '@/schemas';

const escapeCsv = (val: unknown): string => {
  const str = val == null ? '' : String(val);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

export const CustomersPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const canCreate = hasPermission('contacts', 'canCreate');
  const canEdit = hasPermission('contacts', 'canEdit');
  const canDelete = hasPermission('contacts', 'canDelete');

  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [searchInput, setSearchInput] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [historyData, setHistoryData] = useState<CustomerHistory | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await contactsApi.listCustomersPage({ page, limit, search });
      setItems(Array.isArray(res?.items) ? res.items : []);
      setTotal(Number(res?.total ?? res?.items?.length ?? 0));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? Math.ceil((res?.total || 0) / limit))));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load customers', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async (row: Record<string, any>) => {
    if (!canDelete) return;
    if (!window.confirm(`Delete customer "${row.name}"?`)) return;
    try {
      await contactsApi.deleteCustomer(row.id);
      showToast('Customer deleted');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Unable to delete customer', 'error');
    }
  };

  const openHistory = async (row: Record<string, any>) => {
    try {
      setHistoryData(await contactsApi.customerHistory(row.id));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load purchase history', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await contactsApi.listCustomersPage({ page: 1, limit: 1000, search });
      const rows = Array.isArray(res?.items) ? res.items : [];
      if (rows.length === 0) {
        showToast('No customers to export', 'error');
        return;
      }
      const headers = ['Name', 'Contact No', 'GST No', 'Total Purchase', 'Points', 'Credits', 'Status', 'Branch', 'Created By'];
      const csvRows = rows.map((r) => [
        r.name || '',
        r.mobile || '',
        r.gstin || '',
        Number(r.total_purchase ?? 0).toFixed(2),
        Number(r.loyalty_points ?? 0),
        Number(r.credit_balance ?? 0).toFixed(2),
        Number(r.active ?? 1) === 1 ? 'Active' : 'Inactive',
        r.branch?.name || r.branch_name || '',
        r.created_by_name || '',
      ]);
      const csv = [headers, ...csvRows].map((row) => row.map(escapeCsv).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hopkid-customers-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported ${rows.length} customer(s)`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to export customers', 'error');
    }
  };

  const startEntry = total === 0 ? 0 : (page - 1) * limit + 1;
  const endEntry = Math.min(page * limit, total);

  const pageNumbers: number[] = [];
  const winStart = Math.max(1, page - 2);
  const winEnd = Math.min(totalPages, winStart + 4);
  for (let i = Math.max(1, winEnd - 4); i <= winEnd; i++) pageNumbers.push(i);

  return (
    <div className="min-w-0 space-y-5">
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {/* Card Header */}
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#057A70]">
            List Of Customer
          </h1>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
            >
              <RiFileExcel2Line className="h-4 w-4" />
              Export Excel
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => navigate('/Customer/CustomerAdd')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
              >
                <RiAddLine className="h-4 w-4" />
                Add Customer
              </button>
            )}
          </div>
        </div>

        {/* Table Controls */}
        <div className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#545454]">
            <span>Show entries</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-[#242424] focus:border-[#3C9F89] focus:outline-none"
            >
              {[10, 25, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
          <div className="relative w-full sm:w-72">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, mobile or GST..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs font-semibold text-[#242424] placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[940px] text-left text-xs">
            <thead className="border-y border-[#E5E7EB] bg-[#EBF7F4] text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">
              <tr>
                <th className="px-4 py-3 text-center">ACTIONS</th>
                <th className="px-4 py-3">NAME</th>
                <th className="px-4 py-3">CONTACT NO</th>
                <th className="px-4 py-3">GST NO</th>
                <th className="px-4 py-3 text-center">TOTAL PURCHASE</th>
                <th className="px-4 py-3 text-center">POINTS</th>
                <th className="px-4 py-3 text-center">CREDITS</th>
                <th className="px-4 py-3 text-center">STATUS</th>
                <th className="px-4 py-3">BRANCH</th>
                <th className="px-4 py-3">CREATED BY</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                    Loading customers...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                    No customers found.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const isActive = Number(row.active ?? 1) === 1;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => navigate(`/contacts/customers/${row.id}`)}
                      className="cursor-pointer bg-white transition even:bg-[#FFFFFF] hover:bg-[#EBF7F4]/60"
                    >
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => navigate(`/contacts/customers/${row.id}/edit`)}
                              title="Edit Customer"
                              className="rounded-lg p-1.5 text-emerald-600 transition hover:bg-emerald-50"
                            >
                              <RiEditLine className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openHistory(row)}
                            title="Purchase History"
                            className="rounded-lg p-1.5 text-[#545454] transition hover:bg-[#EBF7F4] hover:text-[#057A70]"
                          >
                            <RiHistoryLine className="h-4 w-4" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(row)}
                              title="Delete Customer"
                              className="rounded-lg p-1.5 text-rose-600 transition hover:bg-rose-50"
                            >
                              <RiDeleteBinLine className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-extrabold uppercase text-[#057A70]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/contacts/customers/${row.id}`);
                          }}
                          className="cursor-pointer uppercase text-left text-[#3C9F89] hover:text-[#278B77] hover:underline"
                        >
                          {row.name}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#374151]">{row.mobile || '—'}</td>
                      <td className="px-4 py-3 font-mono text-[11px] font-medium text-[#545454]">
                        {row.gstin || '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-block rounded-full bg-[#1F2937] px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {formatCurrency(row.total_purchase ?? 0)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-block rounded-full bg-[#1F2937] px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {Number(row.loyalty_points ?? 0)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-block rounded-full bg-[#1F2937] px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {formatCurrency(row.credit_balance ?? 0)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-gray-100 text-gray-600 border border-gray-200'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#374151]">{row.branch?.name || row.branch_name || '—'}</td>
                      <td className="px-4 py-3 font-medium text-[#374151]">{row.created_by_name || '—'}</td>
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
            <div className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">Loading customers...</div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">No customers found.</div>
          ) : (
            items.map((row) => {
              const isActive = Number(row.active ?? 1) === 1;
              return (
                <div key={row.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/contacts/customers/${row.id}`)}
                        className="cursor-pointer truncate text-left text-sm font-extrabold uppercase text-[#3C9F89] hover:text-[#278B77] hover:underline"
                      >
                        {row.name}
                      </button>
                      <p className="text-xs font-semibold text-[#374151]">{row.mobile || '—'}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[#1F2937] px-2 py-1.5 text-white">
                      <p className="text-[9px] uppercase text-gray-300">Purchase</p>
                      <p className="text-[11px] font-bold">{formatCurrency(row.total_purchase ?? 0)}</p>
                    </div>
                    <div className="rounded-lg bg-[#1F2937] px-2 py-1.5 text-white">
                      <p className="text-[9px] uppercase text-gray-300">Points</p>
                      <p className="text-[11px] font-bold">{Number(row.loyalty_points ?? 0)}</p>
                    </div>
                    <div className="rounded-lg bg-[#1F2937] px-2 py-1.5 text-white">
                      <p className="text-[9px] uppercase text-gray-300">Credits</p>
                      <p className="text-[11px] font-bold">{formatCurrency(row.credit_balance ?? 0)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#545454]">
                    <span>GST: {row.gstin || '—'}</span>
                    <span>Branch: {row.branch?.name || row.branch_name || '—'}</span>
                    <span>Created By: {row.created_by_name || '—'}</span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => navigate(`/contacts/customers/${row.id}/edit`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-bold text-emerald-700"
                      >
                        <RiEditLine className="h-3.5 w-3.5" /> Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openHistory(row)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-bold text-[#545454]"
                    >
                      <RiHistoryLine className="h-3.5 w-3.5" /> History
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600"
                      >
                        <RiDeleteBinLine className="h-3.5 w-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-[#E5E7EB] bg-[#FFFFFF] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-semibold text-[#6B7280]">
            Showing <span className="font-extrabold text-[#242424]">{startEntry}</span>–
            <span className="font-extrabold text-[#242424]">{endEntry}</span> of{' '}
            <span className="font-extrabold text-[#242424]">{total}</span> entries
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-bold text-[#374151] hover:bg-[#EBF7F4] disabled:opacity-50"
            >
              <RiArrowLeftSLine className="h-4 w-4" />
              Previous
            </button>
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-extrabold transition ${
                  num === page
                    ? 'bg-[#057A70] text-white shadow-sm'
                    : 'border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#EBF7F4]'
                }`}
              >
                {num}
              </button>
            ))}
            {pageNumbers[pageNumbers.length - 1] < totalPages && (
              <>
                <span className="px-1 text-xs text-[#9CA3AF]">…</span>
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  className="h-8 min-w-[32px] rounded-lg border border-[#E5E7EB] bg-white px-2 text-xs font-bold text-[#374151] hover:bg-[#EBF7F4]"
                >
                  {totalPages}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-bold text-[#374151] hover:bg-[#EBF7F4] disabled:opacity-50"
            >
              Next
              <RiArrowRightSLine className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Purchase History Modal */}
      {historyData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#057A70]">
              {historyData.item.name} — Purchase History
            </h2>
            <p className="text-xs text-[#545454]">
              Mobile: {historyData.item.mobile} · Loyalty: {historyData.item.loyalty_points} pts · Credits:{' '}
              {formatCurrency(historyData.item.credit_balance)}
            </p>
            <div className="mt-4 max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#EBF7F4] text-[10px] font-extrabold uppercase text-[#057A70]">
                  <tr>
                    <th className="px-3 py-2">Invoice No</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Mode</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-3 py-2 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {(historyData.invoices || []).map((inv: any) => (
                    <tr key={inv.id}>
                      <td className="px-3 py-2 font-bold text-[#057A70]">{inv.invoice_no}</td>
                      <td className="px-3 py-2">{inv.invoice_date}</td>
                      <td className="px-3 py-2">{inv.payment_mode}</td>
                      <td className="px-3 py-2 text-right font-extrabold">{formatCurrency(inv.total_amount)}</td>
                      <td className="px-3 py-2 text-center">{inv.payment_status}</td>
                    </tr>
                  ))}
                  {(!historyData.invoices || historyData.invoices.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#545454]">
                        No invoices yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryData(null)}
                className="rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 py-2 text-xs font-extrabold text-white"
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
