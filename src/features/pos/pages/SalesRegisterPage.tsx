import React, { useMemo, useEffect, useState } from 'react';
import {
  RiDownload2Line,
  RiEditLine,
  RiEyeLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
} from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { useAuth } from '@/features/auth/AuthContext';
import { posApi } from '@/features/pos/api';
import { Pagination, StatusBadge, TableToolbar } from '@/shared/components/ui';
import { CloseRegisterModal } from '@/features/pos/components/CloseRegisterModal';
import type { Register } from '@/schemas';

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const SalesRegisterPage: React.FC = () => {
  const { showToast } = useToast();
  const [registers, setRegisters] = useState<Array<Register & Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const { activeBranchId, branches, user, hasPermission } = useAuth();
  const [openingCash, setOpeningCash] = useState(0);
  const [selectedRegisterId, setSelectedRegisterId] = useState<number | null>(null);

  const [canViewAllStores, setCanViewAllStores] = useState(false);
  const [storeFilter, setStoreFilter] = useState<string>('');
  const [summaryTotals, setSummaryTotals] = useState<Record<string, number> | null>(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');
  const [cashierFilter, setCashierFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number | undefined> = {
        ...(storeFilter ? { branchId: storeFilter } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
      };
      const [regList, summaryRes] = await Promise.all([
        posApi.listRegisters(params),
        posApi.consolidatedRegisterSummary(params),
      ]);
      setRegisters(regList);
      setCanViewAllStores(!!summaryRes?.can_view_all_stores);
      setSummaryTotals(summaryRes?.totals || null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load sales registers', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [storeFilter, statusFilter, startDate, endDate, activeBranchId]);

  const cashiers = useMemo(() => {
    const set = new Set<string>();
    registers.forEach((r) => {
      if (r.opened_by) set.add(String(r.opened_by));
    });
    return Array.from(set).sort();
  }, [registers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registers.filter((r) => {
      if (statusFilter !== 'ALL' && String(r.status).toUpperCase() !== statusFilter) return false;
      if (cashierFilter !== 'ALL' && String(r.opened_by || '') !== cashierFilter) return false;
      const opened = r.opened_at ? String(r.opened_at).slice(0, 10) : '';
      if (startDate && opened && opened < startDate) return false;
      if (endDate && opened && opened > endDate) return false;
      if (q) {
        const hay = `${r.register_no || ''} ${r.branch_name || ''} ${r.opened_by || ''} ${r.closed_by || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [registers, search, statusFilter, cashierFilter, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRegisters = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, cashierFilter, startDate, endDate, pageSize]);

  const branchHasOpenRegister = registers.some((r) => r.status === 'OPEN' && r.branch_id === activeBranchId);

  const openRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranchId) {
      showToast('Select a branch first', 'error');
      return;
    }
    try {
      await posApi.openRegister({ branch_id: activeBranchId, opening_cash: openingCash });
      showToast('Sales register opened');
      setOpeningCash(0);
      void load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to open register', 'error');
    }
  };

  const downloadReport = (r: Register & Record<string, any>) => {
    const totalSales = Number(r.total_sales ?? (Number(r.cash_sales || 0) + Number(r.upi_sales || 0) + Number(r.card_sales || 0)));
    const lines = [
      'HOPKID SALES REGISTER REPORT',
      `Register No: ${r.register_no}`,
      `Branch: ${r.branch_name}`,
      `Cashier: ${r.opened_by || '—'}`,
      `Opened At: ${formatDateTime(r.opened_at)}`,
      `Closed At: ${formatDateTime(r.closed_at)}`,
      `Status: ${r.status}`,
      '',
      `Opening Cash: ₹${r.opening_cash}`,
      `Cash Sales: ₹${r.cash_sales || 0}`,
      `UPI Sales: ₹${r.upi_sales || 0}`,
      `Card Sales: ₹${r.card_sales || 0}`,
      `Total Sales: ₹${totalSales}`,
      `Expected Cash: ₹${r.expected_cash || 0}`,
      `Actual Cash: ${r.actual_cash === null || r.actual_cash === undefined ? '—' : `₹${r.actual_cash}`}`,
      `Difference: ${r.cash_difference === null || r.cash_difference === undefined ? '—' : `₹${r.cash_difference}`}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${r.register_no || 'register'}-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">Sales Register</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Track cashier shifts, cash drawer balances, denominations, and tender totals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-60 cursor-pointer"
          >
            <RiRefreshLine className={`h-4 w-4 text-[#3C9F89] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {hasPermission('pos', 'canCreate') && !branchHasOpenRegister && (
            <form onSubmit={openRegister} className="flex items-center gap-2">
              <label className="text-xs font-bold text-[#242424]">
                Opening cash
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(Number(e.target.value))}
                  className="ml-2 w-28 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                />
              </label>
              <button
                type="submit"
                className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer"
              >
                Open Register
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Consolidated Role-Scoped Financial Summary */}
      {summaryTotals && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3 shadow-sm">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#6B7280]">Gross Sales</p>
            <p className="mt-1 text-base font-extrabold tabular-nums text-[#242424]">
              {formatCurrency(summaryTotals.gross_sales || 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3 shadow-sm">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#DB1215]">Sales Return</p>
            <p className="mt-1 text-base font-extrabold tabular-nums text-[#DB1215]">
              {(summaryTotals.sales_return || 0) > 0 ? `-${formatCurrency(summaryTotals.sales_return || 0)}` : formatCurrency(0)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#3C9F89]/35 bg-[#EBF7F4]/60 p-3 shadow-sm">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#057A70]">Net Sales</p>
            <p className="mt-1 text-base font-extrabold tabular-nums text-[#057A70]">
              {formatCurrency(summaryTotals.net_sales || 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3 shadow-sm">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#6B7280]">Cash / UPI / Card</p>
            <p className="mt-1 text-[11px] font-bold tabular-nums text-[#242424]">
              {formatCurrency(summaryTotals.cash_payment || 0)} · {formatCurrency(summaryTotals.upi_payment || 0)} · {formatCurrency(summaryTotals.card_payment || 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3 shadow-sm">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#6B7280]">Cash / Bank Refund</p>
            <p className="mt-1 text-[11px] font-bold tabular-nums text-[#DB1215]">
              {formatCurrency(summaryTotals.cash_refund || 0)} · {formatCurrency((summaryTotals.bank_refund || 0) + (summaryTotals.upi_refund || 0))}
            </p>
          </div>
          <div className="rounded-2xl border border-[#3C9F89]/30 bg-white p-3 shadow-sm">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#057A70]">Expected Cash</p>
            <p className="mt-1 text-base font-extrabold tabular-nums text-[#057A70]">
              {formatCurrency(summaryTotals.system_cash || 0)}
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
        {canViewAllStores ? (
          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#3C9F89]/40 bg-[#EBF7F4]/50 px-3 text-xs font-bold text-[#057A70]"
          >
            <option value="">All Stores</option>
            {branches.map((b: any) => (
              <option key={b.id} value={String(b.id)}>{b.name}</option>
            ))}
          </select>
        ) : (
          <div className="flex h-9 items-center rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-bold text-[#545454] truncate">
            {branches.find((b: any) => Number(b.id) === Number(user?.branchId || activeBranchId))?.name || 'Assigned Store'}
          </div>
        )}
        <div className="relative">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search register, branch, cashier..."
            className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-8 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
          />
        </div>
        <select
          value={cashierFilter}
          onChange={(e) => setCashierFilter(e.target.value)}
          className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
        >
          <option value="ALL">All Cashiers</option>
          {cashiers.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'OPEN' | 'CLOSED')}
          className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="CLOSED">CLOSED</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold"
        />
      </div>

      {/* Main Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4">
          <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#E43D78]">Sales Register</h1>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-bold text-[#30343B] hover:bg-[#EBF7F4] disabled:opacity-60 cursor-pointer"
            >
              <RiRefreshLine className={`h-4 w-4 text-[#3C9F89] ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {hasPermission('pos', 'canCreate') && !branchHasOpenRegister && (
              <form onSubmit={openRegister} className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(Number(e.target.value))}
                  placeholder="Opening cash"
                  className="h-9 w-28 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                />
                <button
                  type="submit"
                  className="h-9 rounded-[10px] bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#278B77] cursor-pointer"
                >
                  Open Register
                </button>
              </form>
            )}
          </div>
        </div>

        <TableToolbar
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search register, branch, cashier..."
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-y border-[#E5E7EB] bg-[#FFF8F2] text-[11px] font-extrabold uppercase tracking-wide text-[#E43D78]">
              <tr>
                <th className="px-4 py-3 text-center">ACTION</th>
                <th className="px-4 py-3">CASHIER</th>
                <th className="px-4 py-3">OPEN DATE</th>
                <th className="px-4 py-3">CLOSE DATE</th>
                <th className="px-4 py-3 text-center">STATUS</th>
                <th className="px-4 py-3 text-right">TOTAL SALES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {loading && registers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center font-semibold text-[#6B7280]">
                    Loading sales registers...
                  </td>
                </tr>
              ) : paginatedRegisters.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center font-semibold text-[#6B7280]">
                    No sales registers match your filters.
                  </td>
                </tr>
              ) : (
                paginatedRegisters.map((r) => {
                  const totalSales = Number(
                    r.total_sales ??
                      Number(r.cash_sales || 0) + Number(r.upi_sales || 0) + Number(r.card_sales || 0)
                  );
                  return (
                    <tr key={r.id} className="bg-white transition even:bg-[#FAFAFA] hover:bg-[#F5FAF8]">
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedRegisterId(r.id)}
                            title={r.status === 'OPEN' ? 'Edit / Current Register' : 'View Register Details'}
                            aria-label={r.status === 'OPEN' ? 'Edit Register' : 'View Register'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3C9F89]/30 bg-[#EBF7F4]/70 text-[#278B77] transition-colors hover:bg-[#3C9F89] hover:text-white cursor-pointer"
                          >
                            {r.status === 'OPEN' ? (
                              <RiEditLine className="h-4 w-4" />
                            ) : (
                              <RiEyeLine className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            title="Print Register Report"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] hover:bg-[#F7F7F7] cursor-pointer"
                          >
                            <RiPrinterLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadReport(r)}
                            title="Download Report"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] hover:bg-[#F7F7F7] cursor-pointer"
                          >
                            <RiDownload2Line className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#30343B]">{r.opened_by || '—'}</p>
                        <p className="text-[11px] font-medium text-[#6B7280]">
                          {r.register_no} · {r.branch_name}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[11px] font-semibold text-[#6B7280]">{formatDateTime(r.opened_at)}</td>
                      <td className="px-4 py-3 text-[11px] font-semibold text-[#6B7280]">{formatDateTime(r.closed_at)}</td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge tone={r.status === 'OPEN' ? 'success' : 'neutral'}>{r.status}</StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold tabular-nums text-[#30343B]">
                        {formatCurrency(totalSales)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={safePage}
          totalPages={totalPages}
          total={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Current Register Popup */}
      <CloseRegisterModal
        isOpen={selectedRegisterId !== null}
        registerId={selectedRegisterId}
        onCancel={() => setSelectedRegisterId(null)}
        onClosed={() => {
          setSelectedRegisterId(null);
          void load();
        }}
      />
    </div>
  );
};
