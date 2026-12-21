import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import {
  AdditionalChargesPage,
  BanksPage,
  CouponsPage,
  ExpenseTypesPage,
  LoyaltyRulesPage,
  TaxGroupsPage,
} from './pages/MastersPage';
import { BranchesPage } from './pages/BranchesPage';
import { EmployeesPage } from './pages/EmployeesPage';
import {
  BrandsPage,
  CategoriesPage,
  ColorsPage,
  DepartmentsPage,
  NotFoundRegisterPage,
  SizeGroupsPage,
  SizesPage,
  SubCategoriesPage,
} from './pages/InventoryLookupsPage';
import { ProductsPage, StockVerificationPage } from './pages/ProductsPage';
import { CustomersPage, SuppliersPage } from './pages/ContactsPage';
import { PurchaseListPage, PurchaseReturnListPage } from './pages/PurchasePage';
import { StockRequestsPage, StockTransferListPage } from './pages/StockTransferPage';
import { PosPage } from './pages/PosPage';
import { SalesExchangesPage, SalesRegisterPage } from './pages/PosSubmodulesPage';
import { SalesInvoicesPage } from './pages/SalesInvoicesPage';
import { ExpensesPage, PaymentTransactionsPage } from './pages/PaymentsPage';
import { ReportsPage } from './pages/ReportsPage';
import {
  CrmDiscountsPage,
  VariantStockLevelsPage,
  VoucherStylesPage,
  VouchersPage,
} from './pages/CrmAndGiftCardsPage';
import {
  SettingsConfigPage,
  UserCreationPage,
  UserRightsPage,
} from './pages/SettingsAndUsersPage';
import { WebhooksPage } from './pages/WebhooksPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import {
  BarcodeUtilityPage,
  ManageVariantOpsPage,
} from './pages/UtilitiesEcomManagePage';
import { OnlineOrdersPage } from './pages/OnlineOrdersPage';

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading, authError, retryAuth, logout } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F7] text-sm font-bold text-[#057A70]">
        Loading Hopkid CRM...
      </div>
    );
  }
  if (!isAuthenticated && authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F7] p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#EBEBEB] bg-white p-6 text-center shadow-sm">
          <h2 className="text-lg font-extrabold text-[#242424]">Unable to Verify Session</h2>
          <p className="mt-2 text-xs font-semibold text-[#545454]">{authError}</p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={retryAuth}
              className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white hover:bg-[#057A70]"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/user/userlogin" replace />;
  }
  return <>{children}</>;
};

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/user/userlogin" element={<LoginPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Full-screen POS Billing Workspace */}
            <Route
              path="/POS/Pos1"
              element={
                <RequireAuth>
                  <PosPage />
                </RequireAuth>
              }
            />

            {/* Main ERP + CRM Shell */}
            <Route
              element={
                <RequireAuth>
                  <AppLayout />
                </RequireAuth>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/Dashboard/Index" element={<DashboardPage />} />

              {/* Masters */}
              <Route path="/masters/branches" element={<BranchesPage />} />
              <Route path="/masters/employees" element={<EmployeesPage />} />
              <Route path="/masters/tax-groups" element={<TaxGroupsPage />} />
              <Route path="/masters/coupons" element={<CouponsPage />} />
              <Route path="/masters/loyalty-rules" element={<LoyaltyRulesPage />} />
              <Route path="/masters/expense-types" element={<ExpenseTypesPage />} />
              <Route path="/masters/additional-charges" element={<AdditionalChargesPage />} />
              <Route path="/masters/banks" element={<BanksPage />} />

              {/* Inventory */}
              <Route path="/inventory/brands" element={<BrandsPage />} />
              <Route path="/inventory/departments" element={<DepartmentsPage />} />
              <Route path="/inventory/colors" element={<ColorsPage />} />
              <Route path="/inventory/sizes" element={<SizesPage />} />
              <Route path="/inventory/size-groups" element={<SizeGroupsPage />} />
              <Route path="/inventory/categories" element={<CategoriesPage />} />
              <Route path="/inventory/sub-categories" element={<SubCategoriesPage />} />
              <Route path="/inventory/products" element={<ProductsPage />} />
              <Route path="/inventory/stock-verification" element={<StockVerificationPage />} />
              <Route path="/inventory/not-found-register" element={<NotFoundRegisterPage />} />

              {/* Contacts */}
              <Route path="/contacts/suppliers" element={<SuppliersPage />} />
              <Route path="/contacts/customers" element={<CustomersPage />} />

              {/* Purchase */}
              <Route path="/purchase/list" element={<PurchaseListPage />} />
              <Route path="/purchase/returns" element={<PurchaseReturnListPage />} />

              {/* Stock Transfer */}
              <Route path="/stock-transfer/list" element={<StockTransferListPage />} />
              <Route path="/stock-transfer/requests" element={<StockRequestsPage />} />
              <Route path="/stock-transfer/approvals" element={<StockRequestsPage approvalMode />} />

              {/* POS Submodules */}
              <Route path="/pos/orders" element={<SalesInvoicesPage title="POS Order List" />} />
              <Route path="/pos/sales-register" element={<SalesRegisterPage />} />
              <Route path="/pos/exchanges" element={<SalesExchangesPage />} />

              {/* Sales */}
              <Route path="/sales/invoices" element={<SalesInvoicesPage title="Sales Invoices" />} />

              {/* Payments */}
              <Route path="/payments/add-money" element={<PaymentTransactionsPage txnType="ADD_MONEY" title="Add Money" subtitle="Record bank or cash deposits" />} />
              <Route path="/payments/take-money-out" element={<PaymentTransactionsPage txnType="TAKE_MONEY_OUT" title="Take Money Out" subtitle="Record vendor payouts and withdrawals" />} />
              <Route path="/payments/advance-payment" element={<PaymentTransactionsPage txnType="ADVANCE_PAYMENT" title="Advance Payment" subtitle="Record customer or supplier advances" />} />
              <Route path="/payments/payment-received" element={<PaymentTransactionsPage txnType="PAYMENT_RECEIVED" title="Payment Received" subtitle="Track customer collections and dues" />} />
              <Route path="/payments/opening-balance" element={<PaymentTransactionsPage txnType="OPENING_BALANCE" title="Opening Balance" subtitle="Manage cash & bank opening balances" />} />
              <Route path="/payments/expenses" element={<ExpensesPage />} />

              {/* Reports */}
              <Route path="/reports" element={<ReportsPage />} />

              {/* CRM */}
              <Route path="/crm/variant-stock" element={<VariantStockLevelsPage />} />
              <Route path="/crm/discounts" element={<CrmDiscountsPage />} />

              {/* Gift Cards */}
              <Route path="/gift-cards/vouchers" element={<VouchersPage />} />
              <Route path="/gift-cards/styles" element={<VoucherStylesPage />} />

              {/* Utilities */}
              <Route path="/utilities/barcode" element={<BarcodeUtilityPage />} />

              {/* User Management */}
              <Route path="/users/rights" element={<UserRightsPage />} />
              <Route path="/users/create" element={<UserCreationPage />} />

              {/* Settings & Webhooks */}
              <Route path="/settings/whatsapp" element={<SettingsConfigPage settingKey="whatsapp_config" category="whatsapp" title="WhatsApp Configuration" subtitle="Configure Meta WhatsApp Business API & automated invoice alerts" />} />
              <Route path="/settings/integration" element={<SettingsConfigPage settingKey="integrations" category="integration" title="Integrations" subtitle="Manage HK E-Commerce, HRM Commission, and Barcode sync" />} />
              <Route path="/settings/email" element={<SettingsConfigPage settingKey="email_config" category="email" title="Email Configuration" subtitle="Configure SMTP server and sender settings" />} />
              <Route path="/settings/scheduler" element={<SettingsConfigPage settingKey="report_scheduler" category="scheduler" title="Report Scheduler" subtitle="Automate daily sales summary emails" />} />
              <Route path="/settings/pos" element={<SettingsConfigPage settingKey="pos_settings" category="pos" title="POS Settings" subtitle="Configure negative stock rules, auto-print, round-off & loyalty" />} />
              <Route path="/settings/webhooks" element={<WebhooksPage />} />
              <Route path="/settings/activity-logs" element={<ActivityLogsPage />} />
              <Route path="/activity-logs" element={<ActivityLogsPage />} />
              <Route path="/Webhook/WebhookAdd" element={<WebhooksPage />} />

              {/* HK E-Commerce */}
              <Route path="/ecommerce/orders" element={<OnlineOrdersPage />} />
              <Route path="/orders/online" element={<OnlineOrdersPage />} />
              <Route path="/ecommerce/live-products" element={<ProductsPage />} />

              {/* Manage */}
              <Route path="/manage/manual-barcode" element={<ManageVariantOpsPage mode="barcode" title="Manual Barcode Entry" subtitle="Assign or update variant barcodes" />} />
              <Route path="/manage/manual-product" element={<ProductsPage />} />
              <Route path="/manage/mrp-change" element={<ManageVariantOpsPage mode="mrp" title="MRP & Price Change" subtitle="Update variant MRP and selling prices" />} />
              <Route path="/manage/barcode-commission" element={<ManageVariantOpsPage mode="commission" title="Barcode Commission" subtitle="Configure product commission percentages" />} />

              <Route path="*" element={<Navigate to="/Dashboard/Index" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
