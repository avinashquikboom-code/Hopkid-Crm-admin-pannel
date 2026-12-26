import React, { useCallback, useEffect, useState } from 'react';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiDeleteBinLine,
  RiEditLine,
  RiFileExcel2Line,
  RiRefreshLine,
  RiSaveLine,
} from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { mastersApi } from '@/features/masters/api';
import { paymentsApi } from '@/features/payments/api';
import { ConfirmDialog, Pagination, PrimaryButton, TableToolbar } from '@/shared/components/ui';
import type { MasterRecord } from '@/schemas';

const INPUT_CLS =
  'h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#30343B] outline-none transition focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15';
const LABEL_CLS = 'mb-1.5 block text-xs font-bold text-[#30343B]';

const escapeCsv = (val: unknown) => {
  const s = val == null ? '' : String(val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const ExpensesPage: React.FC<{ initialFormOpen?: boolean }> = ({ initialFormOpen = false }) => {
  const { activeBranchId, financialYear, hasPermission } = useAuth();
  const { showToast } = useToast();
  const canCreate = hasPermission('payments', 'canCreate');
  const canEdit = hasPermission('payments', 'canEdit');
  const canDelete = hasPermission('payments', 'canDelete');

  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [types, setTypes] = useState<MasterRecord[]>([]);
  const [banks, setBanks] = useState<MasterRecord[]>([]);

  const [formOpen, setFormOpen] = useState(initialFormOpen);
  const [editingRow, setEditingRow] = useState<Record<string, any> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, any> | null>(null);
  const [saving, setSaving] = useState(false);

  const [expenseTypeId, setExpenseTypeId] = useState(0);
  const [bankId, setBankId] = useState(0);
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState<string>('');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await paymentsApi.listExpensesPage({
        page,
        limit: pageSize,
        search,
        branchId: activeBranchId,
      });
      setItems(Array.isArray(res?.items) ? res.items : []);
      setTotal(Number(res?.total ?? 0));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load expenses', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, activeBranchId, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    Promise.all([mastersApi.list('expense-types'), mastersApi.list('banks')])
      .then(([expenseTypes, bankList]) => {
        setTypes(expenseTypes);
        setBanks(bankList);
        if (expenseTypes[0] && !expenseTypeId) setExpenseTypeId(expenseTypes[0].id);
        if (bankList[0] && !bankId) setBankId(bankList[0].id);
      })
      .catch(() => {});
  }, []);

  const resetForm = () => {
    setEditingRow(null);
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setAmount('');
    setNotes('');
  };

  const openEdit = (row: Record<string, any>) => {
    setEditingRow(row);
    const matched = types.find((t) => t.name === row.expense_type || t.name === row.expense_type_name);
    if (matched) setExpenseTypeId(matched.id);
    setBankId(row.bank_id || 0);
    setExpenseDate(String(row.expense_date || new Date().toISOString().slice(0, 10)).slice(0, 10));
    setAmount(String(row.amount ?? ''));
    setNotes(String(row.notes || ''));
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const amt = Number(amount);
    if (!expenseTypeId || !Number.isFinite(amt) || amt <= 0) {
      showToast('Select expense type and enter a positive amount', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        expense_type_id: expenseTypeId,
        bank_id: bankId || null,
        branch_id: activeBranchId || null,
        financial_year: financialYear,
        expense_date: expenseDate,
        amount: amt,
        notes: notes.trim() || null,
      };
      if (editingRow) {
        await paymentsApi.updateExpense(editingRow.id, payload);
        showToast('Expense updated');
      } else {
        await paymentsApi.createExpense(payload);
        showToast('Expense saved');
      }
      setFormOpen(false);
      resetForm();
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save expense', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await paymentsApi.removeExpense(deleteTarget.id);
      showToast('Expense deleted');
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete expense', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await paymentsApi.listExpensesPage({ page: 1, limit: 1000, search, branchId: activeBranchId });
      const rows = res?.items || [];
      if (!rows.length) {
        showToast('No expenses to export', 'error');
        return;
      }
      const headers = ['Branch', 'Expense Type', 'Expense Date', 'Amount', 'Remarks'];
      const lines = rows.map((r) => [
        r.branch_name || '',
        r.expense_type_name || r.expense_type || '',
        r.expense_date || '',
        Number(r.amount || 0).toFixed(2),
        r.notes || '',
      ]);
      const csv = [headers, ...lines].map((row) => row.map(escapeCsv).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hopkid-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${rows.length} expense(s)`);
    } catch (err: any) {
      showToast(err?.message || 'Export failed', 'error');
    }
  };

  if (formOpen) {
    return (
      <form onSubmit={handleSubmit} className="min-w-0 space-y-5 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-brand text-xl font-extrabold text-[#D94378]">
              {editingRow ? 'Edit Expense' : 'Add New Expense'}
            </h1>
            <p className="text-xs font-medium text-[#6B7280]">Track store rent, utilities, packaging, and operational costs</p>
          </div>
          <PrimaryButton variant="cancel" onClick={() => { setFormOpen(false); resetForm(); }}>
            <RiArrowLeftLine className="h-4 w-4" /> Back to List
          </PrimaryButton>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={LABEL_CLS}>
                Expense Type <span className="text-[#DC3545]">*</span>
              </label>
              <select required value={expenseTypeId} onChange={(e) => setExpenseTypeId(Number(e.target.value))} className={INPUT_CLS}>
                <option value={0}>Select Expense Type</option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>
                Amount (₹) <span className="text-[#DC3545]">*</span>
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>
                Expense Date <span className="text-[#DC3545]">*</span>
              </label>
              <input type="date" required value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Bank / Account</label>
              <select value={bankId} onChange={(e) => setBankId(Number(e.target.value))} className={INPUT_CLS}>
                <option value={0}>Cash Drawer</option>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={LABEL_CLS}>Remarks</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional remarks..."
                className="w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#30343B] outline-none focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3.5">
            <PrimaryButton variant="cancel" onClick={() => { setFormOpen(false); resetForm(); }}>
              Cancel
            </PrimaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
              {saving ? 'Saving...' : 'Save Expense'}
            </PrimaryButton>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-brand text-xl font-extrabold text-[#D94378]">Expense List</h1>
          <div className="flex flex-wrap items-center gap-2">
            <PrimaryButton variant="export" onClick={handleExportCsv}>
              <RiFileExcel2Line className="h-4 w-4" /> Export Excel
            </PrimaryButton>
            {canCreate && (
              <PrimaryButton onClick={() => { resetForm(); setFormOpen(true); }}>
                <RiAddLine className="h-4 w-4" /> Add Expense
              </PrimaryButton>
            )}
          </div>
        </div>

        <TableToolbar
          pageSize={pageSize}
          onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
          search={search}
          onSearchChange={(v) => { setSearch(v); setPage(1); }}
          searchPlaceholder="Search expenses..."
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-y border-[#E5E7EB] bg-[#FFF0CC] text-[11px] font-extrabold uppercase tracking-wide text-[#D94378]">
              <tr>
                <th className="px-4 py-3">BRANCH</th>
                <th className="px-4 py-3">EXPENSE TYPE</th>
                <th className="px-4 py-3">EXPENSE DATE</th>
                <th className="px-4 py-3 text-right">AMOUNT</th>
                <th className="px-4 py-3 text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center font-semibold text-[#6B7280]">Loading...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center font-semibold text-[#6B7280]">No data found</td>
                </tr>
              ) : (
                items.map((e) => (
                  <tr key={e.id} className="bg-white transition even:bg-[#FAFAFA] hover:bg-[#F5FAF8]">
                    <td className="px-4 py-3 font-medium text-[#30343B]">{e.branch_name || '—'}</td>
                    <td className="px-4 py-3 font-bold text-[#30343B]">{e.expense_type_name || e.expense_type}</td>
                    <td className="px-4 py-3">{e.expense_date}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-[#DC3545]">{formatCurrency(e.amount)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        {canEdit && (
                          <button type="button" onClick={() => openEdit(e)} title="Edit" className="rounded-lg p-1.5 text-[#3C9F89] hover:bg-[#EBF7F4]">
                            <RiEditLine className="h-4 w-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" onClick={() => setDeleteTarget(e)} title="Delete" className="rounded-lg p-1.5 text-[#DC3545] hover:bg-rose-50">
                            <RiDeleteBinLine className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense"
        message={`Are you sure you want to delete expense ${deleteTarget?.expense_no || ''}?`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};
