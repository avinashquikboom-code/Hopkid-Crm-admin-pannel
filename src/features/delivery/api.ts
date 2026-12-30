import { apiRequest } from '@/shared/api/client';

export interface DeliveryDashboardStats {
  totalAgents: number;
  activeAgents: number;
  onlineAgents: number;
  offlineAgents: number;
  totalAssigned: number;
  awaitingAssignment: number;
  readyForPickup: number;
  outForDelivery: number;
  delivered: number;
  failed: number;
  pendingCodSettlement: number;
  successRate: number;
}

export interface DeliveryAgent {
  id: number;
  code: string;
  name: string;
  type: 'OWN_EMPLOYEE' | 'THIRD_PARTY';
  employeeId: number | null;
  employeeCode: string | null;
  partnerId: number | null;
  partnerName: string | null;
  phone: string;
  branchId: number | null;
  branchName: string;
  vehicleType: string;
  vehicleNumber: string;
  serviceablePincodes: string[];
  commissionRate: number;
  availability: 'ONLINE' | 'OFFLINE' | 'BUSY';
  lat: number | null;
  lng: number | null;
  lastLocationAt: string | null;
  activeOrders: number;
  isActive: boolean;
  currentOrder?: any;
}

export const deliveryApi = {
  dashboard: () => apiRequest<DeliveryDashboardStats>('/delivery/dashboard'),
  agents: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest<{ items: DeliveryAgent[]; total: number }>(`/delivery/agents${qs ? `?${qs}` : ''}`);
  },
  createAgent: (input: Record<string, any>) =>
    apiRequest<{ item: DeliveryAgent }>('/delivery/agents', { method: 'POST', body: JSON.stringify(input) }),
  updateAgent: (id: number, input: Record<string, any>) =>
    apiRequest<{ item: DeliveryAgent }>(`/delivery/agents/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  partners: () => apiRequest<{ items: Array<Record<string, any>>; total: number }>('/delivery/partners'),
  createPartner: (input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>('/delivery/partners', { method: 'POST', body: JSON.stringify(input) }),
  orders: (bucket: string, search = '') => {
    const qs = new URLSearchParams({ bucket, ...(search ? { search } : {}) }).toString();
    return apiRequest<{ items: Array<Record<string, any>>; total: number }>(`/delivery/orders?${qs}`);
  },
  assignOrder: (orderId: number, agentId: number) =>
    apiRequest<{ order: any; agentName: string }>(`/delivery/orders/${orderId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ agentId }),
    }),
  autoAssignOrder: (orderId: number) =>
    apiRequest<{ assigned: boolean; message?: string; agentName?: string }>(`/delivery/orders/${orderId}/auto-assign`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  updateStatus: (orderId: number, payload: { status: string; otp?: string; reason?: string; remarks?: string }) =>
    apiRequest<{ order: any }>(`/delivery/orders/${orderId}/status`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  tracking: () => apiRequest<{ items: DeliveryAgent[]; total: number }>('/delivery/tracking'),
  cod: () => apiRequest<{ settlements: Array<Record<string, any>>; ledger: Array<Record<string, any>> }>('/delivery/cod'),
  createSettlement: (input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>('/delivery/cod/settlements', { method: 'POST', body: JSON.stringify(input) }),
  approveSettlement: (id: number) =>
    apiRequest<{ id: number; status: string }>(`/delivery/cod/settlements/${id}/approve`, { method: 'POST', body: JSON.stringify({}) }),
  charges: () => apiRequest<{ items: Array<Record<string, any>> }>('/delivery/charges'),
  createCharge: (input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>('/delivery/charges', { method: 'POST', body: JSON.stringify(input) }),
  reports: () => apiRequest<{ agents: Array<Record<string, any>>; branches: Array<Record<string, any>> }>('/delivery/reports'),
  settings: () => apiRequest<{ settings: Record<string, any> }>('/delivery/settings'),
  saveSettings: (input: Record<string, any>) =>
    apiRequest<{ settings: Record<string, any> }>('/delivery/settings', { method: 'PUT', body: JSON.stringify(input) }),
};
