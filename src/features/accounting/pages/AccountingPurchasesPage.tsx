import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader, HqStatusBadge } from '../components/AccountingShared';

export const AccountingPurchasesPage: React.FC = () => {
  const { showToast } = useToast();
  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState({ count: 0, totalAmount: 0, paidAmount: 0, dueAmount: 0, taxAmount: 0 });
  const [totalPages, setTotalPages] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      const [br, res] = await Promise.all([
        accountingApi.branches(),
        accountingApi.purchases({ branchId, from, to, search, paymentStatus, page, limit: 25 }),
      ]);
      setBranches(br.branches || []);
      setRows(res.items || []);
      setSummary(res.summary);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load purchase bills.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, from, to, search, paymentStatus, page]);

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'date', header: 'Bill Date' },
      {
        accessorKey: 'billNo',
        header: 'Bill No',
        cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span>,
      },
      { accessorKey: 'supplierName', header: 'Supplier' },
      { accessorKey: 'branchName', header: 'Store / Branch' },
      { accessorKey: 'itemCount', header: 'Items' },
      {
        accessorKey: 'taxAmount',
        header: 'Input GST',
        cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Total',
        cell: ({ getValue }) => <span className="font-extrabold tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        accessorKey: 'paidAmount',
        header: 'Paid',
        cell: ({ getValue }) => <span className="tabular-nums text-[#057A70]">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        accessorKey: 'dueAmount',
        header: 'Due',
        cell: ({ getValue }) => {
          const d = Number(getValue() || 0);
          return <span className={`font-bold tabular-nums ${d > 0 ? 'text-rose-600' : 'text-[#6B7280]'}`}>{formatCurrency(d)}</span>;
        },
      },
      {
        accessorKey: 'paymentStatus',
        header: 'Status',
        cell: ({ getValue }) => <HqStatusBadge status={String(getValue())} />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Purchase & Bills"
        subtitle="Consolidated supplier purchase bills across all branches and warehouses."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-purchase-bills.csv',
            ['Date', 'Bill No', 'Supplier', 'Branch', 'Items', 'Input GST', 'Total', 'Paid', 'Due', 'Status'],
            rows.map((r) => [r.date, r.billNo, r.supplierName, r.branchName, r.itemCount, r.taxAmount, r.totalAmount, r.paidAmount, r.dueAmount, r.paymentStatus]),
          );
          showToast('Purchase bills exported.');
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
        searchPlaceholder="Bill no, supplier..."
        extra={
          <div>
            <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Status</label>
            <select value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
              <option value="ALL">All</option>
              <option value="PAID">Paid</option>
              <option value="PARTIAL">Partial</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HqKpiCard label="Total Bills" value={String(summary.count)} />
        <HqKpiCard label="Purchase Value" value={formatCurrency(summary.totalAmount)} tone="teal" />
        <HqKpiCard label="Input GST" value={formatCurrency(summary.taxAmount)} />
        <HqKpiCard label="Payable Due" value={formatCurrency(summary.dueAmount)} tone={summary.dueAmount > 0 ? 'amber' : 'neutral'} />
      </div>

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
          emptyText="No purchase bills found."
        />
      </div>
    </div>
  );
};
