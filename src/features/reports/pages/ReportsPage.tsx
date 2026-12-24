import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiBarChartBoxLine,
  RiBox3Line,
  RiCalendarLine,
  RiErrorWarningLine,
  RiExchangeLine,
  RiFileExcel2Line,
  RiFileList3Line,
  RiGiftLine,
  RiLineChartLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiShoppingBag3Line,
  RiShoppingCart2Line,
  RiStore2Line,
  RiTruckLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { branchesApi } from '@/features/masters/api';
import { reportsApi } from '@/features/reports/api';
import { useToast } from '@/shared/context/ToastContext';

type TabKey = 'Sales' | 'Purchase' | 'Inventory' | 'Other' | 'Vasy';

interface ReportDef {
  key: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}

const REPORT_CATEGORIES: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  reports: ReportDef[];
}> = [
  {
    key: 'Sales',
    label: 'Sales',
    icon: RiLineChartLine,
    reports: [
      { key: 'daily-sales-summary', label: 'Daily Sales Summary', desc: 'Cash, card, UPI, online, credit, discounts, tax & net sales', icon: RiCalendarLine },
      { key: 'sales-item-register', label: 'Sales and Item Register', desc: 'Invoice-level & item-level sales breakdown', icon: RiFileList3Line },
      { key: 'sales-item-register-brand', label: 'Sales and Item Register Brand Wise', desc: 'Brand-wise items sold, gross sales, tax & net sales', icon: RiBarChartBoxLine },
      { key: 'sales-return-item-register', label: 'Sales and Return Item Register', desc: 'Original sales alongside returned items & refunds', icon: RiExchangeLine },
      { key: 'sales-return-item-register-brand', label: 'Sales and Return Item Register Brand Wise', desc: 'Brand-wise gross sales, returns & net sales', icon: RiBarChartBoxLine },
      { key: 'sales-summary-brand', label: 'Sales Summary Brand Wise', desc: 'Total sales, quantity, discount, returns & net revenue', icon: RiLineChartLine },
    ],
  },
  {
    key: 'Purchase',
    label: 'Purchase',
    icon: RiShoppingBag3Line,
    reports: [
      { key: 'purchase-summary', label: 'Purchase Summary Report', desc: 'Total purchases, paid, credit & supplier summary', icon: RiShoppingBag3Line },
      { key: 'purchase-register', label: 'Purchase Register', desc: 'Invoice, supplier, product, cost, discount & tax register', icon: RiFileList3Line },
      { key: 'purchase-detailed-summary', label: 'Purchase Summary Detailed Report', desc: 'Complete invoice-wise and item-wise purchase details', icon: RiBarChartBoxLine },
      { key: 'purchase-return-summary', label: 'Purchase Return Summary Report', desc: 'Return totals, quantities, suppliers & reasons', icon: RiExchangeLine },
      { key: 'purchase-return-detailed-summary', label: 'Purchase Return Summary Detailed Report', desc: 'Product-level purchase return breakdown', icon: RiFileList3Line },
    ],
  },
  {
    key: 'Inventory',
    label: 'Inventory',
    icon: RiBox3Line,
    reports: [
      { key: 'stock-report', label: 'Stock Report', desc: 'Item code, design no, brand, size, color & stock', icon: RiBox3Line },
      { key: 'stock-report-branch-wise', label: 'Stock Report Branch Wise', desc: 'Stock levels split separately per branch', icon: RiStore2Line },
      { key: 'stock-summary', label: 'Stock Summary Report', desc: 'Current, reserved, available stock & valuation', icon: RiBarChartBoxLine },
      { key: 'stock-summary-detailed', label: 'Stock Summary Detailed Report', desc: 'Transaction-level stock movement ledger', icon: RiFileList3Line },
      { key: 'stock-transfer-summary', label: 'Stock Transfer Summary Report', desc: 'Inter-branch transfers, quantities & statuses', icon: RiTruckLine },
      { key: 'stock-transfer-detailed', label: 'Stock Transfer Summary Detailed Report', desc: 'Item, size, color & quantity per transfer', icon: RiFileList3Line },
      { key: 'auto-replenishment', label: 'Auto Replenishment Summary', desc: 'Low & out-of-stock SKUs with reorder suggestions', icon: RiRefreshLine },
      { key: 'design-summary', label: 'Design Summary Report', desc: 'Design-number wise variants, stock & MRP summary', icon: RiBox3Line },
    ],
  },
  {
    key: 'Other',
    label: 'Other',
    icon: RiGiftLine,
    reports: [
      { key: 'gift-vouchers', label: 'Gift Voucher Report', desc: 'Issued, redeemed & remaining gift voucher balances', icon: RiGiftLine },
      { key: 'expense-summary', label: 'Expense Summary', desc: 'Expenses grouped by category & total amount', icon: RiBarChartBoxLine },
      { key: 'customer-loyalty-summary', label: 'Customer Loyalty Summary', desc: 'Customer tiers, loyalty points & store credits', icon: RiFileList3Line },
      { key: 'payment-mode-summary', label: 'Payment Mode Summary', desc: 'Collections split by Cash, Card, UPI & Due', icon: RiLineChartLine },
    ],
  },
  {
    key: 'Vasy',
    label: 'Vasy',
    icon: RiShoppingCart2Line,
    reports: [
      { key: 'vasy-sales', label: 'Vasy Sales Report', desc: 'Hopkid sales ledger formatted for Vasy reconciliation', icon: RiLineChartLine },
      { key: 'vasy-purchases', label: 'Vasy Purchase Report', desc: 'Hopkid purchase ledger formatted for Vasy reconciliation', icon: RiShoppingBag3Line },
      { key: 'vasy-gst-summary', label: 'GST Tax Summary', desc: 'GST slab-wise taxable value, CGST, SGST & total', icon: RiBarChartBoxLine },
      { key: 'vasy-daybook', label: 'Vasy Daybook Ledger', desc: 'Daily money-in and money-out cashbook', icon: RiFileList3Line },
    ],
  },
];

const MONEY_COL_RE = /(sales|amount|mrp|price|cost|discount|tax|gst|cgst|sgst|value|revenue|due|paid|balance|money|credit|purchase|total_gst)/i;

const formatCell = (col: string, val: any) => {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'number') {
    if (MONEY_COL_RE.test(col)) {
      return `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return val.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }
  return String(val);
};

export const ReportsPage: React.FC = () => {
  const { activeBranchId } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = (searchParams.get('tab') as TabKey) || 'Sales';
  const activeTab: TabKey = REPORT_CATEGORIES.some((c) => c.key === tabParam) ? tabParam : 'Sales';
  const selectedKey = searchParams.get('report') || '';

  const activeCategory = useMemo(
    () => REPORT_CATEGORIES.find((c) => c.key === activeTab) || REPORT_CATEGORIES[0],
    [activeTab]
  );
  const selectedReport = useMemo(
    () =>
      selectedKey
        ? REPORT_CATEGORIES.flatMap((c) => c.reports.map((r) => ({ ...r, tab: c.key }))).find(
            (r) => r.key === selectedKey
          )
        : undefined,
    [selectedKey]
  );

  // Filters & table state
  const [fromDate, setFromDate] = useState('2026-04-01');
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [branchId, setBranchId] = useState<string>(activeBranchId ? String(activeBranchId) : '');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([]);
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const reqIdRef = useRef(0);

  useEffect(() => {
    setHasLoadedOnce(false);
    setRows([]);
    setTotal(0);
    setError(null);
  }, [selectedKey]);

  useEffect(() => {
    branchesApi
      .list(new URLSearchParams({ limit: '100' }))
      .then((res: any) => {
        const list = res?.data || res?.items || [];
        setBranches(list.map((b: any) => ({ id: Number(b.id), name: b.name || b.branchName || `Branch ${b.id}` })));
      })
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    if (!selectedKey) return;
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await reportsApi.runPaginated({
        report: selectedKey,
        fromDate,
        toDate,
        branchId: branchId || undefined,
        search: search.trim() || undefined,
        page,
        limit,
      });
      if (reqId !== reqIdRef.current) return;
      setRows(res.rows || res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
      setHasLoadedOnce(true);
    } catch (err: any) {
      if (reqId !== reqIdRef.current) return;
      setError(err?.message || `Unable to load ${selectedReport?.label || 'report'}.`);
      setHasLoadedOnce(true);
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, [selectedKey, fromDate, toDate, branchId, search, page, limit]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleSelectTab = (tab: TabKey) => {
    setSearchParams({ tab });
  };

  const handleOpenReport = (key: string) => {
    if (key === 'sales-item-register') {
      navigate('/Report/SalesandItemReport');
      return;
    }
    if (key === 'sales-item-register-brand') {
      navigate('/Report/SalesandItemReportBrandWise');
      return;
    }
    if (key === 'sales-return-item-register') {
      navigate('/Report/SalesandItemReturn');
      return;
    }
    if (key === 'sales-return-item-register-brand') {
      navigate('/Report/BrandwiseSalesAndItemReturnReport');
      return;
    }
    if (key === 'sales-summary-brand') {
      navigate('/Report/BrandwiseSalesSummaryReport');
      return;
    }
    setPage(1);
    setSearch('');
    setSearchParams({ tab: activeTab, report: key });
  };

  const handleBackToDashboard = () => {
    setSearchParams({ tab: selectedReport?.tab || activeTab });
  };

  const handleExport = async () => {
    if (!selectedReport) return;
    setExporting(true);
    try {
      await reportsApi.exportCsv({
        report: selectedReport.key,
        fromDate,
        toDate,
        branchId: branchId || undefined,
        search: search.trim() || undefined,
      });
      showToast('Report exported successfully');
    } catch (err: any) {
      showToast(err?.message || 'Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const columns = useMemo(() => (rows.length > 0 ? Object.keys(rows[0]) : []), [rows]);

  // Quick summary metrics computed from visible page numerical columns
  const summaryStats = useMemo(() => {
    const stats: Array<{ label: string; value: string }> = [{ label: 'Total Records', value: total.toLocaleString('en-IN') }];
    const pick = (regex: RegExp, label: string, money = true) => {
      const col = columns.find((c) => regex.test(c));
      if (!col) return;
      const sum = rows.reduce((acc, r) => acc + (Number(r[col]) || 0), 0);
      stats.push({
        label,
        value: money
          ? `₹${sum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : sum.toLocaleString('en-IN', { maximumFractionDigits: 2 }),
      });
    };
    pick(/^(total_qty|qty|total_items|qty_sold|return_qty)$/i, 'Page Quantity', false);
    pick(/^(net_sales|net_revenue|total_sales|total_amount|total_purchase|stock_value|money_in)$/i, 'Page Net Total', true);
    pick(/^(tax_collected|tax|total_gst)$/i, 'Page Tax', true);
    return stats;
  }, [rows, columns, total]);

  // ---- VIEW 1: REPORTS DASHBOARD ----
  if (!selectedReport) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="font-brand text-2xl font-extrabold text-[#242424]">Reports</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Live SQL-backed analytics across Sales, Purchase, Inventory, Gift Vouchers &amp; Vasy ledgers
          </p>
        </div>

        {/* Teal/Green Gradient Tabs Container */}
        <div className="rounded-2xl bg-gradient-to-r from-[#057A70] via-[#1C8F7F] to-[#3C9F89] p-2 shadow-sm">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {REPORT_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = cat.key === activeTab;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => handleSelectTab(cat.key)}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold transition-all ${
                    isActive
                      ? 'bg-white text-[#057A70] shadow-sm'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3-Column Report Cards Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeCategory.reports.map((rep) => {
            const Icon = rep.icon;
            return (
              <button
                key={rep.key}
                type="button"
                onClick={() => handleOpenReport(rep.key)}
                className="group flex h-full flex-col items-start rounded-2xl border border-[#EBEBEB] bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#3C9F89] hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70] transition-colors group-hover:bg-[#3C9F89] group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3.5 text-sm font-extrabold text-[#242424] group-hover:text-[#057A70]">
                  {rep.label}
                </h3>
                <p className="mt-1 text-xs font-medium text-[#6B7280]">{rep.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ---- VIEW 2: FULL REPORT PAGE ----
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">{selectedReport.label}</h1>
          <nav className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]">Home</Link>
            <span>/</span>
            <button type="button" onClick={handleBackToDashboard} className="hover:text-[#057A70]">Reports</button>
            <span>/</span>
            <span>{selectedReport.tab}</span>
            <span>/</span>
            <span className="text-[#242424]">{selectedReport.label}</span>
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBackToDashboard}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]"
          >
            <RiArrowLeftLine className="h-4 w-4" />
            Back to Reports
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] disabled:opacity-60"
          >
            <RiFileExcel2Line className="h-4 w-4" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-3.5 text-xs font-extrabold text-white hover:bg-[#057A70]"
          >
            <RiPrinterLine className="h-4 w-4" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5 no-print">
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">Branch</label>
          <select
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">Search</label>
          <div className="relative">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search in results..."
              className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
            />
          </div>
        </div>
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={loadReport}
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-3 text-xs font-bold text-white hover:bg-[#057A70]"
          >
            <RiRefreshLine className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setFromDate('2026-04-01');
              setToDate(new Date().toISOString().slice(0, 10));
              setBranchId('');
              setSearch('');
              setPage(1);
            }}
            className="h-9 rounded-xl border border-[#EBEBEB] bg-white px-3 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summaryStats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#EBEBEB] bg-white px-4 py-3 shadow-sm">
            <div className="text-[10px] font-extrabold uppercase tracking-wide text-[#6B7280]">{s.label}</div>
            <div className="mt-1 text-lg font-extrabold text-[#057A70]">{s.value}</div>
          </div>
        ))}
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <div className="flex items-center gap-2">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadReport}
            className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Data Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase tracking-wide text-[#545454]">
              <tr>
                {columns.map((col) => (
                  <th key={col} className="whitespace-nowrap px-4 py-3">
                    {col.replace(/_/g, ' ')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading && !hasLoadedOnce ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={Math.max(1, columns.length)} className="px-4 py-3.5">
                      <div className="h-4 rounded bg-[#F1F5F9]" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="px-4 py-12 text-center text-xs font-semibold text-[#6B7280]">
                    {error ? `Unable to load ${selectedReport?.label || 'report'}.` : 'No records found.'}
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F8FAFC]">
                    {columns.map((col) => (
                      <td key={col} className="whitespace-nowrap px-4 py-2.5 font-semibold text-[#242424]">
                        {formatCell(col, row[col])}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBEB] bg-[#F8FAFC] px-4 py-3 text-xs no-print">
          <div className="flex items-center gap-2 font-semibold text-[#545454]">
            <span>
              Showing {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
            </span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-[#EBEBEB] bg-white px-2 py-1 text-xs font-bold"
            >
              {[10, 25, 50, 100].map((sz) => (
                <option key={sz} value={sz}>{sz} / page</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              <RiArrowLeftSLine className="h-4 w-4" />
            </button>
            <span className="px-2 font-bold text-[#242424]">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              <RiArrowRightSLine className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
