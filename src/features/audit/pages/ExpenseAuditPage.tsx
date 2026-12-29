import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditKpi, exportWorkbook, SeverityBadge } from '../components/AuditShared';

export const ExpenseAuditPage: React.FC = () => {
  const { showToast } = useToast();
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({ summary: {}, items: [], flags: [] });

  const load = async () => {
    setLoading(true);
    try {
      const [meta, res] = await Promise.all([auditApi.meta(), auditApi.expenses({ branchId, from, to })]);
      setBranches(meta.branches || []);
      setData(res);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load expense audit.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [branchId, from, to]);

  const cols = useMemo<ColumnDef<any>[]>(() => [
    { accessorKey: 'date', header: 'Date' },
    { accessorKey: 'expenseNo', header: 'Expense No', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'branch', header: 'Branch' },
    { accessorKey: 'amount', header: 'Amount', cell: ({ getValue }) => <span className="tabular-nums font-bold">{formatCurrency(Number(getValue() || 0))}</span> },
    { accessorKey: 'issue', header: 'Verification Flag' },
    { accessorKey: 'severity', header: 'Severity', cell: ({ getValue }) => <SeverityBadge severity={String(getValue())} /> },
  ], []);

  const s = data.summary || {};
  return (
    <div className="space-y-4">
      <AuditHeader
        title="Expense Audit"
        subtitle="Detect missing vendor info, missing bill references, and potential duplicate expense vouchers."
        loading={loading}
        onRefresh={() => void load()}
        onPrintPdf={() => window.print()}
        onExportExcel={() => {
          exportWorkbook('expense-audit.xlsx', [
            { name: 'Flags', rows: data.flags || [] },
            { name: 'Expenses', rows: data.items || [] },
          ]);
          showToast('Expense audit exported.');
        }}
      />
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-3 no-print">
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          <option value="">All Branches (Consolidated)</option>
          {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AuditKpi label="Expenses Reviewed" value={s.expensesReviewed || 0} />
        <AuditKpi label="Total Expense Value" value={formatCurrency(s.totalExpenseAmount || 0)} tone="teal" />
        <AuditKpi label="Flags Raised" value={s.flaggedCount || 0} tone={(s.flaggedCount || 0) > 0 ? 'amber' : 'teal'} />
        <AuditKpi label="High Severity" value={s.highSeverityCount || 0} tone={(s.highSeverityCount || 0) > 0 ? 'rose' : 'neutral'} />
      </div>
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable data={data.flags || []} columns={cols} loading={loading} emptyText="No expense audit anomalies detected." showPagination={false} />
      </div>
    </div>
  );
};
