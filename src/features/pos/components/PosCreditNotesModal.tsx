import React, { useCallback, useEffect, useState } from 'react';
import { RiCloseLine, RiFileList3Line, RiRefreshLine, RiSaveLine, RiSearchLine } from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '../api';

interface PosCreditNotesModalProps {
  open: boolean;
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PosCreditNotesModal: React.FC<PosCreditNotesModalProps> = ({ open, onClose, onToast }) => {
  const [tab, setTab] = useState<'LIST' | 'ADD'>('LIST');
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add Credit Note state
  const [searchQuery, setSearchQuery] = useState('');
  const [invoiceOptions, setInvoiceOptions] = useState<any[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [cnDate, setCnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMode, setPaymentMode] = useState('STORE_CREDIT');
  const [remarks, setRemarks] = useState('');
  const [refundAmount, setRefundAmount] = useState('0');
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const items = await posApi.listCreditNotes();
      setNotes(items || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load credit notes.');
    } finally {
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    if (open) void loadList();
  }, [open, loadList]);

  if (!open) return null;

  const handleSearchInvoice = async () => {
    if (!searchQuery.trim()) return;
    try {
      const res = await posApi.lookupWalkinReturnInvoices({ q: searchQuery.trim() });
      setInvoiceOptions(res.items || []);
    } catch (err: any) {
      onToast(err?.message || 'Invoice lookup failed.', 'error');
    }
  };

  const handleSelectInvoice = async (inv: any) => {
    try {
      const res = await posApi.getExchangeInvoice(inv.id);
      const detail = res.item || inv;
      setSelectedInvoice(detail);
      setRefundAmount(String(detail.total_amount ?? detail.grand_total ?? 0));
      setInvoiceOptions([]);
    } catch {
      setSelectedInvoice(inv);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) {
      onToast('Search and select an original invoice first.', 'error');
      return;
    }
    const items = (selectedInvoice.items || [])
      .filter((it: any) => Number(it.quantity ?? it.qty ?? 1) > 0)
      .map((it: any) => ({
        invoice_item_id: it.id,
        variant_id: it.variant_id,
        product_id: it.product_id,
        quantity: 1,
        unit_price: Number(it.unit_price ?? it.price ?? 0),
        reason: remarks.trim() || 'Credit Note',
      }));
    if (items.length === 0) {
      onToast('Selected invoice has no eligible items.', 'error');
      return;
    }
    setSaving(true);
    try {
      await posApi.createWalkinReturn({
        invoice_id: selectedInvoice.id,
        return_date: cnDate,
        refund_method: paymentMode,
        remarks: remarks.trim(),
        items,
      });
      onToast('Credit note created successfully.');
      setSelectedInvoice(null);
      setSearchQuery('');
      setRemarks('');
      setTab('LIST');
      await loadList();
    } catch (err: any) {
      onToast(err?.message || 'Failed to create credit note.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[1px]" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[88dvh] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-[#E5E7EB]"
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3C9F89] text-white">
              <RiFileList3Line className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#242424]">Credit Notes</h2>
              <p className="text-[11px] font-semibold text-[#64748B]">Manage store credit notes and refunds</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void loadList()} className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 text-xs font-bold cursor-pointer">
              <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer">
              <RiCloseLine className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex gap-1 border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2">
          <button
            type="button"
            onClick={() => setTab('LIST')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${tab === 'LIST' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}
          >
            Credit Notes List
          </button>
          <button
            type="button"
            onClick={() => setTab('ADD')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${tab === 'ADD' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}
          >
            Add Credit Note
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 text-xs space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">{error}</div>}

          {tab === 'LIST' ? (
            <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
              <table className="w-full min-w-[820px] text-left">
                <thead className="bg-[#EAF6F2] text-[#057A70] uppercase text-[11px] font-bold">
                  <tr>
                    <th className="px-3 py-2.5">CN No</th>
                    <th className="px-3 py-2.5">Exchange No</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Mobile No</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5 text-right">Credit</th>
                    <th className="px-3 py-2.5 text-right">Refund</th>
                    <th className="px-3 py-2.5">Is Old</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {loading ? (
                    <tr><td colSpan={9} className="px-3 py-8 text-center text-[#64748B]">Loading...</td></tr>
                  ) : notes.length === 0 ? (
                    <tr><td colSpan={9} className="px-3 py-8 text-center text-[#64748B]">No credit notes found.</td></tr>
                  ) : (
                    notes.map((cn: any, i: number) => (
                      <tr key={cn.id ?? i} className="hover:bg-[#F0F8F5]">
                        <td className="px-3 py-2 font-mono font-bold text-[#057A70]">{cn.credit_note_no || cn.cn_no || `CN-${cn.id}`}</td>
                        <td className="px-3 py-2 font-mono">{cn.exchange_no || '—'}</td>
                        <td className="px-3 py-2">{String(cn.date || cn.created_at || cn.createdAt || '').slice(0, 10)}</td>
                        <td className="px-3 py-2 font-bold">{cn.customer_name || 'Walk-in'}</td>
                        <td className="px-3 py-2 tabular-nums">{cn.customer_mobile || '—'}</td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(cn.amount ?? cn.total_amount ?? 0))}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(Number(cn.credit_amount ?? 0))}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(Number(cn.refund_amount ?? 0))}</td>
                        <td className="px-3 py-2">{cn.is_old ? 'Yes' : 'No'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold">Credit Note Date</label>
                  <input type="date" value={cnDate} onChange={(e) => setCnDate(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold">Search Invoice No / Mobile</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Enter invoice number or mobile..."
                      className="h-9 flex-1 rounded-lg border border-[#E5E7EB] px-3"
                    />
                    <button type="button" onClick={() => void handleSearchInvoice()} className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#3C9F89] px-4 font-bold text-white cursor-pointer">
                      <RiSearchLine className="h-4 w-4" />
                      Search
                    </button>
                  </div>
                </div>
              </div>

              {invoiceOptions.length > 0 && (
                <div className="rounded-xl border border-[#E5E7EB] divide-y divide-[#F1F5F9]">
                  {invoiceOptions.map((inv: any) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => void handleSelectInvoice(inv)}
                      className="flex w-full items-center justify-between px-3 py-2 hover:bg-[#EAF6F2] text-left cursor-pointer"
                    >
                      <span className="font-bold text-[#057A70]">{inv.invoice_no} — {inv.customer_name || 'Walk-in'}</span>
                      <span className="font-bold tabular-nums">{formatCurrency(Number(inv.total_amount || 0))}</span>
                    </button>
                  ))}
                </div>
              )}

              {selectedInvoice && (
                <div className="rounded-xl border border-[#3C9F89]/30 bg-[#F0F8F5] p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div><span className="text-[#64748B] block">Invoice No</span><strong>{selectedInvoice.invoice_no}</strong></div>
                  <div><span className="text-[#64748B] block">Customer</span><strong>{selectedInvoice.customer_name || 'Walk-in'}</strong></div>
                  <div><span className="text-[#64748B] block">Mobile</span><strong>{selectedInvoice.customer_mobile || '—'}</strong></div>
                  <div><span className="text-[#64748B] block">Bill Amount</span><strong>{formatCurrency(Number(selectedInvoice.total_amount || 0))}</strong></div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold">Credit / Refund Amount (₹)</label>
                  <input type="number" step="0.01" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5 font-bold tabular-nums" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Payment Mode</label>
                  <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5">
                    <option value="STORE_CREDIT">Store Credit</option>
                    <option value="CASH">Cash Refund</option>
                    <option value="UPI">UPI Refund</option>
                    <option value="BANK">Bank Refund</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Remarks</label>
                  <input type="text" value={remarks} onChange={(e) => setRemarks(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="h-9 rounded-lg border border-[#E5E7EB] px-4 font-bold cursor-pointer">Close</button>
                <button type="submit" disabled={saving || !selectedInvoice} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer disabled:opacity-50">
                  <RiSaveLine className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Credit Note'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
