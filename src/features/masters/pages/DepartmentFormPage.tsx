import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { RiArrowLeftLine, RiSaveLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { useToast } from '@/shared/context/ToastContext';

export const DepartmentFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isEdit = Boolean(id);

  const [departmentName, setDepartmentName] = useState('');
  const [commission, setCommission] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ departmentName?: string; commission?: string }>({});

  useEffect(() => {
    if (!isEdit || !id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiRequest<{ item?: any; data?: any }>(`/masters/departments/${id}`)
      .then((res) => {
        if (cancelled) return;
        const item = res?.item || res?.data;
        if (!item) throw new Error('Department not found.');
        setDepartmentName(item.departmentName || item.name || '');
        setCommission(
          item.commissionPercentage !== null && item.commissionPercentage !== undefined
            ? String(item.commissionPercentage)
            : '',
        );
        setIsActive(item.isActive !== undefined ? Boolean(item.isActive) : Number(item.active ?? 1) === 1);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Failed to load department.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const validate = () => {
    const errs: { departmentName?: string; commission?: string } = {};
    const trimmed = departmentName.trim();
    if (!trimmed) {
      errs.departmentName = 'Department Name is required.';
    } else if (trimmed.length > 120) {
      errs.departmentName = 'Department Name must be 120 characters or fewer.';
    }
    if (commission.trim() !== '') {
      const n = Number(commission);
      if (!Number.isFinite(n)) {
        errs.commission = 'Enter a valid numeric commission percentage.';
      } else if (n < 0 || n > 100) {
        errs.commission = 'Commission must be between 0% and 100%.';
      }
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !validate()) return;
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, any> = {
        departmentName: departmentName.trim(),
        commissionPercentage: commission.trim() === '' ? null : Number(commission),
        isActive,
      };
      if (isEdit && id) {
        await apiRequest(`/masters/departments/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Department updated successfully.');
      } else {
        await apiRequest('/masters/departments', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Department created successfully.');
      }
      navigate('/Department/DepartmentList');
    } catch (err: any) {
      setError(err?.message || 'Failed to save department.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* Page Heading */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-extrabold text-[#3C9F89] sm:text-xl">
          {isEdit ? 'Edit Department' : 'Add Department'}
        </h1>
      </div>

      {/* Responsive Form Card */}
      <form
        onSubmit={handleSubmit}
        className="w-full min-w-0 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs sm:p-5 lg:p-6"
      >
        {/* Card Top Row: Subtitle + Back to List */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[#1F2937]">
              {isEdit ? 'Department Details' : 'Department Information'}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
              {isEdit
                ? 'Update existing department details.'
                : 'Create a new department for Hopkid CRM, products & staff.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/Department/DepartmentList')}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6]"
          >
            <RiArrowLeftLine className="h-4 w-4" />
            Back to List
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-10 text-center text-xs font-semibold text-[#6B7280]">
            Loading department...
          </div>
        ) : (
          <div className="space-y-5">
            {/* Responsive Fields Grid:
                - Mobile (<768px): 1 column stacked
                - Tablet (768px-1199px): 2 columns (Department Name + Commission), Is Active below cleanly
                - Desktop (>=1200px / xl): 12-col horizontal row (Name 7 cols, Commission 3 cols, Is Active 2 cols) */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
              {/* Department Name */}
              <div className="min-w-0 md:col-span-7 xl:col-span-7">
                <label
                  htmlFor="department-name"
                  className="mb-1.5 block text-xs font-bold text-[#374151]"
                >
                  Department Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="department-name"
                  type="text"
                  value={departmentName}
                  onChange={(e) => {
                    setDepartmentName(e.target.value);
                    if (fieldErrors.departmentName) {
                      setFieldErrors((p) => ({ ...p, departmentName: undefined }));
                    }
                    setError(null);
                  }}
                  placeholder="e.g. Accountant, Finance, Boys, Footwear"
                  className={`h-11 w-full rounded-xl border bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] outline-none transition focus:bg-white md:h-10 ${
                    fieldErrors.departmentName
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-[#D1D5DB] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15'
                  }`}
                />
                {fieldErrors.departmentName && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-600">
                    {fieldErrors.departmentName}
                  </p>
                )}
              </div>

              {/* Commission */}
              <div className="min-w-0 md:col-span-5 xl:col-span-3">
                <label
                  htmlFor="department-commission"
                  className="mb-1.5 block text-xs font-bold text-[#374151]"
                >
                  Commission
                </label>
                <div className="flex w-full min-w-0 items-stretch overflow-hidden rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] focus-within:border-[#3C9F89] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#3C9F89]/15">
                  <span className="inline-flex shrink-0 items-center border-r border-[#E5E7EB] bg-[#F3F4F6] px-3 text-xs font-extrabold text-[#3C9F89]">
                    %
                  </span>
                  <input
                    id="department-commission"
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    value={commission}
                    onChange={(e) => {
                      setCommission(e.target.value);
                      if (fieldErrors.commission) {
                        setFieldErrors((p) => ({ ...p, commission: undefined }));
                      }
                    }}
                    placeholder="Optional (0–100)"
                    className="h-11 min-w-0 flex-1 bg-transparent px-3 text-xs font-semibold text-[#1F2937] tabular-nums outline-none md:h-10"
                  />
                </div>
                {fieldErrors.commission ? (
                  <p className="mt-1 text-[11px] font-semibold text-rose-600">
                    {fieldErrors.commission}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[#6B7280]">
                    Optional percentage (0–100%).
                  </p>
                )}
              </div>

              {/* Is Active — separate aligned row on mobile/tablet, vertically aligned with inputs on desktop */}
              <div className="min-w-0 md:col-span-12 xl:col-span-2">
                <span className="mb-1.5 hidden text-xs font-bold text-transparent select-none xl:block">
                  Status
                </span>
                <label className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 transition hover:border-[#3C9F89]/40 md:h-10">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded accent-[#3C9F89]"
                  />
                  <span className="whitespace-nowrap text-xs font-bold text-[#1F2937]">
                    Is Active
                  </span>
                </label>
              </div>
            </div>

            {/* Footer Buttons: bottom-left on tablet/desktop, touch-friendly grid on mobile */}
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#E5E7EB] pt-4 sm:flex sm:flex-wrap sm:items-center sm:justify-start sm:gap-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-6 text-xs font-extrabold text-white transition hover:bg-[#318572] disabled:opacity-50 sm:h-9"
              >
                <RiSaveLine className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => navigate('/Department/DepartmentList')}
                className="h-11 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-5 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6] disabled:opacity-50 sm:h-9"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
