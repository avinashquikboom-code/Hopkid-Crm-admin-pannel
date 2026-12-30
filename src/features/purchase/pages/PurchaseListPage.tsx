import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import {
  RiAddLine,
  RiAttachment2,
  RiDeleteBinLine,
  RiEyeLine,
  RiFileExcel2Line,
  RiRefreshLine,
  RiSearchLine,
} from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { DataTable } from '@/shared/components/data-table';
import { ConfirmDialog, PrimaryButton } from '@/shared/components/ui';
import { contactsApi } from '@/features/contacts/api';
import { purchaseApi } from '@/features/purchase/api';
import type { PurchaseDetail, Supplier } from '@/schemas';

interface PurchaseRow {
  id: number;
  bill_no: string;
  supplier_bill_no?: string | null;
  ref_bill_no?: string | null;
  purchase_date: string;
  supplier_id?: number | null;
  supplier_name: string;
  branch_id?: number | null;
  branch_name?: string | null;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  payment_status: string;
  total_qty?: number;
  print_qty?: number;
  document_url?: string | null;
  created_by?: string | null;
  items?: Array<{ qty?: number; print_qty?: number }>;
}

const formatDisplayDate = (val?: string | null) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const PurchaseListPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeBranchId } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<PurchaseRow[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Filter draft values
  const [dateFilter, setDateFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [supplierBillFilter, setSupplierBillFilter] = useState('');
  const [purchaseBillFilter, setPurchaseBillFilter] = useState('');

  // Applied filter values
  const [applied, setApplied] = useState({
    date: '',
    supplierId: '',
    supplierBillNo: '',
    purchaseBillNo: '',
  });

  // Modals
  const [details, setDetails] = useState<PurchaseDetail | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PurchaseRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await purchaseApi.listRaw({
        branchId: activeBranchId,
        date: applied.date || undefined,
        supplierId: applied.supplierId ? Number(applied.supplierId) : undefined,
        supplierBillNo: applied.supplierBillNo || undefined,
        purchaseBillNo: applied.purchaseBillNo || undefined,
        limit: 500,
      });
      setItems((Array.isArray(res?.items) ? res.items : []) as PurchaseRow[]);
    } catch (err: any) {
      setError(err?.message || 'Failed to load purchases.');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, applied]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    contactsApi
      .listSuppliers()
      .then((list) => setSuppliers(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied({
      date: dateFilter.trim(),
      supplierId: supplierFilter,
      supplierBillNo: supplierBillFilter.trim(),
      purchaseBillNo: purchaseBillFilter.trim(),
    });
  };

  const handleClearFilters = () => {
    setDateFilter('');
    setSupplierFilter('');
    setSupplierBillFilter('');
    setPurchaseBillFilter('');
    setApplied({ date: '', supplierId: '', supplierBillNo: '', purchaseBillNo: '' });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await purchaseApi.exportCsv({
        branchId: activeBranchId,
        date: applied.date || undefined,
        supplierId: applied.supplierId ? Number(applied.supplierId) : undefined,
        supplierBillNo: applied.supplierBillNo || undefined,
        purchaseBillNo: applied.purchaseBillNo || undefined,
      });
      showToast('Purchases exported successfully');
    } catch (err: any) {
      showToast(err?.message || 'Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const openDetails = async (id: number) => {
    try {
      setDetails(await purchaseApi.get(id));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load purchase bill', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await purchaseApi.remove(deleteTarget.id);
      showToast('Purchase cancelled & stock reversed');
      setDeleteTarget(null);
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Cannot cancel purchase', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo<ColumnDef<PurchaseRow, any>[]>(
    () => [
      {
        id: 'actions',
        enableSorting: false,
        header: 'Action',
        meta: { align: 'center' },
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => openDetails(row.original.id)}
              title="View Purchase Details"
              aria-label={`View ${row.original.bill_no}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#3C9F89] transition-colors hover:bg-[#EAF6F2]"
            >
              <RiEyeLine className="h-4 w-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(row.original)}
              title="Cancel & Reverse Stock"
              aria-label={`Cancel ${row.original.bill_no}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#DC3545] transition-colors hover:bg-rose-50"
            >
              <RiDeleteBinLine className="h-4 w-4 shrink-0" />
            </button>
          </div>
        ),
      },
      {
        accessorKey: 'supplier_name',
        header: 'Supplier Name',
        meta: { align: 'left' },
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="min-w-[170px] space-y-0.5">
              <div className="font-bold text-[#30343B]">{p.supplier_name || '—'}</div>
              <div className="text-[11px] font-medium text-[#6B7280]">
                Bill: <span className="font-semibold text-[#057A70]">{p.bill_no || '—'}</span>
              </div>
              {(p.supplier_bill_no || p.ref_bill_no) && (
                <div className="text-[11px] font-medium text-[#6B7280]">
                  Ref: <span className="font-semibold text-[#30343B]">{p.supplier_bill_no || p.ref_bill_no}</span>
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'purchase_date',
        header: 'Purchase Date',
        meta: { align: 'center' },
        cell: ({ getValue }) => (
          <span className="whitespace-nowrap font-medium text-[#30343B]">
            {formatDisplayDate(String(getValue() || ''))}
          </span>
        ),
      },
      {
        id: 'total_qty',
        accessorFn: (p) => {
          if (typeof p.total_qty === 'number') return p.total_qty;
          return (Array.isArray(p.items) ? p.items : []).reduce((s, l) => s + (Number(l?.qty) || 0), 0);
        },
        header: 'Total Qty',
        meta: { align: 'center' },
        cell: ({ getValue }) => <span className="font-bold text-[#30343B]">{Number(getValue() || 0)}</span>,
      },
      {
        id: 'print_qty',
        accessorFn: (p) => {
          if (typeof p.print_qty === 'number') return p.print_qty;
          return (Array.isArray(p.items) ? p.items : []).reduce(
            (s, l) => s + (Number(l?.print_qty ?? l?.qty) || 0),
            0
          );
        },
        header: 'Print Qty',
        meta: { align: 'center' },
        cell: ({ getValue }) => <span className="font-semibold text-[#545454]">{Number(getValue() || 0)}</span>,
      },
      {
        accessorKey: 'total_amount',
        header: 'Bill Amount',
        meta: { align: 'right' },
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="whitespace-nowrap text-right">
              <div className="font-extrabold text-[#30343B]">{formatCurrency(p.total_amount)}</div>
              {Number(p.due_amount || 0) > 0 && (
                <div className="text-[10px] font-bold text-[#DC3545]">
                  Due: {formatCurrency(p.due_amount)}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: 'from',
        accessorFn: (p) => p.supplier_name || '—',
        header: 'From',
        meta: { align: 'left' },
        cell: ({ getValue }) => (
          <span className="block max-w-[140px] truncate font-medium text-[#545454]" title={String(getValue() || '')}>
            {String(getValue() || '—')}
          </span>
        ),
      },
      {
        id: 'to',
        accessorFn: (p) => p.branch_name || (p.branch_id ? `Branch #${p.branch_id}` : 'Main'),
        header: 'To',
        meta: { align: 'left' },
        cell: ({ getValue }) => (
          <span className="whitespace-nowrap font-medium text-[#545454]">{String(getValue() || '—')}</span>
        ),
      },
      {
        id: 'attachment',
        enableSorting: false,
        header: 'Attachment',
        meta: { align: 'center' },
        cell: ({ row }) => {
          const url = row.original.document_url;
          if (!url) return <span className="text-[#9CA3AF]">—</span>;
          return (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#EAF6F2] px-2 py-1 text-[11px] font-bold text-[#057A70] hover:bg-[#DFF1EA]"
            >
              <RiAttachment2 className="h-3.5 w-3.5" />
              View
            </a>
          );
        },
      },
      {
        id: 'created_by',
        accessorFn: (p) => p.created_by || 'Admin',
        header: 'Created By',
        meta: { align: 'left' },
        cell: ({ getValue }) => (
          <span className="whitespace-nowrap font-medium text-[#545454]">{String(getValue() || 'Admin')}</span>
        ),
      },
    ],
    []
  );

  return (
    <div className="min-w-0 max-w-full space-y-4">
      {/* Main Header Card */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight text-[#30343B]">Purchase List</h1>
          <p className="text-xs font-medium text-[#6B7280]">Manage supplier purchase bills and stock inward</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <PrimaryButton
            variant="export"
            disabled={exporting}
            onClick={handleExport}
            className="w-full justify-center sm:w-auto"
          >
            <RiFileExcel2Line className="h-4 w-4 shrink-0" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </PrimaryButton>
          <PrimaryButton
            onClick={() => navigate('/purchase/new')}
            className="w-full justify-center sm:w-auto"
          >
            <RiAddLine className="h-4 w-4 shrink-0" />
            Add Product Purchase
          </PrimaryButton>
        </div>
      </div>

      {/* Responsive Search Filters Card */}
      <form
        onSubmit={handleApplyFilters}
        className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          <div className="min-w-0">
            <label htmlFor="purchase-filter-date" className="mb-1.5 block text-xs font-bold text-[#545454]">
              Date
            </label>
            <input
              id="purchase-filter-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-10 w-full min-w-0 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#30343B] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="purchase-filter-supplier" className="mb-1.5 block text-xs font-bold text-[#545454]">
              Supplier
            </label>
            <select
              id="purchase-filter-supplier"
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="h-10 w-full min-w-0 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#30343B] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
            >
              <option value="">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="purchase-filter-supplier-bill" className="mb-1.5 block text-xs font-bold text-[#545454]">
              Supplier Bill No
            </label>
            <input
              id="purchase-filter-supplier-bill"
              type="text"
              value={supplierBillFilter}
              onChange={(e) => setSupplierBillFilter(e.target.value)}
              placeholder="Enter supplier bill no..."
              className="h-10 w-full min-w-0 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#30343B] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="purchase-filter-bill" className="mb-1.5 block text-xs font-bold text-[#545454]">
              Purchase Bill No
            </label>
            <input
              id="purchase-filter-bill"
              type="text"
              value={purchaseBillFilter}
              onChange={(e) => setPurchaseBillFilter(e.target.value)}
              placeholder="Enter purchase bill no..."
              className="h-10 w-full min-w-0 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#30343B] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col-reverse gap-2 border-t border-[#E5E7EB] pt-3.5 sm:flex-row sm:items-center sm:justify-end">
          <PrimaryButton
            type="button"
            variant="cancel"
            onClick={handleClearFilters}
            className="w-full justify-center sm:w-auto"
          >
            <RiRefreshLine className="h-4 w-4 shrink-0" />
            Clear All
          </PrimaryButton>
          <PrimaryButton type="submit" className="w-full justify-center sm:w-auto">
            <RiSearchLine className="h-4 w-4 shrink-0" />
            Search
          </PrimaryButton>
        </div>
      </form>

      {/* Purchase DataTable Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <DataTable
          data={items}
          columns={columns}
          getRowId={(r) => String(r.id)}
          loading={loading}
          error={error}
          onRetry={load}
          emptyText="No purchase bills found."
          minWidthClass="min-w-[1040px]"
          showPagination
          pageSize={10}
        />
      </div>

      {/* Purchase Details Modal */}
      {details && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4">
          <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl">
            <div className="border-b border-[#E5E7EB] px-4 py-3.5 sm:px-6 sm:py-4">
              <h2 className="text-base font-extrabold text-[#30343B] sm:text-lg">
                {details.item.bill_no} — {details.item.supplier_name}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                Date: {formatDisplayDate(details.item.purchase_date)} · Total:{' '}
                <strong className="text-[#057A70]">{formatCurrency(details.item.total_amount)}</strong>
              </p>
            </div>
            <div className="overflow-auto p-4 sm:p-6">
              <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead className="border-b border-[#E5E7EB] bg-[#EAF6F2] text-[11px] font-extrabold uppercase text-[#057A70]">
                    <tr>
                      <th className="px-3 py-2.5">Item</th>
                      <th className="px-3 py-2.5 text-center">Qty</th>
                      <th className="px-3 py-2.5 text-right">Cost</th>
                      <th className="px-3 py-2.5 text-right">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {(details.items || []).map((i: any) => (
                      <tr key={i.id} className="hover:bg-[#F8FCFA]">
                        <td className="px-3 py-2.5 font-bold text-[#30343B]">
                          {i.product_name} ({i.item_code})
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold">{i.qty}</td>
                        <td className="px-3 py-2.5 text-right">{formatCurrency(i.unit_cost)}</td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-[#30343B]">
                          {formatCurrency(i.net_amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex justify-end border-t border-[#E5E7EB] bg-[#F8FCFA] px-4 py-3 sm:px-6">
              <PrimaryButton onClick={() => setDetails(null)}>Close</PrimaryButton>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Cancel Purchase Bill"
        message={`Are you sure you want to cancel purchase "${deleteTarget?.bill_no || ''}" and reverse its stock?`}
        confirmLabel={deleting ? 'Cancelling...' : 'Cancel Purchase'}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

