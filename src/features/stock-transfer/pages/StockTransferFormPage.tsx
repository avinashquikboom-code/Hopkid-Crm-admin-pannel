import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiDeleteBinLine,
  RiInformationLine,
  RiMailLine,
  RiSaveLine,
  RiSearchLine,
  RiSubtractLine,
  RiWhatsappLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { inventoryApi } from '@/features/inventory/api';
import { purchaseApi } from '@/features/purchase/api';
import { stockTransferApi } from '@/features/stock-transfer/api';
import type { Variant } from '@/schemas';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';

type TransferMode = 'MANUAL' | 'PURCHASE';

interface TransferLine {
  variantId: number;
  barcode: string;
  designNo: string;
  productName: string;
  itemCode: string;
  wsp: number;
  mrp: number;
  pendingStf: number;
  availableStock: number;
}

interface PurchaseOptionRaw {
  id: number;
  bill_no?: string | null;
  purchase_no?: string | null;
  supplier_name?: string | null;
  branch_id?: number | null;
  purchase_date?: string | null;
  items?: Array<Record<string, any>>;
}

const formatMoney = (n: number): string =>
  `₹${(Number.isFinite(n) ? n : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const StockTransferFormPage: React.FC = () => {
  const { branches, activeBranchId } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [fromBranchId, setFromBranchId] = useState<string>(activeBranchId ? String(activeBranchId) : '');
  const [toBranchId, setToBranchId] = useState<string>('');
  const [transferDate, setTransferDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [transferMode, setTransferMode] = useState<TransferMode>('MANUAL');
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string>('');
  const [purchases, setPurchases] = useState<PurchaseOptionRaw[]>([]);
  const [loadingPurchases, setLoadingPurchases] = useState<boolean>(false);

  const [prodQuery, setProdQuery] = useState<string>('');
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loadingVariants, setLoadingVariants] = useState<boolean>(false);
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const [lines, setLines] = useState<TransferLine[]>([]);

  const [shippingOpen, setShippingOpen] = useState<boolean>(false);
  const [vehicleNo, setVehicleNo] = useState<string>('');
  const [transporter, setTransporter] = useState<string>('');
  const [lrNo, setLrNo] = useState<string>('');
  const [expectedDate, setExpectedDate] = useState<string>('');
  const [shippingAddress, setShippingAddress] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const [saving, setSaving] = useState<boolean>(false);
  const [savedTransferNo, setSavedTransferNo] = useState<string | null>(null);

  // Initialize default From/To branches from actual branch list
  useEffect(() => {
    if (branches.length === 0) return;
    if (!fromBranchId) {
      const initialFrom = activeBranchId && branches.some((b) => b.id === activeBranchId)
        ? String(activeBranchId)
        : String(branches[0].id);
      setFromBranchId(initialFrom);
    }
  }, [branches, activeBranchId, fromBranchId]);

  useEffect(() => {
    if (branches.length < 2) return;
    if (!toBranchId || toBranchId === fromBranchId) {
      const other = branches.find((b) => String(b.id) !== fromBranchId);
      if (other) setToBranchId(String(other.id));
    }
  }, [branches, fromBranchId, toBranchId]);

  // Load eligible purchases for the selected source location
  useEffect(() => {
    let active = true;
    const loadPurchases = async () => {
      setLoadingPurchases(true);
      try {
        const branchIdNum = fromBranchId ? Number(fromBranchId) : null;
        const res = await purchaseApi.list({ branchId: branchIdNum });
        if (active) {
          setPurchases(Array.isArray(res) ? (res as unknown as PurchaseOptionRaw[]) : []);
        }
      } catch {
        if (active) setPurchases([]);
      } finally {
        if (active) setLoadingPurchases(false);
      }
    };
    loadPurchases();
    return () => {
      active = false;
    };
  }, [fromBranchId]);

  // Reset selected purchase if source branch changes and purchase no longer belongs
  useEffect(() => {
    if (!selectedPurchaseId) return;
    if (!purchases.some((p) => String(p.id) === selectedPurchaseId)) {
      setSelectedPurchaseId('');
    }
  }, [purchases, selectedPurchaseId]);

  // Load variants from real backend for product search
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingVariants(true);
      try {
        const branchIdNum = fromBranchId ? Number(fromBranchId) : null;
        const { items } = await inventoryApi.listVariants(prodQuery.trim(), { branchId: branchIdNum });
        if (active) setVariants(items || []);
      } catch {
        if (active) setVariants([]);
      } finally {
        if (active) setLoadingVariants(false);
      }
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [prodQuery, fromBranchId]);

  const fromOptions = useMemo<SearchableOption[]>(
    () => branches.map((b) => ({ value: String(b.id), label: b.name })),
    [branches],
  );

  const toOptions = useMemo<SearchableOption[]>(
    () => branches.filter((b) => String(b.id) !== fromBranchId).map((b) => ({ value: String(b.id), label: b.name })),
    [branches, fromBranchId],
  );

  const purchaseOptions = useMemo<SearchableOption[]>(
    () =>
      purchases.map((p) => ({
        value: String(p.id),
        label: [p.bill_no || p.purchase_no || `PO-${p.id}`, p.supplier_name].filter(Boolean).join(' · '),
      })),
    [purchases],
  );

  const visibleSuggestions = useMemo(() => variants.slice(0, 10), [variants]);

  const addVariantLine = (v: Variant) => {
    setSavedTransferNo(null);
    const raw = v as Record<string, unknown>;
    setLines((prev) => {
      const idx = prev.findIndex((r) => r.variantId === v.id);
      if (idx >= 0) {
        return prev.map((r, i) => (i === idx ? { ...r, pendingStf: r.pendingStf + 1 } : r));
      }
      return [
        ...prev,
        {
          variantId: v.id,
          barcode: v.barcode || v.item_code || '—',
          designNo: String(raw.design_no || raw.pattern_code || '—'),
          productName: v.product_name || 'Product',
          itemCode: v.item_code || '',
          wsp: Number(raw.selling_price ?? raw.wsp ?? raw.wholesale_price ?? 0),
          mrp: Number(raw.mrp ?? 0),
          pendingStf: 1,
          availableStock: Number(v.stock_qty ?? 0),
        },
      ];
    });
    setProdQuery('');
    setSearchFocused(false);
  };

  const handleAddProductsClick = async () => {
    if (transferMode === 'PURCHASE' && selectedPurchaseId) {
      try {
        const detail = await purchaseApi.get(Number(selectedPurchaseId));
        const items = (detail as Record<string, any>)?.items || [];
        if (!Array.isArray(items) || items.length === 0) {
          showToast('No items found in selected purchase.', 'error');
          return;
        }
        setSavedTransferNo(null);
        setLines((prev) => {
          const next = [...prev];
          for (const it of items) {
            const vid = Number(it.variant_id);
            if (!vid) continue;
            const existing = next.find((l) => l.variantId === vid);
            const qty = Math.max(1, Number(it.qty || 1));
            if (existing) {
              existing.pendingStf += qty;
            } else {
              next.push({
                variantId: vid,
                barcode: String(it.company_barcode || it.barcode || it.item_code || '—'),
                designNo: String(it.design_no || '—'),
                productName: String(it.product_name || 'Product'),
                itemCode: String(it.item_code || ''),
                wsp: Number(it.selling_price ?? it.unit_cost ?? 0),
                mrp: Number(it.mrp ?? 0),
                pendingStf: qty,
                availableStock: Number(it.available_stock ?? 0),
              });
            }
          }
          return next;
        });
        showToast(`Loaded ${items.length} product(s) from purchase.`);
      } catch (err: any) {
        showToast(err?.message || 'Failed to load purchase items.', 'error');
      }
      return;
    }
    searchInputRef.current?.focus();
    setSearchFocused(true);
  };

  const updateQty = (variantId: number, qty: number) => {
    setSavedTransferNo(null);
    const safe = Math.max(1, Math.floor(qty) || 1);
    setLines((prev) => prev.map((r) => (r.variantId === variantId ? { ...r, pendingStf: safe } : r)));
  };

  const removeLine = (variantId: number) => {
    setSavedTransferNo(null);
    setLines((prev) => prev.filter((r) => r.variantId !== variantId));
  };

  const totalItemsCount = useMemo(
    () => lines.reduce((sum, l) => sum + l.pendingStf, 0),
    [lines],
  );

  const buildCombinedNotes = (): string | undefined => {
    const parts: string[] = [];
    if (transferMode === 'PURCHASE' && selectedPurchaseId) {
      const p = purchases.find((x) => String(x.id) === selectedPurchaseId);
      if (p) parts.push(`Purchase Ref: ${p.bill_no || p.purchase_no || `PO-${p.id}`}`);
    }
    if (vehicleNo.trim()) parts.push(`Vehicle: ${vehicleNo.trim()}`);
    if (transporter.trim()) parts.push(`Transporter: ${transporter.trim()}`);
    if (lrNo.trim()) parts.push(`LR/Dispatch: ${lrNo.trim()}`);
    if (expectedDate) parts.push(`ETA: ${expectedDate}`);
    if (shippingAddress.trim()) parts.push(`Ship To: ${shippingAddress.trim()}`);
    if (note.trim()) parts.push(note.trim());
    const joined = parts.join(' | ');
    return joined ? joined.slice(0, 1000) : undefined;
  };

  const handleSave = async (): Promise<string | null> => {
    if (!fromBranchId || !toBranchId) {
      showToast('Please select both From and To locations.', 'error');
      return null;
    }
    if (fromBranchId === toBranchId) {
      showToast('Source and destination locations must be different.', 'error');
      return null;
    }
    if (transferMode === 'PURCHASE' && !selectedPurchaseId) {
      showToast('Please select a purchase record.', 'error');
      return null;
    }
    if (lines.length === 0) {
      showToast('Please add at least one product to transfer.', 'error');
      return null;
    }
    setSaving(true);
    try {
      const res = await stockTransferApi.createTransfer({
        source_branch_id: Number(fromBranchId),
        dest_branch_id: Number(toBranchId),
        notes: buildCombinedNotes(),
        items: lines.map((l) => ({ variant_id: l.variantId, qty: l.pendingStf })),
      });
      const transferNo = String((res as any)?.item?.transfer_no || (res as any)?.transfer_no || 'Saved');
      setSavedTransferNo(transferNo);
      showToast(`Stock transfer ${transferNo} saved successfully.`);
      return transferNo;
    } catch (err: any) {
      showToast(err?.message || 'Failed to save stock transfer.', 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const buildShareText = (transferNo: string) => {
    const fromName = branches.find((b) => String(b.id) === fromBranchId)?.name || 'Source';
    const toName = branches.find((b) => String(b.id) === toBranchId)?.name || 'Destination';
    return `Hopkid Stock Transfer\nTransfer No: ${transferNo}\nDate: ${transferDate}\nFrom: ${fromName}\nTo: ${toName}\nTotal Items: ${totalItemsCount}${note.trim() ? `\nNote: ${note.trim()}` : ''}`;
  };

  const handleSendWhatsApp = () => {
    if (!savedTransferNo) {
      showToast('Please save the stock transfer before sending via WhatsApp.', 'error');
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(buildShareText(savedTransferNo))}`, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = () => {
    if (!savedTransferNo) {
      showToast('Please save the stock transfer before sending via Email.', 'error');
      return;
    }
    const subject = encodeURIComponent(`Stock Transfer ${savedTransferNo}`);
    const body = encodeURIComponent(buildShareText(savedTransferNo));
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  return (
    <div className="min-w-0 space-y-5">
      {/* Page Title & Breadcrumb */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#057A70]">
            Add Stock Transfer
          </h1>
          <span
            title="Transfer inventory between warehouses and retail stores. Transfer number is automatically generated on save."
            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#EBF7F4] text-[#057A70]"
          >
            <RiInformationLine className="h-3.5 w-3.5" />
          </span>
        </div>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
          <Link to="/" className="hover:text-[#057A70]">
            Home
          </Link>
          <span>/</span>
          <Link to="/stock-transfer/list" className="hover:text-[#057A70]">
            Stock Transfer
          </Link>
          <span>/</span>
          <span className="font-bold text-[#057A70]">Add Stock Transfer</span>
        </nav>
      </div>

      {/* Card 1: Stock Transfer Information */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        {/* Row 1: Four Columns */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Location (From)<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <SearchableSelect
              options={fromOptions}
              value={fromBranchId}
              onChange={(val) => setFromBranchId(String(val || ''))}
              placeholder="Select source location"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Location (To)<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <SearchableSelect
              options={toOptions}
              value={toBranchId}
              onChange={(val) => setToBranchId(String(val || ''))}
              placeholder="Select destination location"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Transfer Date<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <input
              type="date"
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#242424] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Transfer No.<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <input
              type="text"
              readOnly
              value={savedTransferNo || ''}
              placeholder="Auto-generated on save"
              className="h-10 w-full cursor-not-allowed rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] px-3 text-xs font-extrabold text-[#057A70] placeholder:font-medium placeholder:text-[#9CA3AF] focus:outline-none"
            />
          </div>
        </div>

        {/* Row 2: Transfer Mode, Select Purchase, Add Products */}
        <div className="mt-4 grid grid-cols-1 items-end gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Transfer Mode<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <select
              value={transferMode}
              onChange={(e) => setTransferMode(e.target.value as TransferMode)}
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#242424] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
            >
              <option value="MANUAL">Manual</option>
              <option value="PURCHASE">By Purchase</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-[#374151]">
              Select Purchase<span className="ml-0.5 text-rose-600">*</span>
            </label>
            <SearchableSelect
              options={purchaseOptions}
              value={selectedPurchaseId}
              onChange={(val) => setSelectedPurchaseId(String(val || ''))}
              placeholder={loadingPurchases ? 'Loading purchases...' : 'Select purchase record'}
            />
          </div>
          <div className="flex">
            <button
              type="button"
              onClick={handleAddProductsClick}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95 sm:w-auto"
            >
              <RiAddLine className="h-4 w-4" />
              Add Products
            </button>
          </div>
        </div>
      </div>

      {/* Card 2: Product Selection */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#057A70]" />
            <input
              ref={searchInputRef}
              type="text"
              value={prodQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setProdQuery(e.target.value)}
              placeholder="Search products for stock adjustment"
              className="h-10 w-full rounded-xl border border-[#3C9F89]/60 bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold text-[#242424] placeholder:text-[#9CA3AF] focus:border-[#057A70] focus:bg-white focus:outline-none"
            />
            {searchFocused && (
              <div className="absolute left-0 right-0 top-11 z-30 max-h-64 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-xl">
                {loadingVariants ? (
                  <p className="px-3 py-3 text-xs font-semibold text-[#6B7280]">Searching products...</p>
                ) : visibleSuggestions.length === 0 ? (
                  <p className="px-3 py-3 text-xs font-semibold text-[#6B7280]">No matching products found.</p>
                ) : (
                  visibleSuggestions.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => addVariantLine(v)}
                      className="flex w-full items-center justify-between gap-3 border-b border-[#F3F4F6] px-3 py-2.5 text-left text-xs transition last:border-b-0 hover:bg-[#EBF7F4]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#242424]">{v.product_name}</p>
                        <p className="truncate text-[11px] font-medium text-[#6B7280]">
                          {v.barcode || v.item_code} · SKU: {v.item_code}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-extrabold text-[#057A70]">
                        Avail: {v.stock_qty ?? 0}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="text-xs font-bold text-[#6B7280]">Total Item:</span>
            <span className="rounded-full bg-[#EBF7F4] px-3 py-1 text-xs font-extrabold text-[#057A70]">
              {totalItemsCount}
            </span>
          </div>
        </div>

        {/* Desktop Product Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#EBF7F4] text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">
              <tr>
                <th className="w-14 px-4 py-3 text-center">SR</th>
                <th className="px-4 py-3">BARCODE</th>
                <th className="px-4 py-3">DESIGNNO</th>
                <th className="px-4 py-3">PRODUCT</th>
                <th className="px-4 py-3 text-right">WSP</th>
                <th className="px-4 py-3 text-right">MRP</th>
                <th className="px-4 py-3 text-center">PENDING STF</th>
                <th className="w-20 px-4 py-3 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                    No products added yet. Use the search box above or select a purchase and click Add Products.
                  </td>
                </tr>
              ) : (
                lines.map((line, idx) => (
                  <tr key={line.variantId} className="bg-white transition even:bg-[#FFFFFF] hover:bg-[#EBF7F4]/60">
                    <td className="px-4 py-3 text-center font-bold text-[#6B7280]">{idx + 1}</td>
                    <td className="px-4 py-3 font-mono text-[11px] font-bold text-[#057A70]">{line.barcode}</td>
                    <td className="px-4 py-3 font-medium text-[#545454]">{line.designNo}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#242424]">{line.productName}</p>
                      <p className="text-[11px] font-medium text-[#6B7280]">
                        {line.itemCode} · Avail: {line.availableStock}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#374151]">{formatMoney(line.wsp)}</td>
                    <td className="px-4 py-3 text-right font-bold text-[#242424]">{formatMoney(line.mrp)}</td>
                    <td className="px-4 py-3">
                      <div className="mx-auto flex w-fit items-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-white">
                        <button
                          type="button"
                          onClick={() => updateQty(line.variantId, line.pendingStf - 1)}
                          className="p-1.5 text-[#545454] hover:bg-[#EBF7F4]"
                        >
                          <RiSubtractLine className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={line.pendingStf}
                          onChange={(e) => updateQty(line.variantId, Number(e.target.value))}
                          className="w-12 border-x border-[#E5E7EB] py-1 text-center text-xs font-extrabold text-[#057A70] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateQty(line.variantId, line.pendingStf + 1)}
                          className="p-1.5 text-[#545454] hover:bg-[#EBF7F4]"
                        >
                          <RiAddLine className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => removeLine(line.variantId)}
                        title="Remove product"
                        className="rounded-lg p-1.5 text-rose-600 transition hover:bg-rose-50"
                      >
                        <RiDeleteBinLine className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Product Cards */}
        <div className="divide-y divide-[#E5E7EB] md:hidden">
          {lines.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">
              No products added yet. Search above to add products.
            </div>
          ) : (
            lines.map((line, idx) => (
              <div key={line.variantId} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#057A70]">
                      #{idx + 1} · {line.barcode}
                    </p>
                    <p className="truncate text-sm font-bold text-[#242424]">{line.productName}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      Design: {line.designNo} · Avail: {line.availableStock}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.variantId)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <RiDeleteBinLine className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs">
                  <div className="space-y-0.5">
                    <p className="text-[11px] text-[#6B7280]">
                      WSP: <span className="font-bold text-[#374151]">{formatMoney(line.wsp)}</span>
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      MRP: <span className="font-bold text-[#242424]">{formatMoney(line.mrp)}</span>
                    </p>
                  </div>
                  <div className="flex items-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-white">
                    <button
                      type="button"
                      onClick={() => updateQty(line.variantId, line.pendingStf - 1)}
                      className="p-1.5 text-[#545454]"
                    >
                      <RiSubtractLine className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-9 border-x border-[#E5E7EB] py-1 text-center font-extrabold text-[#057A70]">
                      {line.pendingStf}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(line.variantId, line.pendingStf + 1)}
                      className="p-1.5 text-[#545454]"
                    >
                      <RiAddLine className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Card 3: Shipping Details and Notes */}
      <div className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div>
          <button
            type="button"
            onClick={() => setShippingOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
          >
            <RiAddLine className="h-4 w-4" />
            Shipping Details
            {shippingOpen ? <RiArrowUpSLine className="h-4 w-4" /> : <RiArrowDownSLine className="h-4 w-4" />}
          </button>

          {shippingOpen && (
            <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">Vehicle No.</label>
                <input
                  type="text"
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value)}
                  placeholder="e.g. GJ06AB1234"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold focus:border-[#3C9F89] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">Transporter Name</label>
                <input
                  type="text"
                  value={transporter}
                  onChange={(e) => setTransporter(e.target.value)}
                  placeholder="Enter transporter"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold focus:border-[#3C9F89] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">LR / Dispatch No.</label>
                <input
                  type="text"
                  value={lrNo}
                  onChange={(e) => setLrNo(e.target.value)}
                  placeholder="Enter LR number"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold focus:border-[#3C9F89] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">Expected Arrival</label>
                <input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold focus:border-[#3C9F89] focus:outline-none"
                />
              </div>
              <div className="md:col-span-2 lg:col-span-4">
                <label className="mb-1 block text-xs font-bold text-[#374151]">Shipping Address</label>
                <input
                  type="text"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Optional delivery address or dock instructions"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold focus:border-[#3C9F89] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-bold text-[#374151]">Note</label>
            <span className="text-[11px] font-semibold text-[#6B7280]">{note.length}/200</span>
          </div>
          <textarea
            rows={3}
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 200))}
            placeholder="Enter Note (max 200 characters)"
            className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold text-[#242424] placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Bottom Action Buttons */}
      <div className="flex flex-wrap items-center justify-end gap-2.5 pb-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
        >
          <RiSaveLine className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button
          type="button"
          onClick={handleSendWhatsApp}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#047857]"
        >
          <RiWhatsappLine className="h-4 w-4" />
          Send WhatsApp
        </button>
        <button
          type="button"
          onClick={handleSendEmail}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-amber-600"
        >
          <RiMailLine className="h-4 w-4" />
          Send Email
        </button>
        <button
          type="button"
          onClick={() => navigate('/stock-transfer/list')}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-5 py-2.5 text-xs font-extrabold text-[#374151] transition hover:bg-[#EBF7F4]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
