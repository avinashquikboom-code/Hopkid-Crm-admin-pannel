import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader, HqStatusBadge } from '../components/AccountingShared';

export const AccountingSalesPage: React.FC = () => {
  const { showToast } = useToast();
  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState({ count: 0, totalAmount: 0, taxAmount: 0, paidAmount: 0, dueAmount: 0 });
  const [totalPages, setTotalPages] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      const [br, res] = await Promise.all([
        accountingApi.branches(),
        accountingApi.sales({ branchId, from, to, search, channel, paymentStatus, page, limit: 25 }),
      ]);
      setBranches(br.branches || []);
      setRows(res.items || []);
      setSummary(res.summary);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load sales & invoices.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, from, to, search, channel, paymentStatus, page]);

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'date', header: 'Date' },
      {
        accessorKey: 'channel',
        header: 'Channel',
        cell: ({ getValue }) => (
          <span className="rounded-md bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold text-[#057A70]">
            {String(getValue())}
          </span>
        ),
      },
      {
        accessorKey: 'invoiceNo',
        header: 'Invoice / Order No',
        cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span>,
      },
      { accessorKey: 'branchName', header: 'Store / Branch' },
      { accessorKey: 'customerName', header: 'Customer' },
      {
        accessorKey: 'taxableAmount',
        header: 'Taxable',
        cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        accessorKey: 'taxAmount',
        header: 'GST',
        cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Total',
        cell: ({ getValue }) => <span className="font-extrabold tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        accessorKey: 'dueAmount',
        header: 'Due',
        cell: ({ getValue }) => {
          const d = Number(getValue() || 0);
          return <span className={`font-bold tabular-nums ${d > 0 ? 'text-rose-600' : 'text-[#6B7280]'}`}>{formatCurrency(d)}</span>;
        },
      },
      { accessorKey: 'paymentMode', header: 'Mode' },
      {
        accessorKey: 'paymentStatus',
        header: 'Payment',
        cell: ({ getValue }) => <HqStatusBadge status={String(getValue())} />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Sales & Invoices"
        subtitle="Unified revenue ledger across POS, CRM Sales Invoices & Ecommerce orders."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-sales-invoices.csv',
            ['Date', 'Channel', 'Invoice/Order No', 'Branch', 'Customer', 'Taxable', 'GST', 'Total', 'Paid', 'Due', 'Mode', 'Status'],
            rows.map((r) => [r.date, r.channel, r.invoiceNo, r.branchName, r.customerName, r.taxableAmount, r.taxAmount, r.totalAmount, r.paidAmount, r.dueAmount, r.paymentMode, r.paymentStatus]),
          );
          showToast('Sales ledger exported.');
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
        searchPlaceholder="Invoice no, customer, mobile..."
        extra={
          <div className="flex gap-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Channel</label>
              <select value={channel} onChange={(e) => { setChannel(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
                <option value="ALL">All</option>
                <option value="POS">POS</option>
                <option value="CRM">CRM</option>
                <option value="ECOMMERCE">Ecommerce</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Payment</label>
              <select value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
                <option value="ALL">All</option>
                <option value="PAID">Paid</option>
                <option value="PARTIAL">Partial</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HqKpiCard label="Total Invoices" value={String(summary.count)} />
        <HqKpiCard label="Gross Sales" value={formatCurrency(summary.totalAmount)} tone="teal" />
        <HqKpiCard label="Total GST" value={formatCurrency(summary.taxAmount)} />
        <HqKpiCard label="Outstanding Due" value={formatCurrency(summary.dueAmount)} tone={summary.dueAmount > 0 ? 'rose' : 'neutral'} />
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
          emptyText="No sales or invoices match these filters."
        />
      </div>
    </div>
  );
};
