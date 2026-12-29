import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi } from '../api';
import { exportRowsToCsv, HqPageHeader, HqStatusBadge } from '../components/AccountingShared';

export const AccountingAuditLogsPage: React.FC = () => {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      const res = await accountingApi.auditLogs({ search, module: moduleFilter, page, limit: 25 });
      setRows(res.items || []);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load financial audit logs.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [search, moduleFilter, page]);

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Timestamp',
        cell: ({ getValue }) => {
          const d = new Date(String(getValue()));
          return <span className="tabular-nums text-[11px]">{Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN')}</span>;
        },
      },
      { accessorKey: 'action', header: 'Action', cell: ({ getValue }) => <HqStatusBadge status={String(getValue())} /> },
      { accessorKey: 'module', header: 'Module' },
      { accessorKey: 'actorName', header: 'Actor' },
      { accessorKey: 'entityId', header: 'Entity ID', cell: ({ getValue }) => <span className="font-mono">{String(getValue() || '—')}</span> },
      { accessorKey: 'description', header: 'Description' },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Financial Audit Logs"
        subtitle="Immutable trail of accounting, payment, purchase, invoice, expense, GST & bank reconciliation events."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-financial-audit-logs.csv',
            ['Timestamp', 'Action', 'Module', 'Actor', 'Entity ID', 'Description'],
            rows.map((r) => [r.createdAt, r.action, r.module, r.actorName, r.entityId, r.description]),
          );
          showToast('Audit logs exported.');
        }}
      />

      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Module Filter</label>
          <select value={moduleFilter} onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
            <option value="all">All Financial Modules</option>
            <option value="accounting">Accounting</option>
            <option value="payment">Payments</option>
            <option value="purchase">Purchases</option>
            <option value="invoice">Invoices / Sales</option>
            <option value="pos">POS</option>
            <option value="expense">Expenses</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Search</label>
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Actor, description, entity..." className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable
          data={rows}
          columns={columns}
          loading={loading}
          manualPagination
          page={page}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          emptyText="No financial audit entries found."
        />
      </div>
    </div>
  );
};
