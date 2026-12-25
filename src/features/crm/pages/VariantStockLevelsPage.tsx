import React, { useCallback, useEffect, useState } from 'react';
import {
  RiDownload2Line,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiStackLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';
import { mastersApi } from '@/features/masters/api';
import type { MasterRecord } from '@/schemas';

interface ConfigRow {
  variant_id: number;
  product_id: number;
  department_name: string;
  category_name: string;
  sub_category_name: string;
  brand_name: string;
  design_no: string;
  barcode: string;
  product_name: string;
  item_code: string;
  variant_label: string;
  is_manage: boolean;
  min_level: number;
  max_level: number;
}

export const VariantStockLevelsPage: React.FC = () => {
  const { branches } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'LIST' | 'ADD'>('LIST');

  // Master dropdowns
  const [departments, setDepartments] = useState<MasterRecord[]>([]);
  const [categories, setCategories] = useState<MasterRecord[]>([]);
  const [subCategories, setSubCategories] = useState<MasterRecord[]>([]);
  const [brands, setBrands] = useState<MasterRecord[]>([]);

  // Shared filters
  const [branchId, setBranchId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [patternCode, setPatternCode] = useState('');
  const [search, setSearch] = useState('');

  // List tab state
  const [listRows, setListRows] = useState<any[]>([]);
  const [listTotal, setListTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [listLoading, setListLoading] = useState(false);

  // Add/Edit tab state
  const [configRows, setConfigRows] = useState<ConfigRow[]>([]);
  const [configLoading, setConfigLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [setAllMin, setSetAllMin] = useState('');
  const [setAllMax, setSetAllMax] = useState('');

  useEffect(() => {
    Promise.allSettled([
      mastersApi.list('departments'),
      mastersApi.list('categories'),
      mastersApi.list('sub-categories'),
      mastersApi.list('brands'),
    ]).then(([d, c, sc, b]) => {
      if (d.status === 'fulfilled') setDepartments(d.value || []);
      if (c.status === 'fulfilled') setCategories(c.value || []);
      if (sc.status === 'fulfilled') setSubCategories(sc.value || []);
      if (b.status === 'fulfilled') setBrands(b.value || []);
    });
  }, []);

  const loadList = useCallback(async () => {
    setListLoading(true);
    try {
      const res = await inventoryApi.listStockLevels({
        branchId: branchId || undefined,
        categoryId: categoryId || undefined,
        subCategoryId: subCategoryId || undefined,
        brandId: brandId || undefined,
        patternCode: patternCode.trim() || undefined,
        search: search.trim() || undefined,
        page,
        limit,
      });
      setListRows(res.items || []);
      setListTotal(Number(res.total || 0));
      setTotalPages(Number(res.totalPages || 1));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load stock levels', 'error');
    } finally {
      setListLoading(false);
    }
  }, [branchId, categoryId, subCategoryId, brandId, patternCode, search, page, limit, showToast]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const handleReset = () => {
    setBranchId('');
    setDepartmentId('');
    setCategoryId('');
    setSubCategoryId('');
    setBrandId('');
    setPatternCode('');
    setSearch('');
    setPage(1);
  };

  const handleSearchNew = async () => {
    if (!branchId) {
      showToast('Select a Branch first.', 'error');
      return;
    }
    setConfigLoading(true);
    try {
      const res = await inventoryApi.searchNewStockLevels({
        branchId,
        categoryId: categoryId || undefined,
        subCategoryId: subCategoryId || undefined,
        brandId: brandId || undefined,
        patternCode: patternCode.trim() || undefined,
      });
      setConfigRows(res.items || []);
      if ((res.items || []).length === 0) showToast('No new unconfigured products found for this branch.', 'error');
    } catch (err: any) {
      showToast(err?.message || 'Failed to search new variants', 'error');
    } finally {
      setConfigLoading(false);
    }
  };

  const handleLoadRecords = async () => {
    if (!branchId) {
      showToast('Select a Branch first.', 'error');
      return;
    }
    setConfigLoading(true);
    try {
      const res = await inventoryApi.loadStockLevelRecords({
        branchId,
        categoryId: categoryId || undefined,
        subCategoryId: subCategoryId || undefined,
        brandId: brandId || undefined,
        patternCode: patternCode.trim() || undefined,
      });
      setConfigRows(res.items || []);
      if ((res.items || []).length === 0) showToast('No saved stock level records found for this branch.', 'error');
    } catch (err: any) {
      showToast(err?.message || 'Failed to load existing records', 'error');
    } finally {
      setConfigLoading(false);
    }
  };

  const applySetAllMin = () => {
    const val = Math.max(0, Math.floor(Number(setAllMin) || 0));
    setConfigRows((prev) => prev.map((r) => ({ ...r, min_level: val })));
    showToast(`Applied Min Level ${val} to all displayed rows`);
  };

  const applySetAllMax = () => {
    const val = Math.max(0, Math.floor(Number(setAllMax) || 0));
    setConfigRows((prev) => prev.map((r) => ({ ...r, max_level: val })));
    showToast(`Applied Max Level ${val} to all displayed rows`);
  };

  const handleSave = async () => {
    if (!branchId) {
      showToast('Select a Branch first.', 'error');
      return;
    }
    if (configRows.length === 0) {
      showToast('No product rows to save.', 'error');
      return;
    }
    for (const r of configRows) {
      if (r.max_level > 0 && r.min_level > r.max_level) {
        showToast(`Min level cannot exceed Max level for ${r.product_name} (${r.variant_label}).`, 'error');
        return;
      }
    }
    setSaving(true);
    try {
      const res = await inventoryApi.saveStockLevels({
        branchId: Number(branchId),
        items: configRows.map((r) => ({
          variantId: r.variant_id,
          productId: r.product_id,
          productName: r.product_name,
          itemCode: r.item_code,
          barcode: r.barcode,
          designNo: r.design_no,
          variantLabel: r.variant_label,
          brandName: r.brand_name,
          categoryName: r.category_name,
          subCategoryName: r.sub_category_name,
          departmentName: r.department_name,
          isManage: r.is_manage,
          minLevel: r.min_level,
          maxLevel: r.max_level,
        })),
      });
      showToast(`Saved stock levels (${res.created} created, ${res.updated} updated)`);
      await loadList();
      setTab('LIST');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save stock levels', 'error');
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const header = ['Branch', 'Department', 'Category', 'Sub Category', 'Brand', 'Design No', 'Barcode', 'Product Name', 'Variant', 'Min Level', 'Max Level', 'Manage Status'];
    const rows = listRows.map((r) => [
      r.branch_name, r.department_name, r.category_name, r.sub_category_name, r.brand_name,
      r.design_no, r.barcode, r.product_name, r.variant_label, r.min_level, r.max_level, r.is_manage ? 'Managed' : 'Inactive',
    ]);
    const csv = [header, ...rows].map((l) => l.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-variant-stock-levels-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
            <RiStackLine className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#A7144C]">
              Variant Stock Level
            </h1>
            <p className="text-xs font-semibold text-[#545454]">
              Configure branch-wise minimum and maximum stock thresholds per product variant.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-xl border border-[#EBEBEB] bg-white p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab('ADD')}
              className={`rounded-lg px-3.5 py-1.5 cursor-pointer ${tab === 'ADD' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}
            >
              Add Stock Level
            </button>
            <button
              type="button"
              onClick={() => setTab('LIST')}
              className={`rounded-lg px-3.5 py-1.5 cursor-pointer ${tab === 'LIST' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}
            >
              Stock Level List ({listTotal})
            </button>
          </div>
        </div>
      </div>

      {/* Filters Card */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold">
            <option value="">{tab === 'ADD' ? 'Select Branch *' : 'All Branches'}</option>
            {branches.map((b: any) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
          </select>
          <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold">
            <option value="">All Departments</option>
            {departments.map((d) => <option key={d.id} value={String(d.id)}>{d.name}</option>)}
          </select>
          <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold">
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
          </select>
          <select value={subCategoryId} onChange={(e) => { setSubCategoryId(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold">
            <option value="">All Sub Categories</option>
            {subCategories.map((sc) => <option key={sc.id} value={String(sc.id)}>{sc.name}</option>)}
          </select>
          <select value={brandId} onChange={(e) => { setBrandId(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold">
            <option value="">All Brands</option>
            {brands.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
          </select>
          <input value={patternCode} onChange={(e) => { setPatternCode(e.target.value); setPage(1); }} placeholder="Pattern / Design Code..." className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold outline-none focus:border-[#3C9F89]" />
          {tab === 'LIST' ? (
            <>
              <div className="relative">
                <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search product, barcode..." className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 font-semibold outline-none focus:border-[#3C9F89]" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => void loadList()} className="flex-1 rounded-xl bg-[#3C9F89] px-3 text-xs font-bold text-white hover:bg-[#057A70] cursor-pointer">Search</button>
                <button type="button" onClick={handleReset} className="rounded-xl border border-[#EBEBEB] px-3 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC] cursor-pointer">Reset</button>
              </div>
            </>
          ) : (
            <div className="flex gap-2 lg:col-span-2">
              <button type="button" disabled={configLoading} onClick={() => void handleSearchNew()} className="flex-1 rounded-xl bg-[#3C9F89] px-3 text-xs font-extrabold text-white hover:bg-[#057A70] disabled:opacity-60 cursor-pointer">Search New</button>
              <button type="button" disabled={configLoading} onClick={() => void handleLoadRecords()} className="flex-1 rounded-xl border border-[#3C9F89] bg-[#EBF7F4] px-3 text-xs font-extrabold text-[#057A70] hover:bg-[#3C9F89] hover:text-white disabled:opacity-60 cursor-pointer">Load Records</button>
            </div>
          )}
        </div>
      </div>

      {tab === 'LIST' ? (
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#545454]">{listTotal} configured stock-level record(s)</span>
            <button type="button" onClick={exportCsv} className="flex items-center gap-1.5 rounded-xl border border-[#3C9F89] px-3 py-1.5 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer">
              <RiDownload2Line className="h-3.5 w-3.5" />
              Export Excel
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
            <table className="w-full min-w-[1040px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EBEBEB] bg-[#FAF5E9] text-[10px] font-extrabold uppercase tracking-wide text-[#A7144C]">
                  <th className="px-3 py-2.5">Branch</th>
                  <th className="px-2.5 py-2.5">Category</th>
                  <th className="px-2.5 py-2.5">Sub Category</th>
                  <th className="px-2.5 py-2.5">Brand</th>
                  <th className="px-2.5 py-2.5">Design No</th>
                  <th className="px-2.5 py-2.5">Barcode</th>
                  <th className="px-2.5 py-2.5">Product Name</th>
                  <th className="px-2.5 py-2.5">Variant</th>
                  <th className="px-2.5 py-2.5 text-center">Min</th>
                  <th className="px-2.5 py-2.5 text-center">Max</th>
                  <th className="px-3 py-2.5 text-center">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {listLoading ? (
                  <tr><td colSpan={11} className="py-10 text-center text-[#545454]">Loading stock levels...</td></tr>
                ) : listRows.length === 0 ? (
                  <tr><td colSpan={11} className="py-10 text-center text-[#6B7280]">No stock level records configured yet. Use &ldquo;Add Stock Level&rdquo; to configure.</td></tr>
                ) : (
                  listRows.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3 py-2.5 font-bold text-[#242424]">{r.branch_name}</td>
                      <td className="px-2.5 py-2.5 text-[#545454]">{r.category_name}</td>
                      <td className="px-2.5 py-2.5 text-[#545454]">{r.sub_category_name}</td>
                      <td className="px-2.5 py-2.5 font-semibold text-[#545454]">{r.brand_name}</td>
                      <td className="px-2.5 py-2.5 font-mono text-[11px]">{r.design_no || '—'}</td>
                      <td className="px-2.5 py-2.5 font-mono text-[11px] font-bold text-[#057A70]">{r.barcode || '—'}</td>
                      <td className="px-2.5 py-2.5 font-bold text-[#242424]">{r.product_name}</td>
                      <td className="px-2.5 py-2.5 font-semibold text-[#545454]">{r.variant_label}</td>
                      <td className="px-2.5 py-2.5 text-center font-extrabold tabular-nums text-amber-700">{r.min_level}</td>
                      <td className="px-2.5 py-2.5 text-center font-extrabold tabular-nums text-[#057A70]">{r.max_level}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${r.is_manage ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-[#F3F4F6] text-[#6B7280]'}`}>
                          {r.is_manage ? 'Active' : 'Off'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-xs font-semibold text-[#545454]">
            <span>Page {page} of {totalPages}</span>
            <div className="flex items-center gap-2">
              <select value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }} className="h-8 rounded-lg border border-[#EBEBEB] px-2 font-bold">
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer">Prev</button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer">Next</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
          {/* Set All Bar */}
          {configRows.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-3 rounded-xl bg-[#FAF5E9] border border-[#EBE3D2] px-3 py-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-[#545454]">Min Set All:</span>
                <input type="number" min={0} value={setAllMin} onChange={(e) => setSetAllMin(e.target.value)} className="h-7 w-16 rounded-lg border border-[#EBEBEB] bg-white px-2 text-center font-bold" />
                <button type="button" onClick={applySetAllMin} className="rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer">Apply</button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-[#545454]">Max Set All:</span>
                <input type="number" min={0} value={setAllMax} onChange={(e) => setSetAllMax(e.target.value)} className="h-7 w-16 rounded-lg border border-[#EBEBEB] bg-white px-2 text-center font-bold" />
                <button type="button" onClick={applySetAllMax} className="rounded-lg bg-[#057A70] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer">Apply</button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EBEBEB] bg-[#FAF5E9] text-[10px] font-extrabold uppercase text-[#A7144C]">
                  <th className="px-3 py-2.5">Design No</th>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5">Item Code</th>
                  <th className="px-3 py-2.5">Variant</th>
                  <th className="px-3 py-2.5 text-center w-24">Is Manage</th>
                  <th className="px-3 py-2.5 text-center w-28">Min Level</th>
                  <th className="px-3 py-2.5 text-center w-28">Max Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {configLoading ? (
                  <tr><td colSpan={7} className="py-10 text-center text-[#545454]">Loading variants...</td></tr>
                ) : configRows.length === 0 ? (
                  <tr><td colSpan={7} className="py-10 text-center text-[#6B7280] font-semibold">No products found</td></tr>
                ) : (
                  configRows.map((r, idx) => (
                    <tr key={r.variant_id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3 py-2 font-mono text-[11px]">{r.design_no || '—'}</td>
                      <td className="px-3 py-2 font-bold text-[#242424]">{r.product_name}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#057A70]">{r.item_code}</td>
                      <td className="px-3 py-2 font-semibold text-[#545454]">{r.variant_label}</td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={r.is_manage}
                          onChange={(e) =>
                            setConfigRows((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, is_manage: e.target.checked } : row)),
                            )
                          }
                          className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          value={r.min_level}
                          onChange={(e) =>
                            setConfigRows((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, min_level: Math.max(0, Number(e.target.value) || 0) } : row)),
                            )
                          }
                          className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-center font-bold"
                        />
                      </td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          value={r.max_level}
                          onChange={(e) =>
                            setConfigRows((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, max_level: Math.max(0, Number(e.target.value) || 0) } : row)),
                            )
                          }
                          className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-center font-bold"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTab('LIST')} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#545454] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || configRows.length === 0}
              onClick={handleSave}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] disabled:opacity-50 cursor-pointer"
            >
              {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
              {saving ? 'Saving...' : 'Save Stock Levels'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
