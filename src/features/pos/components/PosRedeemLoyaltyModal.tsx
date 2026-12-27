import React, { useEffect, useState } from 'react';
import { RiCoinLine, RiInformationLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { formatCurrency } from '@/shared/lib/format';
import { POSActionModal } from './POSActionModal';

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

  const availablePoints = Math.max(0, Math.floor(Number(customer?.loyalty_points ?? 0)));
  const maxByBill = pointValue > 0 ? Math.max(0, Math.floor(billAmountBeforeLoyalty / pointValue)) : 0;
  const maxRedeemable = Math.min(availablePoints, maxByBill);

  useEffect(() => {
    if (!open) return;
    setError(null);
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
          setRuleLabel(`1 point = ₹${configured.toFixed(2)} (${Math.round(500 / configured)} points = ₹500.00)`);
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

  const parsed = inputPoints.trim() === '' ? 0 : Number(inputPoints);
  const isValidInt = Number.isInteger(parsed) && parsed >= 0;
  const discountAmount = isValidInt ? Number((parsed * pointValue).toFixed(2)) : 0;

  const handleSave = () => {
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
    onSave(parsed, discountAmount);
    onClose();
  };

  return (
    <POSActionModal
      open={open}
      onClose={onClose}
      title="Redeem Loyalty"
      subtitle={customer?.name ? `Customer: ${customer.name}` : 'Select a customer to redeem points'}
      icon={RiCoinLine}
      error={error}
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex items-center justify-between sm:justify-start gap-2 text-xs font-bold text-[#374151]">
            <span>Loyalty Discount:</span>
            <span className="text-sm font-extrabold text-[#3C9F89] tabular-nums">
              {formatCurrency(discountAmount)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 sm:h-9 rounded-xl border border-[#E5E7EB] bg-white px-5 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!customer?.id || parsed > maxRedeemable || !isValidInt}
              onClick={handleSave}
              className="min-h-[44px] sm:min-h-0 sm:h-9 rounded-xl bg-[#3C9F89] px-6 text-xs font-extrabold text-white hover:bg-[#318572] disabled:opacity-50 cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      }
    >
      <div className="mx-auto w-full max-w-xl space-y-4 sm:space-y-5 p-4 sm:p-6 text-xs">
        {/* Available Points */}
        <div>
          <label className="mb-1.5 block font-bold text-[#374151]">Available Points</label>
          <input
            type="text"
            readOnly
            value={String(availablePoints)}
            className="min-h-[44px] sm:min-h-0 sm:h-10 w-full cursor-not-allowed rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 text-sm font-extrabold text-[#057A70] tabular-nums"
          />
        </div>

        {/* Conversion Info */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#3C9F89]/25 bg-[#F0F8F5] p-3.5 text-[#057A70]">
          <RiInformationLine className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-bold">Loyalty Conversion Rule</p>
            <p>{ruleLabel}</p>
          </div>
        </div>

        {/* Bill-based Limit Info */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
            <p className="text-[10px] font-bold uppercase text-[#64748B]">Bill Remaining</p>
            <p className="mt-1 text-lg font-extrabold text-[#1F2937] tabular-nums">
              {formatCurrency(billAmountBeforeLoyalty)}
            </p>
          </div>
          <div className="rounded-xl border border-[#3C9F89]/30 bg-[#EAF6F2] p-3.5">
            <p className="text-[10px] font-bold uppercase text-[#057A70]">Max Redeemable Points</p>
            <p className="mt-1 text-lg font-extrabold text-[#057A70] tabular-nums">{maxRedeemable} pts</p>
          </div>
        </div>

        {/* Redeemed Points Input */}
        <div>
          <label className="mb-1.5 block font-bold text-[#374151]">Redeemed Points *</label>
          <input
            type="number"
            min={0}
            max={maxRedeemable}
            step={1}
            value={inputPoints}
            onChange={(e) => {
              setError(null);
              setInputPoints(e.target.value);
            }}
            placeholder={`Enter points (0 – ${maxRedeemable})`}
            className="min-h-[44px] sm:min-h-0 sm:h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-sm font-extrabold text-[#1F2937] tabular-nums outline-none focus:border-[#3C9F89]"
          />
          <p className="mt-1.5 text-[11px] font-semibold text-[#64748B]">
            Discount Preview:{' '}
            <strong className="text-[#3C9F89] tabular-nums">{formatCurrency(discountAmount)}</strong>
          </p>
        </div>
      </div>
    </POSActionModal>
  );
};
