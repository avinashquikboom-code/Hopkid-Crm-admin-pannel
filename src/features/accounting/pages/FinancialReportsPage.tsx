import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader } from '../components/AccountingShared';

export const FinancialReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    profitAndLoss: Record<string, number>;
    cashFlow: Record<string, number>;
    taxLiability: Record<string, number>;
    storeProfitability: any[];
  } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [br, res] = await Promise.all([
        accountingApi.branches(),
        accountingApi.reports({ branchId, from, to }),
      ]);
      setBranches(br.branches || []);
      setData(res);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load financial reports.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, from, to]);

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'branchName', header: 'Store / Branch' },
      { accessorKey: 'branchCode', header: 'Code' },
      { accessorKey: 'invoiceCount', header: 'Invoices' },
      { accessorKey: 'sales', header: 'Sales', cell: ({ getValue }) => <span className="font-bold tabular-nums text-[#057A70]">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'purchases', header: 'Purchases', cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'expenses', header: 'Expenses', cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'outputGst', header: 'Output GST', cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
      {
        accessorKey: 'netProfit',
        header: 'Net Profit',
        cell: ({ getValue }) => {
          const val = Number(getValue() || 0);
          return <span className={`font-extrabold tabular-nums ${val >= 0 ? 'text-[#057A70]' : 'text-rose-600'}`}>{formatCurrency(val)}</span>;
        },
      },
    ],
    [],
  );

  const pl = data?.profitAndLoss || {};
  const cf = data?.cashFlow || {};

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Financial Reports"
        subtitle="Consolidated Profit & Loss, Cash Flow statement & Store-wise profitability for Head Office."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-store-profitability.csv',
            ['Branch', 'Code', 'Invoices', 'Sales', 'Purchases', 'Expenses', 'Output GST', 'Net Profit'],
            (data?.storeProfitability || []).map((b) => [b.branchName, b.branchCode, b.invoiceCount, b.sales, b.purchases, b.expenses, b.outputGst, b.netProfit]),
          );
          showToast('Financial report exported.');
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs space-y-2.5 text-xs">
          <h2 className="text-sm font-extrabold text-[#1F2937]">Profit & Loss Statement</h2>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>POS & CRM Sales Revenue</span><strong className="tabular-nums">{formatCurrency(pl.revenueFromPosAndCrm || 0)}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Ecommerce Sales Revenue</span><strong className="tabular-nums">{formatCurrency(pl.revenueFromEcommerce || 0)}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#E5E7EB] font-bold text-[#057A70]"><span>Total Revenue</span><span className="tabular-nums">{formatCurrency(pl.totalRevenue || 0)}</span></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Less: Cost of Purchases</span><strong className="tabular-nums">{formatCurrency(pl.costOfPurchases || 0)}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#E5E7EB] font-bold"><span>Gross Profit</span><span className="tabular-nums">{formatCurrency(pl.grossProfit || 0)}</span></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Less: Operating Expenses</span><strong className="tabular-nums">{formatCurrency(pl.operatingExpenses || 0)}</strong></div>
          <div className="flex justify-between pt-2 text-sm font-extrabold text-[#057A70]"><span>Net Profit / (Loss)</span><span className="tabular-nums">{formatCurrency(pl.netProfit || 0)}</span></div>
        </div>

        <div className="space-y-3">
          <HqKpiCard label="Total Cash Inflows" value={formatCurrency(cf.totalInflows || 0)} tone="teal" />
          <HqKpiCard label="Total Cash Outflows" value={formatCurrency(cf.totalOutflows || 0)} tone="rose" />
          <HqKpiCard label="Net Cash Flow" value={formatCurrency(cf.netCashFlow || 0)} sub={`Receivables ${formatCurrency(cf.customerReceivables || 0)} • Payables ${formatCurrency(cf.supplierPayables || 0)}`} />
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#1F2937]">Store-wise Profitability Comparison</h2>
        <DataTable data={data?.storeProfitability || []} columns={columns} loading={loading} emptyText="No store financial data available." showPagination={false} />
      </div>
    </div>
  );
};
