import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi } from '../api';
import { exportRowsToCsv, HqKpiCard, HqPageHeader, HqStatusBadge } from '../components/AccountingShared';

export const BankReconciliationPage: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('accounting', 'canEdit');

  const [bankId, setBankId] = useState('');
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [data, setData] = useState<{
    banks: any[];
    summary: { totalEntries: number; reconciledCount: number; pendingCount: number; reconciledAmount: number; pendingAmount: number };
    entries: any[];
  } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await accountingApi.bankRecon({ bankId, status });
      setData(res);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load bank reconciliation.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [bankId, status]);

  const toggleStatus = async (entry: any) => {
    setBusyId(entry.paymentId);
    const next = entry.status === 'RECONCILED' ? 'PENDING' : 'RECONCILED';
    try {
      await accountingApi.updateBankRecon({
        paymentId: entry.paymentId,
        bankId: entry.bankId,
        status: next,
      });
      showToast(`Marked ${entry.paymentNo} as ${next}`);
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update reconciliation status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'date', header: 'Date' },
      { accessorKey: 'paymentNo', header: 'Payment No', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
      { accessorKey: 'partyName', header: 'Party' },
      { accessorKey: 'bankName', header: 'Bank Account' },
      { accessorKey: 'paymentMode', header: 'Mode' },
      { accessorKey: 'referenceNo', header: 'UTR / Ref' },
      { accessorKey: 'amount', header: 'Amount', cell: ({ getValue }) => <span className="font-extrabold tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <HqStatusBadge status={String(getValue())} /> },
      {
        id: 'action',
        header: 'Reconcile',
        cell: ({ row }) =>
          canEdit ? (
            <button
              type="button"
              disabled={busyId === row.original.paymentId}
              onClick={() => void toggleStatus(row.original)}
              className={`h-7 cursor-pointer rounded-lg px-3 text-[11px] font-bold transition disabled:opacity-50 ${
                row.original.status === 'RECONCILED'
                  ? 'border border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6]'
                  : 'bg-[#3C9F89] text-white hover:bg-[#318572]'
              }`}
            >
              {row.original.status === 'RECONCILED' ? 'Undo' : 'Match'}
            </button>
          ) : (
            <span className="text-[11px] text-[#9CA3AF]">View only</span>
          ),
      },
    ],
    [canEdit, busyId],
  );

  const s = data?.summary || { totalEntries: 0, reconciledCount: 0, pendingCount: 0, reconciledAmount: 0, pendingAmount: 0 };

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Bank Reconciliation"
        subtitle="Match bank statements against recorded HQ and store payments/receipts."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-bank-reconciliation.csv',
            ['Date', 'Payment No', 'Party', 'Bank', 'Mode', 'Ref', 'Amount', 'Status'],
            (data?.entries || []).map((e) => [e.date, e.paymentNo, e.partyName, e.bankName, e.paymentMode, e.referenceNo, e.amount, e.status]),
          );
          showToast('Bank reconciliation exported.');
        }}
      />

      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Bank Account</label>
          <select value={bankId} onChange={(e) => setBankId(e.target.value)} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
            <option value="">All Bank Accounts</option>
            {(data?.banks || []).map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.name} {b.accountNo !== '—' ? `(${b.accountNo})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Match Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
            <option value="ALL">All</option>
            <option value="PENDING">Pending Match</option>
            <option value="RECONCILED">Reconciled</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HqKpiCard label="Total Entries" value={String(s.totalEntries)} />
        <HqKpiCard label="Reconciled" value={formatCurrency(s.reconciledAmount)} sub={`${s.reconciledCount} matched`} tone="teal" />
        <HqKpiCard label="Pending Match" value={formatCurrency(s.pendingAmount)} sub={`${s.pendingCount} unmatched`} tone="amber" />
        <HqKpiCard label="Bank Accounts" value={String(data?.banks?.length || 0)} />
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable data={data?.entries || []} columns={columns} loading={loading} emptyText="No payment entries available to reconcile." showPagination={false} />
      </div>
    </div>
  );
};
