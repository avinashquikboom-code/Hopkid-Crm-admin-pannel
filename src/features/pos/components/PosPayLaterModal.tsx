import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RiCloseLine,
  RiInformationLine,
  RiTimeLine,
  RiUserLine,
} from '@remixicon/react';
import { contactsApi } from '@/features/contacts/api';
import { formatCurrency } from '@/shared/lib/format';
import { CustomerAutocomplete } from './CustomerAutocomplete';

export interface PayLaterSubmitPayload {
  customer: any | null;
  customerName: string;
  customerMobile: string;
  dueDate: string;
  dueNotes: string;
  paidNow: number;
  paidMode: 'CASH' | 'UPI' | 'CARD';
  idempotencyKey: string;
}

interface PosPayLaterModalProps {
  open: boolean;
  onClose: () => void;
  billAmount: number;
  initialCustomer: any | null;
  initialMobile: string;
  submitting?: boolean;
  onAddNewCustomer: (prefill: { name?: string; mobile?: string }) => void;
  onConfirm: (payload: PayLaterSubmitPayload) => Promise<void> | void;
}

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

function defaultDueDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

function normalizeMobile(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(2, 12);
  return digits.slice(0, 10);
}

function makeIdempotencyKey(): string {
  return `pay-later-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const PosPayLaterModal: React.FC<PosPayLaterModalProps> = ({
  open,
  onClose,
  billAmount,
  initialCustomer,
  initialMobile,
  submitting = false,
  onAddNewCustomer,
  onConfirm,
}) => {
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(initialCustomer);
  const [customerSearch, setCustomerSearch] = useState('');
  const [mobile, setMobile] = useState('');
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [dueNotes, setDueNotes] = useState('');
  const [paidNowInput, setPaidNowInput] = useState('0');
  const [paidMode, setPaidMode] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);
  const [existingDue, setExistingDue] = useState<number>(0);

  const submittingRef = useRef(false);
  const safeBillAmount = useMemo(() => Math.max(0, round2(billAmount)), [billAmount]);

  // Reset form state whenever modal opens; sync if parent creates/selects a new customer while open.
  useEffect(() => {
    if (!open) return;
    submittingRef.current = false;
    setSelectedCustomer(initialCustomer);
    setCustomerSearch(initialCustomer?.name || '');
    setMobile(normalizeMobile(initialCustomer?.mobile || initialMobile || ''));
    setDueDate(defaultDueDate());
    setDueNotes('');
    setPaidNowInput('0');
    setPaidMode('CASH');
    setError(null);
    setIdempotencyKey(makeIdempotencyKey());
    setExistingDue(Number(initialCustomer?.due_payment || 0));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep synced when a new customer is added via the existing Add Customer popup while Pay Later is open.
  useEffect(() => {
    if (!open) return;
    if (initialCustomer?.id && Number(initialCustomer.id) !== Number(selectedCustomer?.id)) {
      setSelectedCustomer(initialCustomer);
      setCustomerSearch(initialCustomer.name || '');
      setMobile(normalizeMobile(initialCustomer.mobile || ''));
      setExistingDue(Number(initialCustomer.due_payment || 0));
      setError(null);
    }
  }, [open, initialCustomer]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch latest outstanding balance for the selected customer.
  useEffect(() => {
    if (!open || !selectedCustomer?.id) {
      if (!selectedCustomer?.id) setExistingDue(0);
      return;
    }
    let cancelled = false;
    contactsApi
      .customerHistory(Number(selectedCustomer.id))
      .then((res: any) => {
        if (cancelled) return;
        const summary = (res?.item ?? res?.customer) as Record<string, any> | undefined;
        if (summary && typeof summary.due_payment === 'number') {
          setExistingDue(summary.due_payment);
        }
      })
      .catch(() => {
        // Fallback to cached due_payment on customer object
      });
    return () => {
      cancelled = true;
    };
  }, [open, selectedCustomer?.id]);

  // Body scroll lock & Escape key handler
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, submitting]);

  const paidNow = useMemo(() => {
    const parsed = parseFloat(paidNowInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.min(safeBillAmount, round2(parsed));
  }, [paidNowInput, safeBillAmount]);

  const dueAmount = useMemo(
    () => Math.max(0, round2(safeBillAmount - paidNow)),
    [safeBillAmount, paidNow],
  );

  const customerType = useMemo(() => {
    if (!selectedCustomer) return 'Regular';
    return (
      selectedCustomer.customer_type ||
      selectedCustomer.type ||
      selectedCustomer.membership_tier ||
      'Regular'
    );
  }, [selectedCustomer]);

  if (!open) return null;

  const handlePaidNowChange = (raw: string) => {
    if (raw === '' || /^\d*(\.\d{0,2})?$/.test(raw)) {
      const n = parseFloat(raw);
      if (raw !== '' && Number.isFinite(n) && n > safeBillAmount) {
        setPaidNowInput(String(safeBillAmount.toFixed(2)));
      } else {
        setPaidNowInput(raw);
      }
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;

    const cleanName = (selectedCustomer?.name || customerSearch).trim();
    const cleanMobile = normalizeMobile(mobile || selectedCustomer?.mobile || '');

    if (safeBillAmount <= 0) {
      setError('Bill amount must be greater than ₹0.00.');
      return;
    }
    if (!cleanName) {
      setError('Please select or enter a customer name.');
      return;
    }
    if (cleanMobile.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      setError('Please select a valid due date.');
      return;
    }
    const rawPaid = paidNowInput === '' ? 0 : parseFloat(paidNowInput);
    if (!Number.isFinite(rawPaid) || rawPaid < 0) {
      setError('Paid Now amount cannot be negative.');
      return;
    }
    if (rawPaid > safeBillAmount) {
      setError(`Paid Now cannot exceed the bill amount (${formatCurrency(safeBillAmount)}).`);
      return;
    }
    if (dueAmount <= 0) {
      setError('Due amount is ₹0.00. Use Cash, UPI, or Card checkout for fully paid bills.');
      return;
    }

    setError(null);
    submittingRef.current = true;
    try {
      await onConfirm({
        customer: selectedCustomer,
        customerName: cleanName,
        customerMobile: cleanMobile,
        dueDate,
        dueNotes: dueNotes.trim().slice(0, 250),
        paidNow,
        paidMode,
        idempotencyKey,
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to save Pay Later bill.');
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Pay Later (Due)"
      onClick={() => !submitting && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:h-auto sm:max-h-[90dvh] sm:w-[94vw] sm:max-w-[1150px] sm:rounded-2xl sm:border sm:border-[#E5E7EB] sm:pt-0 sm:pb-0"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
              <RiTimeLine className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-extrabold text-[#1F2937] sm:text-lg">
                Pay Later (Due)
              </h2>
              <p className="truncate text-xs font-medium text-[#6B7280]">
                Save this bill and collect payment from the customer later.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close Pay Later modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#1F2937] disabled:opacity-40 cursor-pointer"
          >
            <RiCloseLine className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-6 sm:py-5 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {/* 3 Bill Summary Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Bill Amount */}
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">
                Bill Amount
              </p>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#1F2937]">
                {formatCurrency(safeBillAmount)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#6B7280]">
                Original payable bill total
              </p>
            </div>

            {/* Paid Now */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pay-later-paid-now"
                  className="text-[11px] font-bold uppercase tracking-wide text-[#6B7280]"
                >
                  Paid Now
                </label>
                {paidNow > 0 && (
                  <div className="flex items-center gap-1">
                    {(['CASH', 'UPI', 'CARD'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaidMode(m)}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                          paidMode === m
                            ? 'bg-[#3C9F89] text-white'
                            : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base font-extrabold text-[#6B7280]">
                  ₹
                </span>
                <input
                  id="pay-later-paid-now"
                  type="text"
                  inputMode="decimal"
                  value={paidNowInput}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => handlePaidNowChange(e.target.value)}
                  placeholder="0.00"
                  className="min-h-[42px] w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] pl-8 pr-3 text-lg font-extrabold tabular-nums text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
                />
              </div>
              <p className="mt-1 text-[11px] font-medium text-[#6B7280]">
                Optional partial payment received now
              </p>
            </div>

            {/* Due Amount (Pay Later) */}
            <div className="rounded-xl border border-[#3C9F89]/35 bg-[#EBF7F4] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#3C9F89]">
                Due Amount (Pay Later)
              </p>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#3C9F89]">
                {formatCurrency(dueAmount)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#278B77]">
                {paidNow > 0 ? 'Partial balance to collect later' : 'Full amount saved as due'}
              </p>
            </div>
          </div>

          {/* Customer Details Section */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RiUserLine className="h-4 w-4 text-[#3C9F89]" />
                <h3 className="text-sm font-extrabold text-[#1F2937]">Customer Details</h3>
              </div>
              {selectedCustomer && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[#3C9F89]">
                    Existing Outstanding: <strong className="tabular-nums">{formatCurrency(existingDue)}</strong>
                  </span>
                  <span className="rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[#374151]">
                    After This Bill: <strong className="tabular-nums">{formatCurrency(round2(existingDue + dueAmount))}</strong>
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-4">
              {/* Customer Name* */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#374151]">
                  Customer Name <span className="text-rose-500">*</span>
                </label>
                <CustomerAutocomplete
                  value={customerSearch}
                  onChange={(val) => {
                    setCustomerSearch(val);
                    if (!val.trim()) {
                      setSelectedCustomer(null);
                      setMobile('');
                      setExistingDue(0);
                    }
                    setError(null);
                  }}
                  onSelect={(cust) => {
                    setSelectedCustomer(cust);
                    setCustomerSearch(cust.name || '');
                    setMobile(normalizeMobile(cust.mobile || ''));
                    setExistingDue(Number(cust.due_payment || 0));
                    setError(null);
                  }}
                  onAddNew={onAddNewCustomer}
                  selectedCustomer={selectedCustomer}
                  placeholder="Search name or mobile..."
                />
              </div>

              {/* Mobile Number* */}
              <div className="space-y-1">
                <label htmlFor="pay-later-mobile" className="block text-xs font-bold text-[#374151]">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <div className="flex min-h-[40px] overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] focus-within:border-[#3C9F89] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#3C9F89]/20">
                  <span className="flex shrink-0 items-center border-r border-[#E5E7EB] bg-[#F3F4F6] px-2.5 text-xs font-bold text-[#4B5563]">
                    +91
                  </span>
                  <input
                    id="pay-later-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => {
                      setMobile(normalizeMobile(e.target.value));
                      setError(null);
                    }}
                    placeholder="10-digit mobile"
                    className="w-full min-w-0 bg-transparent px-3 py-2 text-xs font-bold tabular-nums text-[#1F2937] focus:outline-none"
                  />
                </div>
              </div>

              {/* Customer Type */}
              <div className="space-y-1">
                <label htmlFor="pay-later-type" className="block text-xs font-bold text-[#374151]">
                  Customer Type
                </label>
                <input
                  id="pay-later-type"
                  type="text"
                  readOnly
                  value={customerType}
                  className="min-h-[40px] w-full rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] px-3 py-2 text-xs font-bold text-[#374151] focus:outline-none"
                />
              </div>

              {/* Due Date* */}
              <div className="space-y-1">
                <label htmlFor="pay-later-due-date" className="block text-xs font-bold text-[#374151]">
                  Due Date <span className="text-rose-500">*</span>
                </label>
                <input
                  id="pay-later-due-date"
                  type="date"
                  required
                  value={dueDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => {
                    setDueDate(e.target.value);
                    setError(null);
                  }}
                  className="min-h-[40px] w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs font-bold text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
                />
              </div>
            </div>
          </div>

          {/* Due Notes */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="pay-later-notes" className="text-xs font-bold text-[#374151]">
                Due Notes (Optional)
              </label>
              <span className="text-[11px] font-semibold tabular-nums text-[#6B7280]">
                {dueNotes.length}/250
              </span>
            </div>
            <textarea
              id="pay-later-notes"
              rows={3}
              maxLength={250}
              value={dueNotes}
              onChange={(e) => setDueNotes(e.target.value.slice(0, 250))}
              placeholder="Enter payment due notes..."
              className="w-full resize-none rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-xs font-medium text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
            />
          </div>

          {/* Pay Later Terms Info Panel */}
          <div className="rounded-xl border border-[#3C9F89]/25 bg-[#EBF7F4] p-4">
            <div className="flex items-start gap-2.5">
              <RiInformationLine className="mt-0.5 h-4 w-4 shrink-0 text-[#3C9F89]" />
              <div className="space-y-1 text-xs text-[#1F2937]">
                <p className="font-extrabold text-[#3C9F89]">Pay Later Terms</p>
                <ul className="list-disc space-y-0.5 pl-4 font-medium text-[#374151]">
                  <li>This bill will be saved as a Due / Pay Later bill.</li>
                  <li>You can receive the payment later from the Orders / Due Bills section.</li>
                  <li>The due amount for this customer will be updated automatically.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5 sm:px-6 sm:py-3.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl border border-[#D1D5DB] bg-white px-5 py-2.5 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6] disabled:opacity-40 sm:min-h-[40px] sm:w-auto cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || safeBillAmount <= 0}
            className="min-h-[44px] w-full rounded-xl bg-[#3C9F89] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#278B77] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 disabled:opacity-50 disabled:cursor-not-allowed sm:min-h-[40px] sm:w-auto cursor-pointer"
          >
            {submitting ? 'Saving...' : 'Save Pay Later'}
          </button>
        </div>
      </form>
    </div>
  );
};
