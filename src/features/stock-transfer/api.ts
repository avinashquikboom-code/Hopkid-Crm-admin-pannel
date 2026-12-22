import { listOf, stockMovementSchema, stockRequestSchema, stockTransferSchema } from '@/schemas';
import { http } from '@/shared/api/request';

interface BranchPair {
  source_branch_id: number;
  dest_branch_id: number;
}

export const stockTransferApi = {
  listTransfers: async () => (await http.get('/stock-transfers', listOf(stockTransferSchema))).items,
  createTransfer: (input: BranchPair & { items: Array<{ variant_id: number; qty: number }> }) =>
    http.post('/stock-transfers', input),
  listMovements: async () => (await http.get('/stock-movements', listOf(stockMovementSchema))).items,
  listRequests: async () => (await http.get('/stock-requests', listOf(stockRequestSchema))).items,
  createRequest: (input: BranchPair & { items: Array<{ variant_id: number; requested_qty: number }> }) =>
    http.post('/stock-requests', input),
  decideRequest: (id: number, decision: 'APPROVED' | 'REJECTED') =>
    http.post(`/stock-requests/${id}/decision`, { decision }),
};
