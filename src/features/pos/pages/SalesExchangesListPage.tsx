import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  RiCloseLine,
  RiDownload2Line,
  RiEyeLine,
  RiFileExcel2Line,
  RiMore2Fill,
  RiSearchLine,
} from '@remixicon/react';
import * as XLSX from 'xlsx';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { posApi } from '@/features/pos/api';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';

interface CombinedRow {
  uid: string;
  id: number;
  type: 'EXCHANGE' | 'RETURN';
  number: string;
  originalInvoiceId: number | null;
  originalInvoiceNo: string;
  customerName: string;
  customerMobile: string;
  branchId: number | null;
  branchName: string;
  oldProduct: string;
  replacementProduct: string;
  returnAmount: number;
  newAmount: number;
  netDifference: number;
  createdDate: string;
  createdBy: string;
  status: string;
  raw: Record<string, any>;
}

type DateMode = 'ALL' | 'TODAY' | 'LAST_7' | 'THIS_MONTH' | 'CUSTOM';

function fmtDate(val: unknown): string {
  if (!val) return '—';
  const s = String(val);
  return s.length >= 10 ? s.slice(0, 10) : s;
}

function summarizeItems(list: any): string {
  if (!Array.isArray(list) || !list.length) return '—';
  const names = list
    .map((it: any) => String(it?.product_name || it?.name || it?.item_code || '').trim())
    .filter(Boolean);
  if (!names.length) return '—';
  return names.length === 1 ? names[0] : `${names[0]} (+${names.length - 1})`;
}

export const SalesExchangesListPage: React.FC = () => {
  const { branches } = useAuth();
  const { showToast } = useToast();

  const [rows, setRows] = useState<CombinedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Draft filters (applied on Search click)
  const [dateMode, setDateMode] = useState<DateMode>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [customerInput, setCustomerInput] = useState('');
  const [invoiceInput, setInvoiceInput] = useState('');
  const [typeInput, setTypeInput] = useState<'ALL' | 'EXCHANGE' | 'RETURN'>('ALL');
  const [branchInput, setBranchInput] = useState('');

  // Applied filters
  const [applied, setApplied] = useState({
    dateMode: 'ALL' as DateMode,
    fromDate: '',
    toDate: '',
    customer: '',
    invoice: '',
    type: 'ALL' as 'ALL' | 'EXCHANGE' | 'RETURN',
    branch: '',
  });

  // Action menu & details modal
  const [openMenuUid, setOpenMenuUid] = useState<string | null>(null);
  const [selected, setSelected] = useState<CombinedRow | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuUid(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [excRes, retRes] = await Promise.allSettled([
        posApi.listExchangesFull({ limit: 500 }),
        posApi.listWalkinReturns({ limit: 500 }),
      ]);

      const combined: CombinedRow[] = [];

      if (excRes.status === 'fulfilled') {
        const excItems = Array.isArray(excRes.value?.items) ? excRes.value.items : [];
        for (const e of excItems) {
          const retAmt = Number(e.return_total ?? e.old_total ?? 0);
          const newAmt = Number(e.new_total ?? 0);
          const netDiff = Number(e.net_difference ?? e.payable_amount ?? newAmt - retAmt);
          combined.push({
            uid: `EXC-${e.id}`,
            id: Number(e.id),
            type: 'EXCHANGE',
            number: e.exchange_no || e.code || `EXC-${e.id}`,
            originalInvoiceId: Number(e.original_invoice_id || e.old_invoice_id || e.invoice_id) || null,
            originalInvoiceNo: e.original_invoice_no || e.old_invoice_no || '—',
            customerName: e.customer_name || 'Walk-in Customer',
            customerMobile: e.customer_mobile || '—',
            branchId: e.branch_id ? Number(e.branch_id) : null,
            branchName: e.branch_name || '—',
            oldProduct: summarizeItems(e.returned_items || e.old_items || e.items),
            replacementProduct: summarizeItems(e.new_items || e.replacement_items),
            returnAmount: retAmt,
            newAmount: newAmt,
            netDifference: netDiff,
            createdDate: fmtDate(e.exchange_date || e.createdAt || e.date),
            createdBy: e.created_by_name || e.created_by || '—',
            status: String(e.status || 'COMPLETED').toUpperCase(),
            raw: e,
          });
        }
      }

      if (retRes.status === 'fulfilled') {
        const retItems = Array.isArray(retRes.value?.items) ? retRes.value.items : [];
        for (const r of retItems) {
          const retAmt = Number(r.refund_amount ?? r.return_total ?? r.total_amount ?? 0);
          combined.push({
            uid: `RET-${r.id}`,
            id: Number(r.id),
            type: 'RETURN',
            number: r.return_no || r.code || `RET-${r.id}`,
            originalInvoiceId: Number(r.original_invoice_id || r.invoice_id) || null,
            originalInvoiceNo: r.invoice_no || r.original_invoice_no || '—',
            customerName: r.customer_name || 'Walk-in Customer',
            customerMobile: r.customer_mobile || '—',
            branchId: r.branch_id ? Number(r.branch_id) : null,
            branchName: r.branch_name || '—',
            oldProduct: summarizeItems(r.items || r.returned_items),
            replacementProduct: '—',
            returnAmount: retAmt,
            newAmount: 0,
            netDifference: -retAmt,
            createdDate: fmtDate(r.return_date || r.createdAt || r.date),
            createdBy: r.created_by_name || r.created_by || '—',
            status: String(r.status || 'COMPLETED').toUpperCase(),
            raw: r,
          });
        }
      }

      if (excRes.status === 'rejected' && retRes.status === 'rejected') {
        throw new Error(
          excRes.reason?.message || retRes.reason?.message || 'Failed to load exchanges and returns.',
        );
      }

      combined.sort((a, b) => String(b.createdDate).localeCompare(String(a.createdDate)));
      setRows(combined);
    } catch (err: any) {
      setError(err?.message || 'Failed to load sales exchanges and returns.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
    const monthStart = `${todayIso.slice(0, 7)}-01`;
    const custQ = applied.customer.trim().toLowerCase();
    const invQ = applied.invoice.trim().toLowerCase();

    return rows.filter((r) => {
      if (applied.type !== 'ALL' && r.type !== applied.type) return false;
      if (applied.branch && String(r.branchId ?? '') !== applied.branch) return false;
      if (applied.dateMode === 'TODAY' && r.createdDate !== todayIso) return false;
      if (applied.dateMode === 'LAST_7' && (r.createdDate === '—' || r.createdDate < sevenDaysAgo)) return false;
      if (applied.dateMode === 'THIS_MONTH' && (r.createdDate === '—' || r.createdDate < monthStart)) return false;
      if (applied.dateMode === 'CUSTOM') {
        if (applied.fromDate && r.createdDate !== '—' && r.createdDate < applied.fromDate) return false;
        if (applied.toDate && r.createdDate !== '—' && r.createdDate > applied.toDate) return false;
      }
      if (custQ) {
        const hay = `${r.customerName} ${r.customerMobile}`.toLowerCase();
        if (!hay.includes(custQ)) return false;
      }
      if (invQ) {
        if (!`${r.originalInvoiceNo} ${r.number}`.toLowerCase().includes(invQ)) return false;
      }
      return true;
    });
  }, [rows, applied]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied({
      dateMode,
      fromDate,
      toDate,
      customer: customerInput,
      invoice: invoiceInput,
      type: typeInput,
      branch: branchInput,
    });
  };

  const handleClear = () => {
    setDateMode('ALL');
    setFromDate('');
    setToDate('');
    setCustomerInput('');
    setInvoiceInput('');
    setTypeInput('ALL');
    setBranchInput('');
    setApplied({
      dateMode: 'ALL',
      fromDate: '',
      toDate: '',
      customer: '',
      invoice: '',
      type: 'ALL',
      branch: '',
    });
  };

  const handleDownloadInvoice = useCallback(
    async (row: CombinedRow) => {
      if (!row.originalInvoiceId || downloadingId !== null) return;
      setOpenMenuUid(null);
      setDownloadingId(row.originalInvoiceId);
      try {
        const blob = await posApi.invoicePdf(row.originalInvoiceId);
        const safeNo = String(row.originalInvoiceNo || `INV-${row.originalInvoiceId}`).replace(/[^\w-]+/g, '_');
        const filename = `Invoice_${safeNo}.pdf`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Downloaded ${filename}`);
      } catch (err: any) {
        showToast(err?.message || 'Failed to download invoice PDF.', 'error');
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId, showToast],
  );

  const handleExportExcel = () => {
    if (!filtered.length) {
      showToast('No records to export.', 'error');
      return;
    }
    const data = filtered.map((r) => ({
      'Exchange / Return No.': r.number,
      'Customer Name': r.customerName,
      'Customer Mobile': r.customerMobile,
      'Original Invoice No.': r.originalInvoiceNo,
      'Transaction Type': r.type === 'EXCHANGE' ? 'Exchange' : 'Return',
      'Old Product': r.oldProduct,
      'Replacement Product': r.replacementProduct,
      'Return Amount': r.returnAmount,
      'New Amount': r.newAmount,
      'Net Difference': r.netDifference,
      'Store / Branch': r.branchName,
      'Created Date': r.createdDate,
      'Created By': r.createdBy,
      Status: r.status,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Exchanges & Returns');
    XLSX.writeFile(wb, `hopkid-sales-exchanges-${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast(`Exported ${filtered.length} record(s).`);
  };

  const columns = useMemo<ColumnDef<CombinedRow>[]>(
    () => [
      {
        id: 'action',
        header: 'Action',
        meta: { align: 'center' },
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original;
          const isOpen = openMenuUid === item.uid;
          return (
            <div className="relative inline-flex justify-center" ref={isOpen ? menuRef : null}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenMenuUid(isOpen ? null : item.uid);
                }}
                aria-label="Row actions"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#EBF7F4] hover:text-[#3C9F89] cursor-pointer"
              >
                <RiMore2Fill className="h-4 w-4" />
              </button>
              {isOpen && (
                <div className="absolute left-0 top-full z-30 mt-1 w-44 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white py-1 text-left shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuUid(null);
                      setSelected(item);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#EBF7F4] hover:text-[#3C9F89] cursor-pointer"
                  >
                    <RiEyeLine className="h-3.5 w-3.5" />
                    View Details
                  </button>
                  {item.originalInvoiceId && (
                    <button
                      type="button"
                      disabled={downloadingId !== null}
                      onClick={() => void handleDownloadInvoice(item)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#EBF7F4] hover:text-[#3C9F89] disabled:opacity-50 cursor-pointer"
                    >
                      <RiDownload2Line className="h-3.5 w-3.5" />
                      Download Invoice
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'number',
        header: 'Exchange / Return No.',
        cell: ({ row }) => (
          <span className="font-mono font-bold text-[#3C9F89] whitespace-nowrap">{row.original.number}</span>
        ),
      },
      {
        accessorKey: 'customerName',
        header: 'Customer Name',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-bold text-[#1F2937] whitespace-nowrap">{row.original.customerName}</p>
            {row.original.customerMobile !== '—' && (
              <p className="text-[10px] tabular-nums text-[#6B7280]">{row.original.customerMobile}</p>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'originalInvoiceNo',
        header: 'Original Invoice No.',
        cell: ({ row }) => (
          <span className="font-mono text-[#374151] whitespace-nowrap">{row.original.originalInvoiceNo}</span>
        ),
      },
      {
        accessorKey: 'type',
        header: 'Transaction Type',
        meta: { align: 'center' },
        cell: ({ row }) => (
          <span
            className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
              row.original.type === 'EXCHANGE'
                ? 'border-[#3C9F89]/30 bg-[#EBF7F4] text-[#3C9F89]'
                : 'border-slate-200 bg-slate-100 text-slate-700'
            }`}
          >
            {row.original.type === 'EXCHANGE' ? 'Exchange' : 'Return'}
          </span>
        ),
      },
      {
        accessorKey: 'oldProduct',
        header: 'Old Product',
        cell: ({ row }) => (
          <span className="block max-w-[170px] truncate text-[#374151]" title={row.original.oldProduct}>
            {row.original.oldProduct}
          </span>
        ),
      },
      {
        accessorKey: 'replacementProduct',
        header: 'Replacement Product',
        cell: ({ row }) => (
          <span className="block max-w-[170px] truncate text-[#374151]" title={row.original.replacementProduct}>
            {row.original.replacementProduct}
          </span>
        ),
      },
      {
        accessorKey: 'returnAmount',
        header: 'Return Amount',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span className="tabular-nums font-semibold text-[#374151]">
            {formatCurrency(row.original.returnAmount)}
          </span>
        ),
      },
      {
        accessorKey: 'newAmount',
        header: 'New Amount',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span className="tabular-nums font-semibold text-[#374151]">
            {formatCurrency(row.original.newAmount)}
          </span>
        ),
      },
      {
        accessorKey: 'netDifference',
        header: 'Net Difference',
        meta: { align: 'right' },
        cell: ({ row }) => {
          const val = row.original.netDifference;
          return (
            <span className={`tabular-nums font-extrabold ${val > 0 ? 'text-[#3C9F89]' : val < 0 ? 'text-rose-600' : 'text-[#374151]'}`}>
              {formatCurrency(val)}
            </span>
          );
        },
      },
      {
        accessorKey: 'branchName',
        header: 'Store / Branch',
        cell: ({ row }) => <span className="text-[#374151] whitespace-nowrap">{row.original.branchName}</span>,
      },
      {
        accessorKey: 'createdDate',
        header: 'Created Date',
        cell: ({ row }) => <span className="tabular-nums text-[#374151] whitespace-nowrap">{row.original.createdDate}</span>,
      },
      {
        accessorKey: 'createdBy',
        header: 'Created By',
        cell: ({ row }) => <span className="text-[#4B5563] whitespace-nowrap">{row.original.createdBy}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        meta: { align: 'center' },
        cell: ({ row }) => (
          <span className="inline-block rounded-full border border-[#3C9F89]/25 bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-bold text-[#057A70] whitespace-nowrap">
            {row.original.status}
          </span>
        ),
      },
    ],
    [openMenuUid, downloadingId, handleDownloadInvoice],
  );

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-[#3C9F89]">Sales Exchanges &amp; Returns</h1>
        <button
          type="button"
          onClick={handleExportExcel}
          disabled={loading || filtered.length === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#278B77] disabled:opacity-50 cursor-pointer"
        >
          <RiFileExcel2Line className="h-4 w-4" />
          Export Excel
        </button>
      </div>

      {/* Search Filters Section (Purchase List layout) */}
      <form
        onSubmit={handleSearch}
        className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-xs space-y-3"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">Date Filter</label>
            <select
              value={dateMode}
              onChange={(e) => setDateMode(e.target.value as DateMode)}
              className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
            >
              <option value="ALL">All Records</option>
              <option value="TODAY">Today</option>
              <option value="LAST_7">Last 7 Days</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="CUSTOM">Custom Range</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">
              Customer Name / Mobile
            </label>
            <input
              value={customerInput}
              onChange={(e) => setCustomerInput(e.target.value)}
              placeholder="Search customer..."
              className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">
              Original Invoice No.
            </label>
            <input
              value={invoiceInput}
              onChange={(e) => setInvoiceInput(e.target.value)}
              placeholder="e.g. INV-..."
              className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">
              Exchange / Return Type
            </label>
            <select
              value={typeInput}
              onChange={(e) => setTypeInput(e.target.value as any)}
              className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="EXCHANGE">Exchange</option>
              <option value="RETURN">Return</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">
              Store / Branch
            </label>
            <select
              value={branchInput}
              onChange={(e) => setBranchInput(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
            >
              <option value="">All Branches</option>
              {branches.map((b: any) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {dateMode === 'CUSTOM' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#4B5563]">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#1F2937] focus:border-[#3C9F89] focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F1F5F9] pt-3">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
          >
            Clear All
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#3C9F89] px-5 text-xs font-extrabold text-white hover:bg-[#278B77] disabled:opacity-50 cursor-pointer"
          >
            <RiSearchLine className="h-3.5 w-3.5" />
            Search
          </button>
        </div>
      </form>

      {/* Full-Width Records Table */}
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-xs">
        <DataTable
          data={filtered}
          columns={columns}
          loading={loading}
          error={error}
          onRetry={() => void load()}
          emptyText="No sales exchange or return records found."
          minWidthClass="min-w-[1380px]"
        />
      </div>

      {/* View Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={`${selected.type === 'EXCHANGE' ? 'Exchange' : 'Return'} Details`}
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#1F2937]">
                  {selected.type === 'EXCHANGE' ? 'Exchange' : 'Return'} Details — {selected.number}
                </h2>
                <p className="text-xs font-medium text-[#6B7280]">
                  Original Invoice: <span className="font-mono font-bold text-[#3C9F89]">{selected.originalInvoiceNo}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#6B7280]">Customer</p>
                  <p className="font-bold text-[#1F2937]">{selected.customerName}</p>
                  <p className="tabular-nums text-[#4B5563]">{selected.customerMobile}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#6B7280]">Store / Branch</p>
                  <p className="font-bold text-[#1F2937]">{selected.branchName}</p>
                  <p className="text-[#4B5563]">Created by: {selected.createdBy} · {selected.createdDate}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E5E7EB] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#6B7280]">Return Amount</p>
                  <p className="mt-1 text-base font-extrabold tabular-nums text-[#1F2937]">
                    {formatCurrency(selected.returnAmount)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#6B7280]">New Amount</p>
                  <p className="mt-1 text-base font-extrabold tabular-nums text-[#1F2937]">
                    {formatCurrency(selected.newAmount)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#3C9F89]">Net Difference</p>
                  <p className="mt-1 text-base font-extrabold tabular-nums text-[#057A70]">
                    {formatCurrency(selected.netDifference)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] p-3.5 space-y-2">
                <p className="font-bold text-[#1F2937]">Old / Returned Product(s)</p>
                <p className="text-[#4B5563]">{selected.oldProduct}</p>
                {selected.type === 'EXCHANGE' && (
                  <>
                    <p className="pt-2 font-bold text-[#1F2937]">Replacement Product(s)</p>
                    <p className="text-[#4B5563]">{selected.replacementProduct}</p>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3">
              {selected.originalInvoiceId && (
                <button
                  type="button"
                  disabled={downloadingId !== null}
                  onClick={() => void handleDownloadInvoice(selected)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#278B77] disabled:opacity-50 cursor-pointer"
                >
                  <RiDownload2Line className="h-3.5 w-3.5" />
                  Download Invoice
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="h-9 rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
