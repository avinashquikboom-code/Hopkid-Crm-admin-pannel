import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { RiAddLine, RiDeleteBinLine, RiEditLine, RiFileExcel2Line } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { DataTable } from '@/shared/components/data-table';
import { ConfirmDialog, PrimaryButton, StatusBadge } from '@/shared/components/ui';

interface ExpenseTypeRow {
  id: number;
  name: string;
  active: number | boolean;
}

const escapeCsv = (val: unknown) => {
  const s = val == null ? '' : String(val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const ExpenseTypesPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canCreate = hasPermission('masters', 'canCreate');
  const canEdit = hasPermission('masters', 'canEdit');
  const canDelete = hasPermission('masters', 'canDelete');

  const [items, setItems] = useState<ExpenseTypeRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseTypeRow | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        ...(search ? { search } : {}),
      });
      const res = await apiRequest<{ items?: ExpenseTypeRow[]; total?: number; totalPages?: number }>(
        `/masters/expense-types?${qs.toString()}`
      );
      const list = Array.isArray(res?.items) ? res.items : [];
      setItems(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? Math.ceil((res?.total || list.length) / pageSize))));
    } catch (err: any) {
      setError(err?.message || 'Failed to load expense types.');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/masters/expense-types/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Expense type deleted');
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete expense type', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const qs = new URLSearchParams({ page: '1', limit: '1000', ...(search ? { search } : {}) });
      const res = await apiRequest<{ items?: ExpenseTypeRow[] }>(`/masters/expense-types?${qs.toString()}`);
      const rows = Array.isArray(res?.items) ? res.items : [];
      if (!rows.length) {
        showToast('No expense types to export', 'error');
        return;
      }
      const csv = [
        ['Expense Type', 'Is Active'],
        ...rows.map((r) => [r.name, Number(r.active ?? 1) === 1 ? 'Yes' : 'No']),
      ]
        .map((row) => row.map(escapeCsv).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hopkid-expense-types-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${rows.length} expense type(s)`);
    } catch (err: any) {
      showToast(err?.message || 'Export failed', 'error');
    }
  };

  const columns = useMemo<ColumnDef<ExpenseTypeRow, any>[]>(
    () => [
      {
        id: 'actions',
        enableSorting: false,
        header: 'Action',
        meta: { align: 'center' },
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-1.5">
            {canEdit && (
              <button
                type="button"
                onClick={() => navigate(`/ExpenseType/EditExpenseType/${row.original.id}`)}
                title="Edit Expense Type"
                className="rounded-lg p-1.5 text-[#3C9F89] hover:bg-[#EAF6F2]"
              >
                <RiEditLine className="h-4 w-4" />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => setDeleteTarget(row.original)}
                title="Delete Expense Type"
                className="rounded-lg p-1.5 text-[#DC3545] hover:bg-rose-50"
              >
                <RiDeleteBinLine className="h-4 w-4" />
              </button>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Expense Type',
        cell: ({ getValue }) => <span className="font-bold text-[#30343B]">{String(getValue() || '—')}</span>,
      },
      {
        id: 'active',
        accessorFn: (r) => (Number(r.active ?? 1) === 1 ? 'Yes' : 'No'),
        header: 'Is Active',
        meta: { align: 'center' },
        cell: ({ row }) => {
          const isActive = Number(row.original.active ?? 1) === 1;
          return <StatusBadge tone={isActive ? 'success' : 'neutral'}>{isActive ? 'Yes' : 'No'}</StatusBadge>;
        },
      },
    ],
    [canEdit, canDelete, navigate]
  );

  return (
    <div className="min-w-0 space-y-4">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
        <Link to="/" className="hover:text-[#3C9F89]">
          Home
        </Link>
        <span>/</span>
        <span>Masters</span>
        <span>/</span>
        <span className="font-bold text-[#3C9F89]">Expense Type</span>
      </nav>

      {/* Main White Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-xl font-bold tracking-tight text-[#30343B]">Expense Type List</h1>
          <div className="flex flex-wrap items-center gap-2">
            <PrimaryButton variant="export" onClick={handleExportCsv}>
              <RiFileExcel2Line className="h-4 w-4" />
              Export Excel
            </PrimaryButton>
            {canCreate && (
              <PrimaryButton onClick={() => navigate('/ExpenseType/AddExpenseType')}>
                <RiAddLine className="h-4 w-4" />
                Add Expense Type
              </PrimaryButton>
            )}
          </div>
        </div>

        <DataTable
          data={items}
          columns={columns}
          getRowId={(r) => String(r.id)}
          loading={loading}
          error={error}
          onRetry={load}
          emptyText="No expense types found."
          minWidthClass="min-w-[520px]"
          search={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Search expense type..."
          pageSize={pageSize}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
          manualPagination
          showPagination
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={setPage}
        />
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense Type"
        message={`Are you sure you want to delete "${deleteTarget?.name || ''}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};
