import { listOf, masterEndpoint, masterRecordSchema, type MasterCollection } from '@/schemas';
import { apiRequest } from '@/shared/api/client';
import { http } from '@/shared/api/request';

export const mastersApi = {
  /** Every record of a collection, up to the backend's page limit of 100. */
  list: async (collection: MasterCollection) =>
    (await http.get(masterEndpoint(collection), listOf(masterRecordSchema), { pageSize: 100 })).items,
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
