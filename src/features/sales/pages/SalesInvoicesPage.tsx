import React, { useEffect, useState } from 'react';
import { RiEyeLine, RiPrinterLine, RiSearchLine } from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { salesApi } from '@/features/sales/api';
import type { Invoice, InvoiceDetail } from '@/schemas';

export const SalesInvoicesPage: React.FC<{ title?: string }> = ({ title = 'Sales Invoices' }) => {
  const { activeBranchId } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<Invoice[]>([]);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [selected, setSelected] = useState<InvoiceDetail | null>(null);
  const [payAmount, setPayAmount] = useState(0);

  const load = async () => {
    setItems(await salesApi.listInvoices({ search: search.trim(), branchId: activeBranchId }));
  };

  useEffect(() => {
    load().catch(() => {});
  }, [search, activeBranchId]);

  const openInvoice = async (id: number) => {
    try {
      const detail = await salesApi.getInvoice(id);
      setSelected(detail);
      setPayAmount(detail.invoice.due_amount);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load invoice', 'error');
    }
  };

  const visibleItems = paymentStatus ? items.filter((inv) => inv.payment_status === paymentStatus) : items;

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
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
        <p className="text-xs font-semibold text-[#545454]">View invoices, print receipts, and collect due payments</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#545454]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice no, customer or mobile..."
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2 pl-9 pr-3 text-xs font-semibold"
          />
        </div>
        <select
          value={paymentStatus}
          onChange={(e) => setPaymentStatus(e.target.value)}
          className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-bold"
        >
          <option value="">All Payment Status</option>
          <option value="PAID">PAID</option>
          <option value="PARTIAL">PARTIAL</option>
          <option value="DUE">DUE</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Invoice No</th>
                <th className="px-4 py-3 font-extrabold">Date</th>
                <th className="px-4 py-3 font-extrabold">Customer</th>
                <th className="px-4 py-3 font-extrabold">Salesman</th>
                <th className="px-4 py-3 font-extrabold">Mode</th>
                <th className="px-4 py-3 font-extrabold">Total</th>
                <th className="px-4 py-3 font-extrabold">Due</th>
                <th className="px-4 py-3 font-extrabold">Status</th>
                <th className="px-4 py-3 text-right font-extrabold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {visibleItems.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#F8F8F8]">
                  <td className="px-4 py-3 font-extrabold text-[#057A70]">{inv.invoice_no}</td>
                  <td className="px-4 py-3">{inv.invoice_date}</td>
                  <td className="px-4 py-3 font-bold">{inv.customer_name}</td>
                  <td className="px-4 py-3">{inv.salesman_name || '—'}</td>
                  <td className="px-4 py-3">{inv.payment_mode}</td>
                  <td className="px-4 py-3 font-extrabold">{formatCurrency(inv.total_amount)}</td>
                  <td className="px-4 py-3 font-bold text-[#DB1215]">{formatCurrency(inv.due_amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      inv.payment_status === 'PAID' ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-[#FFE4D4] text-[#A7144C]'
                    }`}>
                      {inv.payment_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => openInvoice(inv.id)} className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]">
                      <RiEyeLine className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#EBEBEB] pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#242424]">{selected.invoice.invoice_no}</h2>
                <p className="text-xs text-[#545454]">
                  {selected.invoice.branch_name} · {selected.invoice.invoice_date} · Customer: {selected.invoice.customer_name}
                </p>
              </div>
              <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] px-3 py-1.5 text-xs font-bold hover:bg-[#EBF7F4] no-print">
                <RiPrinterLine className="h-4 w-4 text-[#3BA38B]" /> Print
              </button>
            </div>

            <table className="mt-4 w-full text-left text-xs">
              <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
                <tr>
                  <th className="px-3 py-2 font-bold">Item</th>
                  <th className="px-3 py-2 font-bold">Qty</th>
                  <th className="px-3 py-2 font-bold">MRP</th>
                  <th className="px-3 py-2 font-bold">Rate</th>
                  <th className="px-3 py-2 text-right font-bold">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {selected.items.map((i, index) => (
                  <tr key={index}>
                    <td className="px-3 py-2 font-bold">{i.product_name} ({i.item_code})</td>
                    <td className="px-3 py-2">{i.qty}</td>
                    <td className="px-3 py-2">{formatCurrency(i.mrp)}</td>
                    <td className="px-3 py-2">{formatCurrency(i.unit_cost)}</td>
                    <td className="px-3 py-2 text-right font-extrabold">{formatCurrency(i.net_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBEB] pt-4 text-xs">
              <div>
                <p className="font-bold">Paid: {formatCurrency(selected.invoice.paid_amount)}</p>
                <p className="font-bold text-[#DB1215]">Due: {formatCurrency(selected.invoice.due_amount)}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-extrabold text-[#057A70]">Total: {formatCurrency(selected.invoice.total_amount)}</p>
              </div>
            </div>

            {selected.invoice.due_amount > 0 && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-[#F8F8F8] p-3 no-print">
                <input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-32 rounded-xl border border-[#EBEBEB] bg-white px-3 py-1.5 text-xs font-bold"
                />
                <button type="button" onClick={handleReceivePayment} className="rounded-xl bg-[#3BA38B] px-4 py-1.5 text-xs font-extrabold text-white">
                  Receive Due Payment
                </button>
              </div>
            )}

            <div className="mt-4 flex justify-end no-print">
              <button type="button" onClick={() => setSelected(null)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
