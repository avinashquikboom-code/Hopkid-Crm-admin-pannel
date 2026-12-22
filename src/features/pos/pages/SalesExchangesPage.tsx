import React, { useEffect, useState } from 'react';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { posApi } from '@/features/pos/api';
import type { Exchange } from '@/schemas';

export const SalesExchangesPage: React.FC = () => {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  useEffect(() => {
    posApi.listExchanges().then(setExchanges).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">Sales Exchanges</h1>
        <p className="text-xs font-semibold text-[#545454]">Manage customer product returns, exchanges, and credit notes</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Exchange No</th>
              <th className="px-4 py-3 font-extrabold">Invoice No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">Customer</th>
              <th className="px-4 py-3 font-extrabold">Return Amt</th>
              <th className="px-4 py-3 font-extrabold">New Amt</th>
              <th className="px-4 py-3 font-extrabold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {exchanges.map((ex) => (
              <tr key={ex.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{ex.exchange_no}</td>
                <td className="px-4 py-3">{ex.invoice_no}</td>
                <td className="px-4 py-3">{ex.exchange_date}</td>
                <td className="px-4 py-3">{ex.customer_name}</td>
                <td className="px-4 py-3">{formatCurrency(ex.return_amount)}</td>
                <td className="px-4 py-3">{formatCurrency(ex.new_amount)}</td>
                <td className="px-4 py-3"><span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">{ex.status}</span></td>
              </tr>
            ))}
            {exchanges.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-[#545454]">No sales exchanges recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};
