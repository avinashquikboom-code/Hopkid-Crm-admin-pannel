import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiArrowGoBackLine,
  RiComputerLine,
  RiFileList3Line,
  RiMoneyRupeeCircleLine,
  RiQrCodeLine,
  RiRefreshLine,
  RiShoppingBag3Line,
  RiWallet3Line,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '@/features/pos/api';

export const CashierDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, activeBranchId, branches } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [activeRegister, setActiveRegister] = useState<any | null>(null);
  const [todayInvoiceCount, setTodayInvoiceCount] = useState(0);
  const [itemsSold, setItemsSold] = useState(0);
  const [lastBill, setLastBill] = useState<any | null>(null);

  const branchName =
    branches.find((b: any) => Number(b.id) === Number(user?.branchId || activeBranchId))?.name ||
    'Assigned Store';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const today = new Date().toISOString().slice(0, 10);
    try {
      const qs = new URLSearchParams({
        page: '1',
        limit: '50',
        startDate: today,
        endDate: today,
      });
      if (user?.branchId || activeBranchId) {
        qs.set('branchId', String(user?.branchId || activeBranchId));
      }

      const [summaryRes, regs, invRes] = await Promise.all([
        posApi.consolidatedRegisterSummary({ startDate: today, endDate: today }),
        posApi.listRegisters({ startDate: today, endDate: today }),
        posApi.searchInvoices<any>(qs),
      ]);

      setTotals(summaryRes?.totals || {});
      const openReg = (regs || []).find((r: any) => r.status === 'OPEN') || (regs || [])[0] || null;
      setActiveRegister(openReg);

      const invItems = (invRes?.items || []).filter(
        (i: any) => String(i.status || '').toUpperCase() === 'COMPLETED',
      );
      setTodayInvoiceCount(invItems.length);
      let qtySum = 0;
      for (const inv of invItems) {
        if (Array.isArray(inv.items)) {
          qtySum += inv.items.reduce((s: number, it: any) => s + Number(it.qty ?? it.quantity ?? 1), 0);
        } else if (inv.item_count) {
          qtySum += Number(inv.item_count || 0);
        }
      }
      setItemsSold(qtySum);
      setLastBill(invItems[0] || null);
    } catch (err: any) {
      setError(err?.message || 'Unable to load today’s store summary.');
    } finally {
      setLoading(false);
    }
  }, [user?.branchId, activeBranchId]);

  useEffect(() => {
    void load();
  }, [load]);

  const upiAndCard = Number(totals.upi_payment || 0) + Number(totals.card_payment || 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
            Cashier Dashboard
          </h1>
          <p className="text-xs font-semibold text-[#545454]">
            {branchName} · Today&apos;s live POS activity
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer disabled:opacity-60"
          >
            <RiRefreshLine className={`h-4 w-4 text-[#3C9F89] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate('/POS/Pos1')}
            className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70] cursor-pointer"
          >
            <RiComputerLine className="h-4 w-4" />
            Open POS Billing
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#3C9F89]/30 bg-gradient-to-br from-[#EBF7F4] to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">Today&apos;s Sales</span>
            <RiMoneyRupeeCircleLine className="h-4 w-4 text-[#3C9F89]" />
          </div>
          <p className="mt-2 text-xl font-extrabold tabular-nums text-[#057A70]">
            {loading ? '—' : formatCurrency(totals.net_sales || 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#6B7280]">Today&apos;s Invoices</span>
            <RiFileList3Line className="h-4 w-4 text-[#3C9F89]" />
          </div>
          <p className="mt-2 text-xl font-extrabold tabular-nums text-[#242424]">
            {loading ? '—' : todayInvoiceCount}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#6B7280]">Items Sold</span>
            <RiShoppingBag3Line className="h-4 w-4 text-[#3C9F89]" />
          </div>
          <p className="mt-2 text-xl font-extrabold tabular-nums text-[#242424]">
            {loading ? '—' : itemsSold}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#DB1215]">Sales Returns</span>
            <RiArrowGoBackLine className="h-4 w-4 text-[#DB1215]" />
          </div>
          <p className="mt-2 text-xl font-extrabold tabular-nums text-[#DB1215]">
            {loading ? '—' : (totals.sales_return || 0) > 0 ? `-${formatCurrency(totals.sales_return || 0)}` : formatCurrency(0)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#6B7280]">Cash Sales</span>
            <RiWallet3Line className="h-4 w-4 text-[#3C9F89]" />
          </div>
          <p className="mt-2 text-xl font-extrabold tabular-nums text-[#242424]">
            {loading ? '—' : formatCurrency(totals.cash_payment || 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#6B7280]">UPI / Card Sales</span>
            <RiQrCodeLine className="h-4 w-4 text-[#3C9F89]" />
          </div>
          <p className="mt-2 text-xl font-extrabold tabular-nums text-[#242424]">
            {loading ? '—' : formatCurrency(upiAndCard)}
          </p>
        </div>

        {/* Register Status */}
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#6B7280]">Register Status</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                activeRegister?.status === 'OPEN'
                  ? 'bg-[#EBF7F4] text-[#057A70] border border-[#3C9F89]/30'
                  : 'bg-[#F3F4F6] text-[#545454] border border-[#EBEBEB]'
              }`}
            >
              {activeRegister?.status || 'NOT OPEN'}
            </span>
            <span className="text-sm font-extrabold tabular-nums text-[#242424]">
              {formatCurrency(totals.system_cash || 0)}
            </span>
          </div>
        </div>

        {/* Last Bill Details */}
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#6B7280]">Last Bill Details</p>
          {lastBill ? (
            <div className="mt-1.5 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-extrabold text-[#057A70] truncate">{lastBill.invoice_no}</span>
                <span className="text-xs font-extrabold tabular-nums text-[#242424]">
                  {formatCurrency(lastBill.total_amount ?? lastBill.grand_total ?? 0)}
                </span>
              </div>
              <p className="text-[10px] font-semibold text-[#6B7280] truncate">
                {lastBill.customer_name || 'Walk-in'} · {lastBill.payment_mode || 'CASH'}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs font-semibold text-[#9CA3AF]">No bills yet today</p>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate('/POS/Pos1')}
          className="flex items-center justify-center gap-2 rounded-2xl border border-[#3C9F89] bg-[#3C9F89] px-4 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#057A70] cursor-pointer"
        >
          <RiComputerLine className="h-5 w-5" />
          POS Billing
        </button>
        <button
          type="button"
          onClick={() => navigate('/pos/sales-register')}
          className="flex items-center justify-center gap-2 rounded-2xl border border-[#EBEBEB] bg-white px-4 py-3 text-sm font-bold text-[#242424] shadow-sm hover:border-[#3C9F89] hover:text-[#057A70] cursor-pointer"
        >
          <RiWallet3Line className="h-5 w-5 text-[#3C9F89]" />
          Sales Register
        </button>
        <button
          type="button"
          onClick={() => navigate('/sales/invoices')}
          className="flex items-center justify-center gap-2 rounded-2xl border border-[#EBEBEB] bg-white px-4 py-3 text-sm font-bold text-[#242424] shadow-sm hover:border-[#3C9F89] hover:text-[#057A70] cursor-pointer"
        >
          <RiFileList3Line className="h-5 w-5 text-[#3C9F89]" />
          Invoices
        </button>
      </div>
    </div>
  );
};
