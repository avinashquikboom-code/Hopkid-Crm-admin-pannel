import { apiRequest } from '@/shared/api/client';

export interface VoucherStyle {
  id?: number;
  name: string;
  layout: string;
  bg_color: string;
  gradient_color: string;
  text_color: string;
  amount_color: string;
  gradient_angle: number;
  corner_radius: number;
  font_family: string;
  brand_text: string;
  label_text: string;
  logo_url: string;
  show_logo: boolean;
  show_qr: boolean;
  show_barcode: boolean;
  show_terms: boolean;
  terms_text: string;
  is_default: boolean;
  active: boolean;
}

export const DEFAULT_VOUCHER_STYLE: VoucherStyle = {
  name: 'Hopkid Classic Teal',
  layout: 'TICKET_STUB',
  bg_color: '#0B4F3F',
  gradient_color: '#3C9F89',
  text_color: '#FFFFFF',
  amount_color: '#FABF14',
  gradient_angle: 135,
  corner_radius: 18,
  font_family: 'Fredoka',
  brand_text: 'HOPKID',
  label_text: 'GIFT VOUCHER',
  logo_url: '',
  show_logo: true,
  show_qr: true,
  show_barcode: true,
  show_terms: true,
  terms_text: 'Valid at Hopkid stores. Non-refundable. Cannot be exchanged for cash.',
  is_default: true,
  active: true,
};

export const VOUCHER_LAYOUTS = [
  { key: 'TICKET_STUB', label: 'Ticket with stub' },
  { key: 'FULL_COLOR', label: 'Full colour card' },
  { key: 'BOARDING_PASS', label: 'Boarding pass' },
  { key: 'CLASSIC_COUPON', label: 'Classic coupon' },
  { key: 'SIDE_PANEL', label: 'Side panel' },
  { key: 'CINEMA_TICKET', label: 'Cinema ticket' },
  { key: 'ROUND_BADGE', label: 'Round badge' },
  { key: 'DIAGONAL_SPLIT', label: 'Diagonal split' },
];

const toQs = (params: Record<string, string | number | undefined>) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && String(v).trim() !== '') qs.set(k, String(v).trim());
  });
  return qs.toString() ? `?${qs.toString()}` : '';
};

export const vouchersApi = {
  summary: () =>
    apiRequest<{
      success: boolean;
      summary: Record<'ACTIVE' | 'EXPIRED' | 'REDEEMED' | 'BLOCKED' | 'CANCELLED', { count: number; value: number }>;
      total: number;
    }>('/vouchers/summary'),
  list: (params: Record<string, string | number | undefined>) =>
    apiRequest<{ success: boolean; items: any[]; total: number; page: number; limit: number; totalPages: number }>(
      `/vouchers${toQs(params)}`,
    ),
  issue: (payload: Record<string, unknown>) =>
    apiRequest<{ success: boolean; items: any[]; item: any; batch_id?: string | null }>('/vouchers/issue', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  bulkIssue: (rows: Array<Record<string, unknown>>) =>
    apiRequest<{ success: boolean; batch_id: string; issuedCount: number; failedCount: number; errors: any[]; items: any[] }>(
      '/vouchers/bulk-issue',
      { method: 'POST', body: JSON.stringify({ rows }) },
    ),
  updateStatus: (id: number, status: 'ACTIVE' | 'BLOCKED' | 'CANCELLED') =>
    apiRequest<{ item: any }>(`/vouchers/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  markWhatsApp: (id: number, whatsapp_status: 'SENT' | 'FAILED' | 'NOT_SENT') =>
    apiRequest<{ item: any }>(`/vouchers/${id}/whatsapp`, { method: 'PATCH', body: JSON.stringify({ whatsapp_status }) }),
  listStyles: () => apiRequest<{ items: VoucherStyle[] }>('/vouchers/styles'),
  createStyle: (payload: Partial<VoucherStyle>) =>
    apiRequest<{ item: VoucherStyle }>('/vouchers/styles', { method: 'POST', body: JSON.stringify(payload) }),
  updateStyle: (id: number, payload: Partial<VoucherStyle>) =>
    apiRequest<{ item: VoucherStyle }>(`/vouchers/styles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  duplicateStyle: (id: number) =>
    apiRequest<{ item: VoucherStyle }>(`/vouchers/styles/${id}/duplicate`, { method: 'POST' }),
};
