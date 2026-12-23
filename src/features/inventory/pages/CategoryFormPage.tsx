import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
  const editId = paramId || searchParams.get('id') || '';
  const isEdit = Boolean(editId);
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [commission, setCommission] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    setLoading(true);
    categoriesApi
      .get(Number(editId))
      .then((res) => {
        if (cancelled) return;
        const c = res.item;
        setName(c.name || '');
        setCommission(String(c.commission ?? 0));
        setIsActive(Boolean(c.isActive));
        setDirty(false);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Failed to load category.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editId, isEdit]);

  const handleCancel = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    navigate('/Category/CategoryList');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Category Name is required.');
      return;
    }
    const commVal = commission === '' ? 0 : Number(commission);
    if (!Number.isFinite(commVal) || commVal < 0 || commVal > 100) {
      setError('Commission must be a valid number between 0 and 100.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        await categoriesApi.update(Number(editId), { name: trimmedName, commission: commVal, isActive });
        showToast('Category updated successfully');
      } else {
        await categoriesApi.create({ name: trimmedName, commission: commVal, isActive });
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

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
  }

  return (
    <div className="space-y-4">
      {/* Header & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#E91E63]">
            {isEdit ? 'Update Category' : 'Add Category'}
          </h1>
          <nav className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]">Home</Link>
            <span>/</span>
            <Link to="/Category/CategoryList" className="hover:text-[#057A70]">Master</Link>
            <span>/</span>
            <span className="text-[#242424]">{isEdit ? 'Update Category' : 'Add Category'}</span>
          </nav>
        </div>
        <button
          type="button"
          onClick={handleCancel}
          className="flex h-9 items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-4 text-xs font-bold text-[#242424] shadow-sm hover:bg-[#F8FAFC]"
        >
          <RiArrowLeftLine className="h-4 w-4" />
          Back to List
        </button>
      </div>

      {/* Form Card */}
      <form onSubmit={handleSubmit} className="max-w-2xl rounded-2xl border border-[#EBEBEB] bg-white p-6 shadow-sm space-y-5">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#545454]">
            Category Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
              setError(null);
            }}
            placeholder="e.g. CASUAL WEAR"
            className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#545454]">Commission (%)</label>
          <div className="relative max-w-xs">
            <input
              type="number"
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
              className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-3.5 pr-9 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
            />
            <RiPercentLine className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#057A70]" />
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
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

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EBEBEB] pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={handleCancel}
            className="rounded-xl border border-[#EBEBEB] bg-white px-5 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60"
          >
            {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
            {saving ? (isEdit ? 'Updating...' : 'Saving...') : isEdit ? 'Update' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};
