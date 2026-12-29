import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { RiArrowLeftLine, RiSaveLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { useToast } from '@/shared/context/ToastContext';

export const SizeFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isEdit = Boolean(id);

  const [sizeName, setSizeName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ sizeName?: string }>({});

  useEffect(() => {
    if (!isEdit || !id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiRequest<{ item?: any; data?: any }>(`/masters/sizes/${id}`)
      .then((res) => {
        if (cancelled) return;
        const item = res?.item || res?.data;
        if (!item) throw new Error('Size not found.');
        setSizeName(item.sizeName || item.name || '');
        setShortCode(item.shortCode || item.code || '');
        setIsActive(item.isActive !== undefined ? Boolean(item.isActive) : Number(item.active ?? 1) === 1);
      })
      .catch((err: any) => { if (!cancelled) setError(err?.message || 'Failed to load size.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, isEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!sizeName.trim()) {
      setFieldErrors({ sizeName: 'Size Name is required.' });
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        sizeName: sizeName.trim(),
        shortCode: shortCode.trim() ? shortCode.trim().toUpperCase() : null,
        isActive,
      };
      if (isEdit && id) {
        await apiRequest(`/masters/sizes/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Size updated successfully.');
      } else {
        await apiRequest('/masters/sizes', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Size created successfully.');
      }
      navigate('/inventory/sizes');
    } catch (err: any) {
      setError(err?.message || 'Failed to save size.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-extrabold text-[#3C9F89] sm:text-xl">{isEdit ? 'Edit Size' : 'Add Size'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="w-full min-w-0 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs sm:p-5 lg:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[#1F2937]">{isEdit ? 'Size Details' : 'Size Information'}</h2>
            <p className="mt-0.5 text-xs font-medium text-[#6B7280]">{isEdit ? 'Update existing garment size.' : 'Create a new size for Hopkid product variants.'}</p>
          </div>
          <button type="button" onClick={() => navigate('/inventory/sizes')} className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6]">
            <RiArrowLeftLine className="h-4 w-4" />
            Back to List
          </button>
        </div>

        {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">{error}</div>}

        {loading ? (
          <div className="py-10 text-center text-xs font-semibold text-[#6B7280]">Loading size...</div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
              <div className="min-w-0 md:col-span-6 xl:col-span-6">
                <label htmlFor="size-name" className="mb-1.5 block text-xs font-bold text-[#374151]">Size Name <span className="text-rose-500">*</span></label>
                <input
                  id="size-name"
                  type="text"
                  value={sizeName}
                  onChange={(e) => { setSizeName(e.target.value); if (fieldErrors.sizeName) setFieldErrors({}); setError(null); }}
                  placeholder="e.g. 2-3Y, 4-5Y, XL"
                  className={`h-11 w-full rounded-xl border bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] outline-none transition focus:bg-white md:h-10 ${fieldErrors.sizeName ? 'border-rose-400 focus:border-rose-500' : 'border-[#D1D5DB] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15'}`}
                />
                {fieldErrors.sizeName && <p className="mt-1 text-[11px] font-semibold text-rose-600">{fieldErrors.sizeName}</p>}
              </div>

              <div className="min-w-0 md:col-span-6 xl:col-span-4">
                <label htmlFor="size-code" className="mb-1.5 block text-xs font-bold text-[#374151]">Short Code</label>
                <input
                  id="size-code"
                  type="text"
                  maxLength={20}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                  placeholder="Optional (e.g. 2-3Y)"
                  className="h-11 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 font-mono text-xs font-semibold uppercase text-[#1F2937] outline-none transition focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15 md:h-10"
                />
              </div>

              <div className="min-w-0 md:col-span-12 xl:col-span-2">
                <span className="mb-1.5 hidden text-xs font-bold text-transparent select-none xl:block">Status</span>
                <label className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 transition hover:border-[#3C9F89]/40 md:h-10">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 shrink-0 rounded accent-[#3C9F89]" />
                  <span className="whitespace-nowrap text-xs font-bold text-[#1F2937]">Is Active</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[#E5E7EB] pt-4 sm:flex sm:flex-wrap sm:items-center sm:justify-start sm:gap-2">
              <button type="submit" disabled={saving} className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-6 text-xs font-extrabold text-white transition hover:bg-[#318572] disabled:opacity-50 sm:h-9">
                <RiSaveLine className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button type="button" disabled={saving} onClick={() => navigate('/inventory/sizes')} className="h-11 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-5 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6] disabled:opacity-50 sm:h-9">
                Cancel
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
