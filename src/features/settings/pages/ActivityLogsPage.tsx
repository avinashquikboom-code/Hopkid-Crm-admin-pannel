import React, { useCallback, useEffect, useState } from 'react';
import {
  RiArrowRightSLine,
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiHistoryLine,
  RiRefreshLine,
  RiSearchLine,
  RiShieldCheckLine,
  RiUserLine,
} from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { formatNumber } from '@/shared/lib/format';
import { activityLogsApi } from '@/features/settings/api';

interface ActivityLogItem {
  id: number;
  actorUserId: number | null;
  actorName: string;
  action: string;
  module: string;
  entityType: string | null;
  entityId: string | null;
  description: string;
  oldValues: Record<string, any> | null;
  newValues: Record<string, any> | null;
  status: string;
  ipAddress: string | null;
  userAgent: string | null;
  branchId: number | null;
  branchName: string | null;
  requestId: string | null;
  metadata: Record<string, any>;
  createdAt: string;
}

interface ActivityStats {
  totalActivities: number;
  successCount: number;
  failedCount: number;
  loginEvents: number;
  byModule: { module: string; count: number }[];
  mostActiveUsers: { actorId: number | null; actorName: string; count: number }[];
  filterOptions: {
    modules: string[];
    actions: string[];
  };
}

const ACTION_BADGE_STYLES: Record<string, string> = {
  CREATE: 'bg-[#EBF7F4] text-[#057A70]',
  UPDATE: 'bg-[#FEF3C7] text-[#92400E]',
  DELETE: 'bg-[#FFF2F6] text-[#A7144C]',
  LOGIN_SUCCESS: 'bg-[#EBF7F4] text-[#057A70]',
  LOGIN_FAILURE: 'bg-[#FFF2F6] text-[#A7144C]',
  REFRESH_FAILURE: 'bg-[#FFF2F6] text-[#A7144C]',
  SESSION_EXPIRED: 'bg-[#FFF2F6] text-[#A7144C]',
  LOGOUT: 'bg-[#F1F5F9] text-[#475569]',
};

export const ActivityLogsPage: React.FC = () => {
  const { branches } = useAuth();

  const [items, setItems] = useState<ActivityLogItem[]>([]);
  const [stats, setStats] = useState<ActivityStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [selectedLog, setSelectedLog] = useState<ActivityLogItem | null>(null);

  const buildQuery = useCallback(
    (includePagination = true) => {
      const qs = new URLSearchParams();
      if (includePagination) {
        qs.set('page', String(page));
        qs.set('limit', '20');
      }
      if (search.trim()) qs.set('search', search.trim());
      if (moduleFilter) qs.set('module', moduleFilter);
      if (actionFilter) qs.set('action', actionFilter);
      if (statusFilter) qs.set('status', statusFilter);
      if (branchFilter) qs.set('branchId', branchFilter);
      if (userFilter) qs.set('userId', userFilter);
      if (fromDate) qs.set('fromDate', fromDate);
      if (toDate) qs.set('toDate', toDate);
      return qs.toString();
    },
    [page, search, moduleFilter, actionFilter, statusFilter, branchFilter, userFilter, fromDate, toDate]
  );

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, statsRes] = await Promise.all([
        activityLogsApi.list(buildQuery(true)),
        activityLogsApi.stats(buildQuery(false)),
      ]);
      const listData = listRes.data || listRes;
      const statsData = statsRes.data || statsRes;
      setItems(listData.items || []);
      setTotal(Number(listData.pagination?.total || 0));
      setTotalPages(Number(listData.pagination?.totalPages || 1));
      setStats(statsData);
    } catch (err: any) {
      setError(err?.message || 'Failed to load activity logs');
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleOpenDetail = async (item: ActivityLogItem) => {
    setSelectedLog(item);
    try {
      const res = await activityLogsApi.get(item.id);
      const detail = res.data || res.item;
      if (detail) setSelectedLog(detail);
    } catch {
      // Keep list snapshot if detail fetch fails
    }
  };

  const resetFilters = () => {
    setSearch('');
    setModuleFilter('');
    setActionFilter('');
    setStatusFilter('');
    setBranchFilter('');
    setUserFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const formatTimestamp = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
            Admin Activity Logs
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#545454]">
            Append-only audit trail across authentication, POS, inventory, and user permissions
          </p>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#242424] transition-colors hover:bg-[#EBF7F4] disabled:opacity-60"
        >
          <RiRefreshLine className={`h-4 w-4 text-[#3C9F89] ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3B8CC] bg-[#FFF2F6] px-4 py-3 text-xs font-semibold text-[#A7144C]">
          <div className="flex items-center gap-2">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadLogs}
            className="rounded-xl bg-[#A7144C] px-3 py-1.5 font-bold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[11px] font-bold text-[#057A70]">
              Total Activities
            </span>
            <RiHistoryLine className="h-4 w-4 text-[#3C9F89]" />
          </div>
          <p className="mt-3 text-xl font-extrabold text-[#242424] tabular-nums">
            {formatNumber(stats?.totalActivities ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="rounded-lg bg-[#EBF7F4] px-2 py-0.5 text-[11px] font-bold text-[#057A70]">
              Successful Actions
            </span>
            <RiCheckLine className="h-4 w-4 text-[#057A70]" />
          </div>
          <p className="mt-3 text-xl font-extrabold text-[#057A70] tabular-nums">
            {formatNumber(stats?.successCount ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="rounded-lg bg-[#FFF2F6] px-2 py-0.5 text-[11px] font-bold text-[#A7144C]">
              Failed Actions
            </span>
            <RiErrorWarningLine className="h-4 w-4 text-[#A7144C]" />
          </div>
          <p className="mt-3 text-xl font-extrabold text-[#A7144C] tabular-nums">
            {formatNumber(stats?.failedCount ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="rounded-lg bg-[#CECAF5] px-2 py-0.5 text-[11px] font-bold text-[#242424]">
              Login &amp; Auth Events
            </span>
            <RiShieldCheckLine className="h-4 w-4 text-[#3C9F89]" />
          </div>
          <p className="mt-3 text-xl font-extrabold text-[#242424] tabular-nums">
            {formatNumber(stats?.loginEvents ?? 0)}
          </p>
        </div>
      </div>

      {/* Top Users & Module Breakdown */}
      {stats && (stats.mostActiveUsers.length > 0 || stats.byModule.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-extrabold text-[#242424]">Most Active Users</h2>
            <div className="flex flex-wrap gap-2">
              {stats.mostActiveUsers.map((u, i) => (
                <button
                  key={`${u.actorId ?? 'sys'}-${i}`}
                  type="button"
                  onClick={() => {
                    if (u.actorId) {
                      setUserFilter(String(u.actorId));
                      setPage(1);
                    }
                  }}
                  className="flex items-center gap-2 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#242424] hover:border-[#3C9F89]"
                >
                  <RiUserLine className="h-3.5 w-3.5 text-[#3C9F89]" />
                  <span>{u.actorName}</span>
                  <span className="rounded-md bg-[#EBF7F4] px-1.5 py-0.5 text-[10px] font-bold text-[#057A70]">
                    {u.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-extrabold text-[#242424]">Activity by Module</h2>
            <div className="flex flex-wrap gap-2">
              {stats.byModule.map((m) => (
                <button
                  key={m.module}
                  type="button"
                  onClick={() => {
                    setModuleFilter(m.module);
                    setPage(1);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#242424] hover:border-[#3C9F89]"
                >
                  <span>{m.module}</span>
                  <span className="rounded-md bg-[#EBF7F4] px-1.5 py-0.5 text-[10px] font-bold text-[#057A70]">
                    {m.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search description, actor, IP..."
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>

          <select
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="">All Modules</option>
            {(stats?.filterOptions?.modules || []).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="">All Actions</option>
            {(stats?.filterOptions?.actions || []).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="">All Statuses</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="FAILURE">FAILURE</option>
          </select>

          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={userFilter}
            onChange={(e) => {
              setUserFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          >
            <option value="">All Users</option>
            {(stats?.mostActiveUsers || [])
              .filter((u) => u.actorId)
              .map((u) => (
                <option key={String(u.actorId)} value={String(u.actorId)}>
                  {u.actorName}
                </option>
              ))}
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            aria-label="From date"
            className="rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
          />

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              aria-label="To date"
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89]"
            />
            <button
              type="button"
              onClick={resetFilters}
              className="shrink-0 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Activity Table */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between text-xs font-semibold text-[#545454]">
          <span>Showing {items.length} of {formatNumber(total)} records</span>
          <span>Click any row to inspect change diff &amp; request metadata</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] text-[11px] font-extrabold uppercase text-[#545454]">
                <th className="py-2.5 pr-3">Description</th>
                <th className="py-2.5 px-3">Admin / User</th>
                <th className="py-2.5 px-3">Module</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Branch</th>
                <th className="py-2.5 px-3">IP Address</th>
                <th className="py-2.5 pl-3 text-right">Date &amp; Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center font-semibold text-[#545454]">
                    Loading activity logs...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center font-semibold text-[#545454]">
                    No activity logs match the selected filters.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => handleOpenDetail(item)}
                    className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="py-3 pr-3 font-semibold text-[#242424]">{item.description}</td>
                    <td className="py-3 px-3 font-bold text-[#057A70]">{item.actorName}</td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">{item.module}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          ACTION_BADGE_STYLES[item.action] || 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        {item.action}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          item.status === 'FAILURE'
                            ? 'bg-[#FFF2F6] text-[#A7144C]'
                            : 'bg-[#EBF7F4] text-[#057A70]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#545454]">
                      {item.branchName || 'All / Global'}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#545454]">
                      {item.ipAddress || '—'}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-[#545454]">
                      {formatTimestamp(item.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-[#EBEBEB] pt-3 text-xs font-semibold text-[#545454]">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[#EBEBEB] px-3 py-1 font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex items-center gap-1 rounded-lg border border-[#EBEBEB] px-3 py-1 font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-40"
              >
                Next
                <RiArrowRightSLine className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Slide-over Detail Drawer */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4">
              <div>
                <h3 className="font-brand text-lg font-extrabold text-[#242424]">
                  Activity Log #{selectedLog.id}
                </h3>
                <p className="text-xs font-semibold text-[#545454]">
                  {formatTimestamp(selectedLog.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-1.5 text-[#545454] hover:bg-[#F8FAFC]"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] p-3.5">
                <span className="text-[11px] font-bold uppercase text-[#545454]">Description</span>
                <p className="mt-1 text-sm font-bold text-[#242424]">{selectedLog.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#EBEBEB] p-3">
                  <span className="text-[11px] font-bold text-[#545454]">Actor</span>
                  <p className="mt-1 font-bold text-[#242424]">{selectedLog.actorName}</p>
                </div>
                <div className="rounded-xl border border-[#EBEBEB] p-3">
                  <span className="text-[11px] font-bold text-[#545454]">Module &amp; Action</span>
                  <p className="mt-1 font-bold text-[#057A70]">
                    {selectedLog.module} · {selectedLog.action}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EBEBEB] p-3">
                  <span className="text-[11px] font-bold text-[#545454]">Entity</span>
                  <p className="mt-1 font-bold text-[#242424]">
                    {selectedLog.entityType || '—'} {selectedLog.entityId ? `#${selectedLog.entityId}` : ''}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EBEBEB] p-3">
                  <span className="text-[11px] font-bold text-[#545454]">Status</span>
                  <p className="mt-1 font-bold text-[#242424]">{selectedLog.status}</p>
                </div>
              </div>

              {(selectedLog.oldValues || selectedLog.newValues) && (
                <div className="space-y-3">
                  <h4 className="text-xs font-extrabold uppercase text-[#545454]">
                    Change Comparison (Sensitive Fields Masked)
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#EBEBEB] bg-[#FFF2F6]/40 p-3">
                      <span className="text-[11px] font-bold text-[#A7144C]">Before (Old Values)</span>
                      <pre className="mt-1.5 overflow-x-auto text-[11px] font-medium text-[#242424]">
                        {selectedLog.oldValues
                          ? JSON.stringify(selectedLog.oldValues, null, 2)
                          : '—'}
                      </pre>
                    </div>
                    <div className="rounded-xl border border-[#EBEBEB] bg-[#EBF7F4]/50 p-3">
                      <span className="text-[11px] font-bold text-[#057A70]">After (New Values)</span>
                      <pre className="mt-1.5 overflow-x-auto text-[11px] font-medium text-[#242424]">
                        {selectedLog.newValues
                          ? JSON.stringify(selectedLog.newValues, null, 2)
                          : '—'}
                      </pre>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-[#EBEBEB] p-3 space-y-1.5">
                <h4 className="text-[11px] font-extrabold uppercase text-[#545454]">
                  Request Metadata
                </h4>
                <p>
                  <span className="font-semibold text-[#545454]">IP Address: </span>
                  <span className="font-mono text-[#242424]">{selectedLog.ipAddress || '—'}</span>
                </p>
                <p>
                  <span className="font-semibold text-[#545454]">Branch: </span>
                  <span className="text-[#242424]">{selectedLog.branchName || 'Global'}</span>
                </p>
                <p>
                  <span className="font-semibold text-[#545454]">Request ID: </span>
                  <span className="font-mono text-[#242424]">{selectedLog.requestId || '—'}</span>
                </p>
                {selectedLog.userAgent && (
                  <p className="break-all">
                    <span className="font-semibold text-[#545454]">User Agent: </span>
                    <span className="text-[#242424]">{selectedLog.userAgent}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
