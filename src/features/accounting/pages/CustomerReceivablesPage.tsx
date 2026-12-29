import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { RiCloseLine } from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader } from '../components/AccountingShared';

export const CustomerReceivablesPage: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('accounting', 'canCreate');

  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState({ count: 0, totalReceivable: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90p: 0 });
  const [totalPages, setTotalPages] = useState(1);

  // Collection drawer state
  const [selected, setSelected] = useState<any | null>(null);
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [invoiceId, setInvoiceId] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [br, res] = await Promise.all([
        accountingApi.branches(),
        accountingApi.receivables({ branchId, search, page, limit: 25 }),
      ]);
      setBranches(br.branches || []);
      setRows(res.items || []);
      setSummary(res.summary);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load customer receivables.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, search, page]);

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || saving) return;
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      showToast('Enter a valid positive amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      await accountingApi.collectReceivable({
        customerId: selected.customerId,
        invoiceId: invoiceId ? Number(invoiceId) : null,
        amount: amt,
        paymentMode,
        referenceNo: referenceNo || undefined,
        notes: notes || undefined,
        branchId: branchId ? Number(branchId) : null,
      });
      showToast(`Collected ${formatCurrency(amt)} from ${selected.name}`);
      setSelected(null);
      setAmount('');
      setInvoiceId('');
      setReferenceNo('');
      setNotes('');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to record collection.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'name', header: 'Customer' },
      { accessorKey: 'mobile', header: 'Mobile' },
      { accessorKey: 'openInvoiceCount', header: 'Open Invoices' },
      {
        accessorKey: 'oldestAgeDays',
        header: 'Oldest (Days)',
        cell: ({ getValue }) => <span className="tabular-nums">{String(getValue() || 0)}d</span>,
      },
      {
        id: 'd0_30',
        header: '0–30d',
        cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.aging?.d0_30 || 0)}</span>,
      },
      {
        id: 'd31_60',
        header: '31–60d',
        cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.aging?.d31_60 || 0)}</span>,
      },
      {
        id: 'd90p',
        header: '90+d',
        cell: ({ row }) => <span className="tabular-nums text-rose-600">{formatCurrency(row.original.aging?.d90p || 0)}</span>,
      },
      {
        accessorKey: 'dueAmount',
        header: 'Total Due',
        cell: ({ getValue }) => <span className="font-extrabold text-rose-600 tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        id: 'actions',
        header: 'Action',
        cell: ({ row }) =>
          canCreate ? (
            <button
              type="button"
              onClick={() => {
                setSelected(row.original);
                setAmount(String(row.original.dueAmount || ''));
                setInvoiceId(row.original.openInvoices?.[0]?.id ? String(row.original.openInvoices[0].id) : '');
              }}
              className="h-7 cursor-pointer rounded-lg bg-[#3C9F89] px-3 text-[11px] font-bold text-white hover:bg-[#318572]"
            >
              Collect
            </button>
          ) : (
            <span className="text-[11px] text-[#9CA3AF]">View only</span>
          ),
      },
    ],
    [canCreate],
  );

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="Customer Receivables"
        subtitle="Track overdue customer balances across all stores with aging buckets and HQ payment collection."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-customer-receivables.csv',
            ['Customer', 'Mobile', 'Open Invoices', 'Oldest Days', '0-30d', '31-60d', '61-90d', '90+d', 'Total Due'],
            rows.map((r) => [r.name, r.mobile, r.openInvoiceCount, r.oldestAgeDays, r.aging?.d0_30, r.aging?.d31_60, r.aging?.d61_90, r.aging?.d90p, r.dueAmount]),
          );
          showToast('Customer receivables exported.');
        }}
      />

      <HqFilterBar
        branches={branches}
        branchId={branchId}
        onBranchChange={(v) => { setBranchId(v); setPage(1); }}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Customer name, mobile, GSTIN..."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <HqKpiCard label="Total Receivable" value={formatCurrency(summary.totalReceivable)} tone="rose" />
        <HqKpiCard label="0–30 Days" value={formatCurrency(summary.d0_30)} />
        <HqKpiCard label="31–60 Days" value={formatCurrency(summary.d31_60)} />
        <HqKpiCard label="61–90 Days" value={formatCurrency(summary.d61_90)} tone="amber" />
        <HqKpiCard label="90+ Days" value={formatCurrency(summary.d90p)} tone="rose" />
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
          emptyText="All customer accounts are settled — no outstanding receivables."
        />
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
          <form onSubmit={handleCollect} className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#1F2937]">Collect Payment</h2>
                <p className="text-xs text-[#6B7280]">{selected.name} • Due {formatCurrency(selected.dueAmount)}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="cursor-pointer rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {selected.openInvoices?.length > 0 && (
                <div>
                  <label className="mb-1 block font-bold text-[#374151]">Allocate to Invoice</label>
                  <select value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold">
                    <option value="">General Account Receipt</option>
                    {selected.openInvoices.map((inv: any) => (
                      <option key={inv.id} value={String(inv.id)}>
                        {inv.invoiceNo} — Due {formatCurrency(inv.dueAmount)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Amount Received *</label>
                <input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-bold tabular-nums focus:border-[#3C9F89] focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Payment Mode</label>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold">
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Reference / UTR No.</label>
                <input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Optional transaction ref" className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Notes</label>
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional remarks" className="w-full rounded-xl border border-[#D1D5DB] p-3 font-semibold" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3.5">
              <button type="button" onClick={() => setSelected(null)} className="h-9 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#374151]">Cancel</button>
              <button type="submit" disabled={saving} className="h-9 cursor-pointer rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white hover:bg-[#318572] disabled:opacity-50">
                {saving ? 'Saving...' : 'Record Receipt'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
