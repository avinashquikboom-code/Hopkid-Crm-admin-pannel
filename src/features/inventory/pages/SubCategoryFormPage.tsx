import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiErrorWarningLine,
  RiPercentLine,
  RiRefreshLine,
  RiSaveLine,
} from '@remixicon/react';
import { categoriesApi, subCategoriesApi, type CategoryRecord } from '@/features/masters/api';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';

export const SubCategoryFormPage: React.FC = () => {
  const navigate = useNavigate();
  const { id: paramId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const editId = paramId || searchParams.get('id') || '';
  const isEdit = Boolean(editId);
  const { showToast } = useToast();

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [commission, setCommission] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const loadAll = async () => {
      try {
        const catRes = await categoriesApi.list({ page: 1, limit: 100, sortBy: 'name', sortOrder: 'asc' });
        if (cancelled) return;
        setCategories(catRes.items || []);

        if (isEdit) {
          const res = await subCategoriesApi.get(Number(editId));
          if (cancelled) return;
          const s = res.item;
          setCategoryId(s.categoryId ? String(s.categoryId) : '');
          setName(s.name || '');
          setCommission(String(s.commission ?? 0));
          setIsActive(Boolean(s.isActive));
        }
        setDirty(false);
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Failed to load sub-category data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadAll();
    return () => {
      cancelled = true;
    };
  }, [editId, isEdit]);

  const categoryOptions = useMemo<SearchableOption[]>(() => {
    return categories
      .filter((c) => c.isActive || (isEdit && String(c.id) === categoryId))
      .map((c) => ({
        value: String(c.id),
        label: c.isActive ? c.name : `${c.name} (Inactive)`,
      }));
  }, [categories, categoryId, isEdit]);

  const handleCancel = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    navigate('/SubCategory/SubCategoryList');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const catIdNum = Number(categoryId);
    if (!Number.isInteger(catIdNum) || catIdNum <= 0) {
      setError('Please select a Category.');
      return;
    }
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Sub Category Name is required.');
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
      const payload = { categoryId: catIdNum, name: trimmedName, commission: commVal, isActive };
      if (isEdit) {
        await subCategoriesApi.update(Number(editId), payload);
        showToast('Sub-category updated successfully');
      } else {
        await subCategoriesApi.create(payload);
        showToast('Sub-category created successfully');
      }
      setDirty(false);
      navigate('/SubCategory/SubCategoryList', { replace: true, state: { refreshAt: Date.now() } });
    } catch (err: any) {
      setError(err?.message || 'Failed to save sub-category.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-56 animate-pulse rounded-2xl bg-white" />;
  }

  return (
    <div className="space-y-4">
      {/* Header & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#E91E63]">
            {isEdit ? 'Update Sub Category' : 'Add Sub Category'}
          </h1>
          <nav className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]">Home</Link>
            <span>/</span>
            <Link to="/SubCategory/SubCategoryList" className="hover:text-[#057A70]">Master</Link>
            <span>/</span>
            <span className="text-[#242424]">{isEdit ? 'Update Sub Category' : 'Add Sub Category'}</span>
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

      {/* Horizontal Responsive Form Card */}
      <form onSubmit={handleSubmit} className="rounded-2xl border border-[#EBEBEB] bg-white p-6 shadow-sm space-y-5">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#545454]">
              Category Name <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={categoryId}
              onChange={(val) => {
                setCategoryId(val);
                setDirty(true);
                setError(null);
              }}
              options={categoryOptions}
              placeholder="Select Category"
              searchPlaceholder="Search category..."
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#545454]">
              Sub Category Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setDirty(true);
                setError(null);
              }}
              placeholder="e.g. BABY PLAYPEN"
              className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#545454]">Commission (%)</label>
            <div className="relative">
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

          <div className="flex h-10 items-center">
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
          </div>
        </div>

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
