import type { z } from 'zod';

/** Validates form input. Throws an Error carrying the first message, ready for a toast. */
export function validate<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0]?.message || 'Check the form and try again');
  return result.data;
}
