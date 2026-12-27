import React, { useState } from 'react';
import { RiHistoryLine, RiPrinterLine, RiSearchLine } from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '../api';
import { POSActionModal } from './POSActionModal';

interface PosCustomerHistoryModalProps {
  open: boolean;
  onClose: () => void;
  onPrintInvoice?: (invoiceId: number) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PosCustomerHistoryModal: React.FC<PosCustomerHistoryModalProps> = ({ open, onClose, onPrintInvoice, onToast }) => {
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mobile.trim()) {
      onToast('Enter customer mobile number.', 'error');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await posApi.searchInvoices<any>(new URLSearchParams({ search: mobile.trim(), limit: '50' }));
      setRows(res.items || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load customer history.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <POSActionModal
      open={open}
      onClose={onClose}
      title="Customer History"
      subtitle="View customer purchases, returns & payments"
      icon={RiHistoryLine}
      error={error}
    >
      <div className="flex h-full flex-col">
        <form onSubmit={handleSearch} className="flex gap-2 border-b border-[#E5E7EB] bg-[#F8FAFC] p-4 text-xs">
          <input type="text" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="Enter customer mobile number..." className="h-9 flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]" />
          <button type="submit" disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer">
            <RiSearchLine className="h-4 w-4" />
            {loading ? 'Searching...' : 'Search'}
          </button>
        </form>

        <div className="flex-1 overflow-auto p-4 text-xs">
          <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
            <table className="w-full min-w-[820px] text-left">
              <thead className="bg-[#EAF6F2] text-[11px] font-bold uppercase text-[#057A70]">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Bill No</th>
                  <th className="px-3 py-2.5">Branch</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5 text-right">Return Qty</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5">Payment</th>
                  <th className="px-3 py-2.5">Salesman</th>
                  <th className="px-3 py-2.5 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] bg-white">
                {rows.length === 0 ? (
                  <tr><td colSpan={11} className="px-3 py-10 text-center text-[#64748B]">Search a customer mobile number to view history.</td></tr>
                ) : (
                  rows.map((inv: any, idx: number) => (
                    <tr key={inv.id} className="hover:bg-[#F0F8F5]">
                      <td className="px-3 py-2">{idx + 1}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{String(inv.invoice_date || inv.createdAt || '').slice(0, 10)}</td>
                      <td className="px-3 py-2 font-bold">{inv.order_type || 'SALE'}</td>
                      <td className="px-3 py-2 font-mono font-bold text-[#057A70]">{inv.invoice_no}</td>
                      <td className="px-3 py-2">{inv.branch_name || '—'}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{inv.total_qty ?? '—'}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{inv.return_qty ?? 0}</td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(inv.total_amount || 0))}</td>
                      <td className="px-3 py-2">{inv.payment_mode || '—'}</td>
                      <td className="px-3 py-2">{inv.salesman_name || '—'}</td>
                      <td className="px-3 py-2 text-center">
                        {onPrintInvoice && (
                          <button type="button" onClick={() => onPrintInvoice(inv.id)} className="rounded border border-[#E5E7EB] p-1 text-[#057A70] hover:bg-[#EAF6F2] cursor-pointer">
                            <RiPrinterLine className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </POSActionModal>
  );
};
