import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiErrorWarningLine,
  RiFileExcel2Line,
  RiSearchLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { branchesApi, mastersApi } from '@/features/masters/api';
import { salesReturnReportsApi, type BrandWiseSalesSummaryStats } from '@/features/reports/api';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';

const fmtInr = (n: number) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const BrandWiseSalesSummaryPage: React.FC = () => {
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
  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([]);
  const [brands, setBrands] = useState<Array<{ id: number; name: string }>>([]);
  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState<BrandWiseSalesSummaryStats>({
    records: 0,
    qty: 0,
    taxable: 0,
    taxAmount: 0,
    cgst: 0,
    sgst: 0,
    igst: 0,
    totalAmount: 0,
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
    mastersApi
      .list('brands')
      .then((list) => setBrands(list.map((b) => ({ id: Number(b.id), name: b.name }))))
      .catch(() => {});
  }, []);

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
      const res = await salesReturnReportsApi.listBrandWiseSummary({
        startDate: applied.startDate,
        endDate: applied.endDate,
        branchId: applied.branchId || undefined,
        brandId: applied.brandId || undefined,
        search: search || undefined,
        page,
        limit,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
      if (res.summary) setSummary(res.summary);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Sales Summary Brand Wise.');
    } finally {
      setLoading(false);
    }
  }, [applied, search, page, limit]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (startDate && endDate && startDate > endDate) {
      showToast('From Date cannot be after To Date.', 'error');
      return;
    }
    setPage(1);
    setSearch(searchInput.trim());
    setApplied({ startDate, endDate, branchId, brandId });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await salesReturnReportsApi.exportBrandWiseSummary({
        startDate: applied.startDate,
        endDate: applied.endDate,
        branchId: applied.branchId || undefined,
        brandId: applied.brandId || undefined,
        search: search || undefined,
      });
      showToast('Sales Summary Brand Wise exported');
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
    { label: 'Tax Amount', value: fmtInr(summary.taxAmount), cls: 'bg-[#F0F9FF] border-[#BAE6FD] text-[#075985]' },
    { label: 'Total Amount', value: fmtInr(summary.totalAmount), cls: 'bg-[#EBF7F4] border-[#99DFD0] text-[#057A70]' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">Sales Summary Brand Wise</h1>
          <nav className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]">Home</Link>
            <span>/</span>
            <Link to="/Report/Report" className="hover:text-[#057A70]">Reports</Link>
            <span>/</span>
            <span className="text-[#242424]">Sales Summary Brand Wise</span>
          </nav>
        </div>
        <Link to="/Report/Report" className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]">
          <RiArrowLeftLine className="h-4 w-4" />
          Back to Reports
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">From Date</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">To Date</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">Branch</label>
          <SearchableSelect value={branchId} onChange={setBranchId} options={branchOptions} placeholder="All Branches" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">Brand</label>
          <SearchableSelect value={brandId} onChange={setBrandId} options={brandOptions} placeholder="All Brands" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#545454]">Search</label>
          <div className="relative">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Branch or brand..." className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#057A70]">
            <RiSearchLine className="h-4 w-4" />
            Search
          </button>
          <button type="button" disabled={exporting} onClick={handleExport} className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-4 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] disabled:opacity-60">
            <RiFileExcel2Line className="h-4 w-4" />
            {exporting ? '...' : 'Export'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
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

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase tracking-wide text-[#E91E63]">
              <tr>
                <th className="w-16 px-4 py-3 text-center">Sr No.</th>
                <th className="px-4 py-3">Branch Name</th>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Taxable Amount</th>
                <th className="px-4 py-3 text-right">Tax Amount</th>
                <th className="px-4 py-3 text-right">CGST</th>
                <th className="px-4 py-3 text-right">SGST</th>
                <th className="px-4 py-3 text-right">IGST</th>
                <th className="px-4 py-3 text-right">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={10} className="px-4 py-3"><div className="h-4 rounded bg-[#F1F5F9]" /></td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-xs font-semibold text-[#6B7280]">
                    No brand sales summary records found.
                  </td>
                </tr>
              ) : (
                items.map((row, idx) => (
                  <tr key={`${row.branch_name}-${row.brand}-${idx}`} className={idx % 2 === 1 ? 'bg-[#FFFBF6] hover:bg-[#EBF7F4]/40' : 'bg-white hover:bg-[#EBF7F4]/40'}>
                    <td className="px-4 py-2.5 text-center font-bold text-[#545454]">{row.sr_no}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#242424]">{row.branch_name}</td>
                    <td className="px-4 py-2.5 font-bold text-[#057A70]">{row.brand}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{Number(row.qty || 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{fmtInr(row.taxable_amount)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{fmtInr(row.tax_amount)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{fmtInr(row.cgst)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{fmtInr(row.sgst)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{fmtInr(row.igst)}</td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-[#242424]">{fmtInr(row.total_amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
            {items.length > 0 && (
              <tfoot className="border-t-2 border-[#3C9F89] bg-[#EBF7F4] text-xs font-extrabold text-[#057A70]">
                <tr>
                  <td colSpan={3} className="px-4 py-3 text-right uppercase">Grand Total</td>
                  <td className="px-4 py-3 text-right">{summary.qty.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(summary.taxable)}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(summary.taxAmount)}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(summary.cgst)}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(summary.sgst)}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(summary.igst)}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(summary.totalAmount)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBEB] bg-[#F8FAFC] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#545454]">
            <span>Showing {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} entries</span>
            <select value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }} className="rounded-lg border border-[#EBEBEB] bg-white px-2 py-1 text-xs font-bold">
              {[10, 25, 50, 100].map((sz) => <option key={sz} value={sz}>{sz} / page</option>)}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white hover:bg-[#EBF7F4] disabled:opacity-40"><RiArrowLeftSLine className="h-4 w-4" /></button>
            <span className="px-2 font-bold">Page {page} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBEBEB] bg-white hover:bg-[#EBF7F4] disabled:opacity-40"><RiArrowRightSLine className="h-4 w-4" /></button>
          </div>
        </div>
      </div>
    </div>
  );
};
