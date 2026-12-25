import { z } from 'zod';
import { listOf, roleSchema, userInputSchema, userSchema, type PermissionSet } from '@/schemas';
import { apiRequest } from '@/shared/api/client';
import { http } from '@/shared/api/request';
import { validate } from '@/shared/lib/validate';

const rolesSchema = listOf(roleSchema).extend({
  modules: z.array(z.string()).catch([]),
  permissionTree: z.array(z.any()).catch([]),
});

export interface PermissionRightState {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  backdays: number;
}

export interface PermissionTreeNode {
  key: string;
  label: string;
  children: Array<{ key: string; label: string }>;
}

export interface RoleFullRecord {
  id: number;
  code: string;
  name: string;
  description: string;
  is_default: boolean;
  user_count: number;
  permissions: Record<string, PermissionRightState>;
  rights: Record<string, PermissionRightState>;
  createdAt?: string;
}

export const usersApi = {
  list: async () => (await http.get('/users', listOf(userSchema))).items,
  listFull: () => apiRequest<{ items: Array<Record<string, any>> }>('/users'),
  create: async (input: z.input<typeof userInputSchema>) => http.post('/users', validate(userInputSchema, input)),
  createFull: (payload: Record<string, unknown>) =>
    apiRequest<{ item: Record<string, any> }>('/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateFull: (id: number, payload: Record<string, unknown>) =>
    apiRequest<{ item: Record<string, any> }>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id: number) => http.delete(`/users/${id}`),
  listRoles: () => http.get('/roles', rolesSchema),
  listRolesFull: () =>
    apiRequest<{
      items: RoleFullRecord[];
      modules: string[];
      permissionTree: PermissionTreeNode[];
    }>('/roles'),
  getRole: (id: number) =>
    apiRequest<{
      item: RoleFullRecord;
      modules: string[];
      permissionTree: PermissionTreeNode[];
    }>(`/roles/${id}`),
  createRole: (payload: {
    code?: string;
    name: string;
    description?: string;
    is_default?: boolean;
    permissions: Record<string, PermissionRightState>;
    rights: Record<string, PermissionRightState>;
  }) =>
    apiRequest<{ item: RoleFullRecord }>('/roles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRole: (
    roleId: number,
    payload: {
      code?: string;
      name?: string;
      description?: string;
      is_default?: boolean;
      permissions: Record<string, PermissionRightState>;
      rights: Record<string, PermissionRightState>;
    },
  ) =>
    apiRequest<{ item: RoleFullRecord }>(`/roles/${roleId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteRole: (roleId: number) =>
    apiRequest<{ success: boolean }>(`/roles/${roleId}`, { method: 'DELETE' }),
  /** Backwards-compatible permission updater. */
  updatePermissions: (roleId: number, permissions: Record<string, PermissionSet>) =>
    http.put(`/roles/${roleId}`, { permissions }),
};
