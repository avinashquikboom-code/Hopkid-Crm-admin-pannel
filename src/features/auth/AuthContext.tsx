import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, CRM_SESSION_EXPIRED_EVENT, CRM_SESSION_EXPIRED_REASON_KEY, CrmAuthError, getRefreshToken, getSessionGeneration, getToken, refreshAccessToken, setToken } from '@/shared/api/client';
import type { BranchOption, CrmUser, PermissionSet } from '@/schemas';
import { authApi } from './api';

interface AuthContextValue {
  user: CrmUser | null;
  branches: BranchOption[];
  activeBranchId: number | null;
  setActiveBranchId: (id: number | null) => void;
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
      // HO/Admin users default to All Warehouses (null); store users lock to their assigned branch.
      setActiveBranchId(res.user.branchId ? Number(res.user.branchId) : null);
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
