import React, { useCallback, useEffect, useState } from 'react';
import { RiCloseLine, RiHandCoinLine, RiRefreshLine, RiSaveLine, RiSearchLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { formatCurrency } from '@/shared/lib/format';

interface PosReceiveAmountModalProps {
  open: boolean;
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PosReceiveAmountModal: React.FC<PosReceiveAmountModalProps> = ({ open, onClose, onToast }) => {
  const [tab, setTab] = useState<'LIST' | 'ADD'>('LIST');
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add Payment state
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mobile, setMobile] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [outstandingInvoices, setOutstandingInvoices] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [givenAmount, setGivenAmount] = useState('');
  const [kasar, setKasar] = useState('0');
  const [mode, setMode] = useState('CASH');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items?: any[] }>('/payments?type=RECEIVED&limit=100');
      setPayments(res.items || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load received payments.');
    } finally {
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    if (open) void loadList();
  }, [open, loadList]);

  if (!open) return null;

  const loadOutstanding = async () => {
    const q = mobile.trim() || customerName.trim();
    if (!q) {
      onToast('Enter customer mobile number or name.', 'error');
      return;
    }
    try {
      const res = await apiRequest<{ items?: any[]; customer?: any }>(
        `/payments/received/outstanding-invoices?search=${encodeURIComponent(q)}`,
      );
      const invs = res.items || [];
      setOutstandingInvoices(invs);
      setSelectedIds(invs.map((i: any) => Number(i.id)));
      if (invs[0]?.customer_name) setCustomerName(invs[0].customer_name);
      if (invs[0]?.customer_mobile) setMobile(invs[0].customer_mobile);
    } catch (err: any) {
      onToast(err?.message || 'Failed to load outstanding invoices.', 'error');
    }
  };

  const selectedInvoices = outstandingInvoices.filter((inv) => selectedIds.includes(Number(inv.id)));
  const totalOutstanding = selectedInvoices.reduce((s, inv) => s + Number(inv.due_amount ?? inv.outstanding ?? 0), 0);
  const dueAfterPayment = Math.max(0, totalOutstanding - (Number(givenAmount) || 0) - (Number(kasar) || 0));

  const toggleInvoice = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(givenAmount);
    if (selectedIds.length === 0) {
      onToast('Select at least one outstanding invoice.', 'error');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      onToast('Enter a valid received amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      let remaining = amt + (Number(kasar) || 0);
      const allocations = selectedInvoices.map((inv) => {
        const due = Number(inv.due_amount ?? inv.outstanding ?? 0);
        const apply = Math.min(due, remaining);
        remaining = Math.max(0, remaining - apply);
        return { invoice_id: inv.id, amount: Number(apply.toFixed(2)) };
      }).filter((a) => a.amount > 0);

      await apiRequest('/payments/received/allocate', {
        method: 'POST',
        body: JSON.stringify({
          date: payDate,
          customer_name: customerName.trim(),
          customer_mobile: mobile.trim(),
          amount: amt,
          kasar: Number(kasar) || 0,
          payment_mode: mode,
          remarks: remarks.trim(),
          allocations,
        }),
      });
      onToast('Payment allocated successfully.');
      setGivenAmount('');
      setKasar('0');
      setRemarks('');
      setOutstandingInvoices([]);
      setSelectedIds([]);
      setTab('LIST');
      await loadList();
    } catch (err: any) {
      onToast(err?.message || 'Failed to save payment allocation.', 'error');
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
              <RiHandCoinLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#242424]">Received Amount</h2>
              <p className="text-[11px] font-semibold text-[#64748B]">Collect pending customer balances &amp; allocate invoices</p>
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
          <button type="button" onClick={() => setTab('LIST')} className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${tab === 'LIST' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}>
            Payment List
          </button>
          <button type="button" onClick={() => setTab('ADD')} className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${tab === 'ADD' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}>
            Add Payment
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 text-xs space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">{error}</div>}

          {tab === 'LIST' ? (
            <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
              <table className="w-full min-w-[700px] text-left">
                <thead className="bg-[#EAF6F2] text-[#057A70] uppercase text-[11px] font-bold">
                  <tr>
                    <th className="px-3 py-2.5">Receipt No</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Mobile No</th>
                    <th className="px-3 py-2.5 text-right">Outstanding</th>
                    <th className="px-3 py-2.5 text-right">Given Amount</th>
                    <th className="px-3 py-2.5">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {loading ? (
                    <tr><td colSpan={7} className="px-3 py-8 text-center text-[#64748B]">Loading...</td></tr>
                  ) : payments.length === 0 ? (
                    <tr><td colSpan={7} className="px-3 py-8 text-center text-[#64748B]">No received payments found.</td></tr>
                  ) : (
                    payments.map((p: any, i: number) => (
                      <tr key={p.id ?? i} className="hover:bg-[#F0F8F5]">
                        <td className="px-3 py-2 font-mono font-bold text-[#057A70]">{p.receipt_no || `RCPT-${p.id}`}</td>
                        <td className="px-3 py-2">{String(p.date || p.createdAt || '').slice(0, 10)}</td>
                        <td className="px-3 py-2 font-bold">{p.customer_name || p.party_name || '—'}</td>
                        <td className="px-3 py-2 tabular-nums">{p.customer_mobile || p.mobile || '—'}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(Number(p.outstanding || 0))}</td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(p.amount || 0))}</td>
                        <td className="px-3 py-2">{p.payment_mode || 'CASH'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-bold">Date</label>
                  <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Mobile Number</label>
                  <input type="text" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="Customer mobile" className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Customer Name</label>
                  <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                </div>
                <div className="flex items-end">
                  <button type="button" onClick={() => void loadOutstanding()} className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-[#3C9F89] px-4 font-bold text-white cursor-pointer">
                    <RiSearchLine className="h-4 w-4" />
                    Load Invoices
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full min-w-[520px] text-left">
                  <thead className="bg-[#EAF6F2] text-[#057A70] uppercase text-[11px] font-bold">
                    <tr>
                      <th className="w-10 px-3 py-2">Sel</th>
                      <th className="px-3 py-2">Invoice No</th>
                      <th className="px-3 py-2">Invoice Date</th>
                      <th className="px-3 py-2 text-right">Bill Amount</th>
                      <th className="px-3 py-2 text-right">Outstanding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] bg-white">
                    {outstandingInvoices.length === 0 ? (
                      <tr><td colSpan={5} className="px-3 py-6 text-center text-[#64748B]">Search a customer to view outstanding invoices.</td></tr>
                    ) : (
                      outstandingInvoices.map((inv: any) => (
                        <tr key={inv.id} className="hover:bg-[#F0F8F5]">
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(Number(inv.id))}
                              onChange={() => toggleInvoice(Number(inv.id))}
                              className="h-4 w-4 accent-[#3C9F89]"
                            />
                          </td>
                          <td className="px-3 py-2 font-mono font-bold text-[#057A70]">{inv.invoice_no}</td>
                          <td className="px-3 py-2">{String(inv.invoice_date || '').slice(0, 10)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(Number(inv.total_amount || 0))}</td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(inv.due_amount ?? inv.outstanding ?? 0))}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl bg-[#F8FAFC] p-2.5">
                  <span className="text-[10px] font-bold uppercase text-[#64748B] block">Outstanding</span>
                  <strong className="text-sm tabular-nums">{formatCurrency(totalOutstanding)}</strong>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Given Amount (₹) *</label>
                  <input type="number" min={0} step="0.01" required value={givenAmount} onChange={(e) => setGivenAmount(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5 font-bold tabular-nums" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Kasar (₹)</label>
                  <input type="number" min={0} step="0.01" value={kasar} onChange={(e) => setKasar(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5 tabular-nums" />
                </div>
                <div className="rounded-xl bg-[#EAF6F2] p-2.5">
                  <span className="text-[10px] font-bold uppercase text-[#057A70] block">Total Due</span>
                  <strong className="text-sm text-[#057A70] tabular-nums">{formatCurrency(dueAfterPayment)}</strong>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Payment Mode</label>
                  <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5">
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="BANK">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <input type="text" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Remarks (optional)" className="h-9 flex-1 min-w-[200px] rounded-lg border border-[#E5E7EB] px-3" />
                <button type="submit" disabled={saving || selectedIds.length === 0} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer disabled:opacity-50">
                  <RiSaveLine className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
