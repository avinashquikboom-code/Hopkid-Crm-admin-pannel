import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RiArrowDownSLine,
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiArrowUpSLine,
  RiErrorWarningLine,
  RiFileExcel2Line,
  RiSearchLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { branchesApi, mastersApi } from '@/features/masters/api';
import { salesItemRegisterApi, type SalesItemRegisterSummary } from '@/features/reports/api';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';

interface ColDef {
  key: string;
  label: string;
  sortKey?: string;
  money?: boolean;
  align?: 'left' | 'right' | 'center';
  sticky?: 'sr' | 'inv';
}

const COLUMNS: ColDef[] = [
  { key: 'sr_no', label: 'Sr No.', align: 'center', sticky: 'sr' },
  { key: 'date', label: 'Date', sortKey: 'date' },
  { key: 'invoice_no', label: 'Invoice No.', sortKey: 'invoice_no', sticky: 'inv' },
  { key: 'sales_type', label: 'Sales Type' },
  { key: 'branch', label: 'Branch' },
  { key: 'party_name', label: 'Party Name', sortKey: 'party_name' },
  { key: 'mobile_no', label: 'Mobile No.' },
  { key: 'department', label: 'Department' },
  { key: 'category', label: 'Category' },
  { key: 'subcategory', label: 'Subcategory' },
  { key: 'brand', label: 'Brand', sortKey: 'brand' },
  { key: 'hsn', label: 'HSN' },
  { key: 'design_no', label: 'Design No.' },
  { key: 'item_code', label: 'Item Code', sortKey: 'item_code' },
  { key: 'product_name', label: 'Product Name', sortKey: 'product_name' },
  { key: 'variant', label: 'Variant' },
  { key: 'barcode_no', label: 'Barcode No.' },
  { key: 'purchase_price', label: 'Purchase Price', money: true, align: 'right' },
  { key: 'landing_cost', label: 'Landing Cost', money: true, align: 'right' },
  { key: 'mrp', label: 'MRP', sortKey: 'mrp', money: true, align: 'right' },
  { key: 'qty', label: 'Qty', sortKey: 'qty', align: 'right' },
  { key: 'basic_value', label: 'Basic Value', money: true, align: 'right' },
  { key: 'discount', label: 'Discount', money: true, align: 'right' },
  { key: 'other_discount', label: 'Other Discount', money: true, align: 'right' },
  { key: 'discount_amount', label: 'Discount Amount', money: true, align: 'right' },
  { key: 'discount_rate', label: 'Discount Rate (%)', align: 'right' },
  { key: 'taxable_amount', label: 'Taxable Amount', sortKey: 'taxable_amount', money: true, align: 'right' },
  { key: 'tax_rate', label: 'Tax Rate (%)', align: 'right' },
  { key: 'tax_amount', label: 'Tax Amount', money: true, align: 'right' },
  { key: 'cgst', label: 'CGST', money: true, align: 'right' },
  { key: 'sgst', label: 'SGST', money: true, align: 'right' },
  { key: 'igst', label: 'IGST', money: true, align: 'right' },
  { key: 'net_amount', label: 'Net Amount', sortKey: 'net_amount', money: true, align: 'right' },
  { key: 'salesman', label: 'Salesman' },
  { key: 'total_mrp', label: 'Total MRP', money: true, align: 'right' },
  { key: 'gross_profit', label: 'Gross Profit', sortKey: 'gross_profit', money: true, align: 'right' },
  { key: 'commission', label: 'Commission', money: true, align: 'right' },
  { key: 'net_profit', label: 'Net Profit', sortKey: 'net_profit', money: true, align: 'right' },
  { key: 'created_by', label: 'Created By' },
];

const fmtInr = (n: number) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const SalesItemRegisterPage: React.FC<{ brandWise?: boolean }> = ({ brandWise = false }) => {
  const { activeBranchId } = useAuth();
  const { showToast } = useToast();

  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState('2026-04-01');
  const [endDate, setEndDate] = useState(today);
  const [branchId, setBranchId] = useState(activeBranchId ? String(activeBranchId) : '');
  const [brandId, setBrandId] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState({
    startDate: '2026-04-01',
    endDate: today,
    branchId: activeBranchId ? String(activeBranchId) : '',
    brandId: '',
  });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([]);
  const [brands, setBrands] = useState<Array<{ id: number; name: string }>>([]);
  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState<SalesItemRegisterSummary>({
    records: 0,
    qty: 0,
    taxable: 0,
    netAmount: 0,
    grossProfit: 0,
    netProfit: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    branchesApi
      .list(new URLSearchParams({ limit: '100' }))
      .then((res: any) => {
        const list = res?.data || res?.items || [];
        setBranches(list.map((b: any) => ({ id: Number(b.id), name: b.name || b.branchName || `Branch ${b.id}` })));
      })
      .catch(() => {});
    if (brandWise) {
      mastersApi
        .list('brands')
        .then((list) => setBrands(list.map((b) => ({ id: Number(b.id), name: b.name }))))
        .catch(() => {});
    }
  }, [brandWise]);

  const branchOptions = useMemo<SearchableOption[]>(
    () => [{ value: '', label: 'All Branches' }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))],
    [branches]
  );

  const brandOptions = useMemo<SearchableOption[]>(
    () => [{ value: '', label: 'All Brands' }, ...brands.map((b) => ({ value: String(b.id), label: b.name }))],
    [brands]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await salesItemRegisterApi.list(
        {
          startDate: applied.startDate,
          endDate: applied.endDate,
          branchId: applied.branchId || undefined,
          brandId: brandWise && applied.brandId ? applied.brandId : undefined,
          search: search || undefined,
          page,
          limit,
          sortBy,
          sortOrder,
        },
        brandWise
      );
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
      if (res.summary) setSummary(res.summary);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Sales & Sales Item Register.');
      showToast(err?.message || 'Failed to load report', 'error');
    } finally {
      setLoading(false);
    }
  }, [applied, brandWise, search, page, limit, sortBy, sortOrder, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (startDate && endDate && startDate > endDate) {
      showToast('From Date cannot be after To Date.', 'error');
      return;
    }
    setPage(1);
    setSearch(searchInput.trim());
    setApplied({ startDate, endDate, branchId, brandId });
  };

  const handleSort = (key?: string) => {
    if (!key) return;
    if (sortBy === key) setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(key);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await salesItemRegisterApi.exportExcel(
        {
          startDate: applied.startDate,
          endDate: applied.endDate,
          branchId: applied.branchId || undefined,
          brandId: brandWise && applied.brandId ? applied.brandId : undefined,
          search: search || undefined,
        },
        brandWise
      );
      showToast(`${brandWise ? 'Sales & Item Register Brand Wise' : 'Sales & Sales Item Register'} exported`);
    } catch (err: any) {
      showToast(err?.message || 'Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const cards = [
    { label: 'Records', value: summary.records.toLocaleString('en-IN'), cls: 'bg-[#EEF2FF] border-[#C7D2FE] text-[#3730A3]' },
    { label: 'Qty', value: summary.qty.toLocaleString('en-IN', { maximumFractionDigits: 2 }), cls: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]' },
    { label: 'Taxable', value: fmtInr(summary.taxable), cls: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]' },
    { label: 'Net Amount', value: fmtInr(summary.netAmount), cls: 'bg-[#EBF7F4] border-[#99DFD0] text-[#057A70]' },
    { label: 'Gross Profit', value: fmtInr(summary.grossProfit), cls: 'bg-[#F0F9FF] border-[#BAE6FD] text-[#075985]' },
    { label: 'Net Profit', value: fmtInr(summary.netProfit), cls: 'bg-[#EBF7F4] border-[#3C9F89]/30 text-[#057A70]' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
            {brandWise ? 'Sales And Item Register Brand Wise' : 'Sales And Sales Item Register'}
          </h1>
          <nav className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]">Home</Link>
            <span>/</span>
            <Link to="/Report/Report" className="hover:text-[#057A70]">Reports</Link>
            <span>/</span>
            <span className="text-[#242424]">
              {brandWise ? 'Sales And Item Register Brand Wise' : 'Sales And Sales Item Register'}
            </span>
          </nav>
        </div>
        <Link
          to="/Report/Report"
          className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]"
        >
          <RiArrowLeftLine className="h-4 w-4" />
          Back to Reports
        </Link>
      </div>

      {/* Filters */}
      <form
        onSubmit={handleFilterSubmit}
        className={`grid grid-cols-1 gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm sm:grid-cols-2 lg:items-end ${
          brandWise ? 'lg:grid-cols-6' : 'lg:grid-cols-5'
        }`}
      >
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">From Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">To Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">Branch Name</label>
          <SearchableSelect
            value={branchId}
            onChange={setBranchId}
            options={branchOptions}
            placeholder="All Branches"
            searchPlaceholder="Search branch..."
          />
        </div>
        {brandWise && (
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#545454]">Brand</label>
            <SearchableSelect
              value={brandId}
              onChange={setBrandId}
              options={brandOptions}
              placeholder="All Brands"
              searchPlaceholder="Search brand..."
            />
          </div>
        )}
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">Search</label>
          <div className="relative">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Invoice, party, SKU, brand..."
              className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89]"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70]"
          >
            <RiSearchLine className="h-4 w-4" />
            Search
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-4 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] disabled:opacity-60"
          >
            <RiFileExcel2Line className="h-4 w-4" />
            {exporting ? '...' : 'Export'}
          </button>
        </div>
      </form>

      {/* 6 Pastel Summary Cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <div key={c.label} className={`rounded-2xl border px-4 py-3 shadow-sm ${c.cls}`}>
            <div className="text-[10px] font-extrabold uppercase tracking-wide opacity-80">{c.label}</div>
            <div className="mt-1 truncate text-lg font-extrabold">{c.value}</div>
          </div>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Wide Scrollable Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full min-w-[3600px] text-left text-xs">
            <thead className="sticky top-0 z-20 border-b border-[#EBEBEB] bg-[#EBF7F4] text-[10px] font-extrabold uppercase tracking-wide text-[#057A70]">
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.sortKey)}
                    className={`whitespace-nowrap px-3 py-3 ${col.sortKey ? 'cursor-pointer hover:bg-[#EBF7F4]' : ''} ${
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : ''
                    } ${
                      col.sticky === 'sr'
                        ? 'sticky left-0 z-30 w-14 bg-[#EBF7F4]'
                        : col.sticky === 'inv'
                        ? 'sticky left-14 z-30 w-36 bg-[#EBF7F4] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]'
                        : ''
                    }`}
                  >
                    {col.label}
                    {col.sortKey && sortBy === col.sortKey && (
                      sortOrder === 'asc' ? (
                        <RiArrowUpSLine className="ml-0.5 inline h-3.5 w-3.5 text-[#057A70]" />
                      ) : (
                        <RiArrowDownSLine className="ml-0.5 inline h-3.5 w-3.5 text-[#057A70]" />
                      )
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={COLUMNS.length} className="px-4 py-3">
                      <div className="h-4 rounded bg-[#F1F5F9]" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-4 py-12 text-center text-xs font-semibold text-[#6B7280]">
                    No sales records matched the selected filters.
                  </td>
                </tr>
              ) : (
                items.map((row, idx) => {
                  const rowBg = idx % 2 === 1 ? 'bg-[#F8FCFA]' : 'bg-white';
                  return (
                    <tr key={`${row.invoice_no}-${row.item_code}-${idx}`} className={`${rowBg} hover:bg-[#EBF7F4]/40`}>
                      {COLUMNS.map((col) => {
                        const val = row[col.key];
                        const display =
                          val === null || val === undefined || val === ''
                            ? '—'
                            : col.money
                            ? fmtInr(Number(val))
                            : String(val);
                        return (
                          <td
                            key={col.key}
                            className={`whitespace-nowrap px-3 py-2 font-semibold text-[#242424] ${
                              col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : ''
                            } ${
                              col.sticky === 'sr'
                                ? `sticky left-0 z-10 w-14 ${rowBg} font-bold text-[#545454]`
                                : col.sticky === 'inv'
                                ? `sticky left-14 z-10 w-36 ${rowBg} font-mono text-[11px] font-bold text-[#057A70] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]`
                                : ''
                            }`}
                          >
                            {display}
                          </td>
                        );
                      })}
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
              Showing {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} entries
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
              Page {page} / {totalPages}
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
    </div>
  );
};
