import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, CRM_SESSION_EXPIRED_EVENT, CRM_SESSION_EXPIRED_REASON_KEY, CrmAuthError, getRefreshToken, getToken, refreshAccessToken, setToken } from '@/shared/api/client';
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

  const bootstrapSession = useCallback(async () => {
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
      if (refreshed.status === 'expired') {
        setToken(null, null);
        setUser(null);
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
      setUser(res.user);
      setBranches(res.branches || []);
      setActiveBranchId(res.user.branchId || res.branches?.[0]?.id || null);
      clearSessionExpiredMessage();
    } catch (err: any) {
      if (err instanceof CrmAuthError || err?.isAuthError) {
        setToken(null, null);
        setUser(null);
        setSessionExpiredMessage(err.message || 'Your session has expired. Please log in again.');
      } else {
        setAuthError(err?.message || 'Unable to verify session. Please retry.');
      }
    } finally {
      setLoading(false);
    }
  }, [clearSessionExpiredMessage]);

  useEffect(() => {
    const onExpired = (event: Event) => {
      const detail = (event as CustomEvent<{ reason?: string }>)?.detail;
      setToken(null, null);
      setUser(null);
      setBranches([]);
      setActiveBranchId(null);
      setSessionExpiredMessage(detail?.reason || 'Your session has expired. Please log in again.');
    };
    window.addEventListener(CRM_SESSION_EXPIRED_EVENT, onExpired);
    bootstrapSession();
    return () => window.removeEventListener(CRM_SESSION_EXPIRED_EVENT, onExpired);
  }, [bootstrapSession]);

  const login = async (identifier: string, password: string) => {
    try {
      const res = await authApi.login(identifier, password);
      setToken(res.token, res.refreshToken ?? null);
      setUser(res.user);
      setBranches(res.branches || []);
      setActiveBranchId(res.user.branchId || res.branches?.[0]?.id || null);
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
    const refreshToken = getRefreshToken();
    authApi.logout(refreshToken).catch(() => {});
    setToken(null, null);
    setUser(null);
    setBranches([]);
    setActiveBranchId(null);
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
