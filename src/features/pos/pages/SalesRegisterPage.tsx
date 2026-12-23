import React, { useEffect, useState } from 'react';
import { RiEditLine, RiEyeLine, RiRefreshLine } from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { useAuth } from '@/features/auth/AuthContext';
import { posApi } from '@/features/pos/api';
import { CloseRegisterModal } from '@/features/pos/components/CloseRegisterModal';
import type { Register } from '@/schemas';

export const SalesRegisterPage: React.FC = () => {
  const { showToast } = useToast();
  const [registers, setRegisters] = useState<Register[]>([]);
  const [loading, setLoading] = useState(true);
  const { activeBranchId, hasPermission } = useAuth();
  const [openingCash, setOpeningCash] = useState(0);
  const [selectedRegisterId, setSelectedRegisterId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setRegisters(await posApi.listRegisters());
    } catch (err: any) {
      showToast(err?.message || 'Failed to load sales registers', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const branchHasOpenRegister = registers.some((r) => r.status === 'OPEN' && r.branch_id === activeBranchId);

  const openRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranchId) {
      showToast('Select a branch first', 'error');
      return;
    }
    try {
      await posApi.openRegister({ branch_id: activeBranchId, opening_cash: openingCash });
      showToast('Sales register opened');
      setOpeningCash(0);
      void load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to open register', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">Sales Register</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Track cashier shifts, cash drawer balances, denominations, and tender totals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] disabled:opacity-60 cursor-pointer"
          >
            <RiRefreshLine className={`h-4 w-4 text-[#3C9F89] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {hasPermission('pos', 'canCreate') && !branchHasOpenRegister && (
            <form onSubmit={openRegister} className="flex items-center gap-2">
              <label className="text-xs font-bold text-[#242424]">
                Opening cash
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(Number(e.target.value))}
                  className="ml-2 w-28 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#3C9F89]"
                />
              </label>
              <button
                type="submit"
                className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer"
              >
                Open Register
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#EBEBEB] bg-[#F8F8F8] text-[11px] font-extrabold uppercase text-[#545454]">
              <tr>
                <th className="px-4 py-3">Register No</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Opening</th>
                <th className="px-4 py-3">Cash Sales</th>
                <th className="px-4 py-3">UPI Sales</th>
                <th className="px-4 py-3">Card Sales</th>
                <th className="px-4 py-3">Expected Cash</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading && registers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#545454]">
                    Loading sales registers...
                  </td>
                </tr>
              ) : registers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#545454]">
                    No sales registers found.
                  </td>
                </tr>
              ) : (
                registers.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono font-extrabold text-[#057A70]">{r.register_no}</td>
                    <td className="px-4 py-3 font-semibold text-[#242424]">{r.branch_name}</td>
                    <td className="px-4 py-3 tabular-nums">{formatCurrency(r.opening_cash)}</td>
                    <td className="px-4 py-3 tabular-nums">{formatCurrency(r.cash_sales)}</td>
                    <td className="px-4 py-3 tabular-nums">{formatCurrency(r.upi_sales)}</td>
                    <td className="px-4 py-3 tabular-nums">{formatCurrency(r.card_sales)}</td>
                    <td className="px-4 py-3 font-extrabold tabular-nums">{formatCurrency(r.expected_cash)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          r.status === 'OPEN'
                            ? 'bg-[#EBF7F4] text-[#057A70]'
                            : 'bg-[#F3F4F6] text-[#545454]'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedRegisterId(r.id)}
                        title={r.status === 'OPEN' ? 'Edit / Current Register' : 'View Register Details'}
                        aria-label={r.status === 'OPEN' ? 'Edit Register' : 'View Register'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3C9F89]/30 bg-[#EBF7F4]/70 text-[#057A70] transition-colors hover:bg-[#3C9F89] hover:text-white cursor-pointer"
                      >
                        {r.status === 'OPEN' ? (
                          <RiEditLine className="h-4 w-4" />
                        ) : (
                          <RiEyeLine className="h-4 w-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Current Register Popup (reuses CloseRegisterModal directly without navigating away) */}
      <CloseRegisterModal
        isOpen={selectedRegisterId !== null}
        registerId={selectedRegisterId}
        onCancel={() => setSelectedRegisterId(null)}
        onClosed={() => {
          setSelectedRegisterId(null);
          void load();
        }}
      />
    </div>
  );
};
