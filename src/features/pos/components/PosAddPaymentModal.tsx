import React, { useCallback, useEffect, useState } from 'react';
import { RiBankCardLine, RiCloseLine, RiRefreshLine, RiSaveLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '../api';

interface PosAddPaymentModalProps {
  open: boolean;
  onClose: () => void;
  branchId: number | null;
  activeRegisterId?: number | null;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PosAddPaymentModal: React.FC<PosAddPaymentModalProps> = ({
  open,
  onClose,
  branchId,
  activeRegisterId,
  onToast,
}) => {
  const [tab, setTab] = useState<'LIST' | 'ADD'>('LIST');
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Form
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mobile, setMobile] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerResults, setCustomerResults] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('CASH');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ limit: '100' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<{ items?: any[]; data?: any[] }>(`/payments?${qs.toString()}`);
      setPayments(res.items || res.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load payments.');
    } finally {
      setLoading(false);
    }
  }, [open, search]);

  useEffect(() => {
    if (open) void loadList();
  }, [open, loadList]);

  if (!open) return null;

  const handleCustomerSearch = async (val: string) => {
    setCustomerName(val);
    setCustomerId(null);
    if (val.trim().length < 2) {
      setCustomerResults([]);
      return;
    }
    try {
      const res = await posApi.searchPosCustomers(val.trim(), 10);
      setCustomerResults(res.items || []);
    } catch {
      setCustomerResults([]);
    }
  };

  const handleProductSearch = async (val: string) => {
    setProductQuery(val);
    setSelectedProduct(null);
    if (val.trim().length < 2) {
      setProductResults([]);
      return;
    }
    try {
      const res = await apiRequest<{ items?: any[] }>(`/inventory/products?search=${encodeURIComponent(val.trim())}&limit=10`);
      setProductResults(res.items || []);
    } catch {
      setProductResults([]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!customerName.trim()) {
      onToast('Customer name is required.', 'error');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      onToast('Enter a valid positive amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/payments', {
        method: 'POST',
        body: JSON.stringify({
          type: 'RECEIVED',
          date,
          customer_id: customerId || undefined,
          customer_name: customerName.trim(),
          customer_mobile: mobile.trim() || undefined,
          product_name: selectedProduct?.name || selectedProduct?.product_name || productQuery.trim() || undefined,
          product_id: selectedProduct?.product_id || selectedProduct?.id || undefined,
          amount: amt,
          payment_mode: mode,
          remarks: remarks.trim(),
          branch_id: branchId || undefined,
          register_session_id: activeRegisterId || undefined,
        }),
      });
      onToast('Payment saved successfully.');
      setAmount('');
      setRemarks('');
      setMobile('');
      setCustomerName('');
      setCustomerId(null);
      setProductQuery('');
      setSelectedProduct(null);
      setTab('LIST');
      await loadList();
    } catch (err: any) {
      onToast(err?.message || 'Failed to save payment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[1px]" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[88dvh] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-[#E5E7EB]">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3C9F89] text-white">
              <RiBankCardLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#242424]">Add Payment</h2>
              <p className="text-[11px] font-semibold text-[#64748B]">Record &amp; manage customer payments</p>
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
            <div className="space-y-3">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search receipt no, customer, mobile..."
                className="h-9 w-full sm:w-72 rounded-xl border border-[#E5E7EB] px-3 font-semibold outline-none focus:border-[#3C9F89]"
              />
              <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full min-w-[700px] text-left">
                  <thead className="bg-[#EAF6F2] text-[11px] font-bold uppercase text-[#057A70]">
                    <tr>
                      <th className="px-3 py-2.5">Receipt No</th>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Customer</th>
                      <th className="px-3 py-2.5">Mobile No</th>
                      <th className="px-3 py-2.5">Product</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Mode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] bg-white">
                    {loading ? (
                      <tr><td colSpan={7} className="px-3 py-8 text-center text-[#64748B]">Loading...</td></tr>
                    ) : payments.length === 0 ? (
                      <tr><td colSpan={7} className="px-3 py-8 text-center text-[#64748B]">No payments found.</td></tr>
                    ) : (
                      payments.map((p: any, i: number) => (
                        <tr key={p.id ?? i} className="hover:bg-[#F0F8F5]">
                          <td className="px-3 py-2 font-mono font-bold text-[#057A70]">{p.receipt_no || `PAY-${p.id}`}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{String(p.date || p.createdAt || '').slice(0, 10)}</td>
                          <td className="px-3 py-2 font-bold">{p.customer_name || p.party_name || '—'}</td>
                          <td className="px-3 py-2 tabular-nums">{p.customer_mobile || p.mobile || '—'}</td>
                          <td className="px-3 py-2">{p.product_name || '—'}</td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(p.amount || 0))}</td>
                          <td className="px-3 py-2">{p.payment_mode || 'CASH'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block font-bold">Date *</label>
                <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
              </div>
              <div>
                <label className="mb-1 block font-bold">Mobile Number</label>
                <input type="text" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="Customer mobile" className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
              </div>
              <div className="relative">
                <label className="mb-1 block font-bold">Customer Name *</label>
                <input type="text" required value={customerName} onChange={(e) => void handleCustomerSearch(e.target.value)} placeholder="Search customer..." className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                {customerResults.length > 0 && (
                  <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-lg divide-y divide-[#F1F5F9]">
                    {customerResults.map((c: any, idx: number) => (
                      <button
                        key={c.id ?? idx}
                        type="button"
                        onClick={() => {
                          setCustomerId(c.id || null);
                          setCustomerName(c.name || '');
                          setMobile(c.mobile || '');
                          setCustomerResults([]);
                        }}
                        className="flex w-full justify-between px-3 py-2 hover:bg-[#EAF6F2] text-left cursor-pointer"
                      >
                        <span className="font-bold">{c.name}</span>
                        <span className="text-[#057A70] tabular-nums">{c.mobile || ''}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="relative">
                <label className="mb-1 block font-bold">Product *</label>
                <input type="text" value={productQuery} onChange={(e) => void handleProductSearch(e.target.value)} placeholder="Search product..." className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5" />
                {productResults.length > 0 && (
                  <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-lg divide-y divide-[#F1F5F9]">
                    {productResults.map((p: any, idx: number) => (
                      <button
                        key={p.variant_id || p.id || idx}
                        type="button"
                        onClick={() => {
                          setSelectedProduct(p);
                          setProductQuery(p.name || p.product_name || '');
                          setProductResults([]);
                        }}
                        className="flex w-full justify-between px-3 py-2 hover:bg-[#EAF6F2] text-left cursor-pointer"
                      >
                        <span className="font-bold">{p.name || p.product_name}</span>
                        <span className="font-mono text-[#64748B]">{p.item_code || ''}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-bold">Amount (₹) *</label>
                <input type="number" min={0.01} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5 font-bold tabular-nums" />
              </div>
              <div>
                <label className="mb-1 block font-bold">Payment Mode *</label>
                <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5">
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block font-bold">Remarks</label>
                <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] p-2.5" />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                <button type="button" onClick={onClose} className="h-9 rounded-lg border border-[#E5E7EB] px-4 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer disabled:opacity-60">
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
