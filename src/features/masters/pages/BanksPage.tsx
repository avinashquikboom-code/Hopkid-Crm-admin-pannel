import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiDeleteBinLine,
  RiEditLine,
  RiFileExcel2Line,
  RiSearchLine,
} from '@remixicon/react';
import { banksApi, type BankRecord } from '@/features/masters/api';
import { useToast } from '@/shared/context/ToastContext';

export const BanksPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [items, setItems] = useState<BankRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await banksApi.list({ search, page: 1, limit: 100 });
      setItems(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load banks', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const handleDelete = async (b: BankRecord) => {
    if (!window.confirm(`Delete bank account "${b.bankName} (${b.accountNumber})"?`)) return;
    try {
      await banksApi.remove(b.id);
      showToast('Bank account deleted');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#C2185B]">Bank Master Records</h1>
          <p className="text-xs font-semibold text-[#545454]">Manage company bank accounts, IFSC codes, UPI and branch mappings</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => banksApi.exportCsv().catch(() => {})} className="flex h-9 items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3.5 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4]">
            <RiFileExcel2Line className="h-4 w-4" /> Export Excel
          </button>
          <button type="button" onClick={() => navigate('/Bank/AddBank')} className="flex h-9 items-center gap-1.5 rounded-xl bg-[#2A9D8F] px-4 text-xs font-extrabold text-white hover:bg-[#057A70]">
            <RiAddLine className="h-4 w-4" /> Add Bank
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5 shadow-sm">
        <div className="relative max-w-sm">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search bank, IFSC, account no..." className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89]" />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#FFF8F1] text-[10px] font-extrabold uppercase text-[#C2185B]">
              <tr>
                <th className="px-4 py-3 text-center">Actions</th>
                <th className="px-4 py-3">Bank Name</th>
                <th className="px-4 py-3">A/c Holder</th>
                <th className="px-4 py-3">Account No.</th>
                <th className="px-4 py-3">IFSC</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3 text-center">UPI</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => <tr key={i} className="animate-pulse"><td colSpan={8} className="px-4 py-3"><div className="h-4 rounded bg-[#F1F5F9]" /></td></tr>)
              ) : items.length === 0 ? (
                <tr><td colSpan={8} className="py-10 text-center text-xs font-semibold text-[#6B7280]">No bank accounts found.</td></tr>
              ) : (
                items.map((b) => (
                  <tr key={b.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 text-center">
                      <div className="flex justify-center gap-1">
                        <button type="button" onClick={() => navigate(`/masters/banks/${b.id}/edit`)} className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4]"><RiEditLine className="h-4 w-4" /></button>
                        <button type="button" onClick={() => handleDelete(b)} className="rounded-lg p-1.5 text-[#A7144C] hover:bg-[#FFF2F6]"><RiDeleteBinLine className="h-4 w-4" /></button>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-bold text-[#242424]">{b.bankName}</td>
                    <td className="px-4 py-2.5">{b.accountHolderName || '—'}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-[#057A70]">{b.accountNumber}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{b.ifscCode}</td>
                    <td className="px-4 py-2.5">{b.branchName || b.city || '—'}</td>
                    <td className="px-4 py-2.5 text-center"><span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${b.isUpiAvailable ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-500'}`}>{b.isUpiAvailable ? 'Yes' : 'No'}</span></td>
                    <td className="px-4 py-2.5 text-center"><span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${b.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{b.isActive ? 'Active' : 'Inactive'}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
