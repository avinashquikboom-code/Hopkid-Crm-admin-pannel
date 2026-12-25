import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  RiAddLine,
  RiAlignCenter,
  RiAlignLeft,
  RiAlignRight,
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiBarcodeLine,
  RiBold,
  RiBox3Line,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiFileCopyLine,
  RiImageAddLine,
  RiItalic,
  RiLink,
  RiListOrdered,
  RiListUnordered,
  RiRefreshLine,
  RiSaveLine,
  RiStarFill,
  RiStarLine,
  RiStrikethrough,
  RiUnderline,
  RiUploadCloud2Line,
} from '@remixicon/react';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';
import { VariantBarcodesModal, type VariantBarcodeItem } from '@/features/inventory/components/VariantBarcodesModal';
import { mastersApi } from '@/features/masters/api';
import type { MasterRecord } from '@/schemas';

interface GalleryImage {
  id: string;
  url: string;
  isPrimary: boolean;
}

interface VariantRow {
  localId: string;
  id?: number;
  size: string;
  onlineSize: string;
  color: string;
  itemCode: string;
  sku: string;
  imageUrl: string;
  purchasePrice: string;
  landingCost: string;
  discountPercent: string;
  mrp: string;
  sellingMargin: string;
  price: string;
  onlinePrice: string;
  minQty: string;
  stock: string;
}

interface ProductFormState {
  departmentId: string;
  categoryId: string;
  subCategoryId: string;
  brandId: string;
  patternCode: string;
  name: string;
  websiteDisplayName: string;
  sku: string;
  itemCode: string;
  price: string;
  discount: string;
  hsnCode: string;
  alertStock: string;
  openingStock: string;
  unit: string;
  taxType: string;
  gstTaxType: string;
  purchaseTax: string;
  salesTax: string;
  taxGroupId: string;
  isManageStock: boolean;
  isWooCommerce: boolean;
  isGift: boolean;
  isActive: boolean;
  shortDescription: string;
  description: string;
}

const INITIAL_FORM: ProductFormState = {
  departmentId: '',
  categoryId: '',
  subCategoryId: '',
  brandId: '',
  patternCode: '',
  name: '',
  websiteDisplayName: '',
  sku: '',
  itemCode: '',
  price: '',
  discount: '0',
  hsnCode: '',
  alertStock: '5',
  openingStock: '0',
  unit: 'PCS',
  taxType: 'Exclusive',
  gstTaxType: 'GST',
  purchaseTax: '5',
  salesTax: '5',
  taxGroupId: '',
  isManageStock: true,
  isWooCommerce: false,
  isGift: false,
  isActive: true,
  shortDescription: '',
  description: '',
};

const INPUT_CLS =
  'h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15';

const LABEL_CLS = 'mb-1.5 block text-[11px] font-bold text-[#545454]';

const UNIT_OPTIONS: SearchableOption[] = [
  { value: 'PCS', label: 'PCS (Pieces)' },
  { value: 'SET', label: 'SET (Set)' },
  { value: 'PAIR', label: 'PAIR (Pair)' },
  { value: 'BOX', label: 'BOX (Box)' },
  { value: 'PACK', label: 'PACK (Pack)' },
  { value: 'KG', label: 'KG (Kilogram)' },
];

const TAX_TYPE_OPTIONS: SearchableOption[] = [
  { value: 'Exclusive', label: 'Tax Exclusive' },
  { value: 'Inclusive', label: 'Tax Inclusive' },
];

const GST_TAX_OPTIONS: SearchableOption[] = [
  { value: 'GST', label: 'GST' },
  { value: 'IGST', label: 'IGST' },
  { value: 'CGST + SGST', label: 'CGST + SGST' },
  { value: 'Exempt', label: 'Tax Exempt (0%)' },
];

export const ProductMasterFormPage: React.FC<{ readOnly?: boolean }> = ({ readOnly = false }) => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isEdit = Boolean(id && /^\d+$/.test(id));

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState<ProductFormState>(INITIAL_FORM);
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [variants, setVariants] = useState<VariantRow[]>([]);

  // Masters
  const [departments, setDepartments] = useState<MasterRecord[]>([]);
  const [categories, setCategories] = useState<MasterRecord[]>([]);
  const [subCategories, setSubCategories] = useState<MasterRecord[]>([]);
  const [brands, setBrands] = useState<MasterRecord[]>([]);
  const [sizes, setSizes] = useState<MasterRecord[]>([]);
  const [colors, setColors] = useState<MasterRecord[]>([]);
  const [taxGroups, setTaxGroups] = useState<MasterRecord[]>([]);

  // Variant selector state
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [variantMastersLoading, setVariantMastersLoading] = useState(false);
  const [variantMastersError, setVariantMastersError] = useState<string | null>(null);
  const [autoBarcode, setAutoBarcode] = useState('');
  const [codesLoading, setCodesLoading] = useState(false);
  const [barcodeModalVariant, setBarcodeModalVariant] = useState<VariantBarcodeItem | null>(null);

  const handleCopyCode = async (label: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} copied: ${value}`);
    } catch {
      showToast(`Unable to copy ${label}`, 'error');
    }
  };

  // UI state
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const setField = <K extends keyof ProductFormState>(key: K, value: ProductFormState[K]) => {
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

  const refreshSizesAndColors = async () => {
    setVariantMastersLoading(true);
    setVariantMastersError(null);
    try {
      const [sizeRes, colorRes] = await Promise.allSettled([
        mastersApi.list('sizes', { active: '1' }),
        mastersApi.list('colors', { active: '1' }),
      ]);
      const errors: string[] = [];
      let loadedSizes = sizes.length;
      let loadedColors = colors.length;
      if (sizeRes.status === 'fulfilled') {
        const activeSizes = sizeRes.value.filter((s) => Number(s.active) !== 0);
        setSizes(activeSizes);
        loadedSizes = activeSizes.length;
      } else {
        errors.push(`Sizes: ${sizeRes.reason?.message || 'failed to load'}`);
      }
      if (colorRes.status === 'fulfilled') {
        const activeColors = colorRes.value.filter((c) => Number(c.active) !== 0);
        setColors(activeColors);
        loadedColors = activeColors.length;
      } else {
        errors.push(`Colors: ${colorRes.reason?.message || 'failed to load'}`);
      }
      if (errors.length > 0) {
        const msg = errors.join(' · ');
        setVariantMastersError(msg);
        showToast(msg, 'error');
      } else {
        showToast(`Loaded ${loadedSizes} active size(s) and ${loadedColors} active color(s).`);
      }
    } finally {
      setVariantMastersLoading(false);
    }
  };

  // Load lookup masters + product details or next item code
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setLoading(true);
      try {
        const [deptRes, catRes, subRes, brandRes, sizeRes, colorRes, taxRes] = await Promise.allSettled([
          mastersApi.list('departments'),
          mastersApi.list('categories'),
          mastersApi.list('sub-categories'),
          mastersApi.list('brands'),
          mastersApi.list('sizes', { active: '1' }),
          mastersApi.list('colors', { active: '1' }),
          mastersApi.list('tax-groups'),
        ]);
        if (cancelled) return;
        if (deptRes.status === 'fulfilled') setDepartments(deptRes.value);
        if (catRes.status === 'fulfilled') setCategories(catRes.value);
        if (subRes.status === 'fulfilled') setSubCategories(subRes.value);
        if (brandRes.status === 'fulfilled') setBrands(brandRes.value);
        if (taxRes.status === 'fulfilled') setTaxGroups(taxRes.value);

        const variantErrs: string[] = [];
        if (sizeRes.status === 'fulfilled') {
          setSizes(sizeRes.value.filter((s) => Number(s.active) !== 0));
        } else {
          variantErrs.push(`Sizes: ${sizeRes.reason?.message || 'failed to load'}`);
        }
        if (colorRes.status === 'fulfilled') {
          setColors(colorRes.value.filter((c) => Number(c.active) !== 0));
        } else {
          variantErrs.push(`Colors: ${colorRes.reason?.message || 'failed to load'}`);
        }
        if (variantErrs.length > 0) setVariantMastersError(variantErrs.join(' · '));

        if (isEdit && id) {
          const res = await inventoryApi.getProductFull(Number(id));
          if (cancelled) return;
          const p = res.item;
          setForm({
            departmentId: p.department_id ? String(p.department_id) : '',
            categoryId: p.category_id ? String(p.category_id) : '',
            subCategoryId: p.sub_category_id ? String(p.sub_category_id) : '',
            brandId: p.brand_id ? String(p.brand_id) : '',
            patternCode: p.pattern_code || '',
            name: p.name || '',
            websiteDisplayName: p.website_display_name || '',
            sku: p.sku || '',
            itemCode: p.item_code || p.sku || '',
            price: String(p.selling_price ?? p.mrp ?? ''),
            discount: String(p.discount ?? 0),
            hsnCode: p.hsn_code || '',
            alertStock: String(p.alert_stock ?? 5),
            openingStock: String(p.opening_stock ?? p.total_stock ?? 0),
            unit: p.unit || 'PCS',
            taxType: p.tax_type || 'Exclusive',
            gstTaxType: p.gst_tax_type || 'GST',
            purchaseTax: String(p.purchase_tax ?? p.tax_rate ?? 0),
            salesTax: String(p.sales_tax ?? p.tax_rate ?? 0),
            taxGroupId: p.tax_group_id ? String(p.tax_group_id) : '',
            isManageStock: p.track_inventory !== false,
            isWooCommerce: Boolean(p.is_woocommerce),
            isGift: Boolean(p.is_gift),
            isActive: Number(p.active) !== 0,
            shortDescription: p.short_description || '',
            description: p.description || '',
          });
          setImages(
            (res.images || []).map((img: any, idx: number) => ({
              id: String(img.id || `img-${idx}`),
              url: img.url,
              isPrimary: Boolean(img.isPrimary ?? idx === 0),
            }))
          );
          setVariants(
            (res.variants || []).map((v: any, idx: number) => ({
              localId: `var-${v.id || idx}`,
              id: v.id,
              size: v.size_name || 'Free',
              onlineSize: v.online_size || v.size_name || 'Free',
              color: v.color_name || 'Default',
              itemCode: v.item_code || '',
              sku: v.barcode || v.item_code || '',
              imageUrl: v.image_url || '',
              purchasePrice: String(v.purchase_price ?? 0),
              landingCost: String(v.landing_cost ?? v.purchase_price ?? 0),
              discountPercent: String(v.discount_percent ?? 0),
              mrp: String(v.mrp ?? v.selling_price ?? 0),
              sellingMargin: String(v.selling_margin ?? 0),
              price: String(v.selling_price ?? v.mrp ?? ''),
              onlinePrice: String(v.online_price ?? v.selling_price ?? v.mrp ?? ''),
              minQty: String(v.min_qty ?? 1),
              stock: String(v.stock_qty ?? 0),
            }))
          );
          setDirty(false);
        } else {
          setCodesLoading(true);
          try {
            let c: { patternCode?: string; productCode?: string; sku?: string; itemCode?: string; barcode?: string } | null = null;
            try {
              const codeRes = await inventoryApi.nextCodes();
              c = codeRes.data || codeRes;
            } catch {
              // Graceful fallback if the running backend only exposes /next-item-code
              const legacyRes = await inventoryApi.nextItemCode().catch(() => null);
              const legacyCode = legacyRes?.data?.itemCode || legacyRes?.itemCode || legacyRes?.nextCode || '';
              c = legacyCode ? { itemCode: legacyCode } : null;
            }
            if (cancelled) return;
            if (c) {
              setForm((prev) => ({
                ...prev,
                patternCode: c?.patternCode || '',
                sku: c?.productCode || c?.sku || '',
                itemCode: c?.itemCode || '',
              }));
              setAutoBarcode(c?.barcode || '');
            }
          } finally {
            if (!cancelled) setCodesLoading(false);
          }
          setDirty(false);
        }
      } catch (err: any) {
        if (!cancelled) setFormError(err?.message || 'Failed to load Product Master data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  // Sync rich text editor content once loaded
  useEffect(() => {
    if (!loading && editorRef.current && editorRef.current.innerHTML !== form.description) {
      editorRef.current.innerHTML = form.description || '';
    }
  }, [loading]);

  // Dependent classification options (gracefully show all if backend records omit parent link)
  const departmentOptions = useMemo<SearchableOption[]>(
    () => departments.map((d) => ({ value: String(d.id), label: d.name })),
    [departments]
  );

  const filteredCategories = useMemo(() => {
    if (!form.departmentId) return categories;
    const dept = departments.find((d) => String(d.id) === form.departmentId);
    const linked = categories.filter((c) => {
      const data = (c as any).data || c;
      const did = data.department_id ?? data.departmentId;
      return did && (String(did) === form.departmentId || (dept && String(did).toLowerCase() === dept.name.toLowerCase()));
    });
    return linked.length > 0 ? linked : categories;
  }, [categories, departments, form.departmentId]);

  const categoryOptions = useMemo<SearchableOption[]>(
    () => filteredCategories.map((c) => ({ value: String(c.id), label: c.name })),
    [filteredCategories]
  );

  const filteredSubCategories = useMemo(() => {
    if (!form.categoryId) return subCategories;
    const cat = categories.find((c) => String(c.id) === form.categoryId);
    const linked = subCategories.filter((sc) => {
      const data = (sc as any).data || sc;
      const cid = data.category_id ?? data.categoryId;
      return cid && (String(cid) === form.categoryId || (cat && String(cid).toLowerCase() === cat.name.toLowerCase()));
    });
    return linked.length > 0 ? linked : subCategories;
  }, [subCategories, categories, form.categoryId]);

  const subCategoryOptions = useMemo<SearchableOption[]>(
    () => filteredSubCategories.map((sc) => ({ value: String(sc.id), label: sc.name })),
    [filteredSubCategories]
  );

  const brandOptions = useMemo<SearchableOption[]>(
    () => brands.map((b) => ({ value: String(b.id), label: b.name })),
    [brands]
  );

  const sizeOptions = useMemo<SearchableOption[]>(() => {
    const activeSizes = sizes.filter((s) => Number(s.active) !== 0);
    const sorted = [...activeSizes].sort((a: any, b: any) => {
      const oa = Number.isFinite(Number(a.sort_order)) ? Number(a.sort_order) : 9999;
      const ob = Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : 9999;
      if (oa !== ob) return oa - ob;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    return sorted.map((s: any) => ({
      value: s.name,
      label: s.code ? `${s.name} (${s.code})` : s.name,
    }));
  }, [sizes]);

  const colorOptions = useMemo<SearchableOption[]>(() => {
    const activeColors = colors.filter((c) => Number(c.active) !== 0);
    const sorted = [...activeColors].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    return sorted.map((c: any) => {
      const extra = c.hex_code || c.code || '';
      return {
        value: c.name,
        label: extra ? `${c.name} (${extra})` : c.name,
      };
    });
  }, [colors]);

  const handleDepartmentChange = (val: string) => {
    setForm((prev) => ({ ...prev, departmentId: val, categoryId: '', subCategoryId: '' }));
    setDirty(true);
  };

  const handleCategoryChange = (val: string) => {
    setForm((prev) => ({ ...prev, categoryId: val, subCategoryId: '' }));
    setDirty(true);
  };

  // Rich text commands
  const execCmd = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (editorRef.current) setField('description', editorRef.current.innerHTML);
  };

  const insertLink = () => {
    const url = window.prompt('Enter URL (https://...)');
    if (url && /^https?:\/\//i.test(url.trim())) {
      execCmd('createLink', url.trim());
    }
  };

  // Image upload handlers
  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid = Array.from(fileList).filter((f) =>
      /\.(png|jpe?g|svg|gif|webp)$/i.test(f.name) || f.type.startsWith('image/')
    );
    if (valid.length === 0) {
      showToast('Please select valid image files (PNG, JPG, JPEG, SVG, GIF).', 'error');
      return;
    }
    setUploadingCount((c) => c + valid.length);
    for (const file of valid) {
      try {
        const url = await inventoryApi.uploadProductImage(file);
        if (url) {
          setImages((prev) => [
            ...prev,
            { id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, url, isPrimary: prev.length === 0 },
          ]);
          setDirty(true);
        }
      } catch (err: any) {
        showToast(err?.message || `Failed to upload ${file.name}`, 'error');
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const setPrimaryImage = (imgId: string) => {
    setImages((prev) => prev.map((img) => ({ ...img, isPrimary: img.id === imgId })));
    setDirty(true);
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setDirty(true);
  };

  const removeImage = (imgId: string) => {
    if (!window.confirm('Remove this image from the product gallery?')) return;
    setImages((prev) => {
      const next = prev.filter((i) => i.id !== imgId);
      if (next.length > 0 && !next.some((i) => i.isPrimary)) next[0].isPrimary = true;
      return next;
    });
    setDirty(true);
  };

  // Variants
  const handleAddVariant = () => {
    const size = selectedSize.trim() || 'Free';
    const color = selectedColor.trim() || 'Default';
    const duplicate = variants.some(
      (v) => v.size.toLowerCase() === size.toLowerCase() && v.color.toLowerCase() === color.toLowerCase()
    );
    if (duplicate) {
      showToast(`Variant "${size} / ${color}" already exists.`, 'error');
      return;
    }
    setVariants((prev) => [
      ...prev,
      {
        localId: `var-${Date.now()}-${prev.length}`,
        size,
        onlineSize: size,
        color,
        itemCode: 'AUTO-GENERATED',
        sku: 'AUTO-GENERATED',
        imageUrl: '',
        purchasePrice: '0',
        landingCost: '0',
        discountPercent: form.discount || '0',
        mrp: form.price || '0',
        sellingMargin: '0',
        price: form.price || '0',
        onlinePrice: form.price || '0',
        minQty: '1',
        stock: form.openingStock || '0',
      },
    ]);
    setSelectedSize('');
    setSelectedColor('');
    setDirty(true);
  };

  const updateVariant = (localId: string, patch: Partial<VariantRow>) => {
    setVariants((prev) => prev.map((v) => (v.localId === localId ? { ...v, ...patch } : v)));
    setDirty(true);
  };

  const handleVariantImageUpload = async (localId: string, file?: File) => {
    if (!file) return;
    try {
      const url = await inventoryApi.uploadProductImage(file);
      if (url) {
        updateVariant(localId, { imageUrl: url });
        showToast('Variant image uploaded');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload variant image', 'error');
    }
  };

  const removeVariant = (localId: string) => {
    if (!window.confirm('Remove this variant row?')) return;
    setVariants((prev) => prev.filter((v) => v.localId !== localId));
    setDirty(true);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.departmentId) errs.departmentId = 'Department is required.';
    if (!form.categoryId) errs.categoryId = 'Category is required.';
    if (!form.subCategoryId) errs.subCategoryId = 'Sub Category is required.';
    if (!form.brandId) errs.brandId = 'Brand is required.';
    if (!form.name.trim()) errs.name = 'Product Name is required.';
    if (!form.price || !Number.isFinite(Number(form.price)) || Number(form.price) <= 0) {
      errs.price = 'Enter a valid price greater than 0.';
    }
    const disc = Number(form.discount || 0);
    if (!Number.isFinite(disc) || disc < 0 || disc > 100) errs.discount = 'Discount must be between 0 and 100.';
    if (!form.hsnCode.trim()) errs.hsnCode = 'HSN Code is required.';
    if (!form.gstTaxType.trim()) errs.gstTaxType = 'GST Tax Type is required.';
    if (!form.shortDescription.trim()) errs.shortDescription = 'Short description is required.';

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted required fields before saving.');
      return false;
    }
    return true;
  };

  const handleSave = async (stayOnPage: boolean) => {
    if (saving || !validate()) return;
    setSaving(true);
    setFormError(null);
    try {
      const brandName = brands.find((b) => String(b.id) === form.brandId)?.name;
      const categoryName = categories.find((c) => String(c.id) === form.categoryId)?.name;
      const subCategoryName = subCategories.find((s) => String(s.id) === form.subCategoryId)?.name;
      const basePrice = Number(form.price);
      const disc = Number(form.discount || 0);
      const finalSellingPrice = Math.max(0, Number((basePrice * (1 - disc / 100)).toFixed(2)));

      const payload = {
        department_id: Number(form.departmentId),
        category_id: Number(form.categoryId),
        category_name: categoryName,
        sub_category_id: Number(form.subCategoryId),
        sub_category_name: subCategoryName,
        brand_id: Number(form.brandId),
        brand_name: brandName,
        ...(isEdit ? { pattern_code: form.patternCode.trim(), sku: form.sku.trim() } : {}),
        name: form.name.trim(),
        website_display_name: form.websiteDisplayName.trim() || null,
        mrp: basePrice,
        selling_price: finalSellingPrice,
        discount: disc,
        hsn_code: form.hsnCode.trim(),
        alert_stock: Math.max(0, Math.floor(Number(form.alertStock || 0))),
        opening_stock: Math.max(0, Math.floor(Number(form.openingStock || 0))),
        unit: form.unit || 'PCS',
        tax_type: form.taxType || 'Exclusive',
        gst_tax_type: form.gstTaxType || 'GST',
        purchase_tax: Math.max(0, Number(form.purchaseTax || 0)),
        sales_tax: Math.max(0, Number(form.salesTax || 0)),
        tax_group_id: form.taxGroupId ? Number(form.taxGroupId) : null,
        track_inventory: form.isManageStock,
        is_woocommerce: form.isWooCommerce,
        is_gift: form.isGift,
        active: form.isActive,
        short_description: form.shortDescription.trim(),
        description: form.description,
        images: images.map((img, idx) => ({ url: img.url, isPrimary: img.isPrimary, position: idx })),
        variants: variants.map((v) => ({
          id: v.id,
          size_name: v.size,
          online_size: v.onlineSize,
          color_name: v.color,
          item_code: v.id ? v.itemCode : /^AUTO-/i.test(v.itemCode) ? '' : v.itemCode,
          barcode: v.id ? (v.sku ? String(v.sku).trim() : null) : /^AUTO-/i.test(v.sku) ? '' : v.sku,
          image_url: v.imageUrl || null,
          purchase_price: Number(v.purchasePrice || 0),
          landing_cost: Number(v.landingCost || v.purchasePrice || 0),
          discount_percent: Number(v.discountPercent || 0),
          mrp: Number(v.mrp || v.price || basePrice),
          selling_margin: Number(v.sellingMargin || 0),
          selling_price: Number(v.price || finalSellingPrice),
          online_price: Number(v.onlinePrice || v.price || finalSellingPrice),
          min_qty: Math.max(1, Math.floor(Number(v.minQty || 1))),
          stock_qty: Math.max(0, Math.floor(Number(v.stock || 0))),
        })),
      };

      if (isEdit && id) {
        const res = await inventoryApi.updateProductFull(Number(id), payload);
        if (!res?.item?.id) throw new Error('Product update could not be confirmed by server.');
        showToast('Product updated successfully');
        setDirty(false);
        if (!stayOnPage) navigate('/inventory/products', { replace: true, state: { refreshAt: Date.now() } });
      } else {
        const res = await inventoryApi.createProductFull(payload);
        if (!res?.item?.id) throw new Error('Product creation could not be confirmed by server.');
        showToast('Product created successfully');
        setDirty(false);
        if (stayOnPage) {
          // Reset the form and fetch the next auto-generated codes from the backend
          const nextRes = await inventoryApi.nextCodes().catch(() => null);
          const c = nextRes?.data || nextRes;
          setForm({
            ...INITIAL_FORM,
            patternCode: c?.patternCode || '',
            sku: c?.productCode || c?.sku || '',
            itemCode: c?.itemCode || '',
          });
          setAutoBarcode(c?.barcode || '');
          setImages([]);
          setVariants([]);
          setSelectedSize('');
          setSelectedColor('');
          setFieldErrors({});
          if (editorRef.current) editorRef.current.innerHTML = '';
        } else {
          navigate('/inventory/products', { replace: true, state: { refreshAt: Date.now() } });
        }
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to save product.';
      setFormError(msg);
      if (/^SKU\s+"/i.test(msg)) {
        setFieldErrors((prev) => ({ ...prev, sku: msg }));
      }
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    navigate('/inventory/products');
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-14 animate-pulse rounded-2xl bg-white" />
        <div className="h-72 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
            <RiBox3Line className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
              {readOnly ? 'View Product Details' : isEdit ? 'Edit Product Master' : 'Add Product Master'}
            </h1>
            <p className="text-xs font-semibold text-[#545454]">
              Configure classification, pricing, taxes, gallery images, and size/color variants.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCancel}
          className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] hover:text-[#057A70]"
        >
          <RiArrowLeftLine className="h-4 w-4" />
          Back to List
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

      {/* Section 1: Product Classification */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <h2 className="mb-4 border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
          1. Product Classification
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={LABEL_CLS}>
              Department <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={form.departmentId}
              onChange={handleDepartmentChange}
              options={departmentOptions}
              placeholder="Select Department"
              searchPlaceholder="Search department..."
              error={Boolean(fieldErrors.departmentId)}
            />
            {fieldErrors.departmentId && <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.departmentId}</p>}
          </div>

          <div>
            <label className={LABEL_CLS}>
              Category <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={form.categoryId}
              onChange={handleCategoryChange}
              options={categoryOptions}
              disabled={!form.departmentId}
              placeholder={form.departmentId ? 'Select Category' : 'Select department first'}
              searchPlaceholder="Search category..."
              error={Boolean(fieldErrors.categoryId)}
            />
            {fieldErrors.categoryId && <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.categoryId}</p>}
          </div>

          <div>
            <label className={LABEL_CLS}>
              Sub Category <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={form.subCategoryId}
              onChange={(v) => setField('subCategoryId', v)}
              options={subCategoryOptions}
              disabled={!form.categoryId}
              placeholder={form.categoryId ? 'Select Sub Category' : 'Select category first'}
              searchPlaceholder="Search sub category..."
              error={Boolean(fieldErrors.subCategoryId)}
            />
            {fieldErrors.subCategoryId && <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.subCategoryId}</p>}
          </div>

          <div>
            <label className={LABEL_CLS}>
              Brand <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={form.brandId}
              onChange={(v) => setField('brandId', v)}
              options={brandOptions}
              placeholder="Select Brand"
              searchPlaceholder="Search brand..."
              error={Boolean(fieldErrors.brandId)}
            />
            {fieldErrors.brandId && <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.brandId}</p>}
          </div>
        </div>
      </section>

      {/* Section 2: Basic Product Information */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] pb-3">
          <h2 className="font-brand text-sm font-bold text-[#242424]">2. Basic Product Information</h2>
          <span className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[10px] font-bold text-[#057A70]">
            Codes Auto-Generated by Backend
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-[#545454]">Pattern Code</label>
              <span className="rounded bg-[#EBF7F4] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#057A70]">Auto-generated</span>
            </div>
            <div className="relative">
              <input
                value={codesLoading ? 'Generating...' : form.patternCode || '—'}
                readOnly
                disabled
                className="h-10 w-full cursor-not-allowed rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/70 pl-3 pr-9 font-mono text-xs font-extrabold text-[#057A70] outline-none"
              />
              {form.patternCode && (
                <button
                  type="button"
                  onClick={() => handleCopyCode('Pattern Code', form.patternCode)}
                  title="Copy Pattern Code"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#057A70] hover:bg-white"
                >
                  <RiFileCopyLine className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Product Name <span className="text-rose-500">*</span></label>
            <input value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Dino Print Cotton T-Shirt" className={`${INPUT_CLS} ${fieldErrors.name ? 'border-rose-400' : ''}`} />
            {fieldErrors.name && <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.name}</p>}
          </div>

          <div>
            <label className={LABEL_CLS}>Website Display Name</label>
            <input value={form.websiteDisplayName} onChange={(e) => setField('websiteDisplayName', e.target.value)} placeholder="Optional storefront title" className={INPUT_CLS} />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-[#545454]">Product Code (SKU)</label>
              <span className="rounded bg-[#EBF7F4] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#057A70]">Auto-generated</span>
            </div>
            <div className="relative">
              <input
                value={codesLoading ? 'Generating...' : form.sku || '—'}
                readOnly
                disabled
                className="h-10 w-full cursor-not-allowed rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/70 pl-3 pr-9 font-mono text-xs font-extrabold uppercase text-[#057A70] outline-none"
              />
              {form.sku && (
                <button
                  type="button"
                  onClick={() => handleCopyCode('Product Code', form.sku)}
                  title="Copy Product Code"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#057A70] hover:bg-white"
                >
                  <RiFileCopyLine className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-[#545454]">Item Code</label>
              <span className="rounded bg-[#EBF7F4] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#057A70]">Auto-generated</span>
            </div>
            <div className="relative">
              <input
                value={codesLoading ? 'Generating...' : form.itemCode || '—'}
                readOnly
                disabled
                className="h-10 w-full cursor-not-allowed rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/70 pl-3 pr-9 font-mono text-xs font-extrabold text-[#057A70] outline-none"
              />
              {form.itemCode && (
                <button
                  type="button"
                  onClick={() => handleCopyCode('Item Code', form.itemCode)}
                  title="Copy Item Code"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#057A70] hover:bg-white"
                >
                  <RiFileCopyLine className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {!isEdit && autoBarcode && (
              <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-[#6B7280]">
                <span>Barcode preview:</span>
                <span className="font-mono font-bold text-[#057A70]">{autoBarcode}</span>
                <button
                  type="button"
                  onClick={() => handleCopyCode('Barcode', autoBarcode)}
                  className="rounded p-0.5 text-[#057A70] hover:bg-[#EBF7F4]"
                  title="Copy Barcode"
                >
                  <RiFileCopyLine className="h-3 w-3" />
                </button>
              </p>
            )}
          </div>

          <div>
            <label className={LABEL_CLS}>Price (₹) <span className="text-rose-500">*</span></label>
            <input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="899" className={`${INPUT_CLS} ${fieldErrors.price ? 'border-rose-400' : ''}`} />
            {fieldErrors.price && <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.price}</p>}
          </div>

          <div>
            <label className={LABEL_CLS}>Discount (%)</label>
            <input type="number" min="0" max="100" step="0.01" value={form.discount} onChange={(e) => setField('discount', e.target.value)} placeholder="0" className={`${INPUT_CLS} ${fieldErrors.discount ? 'border-rose-400' : ''}`} />
            {fieldErrors.discount && <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.discount}</p>}
          </div>

          <div>
            <label className={LABEL_CLS}>HSN Code <span className="text-rose-500">*</span></label>
            <input value={form.hsnCode} onChange={(e) => setField('hsnCode', e.target.value)} placeholder="e.g. 6109" className={`${INPUT_CLS} ${fieldErrors.hsnCode ? 'border-rose-400' : ''}`} />
            {fieldErrors.hsnCode && <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.hsnCode}</p>}
          </div>

          <div>
            <label className={LABEL_CLS}>Alert Stock</label>
            <input type="number" min="0" value={form.alertStock} onChange={(e) => setField('alertStock', e.target.value)} placeholder="5" className={INPUT_CLS} />
          </div>

          <div>
            <label className={LABEL_CLS}>Opening Stock</label>
            <input type="number" min="0" value={form.openingStock} onChange={(e) => setField('openingStock', e.target.value)} placeholder="0" className={INPUT_CLS} />
          </div>

          <div>
            <label className={LABEL_CLS}>Unit</label>
            <SearchableSelect value={form.unit} onChange={(v) => setField('unit', v)} options={UNIT_OPTIONS} clearable={false} />
          </div>

          <div>
            <label className={LABEL_CLS}>Tax Type</label>
            <SearchableSelect value={form.taxType} onChange={(v) => setField('taxType', v)} options={TAX_TYPE_OPTIONS} clearable={false} />
          </div>

          <div>
            <label className={LABEL_CLS}>GST Tax Type <span className="text-rose-500">*</span></label>
            <SearchableSelect value={form.gstTaxType} onChange={(v) => setField('gstTaxType', v)} options={GST_TAX_OPTIONS} clearable={false} />
          </div>

          <div>
            <label className={LABEL_CLS}>Purchase Tax (%)</label>
            <input type="number" min="0" max="100" step="0.01" value={form.purchaseTax} onChange={(e) => setField('purchaseTax', e.target.value)} placeholder="5" className={INPUT_CLS} />
          </div>

          <div>
            <label className={LABEL_CLS}>Sales Tax (%)</label>
            <input type="number" min="0" max="100" step="0.01" value={form.salesTax} onChange={(e) => setField('salesTax', e.target.value)} placeholder="5" className={INPUT_CLS} />
          </div>

          {taxGroups.length > 0 && (
            <div>
              <label className={LABEL_CLS}>Tax Group (Optional)</label>
              <SearchableSelect
                value={form.taxGroupId}
                onChange={(v) => setField('taxGroupId', v)}
                options={taxGroups.map((t) => ({ value: String(t.id), label: t.name }))}
                placeholder="Select Tax Group"
              />
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Product Settings */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <h2 className="mb-4 border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
          3. Product Settings
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: 'isManageStock' as const, label: 'Is Manage Stock', desc: 'Track inventory quantities' },
            { key: 'isWooCommerce' as const, label: 'Is WooCommerce Product?', desc: 'Sync with online store' },
            { key: 'isGift' as const, label: 'Is Gift', desc: 'Mark eligible as gift item' },
            { key: 'isActive' as const, label: 'Is Active', desc: 'Visible in POS & E-commerce' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-3.5 transition-colors hover:border-[#3C9F89]/50"
            >
              <div>
                <span className="block text-xs font-bold text-[#242424]">{item.label}</span>
                <span className="block text-[10px] font-medium text-[#6B7280]">{item.desc}</span>
              </div>
              <input
                type="checkbox"
                checked={form[item.key]}
                onChange={(e) => setField(item.key, e.target.checked)}
                className="h-4 w-4 accent-[#3C9F89]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Section 4: Product Description */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm space-y-4">
        <h2 className="border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
          4. Product Description
        </h2>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-[11px] font-bold text-[#545454]">
              Product Short Description <span className="text-rose-500">*</span>
            </label>
            <span className="text-[10px] font-semibold text-[#6B7280]">
              {form.shortDescription.length}/300
            </span>
          </div>
          <input
            maxLength={300}
            value={form.shortDescription}
            onChange={(e) => setField('shortDescription', e.target.value)}
            placeholder="Brief highlight shown on product cards and search results..."
            className={`${INPUT_CLS} ${fieldErrors.shortDescription ? 'border-rose-400' : ''}`}
          />
          {fieldErrors.shortDescription && (
            <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.shortDescription}</p>
          )}
        </div>

        <div>
          <label className={LABEL_CLS}>Product Description</label>
          <div className="overflow-hidden rounded-xl border border-[#EBEBEB] bg-white">
            <div className="flex flex-wrap items-center gap-1 border-b border-[#EBEBEB] bg-[#F8FAFC] p-2">
              {[
                { icon: RiBold, title: 'Bold', action: () => execCmd('bold') },
                { icon: RiItalic, title: 'Italic', action: () => execCmd('italic') },
                { icon: RiUnderline, title: 'Underline', action: () => execCmd('underline') },
                { icon: RiStrikethrough, title: 'Strikethrough', action: () => execCmd('strikeThrough') },
                { icon: RiListOrdered, title: 'Ordered List', action: () => execCmd('insertOrderedList') },
                { icon: RiListUnordered, title: 'Unordered List', action: () => execCmd('insertUnorderedList') },
                { icon: RiAlignLeft, title: 'Align Left', action: () => execCmd('justifyLeft') },
                { icon: RiAlignCenter, title: 'Align Center', action: () => execCmd('justifyCenter') },
                { icon: RiAlignRight, title: 'Align Right', action: () => execCmd('justifyRight') },
                { icon: RiLink, title: 'Insert Link', action: insertLink },
              ].map(({ icon: Icon, title, action }) => (
                <button
                  key={title}
                  type="button"
                  title={title}
                  onClick={action}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={(e) => setField('description', (e.currentTarget as HTMLDivElement).innerHTML)}
              className="min-h-[160px] p-3.5 text-xs font-medium text-[#242424] outline-none prose prose-sm max-w-none"
            />
          </div>
        </div>
      </section>

      {/* Section 5: Product Image Gallery */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
          <h2 className="font-brand text-sm font-bold text-[#242424]">5. Product Image Gallery</h2>
          {uploadingCount > 0 && (
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#057A70]">
              <RiRefreshLine className="h-3.5 w-3.5 animate-spin" />
              Uploading {uploadingCount} image(s)...
            </span>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/svg+xml,image/gif,image/webp"
          onChange={(e) => handleUploadFiles(e.target.files)}
          className="hidden"
        />

        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleUploadFiles(e.dataTransfer.files);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            isDragging
              ? 'border-[#3C9F89] bg-[#EBF7F4]'
              : 'border-[#3C9F89]/40 bg-[#F8FAFC] hover:border-[#3C9F89] hover:bg-[#EBF7F4]/40'
          }`}
        >
          <RiUploadCloud2Line className="h-10 w-10 text-[#3C9F89]" />
          <p className="mt-2 text-xs font-bold text-[#242424]">
            Drag &amp; drop product images here, or <span className="text-[#057A70] underline">click to browse</span>
          </p>
          <p className="mt-1 text-[11px] font-medium text-[#6B7280]">
            Supports PNG, JPG, JPEG, SVG, GIF, WebP (up to 5 MB each)
          </p>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {images.map((img, idx) => (
              <div
                key={img.id}
                className={`group relative overflow-hidden rounded-xl border bg-white ${
                  img.isPrimary ? 'border-[#3C9F89] ring-2 ring-[#3C9F89]/25' : 'border-[#EBEBEB]'
                }`}
              >
                <div className="aspect-square bg-[#F8FAFC]">
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                </div>
                {img.isPrimary && (
                  <span className="absolute left-2 top-2 rounded-md bg-[#057A70] px-1.5 py-0.5 text-[9px] font-bold text-white">
                    Primary
                  </span>
                )}
                <div className="flex items-center justify-between border-t border-[#EBEBEB] bg-white px-2 py-1.5">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveImage(idx, -1)}
                      className="rounded p-1 text-[#545454] hover:bg-[#F8FAFC] disabled:opacity-30"
                      title="Move Left"
                    >
                      <RiArrowLeftSLine className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={() => moveImage(idx, 1)}
                      className="rounded p-1 text-[#545454] hover:bg-[#F8FAFC] disabled:opacity-30"
                      title="Move Right"
                    >
                      <RiArrowRightSLine className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setPrimaryImage(img.id)}
                      className="rounded p-1 text-[#057A70] hover:bg-[#EBF7F4]"
                      title="Set as Primary"
                    >
                      {img.isPrimary ? <RiStarFill className="h-3.5 w-3.5" /> : <RiStarLine className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeImage(img.id)}
                      className="rounded p-1 text-[#A7144C] hover:bg-[#FFF2F6]"
                      title="Remove Image"
                    >
                      <RiDeleteBinLine className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 6: Product Variants */}
      <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBEB] pb-3">
          <h2 className="font-brand text-sm font-bold text-[#242424]">6. Product Variants</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <SearchableSelect
                value={selectedSize}
                onChange={setSelectedSize}
                options={sizeOptions}
                placeholder={variantMastersLoading ? 'Loading sizes...' : sizeOptions.length === 0 ? 'No active sizes' : 'Select Size'}
                searchPlaceholder="Search size..."
                disabled={variantMastersLoading}
              />
            </div>
            <div className="w-48">
              <SearchableSelect
                value={selectedColor}
                onChange={setSelectedColor}
                options={colorOptions}
                placeholder={variantMastersLoading ? 'Loading colors...' : colorOptions.length === 0 ? 'No active colors' : 'Select Color'}
                searchPlaceholder="Search color..."
                disabled={variantMastersLoading}
              />
            </div>
            <button
              type="button"
              onClick={refreshSizesAndColors}
              disabled={variantMastersLoading}
              title="Refresh active sizes and colors"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#EBEBEB] bg-white text-[#545454] hover:border-[#3C9F89] hover:text-[#057A70] disabled:opacity-50"
            >
              <RiRefreshLine className={`h-4 w-4 ${variantMastersLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleAddVariant}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-bold text-white hover:bg-[#057A70]"
            >
              <RiAddLine className="h-4 w-4" />
              Add
            </button>
          </div>
        </div>

        {variantMastersError && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
            <span>{variantMastersError}</span>
            <button
              type="button"
              onClick={refreshSizesAndColors}
              className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1650px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] bg-[#F8FAFC] text-[10px] font-extrabold uppercase text-[#545454]">
                <th className="px-2.5 py-2.5">#</th>
                <th className="px-2.5 py-2.5 text-center">Delete</th>
                <th className="px-2.5 py-2.5">Size</th>
                <th className="px-2.5 py-2.5">Online Size</th>
                <th className="px-2.5 py-2.5">Color</th>
                <th className="px-2.5 py-2.5">Variant</th>
                <th className="px-2.5 py-2.5">Item Code</th>
                <th className="px-2.5 py-2.5">Item SKU</th>
                <th className="px-2.5 py-2.5">Images</th>
                <th className="px-2.5 py-2.5">Purchase</th>
                <th className="px-2.5 py-2.5">Landing</th>
                <th className="px-2.5 py-2.5">Disc (%)</th>
                <th className="px-2.5 py-2.5">MRP</th>
                <th className="px-2.5 py-2.5">Margin (%)</th>
                <th className="px-2.5 py-2.5">Selling</th>
                <th className="px-2.5 py-2.5">Online</th>
                <th className="px-2.5 py-2.5">Min Qty</th>
                <th className="px-2.5 py-2.5">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {variants.length === 0 ? (
                <tr>
                  <td colSpan={18} className="py-8 text-center text-xs font-semibold text-[#6B7280]">
                    No variants added yet. Select a size and color above and click <strong>Add</strong> (a default variant is auto-created on save if left empty).
                  </td>
                </tr>
              ) : (
                variants.map((v, idx) => (
                  <tr key={v.localId} className="hover:bg-[#F8FAFC]">
                    <td className="px-2.5 py-2 font-bold text-[#545454]">{idx + 1}</td>
                    <td className="px-2.5 py-2 text-center">
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => removeVariant(v.localId)}
                          title="Remove Variant"
                          className="rounded-lg p-1.5 text-[#A7144C] hover:bg-[#FFF2F6]"
                        >
                          <RiDeleteBinLine className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                    <td className="px-2.5 py-2 font-bold text-[#242424]">{v.size}</td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        value={v.onlineSize}
                        onChange={(e) => updateVariant(v.localId, { onlineSize: e.target.value })}
                        className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2 font-bold text-[#242424]">{v.color}</td>
                    <td className="px-2.5 py-2 font-semibold text-[#545454]">{v.size} / {v.color}</td>
                    <td className="px-2.5 py-2">
                      {!v.id || /^AUTO-/i.test(v.itemCode) ? (
                        <span className="inline-flex items-center rounded-md bg-[#EBF7F4] px-2 py-1 text-[10px] font-bold text-[#057A70] whitespace-nowrap">
                          Auto-generated
                        </span>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-[11px] font-bold text-[#057A70] whitespace-nowrap">{v.itemCode}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode('Variant Item Code', v.itemCode)}
                            title="Copy Variant Item Code"
                            className="rounded p-0.5 text-[#057A70] hover:bg-[#EBF7F4]"
                          >
                            <RiFileCopyLine className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2">
                      {!v.id || /^AUTO-/i.test(v.sku) ? (
                        <span className="inline-flex items-center rounded-md bg-[#EBF7F4] px-2 py-1 text-[10px] font-bold text-[#057A70] whitespace-nowrap">
                          Auto-generated
                        </span>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-[11px] font-bold text-[#057A70] whitespace-nowrap">
                            {v.sku ? v.sku : 'No barcode'}
                          </span>
                          {v.sku && (
                            <button
                              type="button"
                              onClick={() => handleCopyCode('Barcode', v.sku)}
                              title="Copy Barcode"
                              className="rounded p-0.5 text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer"
                            >
                              <RiFileCopyLine className="h-3 w-3" />
                            </button>
                          )}
                          {v.id && (
                            <button
                              type="button"
                              onClick={() =>
                                setBarcodeModalVariant({
                                  id: v.id!,
                                  item_code: v.itemCode,
                                  barcode: v.sku || null,
                                  size_name: v.size,
                                  color_name: v.color,
                                  product_name: form.name,
                                })
                              }
                              title="Manage Variant Barcode"
                              className="rounded p-0.5 text-[#242424] hover:bg-[#EBF7F4] hover:text-[#057A70] cursor-pointer"
                            >
                              <RiBarcodeLine className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2">
                      <label className={`flex items-center gap-1.5 ${readOnly ? '' : 'cursor-pointer'}`}>
                        {v.imageUrl ? (
                          <img src={v.imageUrl} alt="" className="h-8 w-8 rounded-lg border border-[#EBEBEB] object-cover" />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-[#3C9F89]/50 text-[#3C9F89]">
                            <RiImageAddLine className="h-4 w-4" />
                          </div>
                        )}
                        {!readOnly && (
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleVariantImageUpload(v.localId, e.target.files?.[0])}
                          />
                        )}
                      </label>
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="0"
                        step="0.01"
                        value={v.purchasePrice}
                        onChange={(e) => updateVariant(v.localId, { purchasePrice: e.target.value })}
                        className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="0"
                        step="0.01"
                        value={v.landingCost}
                        onChange={(e) => updateVariant(v.localId, { landingCost: e.target.value })}
                        className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={v.discountPercent}
                        onChange={(e) => updateVariant(v.localId, { discountPercent: e.target.value })}
                        className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="0"
                        step="0.01"
                        value={v.mrp}
                        onChange={(e) => updateVariant(v.localId, { mrp: e.target.value })}
                        className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="0"
                        step="0.01"
                        value={v.sellingMargin}
                        onChange={(e) => updateVariant(v.localId, { sellingMargin: e.target.value })}
                        className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="0"
                        step="0.01"
                        value={v.price}
                        onChange={(e) => updateVariant(v.localId, { price: e.target.value })}
                        className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="0"
                        step="0.01"
                        value={v.onlinePrice}
                        onChange={(e) => updateVariant(v.localId, { onlinePrice: e.target.value })}
                        className="h-8 w-20 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="1"
                        value={v.minQty}
                        onChange={(e) => updateVariant(v.localId, { minQty: e.target.value })}
                        className="h-8 w-14 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        disabled={readOnly}
                        type="number"
                        min="0"
                        value={v.stock}
                        onChange={(e) => updateVariant(v.localId, { stock: e.target.value })}
                        className="h-8 w-16 rounded-lg border border-[#EBEBEB] px-2 text-xs font-semibold outline-none focus:border-[#3C9F89] disabled:bg-[#F8FAFC]"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sticky Footer */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-[#EBEBEB] bg-white/95 px-5 py-3.5 shadow-sm backdrop-blur">
        <button
          type="button"
          disabled={saving}
          onClick={handleCancel}
          className="rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC] disabled:opacity-60"
        >
          {readOnly ? 'Back to List' : 'Cancel'}
        </button>
        {readOnly ? (
          id && (
            <button
              type="button"
              onClick={() => navigate(`/inventory/products/${id}/edit`)}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#057A70]"
            >
              Edit Product
            </button>
          )
        ) : (
          <>
            <button
              type="button"
              disabled={saving || uploadingCount > 0}
              onClick={() => handleSave(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-[#EBF7F4] px-4 py-2 text-xs font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white disabled:opacity-60"
            >
              Save &amp; Continue
            </button>
            <button
              type="button"
              disabled={saving || uploadingCount > 0}
              onClick={() => handleSave(false)}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60"
            >
              {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
              {saving ? 'Saving...' : 'Save Product'}
            </button>
          </>
        )}
      </div>

      {barcodeModalVariant && isEdit && id && (
        <VariantBarcodesModal
          productId={Number(id)}
          productName={form.name || 'Product'}
          focusVariant={barcodeModalVariant}
          onClose={() => setBarcodeModalVariant(null)}
          onBarcodeUpdated={(variantId, nextBarcode) => {
            setVariants((prev) =>
              prev.map((row) =>
                row.id === variantId ? { ...row, sku: nextBarcode || '' } : row,
              ),
            );
          }}
        />
      )}
    </div>
  );
};
