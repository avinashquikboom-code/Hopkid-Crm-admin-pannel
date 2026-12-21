import React, { useCallback, useEffect, useState } from 'react';
import {
  RiAddLine,
  RiArrowRightSLine,
  RiCheckLine,
  RiCloseLine,
  RiEditLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiRefreshLine,
  RiSearchLine,
  RiUser3Line,
} from '../components/common/FaIcons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatCurrency, formatNumber } from '../services/api';

interface EmployeeRecord {
  id: number;
  employeeCode: string;
  name: string;
  designation: string;
  phone: string;
  email?: string;
  branchId: number | null;
  branchName: string;
  commissionPercentage: number;
  salary: number | null;
  salaryRestricted?: boolean;
  joiningDate: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface EmployeeStats {
  total: number;
  active: number;
  inactive: number;
}

interface EmployeeFormState {
  employeeCode: string;
  name: string;
  designation: string;
  phone: string;
  branchId: string;
  joiningDate: string;
  commissionPercentage: string;
  salary: string;
  status: 'ACTIVE' | 'INACTIVE';
}

const EMPTY_FORM: EmployeeFormState = {
  employeeCode: '',
  name: '',
  designation: 'Sales Executive',
  phone: '',
  branchId: '',
  joiningDate: '',
  commissionPercentage: '2',
  salary: '20000',
  status: 'ACTIVE',
};

export const EmployeesPage: React.FC = () => {
  const { branches, hasPermission } = useAuth();
  const { showToast } = useToast();

  const canCreate = hasPermission('masters', 'canCreate');
  const canEdit = hasPermission('masters', 'canEdit');

  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [designations, setDesignations] = useState<string[]>([]);
  const [stats, setStats] = useState<EmployeeStats>({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [branchFilter, setBranchFilter] = useState('');
  const [designationFilter, setDesignationFilter] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nextCodePreview, setNextCodePreview] = useState('');
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [viewEmployee, setViewEmployee] = useState<EmployeeRecord | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{ employee: EmployeeRecord; nextStatus: 'ACTIVE' | 'INACTIVE' } | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '20',
        status: statusFilter,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (branchFilter) qs.set('branchId', branchFilter);
      if (designationFilter) qs.set('designation', designationFilter);

      const [listRes, statsRes] = await Promise.all([
        apiRequest<any>(`/employees?${qs.toString()}`),
        apiRequest<any>('/employees/stats'),
      ]);
      const listData = listRes.data || listRes;
      const statsData = statsRes.data || statsRes;

      setEmployees(listData.employees || []);
      setTotal(Number(listData.pagination?.total || 0));
      setTotalPages(Number(listData.pagination?.totalPages || 1));
      setDesignations(listData.filterOptions?.designations || []);
      setStats({
        total: Number(statsData.total || 0),
        active: Number(statsData.active || 0),
        inactive: Number(statsData.inactive || 0),
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch, branchFilter, designationFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setBranchFilter('');
    setDesignationFilter('');
    setPage(1);
  };

  const openAddDrawer = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      branchId: branches[0]?.id ? String(branches[0].id) : '',
    });
    setFormError(null);
    setNextCodePreview('');
    setDrawerOpen(true);

    apiRequest<{ nextCode?: string; data?: { nextCode?: string } }>('/employees/next-code')
      .then((res) => {
        const preview = res.nextCode || res.data?.nextCode || '';
        if (preview) setNextCodePreview(preview);
      })
      .catch(() => setNextCodePreview(''));
  };

  const openEditDrawer = async (emp: EmployeeRecord) => {
    setEditingId(emp.id);
    setFormError(null);
    setForm({
      employeeCode: emp.employeeCode,
      name: emp.name,
      designation: emp.designation === '—' ? '' : emp.designation,
      phone: emp.phone || '',
      branchId: emp.branchId ? String(emp.branchId) : '',
      joiningDate: emp.joiningDate || '',
      commissionPercentage: String(emp.commissionPercentage ?? 0),
      salary: emp.salary !== null ? String(emp.salary) : '',
      status: emp.isActive ? 'ACTIVE' : 'INACTIVE',
    });
    setDrawerOpen(true);

    try {
      const res = await apiRequest<any>(`/employees/${emp.id}`);
      const d: EmployeeRecord | undefined = res.data || res.employee;
      if (d) {
        setForm({
          employeeCode: d.employeeCode,
          name: d.name,
          designation: d.designation === '—' ? '' : d.designation,
          phone: d.phone || '',
          branchId: d.branchId ? String(d.branchId) : '',
          joiningDate: d.joiningDate || '',
          commissionPercentage: String(d.commissionPercentage ?? 0),
          salary: d.salary !== null ? String(d.salary) : '',
          status: d.isActive ? 'ACTIVE' : 'INACTIVE',
        });
      }
    } catch {
      // Keep row snapshot if refresh fails
    }
  };

  const handleViewEmployee = async (emp: EmployeeRecord) => {
    setViewEmployee(emp);
    try {
      const res = await apiRequest<any>(`/employees/${emp.id}`);
      const detail = res.data || res.employee;
      if (detail) setViewEmployee(detail);
    } catch {
      // Keep row snapshot
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!form.name.trim()) {
      setFormError('Full name is required.');
      return;
    }
    if (form.phone.trim() && !/^[0-9+\-\s()]{7,20}$/.test(form.phone.trim())) {
      setFormError('Please enter a valid phone number.');
      return;
    }
    const commVal = Number(form.commissionPercentage || 0);
    if (!Number.isFinite(commVal) || commVal < 0 || commVal > 100) {
      setFormError('Commission percentage must be between 0 and 100.');
      return;
    }
    if (form.salary !== '') {
      const salVal = Number(form.salary);
      if (!Number.isFinite(salVal) || salVal < 0) {
        setFormError('Monthly salary must be a non-negative number.');
        return;
      }
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: form.name.trim(),
        designation: form.designation.trim() || 'Sales Executive',
        phone: form.phone.trim(),
        branchId: form.branchId ? Number(form.branchId) : null,
        joiningDate: form.joiningDate || null,
        commissionPercentage: commVal,
        ...(form.salary !== '' ? { salary: Number(form.salary) } : {}),
        status: form.status.toLowerCase(),
      };

      if (editingId) {
        await apiRequest(`/employees/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Employee updated successfully');
      } else {
        const res = await apiRequest<{ data?: EmployeeRecord; employee?: EmployeeRecord }>('/employees', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const createdCode = res.data?.employeeCode || res.employee?.employeeCode;
        showToast(
          createdCode
            ? `Employee created successfully (${createdCode})`
            : 'Employee created successfully'
        );
      }

      setDrawerOpen(false);
      loadData();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save employee');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!confirmToggle) return;
    const { employee, nextStatus } = confirmToggle;
    setTogglingId(employee.id);
    try {
      await apiRequest(`/employees/${employee.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast(
        nextStatus === 'ACTIVE'
          ? `${employee.name} activated successfully`
          : `${employee.name} deactivated successfully`
      );
      setConfirmToggle(null);
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update employee status', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const hasFilters = Boolean(debouncedSearch) || statusFilter !== 'ALL' || Boolean(branchFilter) || Boolean(designationFilter);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
            Employee Management
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#545454]">
            Manage employee lifecycle, status, branch assignments, and POS eligibility
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-60"
          >
            <RiRefreshLine className={`h-4 w-4 text-[#3C9F89] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={openAddDrawer}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#057A70] cursor-pointer"
            >
              <RiAddLine className="h-4 w-4" />
              Add Employee
            </button>
          )}
        </div>
      </div>

      {/* Live Stats Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[11px] font-bold text-[#057A70]">
            Total Employees
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#242424] tabular-nums">
            {formatNumber(stats.total)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[11px] font-bold text-[#057A70]">
            Active Employees
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#057A70] tabular-nums">
            {formatNumber(stats.active)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <span className="rounded-lg bg-[#FFF2F6] px-2 py-0.5 text-[11px] font-bold text-[#A7144C]">
            Inactive Employees
          </span>
          <p className="mt-3 text-xl font-extrabold text-[#A7144C] tabular-nums">
            {formatNumber(stats.inactive)}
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
              placeholder="Search by employee name, code, or phone..."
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
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={designationFilter}
              onChange={(e) => {
                setDesignationFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
            >
              <option value="">All Designations</option>
              {designations.map((d) => (
                <option key={d} value={d}>
                  {d}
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

      {/* Error */}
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
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] text-[11px] font-extrabold uppercase text-[#545454]">
                <th className="py-2.5 pr-3">Code</th>
                <th className="py-2.5 px-3">Employee Name</th>
                <th className="py-2.5 px-3">Designation</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3">Branch</th>
                <th className="py-2.5 px-3">Commission %</th>
                <th className="py-2.5 px-3">Salary</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading && employees.length === 0 ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={9} className="py-3">
                      <div className="h-6 animate-pulse rounded-lg bg-[#F1F5F9]" />
                    </td>
                  </tr>
                ))
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF7F4] text-[#3C9F89]">
                      <RiUser3Line className="h-5 w-5" />
                    </div>
                    <p className="mt-3 text-xs font-semibold text-[#545454]">
                      {hasFilters ? 'No employees match your filters.' : 'No employees found.'}
                    </p>
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="transition-colors hover:bg-[#F8FAFC]">
                    <td className="py-3 pr-3 font-extrabold text-[#057A70]">{emp.employeeCode}</td>
                    <td className="py-3 px-3 font-bold text-[#242424]">{emp.name}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{emp.designation}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{emp.phone || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">
                      {emp.branchName || 'Unassigned'}
                    </td>
                    <td className="py-3 px-3 font-bold text-[#242424] tabular-nums">
                      {Number(emp.commissionPercentage || 0).toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 font-bold text-[#242424] tabular-nums">
                      {emp.salaryRestricted || emp.salary === null ? (
                        <span className="rounded-lg bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#64748B]">
                          Restricted
                        </span>
                      ) : (
                        formatCurrency(emp.salary)
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          emp.isActive ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-[#FFF2F6] text-[#A7144C]'
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleViewEmployee(emp)}
                          title="View Employee"
                          className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70] cursor-pointer"
                        >
                          <RiEyeLine className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditDrawer(emp)}
                            title="Edit Employee"
                            className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70] cursor-pointer"
                          >
                            <RiEditLine className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            disabled={togglingId === emp.id}
                            onClick={() =>
                              setConfirmToggle({
                                employee: emp,
                                nextStatus: emp.isActive ? 'INACTIVE' : 'ACTIVE',
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                              emp.isActive
                                ? 'border-rose-200 bg-rose-50 text-[#A7144C] hover:bg-rose-100'
                                : 'border-[#3C9F89]/30 bg-[#EBF7F4] text-[#057A70] hover:bg-[#DDF2EC]'
                            }`}
                          >
                            {emp.isActive ? (
                              <>Deactivate</>
                            ) : (
                              <>
                                <RiCheckLine className="h-3 w-3" />
                                Activate
                              </>
                            )}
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

      {/* View Employee Details Right-Side Drawer */}
      {viewEmployee && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setViewEmployee(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4">
              <div>
                <h3 className="font-brand text-lg font-extrabold text-[#242424]">
                  {viewEmployee.name}
                </h3>
                <p className="text-xs font-semibold text-[#057A70]">
                  Code: {viewEmployee.employeeCode} · {viewEmployee.designation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewEmployee(null)}
                className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F8FAFC]"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Employee Code</span>
                  <p className="mt-1 font-extrabold text-[#057A70]">{viewEmployee.employeeCode}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Status</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewEmployee.status}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Phone</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewEmployee.phone || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Branch</span>
                  <p className="mt-1 font-bold text-[#242424]">
                    {viewEmployee.branchName || 'Unassigned'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Joining Date</span>
                  <p className="mt-1 font-bold text-[#242424]">{formatDate(viewEmployee.joiningDate)}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Commission %</span>
                  <p className="mt-1 font-bold text-[#057A70]">
                    {Number(viewEmployee.commissionPercentage || 0).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3 col-span-2">
                  <span className="text-[11px] font-semibold text-[#545454]">Monthly Salary</span>
                  <p className="mt-1 font-bold text-[#242424]">
                    {viewEmployee.salaryRestricted || viewEmployee.salary === null
                      ? 'Restricted'
                      : formatCurrency(viewEmployee.salary)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EBEBEB] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Created Date</span>
                  <p className="mt-1 font-bold text-[#242424]">{formatDate(viewEmployee.createdAt)}</p>
                </div>
                <div className="rounded-xl border border-[#EBEBEB] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Last Updated</span>
                  <p className="mt-1 font-bold text-[#242424]">{formatDate(viewEmployee.updatedAt)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Employee Right-Side Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => !saving && setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4">
              <div>
                <h3 className="font-brand text-lg font-extrabold text-[#242424]">
                  {editingId ? 'Edit Employee' : 'Add Employee'}
                </h3>
                <p className="text-xs font-semibold text-[#545454]">
                  {editingId
                    ? 'Employee code is read-only and cannot be changed'
                    : 'Employee code will be generated automatically'}
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F8FAFC]"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-semibold text-rose-800"
                  >
                    <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-bold text-[#545454]">Employee Code</label>
                  <input
                    value={
                      editingId
                        ? form.employeeCode
                        : nextCodePreview || 'Auto-generated on creation'
                    }
                    readOnly
                    disabled
                    className="w-full cursor-not-allowed rounded-xl border border-[#EBEBEB] bg-[#EBF7F4]/60 px-3 py-2 font-bold text-[#057A70] outline-none"
                  />
                  {!editingId && (
                    <p className="mt-1 text-[10px] font-semibold text-[#6B7280]">
                      Employee code will be generated automatically.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#545454]">Full Name *</label>
                  <input
                    value={form.name}
                    onChange={(e) => {
                      setForm({ ...form, name: e.target.value });
                      if (formError) setFormError(null);
                    }}
                    placeholder="Aarav Sharma"
                    className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-[#545454]">Designation</label>
                    <input
                      value={form.designation}
                      onChange={(e) => setForm({ ...form, designation: e.target.value })}
                      placeholder="Sales Executive"
                      className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#545454]">Phone</label>
                    <input
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="9820112233"
                      className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-[#545454]">Branch</label>
                    <select
                      value={form.branchId}
                      onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                      className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
                    >
                      <option value="">Unassigned / All</option>
                      {branches.map((b) => (
                        <option key={b.id} value={String(b.id)}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#545454]">Joining Date</label>
                    <input
                      type="date"
                      value={form.joiningDate}
                      onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                      className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-[#545454]">Commission %</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.commissionPercentage}
                      onChange={(e) => setForm({ ...form, commissionPercentage: e.target.value })}
                      className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#545454]">Monthly Salary</label>
                    <input
                      type="number"
                      value={form.salary}
                      onChange={(e) => setForm({ ...form, salary: e.target.value })}
                      className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#545454]">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}
                    className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#EBEBEB] px-5 py-3.5 text-xs">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 font-bold text-[#545454] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 font-bold text-white hover:bg-[#057A70] disabled:opacity-60 cursor-pointer"
                >
                  {saving && <RiRefreshLine className="h-3.5 w-3.5 animate-spin" />}
                  <span>{saving ? 'Saving...' : editingId ? 'Update Employee' : 'Create Employee'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Activate / Deactivate Confirmation Modal */}
      {confirmToggle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => !togglingId && setConfirmToggle(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-brand text-base font-extrabold text-[#242424]">
              {confirmToggle.nextStatus === 'INACTIVE' ? 'Deactivate Employee?' : 'Activate Employee?'}
            </h3>
            <p className="mt-2 text-xs font-semibold text-[#545454]">
              {confirmToggle.nextStatus === 'INACTIVE'
                ? 'This employee will become inactive and will no longer be available for new operational assignments.'
                : `${confirmToggle.employee.name} (${confirmToggle.employee.employeeCode}) will become active and available for operational assignments again.`}
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(togglingId)}
                onClick={() => setConfirmToggle(null)}
                className="rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#545454]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(togglingId)}
                onClick={handleConfirmToggle}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60 ${
                  confirmToggle.nextStatus === 'INACTIVE' ? 'bg-[#A7144C]' : 'bg-[#3C9F89]'
                }`}
              >
                {togglingId
                  ? 'Updating...'
                  : confirmToggle.nextStatus === 'INACTIVE'
                    ? 'Deactivate'
                    : 'Activate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
