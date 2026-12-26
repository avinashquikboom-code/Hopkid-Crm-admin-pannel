import React from 'react';
import { RiArrowLeftSLine, RiArrowRightSLine, RiSearchLine } from '@remixicon/react';

/* ── 1. PrimaryButton / Button ─────────────────────────────────────────────── */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'export' | 'cancel';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-[#3C9F89] text-white hover:bg-[#278B77] border border-transparent shadow-sm',
  secondary: 'bg-white text-[#3C9F89] border border-[#3C9F89] hover:bg-[#EBF7F4]',
  danger: 'bg-[#DC3545] text-white hover:bg-[#B02A37] border border-transparent shadow-sm',
  export: 'bg-white text-[#278B77] border border-[#3C9F89] hover:bg-[#EBF7F4]',
  cancel: 'bg-[#F7F7F7] text-[#30343B] border border-[#E5E7EB] hover:bg-[#EFEFEF]',
};

export interface PrimaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] px-4 text-xs font-extrabold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${className}`}
    {...props}
  />
);

/* ── 2. PageHeader ─────────────────────────────────────────────────────────── */
export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, actions, className = '' }) => (
  <div className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${className}`}>
    <div className="min-w-0">
      <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#E43D78]">{title}</h1>
      {subtitle && <p className="mt-0.5 text-xs font-medium text-[#6B7280]">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/* ── 3. SearchInput ────────────────────────────────────────────────────────── */
export interface SearchInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  containerClassName?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({ containerClassName = '', className = '', ...props }) => (
  <div className={`relative w-full min-w-0 sm:w-72 ${containerClassName}`}>
    <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
    <input
      type="text"
      className={`h-9 w-full rounded-[10px] border border-[#E5E7EB] bg-white pl-9 pr-3 text-xs font-semibold text-[#30343B] placeholder:text-[#6B7280] outline-none transition focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15 ${className}`}
      {...props}
    />
  </div>
);

/* ── 4. TableToolbar ───────────────────────────────────────────────────────── */
export interface TableToolbarProps {
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  pageSizes?: number[];
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  extra?: React.ReactNode;
}

export const TableToolbar: React.FC<TableToolbarProps> = ({
  pageSize,
  onPageSizeChange,
  pageSizes = [10, 25, 50, 100],
  search,
  onSearchChange,
  searchPlaceholder = 'Search here...',
  extra,
}) => (
  <div className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex flex-wrap items-center gap-2.5">
      {pageSize !== undefined && onPageSizeChange && (
        <label className="flex items-center gap-2 text-xs font-semibold text-[#6B7280]">
          <span>Show entries</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-xs font-bold text-[#30343B] outline-none focus:border-[#3C9F89]"
          >
            {pageSizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
      {extra}
    </div>
    {search !== undefined && onSearchChange && (
      <SearchInput
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={searchPlaceholder}
      />
    )}
  </div>
);

/* ── 5. StatusBadge ────────────────────────────────────────────────────────── */
export type StatusTone = 'success' | 'danger' | 'warning' | 'neutral' | 'info';

const STATUS_TONES: Record<StatusTone, string> = {
  success: 'bg-[#EBF7F4] text-[#159B72] border-[#159B72]/25',
  danger: 'bg-rose-50 text-[#DC3545] border-[#DC3545]/25',
  warning: 'bg-amber-50 text-[#B47D00] border-[#E5A000]/30',
  info: 'bg-[#EBF7F4] text-[#278B77] border-[#3C9F89]/25',
  neutral: 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]',
};

export const StatusBadge: React.FC<{ tone?: StatusTone; children: React.ReactNode; className?: string }> = ({
  tone = 'neutral',
  children,
  className = '',
}) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${STATUS_TONES[tone]} ${className}`}
  >
    {children}
  </span>
);

/* ── 6. DataTable ──────────────────────────────────────────────────────────── */
export interface DataTableColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  render?: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: Array<DataTableColumn<T>>;
  rows: T[];
  rowKey: (row: T, index: number) => React.Key;
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  minWidthClass?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error = null,
  emptyText = 'No data found',
  minWidthClass = 'min-w-[720px]',
}: DataTableProps<T>) {
  const alignCls = (a?: 'left' | 'center' | 'right') =>
    a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left';

  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${minWidthClass} text-xs`}>
        <thead className="border-y border-[#E5E7EB] bg-[#FFF8F2] text-[11px] font-extrabold uppercase tracking-wide text-[#E43D78]">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`whitespace-nowrap px-4 py-3 ${alignCls(c.align)}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E7EB]">
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center font-semibold text-[#6B7280]">
                Loading...
              </td>
            </tr>
          ) : error ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center font-semibold text-[#DC3545]">
                {error}
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center font-semibold text-[#6B7280]">
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr key={rowKey(row, idx)} className="bg-white transition even:bg-[#FAFAFA] hover:bg-[#F5FAF8]">
                {columns.map((c) => (
                  <td key={c.key} className={`px-4 py-3 text-[#30343B] ${alignCls(c.align)}`}>
                    {c.render ? c.render(row, idx) : String((row as Record<string, unknown>)[c.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ── 7. Pagination ─────────────────────────────────────────────────────────── */
export interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (next: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ page, totalPages, total, pageSize, onPageChange }) => {
  const safeTotalPages = Math.max(1, totalPages);
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  const pages: number[] = [];
  const winEnd = Math.min(safeTotalPages, Math.max(1, page - 2) + 4);
  for (let i = Math.max(1, winEnd - 4); i <= winEnd; i++) pages.push(i);

  return (
    <div className="flex flex-col gap-3 border-t border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-xs font-semibold text-[#6B7280]">
        Showing <strong className="text-[#30343B]">{start}</strong>–<strong className="text-[#30343B]">{end}</strong> of{' '}
        <strong className="text-[#30343B]">{total}</strong> entries
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-bold text-[#30343B] hover:bg-[#F7F7F7] disabled:opacity-40"
        >
          <RiArrowLeftSLine className="h-4 w-4" /> Prev
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-extrabold transition ${
              p === page
                ? 'bg-[#3C9F89] text-white'
                : 'border border-[#E5E7EB] bg-white text-[#30343B] hover:bg-[#F7F7F7]'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-bold text-[#30343B] hover:bg-[#F7F7F7] disabled:opacity-40"
        >
          Next <RiArrowRightSLine className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/* ── 8. FormField ──────────────────────────────────────────────────────────── */
export const FormField: React.FC<{
  label: string;
  required?: boolean;
  helper?: string;
  error?: string;
  children: React.ReactNode;
}> = ({ label, required, helper, error, children }) => (
  <div>
    <label className="mb-1.5 block text-xs font-bold text-[#30343B]">
      {label}
      {required && <span className="ml-0.5 text-[#DC3545]">*</span>}
    </label>
    {children}
    {helper && !error && <p className="mt-1 text-[11px] font-medium text-[#6B7280]">{helper}</p>}
    {error && <p className="mt-1 text-[11px] font-semibold text-[#DC3545]">{error}</p>}
  </div>
);

/* ── 9. ConfirmDialog ──────────────────────────────────────────────────────── */
export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl">
        <h3 className="font-brand text-lg font-extrabold text-[#30343B]">{title}</h3>
        <p className="mt-2 text-xs font-medium text-[#6B7280]">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <PrimaryButton variant="cancel" onClick={onCancel}>
            Cancel
          </PrimaryButton>
          <PrimaryButton variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
};
