import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RiAddLine, RiEyeLine, RiPrinterLine } from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { salesApi } from '@/features/sales/api';
import { Pagination, PrimaryButton, StatusBadge, TableToolbar } from '@/shared/components/ui';
import type { Invoice, InvoiceDetail } from '@/schemas';

export const SalesInvoicesPage: React.FC<{ title?: string }> = ({ title = 'Sale List' }) => {
  const navigate = useNavigate();
  const { activeBranchId } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<InvoiceDetail | null>(null);
  const [payAmount, setPayAmount] = useState(0);

  const load = async () => {
    setLoading(true);
    try {
      setItems(await salesApi.listInvoices({ search: search.trim(), branchId: activeBranchId }));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load sales invoices', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, [search, activeBranchId]);

  useEffect(() => {
    setPage(1);
  }, [search, paymentStatus, pageSize]);

  const openInvoice = async (id: number) => {
    try {
      const detail = await salesApi.getInvoice(id);
      setSelected(detail);
      setPayAmount(detail.invoice.due_amount);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load invoice', 'error');
    }
  };

  const visibleItems = useMemo(
    () => (paymentStatus ? items.filter((inv) => inv.payment_status === paymentStatus) : items),
    [items, paymentStatus]
  );

  const totalPages = Math.max(1, Math.ceil(visibleItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return visibleItems.slice(start, start + pageSize);
  }, [visibleItems, safePage, pageSize]);

  const handleReceivePayment = async () => {
    if (!selected || payAmount <= 0) return;
    try {
      await salesApi.receivePayment(selected.invoice.id, { amount: payAmount, payment_mode: 'CASH' });
      showToast('Due payment received');
      openInvoice(selected.invoice.id);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Payment failed', 'error');
    }
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {/* Header */}
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#057A70]">{title}</h1>
          <PrimaryButton onClick={() => navigate('/sales/invoices/create')}>
            <RiAddLine className="h-4 w-4" />
            Add POS
          </PrimaryButton>
        </div>

        {/* Toolbar */}
        <TableToolbar
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search invoice no, customer or mobile..."
          extra={
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-bold text-[#30343B] outline-none focus:border-[#3C9F89]"
            >
              <option value="">All Status</option>
              <option value="PAID">PAID</option>
              <option value="PARTIAL">PARTIAL</option>
              <option value="DUE">DUE</option>
            </select>
          }
        />

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left text-xs">
            <thead className="border-y border-[#E5E7EB] bg-[#EBF7F4] text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">
              <tr>
                <th className="px-4 py-3 text-center">ACTION</th>
                <th className="px-4 py-3">BRANCH</th>
                <th className="px-4 py-3">INVOICE NO</th>
                <th className="px-4 py-3">INVOICE DATE</th>
                <th className="px-4 py-3">CUSTOMER NAME</th>
                <th className="px-4 py-3">MOBILE NUMBER</th>
                <th className="px-4 py-3 text-right">TOTAL AMOUNT</th>
                <th className="px-4 py-3">PAYMENT MODE</th>
                <th className="px-4 py-3">SALESMAN</th>
                <th className="px-4 py-3 text-center">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center font-semibold text-[#6B7280]">
                    Loading sales invoices...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center font-semibold text-[#6B7280]">
                    No sales invoices found.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((inv) => {
                  const raw = inv as Record<string, any>;
                  return (
                    <tr key={inv.id} className="bg-white transition even:bg-white hover:bg-[#EBF7F4]/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openInvoice(inv.id)}
                            title="View Invoice"
                            className="rounded-lg p-1.5 text-[#3C9F89] hover:bg-[#EBF7F4]"
                          >
                            <RiEyeLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              openInvoice(inv.id).then(() => window.setTimeout(() => window.print(), 250));
                            }}
                            title="Print Invoice"
                            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#EBF7F4] hover:text-[#278B77]"
                          >
                            <RiPrinterLine className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#30343B]">{raw.branch_name || '—'}</td>
                      <td className="px-4 py-3 font-extrabold text-[#278B77]">{inv.invoice_no}</td>
                      <td className="px-4 py-3 text-[#30343B]">{inv.invoice_date}</td>
                      <td className="px-4 py-3 font-bold text-[#30343B]">{inv.customer_name}</td>
                      <td className="px-4 py-3 font-medium text-[#6B7280]">{raw.customer_mobile || '—'}</td>
                      <td className="px-4 py-3 text-right font-extrabold tabular-nums text-[#30343B]">
                        {formatCurrency(inv.total_amount)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#30343B]">{inv.payment_mode}</td>
                      <td className="px-4 py-3 text-[#6B7280]">{inv.salesman_name || '—'}</td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge tone={inv.payment_status === 'PAID' ? 'success' : inv.payment_status === 'PARTIAL' ? 'warning' : 'danger'}>
                          {inv.payment_status}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={safePage}
          totalPages={totalPages}
          total={visibleItems.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Invoice Details Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E5E7EB] pb-4">
              <div>
                <h2 className="font-brand text-lg font-extrabold text-[#057A70]">{selected.invoice.invoice_no}</h2>
                <p className="text-xs text-[#6B7280]">
                  {selected.invoice.branch_name} · {selected.invoice.invoice_date} · Customer: {selected.invoice.customer_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 rounded-[10px] border border-[#3C9F89] bg-white px-3 py-1.5 text-xs font-bold text-[#278B77] hover:bg-[#EBF7F4]"
              >
                <RiPrinterLine className="h-4 w-4" /> Print
              </button>
            </div>

            <table className="mt-4 w-full text-left text-xs">
              <thead className="border-b border-[#E5E7EB] bg-[#EBF7F4] text-[10px] font-extrabold uppercase text-[#057A70]">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2">Qty</th>
                  <th className="px-3 py-2">MRP</th>
                  <th className="px-3 py-2">Rate</th>
                  <th className="px-3 py-2 text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {selected.items.map((i, index) => (
                  <tr key={index}>
                    <td className="px-3 py-2 font-bold">
                      {i.product_name} ({i.item_code})
                    </td>
                    <td className="px-3 py-2">{i.qty}</td>
                    <td className="px-3 py-2">{formatCurrency(i.mrp)}</td>
                    <td className="px-3 py-2">{formatCurrency(i.unit_cost)}</td>
                    <td className="px-3 py-2 text-right font-extrabold">{formatCurrency(i.net_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4 text-xs">
              <div>
                <p className="font-bold">Paid: {formatCurrency(selected.invoice.paid_amount)}</p>
                <p className="font-bold text-[#DC3545]">Due: {formatCurrency(selected.invoice.due_amount)}</p>
              </div>
              <p className="text-sm font-extrabold text-[#278B77]">
                Total: {formatCurrency(selected.invoice.total_amount)}
              </p>
            </div>

            {selected.invoice.due_amount > 0 && (
              <div className="no-print mt-4 flex items-center gap-2 rounded-xl bg-[#FAFAFA] p-3">
                <input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="h-9 w-32 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-bold"
                />
                <PrimaryButton onClick={handleReceivePayment}>Receive Due Payment</PrimaryButton>
              </div>
            )}

            <div className="no-print mt-4 flex justify-end">
              <PrimaryButton variant="cancel" onClick={() => setSelected(null)}>
                Close
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
