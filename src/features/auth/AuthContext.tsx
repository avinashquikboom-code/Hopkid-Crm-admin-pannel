import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, CRM_SESSION_EXPIRED_EVENT, CRM_SESSION_EXPIRED_REASON_KEY, CrmAuthError, getRefreshToken, getSessionGeneration, getToken, refreshAccessToken, setToken } from '@/shared/api/client';
import type { BranchOption, CrmUser, PermissionSet } from '@/schemas';
import { authApi } from './api';

const DASHBOARD_BRANCH_STORAGE_KEY = 'hopkid_dashboard_branch_id';

function isStoreLockedUser(user: CrmUser | null): boolean {
  if (!user?.branchId) return false;
  const role = String(user.roleName || '').toLowerCase();
  return !role.includes('admin') && !role.includes('owner');
}

function resolveDefaultDashboardBranchId(user: CrmUser | null, branchList: BranchOption[]): number | null {
  if (isStoreLockedUser(user) && user?.branchId) return Number(user.branchId);
  const active = (branchList || []).filter((b: any) => b.active !== 0);
  try {
    const saved = localStorage.getItem(DASHBOARD_BRANCH_STORAGE_KEY);
    if (saved === 'ALL') return null;
    if (saved && /^\d+$/.test(saved)) {
      const savedId = Number(saved);
      if (active.some((b) => Number(b.id) === savedId)) return savedId;
    }
  } catch {
    // ignore storage errors
  }
  const byCode = active.find(
    (b) =>
      String((b as any).code || '').toUpperCase() === 'HOPKID-VDR-WAREHOUSE' ||
      String(b.name || '').toUpperCase() === 'HOPKID-VDR-WAREHOUSE'
  );
  if (byCode) return Number(byCode.id);
  const defaultWarehouse = active.find(
    (b) => String((b as any).type || '').toLowerCase().includes('warehouse') && Number((b as any).is_default) === 1
  );
  if (defaultWarehouse) return Number(defaultWarehouse.id);
  const firstWarehouse = active.find((b) => String((b as any).type || '').toLowerCase().includes('warehouse'));
  if (firstWarehouse) return Number(firstWarehouse.id);
  const defaultBranch = active.find((b) => Number((b as any).is_default) === 1);
  if (defaultBranch) return Number(defaultBranch.id);
  return null;
}

interface AuthContextValue {
  user: CrmUser | null;
  branches: BranchOption[];
  activeBranchId: number | null;
  setActiveBranchId: (id: number | null) => void;
  /** Isolated dashboard-only branch/warehouse filter. Other CRM modules must NOT subscribe to this. */
  dashboardBranchId: number | null;
  setDashboardBranchId: (id: number | null) => void;
  financialYear: string;
  setFinancialYear: (fy: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  loading: boolean;
  isAuthenticated: boolean;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  authError: string | null;
  retryAuth: () => void;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string; status?: number; requestId?: string }>;
  storeLogin: (branchId: number, password: string) => Promise<{ ok: boolean; error?: string; status?: number; requestId?: string }>;
  logout: () => void;
  hasPermission: (module: string, action?: keyof PermissionSet) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CrmUser | null>(null);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<number | null>(null);
  const [dashboardBranchId, setDashboardBranchIdState] = useState<number | null>(null);

  const setDashboardBranchId = useCallback(
    (id: number | null) => {
      setDashboardBranchIdState(id);
      if (!isStoreLockedUser(user)) {
        try {
          localStorage.setItem(DASHBOARD_BRANCH_STORAGE_KEY, id === null ? 'ALL' : String(id));
        } catch {
          // ignore storage errors
        }
      }
    },
    [user]
  );
  const [financialYear, setFinancialYear] = useState<string>('2026-2027');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(CRM_SESSION_EXPIRED_REASON_KEY);
    } catch {
      return null;
    }
  });

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
    try {
      sessionStorage.removeItem(CRM_SESSION_EXPIRED_REASON_KEY);
    } catch {
      // ignore
    }
  }, []);

  const clearAuthState = useCallback(() => {
    setToken(null, null);
    setUser(null);
    setBranches([]);
    setActiveBranchId(null);
    setDashboardBranchIdState(null);
    setAuthError(null);
  }, []);

  const bootstrapSession = useCallback(async () => {
    const gen = getSessionGeneration();
    setLoading(true);
    setAuthError(null);
    let token = getToken();
    const refreshToken = getRefreshToken();

    if (!token && !refreshToken) {
      setLoading(false);
      return;
    }

    if (!token && refreshToken) {
      const refreshed = await refreshAccessToken();
      if (gen !== getSessionGeneration()) return;
      if (refreshed.status === 'expired') {
        clearAuthState();
        setSessionExpiredMessage('Your session has expired. Please log in again.');
        setLoading(false);
        return;
      }
      if (refreshed.status === 'error') {
        setAuthError(refreshed.message);
        setLoading(false);
        return;
      }
      token = refreshed.token;
    }

    try {
      const res = await authApi.me();
      if (gen !== getSessionGeneration()) return;
      setUser(res.user);
      setBranches(res.branches || []);
      // HO/Admin users keep activeBranchId=null for global module independence; store users lock to their assigned branch.
      setActiveBranchId(res.user.branchId ? Number(res.user.branchId) : null);
      // Dashboard selector defaults to active default warehouse (or persisted valid choice).
      setDashboardBranchIdState(resolveDefaultDashboardBranchId(res.user, res.branches || []));
      clearSessionExpiredMessage();
    } catch (err: any) {
      if (gen !== getSessionGeneration()) return;
      if (err instanceof CrmAuthError || err?.isAuthError) {
        clearAuthState();
        setSessionExpiredMessage(err.message || 'Your session has expired. Please log in again.');
      } else {
        setAuthError(err?.message || 'Unable to verify session. Please retry.');
      }
    } finally {
      if (gen === getSessionGeneration()) setLoading(false);
    }
  }, [clearAuthState, clearSessionExpiredMessage]);

  useEffect(() => {
    const onExpired = (event: Event) => {
      const detail = (event as CustomEvent<{ reason?: string }>)?.detail;
      clearAuthState();
      setSessionExpiredMessage(detail?.reason || 'Your session has expired. Please log in again.');
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'hopkid_crm_token' && !event.newValue) {
        clearAuthState();
      }
    };
    window.addEventListener(CRM_SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener('storage', onStorage);
    bootstrapSession();
    return () => {
      window.removeEventListener(CRM_SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener('storage', onStorage);
    };
  }, [bootstrapSession, clearAuthState]);

  const login = async (identifier: string, password: string) => {
    try {
      const res = await authApi.login(identifier, password);
      setToken(res.token, res.refreshToken ?? null);
      setUser(res.user);
      setBranches(res.branches || []);
      setActiveBranchId(res.user.branchId ? Number(res.user.branchId) : null);
      setDashboardBranchIdState(resolveDefaultDashboardBranchId(res.user, res.branches || []));
      setAuthError(null);
      clearSessionExpiredMessage();
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Sign in failed',
        status: typeof err?.status === 'number' ? err.status : undefined,
        requestId: err?.requestId,
      };
    }
  };

  const storeLogin = async (branchId: number, password: string) => {
    try {
      const res = await apiRequest<{
        token: string;
        refreshToken?: string;
        user: CrmUser;
        branches: BranchOption[];
      }>('/auth/store-login', {
        method: 'POST',
        body: JSON.stringify({ branchId, password }),
      });
      setToken(res.token, res.refreshToken ?? null);
      setUser(res.user);
      setBranches(res.branches || []);
      setActiveBranchId(branchId);
      setDashboardBranchIdState(branchId);
      setAuthError(null);
      clearSessionExpiredMessage();
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Store sign in failed',
        status: typeof err?.status === 'number' ? err.status : undefined,
        requestId: err?.requestId,
      };
    }
  };

  const logout = () => {
    const accessToken = getToken();
    const refreshToken = getRefreshToken();
    // Clear auth & store context synchronously so header never displays stale store info.
    clearAuthState();
    clearSessionExpiredMessage();
    authApi.logout(refreshToken, accessToken).catch(() => {});
  };

  const hasPermission = (module: string, action: keyof PermissionSet = 'canView') => {
    if (!user) return false;
    if (user.roleName === 'Super Admin') return true;
    const perm = user.permissions?.[module];
    return Boolean(perm && perm[action]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        branches,
        activeBranchId,
        setActiveBranchId,
        dashboardBranchId,
        setDashboardBranchId,
        financialYear,
        setFinancialYear,
        soundEnabled,
        setSoundEnabled,
        loading,
        isAuthenticated: Boolean(user),
        sessionExpiredMessage,
        clearSessionExpiredMessage,
        authError,
        retryAuth: bootstrapSession,
        login,
        storeLogin,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
