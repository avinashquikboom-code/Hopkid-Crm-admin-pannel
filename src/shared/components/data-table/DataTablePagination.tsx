import React from 'react';
import { RiArrowLeftSLine, RiArrowRightSLine } from '@remixicon/react';

export interface DataTablePaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (next: number) => void;
}

export const DataTablePagination: React.FC<DataTablePaginationProps> = ({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
}) => {
  const safeTotalPages = Math.max(1, totalPages);
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  const pages: number[] = [];
  const winEnd = Math.min(safeTotalPages, Math.max(1, page - 2) + 4);
  for (let i = Math.max(1, winEnd - 4); i <= winEnd; i++) pages.push(i);

  return (
    <div className="flex flex-col gap-3 border-t border-[#E5E7EB] bg-[#F8FCFA] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-xs font-semibold text-[#6B7280]">
        Showing <strong className="text-[#30343B]">{start}</strong>–<strong className="text-[#30343B]">{end}</strong> of{' '}
        <strong className="text-[#30343B]">{total}</strong> entries
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-bold text-[#30343B] hover:bg-[#F0F8F5] disabled:opacity-40"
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
                : 'border border-[#E5E7EB] bg-white text-[#30343B] hover:bg-[#F0F8F5]'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-bold text-[#30343B] hover:bg-[#F0F8F5] disabled:opacity-40"
        >
          Next <RiArrowRightSLine className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
