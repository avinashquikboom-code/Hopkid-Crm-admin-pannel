import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiErrorWarningLine,
  RiRefreshLine,
  RiSaveLine,
  RiUser3Line,
} from '@/shared/components/FaIcons';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';
import { branchesApi, employeesApi } from '@/features/masters/api';
import { apiRequest } from '@/shared/api/client';

interface EmployeeFormData {
  branchId: string;
  employeeCode: string;
  employeeName: string;
  mobileNumber: string;
  alternativeMobile: string;
  email: string;
  dateOfBirth: string;
  dateOfJoining: string;
  gender: string;
  salary: string;
  commissionPercentage: string;
  address: string;
  designation: string;
  departmentId: string;
  isActive: boolean;
}

const INITIAL_FORM: EmployeeFormData = {
  branchId: '',
  employeeCode: '',
  employeeName: '',
  mobileNumber: '',
  alternativeMobile: '',
  email: '',
  dateOfBirth: '',
  dateOfJoining: '',
  gender: 'Male',
  salary: '',
  commissionPercentage: '',
  address: '',
  designation: 'Sales Executive',
  departmentId: '',
  isActive: true,
};

const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INPUT_CLS =
  'h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15';

const LABEL_CLS = 'mb-1.5 block text-[11px] font-bold text-[#545454]';

const GENDER_OPTIONS: SearchableOption[] = [
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
];

export const EmployeeMasterFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const isEdit = Boolean(id);
  const [form, setForm] = useState<EmployeeFormData>(INITIAL_FORM);
  const [branches, setBranches] = useState<Array<{ id: number; code: string; name: string; active: number }>>([]);
  const [departments, setDepartments] = useState<Array<{ id: number; name: string; isActive?: boolean }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const setField = <K extends keyof EmployeeFormData>(key: K, value: EmployeeFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setFormError(null);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setLoading(true);
      try {
        // Fetch active branches dynamically for assignment
        const brQs = new URLSearchParams({ status: 'ACTIVE', limit: '100', page: '1' });
        const [brRes, deptRes] = await Promise.all([
          branchesApi.list(brQs),
          apiRequest<{ items?: Array<{ id: number; name: string; departmentName?: string; isActive?: boolean; active?: number }> }>('/masters/departments?isActive=1&limit=200'),
        ]);
        if (cancelled) return;
        const brItems = (brRes.data?.items || brRes.items || []) as Array<{
          id: number;
          code: string;
          name: string;
          active: number;
        }>;
        setBranches(brItems);
        const deptItems = (deptRes?.items || []).map((d) => ({
          id: d.id,
          name: d.departmentName || d.name,
          isActive: d.isActive !== undefined ? d.isActive : Number(d.active ?? 1) === 1,
        }));
        setDepartments(deptItems);

        if (isEdit && id) {
          const empRes = await employeesApi.get(Number(id));
          if (cancelled) return;
          const e = empRes.data || empRes.employee;
          if (!e) throw new Error('Employee not found');

          // Preserve assigned branch even if it was later deactivated
          if (e.branchId && !brItems.some((b) => b.id === Number(e.branchId))) {
            setBranches((prev) => [
              ...prev,
              {
                id: Number(e.branchId),
                code: e.branchCode || '',
                name: e.branchName || `Branch #${e.branchId}`,
                active: 0,
              },
            ]);
          }

          const matchedDept = e.department
            ? deptItems.find((d) => d.name.toLowerCase() === String(e.department).toLowerCase())
            : undefined;
          setForm({
            branchId: e.branchId ? String(e.branchId) : '',
            employeeCode: e.employeeCode || '',
            employeeName: e.employeeName || e.name || '',
            mobileNumber: e.mobileNumber || e.phone || '',
            alternativeMobile: e.alternativeMobile || '',
            email: e.email || '',
            dateOfBirth: e.dateOfBirth || '',
            dateOfJoining: e.dateOfJoining || e.joiningDate || '',
            gender: e.gender || 'Male',
            salary: e.salary !== null && e.salary !== undefined ? String(e.salary) : '',
            commissionPercentage:
              e.commissionPercentage !== null && e.commissionPercentage !== undefined
                ? String(e.commissionPercentage)
                : '0',
            address: e.address || '',
            designation: e.designation && e.designation !== '—' ? e.designation : 'Sales Executive',
            departmentId: matchedDept ? String(matchedDept.id) : '',
            isActive: e.isActive !== false && e.status !== 'INACTIVE',
          });
          setDirty(false);
        } else {
          const codeRes = await employeesApi.nextCode();
          if (cancelled) return;
          const preview = codeRes.data?.nextCode || codeRes.nextCode || '001';
          setForm((prev) => ({
            ...prev,
            employeeCode: preview,
            branchId: prev.branchId || (brItems[0]?.id ? String(brItems[0].id) : ''),
          }));
          setDirty(false);
        }
      } catch (err: any) {
        if (!cancelled) {
          setFormError(err?.message || 'Failed to load Employee Master data.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const branchOptions = useMemo<SearchableOption[]>(
    () =>
      branches.map((b) => ({
        value: String(b.id),
        label: b.name,
        sublabel: b.code ? (b.active === 0 ? `${b.code} · Inactive` : b.code) : undefined,
      })),
    [branches]
  );

  const departmentOptions = useMemo<SearchableOption[]>(
    () => departments.map((d) => ({ value: String(d.id), label: d.name })),
    [departments],
  );

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.branchId) errs.branchId = 'Please select a branch.';
    if (!form.employeeName.trim()) errs.employeeName = 'Employee Name is required.';

    if (!form.mobileNumber.trim()) {
      errs.mobileNumber = 'Mobile Number is required.';
    } else if (!PHONE_RE.test(form.mobileNumber.trim())) {
      errs.mobileNumber = 'Enter a valid mobile number.';
    }

    if (form.alternativeMobile.trim() && !PHONE_RE.test(form.alternativeMobile.trim())) {
      errs.alternativeMobile = 'Enter a valid alternative mobile number.';
    }

    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) {
      errs.email = 'Enter a valid email address.';
    }

    if (form.salary === '' || !Number.isFinite(Number(form.salary)) || Number(form.salary) < 0) {
      errs.salary = 'Enter a valid non-negative salary.';
    }

    const comm = Number(form.commissionPercentage);
    if (form.commissionPercentage === '' || !Number.isFinite(comm) || comm < 0 || comm > 100) {
      errs.commissionPercentage = 'Commission % must be between 0 and 100.';
    }

    if (!form.address.trim()) {
      errs.address = 'Address is required.';
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted validation errors before saving.');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !validate()) return;

    setSaving(true);
    setFormError(null);
    try {
      // Never send employeeCode — backend generates it atomically on create and locks it on edit
      const payload = {
        branchId: Number(form.branchId),
        employeeName: form.employeeName.trim(),
        name: form.employeeName.trim(),
        mobileNumber: form.mobileNumber.trim(),
        phone: form.mobileNumber.trim(),
        alternativeMobile: form.alternativeMobile.trim() || null,
        email: form.email.trim().toLowerCase() || null,
        dateOfBirth: form.dateOfBirth || null,
        joiningDate: form.dateOfJoining || null,
        dateOfJoining: form.dateOfJoining || null,
        gender: form.gender || null,
        salary: Number(form.salary),
        commissionPercentage: Number(form.commissionPercentage),
        address: form.address.trim(),
        designation: form.designation.trim() || 'Sales Executive',
        departmentId: form.departmentId ? Number(form.departmentId) : null,
        status: form.isActive ? 'active' : 'inactive',
        isActive: form.isActive,
      };

      if (isEdit && id) {
        await employeesApi.update(Number(id), payload);
        showToast('Employee updated successfully');
      } else {
        const res = await employeesApi.create(payload);
        const createdCode = res?.data?.employeeCode || res?.employee?.employeeCode || '';
        showToast(
          createdCode ? `Employee created with code ${createdCode}` : 'Employee created successfully'
        );
      }
      setDirty(false);
      navigate('/masters/employees');
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save employee. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    navigate('/masters/employees');
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-64 animate-pulse rounded-xl bg-white" />
        <div className="h-80 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
            <RiUser3Line className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
              {isEdit ? 'Edit Employee Master' : 'Employee Master'}
            </h1>
            <p className="text-xs font-semibold text-[#545454]">
              {isEdit
                ? `Updating employee ${form.employeeCode} — employee code is permanent and cannot be changed.`
                : 'Add a new employee with an automatically generated unique Employee Code.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCancel}
          className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] hover:text-[#057A70]"
        >
          <RiArrowLeftLine className="h-4 w-4" />
          Employee Master Records
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between border-b border-[#EBEBEB] pb-3">
            <h2 className="font-brand text-sm font-bold text-[#242424]">Employee Information</h2>
            <span className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[10px] font-bold text-[#057A70]">
              {isEdit ? 'Editing Record' : 'Auto Code Enabled'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* 1. Branch */}
            <div>
              <label htmlFor="branchId" className={LABEL_CLS}>
                Branch <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                id="branchId"
                value={form.branchId}
                onChange={(v) => setField('branchId', v)}
                options={branchOptions}
                clearable={false}
                placeholder="Select active branch"
                searchPlaceholder="Search branch name or code..."
                error={Boolean(fieldErrors.branchId)}
              />
              {fieldErrors.branchId && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.branchId}</p>
              )}
            </div>

            {/* 2. Employee Code (Auto Generated) */}
            <div>
              <label htmlFor="employeeCode" className={LABEL_CLS}>
                Employee Code <span className="text-[#057A70]">(Auto Generated)</span>
              </label>
              <input
                id="employeeCode"
                value={form.employeeCode || '001'}
                readOnly
                disabled
                className="h-10 w-full cursor-not-allowed rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/70 px-3 font-mono text-xs font-extrabold text-[#057A70] outline-none"
              />
              <p className="mt-1 text-[10px] font-medium text-[#6B7280]">
                {isEdit ? 'Employee code is locked and read-only.' : 'Assigned atomically by server on save.'}
              </p>
            </div>

            {/* 3. Employee Name */}
            <div>
              <label htmlFor="employeeName" className={LABEL_CLS}>
                Employee Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="employeeName"
                value={form.employeeName}
                onChange={(e) => setField('employeeName', e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className={`${INPUT_CLS} ${fieldErrors.employeeName ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.employeeName && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.employeeName}</p>
              )}
            </div>

            {/* 4. Mobile Number */}
            <div>
              <label htmlFor="mobileNumber" className={LABEL_CLS}>
                Mobile Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="mobileNumber"
                value={form.mobileNumber}
                onChange={(e) => setField('mobileNumber', e.target.value)}
                placeholder="9876543210"
                className={`${INPUT_CLS} ${fieldErrors.mobileNumber ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.mobileNumber && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.mobileNumber}</p>
              )}
            </div>

            {/* 5. Alternative Mobile Number */}
            <div>
              <label htmlFor="alternativeMobile" className={LABEL_CLS}>
                Alternative Mobile Number
              </label>
              <input
                id="alternativeMobile"
                value={form.alternativeMobile}
                onChange={(e) => setField('alternativeMobile', e.target.value)}
                placeholder="Optional alternate number"
                className={`${INPUT_CLS} ${fieldErrors.alternativeMobile ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.alternativeMobile && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.alternativeMobile}</p>
              )}
            </div>

            {/* 6. Email */}
            <div>
              <label htmlFor="email" className={LABEL_CLS}>
                Email
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder="employee@hopkid.in"
                className={`${INPUT_CLS} ${fieldErrors.email ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            {/* 7. Date of Birth */}
            <div>
              <label htmlFor="dateOfBirth" className={LABEL_CLS}>
                Date of Birth
              </label>
              <input
                id="dateOfBirth"
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setField('dateOfBirth', e.target.value)}
                className={INPUT_CLS}
              />
            </div>

            {/* 8. Date of Joining */}
            <div>
              <label htmlFor="dateOfJoining" className={LABEL_CLS}>
                Date of Joining
              </label>
              <input
                id="dateOfJoining"
                type="date"
                value={form.dateOfJoining}
                onChange={(e) => setField('dateOfJoining', e.target.value)}
                className={INPUT_CLS}
              />
            </div>

            {/* 9. Gender */}
            <div>
              <label htmlFor="gender" className={LABEL_CLS}>
                Gender
              </label>
              <SearchableSelect
                id="gender"
                value={form.gender}
                onChange={(v) => setField('gender', v)}
                options={GENDER_OPTIONS}
                clearable={false}
                placeholder="Select gender"
                searchPlaceholder="Search..."
              />
            </div>

            {/* 10. Salary */}
            <div>
              <label htmlFor="salary" className={LABEL_CLS}>
                Salary (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                id="salary"
                type="number"
                min="0"
                step="0.01"
                value={form.salary}
                onChange={(e) => setField('salary', e.target.value)}
                placeholder="25000"
                className={`${INPUT_CLS} ${fieldErrors.salary ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.salary && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.salary}</p>
              )}
            </div>

            {/* 11. Commission Percentage */}
            <div>
              <label htmlFor="commissionPercentage" className={LABEL_CLS}>
                Commission Percentage (%) <span className="text-rose-500">*</span>
              </label>
              <input
                id="commissionPercentage"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.commissionPercentage}
                onChange={(e) => setField('commissionPercentage', e.target.value)}
                placeholder="2"
                className={`${INPUT_CLS} ${fieldErrors.commissionPercentage ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.commissionPercentage && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.commissionPercentage}</p>
              )}
            </div>

            {/* Designation (preserved for POS/HRM compatibility) */}
            <div>
              <label htmlFor="designation" className={LABEL_CLS}>
                Designation
              </label>
              <input
                id="designation"
                value={form.designation}
                onChange={(e) => setField('designation', e.target.value)}
                placeholder="Sales Executive"
                className={INPUT_CLS}
              />
            </div>

            {/* Department (from Department Master) */}
            <div>
              <label className={LABEL_CLS}>Department</label>
              <SearchableSelect
                value={form.departmentId}
                onChange={(val) => setField('departmentId', val)}
                options={departmentOptions}
                placeholder="Select Department"
              />
            </div>

            {/* 12. Address */}
            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="address" className={LABEL_CLS}>
                Address <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="address"
                rows={2}
                value={form.address}
                onChange={(e) => setField('address', e.target.value)}
                placeholder="Full residential address..."
                className={`w-full rounded-xl border bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15 ${
                  fieldErrors.address ? 'border-rose-400' : 'border-[#EBEBEB]'
                }`}
              />
              {fieldErrors.address && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.address}</p>
              )}
            </div>

            {/* 13. Is Active */}
            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3.5 py-3">
                <div>
                  <span className="block text-xs font-bold text-[#242424]">Is Active</span>
                  <span className="block text-[10px] font-medium text-[#6B7280]">
                    Active employees appear in POS &amp; HRM
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setField('isActive', e.target.checked)}
                  className="h-4 w-4 accent-[#3C9F89]"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Bottom Actions */}
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-[#EBEBEB] bg-white/95 px-5 py-3.5 shadow-sm backdrop-blur">
          <button
            type="button"
            disabled={saving}
            onClick={handleCancel}
            className="rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60"
          >
            {saving ? (
              <RiRefreshLine className="h-4 w-4 animate-spin" />
            ) : (
              <RiSaveLine className="h-4 w-4" />
            )}
            {saving ? 'Saving...' : isEdit ? 'Update Employee' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};
