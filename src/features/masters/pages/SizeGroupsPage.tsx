import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import * as XLSX from 'xlsx';
import { RiAddLine, RiDeleteBinLine, RiEditLine, RiFileExcel2Line } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { DataTable } from '@/shared/components/data-table';
import { ConfirmDialog, PrimaryButton, StatusBadge } from '@/shared/components/ui';

export interface SizeGroupRow {
  id: number;
  name: string;
  groupName: string;
  sizeIds: number[];
  sizes: { id: number; name: string; code: string | null }[];
  createdBy: string;
  createdAt: string;
  active: number;
  isActive: boolean;
}

const formatDate = (iso: string | undefined | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const SizeGroupsPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canCreate = hasPermission('inventory', 'canCreate') || hasPermission('masters', 'canCreate');
  const canEdit = hasPermission('inventory', 'canEdit') || hasPermission('masters', 'canEdit');
  const canDelete = hasPermission('inventory', 'canDelete') || hasPermission('masters', 'canDelete');

  const [items, setItems] = useState<SizeGroupRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SizeGroupRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(pageSize), ...(search ? { search } : {}), ...(statusFilter !== '' ? { isActive: statusFilter } : {}) });
      const res = await apiRequest<{ items?: SizeGroupRow[]; total?: number; totalPages?: number }>(`/masters/size-groups?${qs.toString()}`);
      const list = Array.isArray(res?.items) ? res.items : [];
      setItems(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? Math.ceil((res?.total || list.length) / pageSize))));
    } catch (err: any) {
      setError(err?.message || 'Failed to load size groups.');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusFilter]);

  useEffect(() => { void load(); }, [load]);

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await apiRequest(`/masters/size-groups/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Size Group deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete size group.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      const qs = new URLSearchParams({ ...(search ? { search } : {}), ...(statusFilter !== '' ? { isActive: statusFilter } : {}) });
      const res = await apiRequest<{ items?: SizeGroupRow[] }>(`/masters/size-groups/export?${qs.toString()}`);
      const rows = Array.isArray(res?.items) ? res.items : [];
      if (!rows.length) { showToast('No size groups to export.', 'error'); return; }
      const ws = XLSX.utils.json_to_sheet(rows.map((r) => ({
        'Size Group Name': r.groupName || r.name,
        'Associated Sizes': (r.sizes || []).map((s) => s.name).join(', ') || '—',
        'Created By': r.createdBy || 'System',
        'Created On': formatDate(r.createdAt),
        'Is Active': r.isActive ? 'Active' : 'Inactive',
      })));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Size Groups');
      XLSX.writeFile(wb, `hopkid-size-groups-${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast(`Exported ${rows.length} size group(s) to Excel.`);
    } catch (err: any) {
      showToast(err?.message || 'Excel export failed.', 'error');
    }
  };

  const columns = useMemo<ColumnDef<SizeGroupRow, any>[]>(() => [
    {
      id: 'actions',
      enableSorting: false,
      header: 'Action',
      meta: { align: 'center' },
      cell: ({ row }) => (
        <div className="flex items-center justify-center gap-1.5">
          {canEdit && (
            <button type="button" onClick={() => navigate(`/inventory/size-groups/edit/${row.original.id}`)} title="Edit Size Group" aria-label="Edit Size Group" className="cursor-pointer rounded-lg p-1.5 text-[#3C9F89] transition hover:bg-[#EAF6F2]">
              <RiEditLine className="h-4 w-4" />
            </button>
          )}
          {canDelete && (
            <button type="button" onClick={() => setDeleteTarget(row.original)} title="Delete Size Group" aria-label="Delete Size Group" className="cursor-pointer rounded-lg p-1.5 text-[#DC3545] transition hover:bg-rose-50">
              <RiDeleteBinLine className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
    { accessorKey: 'groupName', header: 'Size Group Name', cell: ({ row }) => <span className="font-semibold text-[#1F2937]">{row.original.groupName || row.original.name}</span> },
    {
      id: 'sizes',
      header: 'Associated Sizes',
      cell: ({ row }) => {
        const list = row.original.sizes || [];
        if (!list.length) return <span className="text-xs text-[#9CA3AF]">—</span>;
        return (
          <div className="flex flex-wrap gap-1">
            {list.map((s) => (
              <span key={s.id} className="inline-flex items-center rounded-md border border-[#3C9F89]/25 bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold text-[#057A70]">
                {s.name}
              </span>
            ))}
          </div>
        );
      },
    },
    { accessorKey: 'createdBy', header: 'Created By', cell: ({ getValue }) => <span className="text-[#4B5563]">{String(getValue() || 'System')}</span> },
    { accessorKey: 'createdAt', header: 'Created On', cell: ({ getValue }) => <span className="tabular-nums text-[#4B5563]">{formatDate(String(getValue() || ''))}</span> },
    {
      accessorKey: 'isActive',
      header: 'Is Active',
      meta: { align: 'center' },
      cell: ({ row }) => {
        const isAct = row.original.isActive ?? Number(row.original.active) === 1;
        return <StatusBadge tone={isAct ? 'success' : 'neutral'}>{isAct ? 'Active' : 'Inactive'}</StatusBadge>;
      },
    },
  ], [canEdit, canDelete, navigate]);

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-[#3C9F89] sm:text-xl">Size Group List</h1>
          <p className="mt-0.5 text-xs font-medium text-[#6B7280]">Group Size Master records for age-based and apparel sizing.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleExportExcel()} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#3C9F89]/35 bg-white px-3.5 text-xs font-bold text-[#057A70] transition hover:bg-[#EAF6F2]">
            <RiFileExcel2Line className="h-4 w-4" />
            Export Excel
          </button>
          {canCreate && (
            <PrimaryButton onClick={() => navigate('/inventory/size-groups/add')}>
              <RiAddLine className="h-4 w-4" />
              Add Size Group
            </PrimaryButton>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#4B5563]">
            <span>Show</span>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="h-8 rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89]">
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span>entries</span>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="h-8 rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 text-xs font-semibold outline-none focus:border-[#3C9F89] sm:ml-2">
              <option value="">All Status</option>
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </select>
          </div>
          <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by group name..." className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white sm:w-64" />
        </div>

        <DataTable data={items} columns={columns} loading={loading} error={error} onRetry={() => void load()} manualPagination page={page} total={total} totalPages={totalPages} pageSize={pageSize} onPageChange={setPage} emptyText="No size groups found." />
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Size Group"
        message={deleteTarget ? `Are you sure you want to delete "${deleteTarget.groupName || deleteTarget.name}"?` : ''}
        confirmLabel={deleting ? 'Deleting...' : 'Delete'}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
