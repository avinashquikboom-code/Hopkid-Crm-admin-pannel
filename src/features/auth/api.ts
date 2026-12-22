import { z } from 'zod';
import { branchOptionSchema, sessionUserSchema } from '@/schemas';
import { http, parseResponse } from '@/shared/api/request';

const sessionSchema = z.looseObject({
  user: sessionUserSchema,
  branches: z.array(branchOptionSchema).nullish().transform((v) => v ?? []),
});
const loginSchema = sessionSchema.extend({ token: z.string(), refreshToken: z.string().nullish() });

const notificationsSchema = z.looseObject({
  items: z.array(z.any()).nullish().transform((v) => v ?? []),
  unreadCount: z.number().nullish().transform((v) => v ?? 0),
});

export const authApi = {
  me: () => http.get('/auth/me', sessionSchema),
  login: async (identifier: string, password: string) =>
    parseResponse(
      loginSchema,
      await http.post('/auth/login', { identifier, username: identifier, password }),
      '/auth/login'
    ),
  logout: (refreshToken: string | null) => http.post('/auth/logout', { refreshToken }),
  notifications: () => http.get('/auth/notifications', notificationsSchema),
  markNotificationsRead: () => http.post('/auth/notifications/read-all'),
};
