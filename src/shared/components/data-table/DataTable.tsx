import React, { useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { RiArrowDownSLine, RiArrowUpDownLine, RiArrowUpSLine, RiRefreshLine } from '@remixicon/react';
import { DataTableEmptyState } from './DataTableEmptyState';
import { DataTableLoading } from './DataTableLoading';
import { DataTablePagination } from './DataTablePagination';
import { DataTableToolbar } from './DataTableToolbar';
import './data-table.css';

export interface TanStackDataTableProps<T extends object> {
  data: T[];
  columns: ColumnDef<T, any>[];
  getRowId?: (row: T, index: number) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyText?: string;
  minWidthClass?: string;
  enableSorting?: boolean;
  enableRowSelection?: boolean;
  onRowSelectionChange?: (selectedRows: T[]) => void;
  /** Built-in toolbar (omit if parent renders custom toolbar) */
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  /** Pagination: server-side when total & onPageChange provided, otherwise client-side */
  manualPagination?: boolean;
  page?: number;
  totalPages?: number;
  total?: number;
  onPageChange?: (next: number) => void;
  showPagination?: boolean;
}

export function DataTable<T extends object>({
  data,
  columns,
  getRowId,
  loading = false,
  error = null,
  onRetry,
  emptyText = 'No data found',
  minWidthClass = 'min-w-[720px]',
  enableSorting = true,
  enableRowSelection = false,
  onRowSelectionChange,
  search,
  onSearchChange,
  searchPlaceholder,
  pageSize: controlledPageSize,
  onPageSizeChange,
  manualPagination = false,
  page: controlledPage,
  totalPages: controlledTotalPages,
  total: controlledTotal,
  onPageChange,
  showPagination = false,
}: TanStackDataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [localPageIndex, setLocalPageIndex] = useState(0);
  const [localPageSize, setLocalPageSize] = useState(controlledPageSize || 10);

  const effectivePageSize = controlledPageSize ?? localPageSize;

  const finalColumns = React.useMemo<ColumnDef<T, any>[]>(() => {
    if (!enableRowSelection) return columns;
    const selCol: ColumnDef<T, any> = {
      id: '__select__',
      enableSorting: false,
      header: ({ table }) => (
        <input
          type="checkbox"
          aria-label="Select all rows"
          checked={table.getIsAllPageRowsSelected()}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
          className="h-3.5 w-3.5 rounded border-[#3C9F89] text-[#057A70] focus:ring-[#3C9F89]"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label="Select row"
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
          className="h-3.5 w-3.5 rounded border-[#3C9F89] text-[#057A70] focus:ring-[#3C9F89]"
        />
      ),
    };
    return [selCol, ...columns];
  }, [columns, enableRowSelection]);

  const table = useReactTable({
    data,
    columns: finalColumns,
    getRowId,
    state: {
      sorting,
      rowSelection,
      columnVisibility,
      ...(!manualPagination && showPagination
        ? { pagination: { pageIndex: localPageIndex, pageSize: effectivePageSize } }
        : {}),
    },
    enableSorting,
    enableRowSelection,
    manualPagination,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater;
      setRowSelection(next);
      if (onRowSelectionChange) {
        const picked = table.getCoreRowModel().rows.filter((r) => next[r.id]).map((r) => r.original);
        onRowSelectionChange(picked);
      }
    },
    onPaginationChange: (updater) => {
      if (manualPagination) return;
      const cur = { pageIndex: localPageIndex, pageSize: effectivePageSize };
      const next = typeof updater === 'function' ? updater(cur) : updater;
      setLocalPageIndex(next.pageIndex);
      setLocalPageSize(next.pageSize);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: enableSorting ? getSortedRowModel() : undefined,
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: !manualPagination && showPagination ? getPaginationRowModel() : undefined,
  });

  const rows = table.getRowModel().rows;
  const colCount = finalColumns.length;

  const hasToolbar = search !== undefined && onSearchChange !== undefined;

  return (
    <div className="w-full min-w-0 bg-white">
      {hasToolbar && (
        <DataTableToolbar
          pageSize={onPageSizeChange ? effectivePageSize : undefined}
          onPageSizeChange={(sz) => {
            setLocalPageSize(sz);
            setLocalPageIndex(0);
            onPageSizeChange?.(sz);
          }}
          search={search}
          onSearchChange={onSearchChange}
          searchPlaceholder={searchPlaceholder}
        />
      )}

      <div className="hopkid-dt-scroll">
        <table
          className={`hopkid-dt-table ${minWidthClass}`}
          style={
            finalColumns.some((c) => typeof c.size === 'number' && c.size > 0 && c.size !== 150)
              ? { tableLayout: 'fixed' }
              : undefined
          }
        >
          {finalColumns.some((c) => typeof c.size === 'number' && c.size > 0 && c.size !== 150) && (
            <colgroup>
              {table.getAllLeafColumns().map((col) => (
                <col
                  key={col.id}
                  style={col.columnDef.size ? { width: `${col.columnDef.size}%` } : undefined}
                />
              ))}
            </colgroup>
          )}
          <thead className="hopkid-dt-thead">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const align = (header.column.columnDef.meta as { align?: string } | undefined)?.align;
                  const alignCls =
                    align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
                  return (
                    <th
                      key={header.id}
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={`hopkid-dt-th ${alignCls} ${canSort ? 'cursor-pointer hover:bg-[#DFF1EA]' : ''}`}
                    >
                      <span
                        className={`inline-flex items-center gap-1 ${
                          align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : ''
                        }`}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort &&
                          (sorted === 'asc' ? (
                            <RiArrowUpSLine className="h-3.5 w-3.5 text-[#057A70]" />
                          ) : sorted === 'desc' ? (
                            <RiArrowDownSLine className="h-3.5 w-3.5 text-[#057A70]" />
                          ) : (
                            <RiArrowUpDownLine className="h-3 w-3 opacity-45" />
                          ))}
                      </span>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading ? (
              <DataTableLoading colSpan={colCount} />
            ) : error ? (
              <tr>
                <td colSpan={colCount} className="px-4 py-10 text-center">
                  <p className="text-xs font-semibold text-[#DC3545]">{error}</p>
                  {onRetry && (
                    <button
                      type="button"
                      onClick={onRetry}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#3C9F89] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#278B77]"
                    >
                      <RiRefreshLine className="h-3.5 w-3.5" /> Retry
                    </button>
                  )}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <DataTableEmptyState colSpan={colCount} message={emptyText} />
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hopkid-dt-row" data-selected={row.getIsSelected() ? 'true' : 'false'}>
                  {row.getVisibleCells().map((cell) => {
                    const align = (cell.column.columnDef.meta as { align?: string } | undefined)?.align;
                    const alignCls =
                      align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
                    return (
                      <td key={cell.id} className={`hopkid-dt-td ${alignCls}`}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showPagination && (
        <DataTablePagination
          page={manualPagination ? (controlledPage ?? 1) : localPageIndex + 1}
          totalPages={manualPagination ? (controlledTotalPages ?? 1) : Math.max(1, table.getPageCount())}
          total={manualPagination ? (controlledTotal ?? data.length) : data.length}
          pageSize={effectivePageSize}
          onPageChange={(next) => {
            if (manualPagination) onPageChange?.(next);
            else setLocalPageIndex(next - 1);
          }}
        />
      )}
    </div>
  );
}
