import { z } from 'zod';
import { flag, id, num, text } from './base';

export const permissionSetSchema = z.object({
  canView: z.boolean().catch(false),
  canCreate: z.boolean().catch(false),
  canEdit: z.boolean().catch(false),
  canDelete: z.boolean().catch(false),
});
export type PermissionSet = z.infer<typeof permissionSetSchema>;

/** CrmUser as returned by login and `/auth/me`. */
export const sessionUserSchema = z.looseObject({
  id,
  username: z.string(),
  name: z.string(),
  email: z.string(),
  roleId: id,
  roleName: z.string(),
  branchId: z.number().nullable(),
  warehouseAccess: z.array(z.number()).catch([]),
  permissions: z.record(z.string(), permissionSetSchema).catch({}),
});
export type CrmUser = z.infer<typeof sessionUserSchema>;

/** Branch entry of the header branch switcher. */
export const branchOptionSchema = z.looseObject({
  id,
  code: z.string(),
  name: z.string(),
  type: z.string(),
  is_default: num,
});
export type BranchOption = z.infer<typeof branchOptionSchema>;

/** CrmUser row of the user list. */
export const userSchema = z.looseObject({
  id,
  username: z.string(),
  name: z.string(),
  email: text,
  role_id: num,
  role_name: text,
  branch_id: z.number().nullish(),
  active: flag,
});
export type UserRow = z.infer<typeof userSchema>;

export const userInputSchema = z.object({
  username: z.string().trim().min(3, 'Username needs at least 3 characters'),
  name: z.string().trim().min(1, 'Name is required'),
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Password needs at least 8 characters'),
  role_id: z.coerce.number().int().positive('Select a role'),
  branch_id: z.coerce.number().int().nullish(),
  active: flag,
});

/** CrmRole. `permissions` is a JSON object keyed by module. */
export const roleSchema = z.looseObject({
  id,
  name: z.string(),
  permissions: z.record(z.string(), permissionSetSchema).catch({}),
});
export type Role = z.infer<typeof roleSchema>;

/** CrmWebhook */
export const webhookSchema = z
  .looseObject({
    id,
    name: z.string(),
    event_type: z.string(),
    url: text,
    callback_url: text,
    http_method: text,
    auth_type: text,
    active: flag,
  })
  .transform((w) => ({
    ...w,
    callback_url: w.callback_url ?? w.url ?? '',
    http_method: w.http_method ?? 'POST',
    auth_type: w.auth_type ?? 'NONE',
  }));
export type Webhook = z.infer<typeof webhookSchema>;

/** CrmWebhookLog */
export const webhookLogSchema = z.looseObject({
  id,
  webhook_name: text,
  event_type: text,
  response_status: z.number().nullish(),
  duration_ms: num,
  status: z.string(),
});
export type WebhookLog = z.infer<typeof webhookLogSchema>;
