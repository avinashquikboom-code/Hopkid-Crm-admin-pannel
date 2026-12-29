import React from 'react';
import { RiDownload2Line, RiRefreshLine } from '@/shared/components/FaIcons';
import { type AccountingBranch } from '../api';

export const HqPageHeader: React.FC<{
  title: string;
  subtitle?: string;
  loading?: boolean;
  onRefresh?: () => void;
  onExport?: () => void;
  actions?: React.ReactNode;
}> = ({ title, subtitle, loading, onRefresh, onExport, actions }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-extrabold text-[#3C9F89] sm:text-xl">{title}</h1>
        <span className="inline-flex items-center rounded-full border border-[#3C9F89]/25 bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#057A70] uppercase">
          HQ Finance
        </span>
      </div>
      {subtitle && <p className="mt-0.5 text-xs font-medium text-[#6B7280]">{subtitle}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {actions}
      {onExport && (
        <button
          type="button"
          onClick={onExport}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#3C9F89]/35 bg-white px-3.5 text-xs font-bold text-[#057A70] transition hover:bg-[#EBF7F4]"
        >
          <RiDownload2Line className="h-3.5 w-3.5" />
          Export CSV
        </button>
      )}
      {onRefresh && (
        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-bold text-[#374151] transition hover:bg-[#F3F4F6] disabled:opacity-50"
        >
          <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      )}
    </div>
  </div>
);

export const HqFilterBar: React.FC<{
  branches: AccountingBranch[];
  branchId: string;
  onBranchChange: (val: string) => void;
  from?: string;
  to?: string;
  onFromChange?: (val: string) => void;
  onToChange?: (val: string) => void;
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  extra?: React.ReactNode;
}> = ({
  branches,
  branchId,
  onBranchChange,
  from,
  to,
  onFromChange,
  onToChange,
  search,
  onSearchChange,
  searchPlaceholder = 'Search reference, party...',
  extra,
}) => (
  <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
    <div className="min-w-[180px] flex-1">
      <label className="mb-1 block text-[10px] font-bold tracking-wide text-[#6B7280] uppercase">
        Store / Branch (HQ Scope)
      </label>
      <select
        value={branchId}
        onChange={(e) => onBranchChange(e.target.value)}
        className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold text-[#1F2937] outline-none focus:border-[#3C9F89] focus:bg-white"
      >
        <option value="">All Branches (Consolidated HQ)</option>
        {branches.map((b) => (
          <option key={b.id} value={String(b.id)}>
            {b.name} {b.code ? `(${b.code})` : ''}
          </option>
        ))}
      </select>
    </div>

    {onFromChange && (
      <div className="w-full sm:w-auto lg:w-[155px]">
        <label className="mb-1 block text-[10px] font-bold tracking-wide text-[#6B7280] uppercase">
          From Date
        </label>
        <input
          type="date"
          value={from || ''}
          onChange={(e) => onFromChange(e.target.value)}
          className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold text-[#1F2937] outline-none focus:border-[#3C9F89] focus:bg-white"
        />
      </div>
    )}

    {onToChange && (
      <div className="w-full sm:w-auto lg:w-[155px]">
        <label className="mb-1 block text-[10px] font-bold tracking-wide text-[#6B7280] uppercase">
          To Date
        </label>
        <input
          type="date"
          value={to || ''}
          onChange={(e) => onToChange(e.target.value)}
          className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold text-[#1F2937] outline-none focus:border-[#3C9F89] focus:bg-white"
        />
      </div>
    )}

    {onSearchChange && (
      <div className="min-w-[200px] flex-[1.4]">
        <label className="mb-1 block text-[10px] font-bold tracking-wide text-[#6B7280] uppercase">
          Search
        </label>
        <input
          type="text"
          value={search || ''}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold text-[#1F2937] outline-none focus:border-[#3C9F89] focus:bg-white"
        />
      </div>
    )}

    {extra}
  </div>
);

export const HqKpiCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  tone?: 'teal' | 'neutral' | 'amber' | 'rose';
}> = ({ label, value, sub, tone = 'neutral' }) => {
  const valueCls =
    tone === 'teal'
      ? 'text-[#057A70]'
      : tone === 'amber'
        ? 'text-amber-700'
        : tone === 'rose'
          ? 'text-rose-700'
          : 'text-[#1F2937]';

  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
      <p className="text-[11px] font-bold tracking-wide text-[#6B7280] uppercase">{label}</p>
      <p className={`mt-1.5 text-xl font-extrabold tabular-nums ${valueCls}`}>{value}</p>
      {sub && <p className="mt-1 text-[11px] font-medium text-[#6B7280]">{sub}</p>}
    </div>
  );
};

export const HqStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = String(status || '—').toUpperCase();
  const cls =
    ['PAID', 'COMPLETED', 'RECONCILED', 'SETTLED', 'ACTIVE', 'RECORDED'].includes(s)
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : ['PARTIAL', 'PENDING', 'PROCESSING'].includes(s)
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : ['CANCELLED', 'UNPAID', 'OVERDUE', 'FAILED', 'REJECTED'].includes(s)
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#4B5563]';

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${cls}`}>
      {s.replace(/_/g, ' ')}
    </span>
  );
};

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (val: string | number | null | undefined) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
