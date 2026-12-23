import { listOf, stockMovementSchema, stockRequestSchema, stockTransferSchema } from '@/schemas';
import { apiRequest } from '@/shared/api/client';
import { http } from '@/shared/api/request';

interface BranchPair {
  source_branch_id: number;
  dest_branch_id: number;
}

export const stockTransferApi = {
  listTransfers: async () => (await http.get('/stock-transfers', listOf(stockTransferSchema))).items,
  getTransfer: (id: number) =>
    apiRequest<{ item: Record<string, any>; items: Array<Record<string, any>> }>(`/stock-transfers/${id}`),
  createTransfer: (input: BranchPair & { notes?: string; items: Array<{ variant_id: number; qty: number }> }) =>
    http.post('/stock-transfers', input),
  listMovements: async () => (await http.get('/stock-movements', listOf(stockMovementSchema))).items,
  listRequests: async () => (await http.get('/stock-requests', listOf(stockRequestSchema))).items,
  getRequest: (id: number) => apiRequest<{ item: Record<string, any> }>(`/stock-requests/${id}`),
  createRequest: (input: BranchPair & { notes?: string; items: Array<{ variant_id: number; requested_qty: number }> }) =>
    http.post('/stock-requests', input),
  decideRequest: (id: number, decision: 'APPROVED' | 'REJECTED') =>
    http.post(`/stock-requests/${id}/decision`, { decision }),
  cancelRequest: (id: number) =>
    apiRequest<{ item: Record<string, any> }>(`/stock-requests/${id}/cancel`, { method: 'POST' }),
};
