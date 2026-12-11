import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  RiArrowRightUpLine,
  RiComputerLine,
  RiRefreshLine,
} from '@remixicon/react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatCurrency, formatNumber } from '../services/api';

interface KpiCard {
  key: string;
  label: string;
  value: number;
  format: 'currency' | 'number' | 'percent';
  route: string;
}

const PASTEL_ACCENTS = [
  'bg-[#EBF7F4] text-[#057A70]',
  'bg-[#FFE4D4] text-[#A7144C]',
  'bg-[#F1F3CD] text-[#242424]',
  'bg-[#CECAF5] text-[#242424]',
];

const CHART_COLORS = ['#3BA38B', '#057A70', '#FABF14', '#A7144C', '#545454'];

export const DashboardPage: React.FC = () => {
  const { financialYear, activeBranchId } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kpis, setKpis] = useState<KpiCard[]>([]);
  const [salesTrend, setSalesTrend] = useState<any[]>([]);
  const [paymentBreakdown, setPaymentBreakdown] = useState<any[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<any[]>([]);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ financialYear });
      if (activeBranchId) qs.set('branchId', String(activeBranchId));
      const res = await apiRequest<any>(`/dashboard/summary?${qs.toString()}`);
      setKpis(res.kpis || []);
      setSalesTrend(res.salesTrend || []);
      setPaymentBreakdown(res.paymentBreakdown || []);
      setRecentInvoices(res.recentInvoices || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [financialYear, activeBranchId]);

  const formatKpiValue = (kpi: KpiCard) => {
    if (kpi.format === 'currency') return formatCurrency(kpi.value);
    if (kpi.format === 'percent') return `${Number(kpi.value || 0).toFixed(2)}%`;
    return formatNumber(kpi.value);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#242424]">
            Hopkid Retail Dashboard
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#545454]">
            Financial Year {financialYear} · Real-time ERP, POS & Inventory Overview
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4]"
          >
            <RiRefreshLine className={`h-4 w-4 text-[#3BA38B] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate('/POS/Pos1')}
            className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] transition-colors"
          >
            <RiComputerLine className="h-4 w-4" />
            Open POS Billing
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-[#DB1215]">
          {error}
        </div>
      )}

      {/* 24 KPI Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#EBEBEB] bg-white p-4" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {kpis.map((kpi, idx) => {
            const accentClass = PASTEL_ACCENTS[idx % PASTEL_ACCENTS.length];
            return (
              <button
                key={kpi.key}
                type="button"
                onClick={() => navigate(kpi.route)}
                className="group flex flex-col justify-between rounded-2xl border border-[#EBEBEB] bg-white p-4 text-left shadow-xs transition-all hover:border-[#3BA38B] hover:shadow-md cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${accentClass}`}>
                    {kpi.label}
                  </span>
                  <RiArrowRightUpLine className="h-4 w-4 text-[#545454] opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-[#3BA38B]" />
                </div>
                <p className="mt-3 text-lg font-extrabold text-[#242424] truncate">
                  {formatKpiValue(kpi)}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 lg:col-span-8">
          <h2 className="text-sm font-extrabold text-[#242424]">Sales Trend</h2>
          <p className="text-xs text-[#545454] mb-4">Daily net sales across invoices</p>
          <div className="h-64">
            {salesTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs font-semibold text-[#545454]">
                No sales data available for this filter.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrend}>
                  <defs>
                    <linearGradient id="hopkidSalesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3BA38B" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3BA38B" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EBEBEB" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#545454' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#545454' }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="#057A70"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#hopkidSalesGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 lg:col-span-4">
          <h2 className="text-sm font-extrabold text-[#242424]">Payment Modes</h2>
          <p className="text-xs text-[#545454] mb-4">Revenue share by tender type</p>
          <div className="h-64">
            {paymentBreakdown.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs font-semibold text-[#545454]">
                No payment data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {paymentBreakdown.map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => formatCurrency(val)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Invoices */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-extrabold text-[#242424]">Recent Sales Invoices</h2>
          <button
            type="button"
            onClick={() => navigate('/sales/invoices')}
            className="text-xs font-bold text-[#3BA38B] hover:underline"
          >
            View All Invoices
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] text-[#545454]">
                <th className="py-2.5 pr-4 font-bold">Invoice No</th>
                <th className="py-2.5 pr-4 font-bold">Date</th>
                <th className="py-2.5 pr-4 font-bold">Customer</th>
                <th className="py-2.5 pr-4 font-bold">Mode</th>
                <th className="py-2.5 pr-4 font-bold">Status</th>
                <th className="py-2.5 text-right font-bold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {recentInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#F8F8F8]">
                  <td className="py-2.5 pr-4 font-extrabold text-[#057A70]">{inv.invoice_no}</td>
                  <td className="py-2.5 pr-4 text-[#545454]">{inv.invoice_date}</td>
                  <td className="py-2.5 pr-4 font-bold text-[#242424]">{inv.customer_name}</td>
                  <td className="py-2.5 pr-4">{inv.payment_mode}</td>
                  <td className="py-2.5 pr-4">
                    <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-extrabold text-[#057A70]">
                      {inv.payment_status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right font-extrabold text-[#242424]">
                    {formatCurrency(inv.total_amount)}
                  </td>
                </tr>
              ))}
              {recentInvoices.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#545454]">
                    No invoices found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
