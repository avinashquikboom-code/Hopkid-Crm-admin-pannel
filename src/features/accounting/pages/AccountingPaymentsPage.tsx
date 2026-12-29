import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader, HqStatusBadge } from '../components/AccountingShared';

export const AccountingPaymentsPage: React.FC = () => {
  const { showToast } = useToast();
  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('ALL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState({ count: 0, totalIn: 0, totalOut: 0, net: 0 });
  const [totalPages, setTotalPages] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      const [br, res] = await Promise.all([
        accountingApi.branches(),
        accountingApi.payments({ branchId, from, to, search, mode, page, limit: 25 }),
      ]);
      setBranches(br.branches || []);
      setRows(res.items || []);
      setSummary(res.summary);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load payments & receipts.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, from, to, search, mode, page]);

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'date', header: 'Date' },
      {
        accessorKey: 'paymentNo',
        header: 'Payment No',
        cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span>,
      },
      {
        accessorKey: 'txnType',
        header: 'Transaction Type',
        cell: ({ getValue }) => <HqStatusBadge status={String(getValue())} />,
      },
      { accessorKey: 'partyType', header: 'Party Type' },
      { accessorKey: 'partyName', header: 'Party Name' },
      { accessorKey: 'branchName', header: 'Branch' },
      { accessorKey: 'paymentMode', header: 'Mode' },
      { accessorKey: 'referenceNo', header: 'Ref No' },
      {
        accessorKey: 'amount',
        header: 'Amount',
        cell: ({ row }) => {
          const isOut = row.original.partyType === 'SUPPLIER' || ['TAKE_MONEY_OUT', 'SUPPLIER_PAYMENT', 'PAYMENT_PAID'].includes(row.original.txnType);
          return (
            <span className={`font-extrabold tabular-nums ${isOut ? 'text-rose-600' : 'text-[#057A70]'}`}>
              {isOut ? '−' : '+'}
              {formatCurrency(row.original.amount)}
            </span>
          );
        },
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Payments & Receipts"
        subtitle="Centralized cash, bank, UPI, card and supplier/customer payment ledger across HQ and stores."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-payments-receipts.csv',
            ['Date', 'Payment No', 'Type', 'Party Type', 'Party Name', 'Branch', 'Mode', 'Reference', 'Amount', 'Notes'],
            rows.map((r) => [r.date, r.paymentNo, r.txnType, r.partyType, r.partyName, r.branchName, r.paymentMode, r.referenceNo, r.amount, r.notes]),
          );
          showToast('Payments ledger exported.');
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
        searchPlaceholder="Payment no, party, ref..."
        extra={
          <div>
            <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Mode</label>
            <select value={mode} onChange={(e) => { setMode(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
              <option value="ALL">All</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HqKpiCard label="Total Entries" value={String(summary.count)} />
        <HqKpiCard label="Total Receipts (In)" value={formatCurrency(summary.totalIn)} tone="teal" />
        <HqKpiCard label="Total Payouts (Out)" value={formatCurrency(summary.totalOut)} tone="rose" />
        <HqKpiCard label="Net Movement" value={formatCurrency(summary.net)} />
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
          emptyText="No payments or receipts found."
        />
      </div>
    </div>
  );
};
