import React, { useState } from 'react';
import { RiHistoryLine } from '../components/common/FaIcons';
import { CrudModulePage } from '../components/common/CrudModulePage';
import { apiRequest, formatCurrency } from '../services/api';

export const CustomersPage: React.FC = () => {
  const [historyData, setHistoryData] = useState<any>(null);

  const openHistory = async (row: any) => {
    const res = await apiRequest(`/contacts/customers/${row.id}/history`);
    setHistoryData(res);
  };

  return (
    <>
      <CrudModulePage
        title="Customers"
        subtitle="Manage customer profiles, loyalty points, credits, and due payments"
        endpoint="/contacts/customers"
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

export const SuppliersPage: React.FC = () => {
  const [ledgerData, setLedgerData] = useState<any>(null);

  const openLedger = async (row: any) => {
    const res = await apiRequest(`/contacts/suppliers/${row.id}/ledger`);
    setLedgerData(res);
  };

  return (
    <>
      <CrudModulePage
        title="Suppliers"
        subtitle="Manage apparel vendors, GSTINs, and outstanding payables"
        endpoint="/contacts/suppliers"
        permissionModule="contacts"
        columns={[
          { key: 'name', label: 'Supplier Name' },
          { key: 'company_name', label: 'Company' },
          { key: 'phone', label: 'Phone' },
          { key: 'gstin', label: 'GSTIN' },
          { key: 'total_purchased', label: 'Total Purchased', render: (r) => formatCurrency(r.total_purchased) },
          { key: 'payable_balance', label: 'Payable', render: (r) => formatCurrency(r.payable_balance) },
        ]}
        fields={[
          { key: 'name', label: 'Contact Name', required: true },
          { key: 'company_name', label: 'Company Name' },
          { key: 'phone', label: 'Phone' },
          { key: 'email', label: 'Email', type: 'email' },
          { key: 'gstin', label: 'GSTIN' },
          { key: 'city', label: 'City' },
          { key: 'opening_balance', label: 'Opening Balance', type: 'number', defaultValue: 0 },
          { key: 'payable_balance', label: 'Payable Balance', type: 'number', defaultValue: 0 },
          { key: 'address', label: 'Address', type: 'textarea' },
        ]}
        extraActions={(row) => (
          <button
            type="button"
            onClick={() => openLedger(row)}
            className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
            title="Supplier Ledger"
          >
            <RiHistoryLine className="h-4 w-4" />
          </button>
        )}
      />

      {ledgerData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#242424]">
              {ledgerData.item.name} — Supplier Ledger
            </h2>
            <p className="text-xs text-[#545454]">
              Payable Balance: {formatCurrency(ledgerData.item.payable_balance)}
            </p>
            <div className="mt-4 max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
                  <tr>
                    <th className="px-3 py-2 font-bold">Bill No</th>
                    <th className="px-3 py-2 font-bold">Date</th>
                    <th className="px-3 py-2 font-bold">Total</th>
                    <th className="px-3 py-2 font-bold">Paid</th>
                    <th className="px-3 py-2 font-bold">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {(ledgerData.purchases || []).map((p: any) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-bold text-[#057A70]">{p.bill_no}</td>
                      <td className="px-3 py-2">{p.purchase_date}</td>
                      <td className="px-3 py-2 font-bold">{formatCurrency(p.total_amount)}</td>
                      <td className="px-3 py-2">{formatCurrency(p.paid_amount)}</td>
                      <td className="px-3 py-2 font-bold text-[#DB1215]">{formatCurrency(p.due_amount)}</td>
                    </tr>
                  ))}
                  {(!ledgerData.purchases || ledgerData.purchases.length === 0) && (
                    <tr><td colSpan={5} className="py-6 text-center text-[#545454]">No purchases recorded.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setLedgerData(null)} className="rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white">Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
