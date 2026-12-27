import React, { useCallback, useEffect, useState } from 'react';
import {
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiCloseLine,
  RiDownload2Line,
  RiFilter3Line,
  RiGroupLine,
  RiRefreshLine,
  RiSearchLine,
} from '@remixicon/react';
import * as XLSX from 'xlsx';
import { formatCurrency } from '@/shared/lib/format';
import { dashboardApi } from '../api';

interface SegmentItem {
  key: string;
  name: string;
  description: string;
  color: string;
  count: number;
  percentage: number;
  totalPurchaseValue: number;
  avgPurchaseValue: number;
}

interface InsightCustomer {
  id: number;
  name: string;
  mobile: string;
  email: string | null;
  membership_tier: string;
  pos_purchase: number;
  ecommerce_purchase: number;
  returns_amount: number;
  total_purchase: number;
  frequency: number;
  last_purchase_date: string | null;
  recency_days: number;
  r_score: number;
  f_score: number;
  m_score: number;
  segment: string;
  segment_name: string;
  channels: string[];
}

interface CustomerPurchaseInsightSectionProps {
  branchId: number | null;
}

type DatePreset = 'all' | 'today' | 'week' | 'month' | 'year' | 'custom';

export const CustomerPurchaseInsightSection: React.FC<CustomerPurchaseInsightSectionProps> = ({
  branchId,
}) => {
  // Draft filter inputs
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [minPurchaseInput, setMinPurchaseInput] = useState('1000');
  const [maxPurchaseInput, setMaxPurchaseInput] = useState('');

  // Applied filters sent to backend
  const [applied, setApplied] = useState({
    datePreset: 'all' as DatePreset,
    from: '',
    to: '',
    minPurchase: 1000,
    maxPurchase: '' as string,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    totalQualifyingCustomers: 0,
    totalPurchaseValue: 0,
    avgPurchaseValue: 0,
    totalRegisteredCustomers: 0,
    qualifyingRate: 0,
  });
  const [segments, setSegments] = useState<SegmentItem[]>([]);
  const [methodology, setMethodology] = useState<Record<string, string> | null>(null);

  // Drill-down modal state
  const [selectedSegment, setSelectedSegment] = useState<SegmentItem | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSearch, setModalSearch] = useState('');
  const [sortBy, setSortBy] = useState<'total_purchase' | 'frequency' | 'last_purchase_date' | 'name'>('total_purchase');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [modalRows, setModalRows] = useState<InsightCustomer[]>([]);
  const [modalPagination, setModalPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [modalTotalValue, setModalTotalValue] = useState(0);
  const [exporting, setExporting] = useState(false);

  const buildQuery = useCallback(
    (extra: Record<string, string | number | undefined> = {}) => {
      const qs = new URLSearchParams();
      if (branchId && branchId > 0) qs.set('branchId', String(branchId));
      qs.set('datePreset', applied.datePreset);
      if (applied.datePreset === 'custom') {
        if (applied.from) qs.set('from', applied.from);
        if (applied.to) qs.set('to', applied.to);
      }
      qs.set('minPurchase', String(applied.minPurchase));
      if (applied.maxPurchase !== '') qs.set('maxPurchase', applied.maxPurchase);
      Object.entries(extra).forEach(([k, v]) => {
        if (v !== undefined && String(v).trim() !== '') qs.set(k, String(v));
      });
      return qs.toString();
    },
    [branchId, applied],
  );

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res: any = await dashboardApi.customerInsight(buildQuery());
      setSummary(
        res?.summary || {
          totalQualifyingCustomers: 0,
          totalPurchaseValue: 0,
          avgPurchaseValue: 0,
          totalRegisteredCustomers: 0,
          qualifyingRate: 0,
        },
      );
      setSegments(Array.isArray(res?.segments) ? res.segments : []);
      setMethodology(res?.methodology || null);
    } catch (err: any) {
      setError(err?.message || 'Failed to load customer purchase insights.');
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const loadSegmentCustomers = useCallback(async () => {
    if (!selectedSegment) return;
    setModalLoading(true);
    setModalError(null);
    try {
      const res: any = await dashboardApi.customerInsightCustomers(
        buildQuery({
          segment: selectedSegment.key,
          search: modalSearch.trim() || undefined,
          sortBy,
          sortDir,
          page,
          limit: 20,
        }),
      );
      setModalRows(Array.isArray(res?.items) ? res.items : []);
      setModalPagination(res?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
      setModalTotalValue(Number(res?.summary?.totalPurchaseValue || 0));
    } catch (err: any) {
      setModalError(err?.message || 'Failed to load segment customers.');
    } finally {
      setModalLoading(false);
    }
  }, [selectedSegment, buildQuery, modalSearch, sortBy, sortDir, page]);

  useEffect(() => {
    if (!selectedSegment) return;
    const t = setTimeout(() => void loadSegmentCustomers(), modalSearch ? 250 : 0);
    return () => clearTimeout(t);
  }, [selectedSegment, loadSegmentCustomers, modalSearch]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const min = minPurchaseInput.trim() === '' ? 0 : Number(minPurchaseInput);
    const maxRaw = maxPurchaseInput.trim();
    const max = maxRaw === '' ? '' : String(Number(maxRaw));
    if (!Number.isFinite(min) || min < 0) {
      setError('Minimum purchase value must be a non-negative number.');
      return;
    }
    if (maxRaw !== '' && (!Number.isFinite(Number(maxRaw)) || Number(maxRaw) < min)) {
      setError('Maximum purchase value cannot be less than minimum purchase value.');
      return;
    }
    if (datePreset === 'custom' && fromDate && toDate && fromDate > toDate) {
      setError('From date cannot be after To date.');
      return;
    }
    setError(null);
    setApplied({ datePreset, from: fromDate, to: toDate, minPurchase: min, maxPurchase: max });
  };

  const handleReset = () => {
    setDatePreset('all');
    setFromDate('');
    setToDate('');
    setMinPurchaseInput('1000');
    setMaxPurchaseInput('');
    setError(null);
    setApplied({ datePreset: 'all', from: '', to: '', minPurchase: 1000, maxPurchase: '' });
  };

  const handleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'name' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const handleExportExcel = async () => {
    if (!selectedSegment || exporting) return;
    setExporting(true);
    try {
      const res: any = await dashboardApi.customerInsightCustomers(
        buildQuery({
          segment: selectedSegment.key,
          search: modalSearch.trim() || undefined,
          sortBy,
          sortDir,
          page: 1,
          limit: 500,
        }),
      );
      const rows: InsightCustomer[] = Array.isArray(res?.items) ? res.items : [];
      const sheetData = rows.map((c) => ({
        'Customer Name': c.name,
        Mobile: c.mobile,
        Email: c.email || '',
        Membership: c.membership_tier,
        Segment: c.segment_name,
        Channels: (c.channels || []).join(', '),
        'POS Purchase (INR)': c.pos_purchase,
        'Ecommerce Purchase (INR)': c.ecommerce_purchase,
        'Returns (INR)': c.returns_amount,
        'Net Purchase Value (INR)': c.total_purchase,
        'Purchases': c.frequency,
        'Last Purchase Date': c.last_purchase_date || '',
        'Recency (Days)': c.recency_days,
        'RFM Score': `${c.r_score}-${c.f_score}-${c.m_score}`,
      }));
      const ws = XLSX.utils.json_to_sheet(sheetData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, selectedSegment.name.slice(0, 31));
      XLSX.writeFile(wb, `hopkid-customer-insight-${selectedSegment.key.toLowerCase()}.xlsx`);
    } catch (err: any) {
      setModalError(err?.message || 'Failed to export Excel file.');
    } finally {
      setExporting(false);
    }
  };

  const openSegment = (seg: SegmentItem) => {
    setSelectedSegment(seg);
    setModalSearch('');
    setSortBy('total_purchase');
    setSortDir('desc');
    setPage(1);
    setModalError(null);
  };

  const SortIcon = ({ col }: { col: typeof sortBy }) => {
    if (sortBy !== col) return null;
    return sortDir === 'asc' ? (
      <RiArrowUpSLine className="inline h-3.5 w-3.5" />
    ) : (
      <RiArrowDownSLine className="inline h-3.5 w-3.5" />
    );
  };

  return (
    <section className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5 shadow-xs">
      {/* Section Header */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
            <RiGroupLine className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#1F2937]">Customer Purchase Insight</h2>
            <p className="text-xs font-medium text-[#6B7280]">
              RFM segmentation across completed POS &amp; Ecommerce net purchases (excludes cancelled &amp; returned amounts).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#3C9F89]/25 bg-[#EBF7F4] px-3 py-1 text-[11px] font-bold text-[#3C9F89] tabular-nums">
            Threshold: &gt; {formatCurrency(applied.minPurchase)}
            {applied.maxPurchase !== '' ? ` to ${formatCurrency(Number(applied.maxPurchase))}` : ' (No Limit)'}
          </span>
          <button
            type="button"
            onClick={() => void loadSummary()}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
          >
            <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <form
        onSubmit={handleApply}
        className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
      >
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">Date Range</label>
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePreset)}
            className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="year">This Year</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>

        {datePreset === 'custom' && (
          <>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              />
            </div>
          </>
        )}

        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">
            Min Purchase (₹)
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={minPurchaseInput}
            onChange={(e) => setMinPurchaseInput(e.target.value)}
            placeholder="1000"
            className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-bold tabular-nums text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">
            Max Purchase (₹)
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={maxPurchaseInput}
            onChange={(e) => setMaxPurchaseInput(e.target.value)}
            placeholder="No Limit"
            className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-bold tabular-nums text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 lg:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#3C9F89] px-4 text-xs font-extrabold text-white transition hover:bg-[#278B77] disabled:opacity-50 cursor-pointer"
          >
            <RiFilter3Line className="h-3.5 w-3.5" />
            Apply Filter
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleReset}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
          >
            Reset
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Summary KPI Row */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#3C9F89]/25 bg-[#EBF7F4] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#3C9F89]">
            Qualifying Customers
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#057A70]">
            {summary.totalQualifyingCustomers}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-[#278B77]">
            {summary.qualifyingRate}% of {summary.totalRegisteredCustomers} registered customers
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">
            Combined Net Purchase Value
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#1F2937]">
            {formatCurrency(summary.totalPurchaseValue)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-[#6B7280]">
            POS + Ecommerce net of returns
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">
            Avg. Purchase / Customer
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#1F2937]">
            {formatCurrency(summary.avgPurchaseValue)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-[#6B7280]">
            Among qualifying customers
          </p>
        </div>
      </div>

      {/* 8-Segment RFM Grid */}
      {loading && segments.length === 0 ? (
        <div className="py-12 text-center text-xs font-semibold text-[#6B7280]">
          Loading customer insights...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {segments.map((seg) => (
            <button
              key={seg.key}
              type="button"
              onClick={() => openSegment(seg)}
              className="group flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 text-left transition hover:border-[#3C9F89] hover:shadow-md cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#1F2937] group-hover:text-[#057A70]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    {seg.name}
                  </span>
                  <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[#374151]">
                    {seg.percentage}%
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-medium leading-snug text-[#6B7280]">
                  {seg.description}
                </p>
              </div>

              <div className="mt-4 space-y-2">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(seg.count > 0 ? 4 : 0, seg.percentage))}%`,
                      backgroundColor: seg.color,
                    }}
                  />
                </div>
                <div className="flex items-end justify-between text-xs">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#6B7280]">Customers</p>
                    <p className="text-base font-extrabold tabular-nums text-[#1F2937]">{seg.count}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase text-[#6B7280]">Total Purchase</p>
                    <p className="text-sm font-extrabold tabular-nums text-[#3C9F89]">
                      {formatCurrency(seg.totalPurchaseValue)}
                    </p>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {methodology && (
        <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-[11px] text-[#4B5563]">
          <span className="font-bold text-[#1F2937]">RFM Rules: </span>
          <span>R: {methodology.recency}</span> · <span>F: {methodology.frequency}</span> ·{' '}
          <span>M: {methodology.monetary}</span>
        </div>
      )}

      {/* Drill-down Customer List Modal */}
      {selectedSegment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedSegment.name} customers`}
          onClick={() => setSelectedSegment(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[85dvh] sm:w-[94vw] sm:max-w-[1100px] sm:rounded-2xl sm:border sm:border-[#E5E7EB]"
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 py-3.5 sm:px-6">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: selectedSegment.color }}
                  />
                  <h3 className="truncate text-base font-extrabold text-[#1F2937]">
                    {selectedSegment.name}
                  </h3>
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#6B7280] tabular-nums">
                  {modalPagination.total} qualifying customer{modalPagination.total === 1 ? '' : 's'} · Combined Net Purchase: <strong className="text-[#3C9F89]">{formatCurrency(modalTotalValue)}</strong>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={exporting || modalPagination.total === 0}
                  onClick={() => void handleExportExcel()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-3 text-xs font-bold text-white hover:bg-[#278B77] disabled:opacity-50 cursor-pointer"
                >
                  <RiDownload2Line className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{exporting ? 'Exporting...' : 'Export Excel'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSegment(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                >
                  <RiCloseLine className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Search Bar */}
            <div className="shrink-0 border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 sm:px-6">
              <div className="relative max-w-sm">
                <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
                <input
                  value={modalSearch}
                  onChange={(e) => {
                    setModalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, mobile or email..."
                  className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white pl-9 pr-3 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
                />
              </div>
            </div>

            {/* Table Body */}
            <div className="flex-1 min-h-0 overflow-auto">
              {modalError && (
                <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {modalError}
                </div>
              )}
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="sticky top-0 bg-[#EBF7F4] text-[11px] font-bold uppercase text-[#057A70]">
                  <tr>
                    <th className="px-4 py-2.5 cursor-pointer" onClick={() => handleSort('name')}>
                      Customer <SortIcon col="name" />
                    </th>
                    <th className="px-4 py-2.5">Mobile</th>
                    <th className="px-4 py-2.5">Channels</th>
                    <th className="px-4 py-2.5 text-right cursor-pointer" onClick={() => handleSort('total_purchase')}>
                      Total Purchase <SortIcon col="total_purchase" />
                    </th>
                    <th className="px-4 py-2.5 text-center cursor-pointer" onClick={() => handleSort('frequency')}>
                      Purchases <SortIcon col="frequency" />
                    </th>
                    <th className="px-4 py-2.5 cursor-pointer" onClick={() => handleSort('last_purchase_date')}>
                      Last Purchase <SortIcon col="last_purchase_date" />
                    </th>
                    <th className="px-4 py-2.5 text-center">RFM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {modalLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[#6B7280]">
                        Loading customers...
                      </td>
                    </tr>
                  ) : modalRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[#6B7280]">
                        No customers match the selected filters in this segment.
                      </td>
                    </tr>
                  ) : (
                    modalRows.map((c) => (
                      <tr key={c.id} className="hover:bg-[#F8FCFA]">
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-[#1F2937]">{c.name}</p>
                          <p className="text-[11px] text-[#6B7280]">{c.membership_tier}</p>
                        </td>
                        <td className="px-4 py-2.5 font-semibold tabular-nums text-[#374151]">
                          {c.mobile || '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {(c.channels || []).map((ch) => (
                              <span
                                key={ch}
                                className="rounded bg-[#EBF7F4] px-1.5 py-0.5 text-[10px] font-bold text-[#3C9F89]"
                              >
                                {ch}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-extrabold tabular-nums text-[#057A70]">
                          {formatCurrency(c.total_purchase)}
                        </td>
                        <td className="px-4 py-2.5 text-center font-bold tabular-nums text-[#1F2937]">
                          {c.frequency}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-[#374151]">
                          {c.last_purchase_date || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-center font-mono text-[11px] font-bold text-[#4B5563]">
                          {c.r_score}-{c.f_score}-{c.m_score}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex shrink-0 items-center justify-between border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 text-xs sm:px-6">
              <span className="font-medium text-[#6B7280] tabular-nums">
                Page {modalPagination.page} of {modalPagination.totalPages} ({modalPagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || modalLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 font-bold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= modalPagination.totalPages || modalLoading}
                  onClick={() => setPage((p) => Math.min(modalPagination.totalPages, p + 1))}
                  className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 font-bold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
