import React, { useEffect, useRef, useState } from 'react';
import { RiDeleteBin6Line, RiGiftLine, RiQrScan2Line, RiRefreshLine } from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '../api';
import { POSActionModal } from './POSActionModal';

interface AppliedVoucherRow {
  code: string;
  value: number;
  usedOnBill: number;
  lapses: number;
  checked: boolean;
}

interface PosGiftVoucherModalProps {
  open: boolean;
  onClose: () => void;
  billAmountBeforeVoucher: number;
  initialCode?: string;
  initialAmount?: number;
  onApply: (code: string, discountAmount: number) => void;
}

export const PosGiftVoucherModal: React.FC<PosGiftVoucherModalProps> = ({
  open,
  onClose,
  billAmountBeforeVoucher,
  initialCode = '',
  initialAmount = 0,
  onApply,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [vouchers, setVouchers] = useState<AppliedVoucherRow[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCodeInput('');
    if (initialCode && initialAmount > 0) {
      setVouchers([{ code: initialCode, value: initialAmount, usedOnBill: initialAmount, lapses: 0, checked: true }]);
    } else {
      setVouchers([]);
    }
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [open, initialCode, initialAmount]);

  const validateAndAdd = async () => {
    const code = codeInput.trim().toUpperCase();
    if (!code) {
      setError('Enter or scan a gift voucher code.');
      return;
    }
    if (vouchers.some((v) => v.code.toUpperCase() === code)) {
      setError(`Voucher "${code}" is already added.`);
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const res = await posApi.validateVoucher(code, billAmountBeforeVoucher);
      const val = Number((res as any)?.voucher?.balance ?? (res as any)?.voucher?.value ?? res.applicableAmount ?? 0);
      const used = Math.min(Number(res.applicableAmount || val), Math.max(0, billAmountBeforeVoucher));
      const lapses = Math.max(0, Number((val - used).toFixed(2)));
      setVouchers((prev) => [
        ...prev,
        { code: res.voucher?.code || code, value: val, usedOnBill: used, lapses, checked: true },
      ]);
      setCodeInput('');
    } catch (err: any) {
      setError(err?.message || 'Invalid or ineligible gift voucher.');
    } finally {
      setChecking(false);
    }
  };

  const selectedVouchers = vouchers.filter((v) => v.checked);
  const totalDiscount = Math.min(
    billAmountBeforeVoucher,
    selectedVouchers.reduce((sum, v) => sum + v.usedOnBill, 0),
  );

  const handleApply = () => {
    if (selectedVouchers.length === 0) {
      onApply('', 0);
      onClose();
      return;
    }
    onApply(selectedVouchers[0].code, Number(totalDiscount.toFixed(2)));
    onClose();
  };

  return (
    <POSActionModal
      open={open}
      onClose={onClose}
      title="Gift Voucher"
      subtitle="Scan QR/barcode or enter a voucher code to redeem"
      icon={RiGiftLine}
      error={error}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-[#374151]">
            Voucher Discount:{' '}
            <span className="text-sm font-extrabold text-[#3C9F89] tabular-nums">
              {formatCurrency(totalDiscount)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-5 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="h-9 rounded-xl bg-[#3C9F89] px-6 text-xs font-extrabold text-white hover:bg-[#318572] cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5 p-4 sm:p-5 text-xs">
        {/* Scan / Manual Input */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <RiQrScan2Line className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3C9F89]" />
            <input
              ref={inputRef}
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void validateAndAdd();
                }
              }}
              placeholder="Scan QR / barcode or enter voucher code (e.g. HKGIFT500)"
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 font-mono font-bold uppercase outline-none focus:border-[#3C9F89]"
            />
          </div>
          <button
            type="button"
            disabled={checking}
            onClick={() => void validateAndAdd()}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 font-extrabold text-white hover:bg-[#318572] disabled:opacity-60 cursor-pointer"
          >
            {checking && <RiRefreshLine className="h-4 w-4 animate-spin" />}
            {checking ? 'Checking...' : 'Add Voucher'}
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-bold uppercase text-[#64748B]">Bill Amount Before Vouchers</p>
            <p className="mt-1 text-lg font-extrabold text-[#1F2937] tabular-nums">{formatCurrency(billAmountBeforeVoucher)}</p>
          </div>
          <div className="rounded-xl border border-[#3C9F89]/30 bg-[#EAF6F2] p-3">
            <p className="text-[10px] font-bold uppercase text-[#057A70]">Calculated Voucher Discount</p>
            <p className="mt-1 text-lg font-extrabold text-[#057A70] tabular-nums">{formatCurrency(totalDiscount)}</p>
          </div>
        </div>

        {/* Vouchers Table */}
        <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
          <table className="w-full min-w-[520px] text-left">
            <thead className="bg-[#EAF6F2] text-[11px] font-bold uppercase text-[#057A70]">
              <tr>
                <th className="px-3 py-2.5">Voucher</th>
                <th className="px-3 py-2.5 text-right">Value</th>
                <th className="px-3 py-2.5 text-right">Used on Bill</th>
                <th className="px-3 py-2.5 text-right">Lapses</th>
                <th className="w-24 px-3 py-2.5 text-center">Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] bg-white">
              {vouchers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[#64748B]">
                    No vouchers applied yet. Scan or enter a voucher code above.
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => (
                  <tr key={v.code} className="hover:bg-[#F0F8F5]">
                    <td className="px-3 py-2.5 font-mono font-bold text-[#057A70]">{v.code}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(v.value)}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums">{formatCurrency(v.usedOnBill)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#64748B]">{formatCurrency(v.lapses)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <input
                          type="checkbox"
                          checked={v.checked}
                          onChange={() =>
                            setVouchers((prev) =>
                              prev.map((x) => (x.code === v.code ? { ...x, checked: !x.checked } : x)),
                            )
                          }
                          className="h-4 w-4 accent-[#3C9F89]"
                        />
                        <button
                          type="button"
                          onClick={() => setVouchers((prev) => prev.filter((x) => x.code !== v.code))}
                          className="text-rose-600 hover:text-rose-700 cursor-pointer"
                          title="Remove"
                        >
                          <RiDeleteBin6Line className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </POSActionModal>
  );
};
