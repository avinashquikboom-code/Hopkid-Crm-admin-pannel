import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { type ColumnDef } from '@tanstack/react-table';
import {
  RiBankCardLine,
  RiCoinLine,
  RiEditLine,
  RiExchangeLine,
  RiFileList3Line,
  RiMailLine,
  RiMapPinLine,
  RiPhoneLine,
  RiRefreshLine,
  RiStarLine,
  RiWallet3Line,
} from '@remixicon/react';
import { contactsApi } from '@/features/contacts/api';
import { posApi } from '@/features/pos/api';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';

type TabKey =
  | 'INVOICE'
  | 'CREDIT_NOTE'
  | 'EXCHANGE'
  | 'LOYALTY'
  | 'CREDITS'
  | 'PAYMENT';

function fmtDate(val: unknown): string {
  if (!val) return '—';
  const s = String(val);
  return s.length >= 10 ? s.slice(0, 10) : s;
}

export const CustomerDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canEdit = hasPermission('contacts', 'canEdit');

  const customerId = Number(id);
  const validId = Number.isInteger(customerId) && customerId > 0;

  const [tab, setTab] = useState<TabKey>('INVOICE');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<number | null>(null);
  const downloadingRef = useRef(false);

  const [customer, setCustomer] = useState<Record<string, any> | null>(null);
  const [accountSummary, setAccountSummary] = useState({
    opening_loyalty_points: 0,
    current_loyalty_points: 0,
    opening_credit_points: 0,
    current_credit_points: 0,
  });
  const [invoices, setInvoices] = useState<Array<Record<string, any>>>([]);
  const [creditNotes, setCreditNotes] = useState<Array<Record<string, any>>>([]);
  const [exchanges, setExchanges] = useState<Array<Record<string, any>>>([]);
  const [loyaltyTransactions, setLoyaltyTransactions] = useState<Array<Record<string, any>>>([]);
  const [creditsHistory, setCreditsHistory] = useState<Array<Record<string, any>>>([]);
  const [payments, setPayments] = useState<Array<Record<string, any>>>([]);

  const seqRef = useRef(0);

  const load = useCallback(async () => {
    if (!validId) {
      setCustomer(null);
      setError('Invalid customer ID.');
      setLoading(false);
      return;
    }
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    // Clear previous customer state immediately so stale data is never shown.
    setCustomer(null);
    setInvoices([]);
    setCreditNotes([]);
    setExchanges([]);
    setLoyaltyTransactions([]);
    setCreditsHistory([]);
    setPayments([]);
    try {
      const res = await contactsApi.customerDetails(customerId);
      if (seq !== seqRef.current) return;
      setCustomer(res.item || null);
      setAccountSummary(
        res.accountSummary || {
          opening_loyalty_points: 0,
          current_loyalty_points: 0,
          opening_credit_points: 0,
          current_credit_points: 0,
        },
      );
      setInvoices(Array.isArray(res.invoices) ? res.invoices : []);
      setCreditNotes(Array.isArray(res.creditNotes) ? res.creditNotes : []);
      setExchanges(Array.isArray(res.exchanges) ? res.exchanges : []);
      setLoyaltyTransactions(Array.isArray(res.loyaltyTransactions) ? res.loyaltyTransactions : []);
      setCreditsHistory(Array.isArray(res.creditsHistory) ? res.creditsHistory : []);
      setPayments(Array.isArray(res.payments) ? res.payments : []);
    } catch (err: any) {
      if (seq !== seqRef.current) return;
      setError(err?.message || 'Unable to load customer details.');
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [customerId, validId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleOpenInvoice = useCallback(
    async (invoiceId: number, invoiceNo?: string) => {
      if (!invoiceId || downloadingRef.current) return;
      downloadingRef.current = true;
      setDownloadingInvoiceId(invoiceId);
      try {
        const blob = await posApi.invoicePdf(invoiceId);
        const safeNo = String(invoiceNo || `INV-${invoiceId}`).replace(/[^\w-]+/g, '_');
        const filename = `Invoice_${safeNo}.pdf`;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Downloaded ${filename}`);
      } catch (err: any) {
        showToast(err?.message || 'Failed to download invoice PDF.', 'error');
      } finally {
        downloadingRef.current = false;
        setDownloadingInvoiceId(null);
      }
    },
    [showToast],
  );

  const invoiceColumns = useMemo<ColumnDef<Record<string, any>>[]>(
    () => [
      {
        accessorKey: 'branch_name',
        header: 'Branch',
        size: 18,
        meta: { align: 'center' },
        cell: ({ row }) => <span className="block truncate text-center font-medium text-[#374151]">{row.original.branch_name || '—'}</span>,
      },
      {
        accessorKey: 'invoice_no',
        header: 'Invoice No.',
        size: 17,
        meta: { align: 'center' },
        cell: ({ row }) => {
          const invId = Number(row.original.id);
          const invNo = row.original.invoice_no || `#${invId}`;
          const isDownloading = downloadingInvoiceId === invId;
          return (
            <button
              type="button"
              disabled={downloadingInvoiceId !== null}
              onClick={() => void handleOpenInvoice(invId, row.original.invoice_no)}
              className="mx-auto inline-flex max-w-full items-center gap-1.5 truncate font-mono font-extrabold text-[#3C9F89] hover:text-[#278B77] hover:underline disabled:opacity-50 disabled:cursor-wait cursor-pointer"
              title={`Download Invoice PDF (${invNo})`}
            >
              {isDownloading && <RiRefreshLine className="h-3.5 w-3.5 shrink-0 animate-spin" />}
              <span className="truncate">{isDownloading ? 'Downloading...' : invNo}</span>
            </button>
          );
        },
      },
      {
        accessorKey: 'invoice_date',
        header: 'Date',
        size: 12,
        meta: { align: 'center' },
        cell: ({ row }) => <span className="tabular-nums text-[#374151]">{fmtDate(row.original.invoice_date || row.original.createdAt)}</span>,
      },
      {
        accessorKey: 'total_amount',
        header: 'Total Amount',
        size: 13,
        meta: { align: 'center' },
        cell: ({ row }) => (
          <span className="font-extrabold tabular-nums text-[#1F2937]">
            {formatCurrency(row.original.total_amount ?? 0)}
          </span>
        ),
      },
      {
        accessorKey: 'paid_amount',
        header: 'Paid Amount',
        size: 13,
        meta: { align: 'center' },
        cell: ({ row }) => (
          <span className="font-bold tabular-nums text-[#3C9F89]">
            {formatCurrency(row.original.paid_amount ?? 0)}
          </span>
        ),
      },
      {
        accessorKey: 'due_amount',
        header: 'Due Amount',
        size: 13,
        meta: { align: 'center' },
        cell: ({ row }) => {
          const due = Number(row.original.due_amount ?? 0);
          return (
            <span className={`font-bold tabular-nums ${due > 0 ? 'text-rose-600' : 'text-[#6B7280]'}`}>
              {formatCurrency(due)}
            </span>
          );
        },
      },
      {
        accessorKey: 'created_by_name',
        header: 'Created By',
        size: 14,
        meta: { align: 'center' },
        cell: ({ row }) => <span className="block truncate text-center text-[#4B5563]">{row.original.created_by_name || '—'}</span>,
      },
    ],
    [handleOpenInvoice, downloadingInvoiceId],
  );

  const creditNoteColumns = useMemo<ColumnDef<Record<string, any>>[]>(
    () => [
      { accessorKey: 'credit_note_no', header: 'Credit Note No.', size: 18, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center font-mono font-bold text-[#3C9F89]">{row.original.credit_note_no}</span> },
      { accessorKey: 'date', header: 'Date', size: 13, meta: { align: 'center' }, cell: ({ row }) => <span className="tabular-nums">{fmtDate(row.original.date)}</span> },
      { accessorKey: 'reference_no', header: 'Reference', size: 17, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center font-mono text-[#4B5563]">{row.original.reference_no || '—'}</span> },
      { accessorKey: 'amount', header: 'Amount', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="font-extrabold tabular-nums">{formatCurrency(row.original.amount ?? 0)}</span> },
      { accessorKey: 'status', header: 'Status', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="inline-block rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-bold text-[#3C9F89]">{row.original.status}</span> },
      { accessorKey: 'remarks', header: 'Remarks', size: 24, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center text-[#4B5563]" title={row.original.remarks || ''}>{row.original.remarks || '—'}</span> },
    ],
    [],
  );

  const exchangeColumns = useMemo<ColumnDef<Record<string, any>>[]>(
    () => [
      { accessorKey: 'code', header: 'Exchange No.', size: 16, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center font-mono font-bold text-[#3C9F89]">{row.original.code}</span> },
      { accessorKey: 'date', header: 'Date', size: 12, meta: { align: 'center' }, cell: ({ row }) => <span className="tabular-nums">{fmtDate(row.original.date)}</span> },
      { accessorKey: 'old_invoice_no', header: 'Old Invoice', size: 16, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center font-mono text-[#4B5563]">{row.original.old_invoice_no || '—'}</span> },
      { accessorKey: 'return_total', header: 'Return Total', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.return_total ?? 0)}</span> },
      { accessorKey: 'new_total', header: 'New Total', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.new_total ?? 0)}</span> },
      { accessorKey: 'payable_amount', header: 'Payable', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="font-extrabold tabular-nums text-[#057A70]">{formatCurrency(row.original.payable_amount ?? 0)}</span> },
      { accessorKey: 'status', header: 'Status', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="inline-block rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-bold text-[#3C9F89]">{row.original.status}</span> },
    ],
    [],
  );

  const loyaltyColumns = useMemo<ColumnDef<Record<string, any>>[]>(
    () => [
      { accessorKey: 'createdAt', header: 'Date', size: 13, meta: { align: 'center' }, cell: ({ row }) => <span className="tabular-nums">{fmtDate(row.original.createdAt)}</span> },
      { accessorKey: 'type', header: 'Type', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="inline-block rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[10px] font-bold text-[#374151]">{row.original.type}</span> },
      {
        accessorKey: 'points',
        header: 'Points',
        size: 12,
        meta: { align: 'center' },
        cell: ({ row }) => {
          const pts = Number(row.original.points ?? 0);
          return <span className={`font-extrabold tabular-nums ${pts >= 0 ? 'text-[#3C9F89]' : 'text-rose-600'}`}>{pts >= 0 ? `+${pts}` : pts}</span>;
        },
      },
      { accessorKey: 'balance_after', header: 'Balance After', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="font-bold tabular-nums">{Number(row.original.balance_after ?? 0)}</span> },
      { accessorKey: 'reference_id', header: 'Reference', size: 18, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center font-mono text-[#4B5563]" title={row.original.reference_id || ''}>{row.original.reference_id || '—'}</span> },
      { accessorKey: 'description', header: 'Description', size: 29, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center text-[#4B5563]" title={row.original.description || ''}>{row.original.description || '—'}</span> },
    ],
    [],
  );

  const creditsColumns = useMemo<ColumnDef<Record<string, any>>[]>(
    () => [
      { accessorKey: 'date', header: 'Date', size: 13, meta: { align: 'center' }, cell: ({ row }) => <span className="tabular-nums">{fmtDate(row.original.date)}</span> },
      { accessorKey: 'code', header: 'Reference', size: 18, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center font-mono font-bold text-[#3C9F89]" title={row.original.code || ''}>{row.original.code}</span> },
      { accessorKey: 'type', header: 'Type', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="inline-block rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[10px] font-bold text-[#374151]">{row.original.type}</span> },
      { accessorKey: 'amount', header: 'Amount', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="font-extrabold tabular-nums">{formatCurrency(row.original.amount ?? 0)}</span> },
      { accessorKey: 'balance_after', header: 'Balance After', size: 15, meta: { align: 'center' }, cell: ({ row }) => <span className="tabular-nums">{row.original.balance_after !== null ? formatCurrency(row.original.balance_after) : '—'}</span> },
      { accessorKey: 'description', header: 'Description', size: 26, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center text-[#4B5563]" title={row.original.description || ''}>{row.original.description || '—'}</span> },
    ],
    [],
  );

  const paymentColumns = useMemo<ColumnDef<Record<string, any>>[]>(
    () => [
      { accessorKey: 'payment_no', header: 'Payment No.', size: 17, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center font-mono font-bold text-[#3C9F89]">{row.original.payment_no}</span> },
      { accessorKey: 'payment_date', header: 'Date', size: 13, meta: { align: 'center' }, cell: ({ row }) => <span className="tabular-nums">{fmtDate(row.original.payment_date || row.original.createdAt)}</span> },
      { accessorKey: 'reference_no', header: 'Invoice / Ref', size: 18, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center font-mono text-[#4B5563]" title={row.original.reference_no || ''}>{row.original.reference_no || '—'}</span> },
      { accessorKey: 'payment_mode', header: 'Mode', size: 13, meta: { align: 'center' }, cell: ({ row }) => <span className="inline-block rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[10px] font-bold text-[#3C9F89]">{row.original.payment_mode}</span> },
      { accessorKey: 'amount', header: 'Amount', size: 14, meta: { align: 'center' }, cell: ({ row }) => <span className="font-extrabold tabular-nums text-[#057A70]">{formatCurrency(row.original.amount ?? 0)}</span> },
      { accessorKey: 'notes', header: 'Notes', size: 25, meta: { align: 'center' }, cell: ({ row }) => <span className="block truncate text-center text-[#4B5563]" title={row.original.notes || ''}>{row.original.notes || '—'}</span> },
    ],
    [],
  );

  const tabs: Array<{ key: TabKey; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'INVOICE', label: 'Invoice', count: invoices.length, icon: RiFileList3Line },
    { key: 'CREDIT_NOTE', label: 'Credit Note', count: creditNotes.length, icon: RiWallet3Line },
    { key: 'EXCHANGE', label: 'Exchange', count: exchanges.length, icon: RiExchangeLine },
    { key: 'LOYALTY', label: 'Loyalty Points', count: loyaltyTransactions.length, icon: RiStarLine },
    { key: 'CREDITS', label: 'Credits History', count: creditsHistory.length, icon: RiCoinLine },
    { key: 'PAYMENT', label: 'Receive Payment', count: payments.length, icon: RiBankCardLine },
  ];

  const isActive = Number(customer?.active ?? 1) === 1;

  return (
    <div className="space-y-4">
      {/* Page Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-extrabold text-[#3C9F89]">Customer Details</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
          >
            <RiRefreshLine className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {canEdit && customer && (
            <button
              type="button"
              onClick={() => navigate(`/contacts/customers/${customer.id}/edit`)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#278B77] cursor-pointer"
            >
              <RiEditLine className="h-4 w-4" />
              Edit Customer
            </button>
          )}
        </div>
      </div>

      {/* Loading / Error State */}
      {loading && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center text-xs font-semibold text-[#6B7280]">
          Loading customer details...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
          <p className="text-sm font-bold text-rose-700">{error}</p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#278B77] cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => navigate('/contacts/customers')}
              className="rounded-xl border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
            >
              Back to Customer List
            </button>
          </div>
        </div>
      )}

      {!loading && !error && customer && (
        <>
          {/* A. Customer Information Card */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold uppercase text-[#1F2937]">
                    {customer.name}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold border ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-gray-100 text-gray-600 border-gray-200'
                    }`}
                  >
                    {isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                  Customer ID: #{customer.id} · Membership: <strong className="text-[#3C9F89]">{customer.membership_tier || 'Regular'}</strong>
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-semibold text-[#6B7280]">Total Purchase</p>
                <p className="text-lg font-extrabold tabular-nums text-[#3C9F89]">
                  {formatCurrency(customer.total_purchase ?? 0)}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-start gap-2">
                <RiPhoneLine className="mt-0.5 h-4 w-4 shrink-0 text-[#3C9F89]" />
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#6B7280]">Mobile Number</p>
                  <p className="font-bold tabular-nums text-[#1F2937]">{customer.mobile || '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <RiMailLine className="mt-0.5 h-4 w-4 shrink-0 text-[#3C9F89]" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-[#6B7280]">Email</p>
                  <p className="truncate font-semibold text-[#1F2937]">{customer.email || '—'}</p>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[#6B7280]">GST Number</p>
                <p className="font-mono font-semibold text-[#1F2937]">{customer.gstin || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[#6B7280]">City / State</p>
                <p className="font-semibold text-[#1F2937]">
                  {[customer.city, customer.state].filter(Boolean).join(', ') || '—'}
                </p>
              </div>
              <div className="flex items-start gap-2 sm:col-span-2 lg:col-span-4">
                <RiMapPinLine className="mt-0.5 h-4 w-4 shrink-0 text-[#3C9F89]" />
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#6B7280]">Address</p>
                  <p className="font-medium text-[#374151]">{customer.address || '—'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* B. 4 Customer Account Summary Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
              <p className="text-[11px] font-bold uppercase text-[#6B7280]">Opening Loyalty Points</p>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#1F2937]">
                {accountSummary.opening_loyalty_points}
              </p>
            </div>
            <div className="rounded-2xl border border-[#3C9F89]/30 bg-[#EBF7F4] p-4 shadow-xs">
              <p className="text-[11px] font-bold uppercase text-[#3C9F89]">Current Loyalty Points</p>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#057A70]">
                {accountSummary.current_loyalty_points}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
              <p className="text-[11px] font-bold uppercase text-[#6B7280]">Opening Credit Points</p>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#1F2937]">
                {formatCurrency(accountSummary.opening_credit_points)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#3C9F89]/30 bg-[#EBF7F4] p-4 shadow-xs">
              <p className="text-[11px] font-bold uppercase text-[#3C9F89]">Current Credit Points</p>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#057A70]">
                {formatCurrency(accountSummary.current_credit_points)}
              </p>
            </div>
          </div>

          {/* C. Transaction Tabs + D. Tab Tables */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-xs overflow-hidden">
            <div className="flex overflow-x-auto border-b border-[#E5E7EB] bg-[#F8FAFC] px-3 pt-2.5 gap-1">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-t-xl border-b-2 px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'border-[#3C9F89] bg-white text-[#3C9F89]'
                        : 'border-transparent text-[#6B7280] hover:text-[#1F2937]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                        active ? 'bg-[#EBF7F4] text-[#3C9F89]' : 'bg-[#E5E7EB] text-[#4B5563]'
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-4">
              {tab === 'INVOICE' && (
                <DataTable
                  data={invoices}
                  columns={invoiceColumns}
                  emptyText="No invoices found for this customer."
                  minWidthClass="min-w-[760px]"
                />
              )}
              {tab === 'CREDIT_NOTE' && (
                <DataTable
                  data={creditNotes}
                  columns={creditNoteColumns}
                  emptyText="No credit notes found for this customer."
                  minWidthClass="min-w-[680px]"
                />
              )}
              {tab === 'EXCHANGE' && (
                <DataTable
                  data={exchanges}
                  columns={exchangeColumns}
                  emptyText="No exchange records found for this customer."
                  minWidthClass="min-w-[720px]"
                />
              )}
              {tab === 'LOYALTY' && (
                <DataTable
                  data={loyaltyTransactions}
                  columns={loyaltyColumns}
                  emptyText="No loyalty point transactions found for this customer."
                  minWidthClass="min-w-[680px]"
                />
              )}
              {tab === 'CREDITS' && (
                <DataTable
                  data={creditsHistory}
                  columns={creditsColumns}
                  emptyText="No credit history records found for this customer."
                  minWidthClass="min-w-[680px]"
                />
              )}
              {tab === 'PAYMENT' && (
                <DataTable
                  data={payments}
                  columns={paymentColumns}
                  emptyText="No received payment records found for this customer."
                  minWidthClass="min-w-[680px]"
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
