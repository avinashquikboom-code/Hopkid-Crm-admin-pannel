import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiArrowUpSLine,
  RiCheckLine,
  RiCloseLine,
  RiEditLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiRefreshLine,
  RiSearchLine,
  RiUser3Line,
} from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency, formatNumber } from '@/shared/lib/format';
import { employeesApi } from '@/features/masters/api';

interface EmployeeRecord {
  id: number;
  employeeCode: string;
  name: string;
  employeeName?: string;
  designation: string;
  phone: string;
  mobileNumber?: string;
  alternativeMobile?: string;
  email?: string;
  branchId: number | null;
  branchName: string;
  branchCode?: string;
  dateOfBirth?: string | null;
  joiningDate: string | null;
  dateOfJoining?: string | null;
  gender?: string;
  address?: string;
  commissionPercentage: number;
  salary: number | null;
  salaryRestricted?: boolean;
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

type SortField =
  | 'employeeCode'
  | 'name'
  | 'mobileNumber'
  | 'email'
  | 'joiningDate'
  | 'salary'
  | 'commissionPercentage'
  | 'gender'
  | 'status'
  | 'createdAt';

export const EmployeesPage: React.FC = () => {
  const navigate = useNavigate();
  const { branches, hasPermission } = useAuth();
  const { showToast } = useToast();

  const canCreate = hasPermission('masters', 'canCreate');
  const canEdit = hasPermission('masters', 'canEdit');

  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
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
  const [sortBy, setSortBy] = useState<SortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [viewEmployee, setViewEmployee] = useState<EmployeeRecord | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{
    employee: EmployeeRecord;
    nextStatus: 'ACTIVE' | 'INACTIVE';
  } | null>(null);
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
        limit: '10',
        status: statusFilter,
        sortBy,
        sortOrder,
      });
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (branchFilter) qs.set('branchId', branchFilter);

      const [listRes, statsRes] = await Promise.all([
        employeesApi.list(qs),
        employeesApi.stats(),
      ]);
      const listData = listRes.data || listRes;
      const statsData = statsRes.data || statsRes;

      setEmployees(listData.employees || []);
      setTotal(Number(listData.pagination?.total || 0));
      setTotalPages(Number(listData.pagination?.totalPages || 1));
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
  }, [page, statusFilter, debouncedSearch, branchFilter, sortBy, sortOrder]);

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
    setBranchFilter('');
    setPage(1);
  };

  const handleViewEmployee = async (emp: EmployeeRecord) => {
    setViewEmployee(emp);
    try {
      const res = await employeesApi.get(emp.id);
      const detail = res.data || res.employee;
      if (detail) setViewEmployee(detail);
    } catch {
      // Keep row snapshot
    }
  };

  const handleConfirmToggle = async () => {
    if (!confirmToggle) return;
    const { employee, nextStatus } = confirmToggle;
    setTogglingId(employee.id);
    try {
      await employeesApi.setStatus(employee.id, nextStatus);
      showToast(
        nextStatus === 'ACTIVE'
          ? `${employee.name} activated successfully`
          : `${employee.name} deactivated safely (history preserved)`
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

  const hasFilters = Boolean(debouncedSearch) || statusFilter !== 'ALL' || Boolean(branchFilter);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
            Employee Master Records
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#545454]">
            Manage employee profiles, branch assignments, salaries, commissions, and status.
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
              onClick={() => navigate('/masters/employees/new')}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#057A70]"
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by employee name, code, or mobile number..."
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>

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
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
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

      {/* Responsive Table */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] text-[11px] font-extrabold uppercase text-[#545454]">
                <th className="cursor-pointer py-2.5 pr-3 hover:text-[#057A70]" onClick={() => handleSort('employeeCode')}>
                  Employee Code {renderSortIcon('employeeCode')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('name')}>
                  Employee Name {renderSortIcon('name')}
                </th>
                <th className="py-2.5 px-3">Branch</th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('mobileNumber')}>
                  Mobile Number {renderSortIcon('mobileNumber')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('email')}>
                  Email {renderSortIcon('email')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('joiningDate')}>
                  Date of Joining {renderSortIcon('joiningDate')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 text-right hover:text-[#057A70]" onClick={() => handleSort('salary')}>
                  Salary {renderSortIcon('salary')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 text-right hover:text-[#057A70]" onClick={() => handleSort('commissionPercentage')}>
                  Comm % {renderSortIcon('commissionPercentage')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('gender')}>
                  Gender {renderSortIcon('gender')}
                </th>
                <th className="cursor-pointer py-2.5 px-3 hover:text-[#057A70]" onClick={() => handleSort('status')}>
                  Status {renderSortIcon('status')}
                </th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading && employees.length === 0 ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={11} className="py-3">
                      <div className="h-6 animate-pulse rounded-lg bg-[#F1F5F9]" />
                    </td>
                  </tr>
                ))
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center">
                    <p className="text-xs font-semibold text-[#545454]">
                      {hasFilters
                        ? 'No employees match your search or filter criteria.'
                        : 'No employees created yet.'}
                    </p>
                    {!hasFilters && canCreate && (
                      <button
                        type="button"
                        onClick={() => navigate('/masters/employees/new')}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#057A70]"
                      >
                        <RiAddLine className="h-3.5 w-3.5" />
                        Add Employee
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="transition-colors hover:bg-[#F8FAFC]">
                    <td className="py-3 pr-3 font-mono font-extrabold text-[#057A70]">
                      {emp.employeeCode}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2 font-bold text-[#242424]">
                        <RiUser3Line className="h-3.5 w-3.5 shrink-0 text-[#3C9F89]" />
                        <span>{emp.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">
                      {emp.branchName || '—'}
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">
                      {emp.phone || '—'}
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">
                      {emp.email || '—'}
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">
                      {formatDate(emp.joiningDate)}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold tabular-nums text-[#242424]">
                      {emp.salaryRestricted || emp.salary === null ? '—' : formatCurrency(emp.salary)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums text-[#057A70]">
                      {emp.commissionPercentage}%
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">
                      {emp.gender || '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          emp.isActive
                            ? 'bg-[#EBF7F4] text-[#057A70]'
                            : 'bg-[#FFF2F6] text-[#A7144C]'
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
                          title="View Details"
                          className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
                        >
                          <RiEyeLine className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => navigate(`/masters/employees/${emp.id}/edit`)}
                              title="Edit Employee"
                              className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
                            >
                              <RiEditLine className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={togglingId === emp.id}
                              onClick={() =>
                                setConfirmToggle({
                                  employee: emp,
                                  nextStatus: emp.isActive ? 'INACTIVE' : 'ACTIVE',
                                })
                              }
                              title={emp.isActive ? 'Deactivate Employee' : 'Activate Employee'}
                              className={`rounded-lg p-1.5 ${
                                emp.isActive
                                  ? 'text-[#A7144C] hover:bg-[#FFF2F6]'
                                  : 'text-[#057A70] hover:bg-[#EBF7F4]'
                              }`}
                            >
                              {emp.isActive ? (
                                <RiCloseLine className="h-3.5 w-3.5" />
                              ) : (
                                <RiCheckLine className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </>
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

      {/* View Employee Drawer */}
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
                <p className="font-mono text-xs font-bold text-[#057A70]">
                  Code: {viewEmployee.employeeCode} · {viewEmployee.status}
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

            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Branch</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewEmployee.branchName || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Designation</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewEmployee.designation || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Mobile Number</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewEmployee.phone || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Alt. Mobile</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewEmployee.alternativeMobile || '—'}</p>
                </div>
                <div className="col-span-2 rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Email</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewEmployee.email || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Date of Birth</span>
                  <p className="mt-1 font-bold text-[#242424]">{formatDate(viewEmployee.dateOfBirth)}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Date of Joining</span>
                  <p className="mt-1 font-bold text-[#242424]">{formatDate(viewEmployee.joiningDate)}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Gender</span>
                  <p className="mt-1 font-bold text-[#242424]">{viewEmployee.gender || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Commission %</span>
                  <p className="mt-1 font-bold text-[#057A70]">{viewEmployee.commissionPercentage}%</p>
                </div>
                <div className="col-span-2 rounded-xl bg-[#F8FAFC] p-3">
                  <span className="text-[11px] font-semibold text-[#545454]">Salary</span>
                  <p className="mt-1 font-bold text-[#242424]">
                    {viewEmployee.salaryRestricted || viewEmployee.salary === null
                      ? 'Restricted'
                      : formatCurrency(viewEmployee.salary)}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-[#EBEBEB] p-3">
                <span className="text-[11px] font-bold uppercase text-[#545454]">Address</span>
                <p className="mt-1 font-semibold text-[#242424]">{viewEmployee.address || '—'}</p>
              </div>
            </div>

            {canEdit && (
              <div className="flex justify-end border-t border-[#EBEBEB] px-5 py-3">
                <button
                  type="button"
                  onClick={() => {
                    const empId = viewEmployee.id;
                    setViewEmployee(null);
                    navigate(`/masters/employees/${empId}/edit`);
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white hover:bg-[#057A70]"
                >
                  <RiEditLine className="h-3.5 w-3.5" />
                  Edit Employee
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Activate / Deactivate Confirmation Modal */}
      {confirmToggle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setConfirmToggle(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-brand text-base font-extrabold text-[#242424]">
              {confirmToggle.nextStatus === 'ACTIVE' ? 'Activate Employee?' : 'Deactivate Employee?'}
            </h3>
            <p className="mt-2 text-xs font-semibold text-[#545454]">
              <strong>{confirmToggle.employee.name}</strong> ({confirmToggle.employee.employeeCode}) will be marked{' '}
              <strong>{confirmToggle.nextStatus}</strong>. Attendance, payroll, salary slips, and commission history will be safely preserved.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmToggle(null)}
                className="rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#545454]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={togglingId === confirmToggle.employee.id}
                onClick={handleConfirmToggle}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60 ${
                  confirmToggle.nextStatus === 'ACTIVE' ? 'bg-[#3C9F89]' : 'bg-[#A7144C]'
                }`}
              >
                {togglingId === confirmToggle.employee.id
                  ? 'Updating...'
                  : confirmToggle.nextStatus === 'ACTIVE'
                  ? 'Activate'
                  : 'Deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
