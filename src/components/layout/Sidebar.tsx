import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  RiArrowDownSLine,
  RiCloseLine,
  RiMenuFoldLine,
  RiMenuUnfoldLine,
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
    <div className="font-body flex h-full flex-col border-r border-[#EBEBEB] bg-white text-[#242424] select-none">
      {/* Top Brand & Sidebar Toggle */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-[#EBEBEB] ${
          collapsed && !isMobile ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {(!collapsed || isMobile) && (
          <div className="flex min-w-0 items-center gap-2 overflow-hidden">
            <img
              src="/hopkid-wordmark.png"
              alt="Hopkid"
              className="h-7 w-auto shrink-0 object-contain"
            />
            <span className="font-brand shrink-0 rounded-md bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#057A70]">
              ERP · CRM
            </span>
          </div>
        )}
        {isMobile ? (
          <button
            onClick={onCloseMobile}
            className="shrink-0 rounded-lg p-1.5 text-[#545454] transition-colors hover:bg-[#F5F5F5] hover:text-[#242424] cursor-pointer"
            aria-label="Close sidebar"
          >
            <RiCloseLine className="h-5 w-5" />
          </button>
        ) : (
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex shrink-0 rounded-lg p-1.5 text-[#545454] transition-colors hover:bg-[#EBF7F4] hover:text-[#057A70] cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <RiMenuUnfoldLine className="h-5 w-5" /> : <RiMenuFoldLine className="h-5 w-5" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 py-3 space-y-1">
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
                className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  collapsed && !isMobile ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-[#EBF7F4] font-bold text-[#057A70]'
                    : 'font-semibold text-[#545454] hover:bg-[#F5F5F5] hover:text-[#242424]'
                }`}
                title={collapsed && !isMobile ? group.label : undefined}
              >
                {active && (
                  <span className="absolute top-1.5 bottom-1.5 -left-3 w-1 rounded-r-full bg-[#3BA38B]" />
                )}
                <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-[#3BA38B]' : 'text-[#6B7280]'}`} />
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
                aria-expanded={isOpen}
                className={`relative flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer ${
                  collapsed && !isMobile ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-[#EBF7F4]/70 font-bold text-[#057A70]'
                    : 'font-semibold text-[#545454] hover:bg-[#F5F5F5] hover:text-[#242424]'
                }`}
                title={collapsed && !isMobile ? group.label : undefined}
              >
                {active && (
                  <span className="absolute top-1.5 bottom-1.5 -left-3 w-1 rounded-r-full bg-[#3BA38B]" />
                )}
                <span className="flex items-center gap-3 truncate">
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-[#3BA38B]' : 'text-[#6B7280]'}`} />
                  {(!collapsed || isMobile) && <span className="truncate">{group.label}</span>}
                </span>
                {(!collapsed || isMobile) && (
                  <RiArrowDownSLine
                    className={`h-4 w-4 shrink-0 text-[#6B7280] transition-transform duration-200 ${
                      isOpen ? 'rotate-0' : '-rotate-90'
                    }`}
                  />
                )}
              </button>

              {(!collapsed || isMobile) && group.children && (
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="ml-4 mt-0.5 space-y-0.5 border-l border-[#E5E7EB] pl-3 py-0.5">
                      {group.children.map((child) => (
                        <NavLink
                          key={child.path}
                          to={child.path}
                          onClick={isMobile ? onCloseMobile : undefined}
                          className={({ isActive }) =>
                            `block rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                              isActive
                                ? 'bg-[#EBF7F4] font-bold text-[#057A70]'
                                : 'font-medium text-[#545454] hover:bg-[#F5F5F5] hover:text-[#242424]'
                            }`
                          }
                        >
                          {child.label}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer Tag */}
      {(!collapsed || isMobile) && (
        <div className="flex items-center justify-between border-t border-[#EBEBEB] px-4 py-2.5 text-[11px] font-medium text-[#6B7280]">
          <span>Hopkid Retail ERP</span>
          <span className="rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B5563]">v2.0</span>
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
