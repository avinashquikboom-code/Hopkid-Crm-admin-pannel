import React, { useEffect, useState } from 'react';
import { CrudModulePage } from '../components/common/CrudModulePage';
import { apiRequest, formatCurrency } from '../services/api';

export const VariantStockLevelsPage: React.FC = () => {
  const [variants, setVariants] = useState<any[]>([]);
  const [q, setQ] = useState('');

  useEffect(() => {
    apiRequest<{ items: any[] }>(`/inventory/variants/search?q=${encodeURIComponent(q)}`)
      .then((res) => setVariants(res.items || []))
      .catch(() => {});
  }, [q]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">Variant Stock Levels</h1>
        <p className="text-xs font-semibold text-[#545454]">Monitor SKU-level stock across branches and sizes</p>
      </div>
      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by product, SKU, or barcode..."
          className="w-full max-w-sm rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
        />
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Item Code</th>
                <th className="px-4 py-3 font-extrabold">Product</th>
                <th className="px-4 py-3 font-extrabold">Color / Size</th>
                <th className="px-4 py-3 font-extrabold">Branch</th>
                <th className="px-4 py-3 font-extrabold">MRP</th>
                <th className="px-4 py-3 font-extrabold">Stock Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {variants.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-3 font-bold text-[#057A70]">{v.item_code}</td>
                  <td className="px-4 py-3 font-extrabold">{v.product_name}</td>
                  <td className="px-4 py-3">{v.color_name || '—'} / {v.size_name || '—'}</td>
                  <td className="px-4 py-3">{v.branch_name || 'All'}</td>
                  <td className="px-4 py-3">{formatCurrency(v.mrp)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${v.stock_qty <= 15 ? 'bg-rose-50 text-[#DB1215]' : 'bg-[#EBF7F4] text-[#057A70]'}`}>
                      {v.stock_qty}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const CrmDiscountsPage: React.FC = () => (
  <CrudModulePage
    title="CRM Discounts"
    subtitle="Configure customer-facing promotional discount campaigns"
    endpoint="/inventory/crm-discounts"
    permissionModule="crm"
    columns={[
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Campaign Name' },
      { key: 'discount_type', label: 'Type' },
      { key: 'value', label: 'Value' },
      { key: 'min_qty', label: 'Min Qty' },
      { key: 'valid_to', label: 'Valid Till' },
    ]}
    fields={[
      { key: 'name', label: 'Campaign Name', required: true },
      { key: 'code', label: 'Discount Code', required: true },
      { key: 'discount_type', label: 'Type', type: 'select', options: [{ label: 'PERCENT', value: 'PERCENT' }, { label: 'FLAT', value: 'FLAT' }], defaultValue: 'PERCENT' },
      { key: 'value', label: 'Discount Value', type: 'number', required: true },
      { key: 'min_qty', label: 'Minimum Qty', type: 'number', defaultValue: 1 },
      { key: 'valid_from', label: 'Valid From', type: 'date' },
      { key: 'valid_to', label: 'Valid To', type: 'date' },
    ]}
  />
);

export const VouchersPage: React.FC = () => (
  <CrudModulePage
    title="Gift Vouchers"
    subtitle="Issue, track, and manage Hopkid gift cards"
    endpoint="/vouchers"
    permissionModule="gift_cards"
    hasActiveFilter={false}
    columns={[
      { key: 'code', label: 'Voucher Code' },
      { key: 'title', label: 'Title' },
      { key: 'initial_value', label: 'Initial Value', render: (r) => formatCurrency(r.initial_value) },
      { key: 'balance_value', label: 'Balance', render: (r) => formatCurrency(r.balance_value) },
      { key: 'expiry_date', label: 'Expiry' },
      { key: 'status', label: 'Status' },
    ]}
    fields={[
      { key: 'code', label: 'Voucher Code', required: true },
      { key: 'title', label: 'Title', required: true },
      { key: 'initial_value', label: 'Initial Value (₹)', type: 'number', required: true },
      { key: 'balance_value', label: 'Balance Value (₹)', type: 'number', required: true },
      { key: 'min_bill_amount', label: 'Min Bill Amount', type: 'number', defaultValue: 0 },
      { key: 'expiry_date', label: 'Expiry Date', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: [{ label: 'ACTIVE', value: 'ACTIVE' }, { label: 'REDEEMED', value: 'REDEEMED' }, { label: 'EXPIRED', value: 'EXPIRED' }], defaultValue: 'ACTIVE' },
    ]}
  />
);

export const VoucherStylesPage: React.FC = () => (
  <CrudModulePage
    title="Voucher Styles"
    subtitle="Design gift card templates and brand styling"
    endpoint="/voucher-styles"
    permissionModule="gift_cards"
    columns={[
      { key: 'template_code', label: 'Template Code' },
      { key: 'name', label: 'Style Name' },
      { key: 'header_text', label: 'Header' },
      { key: 'primary_color', label: 'Primary Color' },
    ]}
    fields={[
      { key: 'name', label: 'Style Name', required: true },
      { key: 'template_code', label: 'Template Code', required: true },
      { key: 'primary_color', label: 'Primary Color', type: 'color', defaultValue: '#3BA38B' },
      { key: 'accent_color', label: 'Accent Color', type: 'color', defaultValue: '#FABF14' },
      { key: 'header_text', label: 'Header Text' },
      { key: 'footer_text', label: 'Footer Text' },
    ]}
  />
);
