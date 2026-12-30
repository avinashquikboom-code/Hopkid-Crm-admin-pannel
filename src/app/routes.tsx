import { lazy, type ComponentType, type ReactElement } from 'react';

/** `lazy` for modules that use named exports, so each feature becomes its own chunk. */
function page<M extends Record<string, any>, K extends keyof M & string>(load: () => Promise<M>, name: K) {
  return lazy(async () => ({ default: (await load())[name] as ComponentType<any> }));
}

const masterLists = () => import('@/features/masters/pages/MasterListPages');
const TaxGroupsPage = page(masterLists, 'TaxGroupsPage');
const CouponsPage = page(masterLists, 'CouponsPage');
const LoyaltyRulesPage = page(masterLists, 'LoyaltyRulesPage');
const ExpenseTypesPage = page(() => import('@/features/masters/pages/ExpenseTypesPage'), 'ExpenseTypesPage');
const ExpenseTypeFormPage = page(() => import('@/features/masters/pages/ExpenseTypeFormPage'), 'ExpenseTypeFormPage');
const AdditionalChargesPage = page(masterLists, 'AdditionalChargesPage');
const BanksPage = page(() => import('@/features/masters/pages/BanksPage'), 'BanksPage');
const BankMasterFormPage = page(() => import('@/features/masters/pages/BankMasterFormPage'), 'BankMasterFormPage');
const BranchesPage = page(() => import('@/features/masters/pages/BranchesPage'), 'BranchesPage');
const BranchMasterFormPage = page(() => import('@/features/masters/pages/BranchMasterFormPage'), 'BranchMasterFormPage');
const EmployeesPage = page(() => import('@/features/masters/pages/EmployeesPage'), 'EmployeesPage');
const EmployeeMasterFormPage = page(() => import('@/features/masters/pages/EmployeeMasterFormPage'), 'EmployeeMasterFormPage');

const lookups = () => import('@/features/inventory/pages/InventoryLookupPages');
const BrandsPage = page(lookups, 'BrandsPage');
const DepartmentsPage = page(() => import('@/features/masters/pages/DepartmentsPage'), 'DepartmentsPage');
const DepartmentFormPage = page(() => import('@/features/masters/pages/DepartmentFormPage'), 'DepartmentFormPage');
const ColorsPage = page(() => import('@/features/masters/pages/ColorsPage'), 'ColorsPage');
const ColorFormPage = page(() => import('@/features/masters/pages/ColorFormPage'), 'ColorFormPage');
const SizesPage = page(() => import('@/features/masters/pages/SizesPage'), 'SizesPage');
const SizeFormPage = page(() => import('@/features/masters/pages/SizeFormPage'), 'SizeFormPage');
const SizeGroupsPage = page(() => import('@/features/masters/pages/SizeGroupsPage'), 'SizeGroupsPage');
const SizeGroupFormPage = page(() => import('@/features/masters/pages/SizeGroupFormPage'), 'SizeGroupFormPage');
const CategoriesPage = page(() => import('@/features/inventory/pages/CategoriesPage'), 'CategoriesPage');
const CategoryFormPage = page(() => import('@/features/inventory/pages/CategoryFormPage'), 'CategoryFormPage');
const SubCategoriesPage = page(() => import('@/features/inventory/pages/SubCategoriesPage'), 'SubCategoriesPage');
const SubCategoryFormPage = page(() => import('@/features/inventory/pages/SubCategoryFormPage'), 'SubCategoryFormPage');
const NotFoundRegisterPage = page(lookups, 'NotFoundRegisterPage');
const ProductsPage = page(() => import('@/features/inventory/pages/ProductsPage'), 'ProductsPage');
const ProductMasterFormPage = page(() => import('@/features/inventory/pages/ProductMasterFormPage'), 'ProductMasterFormPage');
const StockVerificationPage = page(() => import('@/features/inventory/pages/StockVerificationPage'), 'StockVerificationPage');
const BarcodeUtilityPage = page(() => import('@/features/inventory/pages/BarcodeUtilityPage'), 'BarcodeUtilityPage');
const ManageVariantOpsPage = page(() => import('@/features/inventory/pages/ManageVariantOpsPage'), 'ManageVariantOpsPage');

const DashboardPage = page(() => import('@/features/dashboard/pages/DashboardPage'), 'DashboardPage');
const CustomersPage = page(() => import('@/features/contacts/pages/CustomersPage'), 'CustomersPage');
const CustomerFormPage = page(() => import('@/features/contacts/pages/CustomerFormPage'), 'CustomerFormPage');
const CustomerDetailsPage = page(() => import('@/features/contacts/pages/CustomerDetailsPage'), 'CustomerDetailsPage');
const SuppliersPage = page(() => import('@/features/contacts/pages/SuppliersPage'), 'SuppliersPage');
const SupplierFormPage = page(() => import('@/features/contacts/pages/SupplierFormPage'), 'SupplierFormPage');
const PurchaseListPage = page(() => import('@/features/purchase/pages/PurchaseListPage'), 'PurchaseListPage');
const PurchaseFormPage = page(() => import('@/features/purchase/pages/PurchaseFormPage'), 'PurchaseFormPage');
const PurchaseReturnListPage = page(() => import('@/features/purchase/pages/PurchaseReturnListPage'), 'PurchaseReturnListPage');
const PurchaseReturnFormPage = page(() => import('@/features/purchase/pages/PurchaseReturnFormPage'), 'PurchaseReturnFormPage');
const StockTransferListPage = page(() => import('@/features/stock-transfer/pages/StockTransferListPage'), 'StockTransferListPage');
const StockTransferFormPage = page(() => import('@/features/stock-transfer/pages/StockTransferFormPage'), 'StockTransferFormPage');
const StockRequestsPage = page(() => import('@/features/stock-transfer/pages/StockRequestsPage'), 'StockRequestsPage');
const StockRequestFormPage = page(() => import('@/features/stock-transfer/pages/StockRequestFormPage'), 'StockRequestFormPage');
const SalesRegisterPage = page(() => import('@/features/pos/pages/SalesRegisterPage'), 'SalesRegisterPage');
const SalesExchangesPage = page(() => import('@/features/pos/pages/SalesExchangesPage'), 'SalesExchangesPage');
const SalesExchangesListPage = page(() => import('@/features/pos/pages/SalesExchangesListPage'), 'SalesExchangesListPage');
const SaleReturnPage = page(() => import('@/features/pos/pages/SaleReturnPage'), 'SaleReturnPage');
const SalesInvoicesPage = page(() => import('@/features/sales/pages/SalesInvoicesPage'), 'SalesInvoicesPage');
const SalesInvoiceFormPage = page(() => import('@/features/sales/pages/SalesInvoiceFormPage'), 'SalesInvoiceFormPage');
const PaymentTransactionsPage = page(() => import('@/features/payments/pages/PaymentTransactionsPage'), 'PaymentTransactionsPage');
const ExpensesPage = page(() => import('@/features/payments/pages/ExpensesPage'), 'ExpensesPage');
const ReportsPage = page(() => import('@/features/reports/pages/ReportsPage'), 'ReportsPage');
const SalesItemRegisterPage = page(() => import('@/features/reports/pages/SalesItemRegisterPage'), 'SalesItemRegisterPage');
const SalesReturnItemRegisterPage = page(() => import('@/features/reports/pages/SalesReturnItemRegisterPage'), 'SalesReturnItemRegisterPage');
const BrandWiseSalesSummaryPage = page(() => import('@/features/reports/pages/BrandWiseSalesSummaryPage'), 'BrandWiseSalesSummaryPage');
const VariantStockLevelsPage = page(() => import('@/features/crm/pages/VariantStockLevelsPage'), 'VariantStockLevelsPage');
const CrmDiscountsPage = page(() => import('@/features/crm/pages/CrmDiscountsPage'), 'CrmDiscountsPage');
const VouchersPage = page(() => import('@/features/gift-cards/pages/VouchersPage'), 'VouchersPage');
const VoucherStylesPage = page(() => import('@/features/gift-cards/pages/VoucherStylesPage'), 'VoucherStylesPage');
const UserCreationPage = page(() => import('@/features/users/pages/UserCreationPage'), 'UserCreationPage');
const UserRightsPage = page(() => import('@/features/users/pages/UserRightsPage'), 'UserRightsPage');
const SettingsConfigPage = page(() => import('@/features/settings/pages/SettingsConfigPage'), 'SettingsConfigPage');
const IntegrationsPage = page(() => import('@/features/settings/pages/IntegrationsPage'), 'IntegrationsPage');
const ChangePasswordPage = page(() => import('@/features/settings/pages/ChangePasswordPage'), 'ChangePasswordPage');
const WebhooksPage = page(() => import('@/features/settings/pages/WebhooksPage'), 'WebhooksPage');
const ActivityLogsPage = page(() => import('@/features/settings/pages/ActivityLogsPage'), 'ActivityLogsPage');
const OnlineOrdersPage = page(() => import('@/features/online-orders/pages/OnlineOrdersPage'), 'OnlineOrdersPage');

// HQ Accountant Department
const AccountantDashboardPage = page(() => import('@/features/accounting/pages/AccountantDashboardPage'), 'AccountantDashboardPage');
const AccountingSalesPage = page(() => import('@/features/accounting/pages/AccountingSalesPage'), 'AccountingSalesPage');
const AccountingPurchasesPage = page(() => import('@/features/accounting/pages/AccountingPurchasesPage'), 'AccountingPurchasesPage');
const AccountingPaymentsPage = page(() => import('@/features/accounting/pages/AccountingPaymentsPage'), 'AccountingPaymentsPage');
const CustomerReceivablesPage = page(() => import('@/features/accounting/pages/CustomerReceivablesPage'), 'CustomerReceivablesPage');
const SupplierPayablesPage = page(() => import('@/features/accounting/pages/SupplierPayablesPage'), 'SupplierPayablesPage');
const CreditDebitNotesPage = page(() => import('@/features/accounting/pages/CreditDebitNotesPage'), 'CreditDebitNotesPage');
const AccountingExpensesPage = page(() => import('@/features/accounting/pages/AccountingExpensesPage'), 'AccountingExpensesPage');
const GstTaxationPage = page(() => import('@/features/accounting/pages/GstTaxationPage'), 'GstTaxationPage');
const BankReconciliationPage = page(() => import('@/features/accounting/pages/BankReconciliationPage'), 'BankReconciliationPage');
const FinancialReportsPage = page(() => import('@/features/accounting/pages/FinancialReportsPage'), 'FinancialReportsPage');
const AccountingAuditLogsPage = page(() => import('@/features/accounting/pages/AccountingAuditLogsPage'), 'AccountingAuditLogsPage');

// HQ Audit & Compliance
const AuditPlansPage = page(() => import('@/features/audit/pages/AuditPlansPage'), 'AuditPlansPage');
const GstAuditPage = page(() => import('@/features/audit/pages/GstAuditPage'), 'GstAuditPage');
const PurchaseSalesAuditPage = page(() => import('@/features/audit/pages/PurchaseSalesAuditPage'), 'PurchaseSalesAuditPage');
const PaymentBankAuditPage = page(() => import('@/features/audit/pages/PaymentBankAuditPage'), 'PaymentBankAuditPage');
const ExpenseAuditPage = page(() => import('@/features/audit/pages/ExpenseAuditPage'), 'ExpenseAuditPage');
const InventoryStockAuditPage = page(() => import('@/features/audit/pages/InventoryStockAuditPage'), 'InventoryStockAuditPage');
const TaxCompliancePage = page(() => import('@/features/audit/pages/TaxCompliancePage'), 'TaxCompliancePage');
const AuditFindingsPage = page(() => import('@/features/audit/pages/AuditFindingsPage'), 'AuditFindingsPage');
const AuditDocumentsPage = page(() => import('@/features/audit/pages/AuditDocumentsPage'), 'AuditDocumentsPage');
const AuditTrailPage = page(() => import('@/features/audit/pages/AuditTrailPage'), 'AuditTrailPage');
const AuditReportsPage = page(() => import('@/features/audit/pages/AuditReportsPage'), 'AuditReportsPage');

// Delivery Management
const DeliveryDashboardPage = page(() => import('@/features/delivery/pages/DeliveryDashboardPage'), 'DeliveryDashboardPage');
const DeliveryAgentsPage = page(() => import('@/features/delivery/pages/DeliveryAgentsPage'), 'DeliveryAgentsPage');
const DeliveryOrdersPage = page(() => import('@/features/delivery/pages/DeliveryOrdersPage'), 'DeliveryOrdersPage');
const deliveryOps = () => import('@/features/delivery/pages/DeliveryOpsPages');
const DeliveryPartnersPage = page(deliveryOps, 'DeliveryPartnersPage');
const LiveTrackingPage = page(deliveryOps, 'LiveTrackingPage');
const CodSettlementPage = page(deliveryOps, 'CodSettlementPage');
const DeliveryReportsPage = page(deliveryOps, 'DeliveryReportsPage');
const DeliverySettingsPage = page(deliveryOps, 'DeliverySettingsPage');

export const PosPage = page(() => import('@/features/pos/pages/PosPage'), 'PosPage');
const PosOrdersPage = page(() => import('@/features/pos/pages/PosOrdersPage'), 'PosOrdersPage');

export interface AppRoute {
  path: string;
  element: ReactElement;
}

/** Routes rendered inside the sidebar shell. Paths are matched without regard to case. */
export const SHELL_ROUTES: AppRoute[] = [
  { path: '/', element: <DashboardPage /> },
  { path: '/Dashboard/Index', element: <DashboardPage /> },

  // Masters
  { path: '/masters/branches', element: <BranchesPage /> },
  { path: '/masters/branches/new', element: <BranchMasterFormPage /> },
  { path: '/masters/branches/:id/edit', element: <BranchMasterFormPage /> },
  { path: '/masters/employees', element: <EmployeesPage /> },
  { path: '/masters/employees/new', element: <EmployeeMasterFormPage /> },
  { path: '/masters/employees/:id/edit', element: <EmployeeMasterFormPage /> },
  { path: '/masters/tax-groups', element: <TaxGroupsPage /> },
  { path: '/masters/coupons', element: <CouponsPage /> },
  { path: '/masters/loyalty-rules', element: <LoyaltyRulesPage /> },
  { path: '/masters/expense-types', element: <ExpenseTypesPage /> },
  { path: '/Department/DepartmentList', element: <DepartmentsPage /> },
  { path: '/Department/AddDepartment', element: <DepartmentFormPage /> },
  { path: '/Department/EditDepartment/:id', element: <DepartmentFormPage /> },
  { path: '/masters/departments', element: <DepartmentsPage /> },
  { path: '/ExpenseType/ExpenseTypeList', element: <ExpenseTypesPage /> },
  { path: '/ExpenseType/AddExpenseType', element: <ExpenseTypeFormPage /> },
  { path: '/ExpenseType/EditExpenseType/:id', element: <ExpenseTypeFormPage /> },
  { path: '/masters/additional-charges', element: <AdditionalChargesPage /> },
  { path: '/masters/banks', element: <BanksPage /> },
  { path: '/masters/banks/new', element: <BankMasterFormPage /> },
  { path: '/masters/banks/:id/edit', element: <BankMasterFormPage /> },
  { path: '/Bank/AddBank', element: <BankMasterFormPage /> },
  { path: '/Bank/BankList', element: <BanksPage /> },

  // Inventory
  { path: '/inventory/brands', element: <BrandsPage /> },
  { path: '/inventory/departments', element: <DepartmentsPage /> },
  { path: '/inventory/colors', element: <ColorsPage /> },
  { path: '/inventory/colors/add', element: <ColorFormPage /> },
  { path: '/inventory/colors/:id/edit', element: <ColorFormPage /> },
  { path: '/inventory/sizes', element: <SizesPage /> },
  { path: '/inventory/sizes/add', element: <SizeFormPage /> },
  { path: '/inventory/sizes/edit/:id', element: <SizeFormPage /> },
  { path: '/inventory/size-groups', element: <SizeGroupsPage /> },
  { path: '/inventory/size-groups/add', element: <SizeGroupFormPage /> },
  { path: '/inventory/size-groups/edit/:id', element: <SizeGroupFormPage /> },
  { path: '/inventory/categories', element: <CategoriesPage /> },
  { path: '/inventory/categories/new', element: <CategoryFormPage /> },
  { path: '/inventory/categories/:id/edit', element: <CategoryFormPage /> },
  { path: '/Category/CategoryList', element: <CategoriesPage /> },
  { path: '/Category/CategoryAdd', element: <CategoryFormPage /> },
  { path: '/Category/CategoryUpdate', element: <CategoryFormPage /> },
  { path: '/inventory/sub-categories', element: <SubCategoriesPage /> },
  { path: '/inventory/sub-categories/new', element: <SubCategoryFormPage /> },
  { path: '/inventory/sub-categories/:id/edit', element: <SubCategoryFormPage /> },
  { path: '/SubCategory/SubCategoryList', element: <SubCategoriesPage /> },
  { path: '/SubCategory/SubCategoryAdd', element: <SubCategoryFormPage /> },
  { path: '/SubCategory/SubCategoryUpdate', element: <SubCategoryFormPage /> },
  { path: '/inventory/products', element: <ProductsPage /> },
  { path: '/inventory/products/new', element: <ProductMasterFormPage /> },
  { path: '/inventory/products/:id/edit', element: <ProductMasterFormPage /> },
  { path: '/inventory/products/:id/view', element: <ProductMasterFormPage readOnly /> },
  { path: '/Product/ProductList', element: <ProductsPage /> },
  { path: '/Product/ProductAdd', element: <ProductMasterFormPage /> },
  { path: '/Product/ProductEdit/:id', element: <ProductMasterFormPage /> },
  { path: '/Product/ProductView/:id', element: <ProductMasterFormPage readOnly /> },
  { path: '/inventory/stock-verification', element: <StockVerificationPage /> },
  { path: '/inventory/not-found-register', element: <NotFoundRegisterPage /> },
  { path: '/inventory/barcode-replace', element: <ManageVariantOpsPage mode="barcode" title="Barcode Replace" subtitle="Search and replace existing product variant barcodes" /> },

  // Contacts
  { path: '/contacts/suppliers', element: <SuppliersPage /> },
  { path: '/contacts/suppliers/new', element: <SupplierFormPage /> },
  { path: '/contacts/suppliers/:id/edit', element: <SupplierFormPage /> },
  { path: '/Supply/SupplyAdd', element: <SupplierFormPage /> },
  { path: '/contacts/customers', element: <CustomersPage /> },
  { path: '/contacts/customers/new', element: <CustomerFormPage /> },
  { path: '/contacts/customers/:id', element: <CustomerDetailsPage /> },
  { path: '/contacts/customers/:id/edit', element: <CustomerFormPage /> },
  { path: '/Customer/CustomerList', element: <CustomersPage /> },
  { path: '/Customer/CustomerAdd', element: <CustomerFormPage /> },

  // Purchase
  { path: '/purchase/list', element: <PurchaseListPage /> },
  { path: '/purchase/new', element: <PurchaseFormPage /> },
  { path: '/Purchase/PurchaseAdd', element: <PurchaseFormPage /> },
  { path: '/purchase/returns', element: <PurchaseReturnListPage /> },
  { path: '/purchase/returns/new', element: <PurchaseReturnFormPage /> },
  { path: '/purchase/returns/:id/edit', element: <PurchaseReturnFormPage /> },
  { path: '/Product/PurchaseReturnList', element: <PurchaseReturnListPage /> },
  { path: '/Product/PurchaseReturn', element: <PurchaseReturnFormPage /> },

  // Stock transfer
  { path: '/stock-transfer/list', element: <StockTransferListPage /> },
  { path: '/stock-transfer/new', element: <StockTransferFormPage /> },
  { path: '/StockTransfer/StockTransferAdd', element: <StockTransferFormPage /> },
  { path: '/stock-transfer/requests', element: <StockRequestsPage /> },
  { path: '/stock-transfer/approvals', element: <StockRequestsPage approvalMode /> },
  { path: '/StockRequest/StockRequest', element: <StockRequestFormPage /> },
  { path: '/StockRequest/StockRequestlist', element: <StockRequestsPage /> },
  { path: '/StockRequest/StockRequestApprovelist', element: <StockRequestsPage approvalMode /> },
  { path: '/StockTransfer/StockTransferList', element: <StockTransferListPage /> },

  // POS and sales
  { path: '/pos/orders', element: <PosOrdersPage title="POS Order List" /> },
  { path: '/pos/sales-register', element: <SalesRegisterPage /> },
  { path: '/pos/returns', element: <SaleReturnPage /> },
  { path: '/pos/exchanges', element: <SalesExchangesListPage /> },
  { path: '/sales/invoices', element: <SalesInvoicesPage title="Sale List" /> },
  { path: '/sales/invoices/new', element: <SalesInvoiceFormPage /> },
  { path: '/sales/invoices/create', element: <SalesInvoiceFormPage /> },
  { path: '/Sale/SaleList', element: <SalesInvoicesPage title="Sale List" /> },
  { path: '/Sale/SalesInvoice', element: <SalesInvoiceFormPage /> },
  { path: '/Sale/SalesRegister', element: <SalesRegisterPage /> },

  // Payments
  { path: '/payments/add-money', element: <PaymentTransactionsPage txnType="ADD_MONEY" title="Add Money" subtitle="Record bank or cash deposits" /> },
  { path: '/Money/MoneyList', element: <PaymentTransactionsPage txnType="ADD_MONEY" title="Money List" subtitle="Record bank or cash deposits" /> },
  { path: '/Money/MoneyAdd', element: <PaymentTransactionsPage txnType="ADD_MONEY" title="Add Money" subtitle="Record bank or cash deposits" initialFormOpen /> },
  { path: '/payments/take-money-out', element: <PaymentTransactionsPage txnType="TAKE_MONEY_OUT" title="Take Money Out" subtitle="Record vendor payouts and withdrawals" /> },
  { path: '/Money/TakeMoneyOutList', element: <PaymentTransactionsPage txnType="TAKE_MONEY_OUT" title="Take Money Out" subtitle="Record vendor payouts and withdrawals" /> },
  { path: '/Money/TakeMoneyOutAdd', element: <PaymentTransactionsPage txnType="TAKE_MONEY_OUT" title="Add Take Money Out" subtitle="Record vendor payouts and withdrawals" initialFormOpen /> },
  { path: '/payments/advance-payment', element: <PaymentTransactionsPage txnType="ADVANCE_PAYMENT" title="Advance Payment" subtitle="Record customer or supplier advances" /> },
  { path: '/AdvancePayment/AdvancePaymentList', element: <PaymentTransactionsPage txnType="ADVANCE_PAYMENT" title="Advance Payment List" subtitle="Record customer or supplier advances" /> },
  { path: '/AdvancePayment/AddAdvancePayment', element: <PaymentTransactionsPage txnType="ADVANCE_PAYMENT" title="Add Advance Payment" subtitle="Record customer or supplier advances" initialFormOpen /> },
  { path: '/payments/payment-received', element: <PaymentTransactionsPage txnType="PAYMENT_RECEIVED" title="Payment Received" subtitle="Track customer collections and dues" /> },
  { path: '/PaymentReceived/PaymentReceivedList', element: <PaymentTransactionsPage txnType="PAYMENT_RECEIVED" title="Payment Received List" subtitle="Track customer collections and dues" /> },
  { path: '/PaymentReceived/AddPaymentReceived', element: <PaymentTransactionsPage txnType="PAYMENT_RECEIVED" title="Add Payment Received" subtitle="Track customer collections and dues" initialFormOpen /> },
  { path: '/payments/opening-balance', element: <PaymentTransactionsPage txnType="OPENING_BALANCE" title="Opening Balance" subtitle="Manage cash & bank opening balances" /> },
  { path: '/OpeningBalance/OpeningBalanceList', element: <PaymentTransactionsPage txnType="OPENING_BALANCE" title="Opening Balance List" subtitle="Manage cash & bank opening balances" /> },
  { path: '/OpeningBalance/AddOpeningBalance', element: <PaymentTransactionsPage txnType="OPENING_BALANCE" title="Add Opening Balance" subtitle="Manage cash & bank opening balances" initialFormOpen /> },
  { path: '/payments/expenses', element: <ExpensesPage /> },
  { path: '/Expense/ExpenseList', element: <ExpensesPage /> },
  { path: '/Expense/ExpenseAdd', element: <ExpensesPage initialFormOpen /> },

  // Reports, CRM, gift cards, utilities
  { path: '/reports', element: <ReportsPage /> },
  { path: '/Report/Report', element: <ReportsPage /> },
  { path: '/Report/SalesandItemReport', element: <SalesItemRegisterPage /> },
  { path: '/Report/SalesandItemReportBrandWise', element: <SalesItemRegisterPage brandWise /> },
  { path: '/Report/SalesandItemReturn', element: <SalesReturnItemRegisterPage /> },
  { path: '/Report/BrandwiseSalesAndItemReturnReport', element: <SalesReturnItemRegisterPage brandWise /> },
  { path: '/Report/BrandwiseSalesSummaryReport', element: <BrandWiseSalesSummaryPage /> },
  { path: '/crm/variant-stock', element: <VariantStockLevelsPage /> },
  { path: '/VariantStockLevel/VariantStockLevels', element: <VariantStockLevelsPage /> },
  { path: '/crm/discounts', element: <CrmDiscountsPage /> },
  { path: '/Discount/DiscountList', element: <CrmDiscountsPage /> },
  { path: '/Discount/DiscountCreate', element: <CrmDiscountsPage /> },
  { path: '/gift-cards/vouchers', element: <VouchersPage /> },
  { path: '/gift-cards/styles', element: <VoucherStylesPage /> },
  { path: '/utilities/barcode', element: <BarcodeUtilityPage /> },

  // Users
  { path: '/users/rights', element: <UserRightsPage /> },
  { path: '/users/create', element: <UserCreationPage /> },

  // Settings
  { path: '/settings/whatsapp', element: <SettingsConfigPage settingKey="whatsapp_config" category="whatsapp" title="WhatsApp Configuration" subtitle="Configure Meta WhatsApp Business API & automated invoice alerts" /> },
  { path: '/settings/integration', element: <IntegrationsPage /> },
  { path: '/settings/email', element: <SettingsConfigPage settingKey="email_config" category="email" title="Email Configuration" subtitle="Configure SMTP server and sender settings" /> },
  { path: '/settings/scheduler', element: <SettingsConfigPage settingKey="report_scheduler" category="scheduler" title="Report Scheduler" subtitle="Automate daily sales summary emails" /> },
  { path: '/settings/pos', element: <SettingsConfigPage settingKey="pos_settings" category="pos" title="POS Settings" subtitle="Configure negative stock rules, auto-print, round-off & loyalty" /> },
  { path: '/settings/webhooks', element: <WebhooksPage /> },
  { path: '/settings/activity-logs', element: <ActivityLogsPage /> },
  { path: '/settings/change-password', element: <ChangePasswordPage /> },
  { path: '/activity-logs', element: <ActivityLogsPage /> },
  { path: '/Webhook/WebhookAdd', element: <WebhooksPage /> },

  // Online orders
  { path: '/ecommerce/orders', element: <OnlineOrdersPage /> },
  { path: '/orders/online', element: <OnlineOrdersPage /> },
  { path: '/ecommerce/live-products', element: <ProductsPage /> },

  // HQ Accountant Department
  { path: '/accounting', element: <AccountantDashboardPage /> },
  { path: '/accounting/dashboard', element: <AccountantDashboardPage /> },
  { path: '/accounting/sales', element: <AccountingSalesPage /> },
  { path: '/accounting/purchases', element: <AccountingPurchasesPage /> },
  { path: '/accounting/payments', element: <AccountingPaymentsPage /> },
  { path: '/accounting/receivables', element: <CustomerReceivablesPage /> },
  { path: '/accounting/payables', element: <SupplierPayablesPage /> },
  { path: '/accounting/notes', element: <CreditDebitNotesPage /> },
  { path: '/accounting/expenses', element: <AccountingExpensesPage /> },
  { path: '/accounting/gst', element: <GstTaxationPage /> },
  { path: '/accounting/bank-reconciliation', element: <BankReconciliationPage /> },
  { path: '/accounting/reports', element: <FinancialReportsPage /> },
  { path: '/accounting/audit-logs', element: <AccountingAuditLogsPage /> },

  // HQ Audit & Compliance
  { path: '/audit', element: <AuditPlansPage auditType="INTERNAL" /> },
  { path: '/audit/internal', element: <AuditPlansPage auditType="INTERNAL" /> },
  { path: '/audit/external-ca', element: <AuditPlansPage auditType="EXTERNAL_CA" /> },
  { path: '/audit/gst', element: <GstAuditPage /> },
  { path: '/audit/purchase-sales', element: <PurchaseSalesAuditPage /> },
  { path: '/audit/payment-bank', element: <PaymentBankAuditPage /> },
  { path: '/audit/expenses', element: <ExpenseAuditPage /> },
  { path: '/audit/inventory-stock', element: <InventoryStockAuditPage /> },
  { path: '/audit/tax-compliance', element: <TaxCompliancePage /> },
  { path: '/audit/findings', element: <AuditFindingsPage /> },
  { path: '/audit/documents', element: <AuditDocumentsPage /> },
  { path: '/audit/trail', element: <AuditTrailPage /> },
  { path: '/audit/reports', element: <AuditReportsPage /> },

  // Delivery Management
  { path: '/delivery', element: <DeliveryDashboardPage /> },
  { path: '/delivery/dashboard', element: <DeliveryDashboardPage /> },
  { path: '/delivery/agents', element: <DeliveryAgentsPage /> },
  { path: '/delivery/partners', element: <DeliveryPartnersPage /> },
  { path: '/delivery/unassigned', element: <DeliveryOrdersPage bucket="unassigned" title="Unassigned Orders" /> },
  { path: '/delivery/assignments', element: <DeliveryOrdersPage bucket="assigned" title="Order Assignments" /> },
  { path: '/delivery/tracking', element: <LiveTrackingPage /> },
  { path: '/delivery/history', element: <DeliveryOrdersPage bucket="history" title="Delivery History" /> },
  { path: '/delivery/failed', element: <DeliveryOrdersPage bucket="failed" title="Failed Deliveries" /> },
  { path: '/delivery/returns', element: <DeliveryOrdersPage bucket="returns" title="Return to Store" /> },
  { path: '/delivery/cod-collection', element: <CodSettlementPage title="COD Collection" /> },
  { path: '/delivery/cod-settlement', element: <CodSettlementPage title="COD Settlement" /> },
  { path: '/delivery/reports', element: <DeliveryReportsPage /> },
  { path: '/delivery/settings', element: <DeliverySettingsPage /> },

  // Manage
  { path: '/manage/manual-barcode', element: <ManageVariantOpsPage mode="barcode" title="Manual Barcode Entry" subtitle="Assign or update variant barcodes" /> },
  { path: '/manage/manual-product', element: <ProductsPage /> },
  { path: '/manage/mrp-change', element: <ManageVariantOpsPage mode="mrp" title="MRP & Price Change" subtitle="Update variant MRP and selling prices" /> },
  { path: '/manage/barcode-commission', element: <ManageVariantOpsPage mode="commission" title="Barcode Commission" subtitle="Configure product commission percentages" /> },
];
