import React, { Suspense, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { PageLoading } from '@/shared/components/PageLoading';
import { useAuth } from '@/features/auth/AuthContext';
import { isCashierPathAllowed, isCashierRole } from '@/features/auth/roleUtils';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { HopKidAiWidget } from '@/features/hopkid-ai/HopKidAiWidget';

export const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const cashierBlocked = isCashierRole(user) && !isCashierPathAllowed(pathname);

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-clip bg-[#F7F7F7] text-[#242424]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        }`}
      >
        <TopHeader onOpenMobileSidebar={() => setMobileOpen(true)} />
        <main className="flex-1 w-full min-w-0 p-3 sm:p-4 lg:p-6">
          <div className="mx-auto w-full max-w-[1560px] min-w-0">
            <Suspense fallback={<PageLoading />}>
              {cashierBlocked ? (
                <div className="mx-auto max-w-md rounded-2xl border border-[#EBEBEB] bg-white p-8 text-center shadow-sm space-y-3">
                  <h2 className="font-brand text-xl font-extrabold text-[#242424]">Access Restricted</h2>
                  <p className="text-xs font-semibold text-[#545454]">
                    This module is not available for Cashier accounts. Please use POS Billing or contact your administrator.
                  </p>
                  <div className="flex justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => navigate('/Dashboard/Index')}
                      className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer"
                    >
                      Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/POS/Pos1')}
                      className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white hover:bg-[#057A70] cursor-pointer"
                    >
                      POS Billing
                    </button>
                  </div>
                </div>
              ) : (
                <Outlet />
              )}
            </Suspense>
          </div>
        </main>
      </div>
      <HopKidAiWidget />
    </div>
  );
};
