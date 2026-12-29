import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditStatusBadge, exportWorkbook } from '../components/AuditShared';

export const AuditTrailPage: React.FC = () => {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('ALL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      const res = await auditApi.trail({ search, action, page, limit: 30 });
      setRows(res.items || []);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load immutable audit trail.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [search, action, page]);

  const cols = useMemo<ColumnDef<any>[]>(() => [
    { accessorKey: 'createdAt', header: 'Timestamp', cell: ({ getValue }) => <span className="tabular-nums text-[11px]">{new Date(String(getValue())).toLocaleString('en-IN')}</span> },
    { accessorKey: 'action', header: 'Action', cell: ({ getValue }) => <AuditStatusBadge status={String(getValue())} /> },
    { accessorKey: 'module', header: 'Module' },
    { accessorKey: 'actorName', header: 'User / Actor' },
    { accessorKey: 'entityId', header: 'Affected Record', cell: ({ getValue }) => <span className="font-mono">{String(getValue() || '—')}</span> },
    { accessorKey: 'description', header: 'Description' },
  ], []);

  return (
    <div className="space-y-4">
      <AuditHeader
        title="Audit Trail & Activity Logs"
        subtitle="Immutable system-wide trail capturing user, action, timestamp, and affected record."
        badge="Read-Only Immutable"
        loading={loading}
        onRefresh={() => void load()}
        onExportExcel={() => {
          exportWorkbook('immutable-audit-trail.xlsx', [{ name: 'Audit Trail', rows }]);
          showToast('Audit trail exported.');
        }}
      />
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-2">
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          <option value="ALL">All Actions</option>
          <option value="CREATE">CREATE</option>
          <option value="UPDATE">UPDATE</option>
          <option value="DELETE">DELETE</option>
          <option value="VIEW">VIEW</option>
        </select>
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search user, module, record ID..." className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
      </div>
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable data={rows} columns={cols} loading={loading} manualPagination page={page} total={total} totalPages={totalPages} onPageChange={setPage} emptyText="No audit log entries found." />
      </div>
    </div>
  );
};
