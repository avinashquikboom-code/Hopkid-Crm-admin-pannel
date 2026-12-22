import React, { useEffect, useState } from 'react';
import { CrudModulePage } from '@/shared/components/CrudModulePage';
import { formatCurrency } from '@/shared/lib/format';
import { voucherSchema } from '@/schemas';

export const VouchersPage: React.FC = () => (
  <CrudModulePage
    title="Gift Vouchers"
    subtitle="Issue, track, and manage Hopkid gift cards"
    endpoint="/vouchers"
    schema={voucherSchema}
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

