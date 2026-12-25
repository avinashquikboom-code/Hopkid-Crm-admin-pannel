import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiBarcodeLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiDownload2Line,
  RiEditLine,
  RiEyeLine,
  RiPercentLine,
  RiPriceTag3Line,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiStore2Line,
} from '@remixicon/react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { mastersApi } from '@/features/masters/api';
import { inventoryApi } from '@/features/inventory/api';
import type { MasterRecord } from '@/schemas';
import {
  discountsApi,
  type DiscountRangeSlab,
  type DiscountRecord,
} from '../discountsApi';

type BarcodeListKey = 'applied' | 'given_to' | 'exclude' | 'exclude_given';
type StatusTab = 'ALL' | 'ACTIVE' | 'INACTIVE';

interface FormState {
  title: string;
  discount_code: string;
  discount_mode: 'NORMAL' | 'RANGE_WISE' | 'BUY_X_GET_Y' | 'PRODUCT_FIXED_AMOUNT';
  discount_applicable: 'PRODUCT_WISE' | 'ENTIRE_BILL';
  discount_type: 'PERCENTAGE' | 'FIXED';
  discount_value: number;
  auto_apply: boolean;
  exclude_already_discounted: boolean;
  ranges: DiscountRangeSlab[];
  buy_get: { buy_qty: number; get_qty: number; reward_type: string; reward_value: number };
  fixed_price: number;
  branch_ids: number[];
  target_type: string;
  apply_entire_selection: boolean;
  target_category_ids: number[];
  target_sub_category_ids: number[];
  target_brand_ids: number[];
  target_design_nos: string[];
  target_product_ids: number[];
  excluded_product_ids: number[];
  barcodes: Record<BarcodeListKey, string[]>;
  min_requirement_type: 'NONE' | 'AMOUNT' | 'QUANTITY';
  min_purchase_amount: number;
  min_quantity: number;
  start_at: string;
  has_end_date: boolean;
  end_at: string;
  is_active: boolean;
}

const MODE_LABELS: Record<DiscountRecord['discount_mode'], string> = {
  NORMAL: 'Normal',
  RANGE_WISE: 'Range-wise',
  BUY_X_GET_Y: 'Buy X Get Y',
  PRODUCT_FIXED_AMOUNT: 'Fixed Price',
};

const TARGET_OPTIONS = [
  { value: 'ENTIRE_SELECTION', label: 'Apply to Entire Selection' },
  { value: 'CATEGORY', label: 'Specific Category' },
  { value: 'BRAND', label: 'Specific Brand' },
  { value: 'PRODUCT', label: 'Specific Products' },
  { value: 'BRAND_CATEGORY', label: 'Brand + Category' },
  { value: 'BRAND_SUBCATEGORY', label: 'Brand + SubCategory' },
  { value: 'BRAND_DESIGN_NO', label: 'Brand + Design No' },
];

const BARCODE_SECTIONS: Array<{ key: BarcodeListKey; label: string; hint: string }> = [
  { key: 'applied', label: 'Applied Barcodes', hint: 'Discount applies to these barcodes' },
  { key: 'given_to', label: 'Given To Barcodes', hint: 'Reward / free item barcodes' },
  { key: 'exclude', label: 'Exclude Barcodes', hint: 'Excluded from qualifying criteria' },
  { key: 'exclude_given', label: 'Exclude (Given) Barcodes', hint: 'Excluded from reward items' },
];

const toLocalDateTimeInput = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatDateTime = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const makeDefaultForm = (defaultBranchIds: number[] = []): FormState => ({
  title: '',
  discount_code: '',
  discount_mode: 'NORMAL',
  discount_applicable: 'PRODUCT_WISE',
  discount_type: 'PERCENTAGE',
  discount_value: 10,
  auto_apply: false,
  exclude_already_discounted: false,
  ranges: [{ min_amount: 0, max_amount: 1000, discount_type: 'PERCENTAGE', discount_value: 5 }],
  buy_get: { buy_qty: 2, get_qty: 1, reward_type: 'FREE', reward_value: 100 },
  fixed_price: 0,
  branch_ids: defaultBranchIds,
  target_type: 'ENTIRE_SELECTION',
  apply_entire_selection: true,
  target_category_ids: [],
  target_sub_category_ids: [],
  target_brand_ids: [],
  target_design_nos: [],
  target_product_ids: [],
  excluded_product_ids: [],
  barcodes: { applied: [], given_to: [], exclude: [], exclude_given: [] },
  min_requirement_type: 'NONE',
  min_purchase_amount: 0,
  min_quantity: 0,
  start_at: toLocalDateTimeInput(new Date().toISOString()),
  has_end_date: false,
  end_at: '',
  is_active: true,
});

const recordToForm = (rec: DiscountRecord): FormState => ({
  title: rec.title || '',
  discount_code: rec.discount_code || '',
  discount_mode: rec.discount_mode || 'NORMAL',
  discount_applicable: rec.discount_applicable || 'PRODUCT_WISE',
  discount_type: rec.discount_type || 'PERCENTAGE',
  discount_value: Number(rec.discount_value || 0),
  auto_apply: Boolean(rec.auto_apply),
  exclude_already_discounted: Boolean(rec.exclude_already_discounted),
  ranges:
    Array.isArray(rec.ranges) && rec.ranges.length > 0
      ? rec.ranges.map((r) => ({
          min_amount: Number(r.min_amount || 0),
          max_amount: r.max_amount === null || r.max_amount === undefined ? null : Number(r.max_amount),
          discount_type: r.discount_type === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
          discount_value: Number(r.discount_value || 0),
        }))
      : [{ min_amount: 0, max_amount: null, discount_type: 'PERCENTAGE', discount_value: 0 }],
  buy_get: rec.buy_get || { buy_qty: 2, get_qty: 1, reward_type: 'FREE', reward_value: 100 },
  fixed_price: Number(rec.fixed_price || 0),
  branch_ids: Array.isArray(rec.branch_ids) ? rec.branch_ids.map(Number) : [],
  target_type: rec.target_type || 'ENTIRE_SELECTION',
  apply_entire_selection: rec.apply_entire_selection !== false,
  target_category_ids: Array.isArray(rec.target_category_ids) ? rec.target_category_ids.map(Number) : [],
  target_sub_category_ids: Array.isArray(rec.target_sub_category_ids) ? rec.target_sub_category_ids.map(Number) : [],
  target_brand_ids: Array.isArray(rec.target_brand_ids) ? rec.target_brand_ids.map(Number) : [],
  target_design_nos: Array.isArray(rec.target_design_nos) ? rec.target_design_nos : [],
  target_product_ids: Array.isArray(rec.target_product_ids) ? rec.target_product_ids.map(Number) : [],
  excluded_product_ids: Array.isArray(rec.excluded_product_ids) ? rec.excluded_product_ids.map(Number) : [],
  barcodes: {
    applied: Array.isArray(rec.barcodes?.applied) ? rec.barcodes.applied : [],
    given_to: Array.isArray(rec.barcodes?.given_to) ? rec.barcodes.given_to : [],
    exclude: Array.isArray(rec.barcodes?.exclude) ? rec.barcodes.exclude : [],
    exclude_given: Array.isArray(rec.barcodes?.exclude_given) ? rec.barcodes.exclude_given : [],
  },
  min_requirement_type: rec.min_requirement_type || 'NONE',
  min_purchase_amount: Number(rec.min_purchase_amount || 0),
  min_quantity: Number(rec.min_quantity || 0),
  start_at: toLocalDateTimeInput(rec.start_at),
  has_end_date: Boolean(rec.has_end_date),
  end_at: toLocalDateTimeInput(rec.end_at),
  is_active: rec.is_active !== false,
});

const statusBadge = (status: DiscountRecord['status']) => {
  if (status === 'ACTIVE') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status === 'EXPIRED') {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  return 'bg-slate-100 text-slate-600 border-slate-200';
};

const validityLabel = (rec: DiscountRecord) => {
  if (!rec.start_at && !rec.end_at) return 'Always Valid';
  const start = rec.start_at ? new Date(rec.start_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Now';
  if (!rec.has_end_date || !rec.end_at) return `${start} → No Expiry`;
  const end = new Date(rec.end_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  return `${start} → ${end}`;
};

const discountSummary = (rec: DiscountRecord) => {
  if (rec.discount_mode === 'NORMAL') {
    return rec.discount_type === 'FIXED' ? `₹${rec.discount_value} Off` : `${rec.discount_value}% Off`;
  }
  if (rec.discount_mode === 'RANGE_WISE') {
    return `${rec.ranges?.length || 0} slab(s)`;
  }
  if (rec.discount_mode === 'BUY_X_GET_Y') {
    return `Buy ${rec.buy_get?.buy_qty || 0} Get ${rec.buy_get?.get_qty || 0}`;
  }
  return `Fixed ₹${rec.fixed_price || 0}`;
};

export const CrmDiscountsPage: React.FC = () => {
  const { branches } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();

  const [view, setView] = useState<'LIST' | 'FORM'>(() =>
    location.pathname.toLowerCase().includes('discountcreate') ? 'FORM' : 'LIST'
  );
  const [editingId, setEditingId] = useState<number | null>(null);
  const [viewing, setViewing] = useState<DiscountRecord | null>(null);

  // List state
  const [items, setItems] = useState<DiscountRecord[]>([]);
  const [counts, setCounts] = useState({ all: 0, active: 0, inactive: 0 });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Master data for targeting
  const [categories, setCategories] = useState<MasterRecord[]>([]);
  const [subCategories, setSubCategories] = useState<MasterRecord[]>([]);
  const [brands, setBrands] = useState<MasterRecord[]>([]);
  const [productMap, setProductMap] = useState<Record<number, string>>({});

  // Product search for target / exclude
  const [targetProdQuery, setTargetProdQuery] = useState('');
  const [targetProdResults, setTargetProdResults] = useState<Array<Record<string, any>>>([]);
  const [excludeProdQuery, setExcludeProdQuery] = useState('');
  const [excludeProdResults, setExcludeProdResults] = useState<Array<Record<string, any>>>([]);

  // Design no input
  const [designNoDraft, setDesignNoDraft] = useState('');

  // Form state
  const [form, setForm] = useState<FormState>(() => makeDefaultForm([]));
  const [saving, setSaving] = useState(false);

  // Barcode modal state
  const [barcodeModalKey, setBarcodeModalKey] = useState<BarcodeListKey | null>(null);
  const [barcodeDraft, setBarcodeDraft] = useState('');

  const activeBranches = useMemo(
    () => (branches || []).filter((b: any) => b.active !== 0),
    [branches]
  );

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  // Load master lists once
  useEffect(() => {
    Promise.allSettled([
      mastersApi.list('categories'),
      mastersApi.list('sub-categories'),
      mastersApi.list('brands'),
    ]).then(([c, sc, b]) => {
      if (c.status === 'fulfilled') setCategories(c.value || []);
      if (sc.status === 'fulfilled') setSubCategories(sc.value || []);
      if (b.status === 'fulfilled') setBrands(b.value || []);
    });
  }, []);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await discountsApi.list({
        status: statusTab === 'ALL' ? undefined : statusTab,
        search: debouncedSearch || undefined,
        page,
        limit,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(Math.max(1, res.totalPages || 1));
      setCounts(res.counts || { all: 0, active: 0, inactive: 0 });
    } catch (err: any) {
      showToast(err?.message || 'Failed to load discounts.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusTab, debouncedSearch, page, limit, showToast]);

  useEffect(() => {
    if (view === 'LIST') {
      fetchList();
    }
  }, [view, fetchList]);

  // Search products for targeting
  useEffect(() => {
    const q = targetProdQuery.trim();
    if (!q) {
      setTargetProdResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await inventoryApi.listProductsFiltered({ search: q, limit: 12 });
        setTargetProdResults(res.items || []);
      } catch {
        setTargetProdResults([]);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [targetProdQuery]);

  // Search products for exclusion
  useEffect(() => {
    const q = excludeProdQuery.trim();
    if (!q) {
      setExcludeProdResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await inventoryApi.listProductsFiltered({ search: q, limit: 12 });
        setExcludeProdResults(res.items || []);
      } catch {
        setExcludeProdResults([]);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [excludeProdQuery]);

  const openCreate = () => {
    setEditingId(null);
    setForm(makeDefaultForm(activeBranches.map((b) => Number(b.id))));
    setView('FORM');
  };

  const openEdit = async (rec: DiscountRecord) => {
    try {
      const res = await discountsApi.get(rec.id);
      const item = res.item || rec;
      setEditingId(item.id);
      setForm(recordToForm(item));
      setView('FORM');
    } catch (err: any) {
      showToast(err?.message || 'Failed to load discount details.', 'error');
    }
  };

  const handleToggleStatus = async (rec: DiscountRecord) => {
    try {
      const next = !rec.is_active;
      await discountsApi.toggleStatus(rec.id, next);
      showToast(`Discount ${next ? 'activated' : 'deactivated'}.`, 'success');
      fetchList();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update status.', 'error');
    }
  };

  const handleDelete = async (rec: DiscountRecord) => {
    if (!window.confirm(`Delete discount "${rec.title}"? This action cannot be undone.`)) return;
    try {
      await discountsApi.remove(rec.id);
      showToast('Discount deleted.', 'success');
      fetchList();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete discount.', 'error');
    }
  };

  const handleExportCsv = () => {
    if (items.length === 0) {
      showToast('No records to export.', 'error');
      return;
    }
    const header = ['Title', 'Code', 'Mode', 'Summary', 'Validity', 'Status', 'Created On', 'Created By'];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = items.map((r) => [
      r.title,
      r.discount_code,
      MODE_LABELS[r.discount_mode] || r.discount_mode,
      discountSummary(r),
      validityLabel(r),
      r.status,
      formatDateTime(r.createdAt),
      r.created_by || 'Admin',
    ]);
    const csv = [header.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-discounts-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const toggleIdInArray = (arr: number[], id: number) =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

  const handleAddBarcodes = () => {
    if (!barcodeModalKey) return;
    const tokens = barcodeDraft
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    setForm((prev) => {
      const existing = new Set(prev.barcodes[barcodeModalKey]);
      tokens.forEach((t) => existing.add(t));
      return {
        ...prev,
        barcodes: { ...prev.barcodes, [barcodeModalKey]: Array.from(existing) },
      };
    });
    setBarcodeDraft('');
  };

  const handleRemoveBarcode = (key: BarcodeListKey, code: string) => {
    setForm((prev) => ({
      ...prev,
      barcodes: { ...prev.barcodes, [key]: prev.barcodes[key].filter((c) => c !== code) },
    }));
  };

  const handleAddDesignNo = () => {
    const val = designNoDraft.trim();
    if (!val) return;
    setForm((prev) =>
      prev.target_design_nos.includes(val)
        ? prev
        : { ...prev, target_design_nos: [...prev.target_design_nos, val] }
    );
    setDesignNoDraft('');
  };

  const handleAddProductId = (field: 'target_product_ids' | 'excluded_product_ids', prod: Record<string, any>) => {
    const id = Number(prod.id);
    if (!id) return;
    setProductMap((prev) => ({ ...prev, [id]: String(prod.name || prod.product_name || `#${id}`) }));
    setForm((prev) =>
      prev[field].includes(id) ? prev : { ...prev, [field]: [...prev[field], id] }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!form.title.trim()) {
      showToast('Discount title is required.', 'error');
      return;
    }
    if (!form.start_at) {
      showToast('Start Date & Time is required.', 'error');
      return;
    }
    if (form.has_end_date && form.end_at && new Date(form.end_at) <= new Date(form.start_at)) {
      showToast('End Date & Time must be later than Start Date & Time.', 'error');
      return;
    }
    if (form.discount_mode === 'NORMAL') {
      if (Number(form.discount_value) <= 0) {
        showToast('Discount value must be greater than 0.', 'error');
        return;
      }
      if (form.discount_type === 'PERCENTAGE' && Number(form.discount_value) > 100) {
        showToast('Percentage discount cannot exceed 100%.', 'error');
        return;
      }
    }
    if (form.discount_mode === 'RANGE_WISE' && form.ranges.length === 0) {
      showToast('Add at least one slab for Range-wise discount.', 'error');
      return;
    }

    const payload: Partial<DiscountRecord> = {
      ...form,
      title: form.title.trim(),
      discount_code: form.discount_code.trim().toUpperCase(),
      apply_entire_selection: form.target_type === 'ENTIRE_SELECTION',
      end_at: form.has_end_date ? form.end_at : '',
    };

    setSaving(true);
    try {
      if (editingId) {
        await discountsApi.update(editingId, payload);
        showToast('Discount updated successfully.', 'success');
      } else {
        await discountsApi.create(payload);
        showToast('Discount created successfully.', 'success');
      }
      setView('LIST');
      setEditingId(null);
      fetchList();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save discount.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const branchNameById = useMemo(() => {
    const map: Record<number, string> = {};
    activeBranches.forEach((b) => {
      map[Number(b.id)] = b.name;
    });
    return map;
  }, [activeBranches]);

  // ---------------------------------------------------------------------------
  // LIST VIEW
  // ---------------------------------------------------------------------------
  if (view === 'LIST') {
    const tabs: Array<{ key: StatusTab; label: string; count: number }> = [
      { key: 'ALL', label: 'All', count: counts.all },
      { key: 'ACTIVE', label: 'Active', count: counts.active },
      { key: 'INACTIVE', label: 'Inactive', count: counts.inactive },
    ];

    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-[#EBE4D8] rounded-xl px-5 py-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EBF7F4] text-[#3C9F89] flex items-center justify-center">
              <RiPriceTag3Line size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#143E35]">Discount</h1>
              <p className="text-xs text-slate-500">
                Manage normal, slab, Buy X Get Y & fixed-price discounts across branches
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#3C9F89]/30 bg-white text-[#236B5B] text-xs font-semibold hover:bg-[#F1FAF7] transition"
            >
              <RiDownload2Line size={15} />
              Export
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#3C9F89] text-white text-xs font-semibold hover:bg-[#318573] shadow-sm transition"
            >
              <RiAddLine size={16} />
              Add Discount
            </button>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-white border border-[#EBE4D8] rounded-xl shadow-sm overflow-hidden">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-[#F2ECE1]">
            <div className="flex items-center gap-1.5">
              {tabs.map((t) => {
                const active = statusTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setStatusTab(t.key);
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition border ${
                      active
                        ? 'bg-[#3C9F89] text-white border-[#3C9F89]'
                        : 'bg-[#FAF7F2] text-slate-600 border-[#EBE4D8] hover:bg-[#F1ECE2]'
                    }`}
                  >
                    <span>{t.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none ${
                        active ? 'bg-white/25 text-white' : 'bg-white text-slate-700'
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <RiSearchLine
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title or code..."
                  className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/30 w-56"
                />
              </div>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/30"
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} / page
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={fetchList}
                title="Refresh"
                className="p-1.5 rounded-lg border border-[#E5DEC9] bg-white text-slate-600 hover:bg-[#FAF7F2]"
              >
                <RiRefreshLine size={15} />
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF5EB] text-[#B8326A] uppercase tracking-wide text-[11px] font-bold border-b border-[#EFE8DA]">
                <tr>
                  <th className="px-4 py-3 w-36">Action</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Discount Type</th>
                  <th className="px-4 py-3">Validity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created On</th>
                  <th className="px-4 py-3">Created By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EDE2]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Loading discounts...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      No discounts found. Click <strong>+ Add Discount</strong> to create one.
                    </td>
                  </tr>
                ) : (
                  items.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#FDFBF6] transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(rec)}
                            title="Edit"
                            className="p-1.5 rounded-md bg-[#EBF7F4] text-[#236B5B] hover:bg-[#D5EFE8]"
                          >
                            <RiEditLine size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewing(rec)}
                            title="View Details"
                            className="p-1.5 rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100"
                          >
                            <RiEyeLine size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(rec)}
                            title={rec.is_active ? 'Deactivate' : 'Activate'}
                            className={`px-1.5 py-1 rounded-md text-[10px] font-semibold border transition ${
                              rec.is_active
                                ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {rec.is_active ? 'Off' : 'On'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rec)}
                            title="Delete"
                            className="p-1.5 rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100"
                          >
                            <RiDeleteBinLine size={14} />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#143E35]">{rec.title}</div>
                        {rec.discount_code && (
                          <div className="text-[11px] text-slate-500 font-mono">{rec.discount_code}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">
                          {MODE_LABELS[rec.discount_mode] || rec.discount_mode}
                        </div>
                        <div className="text-[11px] text-[#3C9F89] font-semibold">{discountSummary(rec)}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{validityLabel(rec)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(
                            rec.status
                          )}`}
                        >
                          {rec.status === 'ACTIVE' ? 'Active' : rec.status === 'EXPIRED' ? 'Expired' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDateTime(rec.createdAt)}</td>
                      <td className="px-4 py-3 text-slate-600">{rec.created_by || 'Admin'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-3 border-t border-[#F2ECE1] bg-[#FDFBF7] text-xs text-slate-600">
            <span>
              Showing {items.length === 0 ? 0 : (page - 1) * limit + 1}–
              {Math.min(page * limit, total)} of {total} entries
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-md border border-[#E5DEC9] bg-white disabled:opacity-40 hover:bg-[#FAF7F2]"
              >
                Prev
              </button>
              <span className="px-2 font-semibold text-[#143E35]">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-md border border-[#E5DEC9] bg-white disabled:opacity-40 hover:bg-[#FAF7F2]"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* View Discount Modal */}
        {viewing && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl border border-[#EBE4D8] w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#F2ECE1] bg-[#FAF5EB]">
                <div>
                  <h2 className="text-base font-bold text-[#143E35]">{viewing.title}</h2>
                  <p className="text-xs text-slate-500">
                    {viewing.discount_code ? `Code: ${viewing.discount_code} • ` : ''}
                    {MODE_LABELS[viewing.discount_mode]} • {discountSummary(viewing)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewing(null)}
                  className="p-1.5 rounded-lg hover:bg-white text-slate-500"
                >
                  <RiCloseLine size={18} />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EFE8DA]">
                    <div className="text-slate-500">Status</div>
                    <div className="font-bold text-[#143E35] mt-0.5">{viewing.status}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EFE8DA]">
                    <div className="text-slate-500">Applicable</div>
                    <div className="font-bold text-[#143E35] mt-0.5">
                      {viewing.discount_applicable === 'ENTIRE_BILL' ? 'Entire Bill' : 'Product-wise'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EFE8DA]">
                    <div className="text-slate-500">Auto Apply</div>
                    <div className="font-bold text-[#143E35] mt-0.5">{viewing.auto_apply ? 'Yes' : 'No'}</div>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-[#EFE8DA]">
                  <div className="font-bold text-[#B8326A] uppercase text-[11px] mb-1">Validity & Requirements</div>
                  <div className="text-slate-700">Schedule: {validityLabel(viewing)}</div>
                  <div className="text-slate-700 mt-1">
                    Min Requirement:{' '}
                    {viewing.min_requirement_type === 'AMOUNT'
                      ? `Purchase ≥ ₹${viewing.min_purchase_amount}`
                      : viewing.min_requirement_type === 'QUANTITY'
                      ? `Quantity ≥ ${viewing.min_quantity}`
                      : 'None'}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-[#EFE8DA]">
                  <div className="font-bold text-[#B8326A] uppercase text-[11px] mb-1">Branches</div>
                  <div className="flex flex-wrap gap-1.5">
                    {viewing.branch_ids?.length ? (
                      viewing.branch_ids.map((id) => (
                        <span
                          key={id}
                          className="px-2 py-0.5 rounded-full bg-[#EBF7F4] text-[#236B5B] font-medium"
                        >
                          {branchNameById[id] || `Branch #${id}`}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500">All Branches</span>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-[#EFE8DA]">
                  <div className="font-bold text-[#B8326A] uppercase text-[11px] mb-1">Targeting & Barcodes</div>
                  <div className="text-slate-700 mb-2">
                    Target: <strong>{viewing.target_type}</strong>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {BARCODE_SECTIONS.map((s) => (
                      <div key={s.key} className="p-2 rounded bg-[#FAF7F2] border border-[#EFE8DA]">
                        <div className="text-[10px] text-slate-500">{s.label}</div>
                        <div className="font-bold text-[#143E35] text-sm">
                          {viewing.barcodes?.[s.key]?.length || 0}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 px-5 py-3 border-t border-[#F2ECE1] bg-[#FDFBF7]">
                <button
                  type="button"
                  onClick={() => {
                    const rec = viewing;
                    setViewing(null);
                    openEdit(rec);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#3C9F89] text-white text-xs font-semibold hover:bg-[#318573]"
                >
                  Edit Discount
                </button>
                <button
                  type="button"
                  onClick={() => setViewing(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-[#E5DEC9] bg-white text-slate-700 text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // CREATE / EDIT FORM VIEW
  // ---------------------------------------------------------------------------
  const allBranchesSelected =
    activeBranches.length > 0 && activeBranches.every((b) => form.branch_ids.includes(Number(b.id)));

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-[#EBE4D8] rounded-xl px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#EBF7F4] text-[#3C9F89] flex items-center justify-center">
            <RiPercentLine size={20} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#143E35]">
              {editingId ? 'Edit Discount' : 'Create Discount'}
            </h1>
            <p className="text-xs text-slate-500">
              Configure discount rules, targeting, schedule, branches & barcodes
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setView('LIST');
            setEditingId(null);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5DEC9] bg-[#FAF7F2] text-[#143E35] text-xs font-semibold hover:bg-[#EFE8DA]"
        >
          <RiArrowLeftLine size={15} />
          Back to List
        </button>
      </div>

      {/* Two-column Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-4">
          {/* General Settings */}
          <div className="bg-white border border-[#EBE4D8] rounded-xl shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#B8326A] uppercase tracking-wide border-b border-[#F2ECE1] pb-2">
              General Settings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Summer Kids Sale 20% Off"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Discount Code</label>
                <input
                  type="text"
                  value={form.discount_code}
                  onChange={(e) => setForm((p) => ({ ...p, discount_code: e.target.value.toUpperCase() }))}
                  placeholder="Optional promo code"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7] font-mono focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Discount Applicable</label>
                <select
                  value={form.discount_applicable}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      discount_applicable: e.target.value === 'ENTIRE_BILL' ? 'ENTIRE_BILL' : 'PRODUCT_WISE',
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/30"
                >
                  <option value="PRODUCT_WISE">Product-wise</option>
                  <option value="ENTIRE_BILL">Entire Bill</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.auto_apply}
                  onChange={(e) => setForm((p) => ({ ...p, auto_apply: e.target.checked }))}
                  className="rounded accent-[#3C9F89] w-4 h-4"
                />
                Auto Apply Discount
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.exclude_already_discounted}
                  onChange={(e) => setForm((p) => ({ ...p, exclude_already_discounted: e.target.checked }))}
                  className="rounded accent-[#3C9F89] w-4 h-4"
                />
                Exclude Already Discounted Products
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                  className="rounded accent-[#3C9F89] w-4 h-4"
                />
                Is Active
              </label>
            </div>
          </div>

          {/* Discount Configuration */}
          <div className="bg-white border border-[#EBE4D8] rounded-xl shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#B8326A] uppercase tracking-wide border-b border-[#F2ECE1] pb-2">
              Discount Configuration
            </h2>

            {/* Mode selector */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['NORMAL', 'RANGE_WISE', 'BUY_X_GET_Y', 'PRODUCT_FIXED_AMOUNT'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, discount_mode: m }))}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                    form.discount_mode === m
                      ? 'bg-[#3C9F89] text-white border-[#3C9F89] shadow-sm'
                      : 'bg-[#FAF7F2] text-slate-700 border-[#E5DEC9] hover:bg-[#F1ECE2]'
                  }`}
                >
                  {MODE_LABELS[m]}
                </button>
              ))}
            </div>

            {form.discount_mode === 'NORMAL' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Value Type</label>
                  <select
                    value={form.discount_type}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        discount_type: e.target.value === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
                      }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Discount Value <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    max={form.discount_type === 'PERCENTAGE' ? 100 : undefined}
                    value={form.discount_value}
                    onChange={(e) => setForm((p) => ({ ...p, discount_value: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  />
                </div>
              </div>
            )}

            {form.discount_mode === 'RANGE_WISE' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Amount Slabs</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        ranges: [
                          ...p.ranges,
                          { min_amount: 0, max_amount: null, discount_type: 'PERCENTAGE', discount_value: 5 },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EBF7F4] text-[#236B5B] text-xs font-semibold hover:bg-[#D5EFE8]"
                  >
                    <RiAddLine size={14} /> Add Slab
                  </button>
                </div>
                <div className="space-y-2">
                  {form.ranges.map((slab, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end p-2.5 rounded-lg bg-[#FAF7F2] border border-[#EFE8DA]"
                    >
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-0.5">Min (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={slab.min_amount}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              ranges: p.ranges.map((r, i) =>
                                i === idx ? { ...r, min_amount: Number(e.target.value) } : r
                              ),
                            }))
                          }
                          className="w-full px-2 py-1.5 text-xs rounded border border-[#E5DEC9] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-0.5">Max (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={slab.max_amount ?? ''}
                          placeholder="No limit"
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              ranges: p.ranges.map((r, i) =>
                                i === idx
                                  ? { ...r, max_amount: e.target.value === '' ? null : Number(e.target.value) }
                                  : r
                              ),
                            }))
                          }
                          className="w-full px-2 py-1.5 text-xs rounded border border-[#E5DEC9] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-0.5">Type</label>
                        <select
                          value={slab.discount_type}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              ranges: p.ranges.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      discount_type: e.target.value === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
                                    }
                                  : r
                              ),
                            }))
                          }
                          className="w-full px-2 py-1.5 text-xs rounded border border-[#E5DEC9] bg-white"
                        >
                          <option value="PERCENTAGE">%</option>
                          <option value="FIXED">₹</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-0.5">Value</label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={slab.discount_value}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              ranges: p.ranges.map((r, i) =>
                                i === idx ? { ...r, discount_value: Number(e.target.value) } : r
                              ),
                            }))
                          }
                          className="w-full px-2 py-1.5 text-xs rounded border border-[#E5DEC9] bg-white"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={form.ranges.length <= 1}
                        onClick={() =>
                          setForm((p) => ({ ...p, ranges: p.ranges.filter((_, i) => i !== idx) }))
                        }
                        className="px-2 py-1.5 rounded bg-rose-50 text-rose-600 border border-rose-200 disabled:opacity-40 flex items-center justify-center"
                      >
                        <RiDeleteBinLine size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {form.discount_mode === 'BUY_X_GET_Y' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Buy Qty (X)</label>
                  <input
                    type="number"
                    min={1}
                    value={form.buy_get.buy_qty}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, buy_get: { ...p.buy_get, buy_qty: Number(e.target.value) } }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Get Qty (Y)</label>
                  <input
                    type="number"
                    min={1}
                    value={form.buy_get.get_qty}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, buy_get: { ...p.buy_get, get_qty: Number(e.target.value) } }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Reward Type</label>
                  <select
                    value={form.buy_get.reward_type}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, buy_get: { ...p.buy_get, reward_type: e.target.value } }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  >
                    <option value="FREE">Free (100% Off)</option>
                    <option value="PERCENTAGE">Percentage Off</option>
                    <option value="FIXED">Fixed Amount Off</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Reward Value</label>
                  <input
                    type="number"
                    min={0}
                    value={form.buy_get.reward_value}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, buy_get: { ...p.buy_get, reward_value: Number(e.target.value) } }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  />
                </div>
              </div>
            )}

            {form.discount_mode === 'PRODUCT_FIXED_AMOUNT' && (
              <div className="max-w-xs pt-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fixed Selling Price (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.fixed_price}
                  onChange={(e) => setForm((p) => ({ ...p, fixed_price: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                />
              </div>
            )}
          </div>

          {/* Applies To */}
          <div className="bg-white border border-[#EBE4D8] rounded-xl shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#B8326A] uppercase tracking-wide border-b border-[#F2ECE1] pb-2">
              Applies To
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Type</label>
              <select
                value={form.target_type}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    target_type: e.target.value,
                    apply_entire_selection: e.target.value === 'ENTIRE_SELECTION',
                  }))
                }
                className="w-full sm:w-80 px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
              >
                {TARGET_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            {['BRAND', 'BRAND_CATEGORY', 'BRAND_SUBCATEGORY', 'BRAND_DESIGN_NO'].includes(form.target_type) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Brands</label>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-lg bg-[#FAF7F2] border border-[#EFE8DA]">
                  {brands.map((b) => {
                    const selected = form.target_brand_ids.includes(Number(b.id));
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, target_brand_ids: toggleIdInArray(p.target_brand_ids, Number(b.id)) }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                          selected
                            ? 'bg-[#3C9F89] text-white border-[#3C9F89]'
                            : 'bg-white text-slate-700 border-[#E5DEC9]'
                        }`}
                      >
                        {b.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {['CATEGORY', 'BRAND_CATEGORY'].includes(form.target_type) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Categories</label>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-lg bg-[#FAF7F2] border border-[#EFE8DA]">
                  {categories.map((c) => {
                    const selected = form.target_category_ids.includes(Number(c.id));
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            target_category_ids: toggleIdInArray(p.target_category_ids, Number(c.id)),
                          }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                          selected
                            ? 'bg-[#3C9F89] text-white border-[#3C9F89]'
                            : 'bg-white text-slate-700 border-[#E5DEC9]'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {form.target_type === 'BRAND_SUBCATEGORY' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">SubCategories</label>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-lg bg-[#FAF7F2] border border-[#EFE8DA]">
                  {subCategories.map((sc) => {
                    const selected = form.target_sub_category_ids.includes(Number(sc.id));
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            target_sub_category_ids: toggleIdInArray(p.target_sub_category_ids, Number(sc.id)),
                          }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                          selected
                            ? 'bg-[#3C9F89] text-white border-[#3C9F89]'
                            : 'bg-white text-slate-700 border-[#E5DEC9]'
                        }`}
                      >
                        {sc.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {form.target_type === 'BRAND_DESIGN_NO' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">Design Nos</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={designNoDraft}
                    onChange={(e) => setDesignNoDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDesignNo();
                      }
                    }}
                    placeholder="Enter design number and press Enter"
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDesignNo}
                    className="px-3 py-1.5 rounded-lg bg-[#EBF7F4] text-[#236B5B] text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {form.target_design_nos.map((dn) => (
                    <span
                      key={dn}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EBF7F4] text-[#236B5B] text-[11px] font-medium"
                    >
                      {dn}
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, target_design_nos: p.target_design_nos.filter((x) => x !== dn) }))
                        }
                      >
                        <RiCloseLine size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {form.target_type === 'PRODUCT' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">Search Specific Products</label>
                <input
                  type="text"
                  value={targetProdQuery}
                  onChange={(e) => setTargetProdQuery(e.target.value)}
                  placeholder="Type product name, SKU or item code..."
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                />
                {targetProdResults.length > 0 && (
                  <div className="max-h-36 overflow-y-auto border border-[#EFE8DA] rounded-lg divide-y divide-[#F3EDE2]">
                    {targetProdResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleAddProductId('target_product_ids', p)}
                        className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#FAF7F2] flex items-center justify-between"
                      >
                        <span>{p.name || p.product_name}</span>
                        <span className="text-[11px] text-slate-400">{p.item_code || p.sku}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {form.target_product_ids.map((id) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EBF7F4] text-[#236B5B] text-[11px] font-medium"
                    >
                      {productMap[id] || `Product #${id}`}
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, target_product_ids: p.target_product_ids.filter((x) => x !== id) }))
                        }
                      >
                        <RiCloseLine size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Exclude Products */}
            <div className="pt-2 border-t border-[#F2ECE1] space-y-2">
              <label className="block text-xs font-semibold text-slate-700">Excluded Products (Optional)</label>
              <input
                type="text"
                value={excludeProdQuery}
                onChange={(e) => setExcludeProdQuery(e.target.value)}
                placeholder="Search products to exclude..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
              />
              {excludeProdResults.length > 0 && (
                <div className="max-h-36 overflow-y-auto border border-[#EFE8DA] rounded-lg divide-y divide-[#F3EDE2]">
                  {excludeProdResults.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAddProductId('excluded_product_ids', p)}
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#FAF7F2] flex items-center justify-between"
                    >
                      <span>{p.name || p.product_name}</span>
                      <span className="text-[11px] text-slate-400">{p.item_code || p.sku}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                {form.excluded_product_ids.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-medium"
                  >
                    {productMap[id] || `Product #${id}`}
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          excluded_product_ids: p.excluded_product_ids.filter((x) => x !== id),
                        }))
                      }
                    >
                      <RiCloseLine size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Requirements & Schedule */}
          <div className="bg-white border border-[#EBE4D8] rounded-xl shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#B8326A] uppercase tracking-wide border-b border-[#F2ECE1] pb-2">
              Requirements & Schedule
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Minimum Requirement</label>
                <select
                  value={form.min_requirement_type}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      min_requirement_type: e.target.value as FormState['min_requirement_type'],
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                >
                  <option value="NONE">None</option>
                  <option value="AMOUNT">Minimum Purchase Amount</option>
                  <option value="QUANTITY">Minimum Quantity</option>
                </select>
              </div>

              {form.min_requirement_type === 'AMOUNT' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Min Purchase Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.min_purchase_amount}
                    onChange={(e) => setForm((p) => ({ ...p, min_purchase_amount: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  />
                </div>
              )}

              {form.min_requirement_type === 'QUANTITY' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Min Quantity</label>
                  <input
                    type="number"
                    min={0}
                    value={form.min_quantity}
                    onChange={(e) => setForm((p) => ({ ...p, min_quantity: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start Date & Time <span className="text-rose-500">*</span>
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.start_at}
                  onChange={(e) => setForm((p) => ({ ...p, start_at: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">End Date & Time</label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.has_end_date}
                      onChange={(e) => setForm((p) => ({ ...p, has_end_date: e.target.checked }))}
                      className="rounded accent-[#3C9F89]"
                    />
                    Set End Date
                  </label>
                </div>
                <input
                  type="datetime-local"
                  disabled={!form.has_end_date}
                  value={form.end_at}
                  onChange={(e) => setForm((p) => ({ ...p, end_at: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7] disabled:opacity-50"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-4 space-y-4">
          {/* Branches Card */}
          <div className="bg-white border border-[#EBE4D8] rounded-xl shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#F2ECE1] pb-2">
              <div className="flex items-center gap-2">
                <RiStore2Line size={16} className="text-[#3C9F89]" />
                <h2 className="text-sm font-bold text-[#B8326A] uppercase tracking-wide">Branches</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    branch_ids: allBranchesSelected ? [] : activeBranches.map((b) => Number(b.id)),
                  }))
                }
                className="text-[11px] font-semibold text-[#3C9F89] hover:underline"
              >
                {allBranchesSelected ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {activeBranches.length === 0 ? (
                <div className="text-xs text-slate-500">No active branches found.</div>
              ) : (
                activeBranches.map((b) => {
                  const id = Number(b.id);
                  const checked = form.branch_ids.includes(id);
                  return (
                    <label
                      key={id}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs cursor-pointer transition ${
                        checked
                          ? 'bg-[#EBF7F4] border-[#3C9F89]/40 text-[#143E35] font-medium'
                          : 'bg-[#FAF7F2] border-[#EFE8DA] text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((p) => ({ ...p, branch_ids: toggleIdInArray(p.branch_ids, id) }))
                        }
                        className="rounded accent-[#3C9F89] w-4 h-4"
                      />
                      <span>{b.name}</span>
                    </label>
                  );
                })
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {form.branch_ids.length} of {activeBranches.length} branch(es) selected.
            </p>
          </div>

          {/* Barcodes Card */}
          <div className="bg-white border border-[#EBE4D8] rounded-xl shadow-sm p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-[#F2ECE1] pb-2">
              <RiBarcodeLine size={16} className="text-[#3C9F89]" />
              <h2 className="text-sm font-bold text-[#B8326A] uppercase tracking-wide">Barcodes</h2>
            </div>
            <div className="space-y-2.5">
              {BARCODE_SECTIONS.map((sec) => {
                const list = form.barcodes[sec.key];
                return (
                  <div
                    key={sec.key}
                    className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EFE8DA] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#143E35]">
                        {sec.label}{' '}
                        <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white text-[10px] font-bold text-[#3C9F89] border border-[#E5DEC9]">
                          {list.length}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">{sec.hint}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBarcodeModalKey(sec.key);
                        setBarcodeDraft('');
                      }}
                      className="px-2.5 py-1 rounded-md bg-white border border-[#3C9F89]/40 text-[#236B5B] text-[11px] font-semibold hover:bg-[#EBF7F4]"
                    >
                      Manage
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 bg-white border border-[#EBE4D8] rounded-xl px-5 py-3 shadow-sm sticky bottom-3">
        <button
          type="button"
          onClick={() => {
            setView('LIST');
            setEditingId(null);
          }}
          className="px-4 py-2 rounded-lg border border-[#E5DEC9] bg-white text-slate-700 text-xs font-semibold hover:bg-[#FAF7F2]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#3C9F89] text-white text-xs font-semibold hover:bg-[#318573] disabled:opacity-60 shadow-sm"
        >
          <RiSaveLine size={15} />
          {saving ? 'Saving...' : 'Save Discount'}
        </button>
      </div>

      {/* Barcode Modal */}
      {barcodeModalKey && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-[#EBE4D8] w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#F2ECE1] bg-[#FAF5EB]">
              <h3 className="text-sm font-bold text-[#143E35]">
                {BARCODE_SECTIONS.find((s) => s.key === barcodeModalKey)?.label}
              </h3>
              <button
                type="button"
                onClick={() => setBarcodeModalKey(null)}
                className="p-1 rounded hover:bg-white text-slate-500"
              >
                <RiCloseLine size={18} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Add Barcodes (comma, space, or newline separated)
                </label>
                <textarea
                  rows={3}
                  value={barcodeDraft}
                  onChange={(e) => setBarcodeDraft(e.target.value)}
                  placeholder="8901230000063, 8901230000070"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5DEC9] bg-[#FDFBF7] font-mono"
                />
                <button
                  type="button"
                  onClick={handleAddBarcodes}
                  className="px-3 py-1.5 rounded-lg bg-[#3C9F89] text-white text-xs font-semibold hover:bg-[#318573]"
                >
                  Add Barcodes
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto border border-[#EFE8DA] rounded-lg divide-y divide-[#F3EDE2]">
                {form.barcodes[barcodeModalKey].length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-500">No barcodes added yet.</div>
                ) : (
                  form.barcodes[barcodeModalKey].map((code) => (
                    <div key={code} className="flex items-center justify-between px-3 py-1.5 text-xs font-mono">
                      <span>{code}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBarcode(barcodeModalKey, code)}
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <RiDeleteBinLine size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="flex justify-end px-4 py-3 border-t border-[#F2ECE1] bg-[#FDFBF7]">
              <button
                type="button"
                onClick={() => setBarcodeModalKey(null)}
                className="px-4 py-1.5 rounded-lg border border-[#E5DEC9] bg-white text-xs font-semibold text-slate-700"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};
