import { z } from 'zod';
import { listOf, roleSchema, userInputSchema, userSchema, type PermissionSet } from '@/schemas';
import { http } from '@/shared/api/request';
import { validate } from '@/shared/lib/validate';

const rolesSchema = listOf(roleSchema).extend({ modules: z.array(z.string()).catch([]) });

export const usersApi = {
  list: async () => (await http.get('/users', listOf(userSchema))).items,
  create: async (input: z.input<typeof userInputSchema>) => http.post('/users', validate(userInputSchema, input)),
  remove: (id: number) => http.delete(`/users/${id}`),
  listRoles: () => http.get('/roles', rolesSchema),
  /** Role permissions are stored as an object keyed by module. */
  updatePermissions: (roleId: number, permissions: Record<string, PermissionSet>) =>
    http.put(`/roles/${roleId}`, { permissions }),
};
