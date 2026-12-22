import { apiRequest } from '@/shared/api/client';
import { http } from '@/shared/api/request';

export const onlineOrdersApi = {
  list: <T>(query: URLSearchParams) =>
    apiRequest<{ items: T[]; total: number; totalPages: number; summary: Record<string, number> }>(`/online-orders?${query}`),
  get: <T>(id: number) => apiRequest<{ order: T; history: any[] }>(`/online-orders/${id}`),
  checkStock: (id: number, branchId: string) =>
    apiRequest<{ ok: boolean; unavailable: any[] }>(`/online-orders/${id}/check-stock?branchId=${branchId}`),
  assignStore: (id: number, input: { branchId: number; reason?: string; force: boolean }) =>
    http.patch(`/online-orders/${id}/assign-store`, input),
  assignDelivery: (id: number, agentName: string) => http.post(`/online-orders/${id}/assign-delivery`, { agentName }),
};
