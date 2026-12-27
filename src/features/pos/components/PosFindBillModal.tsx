import React, { useState } from 'react';
import { RiDownloadLine, RiFileSearchLine, RiPrinterLine, RiSearchLine, RiWhatsappLine } from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '../api';
import { POSActionModal } from './POSActionModal';

type SearchMode = 'MOBILE' | 'INVOICE' | 'CN' | 'EXCHANGE' | 'BARCODE' | 'DESIGN';

interface PosFindBillModalProps {
  open: boolean;
  onClose: () => void;
  onPrintInvoice?: (invoiceId: number) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const MODES: { key: SearchMode; label: string }[] = [
  { key: 'MOBILE', label: 'By Mobile No' },
  { key: 'INVOICE', label: 'By Invoice No' },
  { key: 'CN', label: 'By CN No' },
  { key: 'EXCHANGE', label: 'By Exchange No' },
  { key: 'BARCODE', label: 'By Barcode' },
  { key: 'DESIGN', label: 'By Design No' },
];

export const PosFindBillModal: React.FC<PosFindBillModalProps> = ({ open, onClose, onPrintInvoice, onToast }) => {
  const [mode, setMode] = useState<SearchMode>('MOBILE');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) {
      onToast('Enter a search value.', 'error');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ search: query.trim(), limit: '50' });
      const res = await posApi.searchInvoices<any>(qs);
      setRows(res.items || []);
    } catch (err: any) {
      setError(err?.message || 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsApp = (inv: any) => {
    const phone = String(inv.customer_mobile || '').replace(/\D/g, '');
    const msg = encodeURIComponent(`Thank you for shopping at Hopkid! Invoice: ${inv.invoice_no}, Amount: ${formatCurrency(Number(inv.total_amount || 0))}.`);
    window.open(`https://wa.me/${phone ? (phone.length === 10 ? `91${phone}` : phone) : ''}?text=${msg}`, '_blank');
  };

  return (
    <POSActionModal
      open={open}
      onClose={onClose}
      title="Find Bill"
      subtitle="Search invoices, exchanges, credit notes & barcodes"
      icon={RiFileSearchLine}
      error={error}
    >
      <div className="flex h-full flex-col">
        <div className="border-b border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button key={m.key} type="button" onClick={() => setMode(m.key)} className={`rounded-lg px-3 py-1.5 font-bold cursor-pointer ${mode === m.key ? 'bg-[#3C9F89] text-white' : 'border border-[#E5E7EB] bg-white text-[#545454]'}`}>
                {m.label}
              </button>
            ))}
          </div>
          <form onSubmit={handleSearch} className="flex gap-2">
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${MODES.find((m) => m.key === mode)?.label}...`} className="h-9 flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 font-semibold outline-none focus:border-[#3C9F89]" />
            <button type="submit" disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer">
              <RiSearchLine className="h-4 w-4" />
              {loading ? 'Searching...' : 'Search'}
            </button>
          </form>
        </div>

        <div className="flex-1 overflow-auto p-4 text-xs">
          <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-[#EAF6F2] text-[11px] font-bold uppercase text-[#057A70]">
                <tr>
                  <th className="px-3 py-2.5">Action</th>
                  <th className="px-3 py-2.5">Branch</th>
                  <th className="px-3 py-2.5">Invoice No</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Mobile No</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5">Mode</th>
                  <th className="px-3 py-2.5">Salesman</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] bg-white">
                {rows.length === 0 ? (
                  <tr><td colSpan={9} className="px-3 py-10 text-center text-[#64748B]">Enter a search query above to find bills.</td></tr>
                ) : (
                  rows.map((inv: any) => (
                    <tr key={inv.id} className="hover:bg-[#F0F8F5]">
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          {onPrintInvoice && (
                            <button type="button" onClick={() => onPrintInvoice(inv.id)} className="rounded border border-[#E5E7EB] p-1 text-[#057A70] hover:bg-[#EAF6F2] cursor-pointer" title="Print">
                              <RiPrinterLine className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button type="button" onClick={() => void posApi.invoicePdf(inv.id)} className="rounded border border-[#E5E7EB] p-1 text-[#374151] hover:bg-[#F1F5F9] cursor-pointer" title="PDF">
                            <RiDownloadLine className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => handleWhatsApp(inv)} className="rounded border border-[#E5E7EB] p-1 text-[#3C9F89] hover:bg-[#EAF6F2] cursor-pointer" title="WhatsApp">
                            <RiWhatsappLine className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2">{inv.branch_name || '—'}</td>
                      <td className="px-3 py-2 font-mono font-bold text-[#057A70]">{inv.invoice_no}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{String(inv.invoice_date || inv.createdAt || '').slice(0, 10)}</td>
                      <td className="px-3 py-2 font-bold">{inv.customer_name || 'Walk-in'}</td>
                      <td className="px-3 py-2 tabular-nums">{inv.customer_mobile || '—'}</td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(inv.total_amount || 0))}</td>
                      <td className="px-3 py-2">{inv.payment_mode || '—'}</td>
                      <td className="px-3 py-2">{inv.salesman_name || '—'}</td>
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
