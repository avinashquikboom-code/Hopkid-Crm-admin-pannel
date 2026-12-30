import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { RiArrowLeftLine, RiCloseLine, RiSaveLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { useToast } from '@/shared/context/ToastContext';

interface SizeOption {
  id: number;
  name: string;
  code?: string | null;
}

export const SizeGroupFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isEdit = Boolean(id);

  const [groupName, setGroupName] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [allSizes, setAllSizes] = useState<SizeOption[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ groupName?: string }>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const load = async () => {
      try {
        const sizesRes = await apiRequest<{ items?: any[] }>('/masters/sizes?isActive=1&limit=500');
        if (cancelled) return;
        const sizeOpts: SizeOption[] = (sizesRes?.items || []).map((s) => ({
          id: Number(s.id),
          name: s.sizeName || s.name,
          code: s.shortCode || s.code || null,
        }));
        setAllSizes(sizeOpts);

        if (isEdit && id) {
          const groupRes = await apiRequest<{ item?: any; data?: any }>(`/masters/size-groups/${id}`);
          if (cancelled) return;
          const item = groupRes?.item || groupRes?.data;
          if (!item) throw new Error('Size Group not found.');
          setGroupName(item.groupName || item.name || '');
          const ids: number[] = Array.isArray(item.sizeIds) ? item.sizeIds.map(Number) : [];
          setSelectedIds(Array.from(new Set(ids)));
          // Preserve any previously attached inactive sizes so they remain visible
          if (Array.isArray(item.sizes)) {
            setAllSizes((prev) => {
              const seen = new Set(prev.map((p) => p.id));
              const extras = item.sizes.filter((s: any) => !seen.has(Number(s.id))).map((s: any) => ({ id: Number(s.id), name: s.name, code: s.code || null }));
              return [...prev, ...extras];
            });
          }
          setIsActive(item.isActive !== undefined ? Boolean(item.isActive) : Number(item.active ?? 1) === 1);
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Failed to load data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [id, isEdit]);

  const sizeMap = useMemo(() => new Map(allSizes.map((s) => [s.id, s])), [allSizes]);
  const availableSizes = useMemo(() => allSizes.filter((s) => !selectedIds.includes(s.id)), [allSizes, selectedIds]);

  const addSize = (sizeIdStr: string) => {
    const sid = Number(sizeIdStr);
    if (!Number.isInteger(sid) || sid <= 0) return;
    setSelectedIds((prev) => (prev.includes(sid) ? prev : [...prev, sid]));
  };

  const removeSize = (sid: number) => {
    setSelectedIds((prev) => prev.filter((x) => x !== sid));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!groupName.trim()) {
      setFieldErrors({ groupName: 'Size Group Name is required.' });
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = { groupName: groupName.trim(), sizeIds: selectedIds, isActive };
      if (isEdit && id) {
        await apiRequest(`/masters/size-groups/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Size Group updated successfully.');
      } else {
        await apiRequest('/masters/size-groups', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Size Group created successfully.');
      }
      navigate('/inventory/size-groups');
    } catch (err: any) {
      setError(err?.message || 'Failed to save size group.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-extrabold text-[#3C9F89] sm:text-xl">{isEdit ? 'Edit Size Group' : 'Add Size Group'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="w-full min-w-0 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs sm:p-5 lg:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[#1F2937]">{isEdit ? 'Size Group Details' : 'Size Group Information'}</h2>
            <p className="mt-0.5 text-xs font-medium text-[#6B7280]">Associate existing Size Master records without duplicating size names.</p>
          </div>
          <button type="button" onClick={() => navigate('/inventory/size-groups')} className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6]">
            <RiArrowLeftLine className="h-4 w-4" />
            Back to List
          </button>
        </div>

        {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">{error}</div>}

        {loading ? (
          <div className="py-10 text-center text-xs font-semibold text-[#6B7280]">Loading size group...</div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
              <div className="min-w-0 md:col-span-7 xl:col-span-5">
                <label htmlFor="size-group-name" className="mb-1.5 block text-xs font-bold text-[#374151]">Size Group Name <span className="text-rose-500">*</span></label>
                <input
                  id="size-group-name"
                  type="text"
                  value={groupName}
                  onChange={(e) => { setGroupName(e.target.value); if (fieldErrors.groupName) setFieldErrors({}); setError(null); }}
                  placeholder="e.g. Kids Standard (2Y-10Y)"
                  className={`h-11 w-full rounded-xl border bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] outline-none transition focus:bg-white md:h-10 ${fieldErrors.groupName ? 'border-rose-400 focus:border-rose-500' : 'border-[#D1D5DB] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15'}`}
                />
                {fieldErrors.groupName && <p className="mt-1 text-[11px] font-semibold text-rose-600">{fieldErrors.groupName}</p>}
              </div>

              <div className="min-w-0 md:col-span-5 xl:col-span-5">
                <label htmlFor="select-sizes" className="mb-1.5 block text-xs font-bold text-[#374151]">Select Sizes</label>
                <select
                  id="select-sizes"
                  value=""
                  onChange={(e) => addSize(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold text-[#1F2937] outline-none transition focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15 md:h-10"
                >
                  <option value="">{availableSizes.length ? 'Choose a size to add...' : 'All sizes selected'}</option>
                  {availableSizes.map((s) => (
                    <option key={s.id} value={String(s.id)}>{s.name}{s.code && s.code !== s.name ? ` (${s.code})` : ''}</option>
                  ))}
                </select>
              </div>

              <div className="min-w-0 md:col-span-12 xl:col-span-2">
                <span className="mb-1.5 hidden text-xs font-bold text-transparent select-none xl:block">Status</span>
                <label className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 transition hover:border-[#3C9F89]/40 md:h-10">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 shrink-0 rounded accent-[#3C9F89]" />
                  <span className="whitespace-nowrap text-xs font-bold text-[#1F2937]">Is Active</span>
                </label>
              </div>
            </div>

            {/* Selected Sizes Chips */}
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
              <p className="mb-2 text-[11px] font-bold text-[#4B5563]">Selected Sizes ({selectedIds.length})</p>
              {selectedIds.length === 0 ? (
                <p className="text-xs text-[#9CA3AF]">No sizes selected yet. Choose sizes from the dropdown above.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selectedIds.map((sid) => {
                    const s = sizeMap.get(sid);
                    return (
                      <span key={sid} className="inline-flex items-center gap-1.5 rounded-lg border border-[#3C9F89]/30 bg-[#EBF7F4] px-2.5 py-1 text-xs font-bold text-[#057A70]">
                        {s?.name || `Size #${sid}`}
                        <button type="button" onClick={() => removeSize(sid)} aria-label={`Remove ${s?.name || sid}`} className="cursor-pointer rounded text-[#057A70] hover:text-rose-600">
                          <RiCloseLine className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[#E5E7EB] pt-4 sm:flex sm:flex-wrap sm:items-center sm:justify-start sm:gap-2">
              <button type="submit" disabled={saving} className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-6 text-xs font-extrabold text-white transition hover:bg-[#318572] disabled:opacity-50 sm:h-9">
                <RiSaveLine className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button type="button" disabled={saving} onClick={() => navigate('/inventory/size-groups')} className="h-11 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-5 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6] disabled:opacity-50 sm:h-9">
                Cancel
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
