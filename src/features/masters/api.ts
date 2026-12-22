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
  get: (id: number) => apiRequest(`/branches/${id}`),
  create: (input: unknown) => http.post('/branches', input),
  update: (id: number, input: unknown) => http.put(`/branches/${id}`, input),
  /** Deactivates the branch and keeps its history. */
  deactivate: (id: number) => http.delete(`/branches/${id}`),
  activate: (id: number) => http.patch(`/branches/${id}/status`, { status: 'ACTIVE' }),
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
