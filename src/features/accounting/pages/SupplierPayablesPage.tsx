import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { RiCloseLine } from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader } from '../components/AccountingShared';

export const SupplierPayablesPage: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('accounting', 'canCreate');

  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState({ count: 0, totalPayable: 0 });
  const [totalPages, setTotalPages] = useState(1);

  const [selected, setSelected] = useState<any | null>(null);
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('BANK_TRANSFER');
  const [purchaseId, setPurchaseId] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [br, res] = await Promise.all([
        accountingApi.branches(),
        accountingApi.payables({ branchId, search, page, limit: 25 }),
      ]);
      setBranches(br.branches || []);
      setRows(res.items || []);
      setSummary(res.summary);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load supplier payables.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, search, page]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || saving) return;
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      showToast('Enter a valid positive amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      await accountingApi.paySupplier({
        supplierId: selected.supplierId,
        purchaseId: purchaseId ? Number(purchaseId) : null,
        amount: amt,
        paymentMode,
        referenceNo: referenceNo || undefined,
        notes: notes || undefined,
        branchId: branchId ? Number(branchId) : null,
      });
      showToast(`Paid ${formatCurrency(amt)} to ${selected.name}`);
      setSelected(null);
      setAmount('');
      setPurchaseId('');
      setReferenceNo('');
      setNotes('');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to record supplier payment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'name', header: 'Supplier' },
      { accessorKey: 'companyName', header: 'Company' },
      { accessorKey: 'phone', header: 'Phone' },
      { accessorKey: 'gstin', header: 'GSTIN' },
      { accessorKey: 'openBillCount', header: 'Open Bills' },
      {
        accessorKey: 'totalPurchased',
        header: 'Total Purchased',
        cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
      },
      {
        accessorKey: 'payableAmount',
        header: 'Payable Balance',
        cell: ({ getValue }) => <span className="font-extrabold text-amber-700 tabular-nums">{formatCurrency(Number(getValue() || 0))}</span>,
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
                setAmount(String(row.original.payableAmount || ''));
                setPurchaseId(row.original.openBills?.[0]?.id ? String(row.original.openBills[0].id) : '');
              }}
              className="h-7 cursor-pointer rounded-lg bg-[#3C9F89] px-3 text-[11px] font-bold text-white hover:bg-[#318572]"
            >
              Pay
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
        title="Supplier Payables"
        subtitle="Manage outstanding vendor balances and record HQ supplier settlements."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-supplier-payables.csv',
            ['Supplier', 'Company', 'Phone', 'GSTIN', 'Open Bills', 'Total Purchased', 'Payable Balance'],
            rows.map((r) => [r.name, r.companyName, r.phone, r.gstin, r.openBillCount, r.totalPurchased, r.payableAmount]),
          );
          showToast('Supplier payables exported.');
        }}
      />

      <HqFilterBar
        branches={branches}
        branchId={branchId}
        onBranchChange={(v) => { setBranchId(v); setPage(1); }}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Supplier name, company, phone, GSTIN..."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <HqKpiCard label="Suppliers with Dues" value={String(summary.count)} />
        <HqKpiCard label="Total Supplier Payables" value={formatCurrency(summary.totalPayable)} tone="amber" />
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
          emptyText="No outstanding supplier payables."
        />
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
          <form onSubmit={handlePay} className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#1F2937]">Pay Supplier</h2>
                <p className="text-xs text-[#6B7280]">{selected.name} • Payable {formatCurrency(selected.payableAmount)}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="cursor-pointer rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {selected.openBills?.length > 0 && (
                <div>
                  <label className="mb-1 block font-bold text-[#374151]">Allocate to Bill</label>
                  <select value={purchaseId} onChange={(e) => setPurchaseId(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold">
                    <option value="">General Vendor Payout</option>
                    {selected.openBills.map((b: any) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.billNo} — Due {formatCurrency(b.dueAmount)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Payment Amount *</label>
                <input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-bold tabular-nums focus:border-[#3C9F89] focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Payment Mode</label>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold">
                  <option value="BANK_TRANSFER">Bank Transfer / NEFT / RTGS</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#374151]">UTR / Reference No.</label>
                <input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Bank reference number" className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Notes</label>
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional remarks" className="w-full rounded-xl border border-[#D1D5DB] p-3 font-semibold" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3.5">
              <button type="button" onClick={() => setSelected(null)} className="h-9 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#374151]">Cancel</button>
              <button type="submit" disabled={saving} className="h-9 cursor-pointer rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white hover:bg-[#318572] disabled:opacity-50">
                {saving ? 'Saving...' : 'Record Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
