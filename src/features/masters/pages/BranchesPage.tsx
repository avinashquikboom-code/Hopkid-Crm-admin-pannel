import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiArrowUpSLine,
  RiBuilding2Line,
  RiCloseLine,
  RiDeleteBinLine,
  RiDownload2Line,
  RiEditLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiRefreshLine,
  RiSearchLine,
  RiStore2Line,
} from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatNumber } from '@/shared/lib/format';
import { branchesApi } from '@/features/masters/api';

interface BranchDependencies {
  users: number;
  invoices: number;
  variants: number;
  registers: number;
}

interface BranchRecord {
  id: number;
  code: string;
  branchCode?: string;
  name: string;
  branchName?: string;
  company_name?: string | null;
  type: string;
  phone: string | null;
  email: string | null;
  contact_person_name?: string | null;
  contact_person_mobile?: string | null;
  contact_person_email?: string | null;
  address: string | null;
  country?: string | null;
  city: string | null;
  state: string | null;
  state_code?: string | null;
  pincode?: string | null;
  gstin: string | null;
  pan_number?: string | null;
  logo_url?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  bill_prefix?: string | null;
  credit_note_prefix?: string | null;
  exchange_prefix?: string | null;
  google_review_link?: string | null;
  stock_tally_barcode?: boolean;
  scan_barcode?: boolean;
  is_default: number;
  active: number;
  status: 'ACTIVE' | 'INACTIVE';
  pos_login_enabled?: boolean;
  pos_last_login_at?: string | null;
  createdAt?: string;
  updatedAt?: string;
  dependencies?: BranchDependencies;
}

interface BranchStats {
  total: number;
  active: number;
  inactive: number;
  offices: number;
  retailStores: number;
  warehouses: number;
}

type SortField = 'code' | 'name' | 'company_name' | 'type' | 'phone' | 'city' | 'state' | 'active' | 'createdAt';

export const BranchesPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const canCreate = hasPermission('masters', 'canCreate');
  const canEdit = hasPermission('masters', 'canEdit');
  const canDelete = hasPermission('masters', 'canDelete');

  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [companies, setCompanies] = useState<string[]>([]);
  const [stats, setStats] = useState<BranchStats>({
    total: 0,
    active: 0,
    inactive: 0,
    offices: 0,
    retailStores: 0,
    warehouses: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [viewBranch, setViewBranch] = useState<BranchRecord | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<BranchRecord | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    branchesApi
      .companies()
      .then((res) => {
        const items = (res.data || res.items || []) as Array<{ name: string }>;
        setCompanies(items.map((c) => c.name));
      })
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '10',
        status: statusFilter,
        type: typeFilter,
        sortBy,
        sortOrder,
      });
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (companyFilter && companyFilter !== 'ALL') qs.set('company', companyFilter);
      if (cityFilter) qs.set('city', cityFilter);

      const [listRes, statsRes] = await Promise.all([
        branchesApi.list(qs),
        branchesApi.stats(),
      ]);
      const listData = listRes.data || listRes;
      const statsData = statsRes.data || statsRes;

      setBranches(listData.items || []);
      setTotal(Number(listData.pagination?.total ?? listData.total ?? 0));
      setTotalPages(Number(listData.pagination?.totalPages ?? listData.totalPages ?? 1));
      setCities(listData.filterOptions?.cities || []);
      setStats({
        total: Number(statsData.total || 0),
        active: Number(statsData.active || 0),
        inactive: Number(statsData.inactive || 0),
        offices: Number(statsData.offices || 0),
        retailStores: Number(statsData.retailStores || 0),
        warehouses: Number(statsData.warehouses || 0),
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to load branches from server');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, typeFilter, companyFilter, debouncedSearch, cityFilter, sortBy, sortOrder]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) return null;
    return sortOrder === 'asc' ? (
      <RiArrowUpSLine className="inline h-3.5 w-3.5 text-[#057A70]" />
    ) : (
      <RiArrowDownSLine className="inline h-3.5 w-3.5 text-[#057A70]" />
    );
  };

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
    setCompanyFilter('ALL');
    setCityFilter('');
    setPage(1);
  };

  const handleViewBranch = async (branch: BranchRecord) => {
    setViewBranch(branch);
    try {
      const res = await branchesApi.get(branch.id);
      const detail = res.data || res.item;
      if (detail) setViewBranch(detail);
    } catch {
      // Keep row snapshot
    }
  };

  const handleDeactivate = async (branch: BranchRecord) => {
    setActingId(branch.id);
    try {
      await branchesApi.deactivate(branch.id);
      showToast(`${branch.name} deactivated safely (history preserved)`);
      setConfirmDeactivate(null);
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to deactivate branch', 'error');
    } finally {
      setActingId(null);
    }
  };

  const handleActivate = async (branch: BranchRecord) => {
    setActingId(branch.id);
    try {
      await branchesApi.activate(branch.id);
      showToast(`${branch.name} activated`);
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to activate branch', 'error');
    } finally {
      setActingId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Branch Code',
      'Branch Name',
      'Company',
      'Branch Type',
      'Mobile Number',
      'Email',
      'City',
      'State',
      'Pincode',
      'GSTIN',
      'PAN',
      'Status',
      'Created Date',
    ];
    const rows = branches.map((b) => [
      b.code,
      b.name,
      b.company_name || '',
      b.type,
      b.phone || '',
      b.email || '',
      b.city || '',
      b.state || '',
      b.pincode || '',
      b.gstin || '',
      b.pan_number || '',
      b.status,
      formatDate(b.createdAt),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-branches-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasFilters =
    Boolean(debouncedSearch) ||
    statusFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    companyFilter !== 'ALL' ||
    Boolean(cityFilter);

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
            Branch Master Records
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#545454]">
            Manage head offices, regional offices, local branches and POS store access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-60"
          >
            <RiRefreshLine className={`h-4 w-4 text-[#3C9F89] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={branches.length === 0}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-50"
          >
            <RiDownload2Line className="h-4 w-4 text-[#3C9F89]" />
            Export
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => navigate('/masters/branches/new')}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#057A70]"
            >
              <RiAddLine className="h-4 w-4" />
              Add Branch
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[11px] font-bold text-[#057A70]">
            Total Branches
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#242424] tabular-nums">
            {formatNumber(stats.total)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[11px] font-bold text-[#057A70]">
            Active
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#057A70] tabular-nums">
            {formatNumber(stats.active)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#FFF2F6] px-2 py-0.5 text-[11px] font-bold text-[#A7144C]">
            Inactive
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#A7144C] tabular-nums">
            {formatNumber(stats.inactive)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#CECAF5] px-2 py-0.5 text-[11px] font-bold text-[#242424]">
            Offices
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#242424] tabular-nums">
            {formatNumber(stats.offices)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#F1F3CD] px-2 py-0.5 text-[11px] font-bold text-[#242424]">
            Local / Stores
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#242424] tabular-nums">
            {formatNumber(stats.retailStores)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search code, name, company, city, phone..."
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>

          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="ALL">All Companies</option>
            {companies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="ALL">All Types</option>
            <option value="Head Office">Head Office</option>
            <option value="Regional Office">Regional Office</option>
            <option value="Local Branch">Local Branch</option>
            <option value="Retail Store">Retail Store</option>
            <option value="Warehouse">Warehouse</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
            >
              <option value="">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="shrink-0 rounded-xl border border-[#EBEBEB] bg-white px-2.5 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3B8CC] bg-[#FFF2F6] px-4 py-3 text-xs font-semibold text-[#A7144C]">
          <div className="flex items-center gap-2">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="rounded-xl bg-[#A7144C] px-3 py-1.5 font-bold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* Responsive Table */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] text-[11px] font-extrabold uppercase text-[#545454]">
                <th className="cursor-pointer py-2.5 pr-3 hover:text-[#057A70]" onClick={() => handleSort('code')}>
                  Branch Code {renderSortIcon('code')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('name')}>
                  Branch Name {renderSortIcon('name')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('company_name')}>
                  Company {renderSortIcon('company_name')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('type')}>
                  Branch Type {renderSortIcon('type')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('phone')}>
                  Mobile Number {renderSortIcon('phone')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('city')}>
                  City {renderSortIcon('city')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('state')}>
                  State {renderSortIcon('state')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('active')}>
                  Status {renderSortIcon('active')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('createdAt')}>
                  Created Date {renderSortIcon('createdAt')}
                </th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading && branches.length === 0 ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={10} className="py-3">
                      <div className="h-6 animate-pulse rounded-lg bg-[#F1F5F9]" />
                    </td>
                  </tr>
                ))
              ) : branches.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center">
                    <p className="text-xs font-semibold text-[#545454]">
                      {hasFilters
                        ? 'No branches match your search or filter criteria.'
                        : 'No branches created yet.'}
                    </p>
                    {!hasFilters && canCreate && (
                      <button
                        type="button"
                        onClick={() => navigate('/masters/branches/new')}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#057A70]"
                      >
                        <RiAddLine className="h-3.5 w-3.5" />
                        Add Branch
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                branches.map((branch) => (
                  <tr key={branch.id} className="transition-colors hover:bg-[#F8FAFC]">
                    <td className="py-3 pr-3 font-mono font-extrabold text-[#057A70]">{branch.code}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2 font-bold text-[#242424]">
                        {branch.logo_url ? (
                          <img
                            src={branch.logo_url}
                            alt=""
                            className="h-6 w-6 rounded-md border border-[#EBEBEB] object-contain"
                          />
                        ) : branch.type === 'Head Office' || branch.type === 'Regional Office' || branch.type === 'Warehouse' ? (
                          <RiBuilding2Line className="h-3.5 w-3.5 shrink-0 text-[#545454]" />
                        ) : (
                          <RiStore2Line className="h-3.5 w-3.5 shrink-0 text-[#3C9F89]" />
                        )}
                        <span>{branch.name}</span>
                        {branch.is_default === 1 && (
                          <span className="rounded-md bg-[#EBF7F4] px-1.5 py-0.5 text-[10px] font-bold text-[#057A70]">
                            Default
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{branch.company_name || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{branch.type}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{branch.phone || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{branch.city || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{branch.state || '—'}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          branch.active === 1
                            ? 'bg-[#EBF7F4] text-[#057A70]'
                            : 'bg-[#FFF2F6] text-[#A7144C]'
                        }`}
                      >
                        {branch.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{formatDate(branch.createdAt)}</td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleViewBranch(branch)}
                          title="View Details"
                          className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
                        >
                          <RiEyeLine className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => navigate(`/masters/branches/${branch.id}/edit`)}
                            title="Edit Branch"
                            className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
                          >
                            <RiEditLine className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {(canDelete || canEdit) && (
                          <button
                            type="button"
                            disabled={actingId === branch.id}
                            onClick={() =>
                              branch.active === 1
                                ? setConfirmDeactivate(branch)
                                : handleActivate(branch)
                            }
                            title={branch.active === 1 ? 'Deactivate Branch' : 'Activate Branch'}
                            className={`rounded-lg p-1.5 ${
                              branch.active === 1
                                ? 'text-[#A7144C] hover:bg-[#FFF2F6]'
                                : 'text-[#057A70] hover:bg-[#EBF7F4]'
                            }`}
                          >
                            <RiDeleteBinLine className="h-3.5 w-3.5" />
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
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EBEBEB] pt-3 text-xs font-semibold text-[#545454]">
          <span>
            Page {page} of {totalPages} · {formatNumber(total)} total
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#EBEBEB] px-3 py-1 font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex items-center gap-1 rounded-lg border border-[#EBEBEB] px-3 py-1 font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
            >
              Next
              <RiArrowRightSLine className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* View Branch Details Right-Side Drawer */}
      {viewBranch && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setViewBranch(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4">
              <div className="flex items-center gap-3">
                {viewBranch.logo_url && (
                  <img
                    src={viewBranch.logo_url}
                    alt={viewBranch.name}
                    className="h-10 w-10 rounded-xl border border-[#EBEBEB] object-contain p-0.5"
                  />
                )}
                <div>
                  <h3 className="font-brand text-lg font-extrabold text-[#242424]">
                    {viewBranch.name}
                  </h3>
                  <p className="text-xs font-semibold text-[#057A70]">
                    {viewBranch.code} · {viewBranch.type}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewBranch(null)}
                className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F8FAFC]"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Company</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewBranch.company_name || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Status</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewBranch.status}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">GST Number</span>
                  <p className="mt-1 font-mono font-bold text-[#242424]">{viewBranch.gstin || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">PAN Number</span>
                  <p className="mt-1 font-mono font-bold text-[#242424]">{viewBranch.pan_number || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Branch Mobile</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewBranch.phone || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Branch Email</span>
                  <p className="mt-1 truncate font-bold text-[#242424]">{viewBranch.email || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Contact Person</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewBranch.contact_person_name || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Contact Mobile</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewBranch.contact_person_mobile || '—'}</p>
                </div>
                <div className="col-span-2 rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Location</span>
                  <p className="mt-1 font-bold text-[#242424]">
                    {[viewBranch.city, viewBranch.state, viewBranch.country].filter(Boolean).join(', ') || '—'}
                    {viewBranch.state_code ? ` (Code: ${viewBranch.state_code})` : ''}
                    {viewBranch.pincode ? ` - ${viewBranch.pincode}` : ''}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Prefixes</span>
                  <p className="mt-1 font-mono text-[11px] font-bold text-[#242424]">
                    Bill: {viewBranch.bill_prefix || '—'} · CN: {viewBranch.credit_note_prefix || '—'} · Ex: {viewBranch.exchange_prefix || '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Stock Transfer</span>
                  <p className="mt-1 font-bold text-[#242424]">
                    Tally: {viewBranch.stock_tally_barcode ? 'On' : 'Off'} · Scan: {viewBranch.scan_barcode ? 'On' : 'Off'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">POS Store Login</span>
                  <p className={`mt-1 font-bold ${viewBranch.pos_login_enabled ? 'text-[#057A70]' : 'text-[#6B7280]'}`}>
                    {viewBranch.pos_login_enabled ? 'Enabled' : 'Disabled'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Created</span>
                  <p className="mt-1 font-bold text-[#242424]">{formatDate(viewBranch.createdAt)}</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#EBEBEB] p-3">
                <span className="text-[11px] font-bold uppercase text-[#545454]">Address</span>
                <p className="mt-1 font-semibold text-[#242424]">{viewBranch.address || '—'}</p>
              </div>

              {viewBranch.google_review_link && (
                <div className="rounded-xl border border-[#EBEBEB] p-3">
                  <span className="text-[11px] font-bold uppercase text-[#545454]">Google Review Link</span>
                  <a
                    href={viewBranch.google_review_link}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block truncate font-semibold text-[#057A70] underline"
                  >
                    {viewBranch.google_review_link}
                  </a>
                </div>
              )}

              {viewBranch.dependencies && (
                <div className="space-y-2 rounded-xl border border-[#EBEBEB] p-3">
                  <span className="text-[11px] font-bold uppercase text-[#545454]">
                    Linked Operations
                  </span>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="rounded-lg bg-[#EBF7F4] p-2.5">
                      <span className="text-[11px] text-[#545454]">Users</span>
                      <p className="font-extrabold text-[#057A70]">{viewBranch.dependencies.users}</p>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                      <span className="text-[11px] text-[#545454]">POS Invoices</span>
                      <p className="font-extrabold text-[#242424]">{viewBranch.dependencies.invoices}</p>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                      <span className="text-[11px] text-[#545454]">Inventory SKUs</span>
                      <p className="font-extrabold text-[#242424]">{viewBranch.dependencies.variants}</p>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                      <span className="text-[11px] text-[#545454]">POS Registers</span>
                      <p className="font-extrabold text-[#242424]">{viewBranch.dependencies.registers}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {canEdit && (
              <div className="flex justify-end border-t border-[#EBEBEB] px-5 py-3">
                <button
                  type="button"
                  onClick={() => {
                    const id = viewBranch.id;
                    setViewBranch(null);
                    navigate(`/masters/branches/${id}/edit`);
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white hover:bg-[#057A70]"
                >
                  <RiEditLine className="h-3.5 w-3.5" />
                  Edit Branch
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Modal */}
      {confirmDeactivate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setConfirmDeactivate(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-brand text-base font-extrabold text-[#242424]">
              Deactivate Branch?
            </h3>
            <p className="mt-2 text-xs font-semibold text-[#545454]">
              <strong>{confirmDeactivate.name}</strong> ({confirmDeactivate.code}) will be marked inactive. Linked employees, POS invoices, and inventory records will be preserved safely.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeactivate(null)}
                className="rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#545454]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actingId === confirmDeactivate.id}
                onClick={() => handleDeactivate(confirmDeactivate)}
                className="rounded-xl bg-[#A7144C] px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
              >
                {actingId === confirmDeactivate.id ? 'Deactivating...' : 'Deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
