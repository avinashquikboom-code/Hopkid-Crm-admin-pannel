import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiDeleteBinLine,
  RiEditLine,
  RiFileExcel2Line,
  RiHistoryLine,
  RiSearchLine,
} from '@remixicon/react';
import { contactsApi } from '@/features/contacts/api';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';
import type { SupplierLedger } from '@/schemas';

const csvCell = (val: unknown) => {
  const s = val === null || val === undefined ? '' : String(val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const SuppliersPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const canCreate = hasPermission('contacts', 'canCreate');
  const canEdit = hasPermission('contacts', 'canEdit');
  const canDelete = hasPermission('contacts', 'canDelete');

  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ledgerData, setLedgerData] = useState<SupplierLedger | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await contactsApi.listSuppliersPage({
        page,
        limit,
        search: debouncedSearch || undefined,
      });
      setItems(Array.isArray(res.items) ? res.items : []);
      setTotal(Number(res.total || 0));
      setTotalPages(Math.max(1, Number(res.totalPages || 1)));
    } catch (err: any) {
      setError(err?.message || 'Failed to load suppliers.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch]);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  const handleDelete = async (row: Record<string, any>) => {
    const label = row.company_name || row.name || `Supplier #${row.id}`;
    if (!window.confirm(`Delete supplier "${label}"?`)) return;
    try {
      await contactsApi.deleteSupplier(Number(row.id));
      showToast('Supplier deleted successfully.');
      void loadSuppliers();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete supplier.', 'error');
    }
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await contactsApi.listSuppliersPage({
        page: 1,
        limit: 1000,
        search: debouncedSearch || undefined,
      });
      const rows = Array.isArray(res.items) ? res.items : [];
      const header = [
        'Supplier Company Name',
        'Contact Person Name',
        'Contact Person Number',
        'GSTIN',
        'Email',
        'City',
        'State',
        'Pincode',
        'Is Active',
      ];
      const lines = [header.map(csvCell).join(',')];
      for (const r of rows) {
        lines.push(
          [
            r.company_name || r.name || '',
            r.contact_person_name || r.name || '',
            r.contact_person_mobile || r.phone || '',
            r.gstin || '',
            r.company_email || r.email || '',
            r.city || '',
            r.state || '',
            r.pincode || '',
            Number(r.active) !== 0 ? 'Yes' : 'No',
          ]
            .map(csvCell)
            .join(',')
        );
      }
      const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hopkid-suppliers-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported ${rows.length} supplier(s).`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to export suppliers.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const openLedger = async (row: Record<string, any>) => {
    try {
      setLedgerData(await contactsApi.supplierLedger(Number(row.id)));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load supplier ledger.', 'error');
    }
  };

  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 sm:p-6 shadow-xs space-y-5">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3ECE2] pb-4">
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#A7144C]">
            Suppliers List
          </h1>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={exporting}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-4 text-xs font-extrabold text-[#057A70] transition-colors hover:bg-[#EBF7F4] disabled:opacity-60 cursor-pointer"
            >
              <RiFileExcel2Line className="h-4 w-4" />
              {exporting ? 'Exporting...' : 'Export Excel'}
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => navigate('/Supply/SupplyAdd')}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#057A70] cursor-pointer"
              >
                <RiAddLine className="h-4 w-4" />
                Add Suppliers
              </button>
            )}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#4B5563]">
            <span>Show</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-bold text-[#1F2937] outline-none focus:border-[#3C9F89]"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entries</span>
          </div>

          <div className="relative w-full sm:w-72">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search company, GSTIN, contact, mobile..."
              className="h-9 w-full rounded-xl border border-[#E2E8F0] bg-[#FAF8F4] pl-9 pr-3 text-xs font-semibold text-[#1F2937] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-[#F0E6D8]">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#EFE3D2] bg-[#FDF8F0]">
              <tr className="text-[11px] font-extrabold uppercase tracking-wide text-[#A7144C]">
                <th className="px-4 py-3 w-28">Actions</th>
                <th className="px-4 py-3">Supplier Company Name</th>
                <th className="px-4 py-3">Contact Person Name</th>
                <th className="px-4 py-3">Contact Person Number</th>
                <th className="px-4 py-3">GSTIN</th>
                <th className="px-4 py-3 text-center w-24">Is Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4EDE3]">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={6} className="px-4 py-3.5">
                      <div className="h-4 rounded bg-[#F3F4F6]" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-xs font-semibold text-[#6B7280]">
                    No suppliers found.
                  </td>
                </tr>
              ) : (
                items.map((row, idx) => {
                  const active = Number(row.active) !== 0;
                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors hover:bg-[#EBF7F4]/45 ${
                        idx % 2 === 1 ? 'bg-[#FCF9F4]/60' : 'bg-white'
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => navigate(`/contacts/suppliers/${row.id}/edit`)}
                              title="Edit Supplier"
                              className="rounded-lg p-1.5 text-[#15803D] transition-colors hover:bg-emerald-50 cursor-pointer"
                            >
                              <RiEditLine className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(row)}
                              title="Delete Supplier"
                              className="rounded-lg p-1.5 text-[#DC2626] transition-colors hover:bg-rose-50 cursor-pointer"
                            >
                              <RiDeleteBinLine className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void openLedger(row)}
                            title="Supplier Ledger"
                            className="rounded-lg p-1.5 text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#057A70] cursor-pointer"
                          >
                            <RiHistoryLine className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-extrabold uppercase text-[#057A70]">
                        {row.company_name || row.name || '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#374151]">
                        {row.contact_person_name || row.name || '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-[#374151]">
                        {row.contact_person_mobile || row.phone || '—'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#1F2937]">
                        {row.gstin || '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex min-w-[44px] items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                            active
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {active ? 'Yes' : 'No'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          <p className="font-semibold text-[#6B7280]">
            Showing <span className="font-extrabold text-[#1F2937]">{startIdx}</span> to{' '}
            <span className="font-extrabold text-[#1F2937]">{endIdx}</span> of{' '}
            <span className="font-extrabold text-[#1F2937]">{total}</span> entries
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-bold text-[#374151] hover:border-[#3C9F89] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="rounded-lg bg-[#3C9F89] px-3 py-1.5 font-extrabold text-white">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-bold text-[#374151] hover:border-[#3C9F89] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Supplier Ledger Modal */}
      {ledgerData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#242424]">
              {ledgerData.item.name} — Supplier Ledger
            </h2>
            <p className="text-xs text-[#545454]">
              Payable Balance: {formatCurrency(ledgerData.item.payable_balance)}
            </p>
            <div className="mt-4 max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EBEBEB] bg-[#FDF8F0] text-[#A7144C]">
                  <tr>
                    <th className="px-3 py-2 font-bold">Bill No</th>
                    <th className="px-3 py-2 font-bold">Date</th>
                    <th className="px-3 py-2 font-bold">Total</th>
                    <th className="px-3 py-2 font-bold">Paid</th>
                    <th className="px-3 py-2 font-bold">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(ledgerData.purchases || []).map((p: any) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-bold">{p.bill_no}</td>
                      <td className="px-3 py-2">{p.purchase_date}</td>
                      <td className="px-3 py-2 font-semibold">{formatCurrency(p.total_amount)}</td>
                      <td className="px-3 py-2 text-emerald-700 font-semibold">{formatCurrency(p.paid_amount)}</td>
                      <td className="px-3 py-2 text-rose-700 font-semibold">{formatCurrency(p.due_amount)}</td>
                    </tr>
                  ))}
                  {(!ledgerData.purchases || ledgerData.purchases.length === 0) && (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-[#6B7280]">
                        No purchase bills recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setLedgerData(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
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
