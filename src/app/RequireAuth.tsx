import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';

export const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading, authError, retryAuth, logout } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F7] text-sm font-bold text-[#057A70]">
        Loading Hopkid CRM...
      </div>
    );
  }
  if (!isAuthenticated && authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F7] p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#EBEBEB] bg-white p-6 text-center shadow-sm">
          <h2 className="text-lg font-extrabold text-[#242424]">Unable to Verify Session</h2>
          <p className="mt-2 text-xs font-semibold text-[#545454]">{authError}</p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={retryAuth}
              className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white hover:bg-[#057A70]"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/user/userlogin" replace />;
  }
  return <>{children}</>;
};
