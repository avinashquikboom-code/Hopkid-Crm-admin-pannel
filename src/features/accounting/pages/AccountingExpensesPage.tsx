import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader } from '../components/AccountingShared';

export const AccountingExpensesPage: React.FC = () => {
  const { showToast } = useToast();
  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<{ count: number; totalAmount: number; byCategory: { category: string; amount: number }[] }>({
    count: 0,
    totalAmount: 0,
    byCategory: [],
  });
  const [totalPages, setTotalPages] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      const [br, res] = await Promise.all([
        accountingApi.branches(),
        accountingApi.expenses({ branchId, from, to, search, page, limit: 25 }),
      ]);
      setBranches(br.branches || []);
      setRows(res.items || []);
      setSummary(res.summary);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load expenses.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, from, to, search, page]);

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'date', header: 'Date' },
      {
        accessorKey: 'expenseNo',
        header: 'Expense No',
        cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span>,
      },
      { accessorKey: 'expenseType', header: 'Category' },
      { accessorKey: 'vendorName', header: 'Vendor' },
      { accessorKey: 'branchName', header: 'Store / Branch' },
      { accessorKey: 'paymentMode', header: 'Mode' },
      {
        accessorKey: 'amount',
        header: 'Amount',
        cell: ({ getValue }) => <span className="font-extrabold text-rose-600 tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      { accessorKey: 'notes', header: 'Notes' },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="HQ Expenses"
        subtitle="Track operating expenses across Head Office and every store branch."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-expenses.csv',
            ['Date', 'Expense No', 'Category', 'Vendor', 'Branch', 'Mode', 'Amount', 'Notes'],
            rows.map((r) => [r.date, r.expenseNo, r.expenseType, r.vendorName, r.branchName, r.paymentMode, r.amount, r.notes]),
          );
          showToast('Expenses exported.');
        }}
      />

      <HqFilterBar
        branches={branches}
        branchId={branchId}
        onBranchChange={(v) => { setBranchId(v); setPage(1); }}
        from={from}
        to={to}
        onFromChange={(v) => { setFrom(v); setPage(1); }}
        onToChange={(v) => { setTo(v); setPage(1); }}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Expense no, vendor, category..."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <HqKpiCard label="Total Entries" value={String(summary.count)} />
        <HqKpiCard label="Total Operating Expenses" value={formatCurrency(summary.totalAmount)} tone="rose" />
        <HqKpiCard label="Categories Used" value={String(summary.byCategory.length)} />
      </div>

      {summary.byCategory.length > 0 && (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs">
          {summary.byCategory.map((c) => (
            <span key={c.category} className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1.5 text-xs">
              <strong className="text-[#374151]">{c.category}</strong>
              <span className="font-extrabold text-[#057A70] tabular-nums">{formatCurrency(c.amount)}</span>
            </span>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable
          data={rows}
          columns={columns}
          loading={loading}
          manualPagination
          page={page}
          total={summary.count}
          totalPages={totalPages}
          onPageChange={setPage}
          emptyText="No expenses recorded for the selected filters."
        />
      </div>
    </div>
  );
};
