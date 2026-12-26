import React, { useCallback, useEffect, useState } from 'react';
import {
  RiAlertLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCheckboxCircleLine,
  RiDownload2Line,
  RiEyeLine,
  RiFileList3Line,
  RiFilter3Line,
  RiMore2Fill,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiTimeLine,
} from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { dashboardApi } from '../api';

export interface RecentSalesInvoicesSectionProps {
  branchId: number | null;
  financialYear: string;
  onSelectInvoice: (inv: any) => void;
  onViewAll: () => void;
}

const initialsOf = (name?: string) => {
  const parts = String(name || 'Walk-in')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const paymentBadgeClass = (mode?: string) => {
  const m = String(mode || '').toUpperCase();
  if (m === 'CASH') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (m === 'UPI') return 'bg-violet-50 text-violet-700 border-violet-200';
  if (m === 'CARD') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (m === 'ONLINE') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (m === 'MULTIPLE') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-[#EBF7F4] text-[#057A70] border-[#3C9F89]/30';
};

const statusBadgeClass = (status?: string) => {
  const s = String(status || '').toUpperCase();
  if (s === 'PAID') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (s === 'OVERDUE') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (s === 'PARTIAL') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

export const RecentSalesInvoicesSection: React.FC<RecentSalesInvoicesSectionProps> = ({
  branchId,
  financialYear,
  onSelectInvoice,
  onViewAll,
}) => {
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState({ total: 0, paid: 0, pending: 0, overdue: 0 });
  const [salesmen, setSalesmen] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [salesman, setSalesman] = useState('ALL');
  const [paymentMode, setPaymentMode] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const buildQs = useCallback(
    (overridePage?: number, overrideLimit?: number) => {
      const qs = new URLSearchParams();
      if (branchId) qs.set('branchId', String(branchId));
      if (!fromDate && !toDate && financialYear) qs.set('financialYear', financialYear);
      if (fromDate) qs.set('fromDate', fromDate);
      if (toDate) qs.set('toDate', toDate);
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (salesman !== 'ALL') qs.set('salesman', salesman);
      if (paymentMode !== 'ALL') qs.set('paymentMode', paymentMode);
      if (status !== 'ALL') qs.set('status', status);
      qs.set('page', String(overridePage ?? page));
      qs.set('limit', String(overrideLimit ?? limit));
      return qs.toString();
    },
    [branchId, financialYear, fromDate, toDate, debouncedSearch, salesman, paymentMode, status, page, limit]
  );

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res: any = await dashboardApi.recentInvoices(buildQs());
      setItems(Array.isArray(res.items) ? res.items : []);
      setSummary(res.summary || { total: Number(res.pagination?.total || 0), paid: 0, pending: 0, overdue: 0 });
      if (Array.isArray(res.salesmen)) setSalesmen(res.salesmen);
      setTotalPages(Math.max(1, Number(res.pagination?.totalPages || 1)));
    } catch (err: any) {
      setError(err?.message || 'Failed to load recent sales invoices.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [buildQs]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    salesman !== 'ALL' ||
    paymentMode !== 'ALL' ||
    status !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setFromDate('');
    setToDate('');
    setSalesman('ALL');
    setPaymentMode('ALL');
    setStatus('ALL');
    setPage(1);
  };

  const handleExportCsv = async () => {
    try {
      const res: any = await dashboardApi.recentInvoices(buildQs(1, 100));
      const rows = Array.isArray(res.items) ? res.items : items;
      if (rows.length === 0) return;
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['Invoice No', 'Date', 'Customer', 'Mobile', 'Salesman', 'Payment Mode', 'Status', 'Amount'];
      const lines = rows.map((inv: any) => [
        inv.invoice_no,
        inv.invoice_date,
        inv.customer_name || 'Walk-in Customer',
        inv.customer_mobile || '',
        inv.salesman_name || '—',
        inv.payment_mode || '',
        inv.computed_status || inv.payment_status || '',
        inv.total_amount ?? 0,
      ]);
      const csv = [header.map(esc).join(','), ...lines.map((l: unknown[]) => l.map(esc).join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hopkid-sales-invoices-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // ignore export error
    }
  };

  const startIdx = summary.total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(page * limit, summary.total);

  return (
    <section className="rounded-2xl border border-[#EBEBEB] bg-white shadow-sm overflow-hidden">
      {/* Header + 4 Summary Cards */}
      <div className="p-4 sm:p-5 border-b border-[#F1F5F9] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
            <RiFileList3Line className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1F2937]">
                Recent Sales Invoices
              </h2>
              <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70] border border-[#3C9F89]/25 tabular-nums">
                {summary.total}
              </span>
            </div>
            <p className="text-xs font-medium text-[#6B7280]">
              A quick view of the latest sales invoices
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Total Invoices', value: summary.total, icon: RiFileList3Line, cls: 'bg-[#F8FAFC] border-[#E5E7EB] text-[#1F2937]', iconCls: 'text-[#3C9F89]' },
            { label: 'Paid', value: summary.paid, icon: RiCheckboxCircleLine, cls: 'bg-emerald-50/70 border-emerald-200/70 text-emerald-900', iconCls: 'text-emerald-600' },
            { label: 'Pending', value: summary.pending, icon: RiTimeLine, cls: 'bg-amber-50/70 border-amber-200/70 text-amber-900', iconCls: 'text-amber-600' },
            { label: 'Overdue', value: summary.overdue, icon: RiAlertLine, cls: 'bg-rose-50/70 border-rose-200/70 text-rose-900', iconCls: 'text-rose-600' },
          ].map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => {
                setStatus(
                  card.label === 'Total Invoices'
                    ? 'ALL'
                    : card.label.toUpperCase()
                );
                setPage(1);
              }}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition hover:shadow-xs cursor-pointer ${card.cls}`}
            >
              <card.icon className={`h-5 w-5 shrink-0 ${card.iconCls}`} />
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-extrabold leading-none tabular-nums">
                  {card.value}
                </p>
                <p className="mt-1 text-[10.5px] font-semibold opacity-80 truncate">{card.label}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="px-4 sm:px-5 py-3 bg-[#FAFDFC] border-b border-[#F1F5F9] space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3C9F89]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice no, customer, mobile or salesman..."
              className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-white pl-9 pr-3 text-xs font-medium outline-none focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFiltersMobile((v) => !v)}
              className="inline-flex md:hidden h-9 items-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white px-3 text-xs font-bold text-[#374151]"
            >
              <RiFilter3Line className="h-4 w-4 text-[#3C9F89]" />
              Filters
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89]/35 bg-white px-3 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer"
            >
              <RiDownload2Line className="h-4 w-4" />
              Export
            </button>
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#3C9F89] px-3.5 text-xs font-bold text-white hover:bg-[#057A70] shadow-2xs cursor-pointer"
            >
              View All Invoices
              <RiArrowRightSLine className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className={`${showFiltersMobile ? 'grid' : 'hidden md:grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2`}>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-medium outline-none focus:border-[#3C9F89]"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-medium outline-none focus:border-[#3C9F89]"
          />
          <select
            value={salesman}
            onChange={(e) => {
              setSalesman(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-medium outline-none focus:border-[#3C9F89]"
          >
            <option value="ALL">All Salesmen</option>
            {salesmen.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={paymentMode}
            onChange={(e) => {
              setPaymentMode(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-medium outline-none focus:border-[#3C9F89]"
          >
            <option value="ALL">All Payments</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="ONLINE">Online</option>
            <option value="MULTIPLE">Multiple</option>
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-medium outline-none focus:border-[#3C9F89]"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="PARTIAL">Partial</option>
            <option value="OVERDUE">Overdue</option>
          </select>
          <button
            type="button"
            disabled={!hasActiveFilters}
            onClick={resetFilters}
            className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-3 text-xs font-bold text-[#4B5563] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="mx-5 mt-4 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadInvoices()}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-bold text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
          >
            <RiRefreshLine className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {/* Desktop / Tablet Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[10.5px] font-extrabold uppercase tracking-wide text-[#4B5563]">
              <th className="py-3 pl-5 pr-3">Invoice No.</th>
              <th className="py-3 px-3">Date</th>
              <th className="py-3 px-3">Customer</th>
              <th className="py-3 px-3">Salesman</th>
              <th className="py-3 px-3">Payment</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">Amount</th>
              <th className="py-3 pl-3 pr-5 text-right w-24">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={8} className="px-5 py-3">
                    <div className="h-7 animate-pulse rounded-lg bg-[#F1F5F9]" />
                  </td>
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center">
                  <RiFileList3Line className="mx-auto h-8 w-8 text-[#CBD5E1]" />
                  <p className="mt-2 text-xs font-bold text-[#4B5563]">
                    {hasActiveFilters
                      ? 'No invoices match the selected filters.'
                      : 'No invoices generated yet. Create your first bill in POS Billing.'}
                  </p>
                </td>
              </tr>
            ) : (
              items.map((inv) => {
                const displayStatus = inv.computed_status || inv.payment_status || 'PENDING';
                return (
                  <tr
                    key={inv.id}
                    onClick={() => onSelectInvoice(inv)}
                    className="cursor-pointer transition-colors hover:bg-[#F1FAF7]/70"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <span className="inline-flex items-center gap-1.5 font-mono font-extrabold text-[#3C9F89] hover:text-[#057A70]">
                        <RiFileList3Line className="h-4 w-4 shrink-0" />
                        {inv.invoice_no}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-[#4B5563] whitespace-nowrap">
                      {inv.invoice_date}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EBF7F4] text-[10px] font-extrabold text-[#057A70] border border-[#3C9F89]/25">
                          {initialsOf(inv.customer_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#1F2937] truncate max-w-[160px]">
                            {inv.customer_name || 'Walk-in Customer'}
                          </p>
                          {inv.customer_mobile && (
                            <p className="text-[10px] text-[#6B7280] tabular-nums">{inv.customer_mobile}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-medium text-[#4B5563]">
                      {inv.salesman_name || '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${paymentBadgeClass(inv.payment_mode)}`}>
                        {inv.payment_mode || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${statusBadgeClass(displayStatus)}`}>
                        {displayStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold text-[#111827] tabular-nums whitespace-nowrap">
                      {formatCurrency(inv.total_amount)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="relative inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectInvoice(inv)}
                          title="View Invoice"
                          className="rounded-lg p-1.5 text-[#3C9F89] hover:bg-[#EBF7F4] cursor-pointer"
                        >
                          <RiEyeLine className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpenMenuId((prev) => (prev === inv.id ? null : inv.id))}
                          title="More Actions"
                          className="rounded-lg p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] cursor-pointer"
                        >
                          <RiMore2Fill className="h-4 w-4" />
                        </button>
                        {openMenuId === inv.id && (
                          <div className="absolute right-0 top-8 z-30 w-36 rounded-xl border border-[#E5E7EB] bg-white py-1 shadow-lg text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onSelectInvoice(inv);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#EBF7F4]"
                            >
                              <RiEyeLine className="h-3.5 w-3.5 text-[#3C9F89]" /> View Details
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onSelectInvoice(inv);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#EBF7F4]"
                            >
                              <RiPrinterLine className="h-3.5 w-3.5 text-[#3C9F89]" /> Print Bill
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card Layout (< 768px) */}
      <div className="md:hidden divide-y divide-[#F1F5F9]">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4">
              <div className="h-16 animate-pulse rounded-xl bg-[#F1F5F9]" />
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="p-8 text-center">
            <RiFileList3Line className="mx-auto h-7 w-7 text-[#CBD5E1]" />
            <p className="mt-2 text-xs font-bold text-[#4B5563]">
              {hasActiveFilters ? 'No invoices match the selected filters.' : 'No invoices generated yet.'}
            </p>
          </div>
        ) : (
          items.map((inv) => {
            const displayStatus = inv.computed_status || inv.payment_status || 'PENDING';
            return (
              <div
                key={inv.id}
                onClick={() => onSelectInvoice(inv)}
                className="p-4 space-y-2.5 active:bg-[#EBF7F4]/40 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-extrabold text-[#3C9F89]">{inv.invoice_no}</p>
                    <p className="text-[11px] font-medium text-[#6B7280]">{inv.invoice_date}</p>
                  </div>
                  <p className="text-sm font-extrabold text-[#111827] tabular-nums">
                    {formatCurrency(inv.total_amount)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EBF7F4] text-[10px] font-extrabold text-[#057A70]">
                    {initialsOf(inv.customer_name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1F2937] truncate">
                      {inv.customer_name || 'Walk-in Customer'}
                    </p>
                    <p className="text-[10.5px] text-[#6B7280]">{inv.salesman_name || 'No salesman'}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${paymentBadgeClass(inv.payment_mode)}`}>
                      {inv.payment_mode || '—'}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass(displayStatus)}`}>
                      {displayStatus}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectInvoice(inv);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[11px] font-bold text-[#057A70]"
                  >
                    <RiEyeLine className="h-3.5 w-3.5" /> View
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#E5E7EB] bg-[#FAFDFC] px-4 sm:px-5 py-3 text-xs font-medium text-[#4B5563]">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Showing <strong className="text-[#111827]">{startIdx}–{endIdx}</strong> of{' '}
            <strong className="text-[#111827]">{summary.total}</strong> invoices
          </span>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="h-7 rounded-lg border border-[#D1D5DB] bg-white px-2 text-[11px] font-semibold outline-none focus:border-[#3C9F89]"
          >
            {[5, 10, 20, 50].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-bold text-[#374151] hover:bg-[#EBF7F4] disabled:opacity-40 cursor-pointer"
          >
            <RiArrowLeftSLine className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="px-2.5 text-[11px] font-bold text-[#1F2937] tabular-nums">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-bold text-[#374151] hover:bg-[#EBF7F4] disabled:opacity-40 cursor-pointer"
          >
            Next
            <RiArrowRightSLine className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
