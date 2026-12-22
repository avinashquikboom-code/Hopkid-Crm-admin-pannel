import { z } from 'zod';
import { http } from '@/shared/api/request';

const reportSchema = z.looseObject({
  rows: z.array(z.record(z.string(), z.any())).nullish().transform((v) => v ?? []),
});

export const reportsApi = {
  run: async (query: { report: string; fromDate: string; toDate: string; branchId?: number | null }) =>
    (await http.get('/reports/run', reportSchema, query)).rows,
};
