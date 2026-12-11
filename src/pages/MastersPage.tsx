import React from 'react';
import { CrudModulePage } from '../components/common/CrudModulePage';
import { formatCurrency } from '../services/api';

export const BranchesPage: React.FC = () => (
  <CrudModulePage
    title="Branch"
    subtitle="Manage Hopkid retail stores and central warehouses"
    endpoint="/masters/branches"
    permissionModule="masters"
    columns={[
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Branch Name' },
      { key: 'type', label: 'Type' },
      { key: 'city', label: 'City' },
      { key: 'phone', label: 'Phone' },
      { key: 'gstin', label: 'GSTIN' },
    ]}
    fields={[
      { key: 'code', label: 'Branch Code', required: true },
      { key: 'name', label: 'Branch Name', required: true },
      { key: 'type', label: 'Type', type: 'select', options: [{ label: 'Retail Store', value: 'Retail Store' }, { label: 'Warehouse', value: 'Warehouse' }], defaultValue: 'Retail Store' },
      { key: 'phone', label: 'Phone' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'city', label: 'City' },
      { key: 'state', label: 'State' },
      { key: 'gstin', label: 'GSTIN' },
      { key: 'address', label: 'Address', type: 'textarea' },
    ]}
  />
);

export const EmployeesPage: React.FC = () => (
  <CrudModulePage
    title="Employee"
    subtitle="Manage store salesmen, cashiers, and staff commission rates"
    endpoint="/masters/employees"
    permissionModule="masters"
    columns={[
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Employee Name' },
      { key: 'designation', label: 'Designation' },
      { key: 'phone', label: 'Phone' },
      { key: 'commission_rate', label: 'Commission %', render: (r) => `${r.commission_rate}%` },
      { key: 'salary', label: 'Salary', render: (r) => formatCurrency(r.salary) },
    ]}
    fields={[
      { key: 'code', label: 'Employee Code', required: true },
      { key: 'name', label: 'Full Name', required: true },
      { key: 'phone', label: 'Phone' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'designation', label: 'Designation', defaultValue: 'Sales Executive' },
      { key: 'department', label: 'Department', defaultValue: 'Retail Sales' },
      { key: 'commission_rate', label: 'Commission %', type: 'number', defaultValue: 2 },
      { key: 'salary', label: 'Monthly Salary', type: 'number', defaultValue: 20000 },
      { key: 'joining_date', label: 'Joining Date', type: 'date' },
    ]}
  />
);

export const TaxGroupsPage: React.FC = () => (
  <CrudModulePage
    title="Tax Group"
    subtitle="Configure GST slabs (CGST, SGST, IGST)"
    endpoint="/masters/tax-groups"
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
    endpoint="/masters/coupons"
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
    endpoint="/masters/loyalty-rules"
    permissionModule="masters"
    columns={[
      { key: 'name', label: 'Rule Name' },
      { key: 'tier_name', label: 'Tier' },
      { key: 'points_per_100', label: 'Pts / ₹100' },
      { key: 'redeem_value_per_point', label: '₹ / Pt' },
      { key: 'min_redeem_points', label: 'Min Points' },
      { key: 'max_redeem_percent', label: 'Max Redeem %', render: (r) => `${r.max_redeem_percent}%` },
    ]}
    fields={[
      { key: 'name', label: 'Rule Name', required: true },
      { key: 'tier_name', label: 'Tier Name', defaultValue: 'Standard' },
      { key: 'points_per_100', label: 'Points per ₹100', type: 'number', defaultValue: 2 },
      { key: 'redeem_value_per_point', label: 'Redeem Value per Point (₹)', type: 'number', defaultValue: 1 },
      { key: 'min_redeem_points', label: 'Min Redeem Points', type: 'number', defaultValue: 20 },
      { key: 'max_redeem_percent', label: 'Max Bill Redeem (%)', type: 'number', defaultValue: 40 },
    ]}
  />
);

export const ExpenseTypesPage: React.FC = () => (
  <CrudModulePage
    title="Expense Type"
    subtitle="Categorize store and operational expenses"
    endpoint="/masters/expense-types"
    permissionModule="masters"
    columns={[
      { key: 'name', label: 'Expense Type' },
      { key: 'category', label: 'Category' },
      { key: 'description', label: 'Description' },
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
    title="Additional Charges"
    subtitle="Gift wrapping, alterations, and extra billing charges"
    endpoint="/masters/additional-charges"
    permissionModule="masters"
    columns={[
      { key: 'name', label: 'Charge Name' },
      { key: 'charge_type', label: 'Type' },
      { key: 'amount', label: 'Amount', render: (r) => formatCurrency(r.amount) },
    ]}
    fields={[
      { key: 'name', label: 'Charge Name', required: true },
      { key: 'charge_type', label: 'Charge Type', type: 'select', options: [{ label: 'FIXED', value: 'FIXED' }, { label: 'PERCENT', value: 'PERCENT' }], defaultValue: 'FIXED' },
      { key: 'amount', label: 'Amount', type: 'number', required: true },
    ]}
  />
);

export const BanksPage: React.FC = () => (
  <CrudModulePage
    title="Banks"
    subtitle="Manage bank accounts, UPI IDs, and live balances"
    endpoint="/masters/banks"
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
