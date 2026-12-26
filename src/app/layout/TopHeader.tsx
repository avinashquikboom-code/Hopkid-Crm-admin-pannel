import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiCalendarLine,
  RiComputerLine,
  RiLockLine,
  RiLogoutBoxRLine,
  RiMenuLine,
  RiNotification3Line,
  RiSearchLine,
  RiStore2Line,
  RiUserLine,
  RiWifiLine,
  RiWifiOffLine,
} from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { formatCurrency } from '@/shared/lib/format';
import { authApi } from '@/features/auth/api';
import { inventoryApi } from '@/features/inventory/api';
import { posApi } from '@/features/pos/api';

interface TopHeaderProps {
  onOpenMobileSidebar: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ onOpenMobileSidebar }) => {
  const {
    user,
    branches,
    dashboardBranchId,
    setDashboardBranchId,
    financialYear,
    setFinancialYear,
    logout,
  } = useAuth();
  const navigate = useNavigate();

  const [serverOnline, setServerOnline] = useState(true);
  const [productQuery, setProductQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showSearch, setShowSearch] = useState(false);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  useEffect(() => {
    const checkHealth = () => {
      posApi
        .health()
        .then((r) => setServerOnline(Boolean(r?.success)))
        .catch(() => setServerOnline(false));
    };
    checkHealth();
    const timer = setInterval(checkHealth, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    authApi
      .notifications()
      .then((res) => {
        setNotifications(res.items || []);
        setUnreadCount(res.unreadCount || 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!productQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      inventoryApi
        .listVariants(productQuery)
        .then((res) => setSearchResults(res.items || []))
        .catch(() => setSearchResults([]));
    }, 220);
    return () => clearTimeout(timer);
  }, [productQuery]);

  const markAllRead = async () => {
    await authApi.markNotificationsRead().catch(() => {});
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const activeBranch = branches.find((b) => b.id === dashboardBranchId);

  return (
    <header className="sticky top-0 z-30 flex h-14 sm:h-16 w-full max-w-full items-center justify-between gap-2 sm:gap-3 border-b border-[#EBEBEB] bg-white px-2.5 sm:px-4 lg:px-6 no-print">
      <div className="flex items-center gap-1.5 sm:gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="rounded-xl p-2 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#3BA38B] lg:hidden"
          aria-label="Open menu"
        >
          <RiMenuLine className="h-5 w-5" />
        </button>

        {/* Financial Year Selector */}
        <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-2.5 py-1.5">
          <RiCalendarLine className="h-4 w-4 text-[#3BA38B]" />
          <select
            value={financialYear}
            onChange={(e) => setFinancialYear(e.target.value)}
            className="bg-transparent text-xs font-bold text-[#242424] outline-none cursor-pointer"
            aria-label="Financial Year"
          >
            <option value="2026-2027">FY 2026-2027</option>
            <option value="2025-2026">FY 2025-2026</option>
            <option value="2024-2025">FY 2024-2025</option>
          </select>
        </div>

        {/* Warehouse / Branch Selector */}
        {(() => {
          const isStoreLocked = Boolean(
            user?.branchId && !String(user?.roleName || '').toLowerCase().includes('admin')
          );
          return (
            <div className="hidden md:flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-2.5 py-1.5">
              <RiStore2Line className="h-4 w-4 text-[#057A70]" />
              <select
                value={dashboardBranchId ?? ''}
                disabled={isStoreLocked}
                onChange={(e) => {
                  if (!isStoreLocked) setDashboardBranchId(e.target.value ? Number(e.target.value) : null);
                }}
                title={isStoreLocked ? 'Locked to your assigned store' : 'Dashboard location filter (applies only to Dashboard)'}
                className="bg-transparent text-xs font-bold text-[#242424] outline-none cursor-pointer max-w-[130px] lg:max-w-[170px] disabled:cursor-not-allowed disabled:opacity-80"
                aria-label="Dashboard Branch or Warehouse"
              >
                {!isStoreLocked && <option value="">All Warehouses</option>}
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          );
        })()}

        {/* Product Search */}
        <div className="relative flex-1 min-w-0 max-w-sm">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#545454]" />
          <input
            type="text"
            value={productQuery}
            onFocus={() => setShowSearch(true)}
            onBlur={() => setTimeout(() => setShowSearch(false), 180)}
            onChange={(e) => setProductQuery(e.target.value)}
            placeholder="Search product, SKU or barcode..."
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-1.5 pl-9 pr-3 text-xs font-semibold text-[#242424] placeholder:text-[#545454]/70 focus:border-[#3BA38B] focus:bg-white focus:outline-none"
          />
          {showSearch && searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-[#EBEBEB] bg-white p-2 shadow-xl z-40">
              {searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={() => {
                    navigate('/inventory/products');
                    setProductQuery('');
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-[#EBF7F4]"
                >
                  <div>
                    <p className="text-xs font-bold text-[#242424]">{item.product_name}</p>
                    <p className="text-[11px] text-[#545454]">
                      {item.item_code} · {item.barcode} · Stock: {item.stock_qty}
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-[#057A70]">
                    {formatCurrency(item.selling_price)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* POS Shortcut */}
        <button
          type="button"
          onClick={() => navigate('/POS/Pos1')}
          className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-3 py-1.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#057A70] transition-colors cursor-pointer"
        >
          <RiComputerLine className="h-4 w-4" />
          <span className="hidden sm:inline">POS</span>
        </button>

        {/* Server Status */}
        <div
          className={`hidden sm:flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            serverOnline ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-rose-50 text-[#DB1215]'
          }`}
          title={serverOnline ? 'Connected to Hopkid CRM Server' : 'Server unreachable'}
        >
          {serverOnline ? <RiWifiLine className="h-3.5 w-3.5" /> : <RiWifiOffLine className="h-3.5 w-3.5" />}
          <span className="hidden xl:inline">{serverOnline ? 'Online' : 'Offline'}</span>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifs((v) => !v);
              setShowUserMenu(false);
            }}
            className="relative rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] p-2 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#3BA38B]"
            aria-label="Notifications"
          >
            <RiNotification3Line className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#A7144C] px-1 text-[10px] font-extrabold text-white">
                {unreadCount}
              </span>
            )}
          </button>
          {showNotifs && (
            <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-[#EBEBEB] bg-white p-3 shadow-xl z-40">
              <div className="flex items-center justify-between pb-2 border-b border-[#EBEBEB]">
                <span className="text-xs font-extrabold text-[#242424]">Notifications</span>
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[11px] font-bold text-[#3BA38B] hover:underline"
                >
                  Mark all read
                </button>
              </div>
              <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#545454]">No notifications</p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setShowNotifs(false);
                        if (n.link) navigate(n.link);
                      }}
                      className={`w-full rounded-xl p-2.5 text-left transition-colors ${
                        n.is_read ? 'bg-[#F8F8F8]' : 'bg-[#EBF7F4]'
                      } hover:bg-[#EBF7F4]`}
                    >
                      <p className="text-xs font-bold text-[#242424]">{n.title}</p>
                      <p className="text-[11px] text-[#545454] mt-0.5">{n.message}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowUserMenu((v) => !v);
              setShowNotifs(false);
            }}
            className="flex items-center gap-2 rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-1 pl-1.5 pr-2.5 hover:bg-[#EBF7F4] transition-colors"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3BA38B] text-xs font-extrabold text-white">
              {user?.name?.charAt(0).toUpperCase() || 'H'}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-extrabold text-[#242424]">{user?.name}</p>
              <p className="text-[10px] font-bold text-[#545454]">
                {user?.roleName} {activeBranch ? `· ${activeBranch.code}` : ''}
              </p>
            </div>
          </button>

          {showUserMenu && (
            <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-[#EBEBEB] bg-white p-2 shadow-xl z-40">
              <div className="border-b border-[#EBEBEB] px-3 py-2">
                <p className="text-xs font-extrabold text-[#242424]">{user?.name}</p>
                <p className="text-[11px] text-[#545454]">{user?.email}</p>
                <span className="mt-1 inline-block rounded-full bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold text-[#057A70]">
                  {user?.roleName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(false);
                  navigate('/users/rights');
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4]"
              >
                <RiUserLine className="h-4 w-4 text-[#3BA38B]" />
                Profile & Permissions
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(false);
                  navigate('/settings/change-password');
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer"
              >
                <RiLockLine className="h-4 w-4 text-[#3BA38B]" />
                Change Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(false);
                  setShowNotifs(false);
                  logout();
                  navigate('/user/userlogin', { replace: true });
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#DB1215] hover:bg-rose-50"
              >
                <RiLogoutBoxRLine className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
