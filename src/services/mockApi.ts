// Standalone in-memory mock data & handler for CRM Admin Panel (used when backend integration is disabled)

const MOCK_BRANCHES = [
  { id: 1, code: 'HK-MUM-01', name: 'Hopkid Flagship - Bandra', type: 'Retail Store', phone: '022-26401122', email: 'bandra@hopkid.in', address: '14th Road, Bandra West', city: 'Mumbai', state: 'Maharashtra', gstin: '27AABCH1234F1Z5', is_default: 1, active: 1 },
  { id: 2, code: 'HK-WH-01', name: 'Hopkid Central Warehouse', type: 'Warehouse', phone: '022-28903344', email: 'warehouse@hopkid.in', address: 'Bhiwandi Logistics Park', city: 'Thane', state: 'Maharashtra', gstin: '27AABCH1234F1Z5', is_default: 0, active: 1 },
  { id: 3, code: 'HK-PUN-01', name: 'Hopkid Store - Koregaon Park', type: 'Retail Store', phone: '020-26152233', email: 'pune@hopkid.in', address: 'Lane 7, Koregaon Park', city: 'Pune', state: 'Maharashtra', gstin: '27AABCH1234F1Z5', is_default: 0, active: 1 },
];

const ALL_MODULES = [
  'dashboard', 'masters', 'inventory', 'contacts', 'purchase', 'stock_transfer',
  'pos', 'sales', 'payments', 'reports', 'crm', 'gift_cards', 'utilities',
  'user_management', 'settings', 'webhooks', 'ecommerce', 'manage',
];

const fullPerms = Object.fromEntries(
  ALL_MODULES.map((m) => [m, { canView: true, canCreate: true, canEdit: true, canDelete: true }])
);

const db: Record<string, any[]> = {
  branches: [...MOCK_BRANCHES],
  employees: [
    { id: 1, code: 'EMP-001', name: 'Aarav Sharma', phone: '9820112233', email: 'aarav@hopkid.in', branch_id: 1, designation: 'Senior Salesman', department: 'Retail Sales', commission_rate: 2.5, salary: 28000, active: 1 },
    { id: 2, code: 'EMP-002', name: 'Meera Joshi', phone: '9820445566', email: 'meera@hopkid.in', branch_id: 1, designation: 'Fashion Advisor', department: 'Retail Sales', commission_rate: 2.0, salary: 24000, active: 1 },
    { id: 3, code: 'EMP-003', name: 'Kabir Patel', phone: '9820778899', email: 'kabir@hopkid.in', branch_id: 3, designation: 'Store Executive', department: 'Retail Sales', commission_rate: 2.0, salary: 22000, active: 1 },
  ],
  'tax-groups': [
    { id: 1, name: 'GST 5%', rate: 5, cgst: 2.5, sgst: 2.5, igst: 5, description: 'Apparel below ₹1000', active: 1 },
    { id: 2, name: 'GST 12%', rate: 12, cgst: 6, sgst: 6, igst: 12, description: 'Apparel ₹1000 and above', active: 1 },
    { id: 3, name: 'GST 18%', rate: 18, cgst: 9, sgst: 9, igst: 18, description: 'Accessories & Footwear', active: 1 },
  ],
  coupons: [
    { id: 1, code: 'HOPKID10', name: 'Welcome 10% Off', discount_type: 'PERCENT', discount_value: 10, min_bill_amount: 999, max_discount: 500, usage_limit: 500, used_count: 14, active: 1 },
    { id: 2, code: 'FESTIVE200', name: 'Festive Flat ₹200', discount_type: 'FLAT', discount_value: 200, min_bill_amount: 1499, max_discount: 200, usage_limit: 300, used_count: 8, active: 1 },
  ],
  'loyalty-rules': [
    { id: 1, name: 'Hopkid Family Club', points_per_100: 2, redeem_value_per_point: 1, min_redeem_points: 20, max_redeem_percent: 40, tier_name: 'Gold', active: 1 },
  ],
  'expense-types': [
    { id: 1, name: 'Store Rent', category: 'Fixed', description: 'Monthly retail store rent', active: 1 },
    { id: 2, name: 'Electricity & Utilities', category: 'Operational', description: 'Power & internet', active: 1 },
    { id: 3, name: 'Packaging & Carry Bags', category: 'Supplies', description: 'Hopkid branded bags', active: 1 },
  ],
  'additional-charges': [
    { id: 1, name: 'Gift Wrapping', amount: 49, charge_type: 'FIXED', active: 1 },
    { id: 2, name: 'Alteration Charge', amount: 99, charge_type: 'FIXED', active: 1 },
  ],
  banks: [
    { id: 1, name: 'HDFC Bank', account_name: 'Hopkid Retail Pvt Ltd', account_number: '50200044881122', ifsc: 'HDFC0000145', branch_name: 'Bandra West', opening_balance: 450000, current_balance: 524800, upi_id: 'hopkid@hdfcbank', active: 1 },
    { id: 2, name: 'ICICI Bank', account_name: 'Hopkid Retail Pvt Ltd', account_number: '000405112299', ifsc: 'ICIC0000004', branch_name: 'Nariman Point', opening_balance: 250000, current_balance: 289400, upi_id: 'hopkid@icici', active: 1 },
  ],
  brands: [
    { id: 1, name: 'Hopkid Originals', code: 'HK-ORG', description: 'In-house kids fashion label', active: 1 },
    { id: 2, name: 'Little Cub', code: 'LCB', description: 'Toddler & baby wear', active: 1 },
    { id: 3, name: 'Starry Kids', code: 'STR', description: 'Party & festive wear', active: 1 },
  ],
  departments: [
    { id: 1, name: 'Boys', code: 'BOY', description: 'Boys apparel 2-14Y', active: 1 },
    { id: 2, name: 'Girls', code: 'GRL', description: 'Girls apparel 2-14Y', active: 1 },
    { id: 3, name: 'Infant & Baby', code: 'INF', description: '0-24 Months', active: 1 },
  ],
  colors: [
    { id: 1, name: 'Hopkid Mint', hex_code: '#3BA38B', code: 'MNT', active: 1 },
    { id: 2, name: 'Berry Pink', hex_code: '#A7144C', code: 'BRY', active: 1 },
    { id: 3, name: 'Sunny Yellow', hex_code: '#FABF14', code: 'SNY', active: 1 },
    { id: 4, name: 'Classic Navy', hex_code: '#1E3A5F', code: 'NVY', active: 1 },
  ],
  'size-groups': [
    { id: 1, name: 'Kids Standard (2Y-10Y)', description: 'Standard age-based sizes', active: 1 },
    { id: 2, name: 'Infant (0-24M)', description: 'Month-based infant sizes', active: 1 },
  ],
  sizes: [
    { id: 1, name: '2-3Y', code: '2-3Y', sort_order: 1, active: 1 },
    { id: 2, name: '4-5Y', code: '4-5Y', sort_order: 2, active: 1 },
    { id: 3, name: '6-7Y', code: '6-7Y', sort_order: 3, active: 1 },
    { id: 4, name: '8-9Y', code: '8-9Y', sort_order: 4, active: 1 },
  ],
  categories: [
    { id: 1, name: 'T-Shirts & Tops', code: 'TEE', description: 'Casual everyday tees', active: 1 },
    { id: 2, name: 'Dresses & Frocks', code: 'DRS', description: 'Party and casual dresses', active: 1 },
    { id: 3, name: 'Festive & Ethnic', code: 'ETH', description: 'Kurtas and lehengas', active: 1 },
    { id: 4, name: 'Rompers & Sets', code: 'RMP', description: 'Soft cotton rompers', active: 1 },
  ],
  'sub-categories': [
    { id: 1, name: 'Graphic Tees', code: 'GTEE', commission_percent: 3.0, active: 1 },
    { id: 2, name: 'Party Frocks', code: 'PFRK', commission_percent: 4.0, active: 1 },
    { id: 3, name: 'Kurta Sets', code: 'KRTA', commission_percent: 3.5, active: 1 },
    { id: 4, name: 'Cotton Sets', code: 'CSET', commission_percent: 2.5, active: 1 },
  ],
  products: [
    { id: 1, name: 'Dino Explorer Cotton Tee', sku: 'HK-TEE-101', barcode: '890100100101', brand_id: 1, brand_name: 'Hopkid Originals', category_id: 1, category_name: 'T-Shirts & Tops', mrp: 699, purchase_price: 320, selling_price: 599, commission_percent: 3, total_stock: 70, variant_count: 2, active: 1 },
    { id: 2, name: 'Berry Blossom Party Dress', sku: 'HK-DRS-201', barcode: '890100100201', brand_id: 3, brand_name: 'Starry Kids', category_id: 2, category_name: 'Dresses & Frocks', mrp: 1499, purchase_price: 720, selling_price: 1299, commission_percent: 4, total_stock: 32, variant_count: 2, active: 1 },
    { id: 3, name: 'Sunny Festive Kurta Pajama', sku: 'HK-ETH-301', barcode: '890100100301', brand_id: 3, brand_name: 'Starry Kids', category_id: 3, category_name: 'Festive & Ethnic', mrp: 1799, purchase_price: 880, selling_price: 1599, commission_percent: 3.5, total_stock: 22, variant_count: 1, active: 1 },
    { id: 4, name: 'Little Cub Mint Romper', sku: 'HK-RMP-401', barcode: '890100100401', brand_id: 2, brand_name: 'Little Cub', category_id: 4, category_name: 'Rompers & Sets', mrp: 599, purchase_price: 260, selling_price: 499, commission_percent: 2.5, total_stock: 35, variant_count: 1, active: 1 },
  ],
  variants: [
    { id: 1, product_id: 1, product_name: 'Dino Explorer Cotton Tee', item_code: 'HK-TEE-101-MNT-45', barcode: '8901001001011', color_name: 'Hopkid Mint', size_name: '4-5Y', branch_name: 'Hopkid Flagship - Bandra', mrp: 699, purchase_price: 320, selling_price: 599, stock_qty: 42, tax_rate: 5, commission_percent: 3, active: 1 },
    { id: 2, product_id: 1, product_name: 'Dino Explorer Cotton Tee', item_code: 'HK-TEE-101-NVY-67', barcode: '8901001001012', color_name: 'Classic Navy', size_name: '6-7Y', branch_name: 'Hopkid Flagship - Bandra', mrp: 699, purchase_price: 320, selling_price: 599, stock_qty: 28, tax_rate: 5, commission_percent: 3, active: 1 },
    { id: 3, product_id: 2, product_name: 'Berry Blossom Party Dress', item_code: 'HK-DRS-201-BRY-45', barcode: '8901001002011', color_name: 'Berry Pink', size_name: '4-5Y', branch_name: 'Hopkid Flagship - Bandra', mrp: 1499, purchase_price: 720, selling_price: 1299, tax_rate: 12, commission_percent: 4, active: 1 },
    { id: 4, product_id: 2, product_name: 'Berry Blossom Party Dress', item_code: 'HK-DRS-201-BRY-89', barcode: '8901001002012', color_name: 'Berry Pink', size_name: '8-9Y', branch_name: 'Hopkid Flagship - Bandra', mrp: 1599, purchase_price: 760, selling_price: 1399, tax_rate: 12, commission_percent: 4, active: 1 },
    { id: 5, product_id: 3, product_name: 'Sunny Festive Kurta Pajama', item_code: 'HK-ETH-301-SNY-67', barcode: '8901001003011', color_name: 'Sunny Yellow', size_name: '6-7Y', branch_name: 'Hopkid Flagship - Bandra', mrp: 1799, purchase_price: 880, selling_price: 1599, tax_rate: 12, commission_percent: 3.5, active: 1 },
    { id: 6, product_id: 4, product_name: 'Little Cub Mint Romper', item_code: 'HK-RMP-401-MNT-23', barcode: '8901001004011', color_name: 'Hopkid Mint', size_name: '2-3Y', branch_name: 'Hopkid Flagship - Bandra', mrp: 599, purchase_price: 260, selling_price: 499, tax_rate: 5, commission_percent: 2.5, active: 1 },
  ],
  customers: [
    { id: 1, name: 'Sneha Kapoor', mobile: '9820554433', email: 'sneha.kapoor@gmail.com', city: 'Mumbai', membership_tier: 'Gold', loyalty_points: 240, credit_balance: 350, due_payment: 0, total_purchase: 14850, last_visited: '2026-12-08', last_bill_no: 'INV-2026-0001', last_bill_amount: 2598, most_purchased_item: 'Berry Blossom Party Dress', preferred_payment_mode: 'UPI', active: 1 },
    { id: 2, name: 'Vikram Mehta', mobile: '9811223344', email: 'vikram.mehta@yahoo.com', city: 'Mumbai', membership_tier: 'Platinum', loyalty_points: 480, credit_balance: 500, due_payment: 1200, total_purchase: 28400, last_visited: '2026-12-09', last_bill_no: 'INV-2026-0002', last_bill_amount: 3198, most_purchased_item: 'Sunny Festive Kurta Pajama', preferred_payment_mode: 'CARD', active: 1 },
    { id: 3, name: 'Pooja Deshmukh', mobile: '9765432109', email: 'pooja.d@gmail.com', city: 'Pune', membership_tier: 'Silver', loyalty_points: 85, credit_balance: 0, due_payment: 0, total_purchase: 4290, last_visited: '2026-12-05', last_bill_no: 'INV-2026-0003', last_bill_amount: 1098, most_purchased_item: 'Dino Explorer Cotton Tee', preferred_payment_mode: 'CASH', active: 1 },
  ],
  suppliers: [
    { id: 1, name: 'Rajesh Textiles', company_name: 'Rajesh Kids Apparel Pvt Ltd', phone: '9819001122', email: 'sales@rajeshtextiles.in', gstin: '27AAACR5566K1Z2', city: 'Mumbai', payable_balance: 24500, total_purchased: 148000, active: 1 },
    { id: 2, name: 'Surat Looms', company_name: 'Surat Looms & Fabrics', phone: '9825003344', email: 'orders@suratlooms.in', gstin: '24AAACS1122L1Z8', city: 'Surat', payable_balance: 12000, total_purchased: 86000, active: 1 },
  ],
  invoices: [
    { id: 1, invoice_no: 'INV-2026-0001', invoice_date: '2026-12-08', customer_id: 1, customer_name: 'Sneha Kapoor', salesman_name: 'Aarav Sharma', branch_name: 'Hopkid Flagship - Bandra', payment_mode: 'UPI', total_amount: 2598, paid_amount: 2598, due_amount: 0, payment_status: 'PAID', status: 'COMPLETED', items: [{ id: 1, product_name: 'Berry Blossom Party Dress', item_code: 'HK-DRS-201-BRY-45', qty: 2, mrp: 1499, unit_cost: 1299, net_amount: 2598 }] },
    { id: 2, invoice_no: 'INV-2026-0002', invoice_date: '2026-12-09', customer_id: 2, customer_name: 'Vikram Mehta', salesman_name: 'Meera Joshi', branch_name: 'Hopkid Flagship - Bandra', payment_mode: 'CARD', total_amount: 3198, paid_amount: 1998, due_amount: 1200, payment_status: 'PARTIAL', status: 'COMPLETED', items: [{ id: 2, product_name: 'Sunny Festive Kurta Pajama', item_code: 'HK-ETH-301-SNY-67', qty: 2, mrp: 1799, unit_cost: 1599, net_amount: 3198 }] },
  ],
  holds: [],
  purchases: [
    { id: 1, bill_no: 'PUR-2026-0001', purchase_date: '2026-12-01', supplier_id: 1, supplier_name: 'Rajesh Textiles', total_amount: 43740, paid_amount: 30000, due_amount: 13740, payment_status: 'PARTIAL', items: [{ id: 1, product_name: 'Dino Explorer Cotton Tee', item_code: 'HK-TEE-101-MNT-45', qty: 50, unit_cost: 320, net_amount: 16800 }] },
  ],
  'purchase-returns': [],
  transfers: [],
  'stock-requests': [
    { id: 1, request_no: 'SRQ-2026-0001', request_date: '2026-12-10', source_branch_name: 'Hopkid Central Warehouse', dest_branch_name: 'Hopkid Flagship - Bandra', total_qty: 15, status: 'PENDING' },
  ],
  movements: [],
  registers: [
    { id: 1, register_no: 'REG-2026-001', branch_name: 'Hopkid Flagship - Bandra', opening_cash: 5000, cash_sales: 1098, upi_sales: 2598, card_sales: 3198, expected_cash: 6098, status: 'OPEN' },
  ],
  exchanges: [],
  'credit-notes': [],
  payments: [
    { id: 1, txn_no: 'PAY-2026-0001', txn_type: 'PAYMENT_RECEIVED', txn_date: '2026-12-08', party_name: 'Sneha Kapoor', account_name: 'HDFC Bank', payment_mode: 'UPI', reference_no: 'UPI-44881199', amount: 2598 },
  ],
  expenses: [
    { id: 1, expense_no: 'EXP-2026-0001', expense_date: '2026-12-05', expense_type_name: 'Store Rent', vendor_name: 'Bandra Properties', bank_name: 'HDFC Bank', amount: 45000 },
    { id: 2, expense_no: 'EXP-2026-0002', expense_date: '2026-12-07', expense_type_name: 'Electricity & Utilities', vendor_name: 'Adani Electricity', bank_name: 'HDFC Bank', amount: 4850 },
  ],
  'stock-verifications': [],
  'not-found-register': [],
  'crm-discounts': [
    { id: 1, name: 'Weekend Kids Special', code: 'WKND15', discount_type: 'PERCENT', value: 15, min_qty: 2, valid_to: '2027-03-31', active: 1 },
  ],
  vouchers: [
    { id: 1, code: 'HKGIFT500', title: 'Birthday Gift ₹500', initial_value: 500, balance_value: 500, min_bill_amount: 1000, expiry_date: '2027-06-30', status: 'ACTIVE' },
  ],
  'voucher-styles': [
    { id: 1, name: 'Hopkid Celebration Mint', template_code: 'CELEBRATION_MINT', primary_color: '#3BA38B', accent_color: '#FABF14', header_text: 'Happy Celebration from Hopkid!', active: 1 },
  ],
  users: [
    { id: 1, username: 'admin', name: 'Ananya Verma', email: 'ananya@hopkid.in', role_id: 1, role_name: 'Super Admin', branch_name: 'Hopkid Flagship - Bandra', active: 1 },
    { id: 2, username: 'manager', name: 'Rohan Kulkarni', email: 'rohan@hopkid.in', role_id: 2, role_name: 'Store Manager', branch_name: 'Hopkid Flagship - Bandra', active: 1 },
    { id: 3, username: 'cashier', name: 'Priya Nair', email: 'priya@hopkid.in', role_id: 3, role_name: 'POS Cashier', branch_name: 'Hopkid Flagship - Bandra', active: 1 },
  ],
  roles: [
    { id: 1, name: 'Super Admin', permissions: ALL_MODULES.map((m) => ({ module: m, can_view: 1, can_create: 1, can_edit: 1, can_delete: 1 })) },
    { id: 2, name: 'Store Manager', permissions: ALL_MODULES.map((m) => ({ module: m, can_view: 1, can_create: 1, can_edit: 1, can_delete: 0 })) },
    { id: 3, name: 'POS Cashier', permissions: ALL_MODULES.map((m) => ({ module: m, can_view: ['dashboard', 'pos', 'sales', 'contacts', 'inventory'].includes(m) ? 1 : 0, can_create: m === 'pos' ? 1 : 0, can_edit: m === 'pos' ? 1 : 0, can_delete: 0 })) },
  ],
  webhooks: [
    { id: 1, name: 'HRM Sales Sync Webhook', event_type: 'invoice.created', callback_url: 'https://hopkid.3dweb.in/api/webhooks/hopkid', http_method: 'POST', auth_type: 'BEARER', auth_config_json: '{"token":"hk_live_demo"}', headers_json: '{"Content-Type":"application/json"}', payload_template_json: '{"event":"{{event}}"}', secret_key: 'whsec_hopkid_2026', active: 1 },
  ],
  'webhook-logs': [
    { id: 1, webhook_id: 1, webhook_name: 'HRM Sales Sync Webhook', event_type: 'invoice.created', response_status: 200, duration_ms: 142, status: 'SUCCESS' },
  ],
  'ecom-orders': [
    { id: 1, order_no: 'HK-ECOM-9001', order_date: '2026-12-10', customer_name: 'Riya Sen', customer_phone: '9833001122', total_amount: 1898, payment_status: 'PAID', fulfillment_status: 'PACKED' },
  ],
  notifications: [
    { id: 1, title: 'Pending Stock Request', message: 'SRQ-2026-0001 from Hopkid Flagship - Bandra awaits approval.', is_read: 0, link: '/stock-transfer/approvals' },
    { id: 2, title: 'New HK E-Commerce Order', message: 'Order HK-ECOM-9001 (₹1,898) is packed and ready.', is_read: 0, link: '/ecommerce/orders' },
  ],
};

const mockSettings: Record<string, any> = {
  whatsapp_config: { enabled: true, provider: 'Meta Cloud API', phoneNumberId: '1092837465', senderName: 'Hopkid Retail', sendInvoiceOnCheckout: true },
  email_config: { enabled: true, smtpHost: 'smtp.hopkid.in', smtpPort: 587, fromEmail: 'noreply@hopkid.in', fromName: 'Hopkid CRM' },
  pos_settings: { allowNegativeStock: false, autoPrintReceipt: false, defaultOrderType: 'WALK_IN', roundOffEnabled: true, soundEffectsEnabled: true, loyaltyEarnEnabled: true },
  integrations: { ecomSyncEnabled: true, hrmCommissionSync: true, barcodePrefix: '8901001' },
  report_scheduler: { dailySalesEmail: true, scheduleTime: '22:00', recipients: ['ananya@hopkid.in'] },
};

const mockUser = {
  id: 1,
  username: 'admin',
  name: 'Ananya Verma',
  email: 'ananya@hopkid.in',
  roleId: 1,
  roleName: 'Super Admin',
  branchId: 1,
  warehouseAccess: [1, 2, 3],
  permissions: fullPerms,
};

function paginate(list: any[], params: URLSearchParams) {
  const q = (params.get('search') || '').trim().toLowerCase();
  const active = params.get('active');
  let filtered = list;
  if (q) {
    filtered = filtered.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
  }
  if (active === '1' || active === '0') {
    filtered = filtered.filter((item) => Number(item.active) === Number(active));
  }
  const page = Math.max(1, Number(params.get('page') || 1));
  const pageSize = Math.max(1, Number(params.get('pageSize') || 20));
  const total = filtered.length;
  const items = filtered.slice((page - 1) * pageSize, page * pageSize);
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

function handleCrud(collection: string, rest: string[], method: string, body: any, params: URLSearchParams) {
  const list = db[collection] || (db[collection] = []);
  if (rest.length === 0) {
    if (method === 'GET') return paginate(list, params);
    if (method === 'POST') {
      const nextId = list.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;
      const item = { id: nextId, active: 1, ...body };
      list.unshift(item);
      return { item };
    }
  }
  const id = Number(rest[0]);
  const idx = list.findIndex((x) => x.id === id);
  if (rest[1] === 'status' && method === 'PATCH') {
    if (idx >= 0) list[idx].active = body?.active ?? (list[idx].active ? 0 : 1);
    return { item: list[idx] };
  }
  if (method === 'GET') return { item: list[idx] };
  if (method === 'PUT') {
    if (idx >= 0) list[idx] = { ...list[idx], ...body };
    return { item: list[idx] };
  }
  if (method === 'DELETE') {
    if (idx >= 0) list.splice(idx, 1);
    return { ok: true };
  }
  return { ok: true };
}

export async function mockApiRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const clean = path.replace(/^\/api/, '');
  const [pathname, queryStr = ''] = clean.split('?');
  const params = new URLSearchParams(queryStr);
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};

  // Auth
  if (pathname === '/auth/login' && method === 'POST') {
    return { token: 'hopkid_local_preview_token', user: mockUser, branches: MOCK_BRANCHES } as T;
  }
  if (pathname === '/auth/me') {
    return { user: mockUser, branches: MOCK_BRANCHES } as T;
  }
  if (pathname === '/auth/logout') return { ok: true } as T;
  if (pathname === '/auth/notifications') {
    return { items: db.notifications, unreadCount: db.notifications.filter((n) => !n.is_read).length } as T;
  }
  if (pathname === '/auth/notifications/read-all') {
    db.notifications.forEach((n) => (n.is_read = 1));
    return { ok: true } as T;
  }

  // Dashboard
  if (pathname === '/dashboard/summary') {
    const totalSales = db.invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const kpis = [
      { key: 'sales', label: 'Sales', value: totalSales, format: 'currency', route: '/sales/invoices' },
      { key: 'invoices', label: 'Invoices', value: db.invoices.length, format: 'number', route: '/sales/invoices' },
      { key: 'soldQuantity', label: 'Sold Quantity', value: 4, format: 'number', route: '/reports' },
      { key: 'customers', label: 'Customers', value: db.customers.length, format: 'number', route: '/contacts/customers' },
      { key: 'toReceive', label: 'To Receive', value: db.invoices.reduce((s, i) => s + Number(i.due_amount || 0), 0), format: 'currency', route: '/payments/payment-received' },
      { key: 'salesReturn', label: 'Sales Return', value: 0, format: 'currency', route: '/pos/exchanges' },
      { key: 'purchase', label: 'Purchase', value: 43740, format: 'currency', route: '/purchase/list' },
      { key: 'purchaseBills', label: 'Purchase Bills', value: db.purchases.length, format: 'number', route: '/purchase/list' },
      { key: 'purchaseQuantity', label: 'Purchase Quantity', value: 50, format: 'number', route: '/purchase/list' },
      { key: 'suppliers', label: 'Suppliers', value: db.suppliers.length, format: 'number', route: '/contacts/suppliers' },
      { key: 'toPay', label: 'To Pay', value: 13740, format: 'currency', route: '/purchase/list' },
      { key: 'purchaseReturn', label: 'Purchase Return', value: 0, format: 'currency', route: '/purchase/returns' },
      { key: 'paid', label: 'Paid', value: 30000, format: 'currency', route: '/payments/take-money-out' },
      { key: 'expense', label: 'Expense', value: db.expenses.reduce((s, e) => s + Number(e.amount || 0), 0), format: 'currency', route: '/payments/expenses' },
      { key: 'products', label: 'Products', value: db.products.length, format: 'number', route: '/inventory/products' },
      { key: 'stockQuantity', label: 'Stock Quantity', value: db.variants.reduce((s, v) => s + v.stock_qty, 0), format: 'number', route: '/inventory/products' },
      { key: 'stockValue', label: 'Stock Value', value: db.variants.reduce((s, v) => s + v.stock_qty * v.purchase_price, 0), format: 'currency', route: '/inventory/products' },
      { key: 'cashInHand', label: 'Cash in Hand', value: db.registers[0]?.expected_cash || 0, format: 'currency', route: '/pos/sales-register' },
      { key: 'grossProfit', label: 'Gross Profit', value: Math.round(totalSales * 0.42), format: 'currency', route: '/reports' },
      { key: 'avgProfitMargin', label: 'Average Profit Margin', value: 42.0, format: 'percent', route: '/reports' },
      { key: 'avgCartValue', label: 'Average Cart Value', value: db.invoices.length ? totalSales / db.invoices.length : 0, format: 'currency', route: '/sales/invoices' },
      { key: 'avgBills', label: 'Average Bills', value: db.invoices.length, format: 'number', route: '/sales/invoices' },
      { key: 'bankAccounts', label: 'Bank Accounts', value: db.banks.reduce((s, b) => s + b.current_balance, 0), format: 'currency', route: '/masters/banks' },
      { key: 'onlineOrders', label: 'Online Orders', value: db['ecom-orders'].length, format: 'number', route: '/ecommerce/orders' },
    ];
    return {
      kpis,
      salesTrend: db.invoices.map((i) => ({ date: i.invoice_date, sales: i.total_amount, bills: 1 })),
      paymentBreakdown: [{ name: 'UPI', value: 2598 }, { name: 'CARD', value: 3198 }],
      recentInvoices: db.invoices,
    } as T;
  }

  // Masters
  if (pathname.startsWith('/masters/')) {
    const [, , col, ...rest] = pathname.split('/');
    return handleCrud(col, rest, method, body, params) as T;
  }

  // Inventory
  if (pathname === '/inventory/variants/search') {
    const q = (params.get('q') || '').trim().toLowerCase();
    const items = q ? db.variants.filter((v) => JSON.stringify(v).toLowerCase().includes(q)) : db.variants;
    return { items } as T;
  }
  if (pathname.startsWith('/inventory/variants/barcode/')) {
    const code = decodeURIComponent(pathname.split('/').pop() || '');
    const item = db.variants.find((v) => v.barcode === code || v.item_code === code);
    if (!item) throw new Error(`No product found for barcode '${code}'`);
    return { item } as T;
  }
  if (pathname.startsWith('/inventory/products/')) {
    const id = Number(pathname.split('/')[3]);
    if (pathname.endsWith('/commission')) {
      const p = db.products.find((x) => x.id === id);
      if (p) p.commission_percent = body.commission_percent;
      return { item: p } as T;
    }
    const item = db.products.find((p) => p.id === id);
    return { item, variants: db.variants.filter((v) => v.product_id === id) } as T;
  }
  if (pathname.startsWith('/inventory/variants/')) {
    const parts = pathname.split('/');
    const id = Number(parts[3]);
    const v = db.variants.find((x) => x.id === id);
    if (v && parts[4] === 'mrp') { v.mrp = body.mrp; v.selling_price = body.selling_price ?? v.selling_price; }
    if (v && parts[4] === 'barcode') { v.barcode = body.barcode; v.item_code = body.item_code ?? v.item_code; }
    return { item: v } as T;
  }
  if (pathname.startsWith('/inventory/')) {
    const [, , col, ...rest] = pathname.split('/');
    return handleCrud(col, rest, method, body, params) as T;
  }

  // Contacts
  if (pathname.startsWith('/contacts/customers/by-mobile/')) {
    const mobile = decodeURIComponent(pathname.split('/').pop() || '');
    const item = db.customers.find((c) => c.mobile === mobile);
    if (!item) throw new Error('Customer not found');
    return { item } as T;
  }
  if (pathname.endsWith('/history')) {
    const id = Number(pathname.split('/')[3]);
    return { item: db.customers.find((c) => c.id === id), invoices: db.invoices.filter((i) => i.customer_id === id), creditNotes: [] } as T;
  }
  if (pathname.endsWith('/ledger')) {
    const id = Number(pathname.split('/')[3]);
    return { item: db.suppliers.find((s) => s.id === id), purchases: db.purchases.filter((p) => p.supplier_id === id), returns: [] } as T;
  }
  if (pathname.startsWith('/contacts/')) {
    const [, , col, ...rest] = pathname.split('/');
    return handleCrud(col, rest, method, body, params) as T;
  }

  // POS
  if (pathname === '/pos/context') {
    return { salesmen: db.employees, branches: db.branches, activeRegister: db.registers[0], additionalCharges: db['additional-charges'], posSettings: mockSettings.pos_settings } as T;
  }
  if (pathname === '/pos/validate-coupon') {
    const c = db.coupons.find((x) => x.code.toUpperCase() === String(body.code || '').toUpperCase());
    if (!c) throw new Error('Invalid coupon code');
    const disc = c.discount_type === 'PERCENT' ? Math.min(c.max_discount, (body.billAmount * c.discount_value) / 100) : c.discount_value;
    return { coupon: c, discountAmount: disc } as T;
  }
  if (pathname === '/pos/validate-voucher') {
    const v = db.vouchers.find((x) => x.code.toUpperCase() === String(body.code || '').toUpperCase());
    if (!v) throw new Error('Invalid voucher code');
    return { voucher: v, applicableAmount: Math.min(v.balance_value, body.billAmount) } as T;
  }
  if (pathname === '/pos/checkout') {
    const isHold = body.status === 'HOLD';
    const invNo = isHold ? `HLD-${Date.now().toString().slice(-5)}` : `INV-2026-${Date.now().toString().slice(-5)}`;
    const total = (body.items || []).reduce((s: number, i: any) => s + i.qty * i.unit_cost, 0);
    const inv = { id: Date.now(), invoice_no: invNo, invoice_date: new Date().toISOString().slice(0, 10), customer_name: 'Walk-in Customer', payment_mode: body.payment_mode, total_amount: total, paid_amount: isHold ? 0 : total, due_amount: 0, payment_status: isHold ? 'HOLD' : 'PAID', status: isHold ? 'HOLD' : 'COMPLETED', items: body.items };
    if (isHold) db.holds.unshift(inv);
    else db.invoices.unshift(inv);
    return { invoice: inv, items: body.items } as T;
  }
  if (pathname === '/pos/holds') return { items: db.holds } as T;
  if (pathname.startsWith('/pos/holds/')) {
    const id = Number(pathname.split('/')[3]);
    if (method === 'DELETE') { db.holds = db.holds.filter((h) => h.id !== id); return { ok: true } as T; }
    const inv = db.holds.find((h) => h.id === id);
    return { invoice: inv, items: inv?.items || [] } as T;
  }
  if (pathname === '/pos/registers') return { items: db.registers } as T;
  if (pathname.includes('/cash-control')) return { ok: true } as T;
  if (pathname === '/pos/exchanges') return { items: db.exchanges } as T;
  if (pathname === '/pos/credit-notes') return { items: db['credit-notes'] } as T;

  // Invoices
  if (pathname === '/invoices') return paginate(db.invoices, params) as T;
  if (pathname.startsWith('/invoices/')) {
    const id = Number(pathname.split('/')[2]);
    const inv = db.invoices.find((i) => i.id === id);
    return { item: inv, items: inv?.items || [], payments: [] } as T;
  }

  // Purchases & Stock Transfer
  if (pathname === '/purchases') return handleCrud('purchases', [], method, body, params) as T;
  if (pathname === '/purchases/returns') return handleCrud('purchase-returns', [], method, body, params) as T;
  if (pathname.startsWith('/purchases/')) return handleCrud('purchases', [pathname.split('/')[2]], method, body, params) as T;
  if (pathname === '/stock-transfer/transfers') return handleCrud('transfers', [], method, body, params) as T;
  if (pathname === '/stock-transfer/requests') return handleCrud('stock-requests', [], method, body, params) as T;
  if (pathname.endsWith('/decision')) {
    const id = Number(pathname.split('/')[3]);
    const r = db['stock-requests'].find((x) => x.id === id);
    if (r) r.status = body.decision;
    return { item: r } as T;
  }
  if (pathname === '/stock-transfer/movements') return { items: db.movements } as T;

  // Payments & Expenses
  if (pathname === '/payments') return handleCrud('payments', [], method, body, params) as T;
  if (pathname === '/expenses') return handleCrud('expenses', [], method, body, params) as T;

  // Reports
  if (pathname === '/reports/run') {
    return { reportKey: params.get('report'), rows: db.invoices.map((i) => ({ invoice_no: i.invoice_no, date: i.invoice_date, customer: i.customer_name, mode: i.payment_mode, net_sales: i.total_amount })) } as T;
  }

  // Users, Roles, Settings, Webhooks, Gift Cards, E-Commerce
  if (pathname === '/users') return handleCrud('users', [], method, body, params) as T;
  if (pathname.startsWith('/users/')) return handleCrud('users', [pathname.split('/')[2]], method, body, params) as T;
  if (pathname === '/roles') return { items: db.roles, modules: ALL_MODULES } as T;
  if (pathname.startsWith('/roles/')) return { ok: true } as T;
  if (pathname === '/settings') return { settings: mockSettings } as T;
  if (pathname.startsWith('/settings/')) {
    mockSettings[pathname.split('/')[2]] = body.value;
    return { ok: true } as T;
  }
  if (pathname === '/webhooks') return handleCrud('webhooks', [], method, body, params) as T;
  if (pathname.endsWith('/test')) {
    const log = { id: Date.now(), webhook_name: 'Test Webhook', event_type: 'test', response_status: 200, duration_ms: 45, status: 'SUCCESS' };
    db['webhook-logs'].unshift(log);
    return { log } as T;
  }
  if (pathname.startsWith('/webhooks/')) return handleCrud('webhooks', pathname.split('/').slice(2), method, body, params) as T;
  if (pathname === '/webhook-logs') return { items: db['webhook-logs'] } as T;
  if (pathname.startsWith('/vouchers')) return handleCrud('vouchers', pathname.split('/').slice(2), method, body, params) as T;
  if (pathname.startsWith('/voucher-styles')) return handleCrud('voucher-styles', pathname.split('/').slice(2), method, body, params) as T;
  if (pathname.startsWith('/ecommerce/orders')) return handleCrud('ecom-orders', pathname.split('/').slice(3), method, body, params) as T;

  return { items: [] } as T;
}
