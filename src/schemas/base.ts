import { z } from 'zod';

/** Numeric column. Accepts decimals serialised as strings and treats a missing value as 0. */
export const num = z.preprocess((v) => {
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}, z.number());

/** Nullable text column. */
export const text = z.string().nullish();

/** 0/1 flag column. Accepts booleans. */
export const flag = z.preprocess((v) => (v === undefined || v === null ? 1 : Number(v) ? 1 : 0), z.number());

export const id = z.coerce.number().int();

/** `{ items, total, totalPages }` envelope used by every list endpoint. */
export const listOf = <T extends z.ZodType>(row: T) =>
  z.looseObject({
    items: z.array(row).nullish().transform((v) => v ?? []),
    total: z.number().optional(),
    totalPages: z.number().optional(),
  });

export const itemOf = <T extends z.ZodType>(row: T) => z.looseObject({ item: row });

/** Date part of an ISO timestamp, for tables that only have `createdAt`. */
export const isoDate = (value: unknown): string => (typeof value === 'string' ? value.slice(0, 10) : '');
