import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiCloseLine,
  RiDownload2Line,
  RiEyeLine,
  RiFileCopyLine,
  RiGiftLine,
  RiPaletteLine,
  RiRefreshLine,
  RiSearchLine,
  RiUpload2Line,
  RiWhatsappLine,
} from '@remixicon/react';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';
import {
  DEFAULT_VOUCHER_STYLE,
  vouchersApi,
  type VoucherStyle,
} from '@/features/gift-cards/api';
import { VoucherCardPreview } from '@/features/gift-cards/components/VoucherCardPreview';

const AMOUNT_PRESETS = [
  { amount: 1000, label: 'Starter' },
  { amount: 2000, label: 'Popular' },
  { amount: 5000, label: 'Premium' },
];

const VALIDITY_PRESETS = [
  { key: '30', label: '30 days', days: 30 },
  { key: '90', label: '90 days', days: 90 },
  { key: '180', label: '6 months', days: 180 },
  { key: '365', label: '1 year', days: 365 },
  { key: 'CUSTOM', label: 'Custom validity', days: 0 },
];

const addDaysIso = (startIso: string, days: number) => {
  const d = new Date(`${startIso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const statusBadge = (status: string) => {
  switch (String(status).toUpperCase()) {
    case 'ACTIVE':
      return 'bg-[#EBF7F4] text-[#057A70] border-[#3C9F89]/30';
    case 'REDEEMED':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'EXPIRED':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'BLOCKED':
    case 'CANCELLED':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-[#F3F4F6] text-[#545454] border-[#EBEBEB]';
  }
};

export const VouchersPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [view, setView] = useState<'LIST' | 'ADD'>('LIST');
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<
    Record<'ACTIVE' | 'EXPIRED' | 'REDEEMED' | 'BLOCKED' | 'CANCELLED', { count: number; value: number }>
  >({
    ACTIVE: { count: 0, value: 0 },
    EXPIRED: { count: 0, value: 0 },
    REDEEMED: { count: 0, value: 0 },
    BLOCKED: { count: 0, value: 0 },
    CANCELLED: { count: 0, value: 0 },
  });
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [styles, setStyles] = useState<VoucherStyle[]>([]);

  // List filters
  const [tab, setTab] = useState<'ALL' | 'BULK' | 'FAILED'>('ALL');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [waFilter, setWaFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Add Voucher state
  const today = new Date().toISOString().slice(0, 10);
  const [amountMode, setAmountMode] = useState<number | 'OTHER'>(1000);
  const [customAmount, setCustomAmount] = useState('1500');
  const [nameOnVoucher, setNameOnVoucher] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverMobile, setReceiverMobile] = useState('');
  const [shareWhatsApp, setShareWhatsApp] = useState(false);
  const [validityPreset, setValidityPreset] = useState('365');
  const [validFrom, setValidFrom] = useState(today);
  const [validTo, setValidTo] = useState(addDaysIso(today, 365));
  const [minBill, setMinBill] = useState(0);
  const [selectedStyleId, setSelectedStyleId] = useState<number | ''>('');
  const [remark, setRemark] = useState('');
  const [waMessage, setWaMessage] = useState(
    'Here is your Hopkid Gift Voucher! Show this code at any Hopkid store to redeem.',
  );
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [issuing, setIssuing] = useState(false);

  // Modals
  const [viewVoucher, setViewVoucher] = useState<any | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkRows, setBulkRows] = useState<Array<Record<string, any>>>([]);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const loadListAndSummary = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, listRes, stylesRes] = await Promise.all([
        vouchersApi.summary(),
        vouchersApi.list({
          tab,
          search: search.trim() || undefined,
          status: statusFilter,
          whatsappStatus: waFilter,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          page,
          limit,
        }),
        vouchersApi.listStyles(),
      ]);
      if (sumRes.summary) setSummary(sumRes.summary);
      setVouchers(listRes.items || []);
      setTotal(Number(listRes.total || 0));
      setTotalPages(Number(listRes.totalPages || 1));
      const stList = stylesRes.items || [];
      setStyles(stList);
      if (!selectedStyleId && stList.length > 0) {
        const def = stList.find((s) => s.is_default) || stList[0];
        if (def.id) setSelectedStyleId(def.id);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load vouchers', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, search, statusFilter, waFilter, fromDate, toDate, page, limit, selectedStyleId, showToast]);

  useEffect(() => {
    if (view === 'LIST') void loadListAndSummary();
  }, [view, loadListAndSummary]);

  const activeAmount = amountMode === 'OTHER' ? Math.max(0, Number(customAmount) || 0) : amountMode;
  const activeStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || DEFAULT_VOUCHER_STYLE,
    [styles, selectedStyleId],
  );

  const handleValidityChange = (presetKey: string) => {
    setValidityPreset(presetKey);
    const p = VALIDITY_PRESETS.find((x) => x.key === presetKey);
    if (p && p.days > 0) {
      setValidTo(addDaysIso(validFrom, p.days));
    }
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (issuing) return;
    if (activeAmount < 1) {
      showToast('Enter a valid voucher amount (minimum ₹1).', 'error');
      return;
    }
    setIssuing(true);
    try {
      const res = await vouchersApi.issue({
        amount: activeAmount,
        quantity,
        name_on_voucher: nameOnVoucher.trim(),
        customer_name: customerName.trim(),
        customer_mobile: customerMobile.trim(),
        receiver_name: receiverName.trim(),
        receiver_mobile: receiverMobile.trim(),
        share_whatsapp: shareWhatsApp,
        valid_from: validFrom,
        valid_to: validTo,
        min_bill_amount: minBill,
        style_id: selectedStyleId || undefined,
        remark: remark.trim(),
        whatsapp_message: waMessage.trim(),
        paid_amount: paidAmount,
        payment_mode: paymentMode,
      });
      showToast(`Issued ${res.items.length} voucher(s) successfully!`);
      if (shareWhatsApp && res.item) {
        sendWhatsApp(res.item, false);
      }
      setViewVoucher(res.item);
      setView('LIST');
      await loadListAndSummary();
    } catch (err: any) {
      showToast(err?.message || 'Failed to issue voucher', 'error');
    } finally {
      setIssuing(false);
    }
  };

  const sendWhatsApp = (v: any, notifyBackend = true) => {
    const mobile = String(v.receiver_mobile || v.customer_mobile || '').replace(/\D/g, '');
    if (mobile.length < 10) {
      showToast('No valid recipient/customer mobile number found.', 'error');
      return;
    }
    const text = encodeURIComponent(
      `${v.whatsapp_message || 'Here is your Hopkid Gift Voucher!'}\nCode: ${v.code}\nValue: ₹${v.initial_value}\nValid Till: ${v.valid_to || 'No expiry'}`,
    );
    window.open(`https://wa.me/91${mobile.slice(-10)}?text=${text}`, '_blank', 'noopener,noreferrer');
    if (notifyBackend && v.id) {
      void vouchersApi.markWhatsApp(v.id, 'SENT').then(() => loadListAndSummary()).catch(() => {});
    }
  };

  const handleStatusChange = async (v: any, next: 'ACTIVE' | 'BLOCKED' | 'CANCELLED') => {
    if (!window.confirm(`Mark voucher ${v.code} as ${next}?`)) return;
    try {
      await vouchersApi.updateStatus(v.id, next);
      showToast(`Voucher ${v.code} updated to ${next}`);
      setViewVoucher(null);
      await loadListAndSummary();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update status', 'error');
    }
  };

  const downloadSampleCsv = () => {
    const sample = 'amount,name_on_voucher,customer_name,customer_mobile,receiver_name,receiver_mobile,valid_to,min_bill_amount,remark\n1000,Birthday Gift,Riya Patel,9876543210,Aarav,9876543211,2027-12-24,500,Happy Birthday';
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hopkid-bulk-voucher-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        showToast('CSV must include a header row and at least one voucher row.', 'error');
        return;
      }
      const headers = lines[0].split(',').map((h) => h.trim());
      const parsed = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const obj: Record<string, any> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] ?? '';
        });
        return obj;
      });
      setBulkRows(parsed);
    };
    reader.readAsText(file);
  };

  const confirmBulkIssue = async () => {
    if (bulkRows.length === 0) return;
    setBulkSubmitting(true);
    try {
      const res = await vouchersApi.bulkIssue(bulkRows);
      showToast(`Bulk issued ${res.issuedCount} voucher(s) (Batch: ${res.batch_id})`);
      setBulkOpen(false);
      setBulkRows([]);
      await loadListAndSummary();
    } catch (err: any) {
      showToast(err?.message || 'Bulk issuance failed', 'error');
    } finally {
      setBulkSubmitting(false);
    }
  };

  if (view === 'ADD') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#A7144C]">Add Voucher</h1>
            <p className="text-xs font-semibold text-[#545454]">Issue a single or multi-quantity Hopkid gift voucher</p>
          </div>
          <button
            type="button"
            onClick={() => setView('LIST')}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer"
          >
            <RiArrowLeftLine className="h-4 w-4" />
            Back to List
          </button>
        </div>

        <form onSubmit={handleIssue} className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Form */}
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm lg:col-span-7 space-y-5 text-xs">
            {/* A. Amount Selection */}
            <div className="space-y-2.5">
              <h2 className="font-brand text-sm font-extrabold text-[#057A70]">Select Amount</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {AMOUNT_PRESETS.map((p) => (
                  <button
                    key={p.amount}
                    type="button"
                    onClick={() => setAmountMode(p.amount)}
                    className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                      amountMode === p.amount
                        ? 'border-[#3C9F89] bg-[#EBF7F4] text-[#057A70] shadow-sm'
                        : 'border-[#EBEBEB] bg-[#F8FAFC] text-[#242424] hover:border-[#3C9F89]/50'
                    }`}
                  >
                    <p className="text-base font-black tabular-nums">{formatCurrency(p.amount)}</p>
                    <p className="text-[10px] font-bold opacity-80">{p.label}</p>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAmountMode('OTHER')}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    amountMode === 'OTHER'
                      ? 'border-[#3C9F89] bg-[#EBF7F4] text-[#057A70] shadow-sm'
                      : 'border-[#EBEBEB] bg-[#F8FAFC] text-[#242424] hover:border-[#3C9F89]/50'
                  }`}
                >
                  <p className="text-sm font-black">Other</p>
                  <p className="text-[10px] font-bold opacity-80">Custom Amount</p>
                </button>
              </div>
              {amountMode === 'OTHER' && (
                <input
                  type="number"
                  min={1}
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder="Enter custom voucher amount (₹)"
                  className="h-10 w-full rounded-xl border border-[#3C9F89] bg-white px-3 font-bold outline-none"
                />
              )}
            </div>

            {/* B. Voucher Details */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 font-bold text-[#545454]">
                Name on Voucher (optional)
                <input value={nameOnVoucher} onChange={(e) => setNameOnVoucher(e.target.value)} placeholder="e.g. Happy Birthday" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Quantity
                <input type="number" min={1} max={100} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-bold text-[#242424]" />
              </label>
            </div>

            {/* C. Customer Details */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 font-bold text-[#545454]">
                Customer Name
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Optional" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Customer Mobile
                <input value={customerMobile} onChange={(e) => setCustomerMobile(e.target.value)} placeholder="10-digit mobile" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
            </div>

            {/* D. Gift To */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 font-bold text-[#545454]">
                Receiver&apos;s Name
                <input value={receiverName} onChange={(e) => setReceiverName(e.target.value)} placeholder="Optional" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Receiver&apos;s Mobile
                <input value={receiverMobile} onChange={(e) => setReceiverMobile(e.target.value)} placeholder="10-digit mobile" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
            </div>
            <label className="flex items-center gap-2 font-bold text-[#057A70] cursor-pointer">
              <input type="checkbox" checked={shareWhatsApp} onChange={(e) => setShareWhatsApp(e.target.checked)} className="h-4 w-4 accent-[#3C9F89]" />
              Share to WhatsApp after issuing
            </label>

            {/* E. Validity */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="space-y-1 font-bold text-[#545454]">
                Validity
                <select value={validityPreset} onChange={(e) => handleValidityChange(e.target.value)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]">
                  {VALIDITY_PRESETS.map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}
                </select>
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Valid From
                <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Valid To
                <input type="date" value={validTo} onChange={(e) => { setValidityPreset('CUSTOM'); setValidTo(e.target.value); }} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
            </div>

            {/* F. Other Details */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="space-y-1 font-bold text-[#545454]">
                Min Bill to Redeem
                <input type="number" min={0} value={minBill} onChange={(e) => setMinBill(Number(e.target.value) || 0)} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Voucher Style
                <select value={selectedStyleId} onChange={(e) => setSelectedStyleId(Number(e.target.value) || '')} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]">
                  {styles.length === 0 && <option value="">Default Style</option>}
                  {styles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Remark
                <input value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Optional remark" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
              </label>
            </div>

            {/* G. WhatsApp Message */}
            <label className="block space-y-1 font-bold text-[#545454]">
              <span className="flex justify-between">
                <span>WhatsApp Message</span>
                <span className="text-[10px] font-semibold text-[#9CA3AF]">{waMessage.length}/300</span>
              </span>
              <textarea rows={2} maxLength={300} value={waMessage} onChange={(e) => setWaMessage(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-2.5 text-xs font-semibold text-[#242424]" />
            </label>

            {/* H. Payment Section */}
            <div className="rounded-xl border border-[#EBEBEB] bg-[#FAF5E9]/60 p-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-bold uppercase text-[#6B7280]">Total Value</p>
                <p className="text-base font-black tabular-nums text-[#057A70]">{formatCurrency(activeAmount * quantity)}</p>
              </div>
              <label className="space-y-1 font-bold text-[#545454]">
                Received Amount (optional)
                <input type="number" min={0} max={activeAmount * quantity} value={paidAmount} onChange={(e) => setPaidAmount(Math.max(0, Number(e.target.value) || 0))} className="h-9 w-full rounded-lg border border-[#EBEBEB] bg-white px-2.5 font-bold" />
              </label>
              <label className="space-y-1 font-bold text-[#545454]">
                Payment Mode
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="h-9 w-full rounded-lg border border-[#EBEBEB] bg-white px-2.5 font-semibold">
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                </select>
              </label>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap justify-end gap-2 border-t border-[#EBEBEB] pt-4">
              <button type="button" onClick={() => setView('LIST')} className="rounded-xl border border-[#EBEBEB] px-4 py-2 font-bold text-[#545454] cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={issuing} className="rounded-xl bg-[#3C9F89] px-5 py-2.5 font-extrabold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60 cursor-pointer">
                {issuing ? 'Issuing...' : `Issue Voucher – ${formatCurrency(activeAmount * quantity)}`}
              </button>
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3">
            <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
              <h2 className="font-brand text-sm font-extrabold text-[#A7144C]">Live Voucher Preview</h2>
              <VoucherCardPreview
                style={activeStyle}
                amount={activeAmount}
                code="HKGV-PREVIEW"
                nameOnVoucher={nameOnVoucher}
                recipientName={receiverName || customerName}
                validFrom={validFrom}
                validTo={validTo}
              />
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
            <RiGiftLine className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#A7144C]">Vouchers</h1>
            <p className="text-xs font-semibold text-[#545454]">Issue, preview, share, and track Hopkid gift vouchers</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => navigate('/gift-cards/styles')} className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer">
            <RiPaletteLine className="h-4 w-4 text-[#3C9F89]" />
            Voucher Styles
          </button>
          <button type="button" onClick={() => setBulkOpen(true)} className="flex items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3.5 py-2 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer">
            <RiUpload2Line className="h-4 w-4" />
            Bulk Issue (Excel)
          </button>
          <button type="button" onClick={() => setView('ADD')} className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer">
            <RiAddLine className="h-4 w-4" />
            Add Voucher
          </button>
        </div>
      </div>

      {/* 5 Dashboard Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {(['ACTIVE', 'EXPIRED', 'REDEEMED', 'BLOCKED', 'CANCELLED'] as const).map((st) => (
          <div key={st} className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${statusBadge(st)}`}>{st}</span>
              <span className="text-lg font-black tabular-nums text-[#242424]">{summary[st]?.count || 0}</span>
            </div>
            <p className="mt-2 text-xs font-extrabold tabular-nums text-[#545454]">
              {formatCurrency(summary[st]?.value || 0)}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs + Filters + Table */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] pb-2.5">
          <div className="flex gap-1.5 text-xs font-bold">
            {[
              { key: 'ALL', label: 'All' },
              { key: 'BULK', label: 'Bulk (2+)' },
              { key: 'FAILED', label: 'Failed / Not sent' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => { setTab(t.key as any); setPage(1); }}
                className={`rounded-xl px-3.5 py-1.5 cursor-pointer ${tab === t.key ? 'bg-[#3C9F89] text-white' : 'bg-[#F8FAFC] text-[#545454] hover:text-[#242424]'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => void loadListAndSummary()} className="flex items-center gap-1 rounded-xl border border-[#EBEBEB] px-3 py-1.5 text-xs font-bold text-[#545454] cursor-pointer">
            <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search code, name, customer, mobile..." className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
          </div>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold">
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="EXPIRED">Expired</option>
            <option value="REDEEMED">Redeemed</option>
            <option value="BLOCKED">Blocked</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <select value={waFilter} onChange={(e) => { setWaFilter(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold">
            <option value="ALL">All WhatsApp</option>
            <option value="SENT">Sent</option>
            <option value="QUEUED">Queued</option>
            <option value="NOT_SENT">Not Sent</option>
            <option value="FAILED">Failed</option>
          </select>
          <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-2.5 text-xs font-semibold" />
          <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-2.5 text-xs font-semibold" />
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
          <table className="w-full min-w-[1120px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] bg-[#FAF5E9] text-[10px] font-extrabold uppercase tracking-wide text-[#A7144C]">
                <th className="px-3 py-2.5 w-24">Action</th>
                <th className="px-2.5 py-2.5">Voucher Code</th>
                <th className="px-2.5 py-2.5">Name on Voucher</th>
                <th className="px-2.5 py-2.5">Customer</th>
                <th className="px-2.5 py-2.5">Mobile</th>
                <th className="px-2.5 py-2.5 text-right">Amount</th>
                <th className="px-2.5 py-2.5">Valid From</th>
                <th className="px-2.5 py-2.5">Valid To</th>
                <th className="px-2.5 py-2.5">Status</th>
                <th className="px-2.5 py-2.5">WhatsApp</th>
                <th className="px-2.5 py-2.5">Branch</th>
                <th className="px-2.5 py-2.5">Created By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                <tr><td colSpan={12} className="py-10 text-center text-[#545454]">Loading vouchers...</td></tr>
              ) : vouchers.length === 0 ? (
                <tr><td colSpan={12} className="py-10 text-center text-[#6B7280]">No vouchers found.</td></tr>
              ) : (
                vouchers.map((v) => (
                  <tr key={v.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setViewVoucher(v)} title="View" className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer"><RiEyeLine className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => sendWhatsApp(v, true)} title="Share on WhatsApp" className="rounded-lg p-1.5 text-[#16A34A] hover:bg-green-50 cursor-pointer"><RiWhatsappLine className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5 font-mono font-extrabold text-[#057A70] whitespace-nowrap">{v.code}</td>
                    <td className="px-2.5 py-2.5 font-bold text-[#242424]">{v.name_on_voucher || v.title || '—'}</td>
                    <td className="px-2.5 py-2.5 font-semibold text-[#545454]">{v.customer_name || v.receiver_name || '—'}</td>
                    <td className="px-2.5 py-2.5 tabular-nums">{v.customer_mobile || v.receiver_mobile || '—'}</td>
                    <td className="px-2.5 py-2.5 text-right font-extrabold tabular-nums">{formatCurrency(v.initial_value)}</td>
                    <td className="px-2.5 py-2.5 text-[#545454]">{v.valid_from || '—'}</td>
                    <td className="px-2.5 py-2.5 text-[#545454]">{v.valid_to || '—'}</td>
                    <td className="px-2.5 py-2.5"><span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${statusBadge(v.status)}`}>{v.status}</span></td>
                    <td className="px-2.5 py-2.5 text-[10px] font-bold text-[#545454]">{String(v.whatsapp_status || 'NOT_SENT').replace(/_/g, ' ')}</td>
                    <td className="px-2.5 py-2.5 text-[#545454]">{v.branch_name || '—'}</td>
                    <td className="px-2.5 py-2.5 text-[#545454]">{v.created_by || 'Admin'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#545454]">
          <span>{total} voucher(s) · Page {page} of {totalPages}</span>
          <div className="flex items-center gap-2">
            <select value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }} className="h-8 rounded-lg border border-[#EBEBEB] px-2 font-bold">
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer">Prev</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      </div>

      {/* View Voucher Modal */}
      {viewVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setViewVoucher(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-2.5">
              <h3 className="font-brand text-base font-extrabold text-[#242424]">Voucher Details</h3>
              <button type="button" onClick={() => setViewVoucher(null)} className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer"><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <VoucherCardPreview
              style={viewVoucher.style_snapshot}
              amount={viewVoucher.initial_value}
              code={viewVoucher.code}
              nameOnVoucher={viewVoucher.name_on_voucher}
              recipientName={viewVoucher.receiver_name || viewVoucher.customer_name}
              validFrom={viewVoucher.valid_from}
              validTo={viewVoucher.valid_to}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => { void navigator.clipboard?.writeText(viewVoucher.code); showToast('Voucher code copied'); }} className="flex items-center gap-1 rounded-xl border border-[#EBEBEB] px-3 py-1.5 font-bold cursor-pointer"><RiFileCopyLine className="h-3.5 w-3.5" />Copy</button>
              <button type="button" onClick={() => sendWhatsApp(viewVoucher, true)} className="flex items-center gap-1 rounded-xl bg-[#22C55E] px-3 py-1.5 font-bold text-white cursor-pointer"><RiWhatsappLine className="h-3.5 w-3.5" />WhatsApp</button>
              {viewVoucher.status === 'ACTIVE' && (
                <button type="button" onClick={() => void handleStatusChange(viewVoucher, 'BLOCKED')} className="rounded-xl bg-amber-500 px-3 py-1.5 font-bold text-white cursor-pointer">Block</button>
              )}
              {viewVoucher.status !== 'CANCELLED' && viewVoucher.status !== 'REDEEMED' && (
                <button type="button" onClick={() => void handleStatusChange(viewVoucher, 'CANCELLED')} className="rounded-xl bg-red-600 px-3 py-1.5 font-bold text-white cursor-pointer">Cancel</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Issue Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setBulkOpen(false)}>
          <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-2.5">
              <h3 className="font-brand text-base font-extrabold text-[#242424]">Bulk Issue Vouchers (Excel / CSV)</h3>
              <button type="button" onClick={() => setBulkOpen(false)} className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer"><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={downloadSampleCsv} className="flex items-center gap-1.5 rounded-xl border border-[#3C9F89] px-3.5 py-2 font-bold text-[#057A70] cursor-pointer">
                <RiDownload2Line className="h-4 w-4" />
                Download Sample Template
              </button>
              <input type="file" accept=".csv" onChange={(e) => handleCsvUpload(e.target.files?.[0])} className="text-[11px]" />
            </div>
            {bulkRows.length > 0 && (
              <div className="max-h-56 overflow-auto rounded-xl border border-[#EBEBEB]">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#FAF5E9] font-bold">
                    <tr><th className="p-2">Amount</th><th className="p-2">Name</th><th className="p-2">Customer</th><th className="p-2">Mobile</th><th className="p-2">Valid To</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBEBEB]">
                    {bulkRows.map((r, i) => (
                      <tr key={i}><td className="p-2 font-bold">₹{r.amount}</td><td className="p-2">{r.name_on_voucher}</td><td className="p-2">{r.customer_name}</td><td className="p-2">{r.customer_mobile}</td><td className="p-2">{r.valid_to}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBulkOpen(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 font-bold cursor-pointer">Cancel</button>
              <button type="button" disabled={bulkSubmitting || bulkRows.length === 0} onClick={confirmBulkIssue} className="rounded-xl bg-[#3C9F89] px-4 py-2 font-extrabold text-white disabled:opacity-50 cursor-pointer">
                {bulkSubmitting ? 'Issuing...' : `Issue ${bulkRows.length} Voucher(s)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
