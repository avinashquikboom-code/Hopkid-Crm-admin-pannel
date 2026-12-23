import React, { useMemo, useState } from 'react';
import { RiCloseLine, RiPrinterLine } from '@/shared/components/FaIcons';

export interface ThermalBranchInfo {
  name?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
}

export interface ThermalInvoiceData {
  invoice: any;
  items: any[];
  branch?: ThermalBranchInfo | null;
  adjustments?: {
    additionalCharges?: number;
    flatDiscount?: number;
    couponDiscount?: number;
    redeemedCredits?: number;
    redeemedLoyalty?: number;
    voucherAmount?: number;
    roundOff?: number;
    refNo?: string;
    customerMobile?: string;
    customerGstin?: string;
    splitPayment?: { cash?: number; upi?: number; card?: number } | null;
  };
  isReprint?: boolean;
}

const CODE39_MAP: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn',
  G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww',
  O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw',
  W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '$': 'nwnwnwnnn',
  '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn',
};

const BarcodeSvg: React.FC<{ value: string }> = ({ value }) => {
  const { bars, totalWidth } = useMemo(() => {
    const clean = `*${String(value || 'INVOICE')
      .toUpperCase()
      .replace(/[^0-9A-Z\-.$ /+%]/g, '')}*`;
    const narrow = 1;
    const wide = 2.6;
    const result: { x: number; w: number }[] = [];
    let cursor = 6;
    for (const ch of clean) {
      const pattern = CODE39_MAP[ch];
      if (!pattern) continue;
      for (let i = 0; i < pattern.length; i += 1) {
        const w = pattern[i] === 'w' ? wide : narrow;
        if (i % 2 === 0) result.push({ x: cursor, w });
        cursor += w;
      }
      cursor += narrow;
    }
    return { bars: result, totalWidth: cursor + 6 };
  }, [value]);

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${totalWidth} 38`}
        className="h-9 w-full max-w-[220px]"
        role="img"
        aria-label={`Invoice barcode ${value}`}
        shapeRendering="crispEdges"
      >
        <rect x="0" y="0" width={totalWidth} height="38" fill="#FFFFFF" />
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y="2" width={b.w} height="34" fill="#000000" />
        ))}
      </svg>
      <span className="mt-0.5 text-[10px] font-bold tracking-widest text-black">{value}</span>
    </div>
  );
};

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const twoDigitWords = (n: number): string => {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`.trim();
};

const threeDigitWords = (n: number): string => {
  const hundred = Math.floor(n / 100);
  const rem = n % 100;
  return `${hundred ? `${ONES[hundred]} Hundred` : ''}${hundred && rem ? ' and ' : ''}${rem ? twoDigitWords(rem) : ''}`.trim();
};

export const amountToIndianWords = (amount: number): string => {
  const rounded = Math.max(0, Math.round(Number(amount || 0)));
  if (rounded === 0) return 'Rupees Zero Only.';

  const crore = Math.floor(rounded / 10000000);
  const lakh = Math.floor((rounded % 10000000) / 100000);
  const thousand = Math.floor((rounded % 100000) / 1000);
  const rest = rounded % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigitWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitWords(thousand)} Thousand`);
  if (rest) parts.push(threeDigitWords(rest));

  return `Rupees ${parts.join(' ')} Only.`;
};

const inr = (n: number | string | null | undefined) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface ThermalReceiptModalProps {
  data: ThermalInvoiceData;
  onClose: () => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({ data, onClose }) => {
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm' | 'A4'>('80mm');
  const { invoice, items, branch, adjustments, isReprint } = data;

  const totalQty = items.reduce((s, it) => s + Number(it.qty || 1), 0);
  const totalMrp = items.reduce(
    (s, it) => s + Number(it.mrp ?? it.unit_cost ?? it.selling_price ?? 0) * Number(it.qty || 1),
    0
  );
  const totalLineNet = items.reduce(
    (s, it) =>
      s +
      Number(
        it.net_amount ??
          it.total ??
          Number(it.unit_cost ?? it.selling_price ?? it.mrp ?? 0) * Number(it.qty || 1)
      ),
    0
  );
  const grandTotal = Number(invoice.total_amount ?? totalLineNet ?? 0);
  const amountPaid = Number(invoice.paid_amount ?? grandTotal);
  const balanceDue = Number(invoice.due_amount ?? Math.max(0, grandTotal - amountPaid));
  const itemDiscountTotal = Math.max(0, totalMrp - totalLineNet);

  // Derive GST summary strictly from persisted invoice / item tax rates (no change to grandTotal)
  const isInterState = Boolean(invoice.is_inter_state || invoice.igst_amount > 0);
  const totalTax = Number(
    invoice.tax_amount ??
      items.reduce((s, it) => {
        const net = Number(it.net_amount ?? Number(it.unit_cost || it.mrp || 0) * Number(it.qty || 1));
        const rate = Number(it.tax_rate ?? 5);
        return s + (net - net / (1 + rate / 100));
      }, 0)
  );
  const taxableValue = Math.max(0, grandTotal - totalTax);
  const cgst = isInterState ? 0 : totalTax / 2;
  const sgst = isInterState ? 0 : totalTax / 2;
  const igst = isInterState ? totalTax : 0;

  const printedAt = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const extraRows: { label: string; value: number; negative?: boolean }[] = [
    { label: 'Additional Charges', value: Number(adjustments?.additionalCharges || 0) },
    { label: 'Flat Discount', value: Number(adjustments?.flatDiscount || 0), negative: true },
    { label: 'Coupon Discount', value: Number(adjustments?.couponDiscount || 0), negative: true },
    { label: 'Redeemed Credits', value: Number(adjustments?.redeemedCredits || 0), negative: true },
    { label: 'Redeemed Loyalty', value: Number(adjustments?.redeemedLoyalty || 0), negative: true },
    { label: 'Gift Voucher', value: Number(adjustments?.voucherAmount || 0), negative: true },
  ].filter((r) => r.value > 0);

  const addressLine = [branch?.address, branch?.city, branch?.state].filter(Boolean).join(', ');
  const split = adjustments?.splitPayment;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#EBEBEB] bg-white shadow-2xl">
        {/* Preview Toolbar (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] bg-[#F8FAFC] px-4 py-3 no-print">
          <div className="flex items-center gap-2">
            <span className="font-brand text-sm font-extrabold text-[#242424]">
              Thermal Receipt Preview
            </span>
            <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-white p-0.5 text-[11px] font-bold">
              {(['58mm', '80mm', 'A4'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setPaperWidth(w)}
                  className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    paperWidth === w ? 'bg-[#3C9F89] text-white' : 'text-[#545454] hover:text-[#242424]'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer"
            >
              <RiPrinterLine className="h-4 w-4" />
              {isReprint ? 'Reprint' : 'Print Receipt'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#EBEBEB] bg-white p-1.5 text-[#545454] hover:bg-[#F3F4F6] cursor-pointer"
              aria-label="Close preview"
            >
              <RiCloseLine className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Receipt Canvas */}
        <div className="flex-1 overflow-y-auto bg-[#F3F5F7] p-4 flex justify-center">
          <div
            data-paper={paperWidth}
            className="thermal-receipt-print bg-white text-black font-mono shadow-sm border border-[#E5E7EB]"
            style={{
              width: paperWidth === '58mm' ? '58mm' : paperWidth === 'A4' ? '210mm' : '80mm',
              maxWidth: '100%',
              padding: paperWidth === '58mm' ? '3mm' : paperWidth === 'A4' ? '12mm' : '4mm',
              fontSize: paperWidth === '58mm' ? '9.5px' : paperWidth === 'A4' ? '12px' : '10.5px',
              lineHeight: paperWidth === 'A4' ? 1.5 : 1.35,
            }}
          >
            {/* A. Business Header */}
            <div className="text-center border-b border-dashed border-black pb-2">
              <p className="font-extrabold tracking-wide" style={{ fontSize: paperWidth === '58mm' ? '12px' : '14px' }}>
                {branch?.name || 'M/S. LITTLE LAUGH'}
              </p>
              <p className="font-bold tracking-widest" style={{ fontSize: paperWidth === '58mm' ? '11px' : '12px' }}>
                HOPKID
              </p>
              {addressLine && <p className="mt-0.5 break-words">{addressLine}</p>}
              {branch?.gstin && <p className="font-bold">GSTIN: {branch.gstin}</p>}
              {branch?.email && <p>Email: {branch.email}</p>}
              {branch?.phone && <p>Ph: {branch.phone}</p>}
              <p className="mt-1 inline-block border border-black px-2 py-0.5 font-extrabold tracking-wider">
                {isReprint ? 'INVOICE (REPRINT)' : 'INVOICE'}
              </p>
            </div>

            {/* B. Invoice Information */}
            <div className="border-b border-dashed border-black py-1.5 space-y-0.5">
              <div className="flex justify-between gap-2">
                <span>Inv No: <strong>{invoice.invoice_no}</strong></span>
                <span>{invoice.invoice_date}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Customer: {invoice.customer_name || 'Walk-in Customer'}</span>
              </div>
              {adjustments?.customerMobile && <p>Mobile: {adjustments.customerMobile}</p>}
              {(invoice.customer_gstin || adjustments?.customerGstin) && (
                <p>GSTIN: {invoice.customer_gstin || adjustments?.customerGstin}</p>
              )}
              {invoice.salesman_name && <p>Salesman: {invoice.salesman_name}</p>}
              {adjustments?.refNo && <p>Ref / Txn: {adjustments.refNo}</p>}
            </div>

            {/* C. Product Details */}
            <div className="border-b border-dashed border-black py-1.5">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-black font-bold">
                    <th className="pb-1 pr-1">Item</th>
                    <th className="pb-1 px-0.5 text-right">Qty</th>
                    <th className="pb-1 px-0.5 text-right">MRP</th>
                    <th className="pb-1 px-0.5 text-right">Disc</th>
                    <th className="pb-1 pl-0.5 text-right">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const qty = Number(it.qty || 1);
                    const mrp = Number(it.mrp ?? it.unit_cost ?? it.selling_price ?? 0);
                    const net = Number(
                      it.net_amount ?? it.total ?? Number(it.unit_cost ?? it.selling_price ?? mrp) * qty
                    );
                    const disc = Math.max(0, mrp * qty - net);
                    return (
                      <tr key={it.id ?? idx} className="align-top border-b border-dotted border-black/30 last:border-b-0">
                        <td className="py-1 pr-1 break-words">{it.product_name || it.item_code || 'Item'}</td>
                        <td className="py-1 px-0.5 text-right">{qty}</td>
                        <td className="py-1 px-0.5 text-right">{mrp.toFixed(0)}</td>
                        <td className="py-1 px-0.5 text-right">{disc.toFixed(0)}</td>
                        <td className="py-1 pl-0.5 text-right font-bold">{net.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* D & E. Billing Summary + Additional Charges */}
            <div className="border-b border-dashed border-black py-1.5 space-y-0.5">
              <div className="flex justify-between">
                <span>Total Qty</span>
                <span className="font-bold">{totalQty}</span>
              </div>
              <div className="flex justify-between">
                <span>Total MRP</span>
                <span>{inr(totalMrp)}</span>
              </div>
              {itemDiscountTotal > 0 && (
                <div className="flex justify-between">
                  <span>Item Discount</span>
                  <span>-{inr(itemDiscountTotal)}</span>
                </div>
              )}
              {extraRows.map((row) => (
                <div key={row.label} className="flex justify-between">
                  <span>{row.label}</span>
                  <span>{row.negative ? '-' : ''}{inr(row.value)}</span>
                </div>
              ))}
              {adjustments?.roundOff !== undefined && adjustments.roundOff !== 0 && (
                <div className="flex justify-between">
                  <span>Round Off</span>
                  <span>{adjustments.roundOff >= 0 ? `+${adjustments.roundOff.toFixed(2)}` : adjustments.roundOff.toFixed(2)}</span>
                </div>
              )}
              <div className="mt-1 flex justify-between border-y border-black py-1 font-extrabold" style={{ fontSize: paperWidth === '58mm' ? '11.5px' : '13px' }}>
                <span>GRAND TOTAL</span>
                <span>{inr(grandTotal)}</span>
              </div>
              <div className="flex justify-between pt-0.5">
                <span>Payment Mode</span>
                <span className="font-bold">{invoice.payment_mode}</span>
              </div>
              {split && (Number(split.cash || 0) > 0 || Number(split.upi || 0) > 0 || Number(split.card || 0) > 0) && (
                <div className="pl-2 text-[9px]">
                  {Number(split.cash || 0) > 0 && <div className="flex justify-between"><span>• Cash</span><span>{inr(split.cash)}</span></div>}
                  {Number(split.upi || 0) > 0 && <div className="flex justify-between"><span>• UPI</span><span>{inr(split.upi)}</span></div>}
                  {Number(split.card || 0) > 0 && <div className="flex justify-between"><span>• Card</span><span>{inr(split.card)}</span></div>}
                </div>
              )}
              <div className="flex justify-between">
                <span>Amount Paid</span>
                <span>{inr(amountPaid)}</span>
              </div>
              {balanceDue > 0 && (
                <div className="flex justify-between font-bold">
                  <span>Balance Due</span>
                  <span>{inr(balanceDue)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Status</span>
                <span className="font-bold">{invoice.payment_status || 'PAID'}</span>
              </div>
            </div>

            {/* F. Amount in Words */}
            <div className="border-b border-dashed border-black py-1.5">
              <p className="font-bold break-words">{amountToIndianWords(grandTotal)}</p>
            </div>

            {/* G. GST Summary */}
            <div className="border-b border-dashed border-black py-1.5">
              <p className="mb-1 text-center font-bold">GST SUMMARY</p>
              <table className="w-full border-collapse text-right">
                <thead>
                  <tr className="border-b border-black font-bold">
                    <th className="text-left pb-0.5">Taxable</th>
                    <th className="pb-0.5">CGST</th>
                    <th className="pb-0.5">SGST</th>
                    <th className="pb-0.5">IGST</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="text-left pt-0.5">{taxableValue.toFixed(2)}</td>
                    <td className="pt-0.5">{cgst.toFixed(2)}</td>
                    <td className="pt-0.5">{sgst.toFixed(2)}</td>
                    <td className="pt-0.5">{igst.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* H. Footer + Scannable Barcode */}
            <div className="pt-2 text-center space-y-1">
              <p className="font-extrabold">Thank You For Shopping!</p>
              <p className="text-[9px]">
                Exchange within 7 days with original tag &amp; invoice. No cash refund.
              </p>
              <div className="py-1.5">
                <BarcodeSvg value={invoice.invoice_no} />
              </div>
              <p className="text-[9px]">Have a joyful day with Hopkid!</p>
              <p className="text-[8.5px]">Printed: {printedAt}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
