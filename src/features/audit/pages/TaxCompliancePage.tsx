import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/shared/components/data-table';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditKpi, AuditStatusBadge, exportWorkbook, FY_OPTIONS } from '../components/AuditShared';

export const TaxCompliancePage: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('audit_compliance', 'canEdit');

  const [financialYear, setFinancialYear] = useState(FY_OPTIONS[0]);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});

  const load = async () => {
    setLoading(true);
    try {
      const res = await auditApi.compliance({ financialYear });
      setRows(res.items || []);
      setSummary(res.summary || {});
    } catch (err: any) {
      showToast(err?.message || 'Failed to load compliance checklist.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [financialYear]);

  const updateStatus = async (row: any, nextStatus: string) => {
    try {
      await auditApi.updateCompliance(row.id, { status: nextStatus });
      showToast(`${row.code} updated to ${nextStatus}`);
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update compliance item.', 'error');
    }
  };

  const cols = useMemo<ColumnDef<any>[]>(() => [
    { accessorKey: 'code', header: 'Code', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
    { accessorKey: 'title', header: 'Compliance Requirement' },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'authority', header: 'Authority' },
    { accessorKey: 'frequency', header: 'Frequency' },
    { accessorKey: 'owner', header: 'Owner' },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <AuditStatusBadge status={String(getValue())} /> },
    {
      id: 'update',
      header: 'Update Status',
      cell: ({ row }) =>
        canEdit ? (
          <select
            value={row.original.status}
            onChange={(e) => void updateStatus(row.original, e.target.value)}
            className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-2 text-[11px] font-semibold"
          >
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="FILED">Filed</option>
            <option value="COMPLIANT">Compliant</option>
            <option value="OVERDUE">Overdue</option>
          </select>
        ) : (
          <span className="text-[11px] text-[#9CA3AF]">View only</span>
        ),
    },
  ], [canEdit]);

  return (
    <div className="space-y-4">
      <AuditHeader
        title="Tax Audit & Compliance"
        subtitle="Track statutory GST, TDS, Form 3CA/3CB-3CD, bank reconciliation & stock verification filings."
        loading={loading}
        onRefresh={() => void load()}
        onPrintPdf={() => window.print()}
        onExportExcel={() => {
          exportWorkbook('tax-compliance-checklist.xlsx', [{ name: 'Compliance', rows }]);
          showToast('Compliance checklist exported.');
        }}
      />
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs no-print">
        <select value={financialYear} onChange={(e) => setFinancialYear(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          {FY_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AuditKpi label="Total Requirements" value={summary.total || 0} />
        <AuditKpi label="Compliant / Filed" value={summary.completed || 0} tone="teal" />
        <AuditKpi label="Pending" value={summary.pending || 0} tone="amber" />
        <AuditKpi label="Overdue" value={summary.overdue || 0} tone={(summary.overdue || 0) > 0 ? 'rose' : 'neutral'} />
      </div>
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable data={rows} columns={cols} loading={loading} emptyText="No compliance items configured." showPagination={false} />
      </div>
    </div>
  );
};
