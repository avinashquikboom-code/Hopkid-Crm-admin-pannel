import { listOf, masterEndpoint, masterRecordSchema, type MasterCollection } from '@/schemas';
import { apiRequest, CRM_API_BASE, getToken } from '@/shared/api/client';
import { http } from '@/shared/api/request';

export interface CategoryRecord {
  id: number;
  code?: string | null;
  name: string;
  commission: number;
  createdBy: string;
  isActive: boolean;
  active: number;
  createdAt?: string;
  updatedAt?: string;
}

export const categoriesApi = {
  list: (params: { page?: number; limit?: number; search?: string; isActive?: string; sortBy?: string; sortOrder?: string }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{
      items: CategoryRecord[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/masters/categories${qs.toString() ? `?${qs}` : ''}`);
  },
  get: (id: number) => apiRequest<{ item: CategoryRecord }>(`/masters/categories/${id}`),
  create: (input: { name: string; commission: number; isActive: boolean }) =>
    apiRequest<{ success: boolean; item: CategoryRecord }>('/masters/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  update: (id: number, input: { name: string; commission: number; isActive: boolean }) =>
    apiRequest<{ success: boolean; item: CategoryRecord }>(`/masters/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  remove: (id: number) => apiRequest<{ ok: boolean }>(`/masters/categories/${id}`, { method: 'DELETE' }),
  exportCsv: async (params: { search?: string; isActive?: string } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    const token = getToken();
    const res = await fetch(`${CRM_API_BASE}/masters/categories/export${qs.toString() ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export categories.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-categories-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export interface SubCategoryRecord {
  id: number;
  code?: string | null;
  name: string;
  categoryId: number | null;
  categoryName: string;
  categoryActive?: boolean;
  commission: number;
  createdBy: string;
  isActive: boolean;
  active: number;
  createdAt?: string;
  updatedAt?: string;
}

export const subCategoriesApi = {
  list: (params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string | number;
    isActive?: string;
    sortBy?: string;
    sortOrder?: string;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{
      items: SubCategoryRecord[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/masters/sub-categories${qs.toString() ? `?${qs}` : ''}`);
  },
  get: (id: number) => apiRequest<{ item: SubCategoryRecord }>(`/masters/sub-categories/${id}`),
  create: (input: { categoryId: number; name: string; commission: number; isActive: boolean }) =>
    apiRequest<{ success: boolean; item: SubCategoryRecord }>('/masters/sub-categories', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  update: (id: number, input: { categoryId: number; name: string; commission: number; isActive: boolean }) =>
    apiRequest<{ success: boolean; item: SubCategoryRecord }>(`/masters/sub-categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  remove: (id: number) => apiRequest<{ ok: boolean }>(`/masters/sub-categories/${id}`, { method: 'DELETE' }),
  exportCsv: async (params: { search?: string; categoryId?: string | number; isActive?: string } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    const token = getToken();
    const res = await fetch(`${CRM_API_BASE}/masters/sub-categories/export${qs.toString() ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export sub-categories.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-subcategories-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export interface BankRecord {
  id: number;
  bankGroup: string;
  bankName: string;
  ifscCode: string;
  accountHolderName: string;
  accountNumber: string;
  branchName: string;
  swiftCode: string;
  openingBalanceCredit: number;
  openingBalanceDebit: number;
  country: string;
  state: string;
  city: string;
  addressLine1: string;
  addressLine2: string;
  pincode: string;
  branchIds: number[];
  branchNames: string[];
  isUpiAvailable: boolean;
  isActive: boolean;
  createdAt?: string;
}

export const banksApi = {
  list: (params: { page?: number; limit?: number; search?: string; active?: string } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{ items: BankRecord[]; total: number; page: number; limit: number; totalPages: number }>(
      `/masters/banks${qs.toString() ? `?${qs}` : ''}`
    );
  },
  get: (id: number) => apiRequest<{ item: BankRecord }>(`/masters/banks/${id}`),
  create: (input: Partial<BankRecord>) =>
    apiRequest<{ success: boolean; item: BankRecord }>('/masters/banks', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: Partial<BankRecord>) =>
    apiRequest<{ success: boolean; item: BankRecord }>(`/masters/banks/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  remove: (id: number) => apiRequest<{ ok: boolean }>(`/masters/banks/${id}`, { method: 'DELETE' }),
  exportCsv: async () => {
    const token = getToken();
    const res = await fetch(`${CRM_API_BASE}/masters/banks/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export banks.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-banks-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export const mastersApi = {
  /** Every record of a collection, up to the backend's max limit of 1000. */
  list: async (collection: MasterCollection, params: { active?: '0' | '1'; pageSize?: number } = {}) =>
    (
      await http.get(masterEndpoint(collection), listOf(masterRecordSchema), {
        pageSize: params.pageSize ?? 1000,
        ...(params.active !== undefined ? { active: params.active } : {}),
      })
    ).items,
};

/** Branch and employee endpoints answer as `{ data }`; callers unwrap it. */
export const branchesApi = {
  list: (query: URLSearchParams) => apiRequest(`/branches?${query}`),
  stats: () => apiRequest('/branches/stats'),
  nextCode: () =>
    apiRequest<{ nextCode?: string; branchCode?: string; data?: { nextCode?: string; branchCode?: string } }>(
      '/branches/next-code'
    ),
  companies: () =>
    apiRequest<{ items?: Array<{ name: string; code?: string | null }>; data?: Array<{ name: string; code?: string | null }> }>(
      '/branches/companies'
    ),
  types: () => apiRequest<{ items?: string[]; data?: string[] }>('/branches/types'),
  countries: () =>
    apiRequest<{ items?: Array<{ name: string; code: string }>; data?: Array<{ name: string; code: string }> }>(
      '/branches/geo/countries'
    ),
  states: (country: string) =>
    apiRequest<{
      items?: Array<{ name: string; stateCode: string }>;
      data?: Array<{ name: string; stateCode: string }>;
    }>(`/branches/geo/states?country=${encodeURIComponent(country)}`),
  cities: (country: string, state: string) =>
    apiRequest<{ items?: Array<{ name: string }>; data?: Array<{ name: string }> }>(
      `/branches/geo/cities?country=${encodeURIComponent(country)}&state=${encodeURIComponent(state)}`
    ),
  uploadLogo: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiRequest<{ url?: string; data?: { url?: string } }>('/branches/upload-logo', {
      method: 'POST',
      body: formData,
    });
    return res.data?.url || res.url || '';
  },
  get: (id: number) => apiRequest(`/branches/${id}`),
  create: (input: unknown) => apiRequest('/branches', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: unknown) =>
    apiRequest(`/branches/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  /** Deactivates the branch and keeps its history. */
  deactivate: (id: number) => apiRequest(`/branches/${id}`, { method: 'DELETE' }),
  activate: (id: number) =>
    apiRequest(`/branches/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'ACTIVE', isActive: true }) }),
  setStatus: (id: number, isActive: boolean) =>
    apiRequest(`/branches/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: isActive ? 'ACTIVE' : 'INACTIVE', isActive }),
    }),
};

export const employeesApi = {
  list: (query: URLSearchParams) => apiRequest(`/employees?${query}`),
  stats: () => apiRequest('/employees/stats'),
  nextCode: () => apiRequest<{ nextCode?: string; data?: { nextCode?: string } }>('/employees/next-code'),
  get: (id: number) => apiRequest(`/employees/${id}`),
  create: (input: unknown) => http.post('/employees', input),
  update: (id: number, input: unknown) => http.put(`/employees/${id}`, input),
  setStatus: (id: number, status: string) => http.patch(`/employees/${id}/status`, { status }),
};
