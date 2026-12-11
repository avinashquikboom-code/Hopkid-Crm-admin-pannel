import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../services/api';

export interface PermissionSet {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface CrmUser {
  id: number;
  username: string;
  name: string;
  email: string;
  roleId: number;
  roleName: string;
  branchId: number | null;
  warehouseAccess: number[];
  permissions: Record<string, PermissionSet>;
}

export interface BranchOption {
  id: number;
  code: string;
  name: string;
  type: string;
  is_default: number;
}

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
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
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

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<{ user: CrmUser; branches: BranchOption[] }>('/auth/me')
      .then((res) => {
        setUser(res.user);
        setBranches(res.branches || []);
        setActiveBranchId(res.user.branchId || res.branches?.[0]?.id || null);
      })
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (username: string, password: string) => {
    try {
      const res = await apiRequest<{ token: string; user: CrmUser; branches: BranchOption[] }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        }
      );
      setToken(res.token);
      setUser(res.user);
      setBranches(res.branches || []);
      setActiveBranchId(res.user.branchId || res.branches?.[0]?.id || null);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Sign in failed' };
    }
  };

  const logout = () => {
    apiRequest('/auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    setUser(null);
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
        login,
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
