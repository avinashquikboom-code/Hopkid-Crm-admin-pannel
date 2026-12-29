import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditKpi, AuditStatusBadge, exportWorkbook, SeverityBadge } from '../components/AuditShared';

export const PaymentBankAuditPage: React.FC = () => {
  const { showToast } = useToast();
  const [bankId, setBankId] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({ banks: [], summary: {}, entries: [], anomalies: [] });

  const load = async () => {
    setLoading(true);
    try {
      setData(await auditApi.paymentBank({ bankId }));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load payment & bank audit.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [bankId]);

  const cols = useMemo<ColumnDef<any>[]>(() => [
    { accessorKey: 'date', header: 'Date' },
    { accessorKey: 'paymentNo', header: 'Payment No', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
    { accessorKey: 'party', header: 'Party' },
    { accessorKey: 'mode', header: 'Mode' },
    { accessorKey: 'amount', header: 'Amount', cell: ({ getValue }) => <span className="tabular-nums font-bold">{formatCurrency(Number(getValue() || 0))}</span> },
    { accessorKey: 'issue', header: 'Audit Finding' },
    { accessorKey: 'status', header: 'Reco Status', cell: ({ getValue }) => <AuditStatusBadge status={String(getValue())} /> },
    { accessorKey: 'severity', header: 'Severity', cell: ({ getValue }) => <SeverityBadge severity={String(getValue())} /> },
  ], []);

  const s = data.summary || {};
  return (
    <div className="space-y-4">
      <AuditHeader
        title="Payment & Bank Audit"
        subtitle="Audit unreconciled bank entries, missing UTR/reference numbers, and payment settlement controls."
        loading={loading}
        onRefresh={() => void load()}
        onPrintPdf={() => window.print()}
        onExportExcel={() => {
          exportWorkbook('payment-bank-audit.xlsx', [
            { name: 'Anomalies', rows: data.anomalies || [] },
            { name: 'Entries', rows: data.entries || [] },
          ]);
          showToast('Payment & Bank audit exported.');
        }}
      />
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs no-print">
        <select value={bankId} onChange={(e) => setBankId(e.target.value)} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold sm:w-72">
          <option value="">All Bank Accounts</option>
          {(data.banks || []).map((b: any) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AuditKpi label="Total Entries" value={s.totalEntries || 0} />
        <AuditKpi label="Reconciled" value={formatCurrency(s.reconciledAmount || 0)} tone="teal" />
        <AuditKpi label="Pending Match" value={formatCurrency(s.pendingAmount || 0)} tone="amber" />
        <AuditKpi label="Missing UTR / Refs" value={s.missingRefCount || 0} tone={(s.missingRefCount || 0) > 0 ? 'rose' : 'teal'} />
      </div>
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#1F2937]">Bank & Payment Audit Exceptions</h2>
        <DataTable data={data.anomalies || []} columns={cols} loading={loading} emptyText="No payment or bank reconciliation exceptions found." showPagination={false} />
      </div>
    </div>
  );
};
