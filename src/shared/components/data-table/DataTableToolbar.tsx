import React from 'react';
import { RiSearchLine } from '@remixicon/react';

export interface DataTableToolbarProps {
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  pageSizes?: number[];
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  leftExtra?: React.ReactNode;
  rightExtra?: React.ReactNode;
}

export const DataTableToolbar: React.FC<DataTableToolbarProps> = ({
  pageSize,
  onPageSizeChange,
  pageSizes = [10, 25, 50, 100],
  search,
  onSearchChange,
  searchPlaceholder = 'Search here...',
  leftExtra,
  rightExtra,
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
      {leftExtra}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {rightExtra}
      {search !== undefined && onSearchChange && (
        <div className="relative w-full min-w-0 sm:w-72">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-[10px] border border-[#E5E7EB] bg-white pl-9 pr-3 text-xs font-semibold text-[#30343B] placeholder:text-[#6B7280] outline-none transition focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
          />
        </div>
      )}
    </div>
  </div>
);
