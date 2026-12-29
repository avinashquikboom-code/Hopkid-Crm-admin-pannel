import React from 'react';
import * as XLSX from 'xlsx';
import { RiDownload2Line, RiPrinterLine, RiRefreshLine } from '@/shared/components/FaIcons';

export const FY_OPTIONS = ['FY 2026-27', 'FY 2025-26', 'FY 2024-25'];

export const AuditHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: string;
  loading?: boolean;
  onRefresh?: () => void;
  onExportExcel?: () => void;
  onPrintPdf?: () => void;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge = 'Audit & Compliance', loading, onRefresh, onExportExcel, onPrintPdf, actions }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 no-print">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-extrabold text-[#3C9F89] sm:text-xl">{title}</h1>
        <span className="inline-flex items-center rounded-full border border-[#3C9F89]/25 bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#057A70] uppercase">
          {badge}
        </span>
      </div>
      {subtitle && <p className="mt-0.5 text-xs font-medium text-[#6B7280]">{subtitle}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {actions}
      {onPrintPdf && (
        <button
          type="button"
          onClick={onPrintPdf}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6]"
        >
          <RiPrinterLine className="h-3.5 w-3.5" />
          PDF / Print
        </button>
      )}
      {onExportExcel && (
        <button
          type="button"
          onClick={onExportExcel}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#3C9F89]/35 bg-white px-3.5 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4]"
        >
          <RiDownload2Line className="h-3.5 w-3.5" />
          Export Excel
        </button>
      )}
      {onRefresh && (
        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50"
        >
          <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      )}
    </div>
  </div>
);

export const SeverityBadge: React.FC<{ severity: string }> = ({ severity }) => {
  const s = String(severity || 'LOW').toUpperCase();
  const cls =
    s === 'CRITICAL'
      ? 'border-rose-300 bg-rose-100 text-rose-800'
      : s === 'HIGH'
        ? 'border-rose-200 bg-rose-50 text-rose-700'
        : s === 'MEDIUM'
          ? 'border-amber-200 bg-amber-50 text-amber-800'
          : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#4B5563]';
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase ${cls}`}>
      {s}
    </span>
  );
};

export const AuditStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = String(status || 'PENDING').toUpperCase();
  const cls =
    ['COMPLETED', 'CLOSED', 'COMPLIANT', 'FILED', 'MATCHED', 'RECONCILED', 'RESOLVED'].includes(s)
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : ['IN_PROGRESS', 'SUBMITTED_FOR_CA', 'PLANNED', 'CA_REVIEW'].includes(s)
        ? 'border-[#3C9F89]/30 bg-[#EBF7F4] text-[#057A70]'
        : ['OVERDUE', 'VARIANCE', 'CRITICAL', 'RESTRICTED'].includes(s)
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-amber-200 bg-amber-50 text-amber-800';
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${cls}`}>
      {s.replace(/_/g, ' ')}
    </span>
  );
};

export const AuditKpi: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  tone?: 'teal' | 'amber' | 'rose' | 'neutral';
}> = ({ label, value, sub, tone = 'neutral' }) => {
  const cls =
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
      <p className={`mt-1 text-xl font-extrabold tabular-nums ${cls}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[11px] font-medium text-[#6B7280]">{sub}</p>}
    </div>
  );
};

export function exportWorkbook(filename: string, sheets: { name: string; rows: Record<string, any>[] }[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const safeRows = s.rows.length > 0 ? s.rows : [{ Message: 'No records available' }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}
