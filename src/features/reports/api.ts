import { apiRequest, CRM_API_BASE, getToken } from '@/shared/api/client';

export interface ReportQuery {
  report: string;
  fromDate?: string;
  toDate?: string;
  branchId?: number | string | null;
  search?: string;
  page?: number;
  limit?: number;
}

export interface ReportResponse {
  success?: boolean;
  rows: Array<Record<string, any>>;
  items?: Array<Record<string, any>>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const buildQs = (query: ReportQuery) => {
  const qs = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
  });
  return qs.toString();
};

export const reportsApi = {
  run: async (query: ReportQuery) => {
    const res = await apiRequest<ReportResponse>(`/reports/run?${buildQs(query)}`);
    return res.rows || res.items || [];
  },
  runPaginated: (query: ReportQuery) => apiRequest<ReportResponse>(`/reports/run?${buildQs(query)}`),
  exportCsv: async (query: ReportQuery) => {
    const token = getToken();
    const res = await fetch(`${CRM_API_BASE}/reports/export?${buildQs(query)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export report.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-${query.report}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export interface SalesItemRegisterFilters {
  startDate?: string;
  endDate?: string;
  branchId?: string | number | null;
  brandId?: string | number | null;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface SalesItemRegisterSummary {
  records: number;
  qty: number;
  taxable: number;
  netAmount: number;
  grossProfit: number;
  netProfit: number;
}

export interface SalesItemRegisterResponse {
  success?: boolean;
  items: Array<Record<string, any>>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: SalesItemRegisterSummary;
}

const buildSirQs = (f: SalesItemRegisterFilters) => {
  const qs = new URLSearchParams();
  Object.entries(f).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
  });
  return qs.toString();
};

export const salesItemRegisterApi = {
  list: (filters: SalesItemRegisterFilters, brandWise = false) =>
    apiRequest<SalesItemRegisterResponse>(
      `/reports/sales/item-register${brandWise ? '/brand-wise' : ''}?${buildSirQs(filters)}`
    ),
  summary: (filters: SalesItemRegisterFilters, brandWise = false) =>
    apiRequest<{ success: boolean; summary: SalesItemRegisterSummary }>(
      `/reports/sales/item-register${brandWise ? '/brand-wise' : ''}/summary?${buildSirQs(filters)}`
    ),
  exportExcel: async (filters: SalesItemRegisterFilters, brandWise = false) => {
    const token = getToken();
    const res = await fetch(
      `${CRM_API_BASE}/reports/sales/item-register${brandWise ? '/brand-wise' : ''}/export?${buildSirQs(filters)}`,
      { headers: token ? { Authorization: `Bearer ${token}` } : {} }
    );
    if (!res.ok) throw new Error('Failed to export Sales & Sales Item Register.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-sales-item-register${brandWise ? '-brand-wise' : ''}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export interface BrandWiseSalesSummaryStats {
  records: number;
  qty: number;
  taxable: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
}

export const salesReturnReportsApi = {
  listReturnRegister: (filters: SalesItemRegisterFilters, brandWise = false) =>
    apiRequest<SalesItemRegisterResponse>(
      `/reports/sales/return-item-register${brandWise ? '/brand-wise' : ''}?${buildSirQs(filters)}`
    ),
  exportReturnRegister: async (filters: SalesItemRegisterFilters, brandWise = false) => {
    const token = getToken();
    const res = await fetch(
      `${CRM_API_BASE}/reports/sales/return-item-register${brandWise ? '/brand-wise' : ''}/export?${buildSirQs(filters)}`,
      { headers: token ? { Authorization: `Bearer ${token}` } : {} }
    );
    if (!res.ok) throw new Error('Failed to export Sales Return Item Register.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-sales-return${brandWise ? '-brand-wise' : ''}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  listBrandWiseSummary: (filters: SalesItemRegisterFilters) =>
    apiRequest<{
      success?: boolean;
      items: Array<Record<string, any>>;
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      summary: BrandWiseSalesSummaryStats;
    }>(`/reports/sales/brand-wise-summary?${buildSirQs(filters)}`),
  exportBrandWiseSummary: async (filters: SalesItemRegisterFilters) => {
    const token = getToken();
    const res = await fetch(`${CRM_API_BASE}/reports/sales/brand-wise-summary/export?${buildSirQs(filters)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export Sales Summary Brand Wise.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-sales-summary-brand-wise-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
