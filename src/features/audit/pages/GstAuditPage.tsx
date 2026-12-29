import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditKpi, exportWorkbook, SeverityBadge } from '../components/AuditShared';

export const GstAuditPage: React.FC = () => {
  const { showToast } = useToast();
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [meta, res] = await Promise.all([auditApi.meta(), auditApi.gstAudit({ branchId, from, to })]);
      setBranches(meta.branches || []);
      setData(res);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load GST audit.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [branchId, from, to]);

  const discCols = useMemo<ColumnDef<any>[]>(() => [
    { accessorKey: 'date', header: 'Date' },
    { accessorKey: 'docType', header: 'Type' },
    { accessorKey: 'reference', header: 'Invoice / Bill', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
    { accessorKey: 'party', header: 'Party' },
    { accessorKey: 'branch', header: 'Branch' },
    { accessorKey: 'issue', header: 'Mismatch / Issue' },
    { accessorKey: 'amount', header: 'Amount', cell: ({ getValue }) => <span className="tabular-nums font-bold">{formatCurrency(Number(getValue() || 0))}</span> },
    { accessorKey: 'severity', header: 'Severity', cell: ({ getValue }) => <SeverityBadge severity={String(getValue())} /> },
  ], []);

  const s = data?.summary || {};
  return (
    <div className="space-y-4">
      <AuditHeader
        title="GST Audit & Reconciliation"
        subtitle="Read-only GST mismatch detection across POS, CRM, Ecommerce & Purchase bills (missing HSN, 0% tax, ITC risk)."
        loading={loading}
        onRefresh={() => void load()}
        onPrintPdf={() => window.print()}
        onExportExcel={() => {
          exportWorkbook('gst-audit-reconciliation.xlsx', [
            { name: 'Discrepancies', rows: data?.discrepancies || [] },
            { name: 'GST Slabs', rows: data?.slabs || [] },
            { name: 'HSN Summary', rows: data?.hsnSummary || [] },
          ]);
          showToast('GST audit exported.');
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
        <AuditKpi label="Output GST" value={formatCurrency(s.outputGst || 0)} tone="teal" />
        <AuditKpi label="Input GST (ITC)" value={formatCurrency(s.inputGst || 0)} />
        <AuditKpi label="Net GST Payable" value={formatCurrency(s.netGstPayable || 0)} tone="amber" />
        <AuditKpi label="Discrepancies Flagged" value={data?.discrepancyCount || 0} tone={(data?.discrepancyCount || 0) > 0 ? 'rose' : 'teal'} />
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#1F2937]">Detected GST Mismatches & Exceptions</h2>
        <DataTable data={data?.discrepancies || []} columns={discCols} loading={loading} emptyText="No GST mismatches detected." showPagination={false} />
      </div>
    </div>
  );
};
