import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { RiArrowLeftLine, RiSaveLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { useToast } from '@/shared/context/ToastContext';

const HEX_RE = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

export const ColorFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isEdit = Boolean(id);

  const [colorName, setColorName] = useState('');
  const [hexCode, setHexCode] = useState('#3C9F89');
  const [shortCode, setShortCode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ colorName?: string; hexCode?: string }>({});

  useEffect(() => {
    if (!isEdit || !id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiRequest<{ item?: any; data?: any }>(`/masters/colors/${id}`)
      .then((res) => {
        if (cancelled) return;
        const item = res?.item || res?.data;
        if (!item) throw new Error('Color not found.');
        setColorName(item.colorName || item.name || '');
        setHexCode(item.hexCode || item.hex_code || '#3C9F89');
        setShortCode(item.shortCode || item.code || '');
        setIsActive(item.isActive !== undefined ? Boolean(item.isActive) : Number(item.active ?? 1) === 1);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Failed to load color.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const pickerHex = HEX_RE.test(hexCode.trim())
    ? hexCode.trim().length === 4
      ? `#${hexCode[1]}${hexCode[1]}${hexCode[2]}${hexCode[2]}${hexCode[3]}${hexCode[3]}`
      : hexCode.trim()
    : '#3C9F89';

  const validate = () => {
    const errs: { colorName?: string; hexCode?: string } = {};
    if (!colorName.trim()) errs.colorName = 'Color Name is required.';
    const rawHex = hexCode.trim().startsWith('#') ? hexCode.trim() : `#${hexCode.trim()}`;
    if (!HEX_RE.test(rawHex)) errs.hexCode = 'Enter a valid HEX code (e.g. #3C9F89).';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !validate()) return;
    setSaving(true);
    setError(null);
    try {
      const normalizedHex = (hexCode.trim().startsWith('#') ? hexCode.trim() : `#${hexCode.trim()}`).toUpperCase();
      const payload = {
        colorName: colorName.trim(),
        hexCode: normalizedHex,
        shortCode: shortCode.trim() ? shortCode.trim().toUpperCase() : null,
        isActive,
      };
      if (isEdit && id) {
        await apiRequest(`/masters/colors/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Color updated successfully.');
      } else {
        await apiRequest('/masters/colors', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Color created successfully.');
      }
      navigate('/inventory/colors');
    } catch (err: any) {
      setError(err?.message || 'Failed to save color.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-extrabold text-[#3C9F89] sm:text-xl">
          {isEdit ? 'Edit Color' : 'Add Color'}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full min-w-0 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs sm:p-5 lg:p-6"
      >
        {/* Top Row inside Card */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[#1F2937]">
              {isEdit ? 'Color Details' : 'Color Information'}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
              {isEdit ? 'Update existing color swatch and code.' : 'Create a new color swatch for products and variants.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/inventory/colors')}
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
          <div className="py-10 text-center text-xs font-semibold text-[#6B7280]">Loading color...</div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
              {/* Color Name */}
              <div className="min-w-0 md:col-span-6 xl:col-span-4">
                <label htmlFor="color-name" className="mb-1.5 block text-xs font-bold text-[#374151]">
                  Color Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="color-name"
                  type="text"
                  value={colorName}
                  onChange={(e) => {
                    setColorName(e.target.value);
                    if (fieldErrors.colorName) setFieldErrors((p) => ({ ...p, colorName: undefined }));
                    setError(null);
                  }}
                  placeholder="e.g. Hopkid Mint"
                  className={`h-11 w-full rounded-xl border bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#1F2937] outline-none transition focus:bg-white md:h-10 ${
                    fieldErrors.colorName
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-[#D1D5DB] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15'
                  }`}
                />
                {fieldErrors.colorName && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-600">{fieldErrors.colorName}</p>
                )}
              </div>

              {/* Color Hex (picker + input + live preview) */}
              <div className="min-w-0 md:col-span-6 xl:col-span-4">
                <label htmlFor="color-hex" className="mb-1.5 block text-xs font-bold text-[#374151]">
                  Color Hex <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Pick color"
                    value={pickerHex}
                    onChange={(e) => {
                      setHexCode(e.target.value.toUpperCase());
                      if (fieldErrors.hexCode) setFieldErrors((p) => ({ ...p, hexCode: undefined }));
                    }}
                    className="h-11 w-12 shrink-0 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white p-1 md:h-10"
                  />
                  <input
                    id="color-hex"
                    type="text"
                    value={hexCode}
                    onChange={(e) => {
                      setHexCode(e.target.value.toUpperCase());
                      if (fieldErrors.hexCode) setFieldErrors((p) => ({ ...p, hexCode: undefined }));
                    }}
                    placeholder="#3C9F89"
                    className={`h-11 min-w-0 flex-1 rounded-xl border bg-[#F9FAFB] px-3 font-mono text-xs font-bold text-[#1F2937] outline-none transition focus:bg-white md:h-10 ${
                      fieldErrors.hexCode
                        ? 'border-rose-400 focus:border-rose-500'
                        : 'border-[#D1D5DB] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15'
                    }`}
                  />
                  <span
                    className="inline-block h-11 w-11 shrink-0 rounded-xl border border-[#D1D5DB] shadow-2xs md:h-10 md:w-10"
                    style={{ backgroundColor: pickerHex }}
                    title={`Live preview: ${pickerHex}`}
                  />
                </div>
                {fieldErrors.hexCode && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-600">{fieldErrors.hexCode}</p>
                )}
              </div>

              {/* Short Code */}
              <div className="min-w-0 md:col-span-6 xl:col-span-2">
                <label htmlFor="color-short-code" className="mb-1.5 block text-xs font-bold text-[#374151]">
                  Short Code
                </label>
                <input
                  id="color-short-code"
                  type="text"
                  maxLength={20}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                  placeholder="e.g. MNT"
                  className="h-11 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 font-mono text-xs font-semibold uppercase text-[#1F2937] outline-none transition focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15 md:h-10"
                />
              </div>

              {/* Is Active */}
              <div className="min-w-0 md:col-span-6 xl:col-span-2">
                <span className="mb-1.5 hidden text-xs font-bold text-transparent select-none md:block">
                  Status
                </span>
                <label className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 transition hover:border-[#3C9F89]/40 md:h-10">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded accent-[#3C9F89]"
                  />
                  <span className="whitespace-nowrap text-xs font-bold text-[#1F2937]">Is Active</span>
                </label>
              </div>
            </div>

            {/* Footer Buttons: bottom-left */}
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
                onClick={() => navigate('/inventory/colors')}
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
