import React, { useState } from 'react';
import { RiHistoryLine } from '@/shared/components/FaIcons';
import { CrudModulePage } from '@/shared/components/CrudModulePage';
import { formatCurrency } from '@/shared/lib/format';
import { contactsApi } from '@/features/contacts/api';
import { customerSchema, type CustomerHistory } from '@/schemas';
import { useToast } from '@/shared/context/ToastContext';

export const CustomersPage: React.FC = () => {
  const { showToast } = useToast();
  const [historyData, setHistoryData] = useState<CustomerHistory | null>(null);

  const openHistory = async (row: any) => {
    try {
      setHistoryData(await contactsApi.customerHistory(row.id));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load purchase history', 'error');
    }
  };

  return (
    <>
      <CrudModulePage
        title="Customers"
        subtitle="Manage customer profiles, loyalty points, credits, and due payments"
        endpoint="/contacts/customers"
        schema={customerSchema}
        permissionModule="contacts"
        columns={[
          { key: 'name', label: 'Customer Name' },
          { key: 'mobile', label: 'Mobile' },
          { key: 'membership_tier', label: 'Membership' },
          { key: 'loyalty_points', label: 'Loyalty Pts' },
          { key: 'credit_balance', label: 'Credits', render: (r) => formatCurrency(r.credit_balance) },
          { key: 'due_payment', label: 'Due', render: (r) => formatCurrency(r.due_payment) },
          { key: 'total_purchase', label: 'Total Purchase', render: (r) => formatCurrency(r.total_purchase) },
          { key: 'last_visited', label: 'Last Visited' },
        ]}
        fields={[
          { key: 'name', label: 'Customer Name', required: true },
          { key: 'mobile', label: 'Mobile Number', required: true },
          { key: 'email', label: 'Email', type: 'email' },
          { key: 'city', label: 'City' },
          { key: 'membership_tier', label: 'Membership Tier', type: 'select', options: [{ label: 'Silver', value: 'Silver' }, { label: 'Gold', value: 'Gold' }, { label: 'Platinum', value: 'Platinum' }], defaultValue: 'Silver' },
          { key: 'loyalty_points', label: 'Loyalty Points', type: 'number', defaultValue: 0 },
          { key: 'credit_balance', label: 'Credit Balance', type: 'number', defaultValue: 0 },
          { key: 'address', label: 'Address', type: 'textarea' },
        ]}
        extraActions={(row) => (
          <button
            type="button"
            onClick={() => openHistory(row)}
            className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
            title="Purchase History"
          >
            <RiHistoryLine className="h-4 w-4" />
          </button>
        )}
      />

      {historyData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#242424]">
              {historyData.item.name} — Purchase History
            </h2>
            <p className="text-xs text-[#545454]">
              Mobile: {historyData.item.mobile} · Loyalty: {historyData.item.loyalty_points} pts · Credits: {formatCurrency(historyData.item.credit_balance)}
            </p>
            <div className="mt-4 max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
                  <tr>
                    <th className="px-3 py-2 font-bold">Invoice No</th>
                    <th className="px-3 py-2 font-bold">Date</th>
                    <th className="px-3 py-2 font-bold">Mode</th>
                    <th className="px-3 py-2 font-bold">Total</th>
                    <th className="px-3 py-2 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {(historyData.invoices || []).map((inv: any) => (
                    <tr key={inv.id}>
                      <td className="px-3 py-2 font-bold text-[#057A70]">{inv.invoice_no}</td>
                      <td className="px-3 py-2">{inv.invoice_date}</td>
                      <td className="px-3 py-2">{inv.payment_mode}</td>
                      <td className="px-3 py-2 font-extrabold">{formatCurrency(inv.total_amount)}</td>
                      <td className="px-3 py-2">{inv.payment_status}</td>
                    </tr>
                  ))}
                  {(!historyData.invoices || historyData.invoices.length === 0) && (
                    <tr><td colSpan={5} className="py-6 text-center text-[#545454]">No invoices yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setHistoryData(null)} className="rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white">Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

