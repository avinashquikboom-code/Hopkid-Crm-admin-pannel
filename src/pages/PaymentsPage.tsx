import React, { useEffect, useState } from 'react';
import { RiAddLine } from '../components/common/FaIcons';
import { apiRequest, formatCurrency } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface PaymentsPageProps {
  txnType: 'ADD_MONEY' | 'TAKE_MONEY_OUT' | 'ADVANCE_PAYMENT' | 'PAYMENT_RECEIVED' | 'OPENING_BALANCE';
  title: string;
  subtitle: string;
}

export const PaymentTransactionsPage: React.FC<PaymentsPageProps> = ({ txnType, title, subtitle }) => {
  const { activeBranchId, financialYear } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [banks, setBanks] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [accountId, setAccountId] = useState<number>(0);
  const [partyName, setPartyName] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [amount, setAmount] = useState(0);
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');

  const load = async () => {
    const res = await apiRequest<{ items: any[] }>(`/payments?txnType=${txnType}`);
    setItems(res.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
    apiRequest<{ items: any[] }>('/masters/banks?pageSize=50')
      .then((res) => {
        setBanks(res.items || []);
        if (res.items?.[0]) setAccountId(res.items[0].id);
      })
      .catch(() => {});
  }, [txnType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) {
      showToast('Enter a positive amount', 'error');
      return;
    }
    try {
      await apiRequest('/payments', {
        method: 'POST',
        body: JSON.stringify({
          txn_type: txnType,
          account_id: accountId || null,
          party_name: partyName,
          payment_mode: paymentMode,
          amount,
          reference_no: referenceNo,
          branch_id: activeBranchId || 1,
          financial_year: financialYear,
          notes,
        }),
      });
      showToast(`${title} recorded`);
      setShowCreate(false);
      setAmount(0);
      setPartyName('');
      setReferenceNo('');
      setNotes('');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save transaction', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
          <p className="text-xs font-semibold text-[#545454]">{subtitle}</p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          <RiAddLine className="h-4 w-4" />
          New Entry
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Txn No</th>
                <th className="px-4 py-3 font-extrabold">Date</th>
                <th className="px-4 py-3 font-extrabold">Party / Description</th>
                <th className="px-4 py-3 font-extrabold">Account</th>
                <th className="px-4 py-3 font-extrabold">Mode</th>
                <th className="px-4 py-3 font-extrabold">Reference</th>
                <th className="px-4 py-3 text-right font-extrabold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {items.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-extrabold text-[#057A70]">{t.txn_no}</td>
                  <td className="px-4 py-3">{t.txn_date}</td>
                  <td className="px-4 py-3 font-bold">{t.party_name || t.notes || '—'}</td>
                  <td className="px-4 py-3">{t.account_name || 'Cash Drawer'}</td>
                  <td className="px-4 py-3">{t.payment_mode}</td>
                  <td className="px-4 py-3">{t.reference_no || '—'}</td>
                  <td className="px-4 py-3 text-right font-extrabold">{formatCurrency(t.amount)}</td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-[#545454]">No entries found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-md rounded-3xl border border-[#EBEBEB] bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-lg font-extrabold">{title}</h2>
            <div>
              <label className="mb-1 block text-xs font-bold">Bank / Account</label>
              <select value={accountId} onChange={(e) => setAccountId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {banks.map((b) => <option key={b.id} value={b.id}>{b.name} ({formatCurrency(b.current_balance)})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Party / Particulars</label>
              <input value={partyName} onChange={(e) => setPartyName(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold">Payment Mode</label>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">BANK</option>
                  <option value="CARD">CARD</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Amount (₹)</label>
                <input type="number" min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Reference No</label>
              <input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Notes</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white">Save Entry</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const ExpensesPage: React.FC = () => {
  const { activeBranchId, financialYear } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [types, setTypes] = useState<any[]>([]);
  const [banks, setBanks] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [expenseTypeId, setExpenseTypeId] = useState(0);
  const [bankId, setBankId] = useState(0);
  const [amount, setAmount] = useState(0);
  const [vendorName, setVendorName] = useState('');
  const [notes, setNotes] = useState('');

  const load = async () => {
    const res = await apiRequest<{ items: any[] }>('/expenses');
    setItems(res.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
    Promise.all([apiRequest('/masters/expense-types?pageSize=50'), apiRequest('/masters/banks?pageSize=50')])
      .then(([et, b]: any[]) => {
        setTypes(et.items || []);
        setBanks(b.items || []);
        if (et.items?.[0]) setExpenseTypeId(et.items[0].id);
        if (b.items?.[0]) setBankId(b.items[0].id);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseTypeId || amount <= 0) {
      showToast('Select expense type and valid amount', 'error');
      return;
    }
    try {
      await apiRequest('/expenses', {
        method: 'POST',
        body: JSON.stringify({
          expense_type_id: expenseTypeId,
          bank_id: bankId || null,
          branch_id: activeBranchId || 1,
          financial_year: financialYear,
          amount,
          vendor_name: vendorName,
          notes,
        }),
      });
      showToast('Expense recorded');
      setShowCreate(false);
      setAmount(0);
      setVendorName('');
      setNotes('');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to record expense', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Expenses</h1>
          <p className="text-xs font-semibold text-[#545454]">Track store rent, utilities, packaging, and operational costs</p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          <RiAddLine className="h-4 w-4" />
          Add Expense
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Expense No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">Category</th>
              <th className="px-4 py-3 font-extrabold">Vendor</th>
              <th className="px-4 py-3 font-extrabold">Account</th>
              <th className="px-4 py-3 text-right font-extrabold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {items.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{e.expense_no}</td>
                <td className="px-4 py-3">{e.expense_date}</td>
                <td className="px-4 py-3 font-bold">{e.expense_type_name}</td>
                <td className="px-4 py-3">{e.vendor_name || '—'}</td>
                <td className="px-4 py-3">{e.bank_name || e.payment_mode}</td>
                <td className="px-4 py-3 text-right font-extrabold text-[#DB1215]">{formatCurrency(e.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-md rounded-3xl border border-[#EBEBEB] bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-lg font-extrabold">Record Expense</h2>
            <div>
              <label className="mb-1 block text-xs font-bold">Expense Type</label>
              <select value={expenseTypeId} onChange={(e) => setExpenseTypeId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Bank Account</label>
              <select value={bankId} onChange={(e) => setBankId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Vendor Name</label>
              <input value={vendorName} onChange={(e) => setVendorName(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Amount (₹)</label>
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Notes</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white">Save Expense</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
