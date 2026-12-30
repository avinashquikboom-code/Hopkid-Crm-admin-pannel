import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine as RemixAddLine,
  RiArrowGoBackLine,
  RiBankCardLine,
  RiBillLine,
  RiCoinLine,
  RiCoupon3Line,
  RiDeleteBinLine as RemixDeleteBinLine,
  RiExchangeLine,
  RiFileList3Line,
  RiFileSearchLine,
  RiGiftLine,
  RiGlobalLine,
  RiHandCoinLine,
  RiMoneyRupeeCircleLine,
  RiPauseCircleLine,
  RiPrinterFill,
  RiQrCodeLine,
  RiSearchEyeLine,
  RiShoppingBag3Line,
  RiSubtractLine as RemixSubtractLine,
  RiTimeLine,
  RiTruckLine,
  RiUser3Line,
  RiWallet3Line,
} from '@remixicon/react';
import {
  RiAddLine,
  RiBarcodeLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiFullscreenExitLine,
  RiFullscreenLine,
  RiHome4Line,
  RiInformationLine,
  RiLogoutBoxRLine,
  RiPrinterLine,
  RiRefreshLine,
  RiSearchLine,
  RiSubtractLine,
  RiVipCrownFill,
  RiWhatsappLine,
  RiWifiLine,
  RiWifiOffLine,
} from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import {
  SearchableSalesmanDropdown,
  type SearchableSalesmanDropdownHandle,
} from '@/features/pos/components/SearchableSalesmanDropdown';
import { ThermalReceiptModal } from '@/features/pos/components/ThermalReceipt';
import { PosOrderListModal } from '@/features/pos/components/PosOrderListModal';
import { PosOnlineOrdersModal } from '@/features/pos/components/PosOnlineOrdersModal';
import { SaleReturnPage } from '@/features/pos/pages/SaleReturnPage';
import { DirectProductReturnModal } from '@/features/pos/components/DirectProductReturnModal';
import { SalesExchangesPage } from '@/features/pos/pages/SalesExchangesPage';
import { CloseRegisterModal } from '@/features/pos/components/CloseRegisterModal';
import { PosCashControlModal } from '@/features/pos/components/PosCashControlModal';
import { PosHoldBillModal } from '@/features/pos/components/PosHoldBillModal';
import { PosAddPaymentModal } from '@/features/pos/components/PosAddPaymentModal';
import { PosCreditNotesModal } from '@/features/pos/components/PosCreditNotesModal';
import { PosReceiveAmountModal } from '@/features/pos/components/PosReceiveAmountModal';
import { PosStockRequestModal } from '@/features/pos/components/PosStockRequestModal';
import { PosFindBillModal } from '@/features/pos/components/PosFindBillModal';
import { PosFindProductModal } from '@/features/pos/components/PosFindProductModal';
import { PosCustomerHistoryModal } from '@/features/pos/components/PosCustomerHistoryModal';
import { PosMultiplePaymentModal } from '@/features/pos/components/PosMultiplePaymentModal';
import { PosGiftVoucherModal } from '@/features/pos/components/PosGiftVoucherModal';
import { PosRedeemLoyaltyModal } from '@/features/pos/components/PosRedeemLoyaltyModal';
import { PosPayLaterModal, type PayLaterSubmitPayload } from '@/features/pos/components/PosPayLaterModal';
import { CustomerAutocomplete } from '@/features/pos/components/CustomerAutocomplete';
import { OrderSoundToggle } from '@/features/pos/components/OrderSoundToggle';
import { OrderNotificationToast } from '@/features/pos/components/OrderNotificationToast';
import { useOrderNotifications } from '@/features/pos/hooks/useOrderNotifications';
import { contactsApi } from '@/features/contacts/api';
import { inventoryApi } from '@/features/inventory/api';
import { posApi } from '@/features/pos/api';

interface BillItem {
  variant_id: number;
  item_code: string;
  barcode: string;
  product_name: string;
  mrp: number;
  unit_cost: number;
  qty: number;
  stock_qty: number;
  discount_percent: number;
  additional_discount_percent: number;
  tax_rate: number;
  salesman_id: number | '';
}

export const PosPage: React.FC = () => {
  const { user, activeBranchId, branches, financialYear, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const activeBranchInfo = branches.find((b: any) => String(b.id) === String(activeBranchId)) as any;
  const orderAlerts = useOrderNotifications({
    userId: user?.id,
    branchId: activeBranchId,
    branchName: activeBranchInfo?.name || 'POS Store',
  });

  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const lastResetKeyRef = useRef<string | null>(null);
  const barcodeInFlightRef = useRef(false);

  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [lastConnectedAt, setLastConnectedAt] = useState<string | null>(null);
  const retryDelayRef = useRef<number>(5000);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [orderType, setOrderType] = useState<'WALK_IN' | 'ONLINE'>('WALK_IN');
  const [workspace, setWorkspace] = useState<'billing' | 'saleReturn' | 'saleExchange'>('billing');
  const [directReturnOpen, setDirectReturnOpen] = useState(false);
  const [saleExchangeOpen, setSaleExchangeOpen] = useState(false);
  const [cashControlOpen, setCashControlOpen] = useState(false);
  const [holdBillOpen, setHoldBillOpen] = useState(false);
  const [addPaymentOpen, setAddPaymentOpen] = useState(false);
  const [creditNotesOpen, setCreditNotesOpen] = useState(false);
  const [receiveAmountOpen, setReceiveAmountOpen] = useState(false);
  const [stockRequestOpen, setStockRequestOpen] = useState(false);
  const [findBillOpen, setFindBillOpen] = useState(false);
  const [findProductOpen, setFindProductOpen] = useState(false);
  const [customerHistoryOpen, setCustomerHistoryOpen] = useState(false);
  const [salesmen, setSalesmen] = useState<any[]>([]);
  const [salesmenLoading, setSalesmenLoading] = useState(false);
  const [salesmenError, setSalesmenError] = useState<string | null>(null);
  const [selectedSalesmanId, setSelectedSalesmanId] = useState<number | ''>('');
  const [salesmanError, setSalesmanError] = useState(false);
  const salesmanRef = useRef<SearchableSalesmanDropdownHandle>(null);
  const autoOpenedSalesmanRef = useRef(false);

  const requireSalesman = () => {
    if (selectedSalesmanId) return true;
    setSalesmanError(true);
    showToast('Please select a salesman to continue billing.', 'error');
    salesmanRef.current?.focusAndOpen();
    return false;
  };
  const [refNo, setRefNo] = useState('');
  const [activeRegister, setActiveRegister] = useState<any>(null);

  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState<any[]>([]);
  const [scanInvoiceNo, setScanInvoiceNo] = useState('');

  const [customerMobile, setCustomerMobile] = useState('');
  const [customer, setCustomer] = useState<any>(null);
  const [customerLookupLoading, setCustomerLookupLoading] = useState(false);
  const [customerLookupError, setCustomerLookupError] = useState<string | null>(null);
  const lastLookedUpMobileRef = useRef('');
  const customerLookupInFlightRef = useRef(false);

  // Add Customer popup state (auto-opened only on confirmed no-match lookup)
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerMobile, setNewCustomerMobile] = useState('');
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newCustomerType, setNewCustomerType] = useState('Silver');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [newCustomerGstin, setNewCustomerGstin] = useState('');
  const [newCustomerDob, setNewCustomerDob] = useState('');
  const [addCustomerError, setAddCustomerError] = useState<string | null>(null);
  const [addCustomerSaving, setAddCustomerSaving] = useState(false);

  const [billItems, setBillItems] = useState<BillItem[]>([]);

  useEffect(() => {
    if (billItems.length > 0 && !selectedSalesmanId) {
      if (!autoOpenedSalesmanRef.current) {
        autoOpenedSalesmanRef.current = true;
        salesmanRef.current?.focusAndOpen();
      }
    } else {
      autoOpenedSalesmanRef.current = false;
    }
  }, [billItems.length, selectedSalesmanId]);
  const [flatDiscount, setFlatDiscount] = useState(0);
  const [autoRoundOff, setAutoRoundOff] = useState(true);
  const [manualRoundOff, setManualRoundOff] = useState('');
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherAmount, setVoucherAmount] = useState(0);
  const [redeemedCredits, setRedeemedCredits] = useState(0);
  const [redeemedLoyalty, setRedeemedLoyalty] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [completedInvoice, setCompletedInvoice] = useState<any>(null);
  const [lastBill, setLastBill] = useState<any>(null);
  const [lastBillBusy, setLastBillBusy] = useState(false);
  const [orderListOpen, setOrderListOpen] = useState(false);
  const [onlineOrdersOpen, setOnlineOrdersOpen] = useState(false);
  const [closeRegisterOpen, setCloseRegisterOpen] = useState(false);
  const [payLaterOpen, setPayLaterOpen] = useState(false);
  const [loadedOnlineOrder, setLoadedOnlineOrder] = useState<{
    id: number;
    order_no: string;
    order_status: string;
    payment_mode: string;
    payment_status: string;
    is_already_paid: boolean;
    grand_total: number;
    paid_amount: number;
    due_amount: number;
    payment_txn_id?: string | null;
  } | null>(null);
  const [updatingOnlineOrder, setUpdatingOnlineOrder] = useState(false);
  const [orderListRefresh, setOrderListRefresh] = useState(0);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [modalData, setModalData] = useState<any[]>([]);

  // Split payment state
  const [splitCash, setSplitCash] = useState(0);
  const [splitUpi, setSplitUpi] = useState(0);
  const [splitCard, setSplitCard] = useState(0);

  // Cash control state
  const [cashType, setCashType] = useState<'CASH_IN' | 'CASH_OUT'>('CASH_IN');
  const [cashAmount, setCashAmount] = useState(0);
  const [cashNotes, setCashNotes] = useState('');

  // Opening cash modal state (auto-opened when no active OPEN register exists)
  const [openingCashModalOpen, setOpeningCashModalOpen] = useState(false);
  const [openingCashInput, setOpeningCashInput] = useState('');
  const [openingCashRemarks, setOpeningCashRemarks] = useState('');
  const [openingCashError, setOpeningCashError] = useState<string | null>(null);
  const [openingCashSaving, setOpeningCashSaving] = useState(false);

  const loadSalesmen = async () => {
    setSalesmenLoading(true);
    setSalesmenError(null);
    try {
      const sp = new URLSearchParams();
      if (activeBranchId) sp.set('branchId', String(activeBranchId));
      sp.set('limit', '50');
      const res = await posApi.salesmen(sp);
      const list = (res?.data?.salesmen || res?.salesmen || []).filter((s: any) => s.isActive !== false);
      setSalesmen(list);
      if (selectedSalesmanId && !list.some((s: any) => s.id === selectedSalesmanId)) {
        setSelectedSalesmanId('');
      }
    } catch (err: any) {
      setSalesmenError(err?.message || 'Unable to load salesmen');
    } finally {
      setSalesmenLoading(false);
    }
  };

  const checkHealth = async (manual = false) => {
    if (manual || connectionStatus !== 'online') {
      setConnectionStatus('checking');
    }
    try {
      const res = await posApi.health();
      if (res?.success || res?.status === 'UP') {
        setConnectionStatus('online');
        setLastConnectedAt(
          new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
        retryDelayRef.current = 5000;
        return true;
      }
      setConnectionStatus('offline');
      return false;
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      // Do not mark POS Offline merely because an API returned 401/403/404/500
      if (
        msg.includes('unable to reach') ||
        msg.includes('timed out') ||
        msg.includes('network') ||
        msg.includes('failed to fetch')
      ) {
        setConnectionStatus('offline');
        return false;
      }
      setConnectionStatus('online');
      return true;
    }
  };

  const loadLastBill = async () => {
    try {
      const qs = new URLSearchParams();
      if (activeBranchId) qs.set('branchId', String(activeBranchId));
      qs.set('limit', '1');
      qs.set('page', '1');
      qs.set('status', 'COMPLETED');
      const res = await posApi.searchInvoices<any>(qs);
      setLastBill(res?.items?.[0] || null);
    } catch {
      // ignore — keep previous lastBill if unreachable
    }
  };

  const handleLastBillPrint = async () => {
    if (!lastBill?.id || lastBillBusy) return;
    setLastBillBusy(true);
    try {
      const detail = await posApi.printInvoice<any>(lastBill.id);
      setCompletedInvoice(detail);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load last bill for printing', 'error');
    } finally {
      setLastBillBusy(false);
    }
  };

  const handleResendWhatsApp = () => {
    if (!lastBill) {
      showToast('No completed bill found to resend.', 'error');
      return;
    }
    const rawMobile = String(lastBill.customer_mobile || customer?.mobile || '').replace(/\D/g, '');
    if (rawMobile.length < 10) {
      showToast(`No valid customer mobile number found for ${lastBill.invoice_no}.`, 'error');
      return;
    }
    const phone = rawMobile.length === 10 ? `91${rawMobile}` : rawMobile;
    const msg = [
      `Thank you for shopping at Hopkid!`,
      `Invoice No: ${lastBill.invoice_no}`,
      `Date: ${lastBill.invoice_date || ''}`,
      `Customer: ${lastBill.customer_name || 'Customer'}`,
      `Amount: ${formatCurrency(lastBill.total_amount)}`,
      `Payment Mode: ${lastBill.payment_mode || 'CASH'}`,
    ].join('\n');
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const loadContext = async () => {
    await checkHealth(true);
    loadLastBill();
    try {
      const reg = await posApi.context(activeBranchId);
      setActiveRegister(reg);
      if (!reg) {
        setOpeningCashError(null);
        setOpeningCashModalOpen(true);
      } else {
        setOpeningCashModalOpen(false);
      }
    } catch {
      // Register context failure must not falsely flip server health Offline
    }
  };

  useEffect(() => {
    let cancelled = false;

    const scheduleNext = (isOnline: boolean) => {
      if (cancelled) return;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      const delay = isOnline ? 30000 : retryDelayRef.current;
      if (!isOnline) {
        retryDelayRef.current = Math.min(30000, retryDelayRef.current * 2);
      }
      retryTimerRef.current = setTimeout(async () => {
        const ok = await checkHealth(false);
        scheduleNext(ok);
      }, delay);
    };

    const runInitial = async () => {
      const ok = await checkHealth(true);
      scheduleNext(ok);
    };

    runInitial();
    loadSalesmen();
    loadContext();

    const onBrowserOnline = () => {
      retryDelayRef.current = 5000;
      checkHealth(true).then(scheduleNext);
    };
    const onBrowserOffline = () => {
      setConnectionStatus('offline');
    };

    window.addEventListener('online', onBrowserOnline);
    window.addEventListener('offline', onBrowserOffline);

    return () => {
      cancelled = true;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      window.removeEventListener('online', onBrowserOnline);
      window.removeEventListener('offline', onBrowserOffline);
    };
  }, [activeBranchId]);

  useEffect(() => {
    if (!productQuery.trim()) {
      setProductResults([]);
      return;
    }
    const t = setTimeout(() => {
      inventoryApi
        .listVariants(productQuery, { branchId: activeBranchId, activeOnly: true })
        .then(({ items }) => setProductResults(items))
        .catch(() => setProductResults([]));
    }, 180);
    return () => clearTimeout(t);
  }, [productQuery, activeBranchId]);

  const addVariantToBill = (v: any) => {
    if (v.is_active === false) {
      showToast(`${v.product_name} (${v.item_code}) is inactive and cannot be billed`, 'error');
      return;
    }
    const availableStock = Number(v.stock_qty ?? 0);
    if (availableStock <= 0) {
      showToast(`${v.product_name} (${v.item_code}) is out of stock`, 'error');
      return;
    }
    setBillItems((prev) => {
      const idx = prev.findIndex((i) => i.variant_id === v.id);
      if (idx >= 0) {
        const existing = prev[idx];
        if (existing.qty + 1 > availableStock) {
          showToast(`Only ${availableStock} units available`, 'error');
          return prev;
        }
        const copy = [...prev];
        copy[idx] = { ...existing, qty: existing.qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          variant_id: v.id,
          item_code: v.item_code || v.sku || '',
          barcode: v.barcode || '',
          product_name: v.product_name,
          mrp: Number(v.mrp ?? v.selling_price ?? 0),
          unit_cost: Number(v.selling_price ?? v.mrp ?? 0),
          qty: 1,
          stock_qty: availableStock,
          discount_percent: 0,
          additional_discount_percent: 0,
          tax_rate: Number(v.tax_rate || 0),
          salesman_id: selectedSalesmanId || '',
        },
      ];
    });
  };

  const handleBarcodeScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = String(barcodeQuery || '').trim();
    if (!code || barcodeInFlightRef.current) return;
    barcodeInFlightRef.current = true;
    try {
      const variant = await inventoryApi.lookupBarcode(code, activeBranchId);
      if (!variant) {
        showToast('No product found for this barcode.', 'error');
        return;
      }
      if (variant.is_active === false) {
        showToast('This product is inactive.', 'error');
        return;
      }
      if (Number(variant.stock_qty ?? 0) <= 0) {
        showToast('This product is unavailable at your store.', 'error');
        return;
      }
      addVariantToBill(variant);
      setBarcodeQuery('');
    } catch (err: any) {
      showToast(err?.message || 'No product found for this barcode.', 'error');
    } finally {
      barcodeInFlightRef.current = false;
    }
  };

  const lookupCustomer = async (mobile: string, force = false) => {
    const rawDigits = mobile.replace(/\D/g, '');
    const clean = rawDigits.length > 10 ? rawDigits.slice(-10) : rawDigits;
    if (!clean) {
      setCustomerLookupError(null);
      setCustomer(null);
      lastLookedUpMobileRef.current = '';
      return;
    }
    if (clean.length < 10) {
      setCustomerLookupError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (customerLookupInFlightRef.current) return;
    if (!force && lastLookedUpMobileRef.current === clean) return;
    customerLookupInFlightRef.current = true;
    lastLookedUpMobileRef.current = clean;
    setCustomerLookupLoading(true);
    setCustomerLookupError(null);
    try {
      const result = await contactsApi.lookupCustomerByMobile(clean);
      if (result.found) {
        setCustomer(result.customer);
        setCustomerMobile(result.customer.name || result.customer.mobile || clean);
        setAddCustomerOpen(false);
        showToast(`Customer found: ${result.customer.name}`);
      } else {
        setCustomer(null);
        setNewCustomerName('');
        setNewCustomerMobile(clean);
        setNewCustomerEmail('');
        setNewCustomerType('Silver');
        setNewCustomerAddress('');
        setNewCustomerGstin('');
        setNewCustomerDob('');
        setAddCustomerError(null);
        setAddCustomerOpen(true);
      }
    } catch (err: any) {
      // Never open Add Customer popup on temporary API/network/server errors.
      lastLookedUpMobileRef.current = '';
      setCustomerLookupError(err?.message || 'Unable to verify customer. Please retry.');
    } finally {
      customerLookupInFlightRef.current = false;
      setCustomerLookupLoading(false);
    }
  };

  // Note: Live partial name/mobile autocomplete is handled inside <CustomerAutocomplete />.
  // Exact lookup runs only when the cashier explicitly presses Enter.

  const submitAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addCustomerSaving) return;
    const name = newCustomerName.trim();
    const rawDigits = newCustomerMobile.replace(/\D/g, '');
    const mobile = rawDigits.length > 10 ? rawDigits.slice(-10) : rawDigits;
    const email = newCustomerEmail.trim();
    const address = newCustomerAddress.trim();
    const gstin = newCustomerGstin.trim().toUpperCase();
    const dob = newCustomerDob.trim();

    if (!name) {
      setAddCustomerError('Customer name is required.');
      return;
    }
    if (mobile.length !== 10) {
      setAddCustomerError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAddCustomerError('Enter a valid email address.');
      return;
    }
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
      setAddCustomerError('Invalid GSTIN format. Expected 15-character GSTIN (e.g. 27ABCDE1234F1Z5).');
      return;
    }

    setAddCustomerSaving(true);
    setAddCustomerError(null);
    try {
      const res = await contactsApi.createCustomer({
        name,
        mobile,
        email: email || null,
        membership_tier: newCustomerType || 'Silver',
        address: address || null,
        gstin: gstin || null,
        dob: dob || null,
        branch_id: activeBranchId || undefined,
      });
      const created = res?.item;
      if (created) {
        setCustomer(created);
        setCustomerMobile(created.name || created.mobile || mobile);
        lastLookedUpMobileRef.current = mobile;
        // Immediately refresh the Customer Details panel from backend history endpoint.
        if (created.id) {
          contactsApi
            .customerHistory(Number(created.id))
            .then((h: any) => {
              const enriched = h?.item;
              if (enriched) {
                setCustomer((prev: any) => (prev && Number(prev.id) === Number(created.id) ? { ...prev, ...enriched } : prev));
              }
            })
            .catch(() => undefined);
        }
      }
      setAddCustomerOpen(false);
      showToast(`Customer ${name} added and selected.`);
    } catch (err: any) {
      setAddCustomerError(err?.message || 'Failed to save customer. Please try again.');
    } finally {
      setAddCustomerSaving(false);
    }
  };

  // `isOnlineOrder`: true only when an existing Ecommerce order is loaded (protects order data & blocks Walk-In switch).
  // `isOnlineOrderMode`: driven by the header Walk In / Online toggle OR a loaded online order (controls button permissions).
  const isOnlineOrder = Boolean(loadedOnlineOrder);
  const isOnlineOrderMode = orderType === 'ONLINE' || isOnlineOrder;
  const isOrderCancelled = Boolean(
    loadedOnlineOrder && ['CANCELLED', 'REJECTED'].includes(loadedOnlineOrder.order_status)
  );
  const hasOutstandingAmount = Boolean(
    loadedOnlineOrder && !loadedOnlineOrder.is_already_paid && loadedOnlineOrder.due_amount > 0
  );
  const isPaymentAllowed = !isOrderCancelled && (!isOnlineOrder || hasOutstandingAmount);
  const isPaymentProcessing = submitting;

  const ONLINE_EDIT_TOOLTIP = 'Online order items are managed through the central Admin workflow.';
  const ONLINE_DISABLED_TOOLTIP = 'Disabled in Online mode. Only Online Payment, Apply Coupon, Hold (F6), and Apply Voucher are enabled.';
  const paymentButtonTooltip = isOrderCancelled
    ? 'Payment is not allowed for cancelled orders.'
    : isOnlineOrder && !hasOutstandingAmount
      ? 'This online order is already fully paid.'
      : isOnlineOrder
        ? `Collect outstanding balance (${formatCurrency(loadedOnlineOrder!.due_amount)})`
        : undefined;

  /**
   * Centralized POS transaction reset.
   * Pass a unique `resetKey` (e.g. invoice_no) after backend-confirmed completion
   * so duplicate calls/retries never reset more than once per completed bill.
   */
  const resetPOSAfterSuccessfulBill = (resetKey?: string) => {
    if (resetKey) {
      if (lastResetKeyRef.current === resetKey) return;
      lastResetKeyRef.current = resetKey;
    } else {
      lastResetKeyRef.current = null;
    }
    setBillItems([]);
    setBarcodeQuery('');
    setProductQuery('');
    setProductResults([]);
    setScanInvoiceNo('');
    setCustomer(null);
    setCustomerMobile('');
    setCustomerLookupError(null);
    lastLookedUpMobileRef.current = '';
    setSelectedSalesmanId('');
    setFlatDiscount(0);
    setManualRoundOff('');
    setAdditionalCharges(0);
    setCouponCode('');
    setCouponDiscount(0);
    setVoucherCode('');
    setVoucherAmount(0);
    setRedeemedCredits(0);
    setRedeemedLoyalty(0);
    setSplitCash(0);
    setSplitUpi(0);
    setSplitCard(0);
    setActiveModal(null);
    setRefNo('');
    setLoadedOnlineOrder(null);
    setOrderType('WALK_IN');
    // Wait for React to commit the cleared/enabled state before focusing the barcode scanner input
    requestAnimationFrame(() => {
      barcodeInputRef.current?.focus();
    });
  };

  const resetBill = () => resetPOSAfterSuccessfulBill();

  const handleLoadOnlineOrder = async (orderId: number, orderNo: string) => {
    if (billItems.length > 0 && loadedOnlineOrder?.id !== orderId) {
      const ok = window.confirm(
        `Current POS cart has ${billItems.length} item(s). Replace them with online order ${orderNo}?`
      );
      if (!ok) return;
    }
    try {
      const res = await posApi.loadOnlineOrder(orderId);
      const { order, customer: canonicalCustomer, paymentSummary } = res;
      const items: BillItem[] = (Array.isArray(order.items) ? order.items : []).map((it: any) => {
        const qty = Math.max(1, Number(it.qty) || 1);
        const unitPrice = Number(it.unit_price) || 0;
        const mrp = Number(it.mrp) || unitPrice;
        const discountAmt = Number(it.discount) || 0;
        const gross = unitPrice * qty;
        const discountPercent = gross > 0 ? Math.min(100, Math.round((discountAmt / gross) * 10000) / 100) : 0;
        return {
          variant_id: Number(it.variant_id) || 0,
          item_code: String(it.sku || it.item_code || ''),
          barcode: String(it.barcode || it.sku || ''),
          product_name: String(it.product_name || 'Online Item'),
          mrp,
          unit_cost: unitPrice,
          qty,
          stock_qty: Number(it.stock_qty) || qty,
          discount_percent: discountPercent,
          additional_discount_percent: 0,
          tax_rate: Number(it.tax_rate) || 0,
          salesman_id: '',
        };
      });

      setOnlineOrdersOpen(false);
      setOrderType('ONLINE');
      setRefNo(order.order_no);
      setCustomer(canonicalCustomer);
      setCustomerMobile(canonicalCustomer?.name || order.customer_name || canonicalCustomer?.mobile || order.customer_mobile || '');
      setBillItems(items);
      // Preserve historical snapshot values without double-applying line discounts.
      setAdditionalCharges(Number(order.shipping_charges) || 0);
      setFlatDiscount(0);
      setCouponCode(order.coupon_code || '');
      setCouponDiscount(Number(order.coupon_discount) || 0);
      setVoucherCode(order.voucher_code || '');
      setVoucherAmount(Number(order.voucher_amount) || 0);
      setRedeemedCredits(0);
      setRedeemedLoyalty(0);
      setLoadedOnlineOrder({
        id: order.id,
        order_no: order.order_no,
        order_status: String(order.order_status || '').toUpperCase(),
        ...paymentSummary,
      });
      showToast(`Loaded online order ${order.order_no} into POS.`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load online order into POS.', 'error');
    }
  };

  const advanceLoadedOnlineOrder = async (nextStatus: 'ACCEPTED_BY_STORE' | 'REJECTED') => {
    if (!loadedOnlineOrder || updatingOnlineOrder) return;
    if (loadedOnlineOrder.order_status !== 'ASSIGNED_TO_STORE') return;
    setUpdatingOnlineOrder(true);
    try {
      await posApi.updateOnlineOrderStatus(loadedOnlineOrder.id, {
        status: nextStatus,
        branchId: activeBranchId || undefined,
      });
      setLoadedOnlineOrder({ ...loadedOnlineOrder, order_status: nextStatus });
      showToast(`Order ${loadedOnlineOrder.order_no} updated to ${nextStatus.replace(/_/g, ' ')}.`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update online order status.', 'error');
    } finally {
      setUpdatingOnlineOrder(false);
    }
  };

  // Calculations
  const totalQty = billItems.reduce((s, i) => s + i.qty, 0);
  const mrpTotal = billItems.reduce((s, i) => s + i.qty * i.mrp, 0);
  const lineNets = billItems.map((i) => {
    const gross = i.qty * i.unit_cost;
    const after1 = gross * (1 - i.discount_percent / 100);
    const after2 = after1 * (1 - i.additional_discount_percent / 100);
    return { gross, net: after2, tax: after2 - after2 / (1 + i.tax_rate / 100) };
  });
  const itemsNetSum = lineNets.reduce((s, l) => s + l.net, 0);
  const itemsDiscountSum = lineNets.reduce((s, l) => s + (l.gross - l.net), 0);
  const taxSum = lineNets.reduce((s, l) => s + l.tax, 0);
  const totalDiscount = itemsDiscountSum + couponDiscount;

  const preRoundTotal = Math.max(
    0,
    itemsNetSum + additionalCharges - flatDiscount - couponDiscount - redeemedCredits - redeemedLoyalty - voucherAmount
  );
  const parsedManualRoundOff = manualRoundOff.trim() === '' || manualRoundOff.trim() === '-' || manualRoundOff.trim() === '+'
    ? null
    : Number(manualRoundOff);
  const autoComputedRoundOff = Number((Math.round(preRoundTotal) - preRoundTotal).toFixed(2));
  const roundOff = !autoRoundOff
    ? 0
    : parsedManualRoundOff !== null && Number.isFinite(parsedManualRoundOff)
      ? Number(parsedManualRoundOff.toFixed(2))
      : autoComputedRoundOff;
  const finalTotal = Math.max(0, Number((preRoundTotal + roundOff).toFixed(2)));

  const performCheckout = async (
    mode: string,
    options?: {
      print?: boolean;
      hold?: boolean;
      payments?: Array<{ payment_mode: string; amount: number }>;
      customerOverride?: { id?: number | null; name?: string; mobile?: string };
      due_date?: string;
      due_notes?: string;
      idempotency_key?: string;
      onSuccess?: () => void;
    }
  ): Promise<boolean> => {
    if (billItems.length === 0) {
      showToast('Add at least one product to the bill', 'error');
      return false;
    }
    if (submitting) return false;
    if (isOnlineOrder) {
      // In Online Order billing mode ONLY Hold (F6) and Online Payment are permitted from checkout handlers.
      if (mode === 'ONLINE') {
        if (!isPaymentAllowed || !loadedOnlineOrder) {
          showToast(paymentButtonTooltip || 'This online order is already fully paid.', 'error');
          return false;
        }
        setSubmitting(true);
        try {
          const idempotencyKey = `pos-onl-${loadedOnlineOrder.id}-${Math.round(loadedOnlineOrder.due_amount * 100)}`;
          const res = await posApi.collectOnlineOrderPayment(loadedOnlineOrder.id, {
            payment_mode: 'ONLINE',
            amount: loadedOnlineOrder.due_amount,
            branchId: activeBranchId || undefined,
            idempotencyKey,
          });
          const ps = res.paymentSummary;
          setOrderListRefresh((n) => n + 1);
          showToast(
            `Payment ${ps.payment_status}: ${formatCurrency(loadedOnlineOrder.due_amount)} for ${loadedOnlineOrder.order_no}.`
          );
          if (ps.payment_status === 'PAID' || Number(ps.due_amount ?? 0) <= 0) {
            resetPOSAfterSuccessfulBill(`onl-paid-${loadedOnlineOrder.id}-${ps.payment_txn_id || 'done'}`);
          } else {
            setLoadedOnlineOrder({ ...loadedOnlineOrder, ...ps });
          }
          loadContext();
        } catch (err: any) {
          showToast(err?.message || 'Failed to record online order payment.', 'error');
          return false;
        } finally {
          setSubmitting(false);
        }
        return true;
      }
      if (!options?.hold) {
        showToast('Only Online Payment, Apply Coupon, Hold (F6), and Apply Voucher are enabled for loaded online orders.', 'error');
        return false;
      }
    }
    if (!isOnlineOrder && isOnlineOrderMode && !options?.hold && mode !== 'ONLINE') {
      showToast(ONLINE_DISABLED_TOOLTIP, 'error');
      return false;
    }
    if (!isOnlineOrderMode && mode === 'ONLINE') {
      showToast('Switch to Online mode to use Online Payment.', 'error');
      return false;
    }
    if (!options?.hold && !isOnlineOrder && !requireSalesman()) {
      return false;
    }
    if (!options?.hold && !activeRegister) {
      setOpeningCashError(null);
      setOpeningCashModalOpen(true);
      showToast('Please enter opening cash to start your POS session.', 'error');
      return false;
    }
    setSubmitting(true);
    try {
      const activeBranchObj = branches.find((b: any) => String(b.id) === String(activeBranchId)) as any;
      const res = await posApi.checkout({
        branch_id: activeBranchId || 1,
        branch_name: activeBranchObj?.name || undefined,
        financial_year: financialYear,
        order_type: orderType,
        customer_id: options?.customerOverride ? (options.customerOverride.id ?? null) : (customer?.id || null),
        customer_name: options?.customerOverride?.name || customer?.name || 'Walk-in Customer',
        customer_mobile: options?.customerOverride?.mobile || customer?.mobile || customerMobile || null,
        salesmanId: selectedSalesmanId || null,
        salesman_id: selectedSalesmanId || null,
        ref_no: refNo,
        due_date: options?.due_date,
        due_notes: options?.due_notes,
        idempotency_key: options?.idempotency_key,
        status: options?.hold ? 'HOLD' : 'COMPLETED',
        payment_mode: mode,
        payments: options?.payments,
        flat_discount: flatDiscount,
        additional_charges: additionalCharges,
        coupon_code: couponCode,
        coupon_discount: couponDiscount,
        voucher_code: voucherCode,
        voucher_amount: voucherAmount,
        redeemed_credits: redeemedCredits,
        redeemed_loyalty: redeemedLoyalty,
        adjustments: {
          additionalCharges,
          flatDiscount,
          couponDiscount,
          redeemedCredits,
          redeemedLoyalty,
          voucherAmount,
          roundOff,
          refNo: refNo || undefined,
          dueDate: options?.due_date || undefined,
          dueNotes: options?.due_notes || undefined,
          idempotencyKey: options?.idempotency_key || undefined,
          customerMobile: options?.customerOverride?.mobile || customer?.mobile || customerMobile || undefined,
          customerGstin: customer?.gstin || undefined,
          splitPayment: mode === 'MULTIPLE' ? { cash: splitCash, upi: splitUpi, card: splitCard } : null,
        },
        items: billItems,
      });
      if (!res?.invoice?.invoice_no) {
        throw new Error('Bill generation could not be confirmed by server.');
      }
      if (options?.hold) {
        showToast(`Bill held as ${res.invoice.invoice_no}`);
        setOrderListRefresh((n) => n + 1);
        resetPOSAfterSuccessfulBill(`hold-${res.invoice.invoice_no}`);
      } else {
        showToast(`Invoice ${res.invoice.invoice_no} completed!`);
        setCompletedInvoice(res);
        setLastBill(res.invoice);
        setOrderListRefresh((n) => n + 1);
        if (options?.print) {
          setTimeout(() => window.print(), 250);
        }
        resetPOSAfterSuccessfulBill(`inv-${res.invoice.invoice_no}`);
      }
      options?.onSuccess?.();
      loadContext();
      return true;
    } catch (err: any) {
      showToast(err?.message || 'Checkout failed', 'error');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const openPayLaterModal = () => {
    if (isOnlineOrderMode) {
      showToast(ONLINE_DISABLED_TOOLTIP, 'error');
      return;
    }
    if (billItems.length === 0) {
      showToast('Add at least one product to the bill', 'error');
      return;
    }
    if (!activeRegister) {
      setOpeningCashError(null);
      setOpeningCashModalOpen(true);
      showToast('Please enter opening cash to start your POS session.', 'error');
      return;
    }
    setPayLaterOpen(true);
  };

  const handlePayLaterConfirm = async (payload: PayLaterSubmitPayload) => {
    const payments = payload.paidNow > 0 ? [{ payment_mode: payload.paidMode, amount: payload.paidNow }] : [];
    const ok = await performCheckout('PAY_LATER', {
      payments,
      customerOverride: {
        id: payload.customer?.id ?? null,
        name: payload.customerName,
        mobile: payload.customerMobile,
      },
      due_date: payload.dueDate,
      due_notes: payload.dueNotes,
      idempotency_key: payload.idempotencyKey,
      onSuccess: () => setPayLaterOpen(false),
    });
    if (!ok) {
      throw new Error('Could not save Pay Later bill. Please verify details and try again.');
    }
  };

  // Keyboard shortcuts (F3-F12)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Do not trigger POS shortcuts while typing in forms/inputs, in non-billing workspace, processing payment, or when a modal is open
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (workspace !== 'billing' || isPaymentProcessing) return;
      if (activeModal || addCustomerOpen || closeRegisterOpen || openingCashModalOpen || orderListOpen || onlineOrdersOpen || payLaterOpen) return;
      if (!['F3', 'F4', 'F5', 'F6', 'F8', 'F9', 'F10', 'F11', 'F12'].includes(e.key)) return;
      // In Online mode, F6 (Hold) remains enabled; F3, F4, F5, F8, F9, F10, F11, F12 are disabled.
      if (isOnlineOrderMode && ['F3', 'F4', 'F5', 'F8', 'F9', 'F10', 'F11', 'F12'].includes(e.key)) {
        e.preventDefault();
        showToast(ONLINE_DISABLED_TOOLTIP, 'error');
        return;
      }
      if (e.key === 'F3') { e.preventDefault(); performCheckout('CARD'); }
      else if (e.key === 'F4') { e.preventDefault(); performCheckout('CASH'); }
      else if (e.key === 'F5') { e.preventDefault(); performCheckout('UPI'); }
      else if (e.key === 'F6') { e.preventDefault(); performCheckout('HOLD', { hold: true }); }
      else if (e.key === 'F8') { e.preventDefault(); performCheckout('CASH', { print: true }); }
      else if (e.key === 'F9') { e.preventDefault(); performCheckout('CARD', { print: true }); }
      else if (e.key === 'F10') { e.preventDefault(); performCheckout('UPI', { print: true }); }
      else if (e.key === 'F11') { e.preventDefault(); openPayLaterModal(); }
      else if (e.key === 'F12') {
        e.preventDefault();
        setSplitCash(finalTotal);
        setSplitUpi(0);
        setSplitCard(0);
        setActiveModal('MULTIPLE_PAYMENT');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const openActionModal = async (action: string) => {
    if (isOnlineOrderMode && ['REDEEM_LOYALTY', 'REDEEM_CREDIT', 'MULTIPLE_PAYMENT'].includes(action)) {
      showToast(ONLINE_DISABLED_TOOLTIP, 'error');
      return;
    }
    if (action === 'ORDERS' || action === 'FIND_BILL') {
      setOrderListOpen(true);
      return;
    }
    if (action === 'ONLINE_ORDERS') {
      setOnlineOrdersOpen(true);
      return;
    }
    if (action === 'CASH_CONTROL' && !activeRegister) {
      setOpeningCashError(null);
      setOpeningCashModalOpen(true);
      return;
    }
    setActiveModal(action);
    try {
      if (action === 'HOLD_BILL') {
        setModalData(await posApi.listHolds());
      } else if (action === 'FIND_PRODUCT') {
        setModalData((await inventoryApi.listVariants()).items);
      } else if (action === 'CREDIT_NOTE') {
        setModalData(await posApi.listCreditNotes());
      }
    } catch {
      setModalData([]);
    }
  };

  const resumeHeldBill = async (id: number) => {
    try {
      const hold = await posApi.getHold(id);
      // Remove the hold before loading it, so the same bill cannot be resumed and billed twice.
      await posApi.deleteHold(id);
      setBillItems(
        hold.items.map((i: any) => ({
          variant_id: i.variant_id,
          item_code: i.item_code,
          barcode: i.barcode,
          product_name: i.product_name,
          mrp: i.mrp,
          unit_cost: i.unit_cost,
          qty: i.qty,
          stock_qty: i.stock_qty,
          discount_percent: i.discount_percent,
          additional_discount_percent: i.additional_discount_percent,
          tax_rate: Number(i.tax_rate ?? i.tax_percent ?? 0),
          salesman_id: i.salesman_id || selectedSalesmanId,
        }))
      );
      setActiveModal(null);
      showToast('Held bill resumed');
    } catch (err: any) {
      showToast(err?.message || 'Failed to resume bill', 'error');
    }
  };

  const applyCouponCode = async () => {
    try {
      const res = await posApi.validateCoupon(couponCode, itemsNetSum);
      setCouponDiscount(res.discountAmount || 0);
      showToast(`Coupon ${res.coupon.code} applied (-${formatCurrency(res.discountAmount)})`);
      setActiveModal(null);
    } catch (err: any) {
      showToast(err?.message || 'Invalid coupon', 'error');
    }
  };

  const applyVoucherCode = async () => {
    try {
      const res = await posApi.validateVoucher(voucherCode, itemsNetSum);
      setVoucherAmount(res.applicableAmount || 0);
      showToast(`Voucher ${res.voucher.code} applied (-${formatCurrency(res.applicableAmount)})`);
      setActiveModal(null);
    } catch (err: any) {
      showToast(err?.message || 'Invalid voucher', 'error');
    }
  };

  const submitOpeningCash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (openingCashSaving) return;
    const raw = openingCashInput.trim();
    if (raw === '') {
      setOpeningCashError('Opening cash amount is required.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setOpeningCashError('Please enter a valid non-negative monetary amount.');
      return;
    }
    setOpeningCashSaving(true);
    setOpeningCashError(null);
    try {
      const res = await posApi.openRegister({
        branch_id: activeBranchId || undefined,
        opening_cash: Math.round(parsed * 100) / 100,
        remarks: openingCashRemarks.trim() || undefined,
      });
      const created = (res as any)?.item || res;
      setActiveRegister(created);
      setOpeningCashModalOpen(false);
      setOpeningCashInput('');
      setOpeningCashRemarks('');
      showToast('Opening cash saved. POS register is now open.');
      await loadContext();
    } catch (err: any) {
      const msg = err?.message || 'Failed to save opening cash.';
      setOpeningCashError(msg);
      if (err?.status === 409) {
        // Another tab may have already opened a register — refresh to sync state.
        loadContext();
      }
    } finally {
      setOpeningCashSaving(false);
    }
  };

  const submitCashControl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRegister) {
      showToast('No open register found', 'error');
      return;
    }
    try {
      await posApi.cashControl(activeRegister.id, { type: cashType, amount: cashAmount, notes: cashNotes });
      showToast(`${cashType === 'CASH_IN' ? 'Cash In' : 'Cash Out'} recorded`);
      setCashAmount(0);
      setCashNotes('');
      setActiveModal(null);
      loadContext();
    } catch (err: any) {
      showToast(err?.message || 'Cash control failed', 'error');
    }
  };

  return (
    <div className="font-body flex min-h-screen flex-col bg-[#F3F5F7] text-[#1F2937] lg:h-screen lg:overflow-hidden">
      {/* Top POS Header — Dark Green Hopkid Theme */}
      <header className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#3C9F89] via-[#3C9F89] to-[#3C9F89] px-3 sm:px-4 py-2 text-white shadow-md no-print">
        {/* Left: Logo + Billing Date */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center pr-3 border-r border-white/20">
            <img
              src="/hopkid-wordmark.png"
              alt="Hopkid"
              className="h-7 sm:h-8 w-auto object-contain brightness-0 invert"
            />
          </div>

          <span className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/95 whitespace-nowrap">
            {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
          </span>
        </div>

        {/* Middle: Walk In / Online Toggle + Salesman + Reference No */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-white/20 bg-white/10 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              disabled={isOnlineOrder}
              title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : undefined}
              onClick={() => {
                if (isOnlineOrder || orderType === 'WALK_IN') return;
                if (billItems.length > 0 && !window.confirm('Switch to Walk In mode?')) return;
                setOrderType('WALK_IN');
              }}
              className={`rounded-lg px-3 py-1 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                orderType === 'WALK_IN'
                  ? 'bg-[#3C9F89] text-white shadow-sm'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              Walk In
            </button>
            <button
              type="button"
              disabled={isOnlineOrder}
              title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : undefined}
              onClick={() => {
                if (isOnlineOrder || orderType === 'ONLINE') return;
                if (billItems.length > 0 && !window.confirm('Switch to Online mode?')) return;
                setOrderType('ONLINE');
              }}
              className={`rounded-lg px-3 py-1 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                orderType === 'ONLINE'
                  ? 'bg-[#3C9F89] text-white shadow-sm'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              Online
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[#1F2937]">
            <span className="hidden sm:inline text-[11px] font-bold text-white/85 whitespace-nowrap">
              Salesman <span className="text-amber-200">*</span>:
            </span>
            <SearchableSalesmanDropdown
              ref={salesmanRef}
              value={selectedSalesmanId}
              branchId={activeBranchId}
              initialOptions={salesmen}
              highlightError={salesmanError}
              onChange={(emp) => {
                if (!emp) {
                  setSelectedSalesmanId('');
                  setProductResults([]);
                  return;
                }
                setSelectedSalesmanId(emp.id);
                setSalesmanError(false);
                // Consistently reassign salesman_id on any existing bill items without losing bill data.
                setBillItems((prev) => prev.map((it) => ({ ...it, salesman_id: emp.id })));
                setSalesmen((prev) =>
                  prev.some((s: any) => s.id === emp.id) ? prev : [emp, ...prev]
                );
              }}
            />
          </div>

          <input
            type="text"
            disabled={isOnlineOrder}
            title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : undefined}
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder="Ref No..."
            className="w-28 sm:w-32 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white placeholder:text-white/60 focus:border-[#7BE0C9] focus:bg-white/20 focus:outline-none disabled:opacity-55 disabled:cursor-not-allowed"
          />
        </div>

        {/* Right: Connection Status + Header Icon Actions */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => checkHealth(true)}
            title={
              connectionStatus === 'online'
                ? `Backend connected${lastConnectedAt ? ` · Last verified ${lastConnectedAt}` : ''} (click to recheck)`
                : connectionStatus === 'checking'
                  ? 'Checking backend connectivity...'
                  : `Backend unreachable${lastConnectedAt ? ` · Last seen ${lastConnectedAt}` : ''} (click to retry)`
            }
            className={`mr-1 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
              connectionStatus === 'online'
                ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                : connectionStatus === 'checking'
                  ? 'border-amber-300/40 bg-amber-500/20 text-amber-100'
                  : 'border-rose-300/40 bg-rose-500/25 text-rose-100 hover:bg-rose-500/35'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connectionStatus === 'online'
                  ? 'bg-emerald-300'
                  : connectionStatus === 'checking'
                    ? 'animate-pulse bg-amber-300'
                    : 'bg-rose-300'
              }`}
            />
            {connectionStatus === 'online' ? (
              <RiWifiLine className="h-3.5 w-3.5" />
            ) : connectionStatus === 'checking' ? (
              <RiRefreshLine className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RiWifiOffLine className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {connectionStatus === 'online'
                ? 'Online'
                : connectionStatus === 'checking'
                  ? 'Checking...'
                  : 'Offline · Retry'}
            </span>
          </button>
          <OrderSoundToggle
            enabled={orderAlerts.soundEnabled}
            onToggle={orderAlerts.toggleSound}
            volume={orderAlerts.volume}
            onVolumeChange={orderAlerts.setVolume}
            onTestSound={orderAlerts.testSound}
          />
          <button type="button" onClick={() => setActiveModal('SHORTCUTS')} className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white cursor-pointer" title="Keyboard Shortcuts">
            <RiInformationLine className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => navigate('/Dashboard/Index')} className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white cursor-pointer" title="Home">
            <RiHome4Line className="h-4 w-4" />
          </button>
          <button type="button" onClick={loadContext} className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white cursor-pointer" title="Refresh">
            <RiRefreshLine className="h-4 w-4" />
          </button>
          <button type="button" onClick={toggleFullscreen} className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white cursor-pointer" title="Full Screen">
            {isFullscreen ? <RiFullscreenExitLine className="h-4 w-4" /> : <RiFullscreenLine className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeRegister?.id) {
                setCloseRegisterOpen(true);
              } else {
                navigate('/pos/orders');
              }
            }}
            className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-rose-500/30 hover:text-rose-100 cursor-pointer"
            title={activeRegister?.id ? 'Close Register' : 'Close POS'}
          >
            <RiCloseLine className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => { setActiveModal('NONE'); logout(); navigate('/user/userlogin', { replace: true }); }} className="rounded-lg p-1.5 text-rose-200 transition-colors hover:bg-rose-500/30 hover:text-white cursor-pointer" title="Logout">
            <RiLogoutBoxRLine className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main POS Workspace */}
      <div className="flex-1 grid grid-cols-1 gap-2.5 p-2.5 lg:grid-cols-12 lg:min-h-0 lg:overflow-hidden no-print">
        {/* Left/Center Main Workspace (switches inline between Billing, Sale Return & Sale Exchange) */}
        <div className="flex flex-col gap-2.5 lg:col-span-9 lg:min-h-0 lg:overflow-hidden">
          {workspace === 'saleReturn' && (
            <div className="flex-1 min-h-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 shadow-2xs">
              <SaleReturnPage embedded onBackToBilling={() => setWorkspace('billing')} />
            </div>
          )}
          {workspace === 'saleExchange' && (
            <div className="flex-1 min-h-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 shadow-2xs">
              <SalesExchangesPage embedded onBackToBilling={() => setWorkspace('billing')} />
            </div>
          )}
          <div className={workspace === 'billing' ? 'flex flex-1 flex-col gap-2.5 lg:min-h-0 lg:overflow-hidden' : 'hidden'}>
          {/* Loaded Online Order Banner */}
          {loadedOnlineOrder && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#3C9F89]/40 bg-[#EBF7F4] px-3.5 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#3C9F89] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                  ONLINE ORDER
                </span>
                <span className="font-extrabold text-[#3C9F89]">{loadedOnlineOrder.order_no}</span>
                <span className="rounded-full bg-white border border-[#3C9F89]/30 px-2 py-0.5 text-[10px] font-bold text-[#3C9F89]">
                  {loadedOnlineOrder.order_status.replace(/_/g, ' ')}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  loadedOnlineOrder.is_already_paid
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {loadedOnlineOrder.payment_mode} · {loadedOnlineOrder.payment_status.replace(/_/g, ' ')}
                  {!loadedOnlineOrder.is_already_paid && loadedOnlineOrder.due_amount > 0
                    ? ` (Due ${formatCurrency(loadedOnlineOrder.due_amount)})`
                    : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {loadedOnlineOrder.order_status === 'ASSIGNED_TO_STORE' && (
                  <button
                    type="button"
                    disabled={updatingOnlineOrder}
                    onClick={() => advanceLoadedOnlineOrder('ACCEPTED_BY_STORE')}
                    className="rounded-lg bg-[#3C9F89] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    Accept Order
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetBill()}
                  className="rounded-lg p-1 text-[#3C9F89] hover:bg-white cursor-pointer"
                  title="Detach online order and clear cart"
                >
                  <RiCloseLine className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Second Row: Cream/White Search & Billing Controls Toolbar */}
          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#EBE3D2] bg-[#EBF7F4] p-2 shadow-2xs sm:grid-cols-2 lg:grid-cols-12 items-center">
            <div className="relative lg:col-span-6">
              <RiBarcodeLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3C9F89]" />
              <input
                ref={barcodeInputRef}
                value={productQuery}
                disabled={isOnlineOrder}
                title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : 'Scan barcode or search by Product Name, SKU, or Item Code'}
                onChange={(e) => setProductQuery(e.target.value)}
                onKeyDown={async (e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  const q = String(productQuery || '').trim();
                  if (!q || barcodeInFlightRef.current) return;
                  const ql = q.toLowerCase();
                  const exact = productResults.find(
                    (v) =>
                      String(v.barcode || '').trim().toLowerCase() === ql ||
                      String(v.item_code || '').trim().toLowerCase() === ql ||
                      String(v.sku || '').trim().toLowerCase() === ql,
                  );
                  if (exact) {
                    if (exact.is_active === false) {
                      showToast('This product is inactive.', 'error');
                    } else if (Number(exact.stock_qty ?? 0) <= 0) {
                      showToast('This product is unavailable at your store.', 'error');
                    } else {
                      addVariantToBill(exact);
                      setProductQuery('');
                      setProductResults([]);
                    }
                    return;
                  }
                  if (productResults.length === 1) {
                    const only = productResults[0];
                    if (only.is_active === false) {
                      showToast('This product is inactive.', 'error');
                    } else if (Number(only.stock_qty ?? 0) <= 0) {
                      showToast('This product is unavailable at your store.', 'error');
                    } else {
                      addVariantToBill(only);
                      setProductQuery('');
                      setProductResults([]);
                    }
                    return;
                  }
                  // Fast direct lookup for scanner / pasted barcode or exact SKU/item code
                  barcodeInFlightRef.current = true;
                  try {
                    const variant = await inventoryApi.lookupBarcode(q, activeBranchId);
                    if (!variant) {
                      showToast('No product found for this barcode.', 'error');
                      return;
                    }
                    if (variant.is_active === false) {
                      showToast('This product is inactive.', 'error');
                      return;
                    }
                    if (Number(variant.stock_qty ?? 0) <= 0) {
                      showToast('This product is unavailable at your store.', 'error');
                      return;
                    }
                    addVariantToBill(variant);
                    setProductQuery('');
                    setProductResults([]);
                  } catch (err: any) {
                    showToast(err?.message || 'No product found for this barcode or SKU.', 'error');
                  } finally {
                    barcodeInFlightRef.current = false;
                  }
                }}
                placeholder="Scan Barcode or Search Product Name / SKU / Item Code..."
                className="w-full rounded-xl border border-[#E5E0D5] bg-white py-2 pl-9 pr-3 text-xs font-semibold text-[#111827] placeholder:text-[#9CA3AF] transition-all focus:border-[#3C9F89] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/15 disabled:opacity-50 disabled:cursor-not-allowed"
              />
              {productResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-1.5 shadow-xl z-30 space-y-0.5">
                  {productResults.map((v) => {
                    const outOfStock = Number(v.stock_qty ?? 0) <= 0;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={outOfStock || v.is_active === false}
                        onClick={() => {
                          addVariantToBill(v);
                          setProductQuery('');
                          setProductResults([]);
                        }}
                        className="flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#EBF7F4] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {v.image_url ? (
                            <img src={v.image_url} alt={v.product_name} className="h-9 w-9 shrink-0 rounded-lg border border-[#E5E7EB] object-cover" />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F3F4F6] text-[9px] font-bold text-[#9CA3AF]">
                              IMG
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#1F2937]">{v.product_name}</p>
                            <p className="truncate text-[10px] font-semibold text-[#6B7280]">
                              <span className="font-mono text-[#3C9F89]">{v.item_code}</span>
                              {v.barcode ? ` · BC: ${v.barcode}` : ' · No Barcode'}
                              {(v.size_name || v.color_name) ? ` · ${v.size_name || '—'} / ${v.color_name || '—'}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-extrabold tabular-nums text-[#3C9F89]">{formatCurrency(v.selling_price ?? v.mrp)}</p>
                          <p className="text-[10px] tabular-nums text-[#6B7280]">
                            MRP {formatCurrency(v.mrp ?? v.selling_price)} ·{' '}
                            <span className={outOfStock ? 'font-bold text-red-600' : 'font-bold text-[#1F2937]'}>
                              Qty {v.stock_qty ?? 0}
                            </span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-4">
              <CustomerAutocomplete
                value={customerMobile}
                disabled={isOnlineOrder}
                disabledTitle={ONLINE_EDIT_TOOLTIP}
                selectedCustomer={customer}
                placeholder="Customer Name / Mobile..."
                onChange={(val) => {
                  setCustomerMobile(val);
                  setCustomerLookupError(null);
                  if (!val.trim()) {
                    setCustomer(null);
                    lastLookedUpMobileRef.current = '';
                  }
                }}
                onSelect={(selected) => {
                  setCustomer(selected);
                  setCustomerMobile(selected.name || selected.mobile || '');
                  lastLookedUpMobileRef.current = String(selected.mobile || '').replace(/\D/g, '').slice(-10);
                  setCustomerLookupError(null);
                  showToast(`Selected customer: ${selected.name}`);
                  if (selected?.id) {
                    setCustomerLookupLoading(true);
                    contactsApi
                      .customerHistory(Number(selected.id))
                      .then((res: any) => {
                        const enriched = res?.item;
                        if (enriched) {
                          setCustomer((prev: any) => (prev && Number(prev.id) === Number(selected.id) ? { ...prev, ...enriched } : prev));
                        }
                      })
                      .catch(() => undefined)
                      .finally(() => setCustomerLookupLoading(false));
                  }
                }}
                onEnterLookup={(raw) => void lookupCustomer(raw, true)}
                onAddNew={(prefill) => {
                  setNewCustomerName(prefill.name || '');
                  setNewCustomerMobile(prefill.mobile || '');
                  setNewCustomerEmail('');
                  setNewCustomerType('Silver');
                  setNewCustomerAddress('');
                  setNewCustomerGstin('');
                  setNewCustomerDob('');
                  setAddCustomerError(null);
                  setAddCustomerOpen(true);
                }}
              />
              {customerLookupError && (
                <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700">
                  <span className="truncate">{customerLookupError}</span>
                  <button
                    type="button"
                    disabled={customerLookupLoading}
                    onClick={() => void lookupCustomer(customerMobile, true)}
                    className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-rose-700 border border-rose-200 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-2">
              <input
                value={scanInvoiceNo}
                onChange={(e) => setScanInvoiceNo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && scanInvoiceNo.trim()) {
                    openActionModal('FIND_BILL');
                  }
                }}
                placeholder="Scan Sales Invoice..."
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-xs font-semibold text-[#111827] placeholder:text-[#9CA3AF] transition-all focus:border-[#3C9F89] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/15"
              />
            </div>
          </div>

          {/* Billing Table */}
          <div className="flex-1 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xs flex flex-col min-h-[260px] lg:min-h-0">
            <div className="overflow-auto flex-1 flex flex-col">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[#EBF7F4]/95 backdrop-blur-xs border-b border-[#D1EAE2] text-[#3C9F89]">
                  <tr>
                    <th className="px-3 py-2.5 font-extrabold">Sr.</th>
                    <th className="px-3 py-2.5 font-extrabold">Item Code</th>
                    <th className="px-3 py-2.5 font-extrabold">Product</th>
                    <th className="px-3 py-2.5 text-center font-extrabold whitespace-nowrap min-w-[116px]">Qty</th>
                    <th className="px-3 py-2.5 font-extrabold whitespace-nowrap">MRP</th>
                    <th className="px-3 py-2.5 font-extrabold whitespace-nowrap">Discount (%)</th>
                    <th className="px-3 py-2.5 font-extrabold whitespace-nowrap">Add. Disc (%)</th>
                    <th className="px-3 py-2.5 font-extrabold whitespace-nowrap">Unit Cost</th>
                    <th className="px-3 py-2.5 font-extrabold whitespace-nowrap">Net Amount</th>
                    <th className="px-3 py-2.5 font-extrabold whitespace-nowrap">Salesman</th>
                    <th className="px-3 py-2.5 text-center font-extrabold whitespace-nowrap w-[68px]">Action</th>
                  </tr>
                </thead>
                {billItems.length > 0 && (
                <tbody className="divide-y divide-[#F3F4F6]">
                  {billItems.map((item, idx) => {
                      const net =
                        item.qty *
                        item.unit_cost *
                        (1 - item.discount_percent / 100) *
                        (1 - item.additional_discount_percent / 100);
                      const updateItemQty = (rawVal: number) => {
                        if (isOnlineOrder) return;
                        if (!Number.isFinite(rawVal) || rawVal < 1) {
                          setBillItems((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, qty: 1 } : x))
                          );
                          return;
                        }
                        const clamped = Math.floor(rawVal);
                        if (item.stock_qty > 0 && clamped > item.stock_qty) {
                          showToast(`Only ${item.stock_qty} unit(s) available in stock for ${item.product_name}.`, 'error');
                          setBillItems((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, qty: x.stock_qty } : x))
                          );
                          return;
                        }
                        setBillItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, qty: clamped } : x))
                        );
                      };
                      return (
                        <tr key={item.variant_id} className="transition-colors hover:bg-[#F9FAFB]">
                          <td className="px-3 py-2.5 font-bold text-[#6B7280]">{idx + 1}</td>
                          <td className="px-3 py-2.5 font-bold text-[#3C9F89]">{item.item_code}</td>
                          <td className="px-3 py-2.5">
                            <p className="font-bold text-[#1F2937]">{item.product_name}</p>
                            <p className="mt-0.5 text-[10px] font-medium text-[#6B7280]">Avail: {item.stock_qty}</p>
                          </td>
                          <td className="px-2 py-2.5 text-center whitespace-nowrap">
                            <div className="mx-auto inline-flex items-center overflow-hidden rounded-lg border border-[#3C9F89] bg-white shadow-2xs">
                              <button
                                type="button"
                                disabled={isOnlineOrder || item.qty <= 1}
                                title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : 'Decrease quantity'}
                                onClick={() => updateItemQty(item.qty - 1)}
                                className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#EBF7F4] text-[#3C9F89] transition-colors hover:bg-[#3C9F89] hover:text-white active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                aria-label="Decrease quantity"
                              >
                                <RemixSubtractLine className="h-4 w-4" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={item.stock_qty > 0 ? item.stock_qty : undefined}
                                step={1}
                                disabled={isOnlineOrder}
                                title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : 'Enter quantity'}
                                aria-label={`Qty for ${item.product_name}`}
                                value={item.qty}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  if (e.target.value === '') return;
                                  updateItemQty(val);
                                }}
                                onBlur={(e) => {
                                  if (!e.target.value || Number(e.target.value) < 1) {
                                    updateItemQty(1);
                                  }
                                }}
                                className="h-8 w-11 border-x border-[#3C9F89]/35 bg-white text-center text-xs font-extrabold tabular-nums text-[#242424] outline-none focus:bg-[#EBF7F4]/30 disabled:bg-[#F3F4F6] disabled:text-[#6B7280] disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <button
                                type="button"
                                disabled={isOnlineOrder || (item.stock_qty > 0 && item.qty >= item.stock_qty)}
                                title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : 'Increase quantity'}
                                onClick={() => updateItemQty(item.qty + 1)}
                                className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#EBF7F4] text-[#3C9F89] transition-colors hover:bg-[#3C9F89] hover:text-white active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                aria-label="Increase quantity"
                              >
                                <RemixAddLine className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 tabular-nums">{formatCurrency(item.mrp)}</td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              disabled={isOnlineOrder}
                              title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : undefined}
                              value={item.discount_percent}
                              onChange={(e) => {
                                if (isOnlineOrder) return;
                                setBillItems((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, discount_percent: Number(e.target.value) } : x
                                  )
                                );
                              }}
                              className="w-14 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1 text-xs font-bold tabular-nums focus:border-[#3C9F89] focus:bg-white focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              disabled={isOnlineOrder}
                              title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : undefined}
                              value={item.additional_discount_percent}
                              onChange={(e) => {
                                if (isOnlineOrder) return;
                                setBillItems((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, additional_discount_percent: Number(e.target.value) } : x
                                  )
                                );
                              }}
                              className="w-14 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1 text-xs font-bold tabular-nums focus:border-[#3C9F89] focus:bg-white focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className="px-3 py-2.5 font-bold tabular-nums">{formatCurrency(item.unit_cost)}</td>
                          <td className="px-3 py-2.5 font-extrabold tabular-nums text-[#3C9F89]">{formatCurrency(net)}</td>
                          <td className="px-3 py-2.5">
                            <select
                              value={item.salesman_id}
                              onChange={(e) =>
                                setBillItems((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, salesman_id: e.target.value ? Number(e.target.value) : '' } : x
                                  )
                                )
                              }
                              className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1 text-[11px] font-semibold focus:border-[#3C9F89] focus:outline-none"
                            >
                              <option value="">None</option>
                              {salesmen.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}{s.employeeCode ? ` (${s.employeeCode})` : ''}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-2 py-2.5 text-center whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isOnlineOrder}
                              title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : 'Remove Product'}
                              aria-label="Remove Product"
                              onClick={() => !isOnlineOrder && setBillItems((prev) => prev.filter((_, i) => i !== idx))}
                              className="mx-auto inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-red-50/70 text-red-600 transition-colors hover:bg-red-100 hover:text-red-700 active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <RemixDeleteBinLine className="h-[18px] w-[18px]" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
                )}
              </table>
              {billItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <img
                    src="/empty-pos-cart.png"
                    alt="No Products Scanned Yet"
                    className="h-48 w-auto object-contain select-none"
                  />
                  <h3 className="mt-3 font-brand text-lg font-bold text-[#1F2937]">
                    No Products Scanned Yet!
                  </h3>
                  <p className="mt-1 text-xs font-medium text-[#6B7280]">
                    Scan a barcode or search a product above to start building this bill.
                  </p>
                </div>
              ) : !selectedSalesmanId ? (
                <div className="mt-auto flex shrink-0 items-end justify-start pt-3 pb-2 pl-4 sm:pl-6 md:pl-8">
                  <img
                    src={
                      billItems.length >= 3
                        ? '/pos-select-salesman-3.png'
                        : billItems.length === 2
                          ? '/pos-select-salesman-2.png'
                          : '/pos-select-salesman.png'
                    }
                    alt="Please select a salesman to continue billing"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className={`pos-peek-img w-auto object-contain object-bottom select-none ${
                      billItems.length >= 2
                        ? 'h-[135px] sm:h-[160px] md:h-[180px] max-w-[155px]'
                        : 'h-[95px] sm:h-[110px] md:h-[125px] max-w-[190px]'
                    }`}
                  />
                </div>
              ) : null}
            </div>
          </div>

          {/* Horizontal 7-Card Billing Summary Strip */}
          <div className="rounded-2xl border border-[#EBE3D2] bg-[#EBF7F4] p-2 shadow-2xs">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
              <div className="rounded-xl border border-[#EBE3D2] bg-white px-2.5 py-2 text-center shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280] truncate">Quantity</p>
                <p className="mt-0.5 text-sm font-extrabold tabular-nums text-[#1F2937]">{totalQty}</p>
              </div>
              <div className="rounded-xl border border-[#EBE3D2] bg-white px-2.5 py-2 text-center shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280] truncate">MRP</p>
                <p className="mt-0.5 text-sm font-extrabold tabular-nums text-[#1F2937]">{formatCurrency(mrpTotal)}</p>
              </div>
              <div className="rounded-xl border border-[#EBE3D2] bg-white px-2.5 py-2 text-center shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280] truncate">Tax Amount</p>
                <p className="mt-0.5 text-sm font-extrabold tabular-nums text-[#1F2937]">{formatCurrency(taxSum)}</p>
              </div>
              <div className="rounded-xl border border-[#EBE3D2] bg-white px-2 py-1.5 text-center shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280] truncate">Add Charges (+)</p>
                <input
                  type="number"
                  min={0}
                  disabled={isOnlineOrder}
                  title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : undefined}
                  value={additionalCharges}
                  onChange={(e) => !isOnlineOrder && setAdditionalCharges(Number(e.target.value))}
                  className="mt-0.5 w-full rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-1.5 py-0.5 text-center text-xs font-extrabold tabular-nums text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
              <div className="rounded-xl border border-[#EBE3D2] bg-white px-2.5 py-2 text-center shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280] truncate">Discount</p>
                <p className="mt-0.5 text-sm font-extrabold tabular-nums text-[#22C55E]">-{formatCurrency(totalDiscount)}</p>
              </div>
              <div className="rounded-xl border border-[#EBE3D2] bg-white px-2 py-1.5 text-center shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280] truncate">Flat Discount (%)</p>
                <input
                  type="number"
                  min={0}
                  disabled={isOnlineOrder}
                  title={isOnlineOrder ? ONLINE_EDIT_TOOLTIP : undefined}
                  value={flatDiscount}
                  onChange={(e) => !isOnlineOrder && setFlatDiscount(Number(e.target.value))}
                  className="mt-0.5 w-full rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-1.5 py-0.5 text-center text-xs font-extrabold tabular-nums text-[#1F2937] focus:border-[#3C9F89] focus:bg-white focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-center shadow-2xs">
                <div className="flex items-center justify-center gap-1">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280] truncate">Round Off</p>
                  <input
                    type="checkbox"
                    checked={autoRoundOff}
                    disabled={isOnlineOrder}
                    onChange={(e) => setAutoRoundOff(e.target.checked)}
                    title={autoRoundOff ? 'Round off enabled (uncheck to disable)' : 'Round off disabled (check to apply)'}
                    className="h-3 w-3 accent-[#3C9F89] cursor-pointer disabled:cursor-not-allowed"
                  />
                </div>
                <div className="relative mt-0.5">
                  <span className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#6B7280]">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    disabled={isOnlineOrder}
                    value={manualRoundOff !== '' ? manualRoundOff : String(autoRoundOff ? roundOff.toFixed(2) : '0.00')}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '' || /^-?\d*(\.\d{0,2})?$/.test(val)) {
                        setManualRoundOff(val);
                      }
                    }}
                    placeholder="0.00"
                    className={`w-full rounded-md border border-[#E5E7EB] bg-[#F9FAFB] pl-4 pr-1 py-0.5 text-center text-xs font-extrabold tabular-nums focus:border-[#3C9F89] focus:bg-white focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
                      roundOff > 0 ? 'text-[#3C9F89]' : roundOff < 0 ? 'text-rose-600' : 'text-[#1F2937]'
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Payment Actions Bar */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-2.5 shadow-sm space-y-2">
            <div className="flex items-center justify-between rounded-xl border border-[#3C9F89]/20 bg-[#EBF7F4] px-3.5 py-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#3C9F89]">Payable Total</span>
              <span className="text-lg font-extrabold tabular-nums text-[#3C9F89]">{formatCurrency(finalTotal)}</span>
            </div>

            {/* Row 1: 8 Primary Dark Green Payment Actions */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-8">
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'Pay Later (F11)'}
                onClick={() => openPayLaterModal()}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiTimeLine className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Pay Later (F11)</span>
              </button>
              <button
                type="button"
                disabled={isPaymentProcessing}
                onClick={() => setActiveModal('COUPON')}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiCoupon3Line className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Apply Coupon</span>
              </button>
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'Redeem Credit'}
                onClick={() => !isOnlineOrderMode && setActiveModal('REDEEM_CREDIT')}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiCoinLine className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Redeem Credit</span>
              </button>
              <button
                type="button"
                disabled={!isOnlineOrderMode || !isPaymentAllowed || isPaymentProcessing}
                title={!isOnlineOrderMode ? 'Load an Ecommerce online order to use Online Payment.' : paymentButtonTooltip}
                onClick={() => isOnlineOrderMode && performCheckout('ONLINE')}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiGlobalLine className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Online Payment</span>
              </button>
              <button
                type="button"
                disabled={isPaymentProcessing}
                onClick={() => performCheckout('HOLD', { hold: true })}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiPauseCircleLine className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Hold (F6)</span>
              </button>
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'UPI (F5)'}
                onClick={() => !isOnlineOrderMode && performCheckout('UPI')}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiQrCodeLine className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">UPI (F5)</span>
              </button>
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'Cash (F4)'}
                onClick={() => !isOnlineOrderMode && performCheckout('CASH')}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiMoneyRupeeCircleLine className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Cash (F4)</span>
              </button>
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'Card (F3)'}
                onClick={() => !isOnlineOrderMode && performCheckout('CARD')}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiBankCardLine className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Card (F3)</span>
              </button>
            </div>

            {/* Row 2: 2 Dark Green + 3 Prominent Pink Gradient Print Buttons */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-8">
              <button
                type="button"
                disabled={isPaymentProcessing}
                onClick={() => setActiveModal('VOUCHER')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiGiftLine className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Apply Voucher</span>
              </button>
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'Multiple (F12)'}
                onClick={() => {
                  if (!isOnlineOrderMode) {
                    setSplitCash(finalTotal);
                    setSplitUpi(0);
                    setSplitCard(0);
                    setActiveModal('MULTIPLE_PAYMENT');
                  }
                }}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3C9F89] to-[#3C9F89] px-2 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiWallet3Line className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Multiple (F12)</span>
              </button>
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'UPI & Print (F10)'}
                onClick={() => !isOnlineOrderMode && performCheckout('UPI', { print: true })}
                className="lg:col-span-2 flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] via-[#3C9F89] to-[#3C9F89] px-3 py-2 text-xs font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiPrinterFill className="h-4 w-4 shrink-0" />
                <span className="truncate">UPI &amp; Print (F10)</span>
              </button>
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'Card & Print (F9)'}
                onClick={() => !isOnlineOrderMode && performCheckout('CARD', { print: true })}
                className="lg:col-span-2 flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] via-[#3C9F89] to-[#3C9F89] px-3 py-2 text-xs font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiPrinterFill className="h-4 w-4 shrink-0" />
                <span className="truncate">Card &amp; Print (F9)</span>
              </button>
              <button
                type="button"
                disabled={isOnlineOrderMode || isPaymentProcessing}
                title={isOnlineOrderMode ? ONLINE_DISABLED_TOOLTIP : 'Cash & Print (F8)'}
                onClick={() => !isOnlineOrderMode && performCheckout('CASH', { print: true })}
                className="lg:col-span-2 flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] via-[#3C9F89] to-[#3C9F89] px-3 py-2 text-xs font-extrabold text-white shadow-sm transition-all hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RiPrinterFill className="h-4 w-4 shrink-0" />
                <span className="truncate">Cash &amp; Print (F8)</span>
              </button>
            </div>
          </div>
          </div>
        </div>

        {/* Right-Side POS Action Panel + Customer Details + Last Bill */}
        <div className="flex flex-col gap-2.5 lg:col-span-3 lg:min-h-0 lg:overflow-y-auto">
          {/* 13 Functional Action Buttons */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-2.5 shadow-sm shrink-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {[
                { label: 'Hold Bill', key: 'HOLD_BILL', icon: RiPauseCircleLine },
                { label: 'Orders', key: 'ORDERS', icon: RiShoppingBag3Line },
                { label: 'Add Payment', key: 'MULTIPLE_PAYMENT', icon: RiBankCardLine },
                { label: 'Cash Control', key: 'CASH_CONTROL', icon: RiWallet3Line },
                { label: 'Redeem Loyalty', key: 'REDEEM_LOYALTY', icon: RiCoinLine },
                { label: 'Credit Note', key: 'CREDIT_NOTE', icon: RiFileList3Line },
                { label: 'Receive Amount', key: 'RECEIVE_AMOUNT', icon: RiHandCoinLine },
                { label: 'Online Orders', key: 'ONLINE_ORDERS', icon: RiGlobalLine },
                { label: 'Stock Request', key: 'STOCK_REQUEST', icon: RiTruckLine },
                { label: 'Sale Return', key: 'SALE_RETURN', icon: RiArrowGoBackLine, primary: true },
                { label: 'Sale Exchange', key: 'SALES_EXCHANGE', icon: RiExchangeLine, primary: true },
                { label: 'Find Bill', key: 'FIND_BILL', icon: RiFileSearchLine },
                { label: 'Find Product', key: 'FIND_PRODUCT', icon: RiSearchEyeLine },
                { label: 'Cust. History', key: 'CUSTOMER_HISTORY', icon: RiFileList3Line },
              ].map((btn) => {
                const Icon = btn.icon;
                const restricted =
                  (isOnlineOrder && ['REDEEM_LOYALTY'].includes(btn.key)) ||
                  (isOnlineOrder && !isPaymentAllowed && ['MULTIPLE_PAYMENT', 'RECEIVE_AMOUNT'].includes(btn.key));
                const tip = restricted
                  ? btn.key === 'MULTIPLE_PAYMENT' || btn.key === 'RECEIVE_AMOUNT'
                    ? paymentButtonTooltip
                    : ONLINE_DISABLED_TOOLTIP
                  : btn.label;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    disabled={restricted}
                    title={tip}
                    onClick={() => {
                      if (restricted) return;
                      if (btn.key === 'HOLD_BILL') setHoldBillOpen(true);
                      else if (btn.key === 'MULTIPLE_PAYMENT') setAddPaymentOpen(true);
                      else if (btn.key === 'CASH_CONTROL') setCashControlOpen(true);
                      else if (btn.key === 'CREDIT_NOTE') setCreditNotesOpen(true);
                      else if (btn.key === 'RECEIVE_AMOUNT') setReceiveAmountOpen(true);
                      else if (btn.key === 'STOCK_REQUEST') setStockRequestOpen(true);
                      else if (btn.key === 'SALE_RETURN') setDirectReturnOpen(true);
                      else if (btn.key === 'SALES_EXCHANGE') setSaleExchangeOpen(true);
                      else if (btn.key === 'FIND_BILL') setFindBillOpen(true);
                      else if (btn.key === 'FIND_PRODUCT') setFindProductOpen(true);
                      else if (btn.key === 'CUSTOMER_HISTORY') setCustomerHistoryOpen(true);
                      else openActionModal(btn.key);
                    }}
                    className={
                      btn.primary
                        ? `flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border border-[#3C9F89] bg-[#3C9F89] px-1.5 py-2 text-center text-[10.5px] font-bold leading-tight text-white shadow-sm transition-all hover:bg-[#3C9F89] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/40 active:scale-[0.97] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            (btn.key === 'SALE_RETURN' && workspace === 'saleReturn') ||
                            (btn.key === 'SALES_EXCHANGE' && workspace === 'saleExchange')
                              ? 'ring-2 ring-[#3C9F89] ring-offset-1 bg-[#3C9F89]'
                              : ''
                          }`
                        : 'flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-1.5 py-2 text-center text-[10.5px] font-bold leading-tight text-[#1F2937] shadow-2xs transition-all hover:border-[#3C9F89]/60 hover:bg-[#EBF7F4] hover:text-[#3C9F89] focus:outline-none focus:ring-2 focus:ring-[#3C9F89]/25 active:scale-[0.97] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed'
                    }
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${btn.primary ? 'text-white' : 'text-[#3C9F89]'}`} />
                    <span className="line-clamp-2 break-words">{btn.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer Details Card */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 text-xs shadow-sm shrink-0">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2 mb-2">
              <div className="flex items-center gap-1.5">
                <RiUser3Line className="h-4 w-4 text-[#3C9F89]" />
                <span className="font-brand text-xs font-extrabold text-[#3C9F89]">Customer Details</span>
              </div>
              <span className="rounded-full border border-[#3C9F89]/25 bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-extrabold text-[#3C9F89]">
                {customer?.membership_tier || 'Walk-In'}
              </span>
            </div>
            <div className="divide-y divide-[#F8FAFC] text-[11px]">
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Mobile</span>
                <span className="font-bold text-right tabular-nums text-[#1F2937]">{customer?.mobile || '—'}</span>
              </div>
              {customer?.gstin && (
                <div className="flex items-center justify-between gap-2 py-1">
                  <span className="text-[#6B7280] font-medium">GSTIN</span>
                  <span className="font-bold text-right font-mono text-[#3C9F89] truncate">{customer.gstin}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Last Visited</span>
                <span className="font-bold text-right text-[#1F2937]">{customer?.last_visited || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Last Bill No.</span>
                <span className="font-bold text-right font-mono text-[#1F2937]">{customer?.last_bill_no || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Last Bill Amount</span>
                <span className="font-bold text-right tabular-nums text-[#1F2937]">{customer ? formatCurrency(customer.last_bill_amount) : '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Most Purchased</span>
                <span className="font-bold text-right truncate max-w-[140px] text-[#1F2937]">{customer?.most_purchased_item || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Payment Mode</span>
                <span className="font-bold text-right text-[#1F2937]">{customer?.preferred_payment_mode || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Due Payment</span>
                <span className="font-extrabold text-right tabular-nums text-[#DC2626]">{customer ? formatCurrency(customer.due_payment) : '₹0.00'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Total Purchase</span>
                <span className="font-bold text-right tabular-nums text-[#1F2937]">{customer ? formatCurrency(customer.total_purchase) : '₹0.00'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Loyalty Points</span>
                <span className="font-extrabold text-right tabular-nums text-[#3C9F89]">{customer?.loyalty_points ?? 0}</span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[#6B7280] font-medium">Credits</span>
                <span className="font-extrabold text-right tabular-nums text-[#3C9F89]">{customer ? formatCurrency(customer.credit_balance) : '₹0.00'}</span>
              </div>
            </div>
          </div>

          {/* Last Bill Information Card */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 text-xs shadow-sm space-y-2.5 shrink-0">
            <div className="flex items-center gap-1.5 border-b border-[#F1F5F9] pb-2">
              <RiBillLine className="h-4 w-4 text-[#3C9F89]" />
              <span className="font-brand text-xs font-extrabold text-[#3C9F89]">Last Bill Information</span>
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#6B7280]">Last Bill No.</span>
                <span className="font-mono font-extrabold text-[#1F2937] truncate">{lastBill?.invoice_no || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#6B7280]">Last Bill Amount</span>
                <span className="font-extrabold tabular-nums text-[#1F2937]">
                  {lastBill ? formatCurrency(lastBill.total_amount) : '₹0.00'}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!lastBill || lastBillBusy}
                onClick={handleLastBillPrint}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] px-2.5 py-2 text-[11px] font-extrabold text-[#1F2937] shadow-sm transition-all hover:bg-[#D97706] hover:text-white active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                title={lastBill ? `Print ${lastBill.invoice_no}` : 'No previous bill'}
              >
                <RiPrinterLine className="h-4 w-4 shrink-0" />
                <span className="truncate">{lastBillBusy ? 'Loading...' : 'Last Bill Print'}</span>
              </button>
              <button
                type="button"
                disabled={!lastBill}
                onClick={handleResendWhatsApp}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#22C55E] px-2.5 py-2 text-[11px] font-extrabold text-white shadow-sm transition-all hover:bg-[#16A34A] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                title={lastBill ? `Resend ${lastBill.invoice_no} on WhatsApp` : 'No previous bill'}
              >
                <RiWhatsappLine className="h-4 w-4 shrink-0" />
                <span className="truncate">Resend WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <OrderNotificationToast
        orders={orderAlerts.incomingOrders}
        audioBlocked={orderAlerts.audioBlocked}
        onDismiss={orderAlerts.dismissOrder}
        onEnableAudio={() => {
          void orderAlerts.testSound();
        }}
        onViewOrder={(order) => {
          if (order.id > 0) {
            void handleLoadOnlineOrder(order.id, order.orderNo);
          } else {
            setOnlineOrdersOpen(true);
          }
        }}
      />

      {/* Printable Thermal Receipt Preview Modal */}
      {completedInvoice && (
        <ThermalReceiptModal
          data={{
            invoice: completedInvoice.invoice,
            items: completedInvoice.items || [],
            branch:
              (branches.find((b: any) => String(b.id) === String(activeBranchId)) as any) ||
              (branches[0] as any) ||
              null,
            adjustments: {
              additionalCharges,
              flatDiscount,
              couponDiscount,
              redeemedCredits,
              redeemedLoyalty,
              voucherAmount,
              roundOff,
              refNo: refNo || undefined,
              customerMobile: customer?.mobile || customerMobile || undefined,
              customerGstin: completedInvoice.invoice?.customer_gstin || customer?.gstin || undefined,
              splitPayment:
                completedInvoice.invoice?.payment_mode === 'MULTIPLE'
                  ? { cash: splitCash, upi: splitUpi, card: splitCard }
                  : null,
            },
          }}
          onClose={() => setCompletedInvoice(null)}
        />
      )}

      {/* POS Order List Popup */}
      <PosOrderListModal
        isOpen={orderListOpen}
        onClose={() => setOrderListOpen(false)}
        defaultBranchId={null}
        refreshSignal={orderListRefresh}
      />

      {/* Branch-Isolated POS Online Orders Popup */}
      <PosOnlineOrdersModal
        isOpen={onlineOrdersOpen}
        onClose={() => setOnlineOrdersOpen(false)}
        branchId={activeBranchId || null}
        branchName={(branches.find((b: any) => String(b.id) === String(activeBranchId)) as any)?.name}
        onLoadOrder={handleLoadOnlineOrder}
      />

      {/* Action Modals */}
      {activeModal && activeModal !== 'MULTIPLE_PAYMENT' && activeModal !== 'VOUCHER' && activeModal !== 'REDEEM_LOYALTY' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 no-print">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#242424]">{activeModal.replace(/_/g, ' ')}</h3>
              <button type="button" onClick={() => setActiveModal(null)} className="rounded-lg p-1 hover:bg-[#F8F8F8]"><RiCloseLine className="h-5 w-5" /></button>
            </div>

            {activeModal === 'SHORTCUTS' && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  ['F3', 'Card Payment'], ['F4', 'Cash Payment'], ['F5', 'UPI Payment'], ['F6', 'Hold Bill'],
                  ['F8', 'Cash & Print'], ['F9', 'Card & Print'], ['F10', 'UPI & Print'], ['F11', 'Pay Later'], ['F12', 'Multiple Payment'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between rounded-xl bg-[#F8F8F8] px-3 py-2">
                    <span className="font-extrabold text-[#3C9F89]">{k}</span>
                    <span className="font-semibold">{v}</span>
                  </div>
                ))}
              </div>
            )}

            {activeModal === 'COUPON' && (
              <div className="space-y-3">
                <input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="Enter coupon (e.g. HOPKID10)" className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-bold uppercase" />
                <button type="button" onClick={applyCouponCode} className="w-full rounded-xl bg-[#3C9F89] py-2 text-xs font-extrabold text-white">Apply Coupon</button>
              </div>
            )}

            {activeModal === 'VOUCHER' && (
              <div className="space-y-3">
                <input value={voucherCode} onChange={(e) => setVoucherCode(e.target.value)} placeholder="Enter voucher code (e.g. HKGIFT500)" className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-bold uppercase" />
                <button type="button" onClick={applyVoucherCode} className="w-full rounded-xl bg-[#3C9F89] py-2 text-xs font-extrabold text-white">Apply Gift Voucher</button>
              </div>
            )}

            {activeModal === 'REDEEM_LOYALTY' && (
              <div className="space-y-3 text-xs">
                <p>Available Loyalty Points: <strong>{customer?.loyalty_points || 0}</strong></p>
                <input type="number" max={customer?.loyalty_points || 0} value={redeemedLoyalty} onChange={(e) => setRedeemedLoyalty(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 font-bold" />
                <button type="button" onClick={() => setActiveModal(null)} className="w-full rounded-xl bg-[#3C9F89] py-2 font-extrabold text-white">Apply Points</button>
              </div>
            )}

            {activeModal === 'REDEEM_CREDIT' && (
              <div className="space-y-3 text-xs">
                <p>Available Customer Credits: <strong>{formatCurrency(customer?.credit_balance || 0)}</strong></p>
                <input type="number" max={customer?.credit_balance || 0} value={redeemedCredits} onChange={(e) => setRedeemedCredits(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 font-bold" />
                <button type="button" onClick={() => setActiveModal(null)} className="w-full rounded-xl bg-[#3C9F89] py-2 font-extrabold text-white">Apply Credits</button>
              </div>
            )}

            {activeModal === 'MULTIPLE_PAYMENT' && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">Final Total: <span className="text-[#3C9F89]">{formatCurrency(finalTotal)}</span></p>
                <div><label className="block font-bold mb-1">Cash</label><input type="number" value={splitCash} onChange={(e) => setSplitCash(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold" /></div>
                <div><label className="block font-bold mb-1">UPI</label><input type="number" value={splitUpi} onChange={(e) => setSplitUpi(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold" /></div>
                <div><label className="block font-bold mb-1">Card</label><input type="number" value={splitCard} onChange={(e) => setSplitCard(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold" /></div>
                <button
                  type="button"
                  onClick={() => {
                    const payments = [
                      ...(splitCash > 0 ? [{ payment_mode: 'CASH', amount: splitCash }] : []),
                      ...(splitUpi > 0 ? [{ payment_mode: 'UPI', amount: splitUpi }] : []),
                      ...(splitCard > 0 ? [{ payment_mode: 'CARD', amount: splitCard }] : []),
                    ];
                    setActiveModal(null);
                    performCheckout('MULTIPLE', { payments });
                  }}
                  className="w-full rounded-xl bg-[#3C9F89] py-2.5 font-extrabold text-white"
                >
                  Confirm Split Payment
                </button>
              </div>
            )}

            {activeModal === 'CASH_CONTROL' && (
              <form onSubmit={submitCashControl} className="space-y-3 text-xs">
                <select value={cashType} onChange={(e) => setCashType(e.target.value as any)} className="w-full rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold">
                  <option value="CASH_IN">Cash In (Add Drawer Cash)</option>
                  <option value="CASH_OUT">Cash Out (Petty Cash / Drop)</option>
                </select>
                <input type="number" min={1} value={cashAmount} onChange={(e) => setCashAmount(Number(e.target.value))} placeholder="Amount" className="w-full rounded-xl border border-[#EBEBEB] px-3 py-2 font-bold" />
                <input value={cashNotes} onChange={(e) => setCashNotes(e.target.value)} placeholder="Remarks..." className="w-full rounded-xl border border-[#EBEBEB] px-3 py-2" />
                <button type="submit" className="w-full rounded-xl bg-[#3C9F89] py-2 font-extrabold text-white">Save Cash Entry</button>
              </form>
            )}

            {activeModal === 'HOLD_BILL' && (
              <div className="space-y-2 text-xs">
                {modalData.map((h: any) => (
                  <div key={h.id} className="flex items-center justify-between rounded-xl border border-[#EBEBEB] p-3">
                    <div>
                      <p className="font-extrabold text-[#3C9F89]">{h.invoice_no}</p>
                      <p className="text-[#545454]">{h.customer_name} · {formatCurrency(h.total_amount)}</p>
                    </div>
                    <button type="button" onClick={() => resumeHeldBill(h.id)} className="rounded-lg bg-[#3C9F89] px-3 py-1.5 font-bold text-white">Resume</button>
                  </div>
                ))}
                {modalData.length === 0 && <p className="text-center py-4 text-[#545454]">No held bills.</p>}
              </div>
            )}

            {activeModal === 'FIND_PRODUCT' && (
              <div className="space-y-2 text-xs">
                {modalData.map((v: any) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => { addVariantToBill(v); setActiveModal(null); }}
                    className="flex w-full items-center justify-between rounded-xl border border-[#EBEBEB] p-2.5 text-left hover:bg-[#EBF7F4]"
                  >
                    <div>
                      <p className="font-extrabold">{v.product_name}</p>
                      <p className="text-[#545454]">{v.item_code} · Stock: {v.stock_qty}</p>
                    </div>
                    <span className="font-extrabold text-[#3C9F89]">{formatCurrency(v.selling_price)}</span>
                  </button>
                ))}
              </div>
            )}

            {(activeModal === 'ONLINE_ORDERS' || activeModal === 'CREDIT_NOTE') && (
              <div className="space-y-2 text-xs">
                {modalData.map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl border border-[#EBEBEB] p-2.5">
                    <span className="font-bold">{r.order_no || r.credit_note_no}</span>
                    <span className="font-extrabold text-[#3C9F89]">{formatCurrency(r.total_amount ?? r.balance_amount)}</span>
                  </div>
                ))}
                {modalData.length === 0 && <p className="text-center py-4 text-[#545454]">No records found.</p>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Close Register Popup */}
      <CloseRegisterModal
        isOpen={closeRegisterOpen}
        registerId={activeRegister?.id ?? null}
        onCancel={() => setCloseRegisterOpen(false)}
        onClosed={() => {
          setCloseRegisterOpen(false);
          setPayLaterOpen(false);
          setHoldBillOpen(false);
          setAddPaymentOpen(false);
          setCashControlOpen(false);
          setCreditNotesOpen(false);
          setReceiveAmountOpen(false);
          setStockRequestOpen(false);
          setFindBillOpen(false);
          setFindProductOpen(false);
          setCustomerHistoryOpen(false);
          setDirectReturnOpen(false);
          setSaleExchangeOpen(false);
          setWorkspace('billing');
          resetBill();
          setActiveRegister(null);
          showToast('Register closed. Active POS session has been reset.');
          navigate('/pos/orders');
        }}
      />

      {/* Add Customer Popup (auto-opened only on confirmed no-match mobile lookup) */}
      {addCustomerOpen && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/50 p-4 no-print">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#EBEBEB] bg-white p-5 sm:p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between border-b border-[#EBEBEB] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#242424]">Add New Customer</h2>
                <p className="mt-0.5 text-xs font-semibold text-[#545454]">
                  No customer found for this mobile number. Save to continue billing.
                </p>
              </div>
              <button
                type="button"
                disabled={addCustomerSaving}
                onClick={() => setAddCustomerOpen(false)}
                className="rounded-lg p-1 text-[#545454] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                title="Close"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submitAddCustomer} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-extrabold text-[#242424]">
                    Customer Name <span className="text-[#DB1215]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={newCustomerName}
                    onChange={(e) => {
                      setNewCustomerName(e.target.value);
                      if (addCustomerError) setAddCustomerError(null);
                    }}
                    placeholder="Enter full customer name"
                    className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-extrabold text-[#242424]">
                    Mobile Number <span className="text-[#DB1215]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={15}
                    value={newCustomerMobile}
                    onChange={(e) => {
                      setNewCustomerMobile(e.target.value);
                      if (addCustomerError) setAddCustomerError(null);
                    }}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2 text-xs font-bold tabular-nums text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#545454]">
                    Email <span className="font-normal text-[#9CA3AF]">(Optional)</span>
                  </label>
                  <input
                    type="email"
                    value={newCustomerEmail}
                    onChange={(e) => {
                      setNewCustomerEmail(e.target.value);
                      if (addCustomerError) setAddCustomerError(null);
                    }}
                    placeholder="customer@example.com"
                    className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#545454]">
                    Customer Type
                  </label>
                  <select
                    value={newCustomerType}
                    onChange={(e) => setNewCustomerType(e.target.value)}
                    className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                  >
                    <option value="Silver">Silver</option>
                    <option value="Gold">Gold</option>
                    <option value="Platinum">Platinum</option>
                    <option value="Regular">Regular</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#545454]">
                    GST Number <span className="font-normal text-[#9CA3AF]">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={newCustomerGstin}
                    onChange={(e) => {
                      setNewCustomerGstin(e.target.value.toUpperCase());
                      if (addCustomerError) setAddCustomerError(null);
                    }}
                    placeholder="e.g. 27ABCDE1234F1Z5"
                    className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2 text-xs font-semibold uppercase text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#545454]">
                    Date of Birth <span className="font-normal text-[#9CA3AF]">(Optional)</span>
                  </label>
                  <input
                    type="date"
                    value={newCustomerDob}
                    onChange={(e) => setNewCustomerDob(e.target.value)}
                    className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#545454]">
                  Address <span className="font-normal text-[#9CA3AF]">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={newCustomerAddress}
                  onChange={(e) => setNewCustomerAddress(e.target.value)}
                  placeholder="Enter customer address..."
                  className="w-full resize-none rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>

              {addCustomerError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {addCustomerError}
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  disabled={addCustomerSaving}
                  onClick={() => setAddCustomerOpen(false)}
                  className="min-h-[42px] rounded-xl border border-[#EBEBEB] px-4 py-2 font-bold text-[#545454] hover:bg-[#F8F8F8] disabled:opacity-40 sm:min-h-[38px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addCustomerSaving}
                  className="min-h-[42px] rounded-xl bg-[#3C9F89] px-5 py-2 font-extrabold text-white hover:bg-[#278B77] disabled:opacity-60 sm:min-h-[38px] cursor-pointer"
                >
                  {addCustomerSaving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Automatic Opening Cash Popup */}
      {openingCashModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 no-print">
          <div className="w-full max-w-md rounded-2xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between border-b border-[#EBEBEB] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#242424]">Opening Cash</h2>
                <p className="mt-0.5 text-xs font-semibold text-[#545454]">
                  Enter opening drawer cash to start a new POS session
                </p>
              </div>
              <button
                type="button"
                disabled={openingCashSaving}
                onClick={() => setOpeningCashModalOpen(false)}
                className="rounded-lg p-1 text-[#545454] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                title="Cancel"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submitOpeningCash} className="space-y-4 text-xs">
              <div>
                <label className="mb-1.5 block font-extrabold text-[#242424]">
                  Opening Cash Amount (₹) <span className="text-[#DB1215]">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  autoFocus
                  value={openingCashInput}
                  onChange={(e) => {
                    setOpeningCashInput(e.target.value);
                    if (openingCashError) setOpeningCashError(null);
                  }}
                  placeholder="Enter opening cash amount (e.g. 2000)"
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2.5 text-sm font-extrabold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-bold text-[#545454]">
                  Remarks <span className="font-normal text-[#9CA3AF]">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={openingCashRemarks}
                  onChange={(e) => setOpeningCashRemarks(e.target.value)}
                  placeholder="Add notes for this cash session..."
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3.5 py-2 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
                />
              </div>

              {openingCashError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {openingCashError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={openingCashSaving}
                  onClick={() => setOpeningCashModalOpen(false)}
                  className="rounded-xl border border-[#EBEBEB] px-4 py-2 font-bold text-[#545454] hover:bg-[#F8F8F8] disabled:opacity-40 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={openingCashSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#3C9F89] px-5 py-2 font-extrabold text-white hover:bg-[#3C9F89] disabled:opacity-60 cursor-pointer"
                >
                  {openingCashSaving ? 'Saving...' : 'Save Opening Cash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <DirectProductReturnModal
        open={directReturnOpen}
        onClose={() => setDirectReturnOpen(false)}
      />

      {saleExchangeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-3 lg:p-4 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Sale Exchange"
          onClick={() => setSaleExchangeOpen(false)}
        >
          <div
            className="flex flex-col w-full h-[100dvh] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:pt-0 sm:pb-0 sm:w-[90vw] sm:max-w-[1280px] sm:h-[88dvh] bg-white sm:rounded-2xl shadow-2xl overflow-hidden border-0 sm:border sm:border-[#E5E7EB]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex-1 min-h-0 min-w-0 overflow-hidden p-2.5 sm:p-3 lg:p-4">
              <SalesExchangesPage embedded onBackToBilling={() => setSaleExchangeOpen(false)} />
            </div>
          </div>
        </div>
      )}
      <PosHoldBillModal
        open={holdBillOpen}
        onClose={() => setHoldBillOpen(false)}
        onResumeBill={(detail) => {
          const inv = detail?.invoice || detail;
          if (inv?.customer_id || inv?.customer_name) {
            setCustomer({
              id: inv.customer_id || null,
              name: inv.customer_name || 'Walk-in Customer',
              mobile: inv.customer_mobile || '',
            });
          }
          if (inv?.customer_name) setCustomerMobile(inv.customer_name);
          else if (inv?.customer_mobile) setCustomerMobile(inv.customer_mobile);
        }}
        onToast={showToast}
      />
      <PosAddPaymentModal
        open={addPaymentOpen}
        onClose={() => setAddPaymentOpen(false)}
        branchId={activeBranchId}
        activeRegisterId={activeRegister?.id ?? null}
        onToast={showToast}
      />
      <PosCashControlModal
        open={cashControlOpen}
        onClose={() => setCashControlOpen(false)}
        activeRegister={activeRegister}
        branchId={activeBranchId}
        onToast={showToast}
      />
      <PosCreditNotesModal
        open={creditNotesOpen}
        onClose={() => setCreditNotesOpen(false)}
        onToast={showToast}
      />
      <PosReceiveAmountModal
        open={receiveAmountOpen}
        onClose={() => setReceiveAmountOpen(false)}
        onToast={showToast}
      />
      <PosStockRequestModal
        open={stockRequestOpen}
        onClose={() => setStockRequestOpen(false)}
        branchId={activeBranchId}
        onToast={showToast}
      />
      <PosFindBillModal
        open={findBillOpen}
        onClose={() => setFindBillOpen(false)}
        onPrintInvoice={(id) => void posApi.invoicePdf(id)}
        onToast={showToast}
      />
      <PosFindProductModal
        open={findProductOpen}
        onClose={() => setFindProductOpen(false)}
        onToast={showToast}
      />
      <PosMultiplePaymentModal
        open={activeModal === 'MULTIPLE_PAYMENT'}
        onClose={() => setActiveModal(null)}
        totalPayable={finalTotal}
        initialCash={splitCash}
        initialUpi={splitUpi}
        initialCard={splitCard}
        onApply={(payments, totals) => {
          setSplitCash(totals.cash);
          setSplitUpi(totals.upi);
          setSplitCard(totals.card);
          setActiveModal(null);
          performCheckout('MULTIPLE', { payments });
        }}
      />
      <PosGiftVoucherModal
        open={activeModal === 'VOUCHER'}
        onClose={() => setActiveModal(null)}
        billAmountBeforeVoucher={finalTotal + voucherAmount}
        initialCode={voucherCode}
        initialAmount={voucherAmount}
        onApply={(code, amount) => {
          setVoucherCode(code);
          setVoucherAmount(amount);
          if (code && amount > 0) showToast(`Voucher ${code} applied (-${formatCurrency(amount)})`);
        }}
      />
      <PosRedeemLoyaltyModal
        open={activeModal === 'REDEEM_LOYALTY'}
        onClose={() => setActiveModal(null)}
        customer={customer}
        billAmountBeforeLoyalty={finalTotal + redeemedLoyalty}
        initialRedeemedPoints={redeemedLoyalty}
        onSave={(points, discount) => {
          setRedeemedLoyalty(discount);
          showToast(points > 0 ? `Redeemed ${points} loyalty points (-${formatCurrency(discount)})` : 'Loyalty redemption cleared.');
        }}
      />
      <PosPayLaterModal
        open={payLaterOpen}
        onClose={() => !submitting && setPayLaterOpen(false)}
        billAmount={finalTotal}
        initialCustomer={customer}
        initialMobile={customer?.mobile || customerMobile}
        submitting={submitting}
        onAddNewCustomer={(prefill) => {
          setNewCustomerName(prefill.name || '');
          setNewCustomerMobile(prefill.mobile || '');
          setAddCustomerError(null);
          setAddCustomerOpen(true);
        }}
        onConfirm={handlePayLaterConfirm}
      />
      <PosCustomerHistoryModal
        open={customerHistoryOpen}
        onClose={() => setCustomerHistoryOpen(false)}
        onPrintInvoice={(id) => void posApi.invoicePdf(id)}
        onToast={showToast}
      />

      {/* Full-width bottom decorative strip matching the POS header */}
      <footer
        aria-hidden="true"
        className="w-full shrink-0 h-2.5 sm:h-3 lg:h-3.5 bg-gradient-to-r from-[#3C9F89] via-[#3C9F89] to-[#3C9F89] no-print"
      />
    </div>
  );
};
