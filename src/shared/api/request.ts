import type { z } from 'zod';
import { logger } from '@/shared/logging';
import { apiRequest } from './client';

type Query = Record<string, string | number | null | undefined>;

export function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== '') qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

/**
 * Validates a response against its schema. A mismatch is logged and the raw data is
 * returned, so a new or changed backend column cannot blank a working screen.
 */
export function parseResponse<S extends z.ZodType>(schema: S, data: unknown, path: string): z.output<S> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  logger.warn('SCHEMA_MISMATCH', `Unexpected response from ${path}`, {
    issues: result.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`),
  });
  return data as z.output<S>;
}

const send = (method: string) => <T = any>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const http = {
  async get<S extends z.ZodType>(path: string, schema: S, query?: Query): Promise<z.output<S>> {
    const url = withQuery(path, query);
    return parseResponse(schema, await apiRequest(url), path);
  },
  post: send('POST'),
  put: send('PUT'),
  patch: send('PATCH'),
  delete: send('DELETE'),
};
