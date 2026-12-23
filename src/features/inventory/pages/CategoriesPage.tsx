import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftDoubleLine,
  RiArrowLeftSLine,
  RiArrowRightDoubleLine,
  RiArrowRightSLine,
  RiDeleteBinLine,
  RiEditLine,
  RiErrorWarningLine,
  RiFileExcel2Line,
  RiSearchLine,
} from '@remixicon/react';
import { categoriesApi, type CategoryRecord } from '@/features/masters/api';
import { useToast } from '@/shared/context/ToastContext';

const formatDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const CategoriesPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const [items, setItems] = useState<CategoryRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await categoriesApi.list({ page, limit, search, sortBy: 'id', sortOrder: 'desc' });
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      setError(err?.message || 'Failed to load categories.');
      showToast(err?.message || 'Failed to load categories', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, showToast]);

  useEffect(() => {
    load();
  }, [load, (location.state as { refreshAt?: number } | null)?.refreshAt]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await categoriesApi.exportCsv({ search });
      showToast('Categories exported successfully');
    } catch (err: any) {
      showToast(err?.message || 'Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (cat: CategoryRecord) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await categoriesApi.remove(cat.id);
      showToast('Category deleted successfully');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Cannot delete category', 'error');
    }
  };

  const startRow = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRow = Math.min(page * limit, total);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#E91E63]">Category List</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Manage product categories, default commissions and active status
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3.5 text-xs font-bold text-[#057A70] shadow-sm hover:bg-[#EBF7F4] disabled:opacity-60"
          >
            <RiFileExcel2Line className="h-4 w-4" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/Category/CategoryAdd')}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70]"
          >
            <RiAddLine className="h-4 w-4" />
            Add Category
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table Card */}
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBEB] px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#545454]">
            <span>Show</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-[#EBEBEB] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-[#242424] outline-none focus:border-[#3C9F89]"
            >
              {[10, 25, 50, 100].map((sz) => (
                <option key={sz} value={sz}>{sz}</option>
              ))}
            </select>
            <span>entries</span>
          </div>
          <div className="relative w-full max-w-xs">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search category name..."
              className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase tracking-wide text-[#545454]">
              <tr>
                <th className="w-28 px-4 py-3 text-center">Actions</th>
                <th className="px-4 py-3">Category Name</th>
                <th className="px-4 py-3 text-center">Commission</th>
                <th className="px-4 py-3">Created By</th>
                <th className="px-4 py-3">Created On</th>
                <th className="px-4 py-3 text-center">Is Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={6} className="px-4 py-3.5">
                      <div className="h-4 rounded bg-[#F1F5F9]" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                    No categories found.
                  </td>
                </tr>
              ) : (
                items.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/Category/CategoryUpdate?id=${cat.id}`)}
                          title="Edit Category"
                          className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4]"
                        >
                          <RiEditLine className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cat)}
                          title="Delete Category"
                          className="rounded-lg p-1.5 text-[#A7144C] hover:bg-[#FFF2F6]"
                        >
                          <RiDeleteBinLine className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-bold text-[#242424]">{cat.name}</td>
                    <td className="px-4 py-2.5 text-center font-extrabold text-[#057A70]">
                      {Number(cat.commission || 0)}%
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#545454]">{cat.createdBy || 'Admin'}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#545454]">{formatDate(cat.createdAt)}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          cat.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {cat.isActive ? 'Yes' : 'No'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBEB] bg-[#F8FAFC] px-4 py-3 text-xs">
          <div className="font-semibold text-[#545454]">
            Showing <strong className="text-[#242424]">{startRow}</strong> to{' '}
            <strong className="text-[#242424]">{endRow}</strong> of{' '}
            <strong className="text-[#242424]">{total}</strong> entries
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(1)}
              title="First Page"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              <RiArrowLeftDoubleLine className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              title="Previous Page"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              <RiArrowLeftSLine className="h-4 w-4" />
            </button>
            <span className="px-2.5 font-bold text-[#242424]">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              title="Next Page"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              <RiArrowRightSLine className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(totalPages)}
              title="Last Page"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              <RiArrowRightDoubleLine className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
