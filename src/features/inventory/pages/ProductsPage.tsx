import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiArrowUpSLine,
  RiBarcodeLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiDownloadLine,
  RiEditLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiFileExcel2Line,
  RiImageLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiUpload2Line,
} from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi, type ProductListCounts } from '@/features/inventory/api';
import { mastersApi } from '@/features/masters/api';
import type { MasterRecord } from '@/schemas';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';

const FILTER_STORAGE_KEY = 'hopkid_product_list_filters_v1';

interface FilterState {
  search: string;
  brandId: string;
  designNo: string;
  itemCode: string;
  departmentId: string;
  categoryId: string;
  subCategoryId: string;
  stockType: 'all' | 'current';
  isActive: string;
  isOnline: string;
}

const DEFAULT_FILTERS: FilterState = {
  search: '',
  brandId: '',
  designNo: '',
  itemCode: '',
  departmentId: '',
  categoryId: '',
  subCategoryId: '',
  stockType: 'all',
  isActive: '',
  isOnline: '',
};

const loadSavedFilters = (): FilterState => {
  try {
    const raw = sessionStorage.getItem(FILTER_STORAGE_KEY);
    if (!raw) return DEFAULT_FILTERS;
    return { ...DEFAULT_FILTERS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_FILTERS;
  }
};

/** Simple RFC-4180 CSV parser (handles quoted fields & commas). */
function parseCsvRows(text: string): Array<Record<string, string>> {
  const clean = text.replace(/^\uFEFF/, '');
  const lines: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) lines.push(row);
      row = [];
      field = '';
      if (ch === '\r') i += 1;
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) lines.push(row);
  if (lines.length < 2) return [];

  const headers = lines[0];
  return lines.slice(1).map((vals) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
}

function downloadTemplate(filename: string, headers: string[], sampleRow: string[]) {
  const csv = `\uFEFF${headers.join(',')}\r\n${sampleRow.join(',')}\r\n`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const ProductsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const [draftFilters, setDraftFilters] = useState<FilterState>(loadSavedFilters);
  const [appliedFilters, setAppliedFilters] = useState<FilterState>(loadSavedFilters);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [sortBy, setSortBy] = useState<string>('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [products, setProducts] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [counts, setCounts] = useState<ProductListCounts>({
    totalProducts: 0,
    inStockProducts: 0,
    allStock: 0,
    currentStock: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Masters for dropdown filters
  const [brands, setBrands] = useState<MasterRecord[]>([]);
  const [departments, setDepartments] = useState<MasterRecord[]>([]);
  const [categories, setCategories] = useState<MasterRecord[]>([]);
  const [subCategories, setSubCategories] = useState<MasterRecord[]>([]);

  // Modals
  const [barcodeProduct, setBarcodeProduct] = useState<Record<string, any> | null>(null);
  const [importMode, setImportMode] = useState<'products' | 'designNo' | null>(null);
  const [importRows, setImportRows] = useState<Array<Record<string, string>>>([]);
  const [importResult, setImportResult] = useState<any>(null);
  const [importBusy, setImportBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([
      mastersApi.list('brands'),
      mastersApi.list('departments'),
      mastersApi.list('categories'),
      mastersApi.list('sub-categories'),
    ])
      .then(([b, d, c, s]) => {
        setBrands(b);
        setDepartments(d);
        setCategories(c);
        setSubCategories(s);
      })
      .catch(() => {});
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await inventoryApi.listProductsFiltered({
        page,
        limit,
        sortBy,
        sortOrder,
        ...appliedFilters,
      });
      setProducts(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
      if (res.counts) setCounts(res.counts);
    } catch (err: any) {
      setError(err?.message || 'Failed to load products.');
      showToast(err?.message || 'Failed to load products', 'error');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page, limit, sortBy, sortOrder, showToast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts, (location.state as { refreshAt?: number } | null)?.refreshAt]);

  useEffect(() => {
    try {
      sessionStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(appliedFilters));
    } catch {
      // ignore storage errors
    }
  }, [appliedFilters]);

  const brandOptions = useMemo<SearchableOption[]>(
    () => brands.map((b) => ({ value: String(b.id), label: b.name })),
    [brands]
  );
  const deptOptions = useMemo<SearchableOption[]>(
    () => departments.map((d) => ({ value: String(d.id), label: d.name })),
    [departments]
  );
  const catOptions = useMemo<SearchableOption[]>(() => {
    if (!draftFilters.departmentId) return categories.map((c) => ({ value: String(c.id), label: c.name }));
    const dept = departments.find((d) => String(d.id) === draftFilters.departmentId);
    const linked = categories.filter((c) => {
      const data = (c as any).data || c;
      const did = data.department_id ?? data.departmentId;
      return did && (String(did) === draftFilters.departmentId || (dept && String(did).toLowerCase() === dept.name.toLowerCase()));
    });
    return (linked.length ? linked : categories).map((c) => ({ value: String(c.id), label: c.name }));
  }, [categories, departments, draftFilters.departmentId]);

  const subCatOptions = useMemo<SearchableOption[]>(() => {
    if (!draftFilters.categoryId) return subCategories.map((s) => ({ value: String(s.id), label: s.name }));
    const cat = categories.find((c) => String(c.id) === draftFilters.categoryId);
    const linked = subCategories.filter((s) => {
      const data = (s as any).data || s;
      const cid = data.category_id ?? data.categoryId;
      return cid && (String(cid) === draftFilters.categoryId || (cat && String(cid).toLowerCase() === cat.name.toLowerCase()));
    });
    return (linked.length ? linked : subCategories).map((s) => ({ value: String(s.id), label: s.name }));
  }, [subCategories, categories, draftFilters.categoryId]);

  const handleApplySearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    setPage(1);
    setAppliedFilters({ ...draftFilters });
  };

  const handleClearAll = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const handleTabChange = (stockType: 'all' | 'current') => {
    setPage(1);
    setDraftFilters((p) => ({ ...p, stockType }));
    setAppliedFilters((p) => ({ ...p, stockType }));
  };

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const SortIcon = ({ col }: { col: string }) => {
    if (sortBy !== col) return null;
    return sortOrder === 'asc' ? (
      <RiArrowUpSLine className="inline h-3.5 w-3.5 text-[#057A70]" />
    ) : (
      <RiArrowDownSLine className="inline h-3.5 w-3.5 text-[#057A70]" />
    );
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await inventoryApi.exportProductsCsv(appliedFilters);
      showToast('Products exported successfully');
    } catch (err: any) {
      showToast(err?.message || 'Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (p: Record<string, any>) => {
    if (!window.confirm(`Delete "${p.name}"? Products with sales or stock history cannot be deleted.`)) return;
    try {
      await inventoryApi.deleteProduct(Number(p.id));
      showToast('Product deleted');
      loadProducts();
    } catch (err: any) {
      showToast(err?.message || 'Cannot delete product', 'error');
    }
  };

  const openImportModal = (mode: 'products' | 'designNo') => {
    setImportMode(mode);
    setImportRows([]);
    setImportResult(null);
  };

  const handleFileSelected = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCsvRows(text);
      if (!parsed.length) {
        showToast('No data rows found in the uploaded CSV file.', 'error');
        return;
      }
      setImportRows(parsed);
      setImportResult(null);
      // Automatically run dry-run validation preview
      setImportBusy(true);
      const preview =
        importMode === 'products'
          ? await inventoryApi.importProducts(parsed, true)
          : await inventoryApi.importDesignNos(parsed, true);
      setImportResult(preview);
    } catch (err: any) {
      showToast(err?.message || 'Failed to read or validate file.', 'error');
    } finally {
      setImportBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!importRows.length || !importMode) return;
    setImportBusy(true);
    try {
      const res =
        importMode === 'products'
          ? await inventoryApi.importProducts(importRows, false)
          : await inventoryApi.importDesignNos(importRows, false);
      setImportResult(res);
      showToast(
        importMode === 'products'
          ? `Imported ${(res.summary as { created?: number }).created ?? 0} product(s).`
          : `Updated Design No for ${(res.summary as { updated?: number }).updated ?? 0} product(s).`
      );
      loadProducts();
    } catch (err: any) {
      showToast(err?.message || 'Import failed', 'error');
    } finally {
      setImportBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">Product Master</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Manage products, variants, pricing, branch stock, barcodes and Excel import/export
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] disabled:opacity-60"
          >
            <RiFileExcel2Line className="h-4 w-4" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </button>
          <button
            type="button"
            onClick={() => openImportModal('designNo')}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]"
          >
            <RiUpload2Line className="h-4 w-4 text-[#057A70]" />
            Import DesignNo
          </button>
          <button
            type="button"
            onClick={() => openImportModal('products')}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]"
          >
            <RiUpload2Line className="h-4 w-4 text-[#3C9F89]" />
            Import From Excel
          </button>
          <button
            type="button"
            onClick={() => navigate('/inventory/products/new')}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70]"
          >
            <RiAddLine className="h-4 w-4" />
            Add New Product
          </button>
        </div>
      </div>

      {/* Stock Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleTabChange('all')}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition-colors ${
            appliedFilters.stockType === 'all'
              ? 'border-[#3C9F89] bg-[#3C9F89] text-white shadow-sm'
              : 'border-[#EBEBEB] bg-white text-[#545454] hover:bg-[#EBF7F4]'
          }`}
        >
          <span>All Stock</span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] ${appliedFilters.stockType === 'all' ? 'bg-white/25 text-white' : 'bg-[#EBF7F4] text-[#057A70]'}`}>
            {counts.allStock} ({counts.totalProducts})
          </span>
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('current')}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition-colors ${
            appliedFilters.stockType === 'current'
              ? 'border-[#3C9F89] bg-[#3C9F89] text-white shadow-sm'
              : 'border-[#EBEBEB] bg-white text-[#545454] hover:bg-[#EBF7F4]'
          }`}
        >
          <span>Current Stock</span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] ${appliedFilters.stockType === 'current' ? 'bg-white/25 text-white' : 'bg-[#EBF7F4] text-[#057A70]'}`}>
            {counts.currentStock} ({counts.inStockProducts})
          </span>
        </button>
      </div>

      {/* Filter Panel */}
      <form onSubmit={handleApplySearch} className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Brand</label>
            <SearchableSelect
              value={draftFilters.brandId}
              onChange={(v) => setDraftFilters((p) => ({ ...p, brandId: v }))}
              options={[{ value: '', label: 'All Brands' }, ...brandOptions]}
              placeholder="All Brands"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Design No</label>
            <input
              type="text"
              value={draftFilters.designNo}
              onChange={(e) => setDraftFilters((p) => ({ ...p, designNo: e.target.value }))}
              placeholder="Enter design / pattern no"
              className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Item Code</label>
            <input
              type="text"
              value={draftFilters.itemCode}
              onChange={(e) => setDraftFilters((p) => ({ ...p, itemCode: e.target.value }))}
              placeholder="e.g. ITM-0001"
              className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Department</label>
            <SearchableSelect
              value={draftFilters.departmentId}
              onChange={(v) => setDraftFilters((p) => ({ ...p, departmentId: v, categoryId: '', subCategoryId: '' }))}
              options={[{ value: '', label: 'All Departments' }, ...deptOptions]}
              placeholder="All Departments"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Category</label>
            <SearchableSelect
              value={draftFilters.categoryId}
              onChange={(v) => setDraftFilters((p) => ({ ...p, categoryId: v, subCategoryId: '' }))}
              options={[{ value: '', label: 'All Categories' }, ...catOptions]}
              placeholder="All Categories"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Sub Category</label>
            <SearchableSelect
              value={draftFilters.subCategoryId}
              onChange={(v) => setDraftFilters((p) => ({ ...p, subCategoryId: v }))}
              options={[{ value: '', label: 'All Sub Categories' }, ...subCatOptions]}
              placeholder="All Sub Categories"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Global Search</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="text"
                  value={draftFilters.search}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, search: e.target.value }))}
                  placeholder="Search product name, SKU, barcode, brand..."
                  className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-bold text-white hover:bg-[#057A70]"
              >
                <RiSearchLine className="h-4 w-4" />
                Search
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="h-10 rounded-xl border border-[#EBEBEB] bg-white px-3 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      </form>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Product Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase tracking-wide text-[#545454]">
              <tr>
                <th className="px-3 py-3 text-center">Action</th>
                <th className="px-3 py-3 text-center">Image</th>
                <th className="cursor-pointer px-3 py-3" onClick={() => handleSort('item_code')}>
                  Item Code <SortIcon col="item_code" />
                </th>
                <th className="cursor-pointer px-3 py-3" onClick={() => handleSort('pattern_code')}>
                  Design No <SortIcon col="pattern_code" />
                </th>
                <th className="px-3 py-3">Department</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3">Sub Category</th>
                <th className="px-3 py-3">Brand</th>
                <th className="cursor-pointer px-3 py-3" onClick={() => handleSort('name')}>
                  Product Name <SortIcon col="name" />
                </th>
                <th className="cursor-pointer px-3 py-3 text-center" onClick={() => handleSort('total_stock')}>
                  Current Branch <SortIcon col="total_stock" />
                </th>
                <th className="px-3 py-3 text-center">Other Branch</th>
                <th className="cursor-pointer px-3 py-3 text-right" onClick={() => handleSort('mrp')}>
                  MRP <SortIcon col="mrp" />
                </th>
                <th className="px-3 py-3 text-center">Is Active</th>
                <th className="px-3 py-3 text-center">Is Online</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={14} className="px-4 py-3.5">
                      <div className="h-5 rounded bg-[#F1F5F9]" />
                    </td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-12 text-center text-xs font-semibold text-[#6B7280]">
                    No products match the selected filters.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const isActive = Number(p.active) !== 0;
                  const isOnline = Boolean(p.is_online ?? p.is_woocommerce);
                  return (
                    <tr key={p.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => navigate(`/inventory/products/${p.id}/edit`)}
                            title="Edit Product"
                            className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4]"
                          >
                            <RiEditLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/inventory/products/${p.id}/view`)}
                            title="View Product"
                            className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F1F5F9]"
                          >
                            <RiEyeLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setBarcodeProduct(p)}
                            title="Print Barcode"
                            className="rounded-lg p-1.5 text-[#242424] hover:bg-[#EBF7F4]"
                          >
                            <RiBarcodeLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            title="Delete Product"
                            className="rounded-lg p-1.5 text-[#A7144C] hover:bg-[#FFF2F6]"
                          >
                            <RiDeleteBinLine className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {p.primary_image ? (
                          <img
                            src={p.primary_image}
                            alt=""
                            className="mx-auto h-10 w-10 rounded-lg border border-[#EBEBEB] object-cover"
                          />
                        ) : (
                          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#EBEBEB] bg-[#F8FAFC] text-[#9CA3AF]">
                            <RiImageLine className="h-4 w-4" />
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-[#057A70]">
                        {p.item_code || p.sku || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#242424]">{p.pattern_code || '—'}</td>
                      <td className="px-3 py-2.5 text-[#545454]">{p.department_name || '—'}</td>
                      <td className="px-3 py-2.5 text-[#545454]">{p.category_name || '—'}</td>
                      <td className="px-3 py-2.5 text-[#545454]">{p.sub_category_name || '—'}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#242424]">{p.brand_name || '—'}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-[#242424]">{p.name}</div>
                        <div className="text-[10px] font-medium text-[#6B7280]">
                          SKU: {p.sku} · {p.variant_count || 0} var
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          Number(p.current_branch_stock || 0) > 0
                            ? 'bg-[#EBF7F4] text-[#057A70]'
                            : 'bg-rose-50 text-rose-600'
                        }`}>
                          {p.current_branch_stock ?? 0}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-[#545454]">
                        {p.other_branch_stock ?? 0}
                      </td>
                      <td className="px-3 py-2.5 text-right font-extrabold text-[#242424]">
                        {formatCurrency(Number(p.mrp || 0))}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${isOnline ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-500'}`}>
                          {isOnline ? 'Online' : 'Offline'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBEB] bg-[#F8FAFC] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#545454]">
            <span>
              Showing {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
            </span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-[#EBEBEB] bg-white px-2 py-1 text-xs font-bold"
            >
              {[10, 25, 50, 100].map((sz) => (
                <option key={sz} value={sz}>{sz} / page</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              <RiArrowLeftSLine className="h-4 w-4" />
            </button>
            <span className="px-2 font-bold text-[#242424]">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              <RiArrowRightSLine className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Barcode Print Modal */}
      {barcodeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h3 className="font-brand text-base font-extrabold text-[#242424]">Print Barcode</h3>
              <button type="button" onClick={() => setBarcodeProduct(null)} className="rounded-lg p-1 hover:bg-[#F8FAFC]">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div className="my-5 rounded-xl border border-dashed border-[#3C9F89] bg-[#F8FAFC] p-5 text-center">
              <div className="text-xs font-extrabold text-[#242424]">{barcodeProduct.name}</div>
              <div className="mt-2 font-mono text-2xl font-black tracking-[0.25em] text-[#242424]">
                {barcodeProduct.barcode || barcodeProduct.item_code || barcodeProduct.sku}
              </div>
              <div className="mt-2 text-xs font-bold text-[#057A70]">
                MRP: {formatCurrency(Number(barcodeProduct.mrp || 0))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBarcodeProduct(null)}
                className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#545454]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white hover:bg-[#057A70]"
              >
                <RiPrinterLine className="h-4 w-4" />
                Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal (Products / DesignNo) */}
      {importMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h3 className="font-brand text-base font-extrabold text-[#242424]">
                {importMode === 'products' ? 'Import Products From Excel / CSV' : 'Import Design No From Excel / CSV'}
              </h3>
              <button type="button" onClick={() => setImportMode(null)} className="rounded-lg p-1 hover:bg-[#F8FAFC]">
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  importMode === 'products'
                    ? downloadTemplate(
                        'hopkid-product-import-template.csv',
                        ['Product Name', 'Product Code (SKU)', 'Design No', 'Brand', 'Category', 'Sub Category', 'HSN Code', 'MRP', 'Selling Price', 'Opening Stock', 'Is Online'],
                        ['Kids Cotton Tee', 'HK-TEE-101', 'DSN-2026-01', 'Hopkid', 'Tops', 'T-Shirts', '6109', '599', '499', '25', 'Yes']
                      )
                    : downloadTemplate(
                        'hopkid-design-no-template.csv',
                        ['Item Code', 'Design No'],
                        ['ITM-0001', 'DSN-2026-01']
                      )
                }
                className="flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-[#EBF7F4] px-3 text-xs font-bold text-[#057A70]"
              >
                <RiDownloadLine className="h-4 w-4" />
                Download Template
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={importBusy}
                onClick={() => fileRef.current?.click()}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-bold text-white hover:bg-[#057A70] disabled:opacity-60"
              >
                {importBusy ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiUpload2Line className="h-4 w-4" />}
                Upload CSV File
              </button>
            </div>

            {importResult && (
              <div className="mt-4 flex-1 overflow-y-auto space-y-3">
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-1">Total: {importResult.summary.total}</span>
                  {importMode === 'products' ? (
                    <>
                      <span className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[#057A70]">
                        {importResult.dryRun ? 'Valid' : 'Created'}: {importResult.summary.created}
                      </span>
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-700">
                        Duplicates: {importResult.summary.skipped}
                      </span>
                    </>
                  ) : (
                    <span className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[#057A70]">
                      {importResult.dryRun ? 'Valid' : 'Updated'}: {importResult.summary.updated}
                    </span>
                  )}
                  <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-rose-700">
                    Errors: {importResult.summary.failed}
                  </span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[#F8FAFC] font-extrabold text-[#545454]">
                      <tr>
                        <th className="px-3 py-2">Row</th>
                        <th className="px-3 py-2">Code / SKU</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Message</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EBEBEB]">
                      {importResult.results.map((r: any, idx: number) => (
                        <tr key={idx}>
                          <td className="px-3 py-1.5 font-mono">{r.row}</td>
                          <td className="px-3 py-1.5 font-mono font-bold">{r.item_code || r.sku || '—'}</td>
                          <td className="px-3 py-1.5 font-bold uppercase">{r.status}</td>
                          <td className="px-3 py-1.5 text-[#545454]">{r.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2 border-t border-[#EBEBEB] pt-3">
              <button
                type="button"
                onClick={() => setImportMode(null)}
                className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#545454]"
              >
                Close
              </button>
              {importResult?.dryRun && (
                <button
                  type="button"
                  disabled={importBusy || ((importMode === 'products' ? importResult.summary.created : importResult.summary.updated) === 0)}
                  onClick={handleConfirmImport}
                  className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white hover:bg-[#057A70] disabled:opacity-50"
                >
                  {importBusy ? 'Importing...' : 'Confirm Import'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
