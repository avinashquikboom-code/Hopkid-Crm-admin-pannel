import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RiAddLine, RiEditLine, RiHistoryLine } from '@remixicon/react';
import { CrudModulePage } from '@/shared/components/CrudModulePage';
import { formatCurrency } from '@/shared/lib/format';
import { contactsApi } from '@/features/contacts/api';
import { supplierSchema, type SupplierLedger } from '@/schemas';
import { useToast } from '@/shared/context/ToastContext';

export const SuppliersPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [ledgerData, setLedgerData] = useState<SupplierLedger | null>(null);

  const openLedger = async (row: any) => {
    try {
      setLedgerData(await contactsApi.supplierLedger(row.id));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load supplier ledger', 'error');
    }
  };

  return (
    <>
      <div className="mb-3 flex justify-end">
        <button
          type="button"
          onClick={() => navigate('/Supply/SupplyAdd')}
          className="flex h-9 items-center gap-1.5 rounded-xl bg-[#2A9D8F] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70]"
        >
          <RiAddLine className="h-4 w-4" /> Add Supplier (Full Form)
        </button>
      </div>
      <CrudModulePage
        title="Suppliers"
        subtitle="Manage apparel vendors, GSTINs, and outstanding payables"
        endpoint="/contacts/suppliers"
        schema={supplierSchema}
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
          { key: 'phone', label: 'Phone', required: true },
          { key: 'email', label: 'Email', type: 'email' },
          { key: 'gstin', label: 'GSTIN' },
          { key: 'city', label: 'City' },
          { key: 'opening_balance', label: 'Opening Balance', type: 'number', defaultValue: 0 },
          { key: 'payable_balance', label: 'Payable Balance', type: 'number', defaultValue: 0 },
          { key: 'address', label: 'Address', type: 'textarea' },
        ]}
        extraActions={(row) => (
          <>
            <button
              type="button"
              onClick={() => navigate(`/contacts/suppliers/${row.id}/edit`)}
              className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4]"
              title="Edit Supplier (Full Form)"
            >
              <RiEditLine className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => openLedger(row)}
              className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]"
              title="Supplier Ledger"
            >
              <RiHistoryLine className="h-4 w-4" />
            </button>
          </>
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
