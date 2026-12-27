import React, { useEffect, useState } from 'react';
import { RiCloseLine, RiSendPlaneLine, RiWhatsappLine } from '@remixicon/react';

interface TestWhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  onSend: (payload: { countryCode: string; mobile: string }) => Promise<{
    ok: boolean;
    message: string;
    messageId?: string | null;
  }>;
}

const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'USA/Canada (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+61', label: 'Australia (+61)' },
];

const PREVIEW_TEXT = 'Hello! This is a test message from Hopkid WhatsApp Business Integration.';

export const TestWhatsAppModal: React.FC<TestWhatsAppModalProps> = ({ open, onClose, onSend }) => {
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string; messageId?: string | null } | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    setResult(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sending) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, sending]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const digits = mobile.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 12) {
      setValidationError('Enter a valid mobile number (7–12 digits).');
      return;
    }
    setValidationError(null);
    setResult(null);
    setSending(true);
    try {
      const res = await onSend({ countryCode, mobile: digits });
      setResult(res);
    } catch (err: any) {
      setResult({ ok: false, message: err?.message || 'Failed to send test WhatsApp message.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Test WhatsApp Message"
      onClick={() => !sending && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
              <RiWhatsappLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1F2937]">Test WhatsApp</h2>
              <p className="text-[11px] font-medium text-[#6B7280]">
                Send a live test message using saved credentials
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            aria-label="Close Test WhatsApp modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
          >
            <RiCloseLine className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <div>
            <label htmlFor="test-wa-mobile" className="mb-1.5 block font-bold text-[#374151]">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                aria-label="Country code"
                className="h-10 w-32 shrink-0 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                id="test-wa-mobile"
                type="tel"
                inputMode="numeric"
                required
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value.replace(/[^\d\s-]/g, ''));
                  if (validationError) setValidationError(null);
                }}
                placeholder="9876543210"
                className="h-10 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3.5 font-bold tabular-nums text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/20"
              />
            </div>
            {validationError && <p className="mt-1 font-semibold text-rose-600">{validationError}</p>}
          </div>

          <div className="rounded-xl border border-[#3C9F89]/25 bg-[#EBF7F4] p-3.5">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#3C9F89]">
              Test Message Preview
            </p>
            <p className="mt-1 font-medium text-[#1F2937]">{PREVIEW_TEXT}</p>
          </div>

          {result && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 font-semibold ${
                result.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <p>{result.message}</p>
              {result.ok && result.messageId && (
                <p className="mt-1 break-all font-mono text-[10px] text-emerald-800">
                  Message ID: {result.messageId}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3">
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="h-9 rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#278B77] disabled:opacity-50 cursor-pointer"
          >
            <RiSendPlaneLine className="h-3.5 w-3.5" />
            {sending ? 'Sending...' : 'Send Test Message'}
          </button>
        </div>
      </form>
    </div>
  );
};
