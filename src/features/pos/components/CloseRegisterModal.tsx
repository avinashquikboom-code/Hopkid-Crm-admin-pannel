import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RiArrowDownSLine,
  RiBankLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
} from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { posApi } from '@/features/pos/api';

const DENOMS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 2000] as const;

const emptyDenoms = (): Record<string, number> =>
  Object.fromEntries(DENOMS.map((d) => [String(d), 0]));

interface SummarySection {
  title: string;
  rows: Array<{ key: string; label: string; tone?: 'positive' | 'negative' }>;
}

const PAYMENT_SECTIONS: SummarySection[] = [
  {
    title: 'PAYMENT SUMMARY',
    rows: [
      { key: 'opening_cash', label: 'Opening Cash' },
      { key: 'added_cash', label: 'Added Cash', tone: 'positive' },
      { key: 'cash_payment', label: 'Cash Payment', tone: 'positive' },
      { key: 'card_payment', label: 'Card Payment' },
      { key: 'upi_payment', label: 'UPI Payment' },
      { key: 'ecommerce_payment', label: 'Ecommerce Payment' },
      { key: 'wallet_payment', label: 'Wallet Payment' },
    ],
  },
  {
    title: 'SALES RETURN',
    rows: [
      { key: 'sales_return', label: 'Total Sales Return', tone: 'negative' },
      { key: 'cash_refund', label: 'Cash Refund', tone: 'negative' },
      { key: 'bank_refund', label: 'Bank Refund', tone: 'negative' },
      { key: 'upi_refund', label: 'UPI Refund', tone: 'negative' },
      { key: 'store_credit_refund', label: 'Store Credit Refund', tone: 'negative' },
    ],
  },
  {
    title: 'LOYALTY & CREDIT',
    rows: [
      { key: 'points_redeemed', label: 'Points Redeemed' },
      { key: 'credit_note_redeemed', label: 'CN Redeemed' },
      { key: 'credit_note_given', label: 'CN Given' },
    ],
  },
  {
    title: 'PAY LATER',
    rows: [
      { key: 'pay_later', label: 'Pay Later' },
      { key: 'pay_later_received', label: 'PayLater Received', tone: 'positive' },
    ],
  },
  {
    title: 'OTHER',
    rows: [
      { key: 'expense', label: 'Expense', tone: 'negative' },
      { key: 'purchase_payment', label: 'Purchase Payment', tone: 'negative' },
      { key: 'withdrawal', label: 'Withdrawal', tone: 'negative' },
    ],
  },
];

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

interface BankOption {
  id: number;
  name: string;
  account_number?: string | null;
  ifsc?: string | null;
}

interface CloseRegisterModalProps {
  isOpen: boolean;
  registerId: number | null;
  onCancel: () => void;
  onClosed: () => void;
}

export const CloseRegisterModal: React.FC<CloseRegisterModalProps> = ({
  isOpen,
  registerId,
  onCancel,
  onClosed,
}) => {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registerInfo, setRegisterInfo] = useState<any>(null);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [currentTime, setCurrentTime] = useState(() => new Date().toISOString());

  // Form state
  const [denominations, setDenominations] = useState<Record<string, number>>(emptyDenoms);
  const [bankId, setBankId] = useState<string>('');
  const [bankDropdownOpen, setBankDropdownOpen] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [bankTransferAmount, setBankTransferAmount] = useState<string>('');
  const [physicalAmount, setPhysicalAmount] = useState<string>('');
  const [closingNote, setClosingNote] = useState<string>('');
  const [confirmClose, setConfirmClose] = useState(false);

  const [savingTemp, setSavingTemp] = useState(false);
  const [closing, setClosing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const bankDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (bankDropdownRef.current && !bankDropdownRef.current.contains(e.target as Node)) {
        setBankDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const loadSummary = useCallback(async (preserveDraftInputs = false) => {
    if (!isOpen || !registerId) return;
    setLoading(true);
    setError(null);
    setFormError(null);
    try {
      const res = await posApi.registerSummary(registerId);
      setRegisterInfo(res.register || null);
      setSummary(res.paymentSummary || {});
      setBanks(Array.isArray(res.banks) ? res.banks : []);
      setCurrentTime(new Date().toISOString());
      setHasLoaded(true);

      if (!preserveDraftInputs) {
        if (res.savedDraft) {
          const nextDenoms = emptyDenoms();
          for (const d of DENOMS) {
            nextDenoms[String(d)] = Number(res.savedDraft.denominations?.[String(d)] || 0);
          }
          setDenominations(nextDenoms);
          setBankId(res.savedDraft.bank_id ? String(res.savedDraft.bank_id) : '');
          setBankTransferAmount(res.savedDraft.bank_transfer_amount ? String(res.savedDraft.bank_transfer_amount) : '');
          setPhysicalAmount(
            res.savedDraft.physical_drawer_amount !== undefined && res.savedDraft.physical_drawer_amount !== null
              ? String(res.savedDraft.physical_drawer_amount)
              : ''
          );
          setClosingNote(res.savedDraft.closing_note || '');
        } else {
          setDenominations(emptyDenoms());
          setBankId('');
          setBankTransferAmount('');
          setPhysicalAmount('');
          setClosingNote('');
        }
        setConfirmClose(false);
      }
    } catch (err: any) {
      setHasLoaded(false);
      setError(err?.message || 'Unable to load register summary from backend.');
    } finally {
      setLoading(false);
    }
  }, [isOpen, registerId]);

  useEffect(() => {
    if (isOpen && registerId) {
      setBankDropdownOpen(false);
      setBankSearch('');
      loadSummary(false);
    }
  }, [isOpen, registerId, loadSummary]);

  const totalNoteCount = useMemo(
    () => DENOMS.reduce((sum, d) => sum + (Number(denominations[String(d)]) || 0), 0),
    [denominations]
  );

  const countedCash = useMemo(
    () => Math.round(DENOMS.reduce((sum, d) => sum + d * (Number(denominations[String(d)]) || 0), 0) * 100) / 100,
    [denominations]
  );

  const systemCash = Number(summary.system_cash || 0);
  const grossSales = Number(summary.gross_sales ?? summary.total_sales ?? 0);
  const salesReturn = Number(summary.sales_return || 0);
  const totalSales = Number(summary.net_sales ?? summary.total_sales ?? Math.max(0, grossSales - salesReturn));
  const parsedPhysical = physicalAmount.trim() === '' ? null : Number(physicalAmount);
  const activeCounted = parsedPhysical !== null && Number.isFinite(parsedPhysical) ? parsedPhysical : countedCash;
  const difference = Math.round((activeCounted - systemCash) * 100) / 100;

  const selectedBank = useMemo(
    () => banks.find((b) => String(b.id) === bankId) || null,
    [banks, bankId]
  );

  const filteredBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    if (!q) return banks;
    return banks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        String(b.account_number || '').toLowerCase().includes(q) ||
        String(b.ifsc || '').toLowerCase().includes(q)
    );
  }, [banks, bankSearch]);

  if (!isOpen) return null;

  const setDenomCount = (d: number, value: string) => {
    if (value === '') {
      setDenominations((prev) => ({ ...prev, [String(d)]: 0 }));
      return;
    }
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n) || n < 0) return;
    setDenominations((prev) => ({ ...prev, [String(d)]: Math.min(1_000_000, n) }));
  };

  const handleTemporaryClose = async () => {
    if (!registerId || savingTemp || closing) return;
    setFormError(null);
    const transferAmt = bankTransferAmount.trim() === '' ? 0 : Number(bankTransferAmount);
    if (!Number.isFinite(transferAmt) || transferAmt < 0) {
      setFormError('Bank transfer amount must be a valid non-negative number.');
      return;
    }
    setSavingTemp(true);
    try {
      await posApi.tempCloseRegister(registerId, {
        denominations,
        physical_drawer_amount: parsedPhysical !== null && Number.isFinite(parsedPhysical) ? parsedPhysical : countedCash,
        bank_id: bankId ? Number(bankId) : null,
        bank_transfer_amount: Math.round(transferAmt * 100) / 100,
        closing_note: closingNote.trim() || null,
      });
      showToast('Register progress saved temporarily. Session remains active.');
      onCancel();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save temporary close snapshot.');
    } finally {
      setSavingTemp(false);
    }
  };

  const handleCloseRegister = async () => {
    if (!registerId || closing || savingTemp) return;
    setFormError(null);

    if (physicalAmount.trim() === '' || parsedPhysical === null || !Number.isFinite(parsedPhysical) || parsedPhysical < 0) {
      setFormError('Physical drawer amount is required and must be a valid non-negative number.');
      return;
    }
    const transferAmt = bankTransferAmount.trim() === '' ? 0 : Number(bankTransferAmount);
    if (!Number.isFinite(transferAmt) || transferAmt < 0) {
      setFormError('Bank transfer amount must be a valid non-negative number.');
      return;
    }
    if (transferAmt > 0 && !bankId) {
      setFormError('Please select an active bank account for the bank transfer amount.');
      return;
    }
    if (!confirmClose) {
      setFormError('Please confirm register close before submitting.');
      return;
    }

    setClosing(true);
    try {
      await posApi.closeRegisterFull(registerId, {
        physical_drawer_amount: Math.round(parsedPhysical * 100) / 100,
        actual_cash: Math.round(parsedPhysical * 100) / 100,
        denominations,
        bank_id: bankId ? Number(bankId) : null,
        bank_transfer_amount: Math.round(transferAmt * 100) / 100,
        closing_note: closingNote.trim() || null,
        confirm_close: true,
      });
      showToast('Register closed successfully.');
      onClosed();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to close register. Your entered counts are preserved.');
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4 no-print">
      <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[90vh] sm:w-[92vw] sm:max-w-[1380px] sm:rounded-3xl">
        {/* Hopkid Green/Teal Gradient Header */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#057A70] via-[#2B8F7C] to-[#3C9F89] px-5 py-3.5 text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 items-center rounded-xl bg-white/95 px-2.5 shadow-sm shrink-0">
              <img src="/hopkid-wordmark.png" alt="Hopkid" className="h-6 w-auto object-contain" />
            </div>
            <div className="hidden md:block text-[11px] leading-tight text-white/90">
              <p className="font-bold">
                {registerInfo ? `${registerInfo.register_no} · ${registerInfo.branch_name}` : 'Register Session'}
              </p>
              <p className="text-white/80">
                Opened: {formatDateTime(registerInfo?.opened_at)}
                {registerInfo?.opened_at && (() => {
                  const mins = Math.max(0, Math.floor((Date.now() - new Date(registerInfo.opened_at).getTime()) / 60000));
                  return ` · ${Math.floor(mins / 60)}h ${mins % 60}m`;
                })()}
              </p>
            </div>
          </div>

          <div className="text-center sm:absolute sm:left-1/2 sm:-translate-x-1/2">
            <h2 className="text-lg font-extrabold tracking-tight text-white">Close Register</h2>
            <p className="text-[11px] font-medium text-white/85">
              Session Time: {formatDateTime(currentTime)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold text-white border border-white/30">
              <span className="h-2 w-2 rounded-full bg-emerald-300" />
              Active Register
            </span>
            <button
              type="button"
              disabled={loading || closing || savingTemp}
              onClick={() => loadSummary(true)}
              className="rounded-xl bg-white/15 p-1.5 text-white hover:bg-white/25 cursor-pointer disabled:opacity-40"
              title="Refresh summary"
            >
              <RiRefreshLine className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              disabled={closing || savingTemp}
              onClick={onCancel}
              className="rounded-xl bg-white/15 p-1.5 text-white hover:bg-white/25 cursor-pointer disabled:opacity-40"
              title="Close popup (keep register active)"
            >
              <RiCloseLine className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto bg-[#F4F6F8] p-3.5 sm:p-5 space-y-4 text-xs">
          {/* Error Banner */}
          {error && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 font-bold text-rose-700">
              <div className="flex items-center gap-2">
                <RiErrorWarningLine className="h-5 w-5 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => loadSummary(false)}
                className="rounded-xl bg-white border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 cursor-pointer hover:bg-rose-100"
              >
                Retry
              </button>
            </div>
          )}

          {/* Top Summary Cards: Gross Sales, Sales Return, Net Sales, Cash in Drawer, Counted, Difference */}
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-6">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-2xs">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">Gross Sales</p>
              {loading && !hasLoaded ? (
                <div className="mt-2 h-6 w-20 animate-pulse rounded-lg bg-[#E5E7EB]" />
              ) : error && !hasLoaded ? (
                <p className="mt-1.5 text-base font-extrabold text-[#9CA3AF]">—</p>
              ) : (
                <p className="mt-1 text-lg font-extrabold tabular-nums text-[#1F2937]">{formatCurrency(grossSales)}</p>
              )}
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-3 shadow-2xs">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#DB1215]">Sales Return</p>
              {loading && !hasLoaded ? (
                <div className="mt-2 h-6 w-20 animate-pulse rounded-lg bg-rose-100" />
              ) : error && !hasLoaded ? (
                <p className="mt-1.5 text-base font-extrabold text-[#9CA3AF]">—</p>
              ) : (
                <p className="mt-1 text-lg font-extrabold tabular-nums text-[#DB1215]">
                  {salesReturn > 0 ? `-${formatCurrency(salesReturn)}` : formatCurrency(0)}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#3C9F89]/30 bg-white p-3 shadow-2xs">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#057A70]">Net Sales</p>
              {loading && !hasLoaded ? (
                <div className="mt-2 h-6 w-20 animate-pulse rounded-lg bg-[#E5E7EB]" />
              ) : error && !hasLoaded ? (
                <p className="mt-1.5 text-base font-extrabold text-[#9CA3AF]">—</p>
              ) : (
                <p className="mt-1 text-lg font-extrabold tabular-nums text-[#057A70]">{formatCurrency(totalSales)}</p>
              )}
            </div>

            <div className="rounded-2xl border border-[#3C9F89]/35 bg-gradient-to-br from-[#EBF7F4] to-white p-3 shadow-2xs">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#057A70]">Cash in Drawer</p>
              {loading && !hasLoaded ? (
                <div className="mt-2 h-6 w-20 animate-pulse rounded-lg bg-[#D1EAE3]" />
              ) : error && !hasLoaded ? (
                <p className="mt-1.5 text-base font-extrabold text-[#9CA3AF]">—</p>
              ) : (
                <p className="mt-1 text-lg font-extrabold tabular-nums text-[#057A70]">{formatCurrency(systemCash)}</p>
              )}
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-2xs">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">Counted</p>
              <p className="mt-1 text-lg font-extrabold tabular-nums text-[#1F2937]">{formatCurrency(activeCounted)}</p>
            </div>

            <div className={`rounded-2xl border p-3 shadow-2xs ${
              !hasLoaded
                ? 'border-[#E5E7EB] bg-white'
                : difference === 0
                  ? 'border-[#3C9F89]/35 bg-[#EBF7F4]/70'
                  : difference > 0
                    ? 'border-blue-200 bg-blue-50/80'
                    : 'border-rose-200 bg-rose-50/80'
            }`}>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">Difference</p>
              {!hasLoaded ? (
                <p className="mt-1.5 text-base font-extrabold text-[#9CA3AF]">—</p>
              ) : (
                <p className={`mt-1 text-lg font-extrabold tabular-nums ${
                  difference === 0 ? 'text-[#057A70]' : difference > 0 ? 'text-blue-700' : 'text-[#DB1215]'
                }`}>
                  {difference > 0 ? '+' : ''}{formatCurrency(difference)}
                </p>
              )}
            </div>
          </div>

          {/* Three-Column Main Content */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12 items-start">
            {/* Left Column – Payment Summary */}
            <div className="lg:col-span-4 rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-2xs">
              <div className="border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 text-xs font-extrabold text-[#1F2937]">
                Payment &amp; Session Summary
              </div>

              {loading && !hasLoaded ? (
                <div className="p-4 space-y-2.5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="flex justify-between">
                      <div className="h-3.5 w-28 animate-pulse rounded bg-[#E5E7EB]" />
                      <div className="h-3.5 w-16 animate-pulse rounded bg-[#E5E7EB]" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-[#F1F5F9]">
                  {PAYMENT_SECTIONS.map((sec) => (
                    <div key={sec.title} className="px-4 py-2.5 space-y-1.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#057A70]">
                        {sec.title}
                      </p>
                      {sec.rows.map((row) => {
                        const hasVal = hasLoaded && !error;
                        const val = Number(summary[row.key] || 0);
                        return (
                          <div key={row.key} className="flex items-center justify-between">
                            <span className="text-[#4B5563] font-medium">{row.label}</span>
                            <span className={`tabular-nums ${
                              !hasVal
                                ? 'text-[#9CA3AF]'
                                : row.tone === 'negative' && val > 0
                                  ? 'font-bold text-[#DB1215]'
                                  : row.tone === 'positive' && val > 0
                                    ? 'font-bold text-[#057A70]'
                                    : 'font-semibold text-[#1F2937]'
                            }`}>
                              {hasVal ? formatCurrency(val) : '—'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-[#3C9F89]/30 bg-gradient-to-r from-[#EBF7F4] to-[#DFF3ED] px-4 py-2.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#545454]">
                  <span>Gross Sales</span>
                  <span className="tabular-nums">{hasLoaded && !error ? formatCurrency(grossSales) : '—'}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold text-[#DB1215]">
                  <span>Sales Return</span>
                  <span className="tabular-nums">
                    {hasLoaded && !error ? (salesReturn > 0 ? `-${formatCurrency(salesReturn)}` : formatCurrency(0)) : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#3C9F89]/25 pt-1">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-[#057A70]">Net Sales</span>
                  <span className="text-base font-extrabold tabular-nums text-[#057A70]">
                    {hasLoaded && !error ? formatCurrency(totalSales) : '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Middle Column – Cash Denominations */}
            <div className="lg:col-span-4 rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-2xs flex flex-col">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5">
                <span className="text-xs font-extrabold text-[#1F2937]">Cash Denominations</span>
                <button
                  type="button"
                  onClick={() => {
                    setPhysicalAmount(String(countedCash));
                    if (formError) setFormError(null);
                  }}
                  className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[10px] font-extrabold text-[#057A70] hover:bg-[#3C9F89] hover:text-white transition-colors cursor-pointer"
                >
                  Apply to Physical
                </button>
              </div>

              <div className="grid grid-cols-12 border-b border-[#F1F5F9] bg-[#F9FAFB] px-4 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                <span className="col-span-3">Currency</span>
                <span className="col-span-5 text-center">Notes / Coins</span>
                <span className="col-span-4 text-right">Amount</span>
              </div>

              <div className="divide-y divide-[#F1F5F9]">
                {DENOMS.map((d) => {
                  const cnt = Number(denominations[String(d)] || 0);
                  const lineTotal = d * cnt;
                  return (
                    <div key={d} className="grid grid-cols-12 items-center gap-2 px-4 py-2">
                      <span className="col-span-3 font-extrabold text-[#1F2937]">₹{d}</span>
                      <div className="col-span-5 flex items-center justify-center gap-1.5">
                        <span className="text-[#9CA3AF]">×</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={cnt === 0 ? '' : cnt}
                          placeholder="0"
                          onChange={(e) => setDenomCount(d, e.target.value)}
                          className="w-20 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1 text-center font-bold tabular-nums outline-none focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
                        />
                      </div>
                      <span className="col-span-4 text-right font-bold tabular-nums text-[#1F2937]">
                        {formatCurrency(lineTotal)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-[#3C9F89]/30 bg-gradient-to-r from-[#EBF7F4] to-[#DFF3ED] px-4 py-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#057A70]/85">
                  <span>Total Notes / Coins</span>
                  <span className="tabular-nums">{totalNoteCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-[#057A70]">Denomination Total</span>
                  <span className="text-base font-extrabold tabular-nums text-[#057A70]">{formatCurrency(countedCash)}</span>
                </div>
              </div>
            </div>

            {/* Right Column – Closing Details */}
            <div className="md:col-span-2 lg:col-span-4 rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-2xs">
              <div className="flex items-center gap-1.5 border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 text-xs font-extrabold text-[#1F2937]">
                <RiBankLine className="h-4 w-4 text-[#3C9F89]" />
                Closing Details
              </div>

              <div className="p-4 space-y-3">
                {hasLoaded && totalNoteCount === 0 && physicalAmount.trim() === '' && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800">
                    <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>Physical cash not counted yet. Enter denomination counts or the physical drawer amount to reconcile accurately.</span>
                  </div>
                )}

                {/* Searchable Bank Account Dropdown */}
                <div ref={bankDropdownRef} className="relative">
                  <label className="mb-1 block font-bold text-[#4B5563]">Bank Account</label>
                  <button
                    type="button"
                    onClick={() => setBankDropdownOpen((o) => !o)}
                    className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-left font-semibold text-[#1F2937] hover:border-[#3C9F89] cursor-pointer"
                  >
                    <span className={selectedBank ? 'truncate' : 'text-[#9CA3AF]'}>
                      {selectedBank
                        ? `${selectedBank.name}${selectedBank.account_number ? ` · ${selectedBank.account_number}` : ''}`
                        : 'Select active bank account'}
                    </span>
                    <RiArrowDownSLine className="h-4 w-4 shrink-0 text-[#6B7280]" />
                  </button>

                  {bankDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1 rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-xl">
                      <div className="relative mb-1.5">
                        <RiSearchLine className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                        <input
                          type="text"
                          value={bankSearch}
                          onChange={(e) => setBankSearch(e.target.value)}
                          placeholder="Search bank name or account..."
                          autoFocus
                          className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] py-1.5 pl-8 pr-2.5 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                        />
                      </div>
                      <div className="max-h-44 overflow-y-auto space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setBankId('');
                            setBankDropdownOpen(false);
                          }}
                          className="w-full rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                        >
                          — None —
                        </button>
                        {filteredBanks.length === 0 ? (
                          <p className="px-2.5 py-2 text-[11px] text-[#9CA3AF]">No active bank accounts found</p>
                        ) : (
                          filteredBanks.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setBankId(String(b.id));
                                setBankDropdownOpen(false);
                                if (formError) setFormError(null);
                              }}
                              className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs cursor-pointer ${
                                String(b.id) === bankId ? 'bg-[#EBF7F4] font-extrabold text-[#057A70]' : 'hover:bg-[#F3F4F6] text-[#1F2937]'
                              }`}
                            >
                              <p className="font-bold truncate">{b.name}</p>
                              {(b.account_number || b.ifsc) && (
                                <p className="text-[10px] text-[#6B7280]">
                                  {[b.account_number, b.ifsc].filter(Boolean).join(' · ')}
                                </p>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Bank Transfer */}
                <div>
                  <label className="mb-1 block font-bold text-[#4B5563]">Bank Transfer (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={bankTransferAmount}
                    onChange={(e) => {
                      setBankTransferAmount(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-bold tabular-nums outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                </div>

                {/* Cash Flow */}
                <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">Cash In</p>
                    <p className="mt-0.5 font-extrabold tabular-nums text-[#057A70]">
                      {hasLoaded && !error ? formatCurrency(Number(summary.added_cash || 0)) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">Cash Out</p>
                    <p className="mt-0.5 font-extrabold tabular-nums text-[#DB1215]">
                      {hasLoaded && !error ? formatCurrency(Number(summary.withdrawal || 0)) : '—'}
                    </p>
                  </div>
                </div>

                {/* System Calculated */}
                <div className="flex items-center justify-between rounded-xl border border-[#3C9F89]/35 bg-[#EBF7F4]/70 px-3.5 py-2.5">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#057A70]">System Calculated</p>
                    <p className="text-[11px] font-semibold text-[#057A70]/85">Total Cash Left in Drawer</p>
                  </div>
                  <span className="text-base font-extrabold tabular-nums text-[#057A70]">
                    {hasLoaded && !error ? formatCurrency(systemCash) : '—'}
                  </span>
                </div>

                {/* Physical Drawer */}
                <div>
                  <label className="mb-1 block font-extrabold text-[#1F2937]">
                    Physical Drawer (₹) <span className="text-[#DB1215]">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={physicalAmount}
                    onChange={(e) => {
                      setPhysicalAmount(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Enter actual physical cash"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5 text-sm font-extrabold tabular-nums text-[#1F2937] outline-none focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
                  />
                </div>

                {/* Closing Note */}
                <div>
                  <label className="mb-1 block font-bold text-[#4B5563]">Closing Note</label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={closingNote}
                    onChange={(e) => setClosingNote(e.target.value)}
                    placeholder="Add closing remarks (optional)..."
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                </div>

                {/* Confirmation Checkbox */}
                <label className="flex items-start gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={confirmClose}
                    onChange={(e) => {
                      setConfirmClose(e.target.checked);
                      if (formError) setFormError(null);
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#3C9F89]"
                  />
                  <span className="font-bold text-[#1F2937]">Confirm register close</span>
                </label>

                {formError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-bold text-rose-700">
                    {formError}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E5E7EB] bg-white px-5 py-3.5 shrink-0">
          <button
            type="button"
            disabled={closing || savingTemp}
            onClick={onCancel}
            className="rounded-xl border border-[#E5E7EB] bg-white px-5 py-2.5 text-xs font-extrabold text-[#4B5563] hover:bg-[#F3F4F6] cursor-pointer disabled:opacity-40"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={loading || closing || savingTemp || !registerId || !hasLoaded}
              onClick={handleTemporaryClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-[#EBF7F4] px-5 py-2.5 text-xs font-extrabold text-[#057A70] hover:bg-[#DDF2EC] cursor-pointer disabled:opacity-50"
            >
              <RiSaveLine className="h-4 w-4" />
              {savingTemp ? 'Saving...' : 'Temporary Close'}
            </button>

            <button
              type="button"
              disabled={loading || closing || savingTemp || !registerId || !hasLoaded}
              onClick={handleCloseRegister}
              className="rounded-xl bg-[#DB1215] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-rose-700 cursor-pointer disabled:opacity-50"
            >
              {closing ? 'Closing...' : 'Close Register'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
