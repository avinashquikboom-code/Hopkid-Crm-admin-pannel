import { apiRequest } from '@/shared/api/client';

/** `query` is an already encoded query string. */
export const dashboardApi = {
  overview: (query: string) => apiRequest(`/dashboard/overview?${query}`),
  salesTrend: (query: string) => apiRequest(`/dashboard/sales-trend?${query}`),
  paymentModes: (query: string) => apiRequest(`/dashboard/payment-modes?${query}`),
  recentInvoices: (query: string) => apiRequest(`/dashboard/recent-invoices?${query}`),
  analytics: (query: string) => apiRequest(`/dashboard/analytics?${query}`),
  customerInsight: (query: string) => apiRequest(`/dashboard/customer-insight?${query}`),
  customerInsightCustomers: (query: string) => apiRequest(`/dashboard/customer-insight/customers?${query}`),
};
