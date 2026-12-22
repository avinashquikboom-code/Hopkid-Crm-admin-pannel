import React, { useEffect, useState } from 'react';
import { CrudModulePage } from '@/shared/components/CrudModulePage';
import { formatCurrency } from '@/shared/lib/format';
import { MASTER_COLLECTIONS, masterEndpoint } from '@/schemas';

export const VoucherStylesPage: React.FC = () => (
  <CrudModulePage
    title="Voucher Styles"
    subtitle="Design gift card templates and brand styling"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.voucherStyles)}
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
