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
  'bg-[#FFE4D4] text-[#A7144C]',
  'bg-[#F1F3CD] text-[#242424]',
  'bg-[#CECAF5] text-[#242424]',
];

const CHART_COLORS = ['#3BA38B', '#057A70', '#FABF14', '#A7144C', '#545454'];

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
  const { financialYear, activeBranchId, branches } = useAuth();
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();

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
  const [topSalesmen, setTopSalesmen] = useState<TopSalesman[]>([]);
  const [inventoryHealth, setInventoryHealth] = useState<InventoryHealth | null>(null);

  const activeBranchName = useMemo(() => {
    if (!activeBranchId) return 'All Branches';
    const match = branches.find((b: any) => String(b.id) === String(activeBranchId));
    return match?.name || 'Selected Branch';
  }, [activeBranchId, branches]);

  const buildQuery = useCallback(
    (extra?: Record<string, string | number>) => {
      const qs = new URLSearchParams({ financialYear });
      if (activeBranchId) qs.set('branchId', String(activeBranchId));
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => qs.set(k, String(v)));
      }
      return qs.toString();
    },
    [financialYear, activeBranchId]
  );

  const loadDashboard = useCallback(async () => {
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
      setError(err?.message || 'Failed to load dashboard metrics from backend');
    } finally {
      setLoading(false);
    }
  }, [buildQuery, trendPeriod, invoicePage]);

  useEffect(() => {
    setInvoicePage(1);
  }, [financialYear, activeBranchId]);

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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3B8CC] bg-[#FFF2F6] px-4 py-3 text-sm font-semibold text-[#A7144C]">
          <div className="flex items-center gap-2">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-xl bg-[#A7144C] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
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
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Sales Trend Area Chart */}
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#242424]">Sales Trend</h2>
              <p className="text-xs font-semibold text-[#545454]">
                {trendPeriod === 'daily'
                  ? 'Daily net sales across invoices'
                  : trendPeriod === 'weekly'
                  ? 'Weekly net sales across invoices'
                  : 'Monthly net sales across invoices'}
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-1">
              {(['daily', 'weekly', 'monthly'] as const).map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setTrendPeriod(period)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold capitalize transition-colors ${
                    trendPeriod === period
                      ? 'bg-[#3BA38B] text-white shadow-sm'
                      : 'text-[#545454] hover:text-[#242424]'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          {salesTrend.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl bg-[#F8FAFC] text-xs font-semibold text-[#545454]">
              No sales invoices recorded for this period yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3BA38B" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#3BA38B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EBEBEB" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#545454' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#545454' }} />
                  <Tooltip
                    formatter={(val: any, name: any) =>
                      name === 'sales' ? [formatCurrency(Number(val)), 'Sales'] : [val, 'Bills']
                    }
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: '#EBEBEB',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="#057A70"
                    strokeWidth={2.5}
                    fill="url(#salesFill)"
                    isAnimationActive={!reducedMotion}
                    animationDuration={750}
                    dot={{ r: 3, fill: '#057A70' }}
                    activeDot={{ r: 5, fill: '#3BA38B', stroke: '#FFFFFF', strokeWidth: 2 }}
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
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Purchase vs Sales */}
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#242424]">Purchase vs Sales</h2>
              <p className="text-xs font-semibold text-[#545454]">
                Monthly procurement compared with retail sales
              </p>
            </div>
            <RiBarChartBoxLine className="h-4 w-4 text-[#3BA38B]" />
          </div>
          {purchaseVsSales.length === 0 ? (
            <div className="flex h-52 items-center justify-center rounded-xl bg-[#F8FAFC] text-xs font-semibold text-[#545454]">
              No monthly sales or purchase bills recorded yet.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={purchaseVsSales} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EBEBEB" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#545454' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#545454' }} />
                  <Tooltip formatter={(val: any) => formatCurrency(Number(val))} />
                  <Bar
                    dataKey="sales"
                    name="Sales"
                    fill="#3BA38B"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={!reducedMotion}
                    animationDuration={750}
                  />
                  <Bar
                    dataKey="purchase"
                    name="Purchase"
                    fill="#FABF14"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={!reducedMotion}
                    animationDuration={750}
                  />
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
              <div className="rounded-xl bg-[#FFF8E1] p-3">
                <span className="font-semibold text-[#545454]">Low Stock (≤5)</span>
                <p className="mt-1 text-base font-extrabold text-[#B7791F]">
                  {formatNumber(inventoryHealth?.lowStockCount || 0)}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFF2F6] p-3">
                <span className="font-semibold text-[#545454]">Out of Stock</span>
                <p className="mt-1 text-base font-extrabold text-[#A7144C]">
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
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#242424]">Recent Sales Invoices</h2>
            <p className="text-xs font-semibold text-[#545454]">
              Click any invoice row to inspect bill details · {invoiceTotal} total
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/sales/invoices')}
            className="text-xs font-bold text-[#057A70] hover:underline"
          >
            View All Invoices →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] text-[11px] font-extrabold uppercase text-[#545454]">
                <th className="py-2.5 pr-3">Invoice No</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Salesman</th>
                <th className="py-2.5 px-3">Payment</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {recentInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center font-semibold text-[#545454]">
                    No invoices generated yet. Create your first bill in POS Billing.
                  </td>
                </tr>
              ) : (
                recentInvoices.map((inv) => (
                  <tr
                    key={inv.id}
                    onClick={() => setSelectedInvoice(inv)}
                    className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="py-3 pr-3 font-extrabold text-[#057A70]">{inv.invoice_no}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{inv.invoice_date}</td>
                    <td className="py-3 px-3 font-bold text-[#242424]">{inv.customer_name}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">
                      {inv.salesman_name || '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[11px] font-bold text-[#057A70]">
                        {inv.payment_mode}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="rounded-lg bg-[#F1F3CD] px-2 py-0.5 text-[11px] font-bold text-[#242424]">
                        {inv.payment_status}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right font-extrabold text-[#242424] tabular-nums">
                      {formatCurrency(inv.total_amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {invoiceTotalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-[#EBEBEB] pt-3 text-xs font-semibold text-[#545454]">
            <span>
              Page {invoicePage} of {invoiceTotalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={invoicePage <= 1}
                onClick={() => setInvoicePage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[#EBEBEB] px-3 py-1 font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={invoicePage >= invoiceTotalPages}
                onClick={() => setInvoicePage((p) => Math.min(invoiceTotalPages, p + 1))}
                className="flex items-center gap-1 rounded-lg border border-[#EBEBEB] px-3 py-1 font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
              >
                Next
                <RiArrowRightSLine className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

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
                  <span className="text-[#A7144C]">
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
