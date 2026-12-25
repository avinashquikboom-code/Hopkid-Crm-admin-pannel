export interface RoleUserLike {
  roleName?: string | null;
  role?: string | null;
  roleId?: number | null;
}

/** Strictly checks the authenticated role identifier (never display name). */
export function isCashierRole(user: RoleUserLike | null | undefined): boolean {
  if (!user) return false;
  const role = String(user.roleName || user.role || '').trim().toLowerCase();
  return role === 'cashier';
}

const CASHIER_ALLOWED_PREFIXES = [
  '/',
  '/dashboard',
  '/pos',
  '/sales/invoices',
  '/online-orders',
  '/settings/change-password',
];

/** Checks whether a route path is permitted for a Cashier user. */
export function isCashierPathAllowed(pathname: string): boolean {
  const clean = String(pathname || '/').trim().toLowerCase();
  if (clean === '/' || clean === '/dashboard/index') return true;
  return CASHIER_ALLOWED_PREFIXES.some(
    (prefix) => prefix !== '/' && (clean === prefix || clean.startsWith(`${prefix}/`)),
  );
}
