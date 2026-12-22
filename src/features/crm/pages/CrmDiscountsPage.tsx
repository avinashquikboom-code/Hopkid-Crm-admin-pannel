import React, { useEffect, useState } from 'react';
import { CrudModulePage } from '@/shared/components/CrudModulePage';
import { formatCurrency } from '@/shared/lib/format';
import { MASTER_COLLECTIONS, masterEndpoint } from '@/schemas';

export const CrmDiscountsPage: React.FC = () => (
  <CrudModulePage
    title="CRM Discounts"
    subtitle="Configure customer-facing promotional discount campaigns"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.crmDiscounts)}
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

