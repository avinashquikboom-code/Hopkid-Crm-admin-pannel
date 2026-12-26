import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiFileCopyLine,
  RiRefreshLine,
  RiSaveLine,
} from '@remixicon/react';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';
import {
  DEFAULT_VOUCHER_STYLE,
  VOUCHER_LAYOUTS,
  vouchersApi,
  type VoucherStyle,
} from '@/features/gift-cards/api';
import { VoucherCardPreview } from '@/features/gift-cards/components/VoucherCardPreview';

const COLOR_PRESETS = [
  { name: 'Hopkid Teal', bg: '#0B4F3F', grad: '#3C9F89', text: '#FFFFFF', amount: '#FABF14' },
  { name: 'Emerald Deep', bg: '#064E3B', grad: '#057A70', text: '#FFFFFF', amount: '#EBF7F4' },
  { name: 'Royal Navy', bg: '#1E293B', grad: '#334155', text: '#FFFFFF', amount: '#38BDF8' },
  { name: 'Warm Gold', bg: '#78350F', grad: '#D97706', text: '#FFFFFF', amount: '#FEF3C7' },
];

export const VoucherStylesPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [styles, setStyles] = useState<VoucherStyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState<VoucherStyle>(DEFAULT_VOUCHER_STYLE);

  const load = useCallback(async (selectId?: number) => {
    setLoading(true);
    try {
      const res = await vouchersApi.listStyles();
      const list = res.items || [];
      setStyles(list);
      const chosen = list.find((s) => s.id === selectId) || list[0];
      if (chosen) {
        setDraft({ ...DEFAULT_VOUCHER_STYLE, ...chosen });
        setDirty(false);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load voucher styles', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateDraft = (patch: Partial<VoucherStyle>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const handleSave = async () => {
    if (!draft.name.trim()) {
      showToast('Style name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = draft.id
        ? (await vouchersApi.updateStyle(draft.id, draft)).item
        : (await vouchersApi.createStyle(draft)).item;
      showToast('Voucher style saved successfully');
      setDirty(false);
      await load(saved?.id);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save style', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async () => {
    if (!draft.id) return;
    try {
      const res = await vouchersApi.duplicateStyle(draft.id);
      showToast('Style duplicated');
      await load(res.item?.id);
    } catch (err: any) {
      showToast(err?.message || 'Failed to duplicate style', 'error');
    }
  };

  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    try {
      const url = await inventoryApi.uploadProductImage(file);
      if (url) updateDraft({ logo_url: String(url) });
      showToast('Logo uploaded');
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload logo', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#057A70]">Voucher Styles</h1>
          <p className="text-xs font-semibold text-[#545454]">Design gift voucher layouts, colors, QR/barcode visibility, and thermal receipts</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => navigate('/gift-cards/vouchers')} className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer">
            <RiArrowLeftLine className="h-4 w-4" />
            Voucher List
          </button>
          <button type="button" onClick={() => { setDraft({ ...DEFAULT_VOUCHER_STYLE, id: undefined, name: 'New Style', is_default: false }); setDirty(true); }} className="flex items-center gap-1 rounded-xl border border-[#3C9F89] bg-white px-3.5 py-2 text-xs font-bold text-[#057A70] cursor-pointer">
            <RiAddLine className="h-4 w-4" />
            New Style
          </button>
          {draft.id && (
            <button type="button" onClick={handleDuplicate} className="flex items-center gap-1 rounded-xl border border-[#EBEBEB] bg-[#EBF7F4] px-3.5 py-2 text-xs font-bold text-[#242424] cursor-pointer">
              <RiFileCopyLine className="h-4 w-4" />
              Duplicate
            </button>
          )}
          <button type="button" disabled={saving} onClick={handleSave} className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] disabled:opacity-60 cursor-pointer">
            {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
            {dirty ? 'Save Style *' : 'Save Style'}
          </button>
        </div>
      </div>

      {/* 3-Column Desktop Layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left: Style List */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5 shadow-sm lg:col-span-3 space-y-2">
          <h2 className="border-b border-[#EBEBEB] pb-2 font-brand text-xs font-extrabold uppercase tracking-wide text-[#057A70]">
            Saved Styles
          </h2>
          {loading ? (
            <p className="py-6 text-center text-xs text-[#6B7280]">Loading...</p>
          ) : styles.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B7280]">No saved styles yet. Save the editor to create your first style.</p>
          ) : (
            styles.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => { setDraft({ ...DEFAULT_VOUCHER_STYLE, ...s }); setDirty(false); }}
                className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left text-xs transition cursor-pointer ${
                  draft.id === s.id ? 'border-[#3C9F89] bg-[#EBF7F4]/70' : 'border-[#EBEBEB] hover:bg-[#F8FAFC]'
                }`}
              >
                <span className="h-7 w-7 shrink-0 rounded-lg shadow-inner" style={{ background: `linear-gradient(135deg, ${s.bg_color}, ${s.gradient_color})` }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-[#242424]">{s.name}</p>
                  <p className="truncate text-[10px] text-[#6B7280]">{VOUCHER_LAYOUTS.find((l) => l.key === s.layout)?.label || s.layout}</p>
                </div>
                {s.is_default && <span className="rounded bg-[#3C9F89] px-1.5 py-0.5 text-[9px] font-bold text-white">Default</span>}
              </button>
            ))
          )}
        </section>

        {/* Middle: Style Editor */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm lg:col-span-5 space-y-3 text-xs">
          <h2 className="border-b border-[#EBEBEB] pb-2 font-brand text-xs font-extrabold uppercase tracking-wide text-[#057A70]">
            Style Editor
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 font-bold text-[#545454]">
              Style Name
              <input value={draft.name} onChange={(e) => updateDraft({ name: e.target.value })} className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>
            <label className="space-y-1 font-bold text-[#545454]">
              Layout
              <select value={draft.layout} onChange={(e) => updateDraft({ layout: e.target.value })} className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]">
                {VOUCHER_LAYOUTS.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
              </select>
            </label>
          </div>

          {/* Quick Color Presets */}
          <div className="space-y-1">
            <span className="font-bold text-[#545454]">Quick Colour Presets</span>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => updateDraft({ bg_color: p.bg, gradient_color: p.grad, text_color: p.text, amount_color: p.amount })}
                  className="flex items-center gap-1.5 rounded-lg border border-[#EBEBEB] px-2 py-1 text-[10px] font-bold hover:border-[#3C9F89] cursor-pointer"
                >
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: `linear-gradient(135deg, ${p.bg}, ${p.grad})` }} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <label className="space-y-1 font-bold text-[#545454]">BG<input type="color" value={draft.bg_color} onChange={(e) => updateDraft({ bg_color: e.target.value })} className="h-9 w-full rounded-lg border border-[#EBEBEB]" /></label>
            <label className="space-y-1 font-bold text-[#545454]">Gradient<input type="color" value={draft.gradient_color} onChange={(e) => updateDraft({ gradient_color: e.target.value })} className="h-9 w-full rounded-lg border border-[#EBEBEB]" /></label>
            <label className="space-y-1 font-bold text-[#545454]">Text<input type="color" value={draft.text_color} onChange={(e) => updateDraft({ text_color: e.target.value })} className="h-9 w-full rounded-lg border border-[#EBEBEB]" /></label>
            <label className="space-y-1 font-bold text-[#545454]">Amount<input type="color" value={draft.amount_color} onChange={(e) => updateDraft({ amount_color: e.target.value })} className="h-9 w-full rounded-lg border border-[#EBEBEB]" /></label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1 font-bold text-[#545454]">Angle (°)<input type="number" min={0} max={360} value={draft.gradient_angle} onChange={(e) => updateDraft({ gradient_angle: Number(e.target.value) || 0 })} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-2 font-semibold" /></label>
            <label className="space-y-1 font-bold text-[#545454]">Radius (px)<input type="number" min={0} max={36} value={draft.corner_radius} onChange={(e) => updateDraft({ corner_radius: Number(e.target.value) || 0 })} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-2 font-semibold" /></label>
            <label className="space-y-1 font-bold text-[#545454]">Font<select value={draft.font_family} onChange={(e) => updateDraft({ font_family: e.target.value })} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-2 font-semibold"><option value="Fredoka">Fredoka</option><option value="Inter">Inter</option></select></label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 font-bold text-[#545454]">Brand Text<input value={draft.brand_text} onChange={(e) => updateDraft({ brand_text: e.target.value })} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold" /></label>
            <label className="space-y-1 font-bold text-[#545454]">Label<input value={draft.label_text} onChange={(e) => updateDraft({ label_text: e.target.value })} className="h-9 w-full rounded-xl border border-[#EBEBEB] px-3 font-semibold" /></label>
          </div>

          <label className="block space-y-1 font-bold text-[#545454]">
            Logo Upload
            <input type="file" accept="image/*" onChange={(e) => void handleLogoUpload(e.target.files?.[0])} className="block text-[11px]" />
          </label>

          <div className="flex flex-wrap gap-4 pt-1 font-bold text-[#242424]">
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={draft.show_logo} onChange={(e) => updateDraft({ show_logo: e.target.checked })} className="accent-[#3C9F89]" />Logo</label>
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={draft.show_qr} onChange={(e) => updateDraft({ show_qr: e.target.checked })} className="accent-[#3C9F89]" />QR Code</label>
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={draft.show_barcode} onChange={(e) => updateDraft({ show_barcode: e.target.checked })} className="accent-[#3C9F89]" />Barcode</label>
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={draft.show_terms} onChange={(e) => updateDraft({ show_terms: e.target.checked })} className="accent-[#3C9F89]" />Terms</label>
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={draft.is_default} onChange={(e) => updateDraft({ is_default: e.target.checked })} className="accent-[#3C9F89]" />Default</label>
          </div>

          <label className="block space-y-1 font-bold text-[#545454]">
            Terms &amp; Conditions
            <textarea rows={2} value={draft.terms_text} onChange={(e) => updateDraft({ terms_text: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-2.5 text-xs font-semibold" />
          </label>
        </section>

        {/* Right: Main & Thermal Preview */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm lg:col-span-4 space-y-4">
          <h2 className="border-b border-[#EBEBEB] pb-2 font-brand text-xs font-extrabold uppercase tracking-wide text-[#057A70]">
            Live Preview
          </h2>
          <VoucherCardPreview
            style={draft}
            amount={2000}
            code="HKGV-SAMPLE"
            recipientName="Aarav Patel"
            validFrom="2026-12-25"
            validTo="2027-12-24"
          />
          <div className="border-t border-[#EBEBEB] pt-3 space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#6B7280] text-center">Thermal Receipt Preview</p>
            <VoucherCardPreview
              thermal
              style={draft}
              amount={2000}
              code="HKGV-SAMPLE"
              recipientName="Aarav Patel"
              validFrom="2026-12-25"
              validTo="2027-12-24"
            />
          </div>
        </section>
      </div>
    </div>
  );
};
