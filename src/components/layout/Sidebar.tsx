import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiCloseLine,
  RiMenuFoldLine,
  RiMenuUnfoldLine,
  RiVipCrownFill,
} from '@remixicon/react';
import { SIDEBAR_NAV, type NavGroup } from '../../config/navigation';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const EXPANDED_STORAGE_KEY = 'hopkid_crm_expanded_menus';

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { pathname } = useLocation();
  const { hasPermission } = useAuth();

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(EXPANDED_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return { masters: true, inventory: true, pos: true };
  });

  useEffect(() => {
    try {
      localStorage.setItem(EXPANDED_STORAGE_KEY, JSON.stringify(expanded));
    } catch {
      // ignore
    }
  }, [expanded]);

  useEffect(() => {
    for (const group of SIDEBAR_NAV) {
      if (group.children?.some((c) => pathname === c.path || pathname.startsWith(c.path + '/'))) {
        setExpanded((prev) => ({ ...prev, [group.id]: true }));
      }
    }
  }, [pathname]);

  const toggleGroup = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const visibleGroups = SIDEBAR_NAV.filter((g) => hasPermission(g.module, 'canView'));

  const isGroupActive = (group: NavGroup) => {
    if (group.path && (pathname === group.path || (group.id === 'dashboard' && pathname === '/'))) {
      return true;
    }
    return Boolean(group.children?.some((c) => pathname === c.path || pathname.startsWith(c.path + '/')));
  };

  const renderContent = (isMobile: boolean) => (
    <div
      className="flex h-full flex-col text-white select-none"
      style={{ background: 'linear-gradient(180deg, #3BA38B 0%, #057A70 100%)' }}
    >
      {/* Top Brand */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/15 px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <RiVipCrownFill className="h-5 w-5 text-[#FABF14]" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="truncate">
              <span className="text-xl font-extrabold tracking-tight text-white">
                Hop<span className="text-[#FABF14]">kid</span>
              </span>
              <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-100/90 leading-none">
                Retail ERP & CRM
              </p>
            </div>
          )}
        </div>
        {isMobile ? (
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
            aria-label="Close sidebar"
          >
            <RiCloseLine className="h-5 w-5" />
          </button>
        ) : (
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <RiMenuUnfoldLine className="h-5 w-5" /> : <RiMenuFoldLine className="h-5 w-5" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="sidebar-scroll flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {visibleGroups.map((group) => {
          const Icon = group.icon;
          const active = isGroupActive(group);
          const isOpen = Boolean(expanded[group.id]);

          if (group.path && !group.children) {
            return (
              <NavLink
                key={group.id}
                to={group.path}
                onClick={isMobile ? onCloseMobile : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition-all ${
                  active
                    ? 'bg-white text-[#057A70] shadow-sm'
                    : 'text-white/90 hover:bg-white/15 hover:text-white'
                }`}
                title={collapsed && !isMobile ? group.label : undefined}
              >
                <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#3BA38B]' : 'text-white/90'}`} />
                {(!collapsed || isMobile) && <span className="truncate">{group.label}</span>}
              </NavLink>
            );
          }

          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  if (collapsed && !isMobile) {
                    onToggleCollapse();
                    setExpanded((prev) => ({ ...prev, [group.id]: true }));
                  } else {
                    toggleGroup(group.id);
                  }
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-bold transition-all ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'text-white/90 hover:bg-white/12 hover:text-white'
                }`}
                title={collapsed && !isMobile ? group.label : undefined}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="h-5 w-5 shrink-0" />
                  {(!collapsed || isMobile) && <span className="truncate">{group.label}</span>}
                </span>
                {(!collapsed || isMobile) &&
                  (isOpen ? (
                    <RiArrowDownSLine className="h-4 w-4 shrink-0 text-white/80" />
                  ) : (
                    <RiArrowRightSLine className="h-4 w-4 shrink-0 text-white/80" />
                  ))}
              </button>

              {(!collapsed || isMobile) && isOpen && group.children && (
                <div className="ml-4 space-y-0.5 border-l border-white/20 pl-3 py-0.5">
                  {group.children.map((child) => (
                    <NavLink
                      key={child.path}
                      to={child.path}
                      onClick={isMobile ? onCloseMobile : undefined}
                      className={({ isActive }) =>
                        `block rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition-all ${
                          isActive
                            ? 'bg-white text-[#057A70] font-bold shadow-xs'
                            : 'text-emerald-50/90 hover:bg-white/12 hover:text-white'
                        }`
                      }
                    >
                      {child.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer Tag */}
      {(!collapsed || isMobile) && (
        <div className="border-t border-white/15 px-4 py-2.5 text-[11px] font-semibold text-emerald-100/80">
          Hopkid Retail ERP v2.0
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
