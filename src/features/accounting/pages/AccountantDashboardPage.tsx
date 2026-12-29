import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader, HqStatusBadge } from '../components/AccountingShared';

export const AccountantDashboardPage: React.FC = () => {
  const { showToast } = useToast();
  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    kpis: Record<string, number>;
    branchBreakdown: any[];
    monthlyTrend: any[];
    recentTransactions: any[];
  } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [br, dash] = await Promise.all([
        accountingApi.branches(),
        accountingApi.dashboard({ branchId, from, to }),
      ]);
      setBranches(br.branches || []);
      setData(dash);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load HQ Accountant Dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, from, to]);

  const txColumns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'date', header: 'Date' },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ getValue }) => (
          <span className="font-semibold text-[#374151]">{String(getValue() || '').replace(/_/g, ' ')}</span>
        ),
      },
      {
        accessorKey: 'reference',
        header: 'Reference',
        cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span>,
      },
      { accessorKey: 'party', header: 'Party' },
      { accessorKey: 'branch', header: 'Store / Branch' },
      { accessorKey: 'mode', header: 'Mode' },
      {
        accessorKey: 'amount',
        header: 'Amount',
        cell: ({ row }) => (
          <span
            className={`font-extrabold tabular-nums ${
              row.original.direction === 'OUT' ? 'text-rose-600' : 'text-[#057A70]'
            }`}
          >
            {row.original.direction === 'OUT' ? '−' : '+'}
            {formatCurrency(row.original.amount)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => <HqStatusBadge status={String(getValue())} />,
      },
    ],
    [],
  );

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Accountant Dashboard"
        subtitle="Consolidated Head Office (HQ) financial overview across all stores, POS, CRM & Ecommerce."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          const rows = (data?.branchBreakdown || []).map((b) => [
            b.branchName,
            b.branchCode,
            b.invoiceCount,
            b.sales,
            b.onlineSales,
            b.purchases,
            b.expenses,
            b.receivables,
            b.outputGst,
            b.netProfit,
          ]);
          exportRowsToCsv(
            'hq-branch-financial-summary.csv',
            ['Branch', 'Code', 'Invoices', 'Total Sales', 'Online Sales', 'Purchases', 'Expenses', 'Receivables', 'Output GST', 'Net Profit'],
            rows,
          );
          showToast('HQ financial summary exported.');
        }}
      />

      <HqFilterBar
        branches={branches}
        branchId={branchId}
        onBranchChange={setBranchId}
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <HqKpiCard
          label="Total Sales (HQ)"
          value={formatCurrency(kpis.totalSales || 0)}
          sub={`${kpis.invoiceCount || 0} invoices • Online ${formatCurrency(kpis.totalOnlineSales || 0)}`}
          tone="teal"
        />
        <HqKpiCard
          label="Total Purchases"
          value={formatCurrency(kpis.totalPurchases || 0)}
          sub={`Expenses: ${formatCurrency(kpis.totalExpenses || 0)}`}
        />
        <HqKpiCard
          label="Customer Receivables"
          value={formatCurrency(kpis.customerReceivables || 0)}
          sub={`Supplier Payables: ${formatCurrency(kpis.supplierPayables || 0)}`}
          tone="amber"
        />
        <HqKpiCard
          label="Net GST Payable"
          value={formatCurrency(kpis.netGstPayable || 0)}
          sub={`Output ${formatCurrency(kpis.outputGst || 0)} − Input ${formatCurrency(kpis.inputGst || 0)}`}
          tone="neutral"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <HqKpiCard
          label="Net Profit (Est.)"
          value={formatCurrency(kpis.netProfit || 0)}
          sub="Sales − Purchases − Expenses"
          tone={(kpis.netProfit || 0) >= 0 ? 'teal' : 'rose'}
        />
        <HqKpiCard
          label="Net Cash Flow"
          value={formatCurrency(kpis.netCashFlow || 0)}
          sub={`In: ${formatCurrency(kpis.totalReceipts || 0)} • Out: ${formatCurrency(kpis.totalPayouts || 0)}`}
        />
        <HqKpiCard
          label="Notes & Active Stores"
          value={`${kpis.activeBranches || 0} Stores`}
          sub={`Credit Notes: ${kpis.creditNotesCount || 0} • Debit Notes: ${kpis.debitNotesCount || 0}`}
        />
      </div>

      {/* Store-wise Comparison Chart */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <h2 className="text-sm font-extrabold text-[#1F2937]">Store-wise Financial Comparison</h2>
        <p className="mb-3 text-xs text-[#6B7280]">Sales, Purchases & Expenses across all active branches</p>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.branchBreakdown || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="branchName" tick={{ fontSize: 11, fill: '#4B5563' }} />
              <YAxis tick={{ fontSize: 11, fill: '#4B5563' }} />
              <Tooltip formatter={(val: any) => formatCurrency(Number(val || 0))} />
              <Legend />
              <Bar dataKey="sales" name="Sales" fill="#3C9F89" radius={[6, 6, 0, 0]} />
              <Bar dataKey="purchases" name="Purchases" fill="#0F766E" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses" fill="#94A3B8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Financial Transactions */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#1F2937]">Recent Financial Transactions</h2>
        <DataTable
          data={data?.recentTransactions || []}
          columns={txColumns}
          loading={loading}
          emptyText="No recent financial transactions found."
          showPagination={false}
        />
      </div>
    </div>
  );
};
