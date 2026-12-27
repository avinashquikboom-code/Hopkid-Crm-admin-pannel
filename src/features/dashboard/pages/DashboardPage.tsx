import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  RiArrowRightSLine,
  RiArrowRightUpLine,
  RiBarChartBoxLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiFileList3Line,
  RiRefreshLine,
  RiShoppingBag3Line,
  RiUserLine,
} from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { formatCurrency, formatNumber } from '@/shared/lib/format';
import { dashboardApi } from '@/features/dashboard/api';
import { isCashierRole } from '@/features/auth/roleUtils';
import { CashierDashboard } from '@/features/dashboard/components/CashierDashboard';
import { RecentSalesInvoicesSection } from '@/features/dashboard/components/RecentSalesInvoicesSection';
import { CustomerPurchaseInsightSection } from '@/features/dashboard/components/CustomerPurchaseInsightSection';

interface KpiCard {
  key: string;
  label: string;
  value: number;
  format: 'currency' | 'number' | 'percent';
  route: string;
}

interface TrendPoint {
  date: string;
  sales: number;
  bills: number;
}

interface PaymentModeItem {
  name: string;
  value: number;
  count: number;
  percentage: number;
}

interface PurchaseVsSalesPoint {
  month: string;
  sales: number;
  purchase: number;
}

interface TopSalesman {
  name: string;
  code?: string | null;
  invoices: number;
  sales: number;
}

interface InventoryHealth {
  totalProducts: number;
  totalVariants: number;
  stockQuantity: number;
  stockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

const PASTEL_ACCENTS = [
  'bg-[#EBF7F4] text-[#057A70]',
  'bg-[#FFE4D4] text-[#057A70]',
  'bg-[#EAF6F2] text-[#242424]',
  'bg-[#CECAF5] text-[#242424]',
];

const CHART_COLORS = ['#3BA38B', '#057A70', '#FABF14', '#057A70', '#545454'];

const usePrefersReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  return reduced;
};

interface AnimatedNumberProps {
  value: number;
  format: 'currency' | 'number' | 'percent';
  reducedMotion: boolean;
}

const AnimatedNumber: React.FC<AnimatedNumberProps> = ({ value, format, reducedMotion }) => {
  const target = Number(value || 0);
  const [displayValue, setDisplayValue] = useState(reducedMotion ? target : 0);
  const prevRef = useRef(0);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayValue(target);
      prevRef.current = target;
      return;
    }

    const startValue = prevRef.current;
    const diff = target - startValue;
    if (diff === 0) {
      setDisplayValue(target);
      return;
    }

    const duration = 650;
    let startTime: number | null = null;
    let rafId = 0;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + diff * eased;
      setDisplayValue(progress >= 1 ? target : current);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, reducedMotion]);

  if (format === 'currency') return <>{formatCurrency(displayValue)}</>;
  if (format === 'percent') return <>{`${Number(displayValue || 0).toFixed(2)}%`}</>;
  const rounded = Number.isInteger(target) ? Math.round(displayValue) : Math.round(displayValue * 10) / 10;
  return <>{formatNumber(rounded)}</>;
};

const AdminDashboard: React.FC = () => {
  const { financialYear, dashboardBranchId, branches } = useAuth();
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();
  const requestSeqRef = useRef(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [kpis, setKpis] = useState<KpiCard[]>([]);
  const [trendPeriod, setTrendPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [salesTrend, setSalesTrend] = useState<TrendPoint[]>([]);
  const [paymentModes, setPaymentModes] = useState<PaymentModeItem[]>([]);
  const [paymentTotal, setPaymentTotal] = useState(0);
  const [activeModeIndex, setActiveModeIndex] = useState<number | null>(null);

  const [recentInvoices, setRecentInvoices] = useState<any[]>([]);
  const [invoicePage, setInvoicePage] = useState(1);
  const [invoiceTotalPages, setInvoiceTotalPages] = useState(1);
  const [invoiceTotal, setInvoiceTotal] = useState(0);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);

  const [purchaseVsSales, setPurchaseVsSales] = useState<PurchaseVsSalesPoint[]>([]);
  const [pvsRange, setPvsRange] = useState<'FY' | '12M' | '6M' | '3M'>('12M');
  const [pvsShowPurchase, setPvsShowPurchase] = useState(true);
  const [pvsShowSales, setPvsShowSales] = useState(true);
  const [topSalesmen, setTopSalesmen] = useState<TopSalesman[]>([]);
  const [inventoryHealth, setInventoryHealth] = useState<InventoryHealth | null>(null);

  const formatMonthLabel = (raw: string) => {
    const match = /^(\d{4})-(\d{2})/.exec(String(raw || ''));
    if (!match) return raw;
    const d = new Date(Number(match[1]), Number(match[2]) - 1, 1);
    if (Number.isNaN(d.getTime())) return raw;
    return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  };

  const formatCompactInr = (val: number) => {
    const n = Number(val || 0);
    if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`;
    if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
    if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(0)}K`;
    return `₹${n}`;
  };

  const visiblePurchaseVsSales = useMemo(() => {
    const sorted = [...purchaseVsSales].sort((a, b) => String(a.month).localeCompare(String(b.month)));
    const sliceCount = pvsRange === '3M' ? 3 : pvsRange === '6M' ? 6 : pvsRange === '12M' ? 12 : sorted.length;
    return sorted.slice(-sliceCount).map((row) => ({
      ...row,
      monthLabel: formatMonthLabel(row.month),
    }));
  }, [purchaseVsSales, pvsRange]);

  const activeBranchName = useMemo(() => {
    if (!dashboardBranchId) return 'All Warehouses';
    const match = branches.find((b: any) => String(b.id) === String(dashboardBranchId));
    return match?.name || 'Selected Branch';
  }, [dashboardBranchId, branches]);

  const buildQuery = useCallback(
    (extra?: Record<string, string | number>) => {
      const qs = new URLSearchParams({ financialYear });
      if (dashboardBranchId) qs.set('branchId', String(dashboardBranchId));
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => qs.set(k, String(v)));
      }
      return qs.toString();
    },
    [financialYear, dashboardBranchId]
  );

  const loadDashboard = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const [overviewRes, trendRes, modesRes, invoicesRes, analyticsRes] = await Promise.all([
        dashboardApi.overview(buildQuery({ period: trendPeriod })),
        dashboardApi.salesTrend(buildQuery({ period: trendPeriod })),
        dashboardApi.paymentModes(buildQuery()),
        dashboardApi.recentInvoices(buildQuery({ page: invoicePage, limit: 8 })),
        dashboardApi.analytics(buildQuery()),
      ]);
      if (seq !== requestSeqRef.current) return;

      setKpis(overviewRes.kpis || []);
      setSalesTrend(trendRes.points || overviewRes.salesTrend || []);
      setPaymentModes(modesRes.modes || overviewRes.paymentBreakdown || []);
      setPaymentTotal(Number(modesRes.totalAmount ?? overviewRes.paymentTotal ?? 0));
      setRecentInvoices(invoicesRes.items || overviewRes.recentInvoices || []);
      setInvoiceTotalPages(Number(invoicesRes.pagination?.totalPages || 1));
      setInvoiceTotal(Number(invoicesRes.pagination?.total || 0));
      setPurchaseVsSales(analyticsRes.purchaseVsSales || []);
      setTopSalesmen(analyticsRes.topSalesmen || []);
      setInventoryHealth(analyticsRes.inventory || null);
      setLastUpdated(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    } catch (err: any) {
      if (seq !== requestSeqRef.current) return;
      setError(err?.message || 'Failed to load dashboard metrics from backend');
    } finally {
      if (seq === requestSeqRef.current) setLoading(false);
    }
  }, [buildQuery, trendPeriod, invoicePage]);

  useEffect(() => {
    setInvoicePage(1);
  }, [financialYear, dashboardBranchId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activePaymentItem =
    activeModeIndex !== null && paymentModes[activeModeIndex] ? paymentModes[activeModeIndex] : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#242424]">
            Hopkid Retail Dashboard
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#545454]">
            Financial Year {financialYear} · {activeBranchName} · Real-time ERP, POS &amp; Inventory Overview
            {lastUpdated ? ` · Updated ${lastUpdated}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#242424] transition-colors hover:bg-[#EBF7F4] disabled:opacity-60"
          >
            <RiRefreshLine className={`h-4 w-4 text-[#3BA38B] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Error State (no fake zeros) */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#3C9F89] bg-[#EBF7F4] px-4 py-3 text-sm font-semibold text-[#057A70]">
          <div className="flex items-center gap-2">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-xl bg-[#057A70] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
          >
            Retry
          </button>
        </div>
      )}

      {/* 24 KPI Cards */}
      {loading && kpis.length === 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-2xl border border-[#EBEBEB] bg-white p-4"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {kpis.map((kpi, idx) => {
            const pillClass = PASTEL_ACCENTS[idx % PASTEL_ACCENTS.length];
            return (
              <button
                key={kpi.key}
                type="button"
                onClick={() => navigate(kpi.route)}
                style={
                  reducedMotion
                    ? undefined
                    : {
                        transitionDelay: `${Math.min(idx * 18, 280)}ms`,
                      }
                }
                className="group flex flex-col justify-between rounded-2xl border border-[#EBEBEB] bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3BA38B] hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${pillClass}`}>
                    {kpi.label}
                  </span>
                  <RiArrowRightUpLine className="h-3.5 w-3.5 text-[#545454] opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-[#057A70]" />
                </div>
                <p className="mt-3 text-lg font-extrabold text-[#242424] tabular-nums">
                  <AnimatedNumber
                    value={kpi.value}
                    format={kpi.format}
                    reducedMotion={reducedMotion}
                  />
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 items-stretch min-w-0">
        {/* Sales Trend Area Chart */}
        <div className="flex min-w-0 flex-col rounded-2xl border border-[#EBEBEB] bg-white p-4 sm:p-5 shadow-sm lg:col-span-2">
          <div className="mb-3 sm:mb-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#242424]">Sales Trend</h2>
              <p className="text-xs font-semibold text-[#545454]">
                {trendPeriod === 'daily'
                  ? 'Daily net sales across invoices'
                  : trendPeriod === 'weekly'
                  ? 'Weekly net sales across invoices'
                  : 'Monthly net sales across invoices'}
              </p>
            </div>
            <div className="grid w-full grid-cols-3 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-1 sm:inline-flex sm:w-auto">
              {(['daily', 'weekly', 'monthly'] as const).map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setTrendPeriod(period)}
                  className={`rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-1 text-xs font-bold capitalize transition-colors cursor-pointer ${
                    trendPeriod === period
                      ? 'bg-[#3C9F89] text-white shadow-sm'
                      : 'text-[#545454] hover:text-[#242424]'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          {salesTrend.length === 0 ? (
            <div className="flex flex-1 min-h-[220px] items-center justify-center rounded-xl bg-[#F8FAFC] text-xs font-semibold text-[#545454]">
              No sales invoices recorded for this period yet.
            </div>
          ) : (
            <div className="flex-1 min-h-[220px] sm:min-h-[270px] lg:min-h-[320px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrend} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3C9F89" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#3C9F89" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis
                    dataKey="date"
                    minTickGap={28}
                    tick={{ fontSize: 10.5, fill: '#64748B', fontWeight: 600 }}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatCompactInr}
                    tick={{ fontSize: 10.5, fill: '#64748B', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    formatter={(val: any, name: any) =>
                      name === 'sales' ? [formatCurrency(Number(val)), 'Sales'] : [val, 'Bills']
                    }
                    labelStyle={{ fontWeight: 700, color: '#242424', marginBottom: 4 }}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: '#E5E7EB',
                      fontSize: 12,
                      fontWeight: 600,
                      boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                      maxWidth: '90vw',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="#3C9F89"
                    strokeWidth={2.5}
                    fill="url(#salesFill)"
                    isAnimationActive={!reducedMotion}
                    animationDuration={650}
                    dot={{ r: 3.5, fill: '#3C9F89', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                    activeDot={{ r: 5.5, fill: '#3C9F89', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Payment Modes Donut */}
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
          <h2 className="text-base font-extrabold text-[#242424]">Payment Modes</h2>
          <p className="mb-3 text-xs font-semibold text-[#545454]">
            Revenue share by tender type
          </p>
          {paymentModes.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl bg-[#F8FAFC] text-xs font-semibold text-[#545454]">
              No payment records yet.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentModes}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      isAnimationActive={!reducedMotion}
                      animationDuration={750}
                      onMouseEnter={(_, idx) => setActiveModeIndex(idx)}
                      onMouseLeave={() => setActiveModeIndex(null)}
                    >
                      {paymentModes.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          opacity={activeModeIndex === null || activeModeIndex === idx ? 1 : 0.45}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => formatCurrency(Number(val))} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-[#545454]">
                    {activePaymentItem ? activePaymentItem.name : 'Total Tender'}
                  </span>
                  <span className="text-sm font-extrabold text-[#242424]">
                    {formatCurrency(activePaymentItem ? activePaymentItem.value : paymentTotal)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                {paymentModes.map((mode, idx) => (
                  <div
                    key={mode.name}
                    onMouseEnter={() => setActiveModeIndex(idx)}
                    onMouseLeave={() => setActiveModeIndex(null)}
                    className="flex items-center justify-between rounded-lg px-2 py-1 text-xs transition-colors hover:bg-[#F8FAFC]"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="font-bold text-[#242424]">{mode.name}</span>
                      <span className="text-[11px] font-semibold text-[#545454]">
                        ({mode.count})
                      </span>
                    </div>
                    <span className="font-extrabold text-[#242424] tabular-nums">
                      {mode.percentage.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Purchase vs Sales + Inventory Health + Top Salesmen */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 items-stretch min-w-0">
        {/* Purchase vs Sales */}
        <div className="flex min-w-0 flex-col rounded-2xl border border-[#EBEBEB] bg-white p-4 sm:p-5 shadow-sm lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#242424]">Purchase vs Sales</h2>
              <p className="text-xs font-semibold text-[#545454]">
                Monthly procurement compared with retail sales.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-0.5 text-[11px] font-bold">
                {(['3M', '6M', '12M', 'FY'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPvsRange(opt)}
                    className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                      pvsRange === opt
                        ? 'bg-[#3C9F89] text-white shadow-xs'
                        : 'text-[#545454] hover:text-[#242424]'
                    }`}
                  >
                    {opt === 'FY' ? 'Current FY' : `Last ${opt}`}
                  </button>
                ))}
              </div>
              <RiBarChartBoxLine className="hidden h-4 w-4 text-[#3C9F89] sm:block" />
            </div>
          </div>

          {/* Interactive Legend Toggles */}
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPvsShowPurchase((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition ${
                pvsShowPurchase
                  ? 'border-[#3C9F89]/40 bg-[#EAF6F2] text-[#057A70]'
                  : 'border-[#E5E7EB] bg-white text-[#94A3B8] line-through'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-xs bg-[#3C9F89]" />
              Purchase
            </button>
            <button
              type="button"
              onClick={() => setPvsShowSales((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition ${
                pvsShowSales
                  ? 'border-slate-300 bg-slate-100 text-slate-700'
                  : 'border-[#E5E7EB] bg-white text-[#94A3B8] line-through'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-xs bg-[#64748B]" />
              Sales
            </button>
          </div>

          {visiblePurchaseVsSales.length === 0 ? (
            <div className="flex flex-1 min-h-[240px] items-center justify-center rounded-xl bg-[#F8FAFC] text-xs font-semibold text-[#545454]">
              No monthly sales or purchase bills recorded yet.
            </div>
          ) : (
            <div className="flex-1 min-h-[250px] sm:min-h-[290px] lg:min-h-[340px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={visiblePurchaseVsSales}
                  margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                  barGap={4}
                  barCategoryGap="24%"
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="monthLabel"
                    tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatCompactInr}
                    tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                  />
                  <Tooltip
                    formatter={(val: any, name: any) => [formatCurrency(Number(val)), String(name)]}
                    labelStyle={{ fontWeight: 700, color: '#242424', marginBottom: 4 }}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: '#E5E7EB',
                      fontSize: 12,
                      boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    }}
                    cursor={{ fill: '#F0F8F5' }}
                  />
                  {pvsShowPurchase && (
                    <Bar
                      dataKey="purchase"
                      name="Purchase"
                      fill="#3C9F89"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      isAnimationActive={!reducedMotion}
                      animationDuration={650}
                    />
                  )}
                  {pvsShowSales && (
                    <Bar
                      dataKey="sales"
                      name="Sales"
                      fill="#64748B"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      isAnimationActive={!reducedMotion}
                      animationDuration={650}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Inventory Health & Top Salesmen */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#242424]">Inventory Snapshot</h2>
              <button
                type="button"
                onClick={() => navigate('/inventory/products')}
                className="text-xs font-bold text-[#057A70] hover:underline"
              >
                Manage
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#EBF7F4] p-3">
                <span className="font-semibold text-[#545454]">Stock Units</span>
                <p className="mt-1 text-base font-extrabold text-[#057A70]">
                  {formatNumber(inventoryHealth?.stockQuantity || 0)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3">
                <span className="font-semibold text-[#545454]">Stock Value</span>
                <p className="mt-1 text-base font-extrabold text-[#242424]">
                  {formatCurrency(inventoryHealth?.stockValue || 0)}
                </p>
              </div>
              <div className="rounded-xl bg-[#EAF6F2] p-3">
                <span className="font-semibold text-[#545454]">Low Stock (≤5)</span>
                <p className="mt-1 text-base font-extrabold text-[#B7791F]">
                  {formatNumber(inventoryHealth?.lowStockCount || 0)}
                </p>
              </div>
              <div className="rounded-xl bg-[#EBF7F4] p-3">
                <span className="font-semibold text-[#545454]">Out of Stock</span>
                <p className="mt-1 text-base font-extrabold text-[#057A70]">
                  {formatNumber(inventoryHealth?.outOfStockCount || 0)}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#242424]">Top Salesmen</h2>
              <RiUserLine className="h-4 w-4 text-[#3BA38B]" />
            </div>
            {topSalesmen.length === 0 ? (
              <p className="text-xs font-semibold text-[#545454]">
                No salesman sales recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {topSalesmen.map((sm) => (
                  <div
                    key={sm.name}
                    className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#242424]">{sm.name}</p>
                      <p className="text-[11px] font-semibold text-[#545454]">
                        {sm.invoices} {sm.invoices === 1 ? 'invoice' : 'invoices'}
                      </p>
                    </div>
                    <span className="font-extrabold text-[#057A70] tabular-nums">
                      {formatCurrency(sm.sales)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Sales Invoices */}
      <RecentSalesInvoicesSection
        branchId={dashboardBranchId}
        financialYear={financialYear}
        onSelectInvoice={(inv) => setSelectedInvoice(inv)}
        onViewAll={() => navigate('/sales/invoices')}
      />

      {/* Customer Purchase Insight (RFM Segmentation) */}
      <CustomerPurchaseInsightSection branchId={dashboardBranchId} />

      {/* Invoice Quick Detail Modal */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EBEBEB] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
                  <RiFileList3Line className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#242424]">
                    {selectedInvoice.invoice_no}
                  </h3>
                  <p className="text-xs font-semibold text-[#545454]">
                    {selectedInvoice.invoice_date} · {selectedInvoice.branch_name || 'Main Store'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F8FAFC]"
              >
                <RiCloseLine className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] p-3">
                <span className="font-semibold text-[#545454]">Customer</span>
                <p className="mt-0.5 font-bold text-[#242424]">{selectedInvoice.customer_name}</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3">
                <span className="font-semibold text-[#545454]">Salesman</span>
                <p className="mt-0.5 font-bold text-[#242424]">
                  {selectedInvoice.salesman_name || 'Direct'}
                </p>
              </div>
            </div>

            <div className="mt-4 max-h-48 overflow-y-auto rounded-xl border border-[#EBEBEB]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#545454]">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {Array.isArray(selectedInvoice.items) && selectedInvoice.items.length > 0 ? (
                    selectedInvoice.items.map((it: any, idx: number) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-semibold text-[#242424]">
                          {it.product_name || it.item_code || 'Item'}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-[#545454]">
                          {it.qty || 1}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-[#242424]">
                          {formatCurrency(
                            Number(it.net_amount ?? Number(it.unit_price || it.mrp || 0) * Number(it.qty || 1))
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-[#545454]">
                        No line item breakdown stored on this invoice.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#EBEBEB] pt-3 text-xs">
              <div className="space-x-3 font-semibold text-[#545454]">
                <span>Mode: {selectedInvoice.payment_mode}</span>
                <span>Paid: {formatCurrency(selectedInvoice.paid_amount)}</span>
                {Number(selectedInvoice.due_amount || 0) > 0 && (
                  <span className="text-[#057A70]">
                    Due: {formatCurrency(selectedInvoice.due_amount)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedInvoice(null);
                  navigate('/sales/invoices');
                }}
                className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#057A70]"
              >
                <RiShoppingBag3Line className="h-3.5 w-3.5" />
                Open Invoices
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  return isCashierRole(user) ? <CashierDashboard /> : <AdminDashboard />;
};
