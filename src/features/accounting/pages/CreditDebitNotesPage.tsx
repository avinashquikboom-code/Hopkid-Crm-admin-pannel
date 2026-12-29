import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi } from '../api';
import { exportRowsToCsv, HqKpiCard, HqPageHeader, HqStatusBadge } from '../components/AccountingShared';

export const CreditDebitNotesPage: React.FC = () => {
  const { showToast } = useToast();
  const [noteType, setNoteType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState({ count: 0, creditTotal: 0, debitTotal: 0 });
  const [totalPages, setTotalPages] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      const res = await accountingApi.notes({ noteType, search, from, to, page, limit: 25 });
      setRows(res.items || []);
      setSummary(res.summary);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load credit & debit notes.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [noteType, search, from, to, page]);

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'date', header: 'Date' },
      {
        accessorKey: 'noteNo',
        header: 'Note No',
        cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span>,
      },
      {
        accessorKey: 'noteType',
        header: 'Type',
        cell: ({ getValue }) => {
          const isDebit = String(getValue()) === 'DEBIT_NOTE';
          return (
            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${isDebit ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-[#3C9F89]/30 bg-[#EBF7F4] text-[#057A70]'}`}>
              {isDebit ? 'DEBIT NOTE' : 'CREDIT NOTE'}
            </span>
          );
        },
      },
      { accessorKey: 'source', header: 'Source' },
      { accessorKey: 'partyName', header: 'Party' },
      { accessorKey: 'referenceNo', header: 'Invoice / Bill Ref' },
      { accessorKey: 'reason', header: 'Reason' },
      {
        accessorKey: 'amount',
        header: 'Amount',
        cell: ({ getValue }) => <span className="font-extrabold tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => <HqStatusBadge status={String(getValue())} />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Credit Notes / Debit Notes"
        subtitle="Unified view of sales returns, customer credit notes, supplier purchase returns (debit notes), and Ecommerce refunds."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-credit-debit-notes.csv',
            ['Date', 'Note No', 'Type', 'Source', 'Party', 'Reference', 'Reason', 'Amount', 'Status'],
            rows.map((r) => [r.date, r.noteNo, r.noteType, r.source, r.partyName, r.referenceNo, r.reason, r.amount, r.status]),
          );
          showToast('Credit/Debit notes exported.');
        }}
      />

      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Note Type</label>
          <select value={noteType} onChange={(e) => { setNoteType(e.target.value); setPage(1); }} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
            <option value="ALL">All Notes</option>
            <option value="CREDIT_NOTE">Credit Notes</option>
            <option value="DEBIT_NOTE">Debit Notes</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">From Date</label>
          <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">To Date</label>
          <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Search</label>
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Note no, party, invoice..." className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <HqKpiCard label="Total Notes" value={String(summary.count)} />
        <HqKpiCard label="Credit Notes Total" value={formatCurrency(summary.creditTotal)} tone="teal" />
        <HqKpiCard label="Debit Notes Total" value={formatCurrency(summary.debitTotal)} tone="amber" />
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
          emptyText="No credit notes or debit notes recorded yet."
        />
      </div>
    </div>
  );
};
