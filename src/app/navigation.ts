import {
  RiAddCircleLine,
  RiBankLine,
  RiBarChartBoxLine,
  RiBarcodeLine,
  RiBox3Line,
  RiBuilding2Line,
  RiCalendarLine,
  RiClipboardCheckLine,
  RiComputerLine,
  RiContactsBook2Line,
  RiCoupon3Line,
  RiCustomerService2Line,
  RiDashboardLine,
  RiDatabase2Line,
  RiEqualizerLine,
  RiErrorWarningLine,
  RiExchangeLine,
  RiFileList3Line,
  RiGiftLine,
  RiHistoryLine,
  RiLayersLine,
  RiMailLine,
  RiMedalLine,
  RiMoneyRupeeCircleLine,
  RiPaletteLine,
  RiPercentLine,
  RiPriceTag3Line,
  RiRulerLine,
  RiSettings3Line,
  RiShieldCheckLine,
  RiShieldUserLine,
  RiShoppingBag3Line,
  RiStore2Line,
  RiToolsLine,
  RiTruckLine,
  RiUser3Line,
  RiWallet3Line,
  RiWebhookLine,
  RiWhatsappLine,
  type RemixiconComponentType,
} from '@/shared/components/FaIcons';

export interface NavChild {
  label: string;
  path: string;
  icon: RemixiconComponentType;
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
      { label: 'Branch', path: '/masters/branches', icon: RiBuilding2Line },
      { label: 'Employee', path: '/masters/employees', icon: RiUser3Line },
      { label: 'Tax Group', path: '/masters/tax-groups', icon: RiPercentLine },
      { label: 'Coupon', path: '/masters/coupons', icon: RiCoupon3Line },
      { label: 'Loyalty Point', path: '/masters/loyalty-rules', icon: RiMedalLine },
      { label: 'Expense Type', path: '/masters/expense-types', icon: RiMoneyRupeeCircleLine },
      { label: 'Additional Charges', path: '/masters/additional-charges', icon: RiAddCircleLine },
      { label: 'Banks', path: '/masters/banks', icon: RiBankLine },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    module: 'inventory',
    icon: RiStore2Line,
    children: [
      { label: 'Brand', path: '/inventory/brands', icon: RiPriceTag3Line },
      { label: 'Department', path: '/inventory/departments', icon: RiLayersLine },
      { label: 'Color', path: '/inventory/colors', icon: RiPaletteLine },
      { label: 'Size', path: '/inventory/sizes', icon: RiRulerLine },
      { label: 'Size Group', path: '/inventory/size-groups', icon: RiRulerLine },
      { label: 'Category', path: '/inventory/categories', icon: RiPriceTag3Line },
      { label: 'Sub Category', path: '/inventory/sub-categories', icon: RiPriceTag3Line },
      { label: 'Product', path: '/inventory/products', icon: RiBox3Line },
      { label: 'Stock Verification', path: '/inventory/stock-verification', icon: RiClipboardCheckLine },
      { label: 'Not Found Register', path: '/inventory/not-found-register', icon: RiErrorWarningLine },
    ],
  },
  {
    id: 'contacts',
    label: 'Contacts',
    module: 'contacts',
    icon: RiContactsBook2Line,
    children: [
      { label: 'Suppliers', path: '/contacts/suppliers', icon: RiTruckLine },
      { label: 'Customers', path: '/contacts/customers', icon: RiUser3Line },
    ],
  },
  {
    id: 'purchase',
    label: 'Purchase',
    module: 'purchase',
    icon: RiShoppingBag3Line,
    children: [
      { label: 'Purchase List', path: '/purchase/list', icon: RiFileList3Line },
      { label: 'Purchase Return List', path: '/purchase/returns', icon: RiExchangeLine },
    ],
  },
  {
    id: 'stock_transfer',
    label: 'Stock Transfer',
    module: 'stock_transfer',
    icon: RiTruckLine,
    children: [
      { label: 'Stock Transfer List', path: '/stock-transfer/list', icon: RiExchangeLine },
      { label: 'Stock Request List', path: '/stock-transfer/requests', icon: RiFileList3Line },
      { label: 'Stock Request Approval', path: '/stock-transfer/approvals', icon: RiClipboardCheckLine },
    ],
  },
  {
    id: 'stock_management',
    label: 'Stock Management',
    module: 'inventory',
    icon: RiBox3Line,
    children: [
      { label: 'Stock Verification', path: '/inventory/stock-verification', icon: RiClipboardCheckLine },
      { label: 'Not Found Register', path: '/inventory/not-found-register', icon: RiFileList3Line },
      { label: 'Barcode Replace', path: '/inventory/barcode-replace', icon: RiBarcodeLine },
      { label: 'Manual Barcode Entry', path: '/manage/manual-barcode', icon: RiBarcodeLine },
      { label: 'Manual Product Entry', path: '/manage/manual-product', icon: RiBox3Line },
      { label: 'MRP Change', path: '/manage/mrp-change', icon: RiMoneyRupeeCircleLine },
    ],
  },
  {
    id: 'pos',
    label: 'POS',
    module: 'pos',
    icon: RiComputerLine,
    children: [
      { label: 'Order List', path: '/pos/orders', icon: RiFileList3Line },
      { label: 'Sales Register', path: '/pos/sales-register', icon: RiWallet3Line },
      { label: 'Sales Exchanges', path: '/pos/exchanges', icon: RiExchangeLine },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    module: 'sales',
    icon: RiFileList3Line,
    children: [{ label: 'Invoice', path: '/sales/invoices', icon: RiFileList3Line }],
  },
  {
    id: 'payments',
    label: 'Payments',
    module: 'payments',
    icon: RiWallet3Line,
    children: [
      { label: 'Add Money', path: '/payments/add-money', icon: RiAddCircleLine },
      { label: 'Take Money Out', path: '/payments/take-money-out', icon: RiMoneyRupeeCircleLine },
      { label: 'Advance Payment', path: '/payments/advance-payment', icon: RiWallet3Line },
      { label: 'Payment Received', path: '/payments/payment-received', icon: RiClipboardCheckLine },
      { label: 'Opening Balance', path: '/payments/opening-balance', icon: RiBankLine },
      { label: 'Expenses', path: '/payments/expenses', icon: RiMoneyRupeeCircleLine },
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
      { label: 'Variant Stock Levels', path: '/crm/variant-stock', icon: RiLayersLine },
      { label: 'Discount', path: '/crm/discounts', icon: RiPercentLine },
    ],
  },
  {
    id: 'gift_cards',
    label: 'Gift Cards',
    module: 'gift_cards',
    icon: RiGiftLine,
    children: [
      { label: 'Vouchers', path: '/gift-cards/vouchers', icon: RiCoupon3Line },
      { label: 'Voucher Styles', path: '/gift-cards/styles', icon: RiPaletteLine },
    ],
  },
  {
    id: 'utilities',
    label: 'Utilities',
    module: 'utilities',
    icon: RiToolsLine,
    children: [{ label: 'Barcode Utility', path: '/utilities/barcode', icon: RiBarcodeLine }],
  },
  {
    id: 'user_management',
    label: 'User Management',
    module: 'user_management',
    icon: RiShieldUserLine,
    children: [
      { label: 'User Rights', path: '/users/rights', icon: RiShieldCheckLine },
      { label: 'User Creation', path: '/users/create', icon: RiUser3Line },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    module: 'settings',
    icon: RiSettings3Line,
    children: [
      { label: 'WhatsApp Configuration', path: '/settings/whatsapp', icon: RiWhatsappLine },
      { label: 'Integration', path: '/settings/integration', icon: RiWebhookLine },
      { label: 'Email Configuration', path: '/settings/email', icon: RiMailLine },
      { label: 'Report Scheduler', path: '/settings/scheduler', icon: RiCalendarLine },
      { label: 'Webhooks', path: '/settings/webhooks', icon: RiWebhookLine },
      { label: 'Add Webhook', path: '/Webhook/WebhookAdd', icon: RiAddCircleLine },
      { label: 'POS Settings', path: '/settings/pos', icon: RiComputerLine },
      { label: 'Activity Logs', path: '/settings/activity-logs', icon: RiHistoryLine },
    ],
  },
  {
    id: 'manage',
    label: 'Manage',
    module: 'manage',
    icon: RiEqualizerLine,
    children: [
      { label: 'Manual Barcode Entry', path: '/manage/manual-barcode', icon: RiBarcodeLine },
      { label: 'Manual Product Entry', path: '/manage/manual-product', icon: RiBox3Line },
      { label: 'MRP Change', path: '/manage/mrp-change', icon: RiMoneyRupeeCircleLine },
      { label: 'Barcode Commission', path: '/manage/barcode-commission', icon: RiPercentLine },
    ],
  },
];
