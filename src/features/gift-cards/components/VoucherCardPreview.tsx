import React, { useMemo } from 'react';
import { formatCurrency } from '@/shared/lib/format';
import { DEFAULT_VOUCHER_STYLE, type VoucherStyle } from '@/features/gift-cards/api';

interface VoucherCardPreviewProps {
  style?: Partial<VoucherStyle>;
  amount: number;
  code: string;
  nameOnVoucher?: string;
  recipientName?: string;
  validFrom?: string;
  validTo?: string;
  thermal?: boolean;
}

const MiniBarcode: React.FC<{ value: string; color?: string }> = ({ value, color = '#111827' }) => {
  const bars = useMemo(() => {
    const str = String(value || 'HKGV-PREVIEW');
    const out: Array<{ x: number; w: number }> = [];
    let x = 0;
    for (let i = 0; i < str.length; i += 1) {
      const c = str.charCodeAt(i);
      const w1 = ((c & 1) ? 2 : 1);
      const g1 = ((c & 2) ? 2 : 1);
      out.push({ x, w: w1 });
      x += w1 + g1;
      const w2 = ((c & 4) ? 2 : 1);
      const g2 = ((c & 8) ? 2 : 1);
      out.push({ x, w: w2 });
      x += w2 + g2;
    }
    return { out, total: Math.max(1, x) };
  }, [value]);

  return (
    <svg viewBox={`0 0 ${bars.total} 28`} className="h-7 w-full max-w-[160px] mx-auto block bg-white rounded px-1 py-0.5">
      {bars.out.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={28} fill={color} />
      ))}
    </svg>
  );
};

const MiniQr: React.FC<{ value: string }> = ({ value }) => {
  const cells = useMemo(() => {
    const size = 11;
    const str = String(value || 'HKGV');
    const grid: boolean[] = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const corner = (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
        if (corner) {
          grid.push(!(r === 1 && c === 1) && !(r === 1 && c === size - 2) && !(r === size - 2 && c === 1));
        } else {
          const ch = str.charCodeAt((r * size + c) % str.length);
          grid.push(((ch + r * 7 + c * 13) % 3) !== 0);
        }
      }
    }
    return { size, grid };
  }, [value]);

  return (
    <svg viewBox={`0 0 ${cells.size} ${cells.size}`} className="h-14 w-14 rounded-md bg-white p-1 shrink-0 shadow-sm">
      {cells.grid.map((on, i) =>
        on ? (
          <rect key={i} x={i % cells.size} y={Math.floor(i / cells.size)} width={1} height={1} fill="#111827" />
        ) : null,
      )}
    </svg>
  );
};

export const VoucherCardPreview: React.FC<VoucherCardPreviewProps> = ({
  style: styleProp,
  amount,
  code,
  nameOnVoucher,
  recipientName,
  validFrom,
  validTo,
  thermal = false,
}) => {
  const st = { ...DEFAULT_VOUCHER_STYLE, ...(styleProp || {}) };
  const bg =
    st.layout === 'DIAGONAL_SPLIT'
      ? `linear-gradient(${st.gradient_angle}deg, ${st.bg_color} 52%, ${st.gradient_color} 52%)`
      : `linear-gradient(${st.gradient_angle}deg, ${st.bg_color}, ${st.gradient_color})`;

  if (thermal) {
    return (
      <div className="mx-auto w-[230px] rounded-xl border border-dashed border-[#CBD5E1] bg-white p-3 text-center text-[#111827] space-y-1.5 font-mono text-[10px]">
        <p className="font-extrabold tracking-widest">{st.brand_text}</p>
        <p className="border-y border-dashed border-[#CBD5E1] py-1 font-bold">{st.label_text}</p>
        <p className="text-lg font-black">{formatCurrency(amount || 0)}</p>
        {recipientName && <p>For: {recipientName}</p>}
        {st.show_barcode && <MiniBarcode value={code} />}
        <p className="font-extrabold tracking-wider">{code}</p>
        <p className="text-[9px] text-[#545454]">{validFrom || 'Today'} &rarr; {validTo || '1 Year'}</p>
        {st.show_terms && <p className="text-[8px] text-[#6B7280] leading-tight">{st.terms_text}</p>}
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden shadow-lg transition-all"
      style={{
        background: bg,
        color: st.text_color,
        borderRadius: `${st.corner_radius}px`,
        fontFamily: st.font_family === 'Inter' ? 'Inter, sans-serif' : undefined,
        border: st.layout === 'CLASSIC_COUPON' ? '2px dashed rgba(255,255,255,0.65)' : undefined,
      }}
    >
      <div className={`flex ${st.layout === 'SIDE_PANEL' ? 'flex-row' : 'flex-col'} p-4 gap-3`}>
        {st.layout === 'SIDE_PANEL' && (
          <div className="flex w-12 shrink-0 items-center justify-center rounded-xl bg-black/20 px-1 py-3">
            <span className="text-[10px] font-extrabold tracking-widest -rotate-90 whitespace-nowrap">
              {st.brand_text}
            </span>
          </div>
        )}

        <div className="flex-1 space-y-2.5">
          {/* Top Row */}
          <div className="flex items-start justify-between gap-2">
            <div>
              {st.show_logo && st.logo_url ? (
                <img src={st.logo_url} alt={st.brand_text} className="h-7 w-auto object-contain rounded" />
              ) : st.show_logo ? (
                <p className="font-brand text-base font-extrabold tracking-wider">{st.brand_text}</p>
              ) : null}
              <p className="text-[10px] font-bold uppercase tracking-widest opacity-85">
                {nameOnVoucher || st.label_text}
              </p>
            </div>
            <div
              className={`text-right ${
                st.layout === 'ROUND_BADGE'
                  ? 'flex h-16 w-16 flex-col items-center justify-center rounded-full bg-white/15 p-1'
                  : ''
              }`}
            >
              <p className="text-2xl font-black tabular-nums leading-none" style={{ color: st.amount_color }}>
                {formatCurrency(amount || 0)}
              </p>
              <p className="mt-1 text-[9px] font-semibold opacity-80">Voucher Value</p>
            </div>
          </div>

          {/* Recipient & Dates */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold opacity-95 border-t border-white/20 pt-2">
            <span>{recipientName ? `Gift for: ${recipientName}` : 'Valid on in-store purchases'}</span>
            <span>
              {validFrom || 'Today'} &rarr; {validTo || 'No expiry'}
            </span>
          </div>

          {/* QR & Barcode */}
          {(st.show_qr || st.show_barcode) && (
            <div className={`flex items-center gap-3 pt-1 ${st.layout === 'TICKET_STUB' || st.layout === 'BOARDING_PASS' ? 'border-t border-dashed border-white/40 pt-2.5' : ''}`}>
              {st.show_qr && <MiniQr value={code} />}
              {st.show_barcode && (
                <div className="flex-1 min-w-0 text-center space-y-1">
                  <MiniBarcode value={code} />
                  <p className="font-mono text-[10px] font-extrabold tracking-widest truncate">{code}</p>
                </div>
              )}
            </div>
          )}

          {st.show_terms && (
            <p className="text-[9px] leading-tight opacity-75">{st.terms_text}</p>
          )}
        </div>
      </div>
    </div>
  );
};
