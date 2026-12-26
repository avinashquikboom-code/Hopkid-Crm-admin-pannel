import React, { useEffect, useState } from 'react';
import {
  RiAddLine,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeLine,
  RiSearchLine,
} from '@/shared/components/FaIcons';
import { RiFileExcel2Line } from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { z } from 'zod';
import { listOf } from '@/schemas';
import { http } from '@/shared/api/request';

export interface FieldDef {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'date' | 'select' | 'textarea' | 'color' | 'checkbox';
  required?: boolean;
  options?: Array<{ label: string; value: string | number }>;
  defaultValue?: any;
}

export interface ColumnDef {
  key: string;
  label: string;
  render?: (row: any) => React.ReactNode;
}

interface CrudModulePageProps {
  title: string;
  subtitle: string;
  endpoint: string;
  /** Normalises each row. Defaults to the row as returned by the API. */
  schema?: z.ZodType;
  permissionModule: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  hasActiveFilter?: boolean;
  hideAddButton?: boolean;
  extraActions?: (row: any, reload: () => void) => React.ReactNode;
}

export const CrudModulePage: React.FC<CrudModulePageProps> = ({
  title,
  subtitle,
  endpoint,
  schema = z.any(),
  permissionModule,
  columns,
  fields,
  hasActiveFilter = true,
  hideAddButton = false,
  extraActions,
}) => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null);
  const [selectedRow, setSelectedRow] = useState<any>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const canCreate = hasPermission(permissionModule, 'canCreate');
  const canEdit = hasPermission(permissionModule, 'canEdit');
  const canDelete = hasPermission(permissionModule, 'canDelete');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await http.get(endpoint, listOf(schema), {
        page,
        pageSize: 15,
        search: search.trim(),
        active: activeFilter,
      });
      setItems(res.items);
      setTotal(res.total ?? res.items.length);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      setError(err?.message || 'Failed to load records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [endpoint, page, search, activeFilter]);

  const openCreate = () => {
    const initial: Record<string, any> = { active: 1 };
    for (const f of fields) {
      initial[f.key] = f.defaultValue ?? (f.type === 'number' ? 0 : f.type === 'checkbox' ? 1 : '');
    }
    setFormData(initial);
    setSelectedRow(null);
    setModalMode('create');
  };

  const openEdit = (row: any) => {
    setFormData({ ...row });
    setSelectedRow(row);
    setModalMode('edit');
  };

  const openView = (row: any) => {
    setSelectedRow(row);
    setModalMode('view');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const f of fields) {
      if (f.required && (formData[f.key] === undefined || String(formData[f.key]).trim() === '')) {
        showToast(`${f.label} is required`, 'error');
        return;
      }
    }
    setSaving(true);
    try {
      if (modalMode === 'create') {
        await http.post(endpoint, formData);
        showToast(`${title} created successfully`);
      } else if (modalMode === 'edit' && selectedRow) {
        await http.put(`${endpoint}/${selectedRow.id}`, formData);
        showToast(`${title} updated successfully`);
      }
      setModalMode(null);
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (row: any) => {
    if (!canEdit) return;
    try {
      await http.patch(`${endpoint}/${row.id}/status`, { active: row.active ? 0 : 1 });
      showToast('Status updated');
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update status', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await http.delete(`${endpoint}/${deleteTarget.id}`);
      showToast('Record deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete record', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#E43D78]">{title}</h1>
          <p className="text-xs font-medium text-[#6B7280]">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => {
              const csvCell = (val: any) => {
                const s = val === null || val === undefined ? '' : String(val);
                return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
              };
              const header = [...columns.map((c) => c.label), 'Status'];
              const lines = [header.map(csvCell).join(',')];
              for (const row of items) {
                lines.push([...columns.map((c) => row[c.key] ?? ''), Number(row.active) === 1 ? 'Active' : 'Inactive'].map(csvCell).join(','));
              }
              const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `hopkid-${title.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
            }}
            className="flex items-center gap-1.5 rounded-[10px] border border-[#3C9F89] bg-white px-3.5 py-2 text-xs font-bold text-[#278B77] hover:bg-[#EBF7F4] disabled:opacity-50 cursor-pointer"
          >
            <RiFileExcel2Line className="h-4 w-4" />
            Export Excel
          </button>
          {canCreate && !hideAddButton && (
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-1.5 rounded-[10px] bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#278B77] transition-colors cursor-pointer"
            >
              <RiAddLine className="h-4 w-4" />
              Add {title}
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-sm">
        <div className="relative flex-1 w-full min-w-0 sm:min-w-[220px] max-w-sm">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder={`Search ${title.toLowerCase()}...`}
            className="w-full rounded-[10px] border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-xs font-semibold text-[#30343B] placeholder:text-[#6B7280] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15 focus:outline-none"
          />
        </div>
        {hasActiveFilter && (
          <select
            value={activeFilter}
            onChange={(e) => {
              setPage(1);
              setActiveFilter(e.target.value);
            }}
            className="rounded-[10px] border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-bold text-[#30343B] outline-none focus:border-[#3C9F89]"
          >
            <option value="">All Status</option>
            <option value="1">Active Only</option>
            <option value="0">Inactive Only</option>
          </select>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-[#DB1215]">
          {error}
        </div>
      )}

      {/* Data Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#FFF8F2] text-[11px] font-extrabold uppercase tracking-wide text-[#E43D78]">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className="whitespace-nowrap px-4 py-3 font-extrabold">
                    {c.label}
                  </th>
                ))}
                {hasActiveFilter && <th className="px-4 py-3 font-extrabold">Status</th>}
                <th className="px-4 py-3 text-right font-extrabold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {loading ? (
                <tr>
                  <td colSpan={columns.length + 2} className="px-4 py-8 text-center text-[#6B7280]">
                    Loading...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 2} className="px-4 py-10 text-center text-[#6B7280]">
                    No records found. Click &ldquo;Add {title}&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="bg-white transition even:bg-[#FAFAFA] hover:bg-[#F5FAF8]">
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3 font-semibold text-[#30343B]">
                        {c.render ? c.render(row) : String(row[c.key] ?? '—')}
                      </td>
                    ))}
                    {hasActiveFilter && (
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(row)}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold cursor-pointer ${
                            row.active
                              ? 'bg-[#EBF7F4] text-[#159B72]'
                              : 'bg-rose-50 text-[#DC3545]'
                          }`}
                        >
                          {row.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {extraActions && extraActions(row, loadData)}
                        <button
                          type="button"
                          onClick={() => openView(row)}
                          className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#EBF7F4] hover:text-[#278B77]"
                          title="View Details"
                        >
                          <RiEyeLine className="h-4 w-4" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#EBF7F4] hover:text-[#3C9F89]"
                            title="Edit"
                          >
                            <RiEditLine className="h-4 w-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
                            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-rose-50 hover:text-[#DC3545]"
                            title="Delete"
                          >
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

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 text-xs font-semibold text-[#6B7280]">
          <span>
            Showing {items.length} of {total} records
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 font-bold text-[#30343B] disabled:opacity-40 hover:bg-[#F7F7F7]"
            >
              Prev
            </button>
            <span className="rounded-lg bg-[#3C9F89] px-2.5 py-1 font-extrabold text-white">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 font-bold text-[#30343B] disabled:opacity-40 hover:bg-[#F7F7F7]"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit / View Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#242424]">
              {modalMode === 'create' ? `Add ${title}` : modalMode === 'edit' ? `Edit ${title}` : `${title} Details`}
            </h2>

            {modalMode === 'view' && selectedRow ? (
              <div className="mt-4 space-y-2.5 text-xs">
                {fields.map((f) => (
                  <div key={f.key} className="flex justify-between border-b border-[#EBEBEB] pb-2">
                    <span className="font-bold text-[#545454]">{f.label}</span>
                    <span className="font-extrabold text-[#242424]">{String(selectedRow[f.key] ?? '—')}</span>
                  </div>
                ))}
                <div className="pt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {fields.map((f) => (
                    <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                      <label className="mb-1 block text-xs font-bold text-[#242424]">
                        {f.label} {f.required && <span className="text-[#DB1215]">*</span>}
                      </label>
                      {f.type === 'select' ? (
                        <select
                          value={formData[f.key] ?? ''}
                          onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}
                          className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold text-[#242424] focus:border-[#3BA38B] focus:bg-white focus:outline-none"
                        >
                          <option value="">Select...</option>
                          {f.options?.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      ) : f.type === 'textarea' ? (
                        <textarea
                          rows={2}
                          value={formData[f.key] ?? ''}
                          onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}
                          className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold text-[#242424] focus:border-[#3BA38B] focus:bg-white focus:outline-none"
                        />
                      ) : (
                        <input
                          type={f.type || 'text'}
                          step={f.type === 'number' ? 'any' : undefined}
                          value={formData[f.key] ?? ''}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold text-[#242424] focus:border-[#3BA38B] focus:bg-white focus:outline-none"
                        />
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8F8F8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-[#242424]">Confirm Delete</h3>
            <p className="mt-2 text-xs font-semibold text-[#545454]">
              Are you sure you want to delete this record? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#545454]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="rounded-xl bg-[#DB1215] px-4 py-2 text-xs font-extrabold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
