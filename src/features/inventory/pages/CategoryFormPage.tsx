import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiErrorWarningLine,
  RiPercentLine,
  RiRefreshLine,
  RiSaveLine,
} from '@remixicon/react';
import { categoriesApi } from '@/features/masters/api';
import { useToast } from '@/shared/context/ToastContext';

export const CategoryFormPage: React.FC = () => {
  const navigate = useNavigate();
  const { id: paramId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const rawEditId = (paramId || searchParams.get('id') || '').trim();
  const isEdit = rawEditId !== '';
  const numericId = isEdit && /^\d+$/.test(rawEditId) ? Number(rawEditId) : NaN;
  const hasValidId = isEdit && Number.isInteger(numericId) && numericId > 0;
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [commission, setCommission] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCategory = useCallback(async () => {
    if (!isEdit) return;
    if (!hasValidId) {
      setLoadError('Invalid category ID. Please return to the Category List and select a valid category.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    setError(null);
    try {
      const res = await categoriesApi.get(numericId);
      const c = res.item;
      setName(c.name || '');
      setCommission(String(c.commission ?? 0));
      setIsActive(Boolean(c.isActive));
      setDirty(false);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load category.');
    } finally {
      setLoading(false);
    }
  }, [hasValidId, isEdit, numericId]);

  useEffect(() => {
    loadCategory();
  }, [loadCategory]);

  const handleCancel = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    navigate('/Category/CategoryList');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || (isEdit && (!hasValidId || Boolean(loadError)))) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Category Name is required.');
      return;
    }
    const commVal = commission.trim() === '' ? 0 : Number(commission);
    if (!Number.isFinite(commVal) || commVal < 0 || commVal > 100) {
      setError('Commission must be a valid number between 0 and 100.');
      return;
    }
    const normalizedCommission = Number(commVal.toFixed(2));
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        await categoriesApi.update(numericId, {
          name: trimmedName,
          commission: normalizedCommission,
          isActive,
        });
        showToast('Category updated successfully');
      } else {
        await categoriesApi.create({
          name: trimmedName,
          commission: normalizedCommission,
          isActive,
        });
        showToast('Category created successfully');
      }
      setDirty(false);
      navigate('/Category/CategoryList', { replace: true, state: { refreshAt: Date.now() } });
    } catch (err: any) {
      setError(err?.message || 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-w-0 max-w-full space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-brand text-xl font-extrabold text-[#057A70] sm:text-2xl">
            {isEdit ? 'Update Category' : 'Add Category'}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleCancel}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-4 text-xs font-bold text-[#242424] shadow-sm transition-colors hover:bg-[#F8FAFC] sm:h-9"
        >
          <RiArrowLeftLine className="h-4 w-4 shrink-0" />
          Back to List
        </button>
      </div>

      {/* Loading State */}
      {loading ? (
        <div
          className="w-full max-w-2xl animate-pulse space-y-4 rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm sm:p-6"
          aria-busy="true"
          aria-label="Loading category details"
        >
          <div className="space-y-2">
            <div className="h-3.5 w-28 rounded bg-[#F1F5F9]" />
            <div className="h-10 w-full rounded-xl bg-[#F1F5F9]" />
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-32 rounded bg-[#F1F5F9]" />
            <div className="h-10 w-full rounded-xl bg-[#F1F5F9] sm:max-w-xs" />
          </div>
          <div className="h-5 w-24 rounded bg-[#F1F5F9]" />
          <div className="flex justify-end gap-2 border-t border-[#EBEBEB] pt-4">
            <div className="h-9 w-24 rounded-xl bg-[#F1F5F9]" />
            <div className="h-9 w-24 rounded-xl bg-[#F1F5F9]" />
          </div>
        </div>
      ) : loadError ? (
        /* Load Error State */
        <div className="w-full max-w-2xl rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{loadError}</span>
          </div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() => navigate('/Category/CategoryList')}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-5 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC] sm:h-9 sm:w-auto"
            >
              <RiArrowLeftLine className="h-4 w-4" />
              Back to List
            </button>
            {hasValidId && (
              <button
                type="button"
                onClick={loadCategory}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70] sm:h-9 sm:w-auto"
              >
                <RiRefreshLine className="h-4 w-4" />
                Retry
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Form Card */
        <form
          onSubmit={handleSubmit}
          noValidate
          className="w-full max-w-2xl space-y-4 rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm sm:space-y-5 sm:p-6"
        >
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-700 sm:px-4">
              <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="category-name" className="mb-1.5 block text-xs font-bold text-[#545454]">
              Category Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="category-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setDirty(true);
                setError(null);
              }}
              placeholder="e.g. CASUAL WEAR"
              className="h-10 w-full min-w-0 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>

          <div>
            <label htmlFor="category-commission" className="mb-1.5 block text-xs font-bold text-[#545454]">
              Commission (%)
            </label>
            <div className="relative w-full sm:max-w-xs">
              <input
                id="category-commission"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                value={commission}
                onChange={(e) => {
                  setCommission(e.target.value);
                  setDirty(true);
                  setError(null);
                }}
                placeholder="0"
                className="h-10 w-full min-w-0 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-3.5 pr-9 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
              />
              <RiPercentLine className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#057A70]" />
            </div>
          </div>

          <div className="pt-0.5">
            <label className="inline-flex min-h-[36px] cursor-pointer select-none items-center gap-2.5">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => {
                  setIsActive(e.target.checked);
                  setDirty(true);
                }}
                className="h-4 w-4 rounded border-[#CBD5E1] accent-[#3C9F89]"
              />
              <span className="text-xs font-bold text-[#242424]">Is Active</span>
            </label>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-[#EBEBEB] pt-4 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleCancel}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#EBEBEB] bg-white px-5 text-xs font-bold text-[#545454] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60 sm:h-9 sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-[#057A70] disabled:opacity-60 sm:h-9 sm:w-auto"
            >
              {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
              {saving ? (isEdit ? 'Updating...' : 'Saving...') : isEdit ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
