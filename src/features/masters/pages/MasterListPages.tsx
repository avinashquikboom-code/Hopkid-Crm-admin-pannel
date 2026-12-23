import React from 'react';
import { CrudModulePage } from '@/shared/components/CrudModulePage';
import { MASTER_COLLECTIONS, masterEndpoint } from '@/schemas';
import { formatCurrency } from '@/shared/lib/format';

export const TaxGroupsPage: React.FC = () => (
  <CrudModulePage
    title="Tax Group"
    subtitle="Configure GST slabs (CGST, SGST, IGST)"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.taxGroups)}
    permissionModule="masters"
    columns={[
      { key: 'name', label: 'Tax Name' },
      { key: 'rate', label: 'Total Rate', render: (r) => `${r.rate}%` },
      { key: 'cgst', label: 'CGST', render: (r) => `${r.cgst}%` },
      { key: 'sgst', label: 'SGST', render: (r) => `${r.sgst}%` },
      { key: 'igst', label: 'IGST', render: (r) => `${r.igst}%` },
    ]}
    fields={[
      { key: 'name', label: 'Tax Group Name', required: true },
      { key: 'rate', label: 'Total Rate (%)', type: 'number', required: true },
      { key: 'cgst', label: 'CGST (%)', type: 'number' },
      { key: 'sgst', label: 'SGST (%)', type: 'number' },
      { key: 'igst', label: 'IGST (%)', type: 'number' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ]}
  />
);

export const CouponsPage: React.FC = () => (
  <CrudModulePage
    title="Coupon"
    subtitle="Create and manage POS promotional coupons"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.coupons)}
    permissionModule="masters"
    columns={[
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Campaign Name' },
      { key: 'discount_type', label: 'Type' },
      { key: 'discount_value', label: 'Value', render: (r) => (r.discount_type === 'PERCENT' ? `${r.discount_value}%` : formatCurrency(r.discount_value)) },
      { key: 'min_bill_amount', label: 'Min Bill', render: (r) => formatCurrency(r.min_bill_amount) },
      { key: 'used_count', label: 'Used', render: (r) => `${r.used_count} / ${r.usage_limit}` },
    ]}
    fields={[
      { key: 'code', label: 'Coupon Code', required: true },
      { key: 'name', label: 'Coupon Name', required: true },
      { key: 'discount_type', label: 'Discount Type', type: 'select', options: [{ label: 'PERCENT', value: 'PERCENT' }, { label: 'FLAT', value: 'FLAT' }], defaultValue: 'PERCENT' },
      { key: 'discount_value', label: 'Discount Value', type: 'number', required: true },
      { key: 'min_bill_amount', label: 'Minimum Bill Amount', type: 'number', defaultValue: 0 },
      { key: 'max_discount', label: 'Max Discount', type: 'number', defaultValue: 500 },
      { key: 'valid_from', label: 'Valid From', type: 'date' },
      { key: 'valid_to', label: 'Valid To', type: 'date' },
      { key: 'usage_limit', label: 'Usage Limit', type: 'number', defaultValue: 100 },
    ]}
  />
);

export const LoyaltyRulesPage: React.FC = () => (
  <CrudModulePage
    title="Loyalty Point"
    subtitle="Configure customer loyalty earning and redemption rules"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.loyaltyRules)}
    permissionModule="masters"
    columns={[
      { key: 'amount', label: 'Points Per Amount', render: (r) => formatCurrency(r.amount ?? 100) },
      { key: 'count_points', label: 'Count Point', render: (r) => r.count_points ?? r.points_per_100 ?? 0 },
      { key: 'redeem_points', label: 'Redeem Points', render: (r) => r.redeem_points ?? r.min_redeem_points ?? 0 },
      { key: 'discount_value', label: 'Discount Value', render: (r) => formatCurrency(r.discount_value ?? r.redeem_value_per_point ?? 0) },
      { key: 'remark', label: 'Remarks', render: (r) => r.remark || r.tier_name || '—' },
      { key: 'description', label: 'Description', render: (r) => r.description || '—' },
    ]}
    fields={[
      { key: 'name', label: 'Rule Name', required: true },
      { key: 'amount', label: 'Amount (Points Per Amount)', type: 'number', required: true, defaultValue: 100 },
      { key: 'count_points', label: 'Count Points', type: 'number', required: true, defaultValue: 1 },
      { key: 'redeem_points', label: 'Redeem Points', type: 'number', required: true, defaultValue: 10 },
      { key: 'discount_value', label: 'Discount Value (₹)', type: 'number', required: true, defaultValue: 10 },
      { key: 'remark', label: 'Remark' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ]}
  />
);

export const ExpenseTypesPage: React.FC = () => (
  <CrudModulePage
    title="Expense Type"
    subtitle="Categorize store and operational expenses"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.expenseTypes)}
    permissionModule="masters"
    columns={[
      { key: 'name', label: 'Expense Type' },
      { key: 'category', label: 'Category', render: (r) => r.category || 'Operational' },
      { key: 'description', label: 'Description', render: (r) => r.description || '—' },
    ]}
    fields={[
      { key: 'name', label: 'Expense Type Name', required: true },
      { key: 'category', label: 'Category', defaultValue: 'Operational' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ]}
  />
);

export const AdditionalChargesPage: React.FC = () => (
  <CrudModulePage
    title="Additional Charge Type"
    subtitle="Gift wrapping, alterations, and extra billing charges"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.additionalCharges)}
    permissionModule="masters"
    columns={[
      { key: 'name', label: 'Additional Charge Type' },
      { key: 'charge_type', label: 'Type' },
      { key: 'amount', label: 'Amount', render: (r) => formatCurrency(r.amount) },
    ]}
    fields={[
      { key: 'name', label: 'Additional Charge Type Name', required: true },
      { key: 'charge_type', label: 'Charge Type', type: 'select', options: [{ label: 'FIXED', value: 'FIXED' }, { label: 'PERCENT', value: 'PERCENT' }], defaultValue: 'FIXED' },
      { key: 'amount', label: 'Amount', type: 'number', required: true },
    ]}
  />
);

export const BanksPage: React.FC = () => (
  <CrudModulePage
    title="Banks"
    subtitle="Manage bank accounts, UPI IDs, and live balances"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.banks)}
    permissionModule="masters"
    columns={[
      { key: 'name', label: 'Bank Name' },
      { key: 'account_name', label: 'Account Title' },
      { key: 'account_number', label: 'Account No' },
      { key: 'ifsc', label: 'IFSC' },
      { key: 'upi_id', label: 'UPI ID' },
      { key: 'current_balance', label: 'Balance', render: (r) => formatCurrency(r.current_balance) },
    ]}
    fields={[
      { key: 'name', label: 'Bank Name', required: true },
      { key: 'account_name', label: 'Account Name', required: true },
      { key: 'account_number', label: 'Account Number', required: true },
      { key: 'ifsc', label: 'IFSC Code' },
      { key: 'branch_name', label: 'Branch Name' },
      { key: 'upi_id', label: 'UPI ID' },
      { key: 'opening_balance', label: 'Opening Balance', type: 'number', defaultValue: 0 },
      { key: 'current_balance', label: 'Current Balance', type: 'number', defaultValue: 0 },
    ]}
  />
);
