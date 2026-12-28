import React, { useEffect, useState } from 'react';
import { RiCloseLine, RiLoader4Line } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { formatCurrency } from '@/shared/lib/format';

interface PosRedeemLoyaltyModalProps {
  open: boolean;
  onClose: () => void;
  customer: any | null;
  billAmountBeforeLoyalty: number;
  initialRedeemedPoints: number;
  onSave: (points: number, discountValue: number) => void;
}

export const PosRedeemLoyaltyModal: React.FC<PosRedeemLoyaltyModalProps> = ({
  open,
  onClose,
  customer,
  billAmountBeforeLoyalty,
  initialRedeemedPoints,
  onSave,
}) => {
  const [pointValue, setPointValue] = useState(1);
  const [ruleLabel, setRuleLabel] = useState('1 point = ₹1.00');
  const [inputPoints, setInputPoints] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const availablePoints = Math.max(0, Math.floor(Number(customer?.loyalty_points ?? 0)));
  const maxByBill = pointValue > 0 ? Math.max(0, Math.floor(billAmountBeforeLoyalty / pointValue)) : 0;
  const maxRedeemable = Math.min(availablePoints, maxByBill);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSaving(false);
    setInputPoints(initialRedeemedPoints > 0 ? String(initialRedeemedPoints) : '');

    // Load active loyalty rule from backend masters if configured
    apiRequest<{ items?: any[]; data?: any[] }>('/masters/loyalty-rules?limit=20')
      .then((res) => {
        const rules = res?.items || res?.data || [];
        const tier = String(customer?.membership_tier || '').toLowerCase();
        const match =
          rules.find((r: any) => String(r?.data?.tier_name || r?.tier_name || '').toLowerCase() === tier) ||
          rules[0];
        const configured = Number(match?.data?.rupees_per_point ?? match?.rupees_per_point ?? match?.data?.redemption_value ?? 0);
        if (Number.isFinite(configured) && configured > 0) {
          setPointValue(configured);
          const ptsFor500 = Math.round(500 / configured);
          setRuleLabel(`${ptsFor500} points = ₹500.00 discount (1 point = ₹${configured.toFixed(2)})`);
        } else {
          setPointValue(1);
          setRuleLabel('1 point = ₹1.00');
        }
      })
      .catch(() => {
        setPointValue(1);
        setRuleLabel('1 point = ₹1.00');
      });
  }, [open, customer?.id, customer?.membership_tier, initialRedeemedPoints]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, saving, onClose]);

  if (!open) return null;

  const trimmed = inputPoints.trim();
  const parsed = trimmed === '' ? 0 : Number(trimmed);
  const isValidInt = Number.isInteger(parsed) && parsed >= 0;
  const discountAmount = isValidInt ? Number((parsed * pointValue).toFixed(2)) : 0;

  let inlineValidation: string | null = null;
  if (trimmed !== '') {
    if (!isValidInt) {
      inlineValidation = 'Enter a valid whole number of loyalty points.';
    } else if (parsed > availablePoints) {
      inlineValidation = `Customer only has ${availablePoints} available loyalty points.`;
    } else if (parsed > maxByBill) {
      inlineValidation = `Maximum redeemable points for this bill is ${maxByBill}.`;
    }
  }

  const isSaveDisabled = saving || !customer?.id || !isValidInt || parsed > maxRedeemable;

  const handleSave = () => {
    if (saving) return;
    if (!customer?.id) {
      setError('Select a registered customer first to redeem loyalty points.');
      return;
    }
    if (!isValidInt) {
      setError('Enter a valid whole number of loyalty points.');
      return;
    }
    if (parsed > availablePoints) {
      setError(`Customer only has ${availablePoints} available loyalty points.`);
      return;
    }
    if (parsed > maxByBill) {
      setError(`Maximum redeemable points for this bill is ${maxByBill}.`);
      return;
    }
    setSaving(true);
    try {
      onSave(parsed, discountAmount);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[1px] sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="redeem-loyalty-title"
      onClick={() => !saving && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-[calc(100vw-24px)] max-h-[90dvh] flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xl md:w-[90vw] md:max-w-[520px] sm:max-w-[calc(100vw-32px)]"
      >
        {/* Compact Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 py-3.5">
          <h2
            id="redeem-loyalty-title"
            className="truncate text-[15px] font-extrabold text-[#3C9F89]"
          >
            Redeem Loyalty
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close Redeem Loyalty"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#1F2937] disabled:opacity-50"
          >
            <RiCloseLine className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 py-4">
          <div className="space-y-4 text-xs">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            {/* 1. Available Points */}
            <div>
              <label
                htmlFor="redeem-available-points"
                className="mb-1.5 block text-xs font-semibold text-[#374151]"
              >
                Available Points
              </label>
              <input
                id="redeem-available-points"
                type="text"
                readOnly
                value={String(availablePoints)}
                className="h-10 w-full cursor-not-allowed rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-sm font-bold text-[#1F2937] tabular-nums"
              />
            </div>

            {/* 2. Loyalty Conversion Information */}
            <div className="space-y-1 rounded-lg border border-[#3C9F89]/25 bg-[#F0F8F5] px-3.5 py-2.5 text-[12px] text-[#1F2937]">
              <p className="font-semibold text-[#057A70] tabular-nums">{ruleLabel}</p>
              <p className="text-[11px] font-medium text-[#4B5563] tabular-nums">
                Bill Remaining:{' '}
                <strong className="font-bold text-[#1F2937]">
                  {formatCurrency(billAmountBeforeLoyalty)}
                </strong>
                <span className="mx-1.5 text-[#9CA3AF]">•</span>
                Max Redeemable:{' '}
                <strong className="font-bold text-[#057A70]">{maxRedeemable} pts</strong>
              </p>
            </div>

            {/* 3. Redeemed Points */}
            <div>
              <label
                htmlFor="redeem-points-input"
                className="mb-1.5 block text-xs font-semibold text-[#374151]"
              >
                Redeemed Points
              </label>
              <input
                id="redeem-points-input"
                type="number"
                inputMode="numeric"
                min={0}
                max={maxRedeemable}
                step={1}
                value={inputPoints}
                onChange={(e) => {
                  setError(null);
                  setInputPoints(e.target.value);
                }}
                placeholder={`Enter points (0 – ${maxRedeemable})`}
                aria-invalid={Boolean(inlineValidation)}
                aria-describedby={inlineValidation ? 'redeem-points-error' : 'redeem-discount-preview'}
                className={`h-10 w-full rounded-lg border bg-white px-3 text-sm font-bold text-[#1F2937] tabular-nums outline-none transition ${
                  inlineValidation
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                    : 'border-[#D1D5DB] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15'
                }`}
              />
              {inlineValidation ? (
                <p
                  id="redeem-points-error"
                  className="mt-1.5 text-[11px] font-semibold text-rose-600"
                >
                  {inlineValidation}
                </p>
              ) : (
                <p
                  id="redeem-discount-preview"
                  className="mt-1.5 text-[11px] font-medium text-[#6B7280]"
                >
                  Discount Preview:{' '}
                  <strong className="font-bold text-[#3C9F89] tabular-nums">
                    {formatCurrency(discountAmount)}
                  </strong>
                </p>
              )}
            </div>

            {/* 4. Save Button */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={isSaveDisabled}
                onClick={handleSave}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3C9F89] px-6 text-xs font-bold text-white transition hover:bg-[#318572] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[96px]"
              >
                {saving && <RiLoader4Line className="h-4 w-4 animate-spin" />}
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
