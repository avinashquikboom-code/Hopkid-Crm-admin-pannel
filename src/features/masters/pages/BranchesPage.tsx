import React, { useCallback, useEffect, useState } from 'react';
import {
  RiAddLine,
  RiArrowRightSLine,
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
import { apiRequest } from '@/shared/api/client';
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
  name: string;
  type: 'Retail Store' | 'Warehouse' | string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  gstin: string | null;
  is_default: number;
  active: number;
  status: 'ACTIVE' | 'INACTIVE';
  pos_login_enabled?: boolean;
  pos_last_login_at?: string | null;
  hasPosPassword?: boolean;
  createdAt?: string;
  updatedAt?: string;
  dependencies?: BranchDependencies;
}

interface BranchStats {
  total: number;
  active: number;
  inactive: number;
  retailStores: number;
  warehouses: number;
}

interface BranchFormState {
  code: string;
  name: string;
  type: 'Retail Store' | 'Warehouse';
  status: 'ACTIVE' | 'INACTIVE';
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  gstin: string;
  enablePosLogin: boolean;
  hasExistingPosPassword: boolean;
  posPassword: string;
  posConfirmPassword: string;
}

const EMPTY_FORM: BranchFormState = {
  code: '',
  name: '',
  type: 'Retail Store',
  status: 'ACTIVE',
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  gstin: '',
  enablePosLogin: false,
  hasExistingPosPassword: false,
  posPassword: '',
  posConfirmPassword: '',
};

const GSTIN_RE = /^[0-9A-Z]{15}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;

export const BranchesPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const canCreate = hasPermission('masters', 'canCreate');
  const canEdit = hasPermission('masters', 'canEdit');
  const canDelete = hasPermission('masters', 'canDelete');

  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [stats, setStats] = useState<BranchStats>({
    total: 0,
    active: 0,
    inactive: 0,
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
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Retail Store' | 'Warehouse'>('ALL');
  const [cityFilter, setCityFilter] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<BranchFormState>(EMPTY_FORM);
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '10',
        status: statusFilter,
        type: typeFilter,
      });
      if (debouncedSearch) qs.set('search', debouncedSearch);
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
        retailStores: Number(statsData.retailStores || 0),
        warehouses: Number(statsData.warehouses || 0),
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to load branches from server');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, typeFilter, debouncedSearch, cityFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
    setCityFilter('');
    setPage(1);
  };

  const openAddDrawer = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDirty(false);
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = async (branch: BranchRecord) => {
    setEditingId(branch.id);
    setForm({
      code: branch.code || '',
      name: branch.name || '',
      type: branch.type === 'Warehouse' ? 'Warehouse' : 'Retail Store',
      status: branch.active === 1 ? 'ACTIVE' : 'INACTIVE',
      phone: branch.phone || '',
      email: branch.email || '',
      address: branch.address || '',
      city: branch.city || '',
      state: branch.state || '',
      gstin: branch.gstin || '',
      enablePosLogin: Boolean(branch.pos_login_enabled),
      hasExistingPosPassword: Boolean(branch.hasPosPassword),
      posPassword: '',
      posConfirmPassword: '',
    });
    setDirty(false);
    setFormError(null);
    setDrawerOpen(true);

    try {
      const res = await branchesApi.get(branch.id);
      const d: BranchRecord | undefined = res.data || res.item;
      if (d) {
        setForm({
          code: d.code || '',
          name: d.name || '',
          type: d.type === 'Warehouse' ? 'Warehouse' : 'Retail Store',
          status: d.active === 1 ? 'ACTIVE' : 'INACTIVE',
          phone: d.phone || '',
          email: d.email || '',
          address: d.address || '',
          city: d.city || '',
          state: d.state || '',
          gstin: d.gstin || '',
          enablePosLogin: Boolean(d.pos_login_enabled),
          hasExistingPosPassword: Boolean(d.hasPosPassword),
          posPassword: '',
          posConfirmPassword: '',
        });
      }
    } catch {
      // Keep row snapshot if refresh fails
    }
  };

  const closeDrawer = () => {
    if (saving) return;
    if (dirty && !window.confirm('You have unsaved changes. Discard them?')) return;
    setDrawerOpen(false);
    setDirty(false);
  };

  const updateField = <K extends keyof BranchFormState>(key: K, value: BranchFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (formError) setFormError(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const code = form.code.trim().toUpperCase();
    const name = form.name.trim();
    const phone = form.phone.trim();
    const email = form.email.trim().toLowerCase();
    const gstin = form.gstin.trim().toUpperCase();

    if (!code) {
      setFormError('Branch code is required.');
      return;
    }
    if (!name) {
      setFormError('Branch name is required.');
      return;
    }
    if (phone && !PHONE_RE.test(phone)) {
      setFormError('Please enter a valid phone number.');
      return;
    }
    if (email && !EMAIL_RE.test(email)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (gstin && !GSTIN_RE.test(gstin)) {
      setFormError('GSTIN must be a valid 15-character alphanumeric code.');
      return;
    }
    if (form.enablePosLogin) {
      const needsPassword = !editingId || !form.hasExistingPosPassword;
      if (needsPassword && form.posPassword.length < 6) {
        setFormError('POS Login Password (min 6 characters) is required when POS Store Login is enabled.');
        return;
      }
      if (form.posPassword && form.posPassword.length < 6) {
        setFormError('POS Login Password must be at least 6 characters.');
        return;
      }
      if ((form.posPassword || form.posConfirmPassword) && form.posPassword !== form.posConfirmPassword) {
        setFormError('POS Login Password and Confirm Password do not match.');
        return;
      }
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        code,
        name,
        type: form.type,
        status: form.status,
        phone,
        email,
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        gstin,
        pos_login_enabled: form.enablePosLogin,
        ...(form.posPassword ? { pos_password: form.posPassword } : {}),
      };

      if (editingId) {
        await apiRequest(`/branches/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Branch updated successfully');
      } else {
        await branchesApi.create(payload);
        showToast('Branch created successfully');
      }

      setDirty(false);
      setDrawerOpen(false);
      loadData();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save branch');
    } finally {
      setSaving(false);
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
    const header = ['Branch Code', 'Branch Name', 'Type', 'City', 'State', 'Phone', 'Email', 'GSTIN', 'Status'];
    const rows = branches.map((b) => [
      b.code,
      b.name,
      b.type,
      b.city || '',
      b.state || '',
      b.phone || '',
      b.email || '',
      b.gstin || '',
      b.status,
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

  const hasFilters = Boolean(debouncedSearch) || statusFilter !== 'ALL' || typeFilter !== 'ALL' || Boolean(cityFilter);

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
            Branch Management
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#545454]">
            Manage retail stores, warehouses and branch operations.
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
              onClick={openAddDrawer}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#057A70]"
            >
              <RiAddLine className="h-4 w-4" />
              Add Branch
            </button>
          )}
        </div>
      </div>

      {/* Live Summary Cards */}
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
            Active Branches
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#057A70] tabular-nums">
            {formatNumber(stats.active)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#FFF2F6] px-2 py-0.5 text-[11px] font-bold text-[#A7144C]">
            Inactive Branches
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#A7144C] tabular-nums">
            {formatNumber(stats.inactive)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#F1F3CD] px-2 py-0.5 text-[11px] font-bold text-[#242424]">
            Retail Stores
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#242424] tabular-nums">
            {formatNumber(stats.retailStores)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#CECAF5] px-2 py-0.5 text-[11px] font-bold text-[#242424]">
            Warehouses
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#242424] tabular-nums">
            {formatNumber(stats.warehouses)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by branch name, code, city, phone..."
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>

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

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'ALL' | 'Retail Store' | 'Warehouse');
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="ALL">All Types</option>
            <option value="Retail Store">Retail Store</option>
            <option value="Warehouse">Warehouse</option>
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
                className="shrink-0 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]"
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

      {/* Table */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] text-[11px] font-extrabold uppercase text-[#545454]">
                <th className="py-2.5 pr-3">Branch Code</th>
                <th className="py-2.5 px-3">Branch Name</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">City</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3">GSTIN</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading && branches.length === 0 ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={8} className="py-3">
                      <div className="h-6 animate-pulse rounded-lg bg-[#F1F5F9]" />
                    </td>
                  </tr>
                ))
              ) : branches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <p className="text-xs font-semibold text-[#545454]">
                      {hasFilters
                        ? 'No branches match your search or filter criteria.'
                        : 'No branches created yet.'}
                    </p>
                    {!hasFilters && canCreate && (
                      <button
                        type="button"
                        onClick={openAddDrawer}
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
                    <td className="py-3 pr-3 font-extrabold text-[#057A70]">{branch.code}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2 font-bold text-[#242424]">
                        {branch.type === 'Warehouse' ? (
                          <RiBuilding2Line className="h-3.5 w-3.5 text-[#545454]" />
                        ) : (
                          <RiStore2Line className="h-3.5 w-3.5 text-[#3C9F89]" />
                        )}
                        <span>{branch.name}</span>
                        {branch.is_default === 1 && (
                          <span className="rounded-md bg-[#EBF7F4] px-1.5 py-0.5 text-[10px] font-bold text-[#057A70]">
                            Default
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{branch.type}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{branch.city || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{branch.phone || '—'}</td>
                    <td className="py-3 px-3 font-mono text-[11px] font-semibold text-[#545454]">
                      {branch.gstin || '—'}
                    </td>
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
                            onClick={() => openEditDrawer(branch)}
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

      {/* Add / Edit Right-Side Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={closeDrawer}>
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4">
              <div>
                <h3 className="font-brand text-lg font-extrabold text-[#242424]">
                  {editingId ? 'Edit Branch' : 'Add Branch'}
                </h3>
                <p className="text-xs font-semibold text-[#545454]">
                  Configure retail store or warehouse details
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={closeDrawer}
                className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F8FAFC]"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-semibold text-rose-800"
                  >
                    <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <h4 className="text-[11px] font-extrabold uppercase text-[#545454]">
                    Basic Information
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#545454]">Branch Code *</label>
                      <input
                        value={form.code}
                        onChange={(e) => updateField('code', e.target.value.toUpperCase())}
                        placeholder="HK-MUM-02"
                        className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#545454]">Branch Name *</label>
                      <input
                        value={form.name}
                        onChange={(e) => updateField('name', e.target.value)}
                        placeholder="Hopkid Store - Pune"
                        className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#545454]">Branch Type</label>
                      <select
                        value={form.type}
                        onChange={(e) => updateField('type', e.target.value as 'Retail Store' | 'Warehouse')}
                        className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
                      >
                        <option value="Retail Store">Retail Store</option>
                        <option value="Warehouse">Warehouse</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#545454]">Status</label>
                      <select
                        value={form.status}
                        onChange={(e) => updateField('status', e.target.value as 'ACTIVE' | 'INACTIVE')}
                        className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 border-t border-[#EBEBEB] pt-4">
                  <h4 className="text-[11px] font-extrabold uppercase text-[#545454]">
                    Contact &amp; Location
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#545454]">Phone Number</label>
                      <input
                        value={form.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        placeholder="9820112233"
                        className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#545454]">Email</label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        placeholder="store@hopkid.in"
                        className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#545454]">City</label>
                      <input
                        value={form.city}
                        onChange={(e) => updateField('city', e.target.value)}
                        placeholder="Mumbai"
                        className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#545454]">State</label>
                      <input
                        value={form.state}
                        onChange={(e) => updateField('state', e.target.value)}
                        placeholder="Maharashtra"
                        className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#545454]">Address</label>
                    <textarea
                      rows={3}
                      value={form.address}
                      onChange={(e) => updateField('address', e.target.value)}
                      placeholder="Full street address..."
                      className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-3 border-t border-[#EBEBEB] pt-4">
                  <h4 className="text-[11px] font-extrabold uppercase text-[#545454]">
                    Tax Information
                  </h4>
                  <div>
                    <label className="mb-1 block font-bold text-[#545454]">GSTIN (15 characters)</label>
                    <input
                      maxLength={15}
                      value={form.gstin}
                      onChange={(e) => updateField('gstin', e.target.value.toUpperCase())}
                      placeholder="27AABCH1234F1Z5"
                      className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-mono font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                    />
                  </div>
                </div>

                {/* POS Store Login Configuration */}
                <div className="space-y-3 rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/50 p-3.5">
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <div>
                      <span className="block text-xs font-extrabold text-[#057A70]">
                        Enable POS Store Login
                      </span>
                      <span className="block text-[11px] text-[#545454]">
                        Allow this store to sign in directly on the POS screen.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.enablePosLogin}
                      onChange={(e) => updateField('enablePosLogin', e.target.checked as any)}
                      className="h-4 w-4 accent-[#3C9F89]"
                    />
                  </label>

                  {form.enablePosLogin && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-[#242424]">
                          {editingId ? 'New POS Password (optional)' : 'POS Login Password *'}
                        </label>
                        <input
                          type="password"
                          value={form.posPassword}
                          onChange={(e) => updateField('posPassword', e.target.value)}
                          placeholder="Min 6 characters"
                          className="w-full rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-[#242424]">
                          Confirm Password
                        </label>
                        <input
                          type="password"
                          value={form.posConfirmPassword}
                          onChange={(e) => updateField('posConfirmPassword', e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#EBEBEB] px-5 py-3.5 text-xs">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeDrawer}
                  className="rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 font-bold text-[#545454] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 font-bold text-white hover:bg-[#057A70] disabled:opacity-60"
                >
                  {saving && <RiRefreshLine className="h-3.5 w-3.5 animate-spin" />}
                  <span>{saving ? 'Saving...' : editingId ? 'Update Branch' : 'Create Branch'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Branch Details Right-Side Drawer */}
      {viewBranch && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setViewBranch(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4">
              <div>
                <h3 className="font-brand text-lg font-extrabold text-[#242424]">
                  {viewBranch.name}
                </h3>
                <p className="text-xs font-semibold text-[#057A70]">
                  {viewBranch.code} · {viewBranch.type}
                </p>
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
                  <span className="text-[11px] font-semibold text-[#545454]">Status</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewBranch.status}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">GSTIN</span>
                  <p className="mt-1 font-mono font-bold text-[#242424]">{viewBranch.gstin || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Phone</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewBranch.phone || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Email</span>
                  <p className="mt-1 truncate font-bold text-[#242424]">{viewBranch.email || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">City / State</span>
                  <p className="mt-1 font-bold text-[#242424]">
                    {[viewBranch.city, viewBranch.state].filter(Boolean).join(', ') || '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">POS Store Login</span>
                  <p className={`mt-1 font-bold ${viewBranch.pos_login_enabled ? 'text-[#057A70]' : 'text-[#6B7280]'}`}>
                    {viewBranch.pos_login_enabled ? 'Enabled' : 'Disabled'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Last POS Login</span>
                  <p className="mt-1 font-bold text-[#242424]">
                    {viewBranch.pos_last_login_at ? formatDate(viewBranch.pos_last_login_at) : 'Never'}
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
