import {
  RiDashboardLine,
  RiDatabase2Line,
  RiStore2Line,
  RiContactsBook2Line,
  RiShoppingBag3Line,
  RiTruckLine,
  RiComputerLine,
  RiFileList3Line,
  RiWallet3Line,
  RiBarChartBoxLine,
  RiCustomerService2Line,
  RiGiftLine,
  RiToolsLine,
  RiShieldUserLine,
  RiSettings3Line,
  RiGlobalLine,
  RiEqualizerLine,
  type RemixiconComponentType,
} from '@remixicon/react';

export interface NavChild {
  label: string;
  path: string;
}

export interface NavGroup {
  id: string;
  label: string;
  module: string;
  icon: RemixiconComponentType;
  path?: string;
  children?: NavChild[];
}

export const SIDEBAR_NAV: NavGroup[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    module: 'dashboard',
    icon: RiDashboardLine,
    path: '/Dashboard/Index',
  },
  {
    id: 'masters',
    label: 'Masters',
    module: 'masters',
    icon: RiDatabase2Line,
    children: [
      { label: 'Branch', path: '/masters/branches' },
      { label: 'Employee', path: '/masters/employees' },
      { label: 'Tax Group', path: '/masters/tax-groups' },
      { label: 'Coupon', path: '/masters/coupons' },
      { label: 'Loyalty Point', path: '/masters/loyalty-rules' },
      { label: 'Expense Type', path: '/masters/expense-types' },
      { label: 'Additional Charges', path: '/masters/additional-charges' },
      { label: 'Banks', path: '/masters/banks' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    module: 'inventory',
    icon: RiStore2Line,
    children: [
      { label: 'Brand', path: '/inventory/brands' },
      { label: 'Department', path: '/inventory/departments' },
      { label: 'Color', path: '/inventory/colors' },
      { label: 'Size', path: '/inventory/sizes' },
      { label: 'Size Group', path: '/inventory/size-groups' },
      { label: 'Category', path: '/inventory/categories' },
      { label: 'Sub Category', path: '/inventory/sub-categories' },
      { label: 'Product', path: '/inventory/products' },
      { label: 'Stock Verification', path: '/inventory/stock-verification' },
      { label: 'Not Found Register', path: '/inventory/not-found-register' },
    ],
  },
  {
    id: 'contacts',
    label: 'Contacts',
    module: 'contacts',
    icon: RiContactsBook2Line,
    children: [
      { label: 'Suppliers', path: '/contacts/suppliers' },
      { label: 'Customers', path: '/contacts/customers' },
    ],
  },
  {
    id: 'purchase',
    label: 'Purchase',
    module: 'purchase',
    icon: RiShoppingBag3Line,
    children: [
      { label: 'Purchase List', path: '/purchase/list' },
      { label: 'Purchase Return List', path: '/purchase/returns' },
    ],
  },
  {
    id: 'stock_transfer',
    label: 'Stock Transfer',
    module: 'stock_transfer',
    icon: RiTruckLine,
    children: [
      { label: 'Stock Transfer List', path: '/stock-transfer/list' },
      { label: 'Stock Request List', path: '/stock-transfer/requests' },
      { label: 'Stock Request Approval', path: '/stock-transfer/approvals' },
    ],
  },
  {
    id: 'pos',
    label: 'POS',
    module: 'pos',
    icon: RiComputerLine,
    children: [
      { label: 'POS Billing (Pos1)', path: '/POS/Pos1' },
      { label: 'Order List', path: '/pos/orders' },
      { label: 'Sales Register', path: '/pos/sales-register' },
      { label: 'Sales Exchanges', path: '/pos/exchanges' },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    module: 'sales',
    icon: RiFileList3Line,
    children: [{ label: 'Invoice', path: '/sales/invoices' }],
  },
  {
    id: 'payments',
    label: 'Payments',
    module: 'payments',
    icon: RiWallet3Line,
    children: [
      { label: 'Add Money', path: '/payments/add-money' },
      { label: 'Take Money Out', path: '/payments/take-money-out' },
      { label: 'Advance Payment', path: '/payments/advance-payment' },
      { label: 'Payment Received', path: '/payments/payment-received' },
      { label: 'Opening Balance', path: '/payments/opening-balance' },
      { label: 'Expenses', path: '/payments/expenses' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    module: 'reports',
    icon: RiBarChartBoxLine,
    path: '/reports',
  },
  {
    id: 'crm',
    label: 'CRM',
    module: 'crm',
    icon: RiCustomerService2Line,
    children: [
      { label: 'Variant Stock Levels', path: '/crm/variant-stock' },
      { label: 'Discount', path: '/crm/discounts' },
    ],
  },
  {
    id: 'gift_cards',
    label: 'Gift Cards',
    module: 'gift_cards',
    icon: RiGiftLine,
    children: [
      { label: 'Vouchers', path: '/gift-cards/vouchers' },
      { label: 'Voucher Styles', path: '/gift-cards/styles' },
    ],
  },
  {
    id: 'utilities',
    label: 'Utilities',
    module: 'utilities',
    icon: RiToolsLine,
    children: [{ label: 'Barcode Utility', path: '/utilities/barcode' }],
  },
  {
    id: 'user_management',
    label: 'User Management',
    module: 'user_management',
    icon: RiShieldUserLine,
    children: [
      { label: 'User Rights', path: '/users/rights' },
      { label: 'User Creation', path: '/users/create' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    module: 'settings',
    icon: RiSettings3Line,
    children: [
      { label: 'WhatsApp Configuration', path: '/settings/whatsapp' },
      { label: 'Integration', path: '/settings/integration' },
      { label: 'Email Configuration', path: '/settings/email' },
      { label: 'Report Scheduler', path: '/settings/scheduler' },
      { label: 'Webhooks', path: '/settings/webhooks' },
      { label: 'Add Webhook', path: '/Webhook/WebhookAdd' },
      { label: 'POS Settings', path: '/settings/pos' },
    ],
  },
  {
    id: 'ecommerce',
    label: 'HK E-Commerce',
    module: 'ecommerce',
    icon: RiGlobalLine,
    children: [
      { label: 'Orders', path: '/ecommerce/orders' },
      { label: 'Live Products', path: '/ecommerce/live-products' },
    ],
  },
  {
    id: 'manage',
    label: 'Manage',
    module: 'manage',
    icon: RiEqualizerLine,
    children: [
      { label: 'Manual Barcode Entry', path: '/manage/manual-barcode' },
      { label: 'Manual Product Entry', path: '/manage/manual-product' },
      { label: 'MRP Change', path: '/manage/mrp-change' },
      { label: 'Barcode Commission', path: '/manage/barcode-commission' },
    ],
  },
];
