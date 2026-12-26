import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiDeleteBinLine,
  RiEditLine,
  RiFileExcel2Line,
  RiMailLine,
  RiRefreshLine,
  RiSaveLine,
  RiWhatsappLine,
} from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { contactsApi } from '@/features/contacts/api';
import { inventoryApi } from '@/features/inventory/api';
import { mastersApi } from '@/features/masters/api';
import { paymentsApi, type OutstandingInvoice } from '@/features/payments/api';
import { ConfirmDialog, Pagination, PrimaryButton, TableToolbar } from '@/shared/components/ui';
import type { MasterRecord, PaymentTxnType } from '@/schemas';

interface PaymentsPageProps {
  txnType: PaymentTxnType;
  title: string;
  subtitle: string;
  initialFormOpen?: boolean;
}

const INPUT_CLS =
  'h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#30343B] outline-none transition placeholder:text-[#6B7280] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15';
const LABEL_CLS = 'mb-1.5 block text-xs font-bold text-[#30343B]';

const escapeCsv = (val: unknown) => {
  const s = val == null ? '' : String(val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const addLabel = (txnType: PaymentTxnType) => {
  if (txnType === 'ADD_MONEY') return 'Add Money';
  if (txnType === 'TAKE_MONEY_OUT') return 'Add Take Money Out';
  if (txnType === 'ADVANCE_PAYMENT') return 'Add Advance Payment';
  if (txnType === 'PAYMENT_RECEIVED') return 'Add Payment Received';
  return 'Add Opening Balance';
};

export const PaymentTransactionsPage: React.FC<PaymentsPageProps> = ({
  txnType,
  title,
  subtitle,
  initialFormOpen = false,
}) => {
  const { activeBranchId, financialYear, hasPermission } = useAuth();
  const { showToast } = useToast();
  const canCreate = hasPermission('payments', 'canCreate');
  const canEdit = hasPermission('payments', 'canEdit');
  const canDelete = hasPermission('payments', 'canDelete');

  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [banks, setBanks] = useState<MasterRecord[]>([]);
  const [customers, setCustomers] = useState<Array<Record<string, any>>>([]);
  const [products, setProducts] = useState<Array<{ id: number; name: string }>>([]);

  const [formOpen, setFormOpen] = useState(initialFormOpen);
  const [editingRow, setEditingRow] = useState<Record<string, any> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, any> | null>(null);
  const [saving, setSaving] = useState(false);

  // Common form state
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState<number>(0);
  const [partyName, setPartyName] = useState('');
  const [mobile, setMobile] = useState('');
  const [productName, setProductName] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [amount, setAmount] = useState<string>('');
  const [kasar, setKasar] = useState<string>('0');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [customerQuery, setCustomerQuery] = useState('');

  // Payment Received invoice allocation state
  const [outstandingInvoices, setOutstandingInvoices] = useState<OutstandingInvoice[]>([]);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<number[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  useEffect(() => {
    setFormOpen(initialFormOpen);
    setEditingRow(null);
    setPage(1);
    setSearch('');
  }, [txnType, initialFormOpen]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await paymentsApi.listPage({
        txnType,
        page,
        limit: pageSize,
        search,
        branchId: activeBranchId,
      });
      setItems(Array.isArray(res?.items) ? res.items : []);
      setTotal(Number(res?.total ?? 0));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
    } catch (err: any) {
      showToast(err?.message || `Failed to load ${title.toLowerCase()}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [txnType, page, pageSize, search, activeBranchId, title, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    mastersApi
      .list('banks')
      .then((b) => {
        setBanks(b);
        if (b[0] && !accountId) setAccountId(b[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (txnType === 'ADVANCE_PAYMENT') {
      inventoryApi
        .listProducts('')
        .then(({ items: prodItems }) =>
          setProducts((prodItems || []).map((p: any) => ({ id: p.id, name: p.name })))
        )
        .catch(() => {});
    }
  }, [txnType]);

  // Customer autocomplete for Advance Payment & Payment Received
  useEffect(() => {
    if (!formOpen || (txnType !== 'ADVANCE_PAYMENT' && txnType !== 'PAYMENT_RECEIVED')) return;
    if (customerQuery.trim().length < 2) {
      setCustomers([]);
      return;
    }
    const t = window.setTimeout(() => {
      contactsApi
        .searchCustomers(customerQuery.trim(), 8)
        .then(setCustomers)
        .catch(() => setCustomers([]));
    }, 250);
    return () => window.clearTimeout(t);
  }, [customerQuery, formOpen, txnType]);

  const selectCustomer = async (c: Record<string, any>) => {
    setCustomerId(c.id);
    setPartyName(c.name || '');
    setMobile(c.mobile || '');
    setCustomerQuery('');
    setCustomers([]);
    if (txnType === 'PAYMENT_RECEIVED') {
      setLoadingInvoices(true);
      try {
        const res = await paymentsApi.outstandingInvoices({
          customer_id: c.id,
          mobile: c.mobile || '',
          branchId: activeBranchId,
        });
        const list = res?.items || [];
        setOutstandingInvoices(list);
        setSelectedInvoiceIds(list.map((i) => i.id));
      } catch (err: any) {
        showToast(err?.message || 'Failed to load outstanding invoices', 'error');
      } finally {
        setLoadingInvoices(false);
      }
    }
  };

  const selectedOutstandingTotal = useMemo(
    () =>
      outstandingInvoices
        .filter((inv) => selectedInvoiceIds.includes(inv.id))
        .reduce((s, inv) => s + Number(inv.due_amount || 0), 0),
    [outstandingInvoices, selectedInvoiceIds]
  );

  const calculatedDue = Math.max(
    0,
    selectedOutstandingTotal - (Number(amount) || 0) - (Number(kasar) || 0)
  );

  const resetForm = () => {
    setEditingRow(null);
    setEntryDate(new Date().toISOString().slice(0, 10));
    setPartyName('');
    setMobile('');
    setProductName('');
    setPaymentMode('CASH');
    setAmount('');
    setKasar('0');
    setReferenceNo('');
    setNotes('');
    setCustomerId(null);
    setCustomerQuery('');
    setCustomers([]);
    setOutstandingInvoices([]);
    setSelectedInvoiceIds([]);
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (row: Record<string, any>) => {
    setEditingRow(row);
    setEntryDate(String(row.payment_date || row.txn_date || new Date().toISOString().slice(0, 10)).slice(0, 10));
    setAccountId(row.account_id || 0);
    setPartyName(String(row.party_name || ''));
    setMobile(String(row.mobile || ''));
    setProductName(String(row.product_name || ''));
    setPaymentMode(String(row.payment_mode || 'CASH'));
    setAmount(String(row.amount ?? ''));
    setKasar(String(row.kasar ?? '0'));
    setReferenceNo(String(row.reference_no || ''));
    setNotes(String(row.notes || ''));
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid positive amount', 'error');
      return;
    }
    if (txnType === 'TAKE_MONEY_OUT' && !partyName.trim()) {
      showToast('Person Name is required', 'error');
      return;
    }
    if (txnType === 'ADVANCE_PAYMENT' && (!partyName.trim() || !productName.trim())) {
      showToast('Customer Name and Product are required', 'error');
      return;
    }
    if (txnType === 'PAYMENT_RECEIVED' && !editingRow) {
      if (selectedInvoiceIds.length === 0) {
        showToast('Select at least one outstanding invoice', 'error');
        return;
      }
      const kasarVal = Math.max(0, Number(kasar) || 0);
      if (amt + kasarVal > selectedOutstandingTotal + 0.01) {
        showToast('Given Amount + Kasar cannot exceed selected outstanding', 'error');
        return;
      }
      setSaving(true);
      try {
        await paymentsApi.allocateReceived({
          invoice_ids: selectedInvoiceIds,
          given_amount: amt,
          kasar: kasarVal,
          payment_mode: paymentMode,
          payment_date: entryDate,
          account_id: accountId || null,
          branch_id: activeBranchId || null,
          financial_year: financialYear,
          customer_name: partyName.trim(),
          mobile: mobile.trim(),
          notes: notes.trim(),
        });
        showToast('Payment received recorded and invoices updated');
        setFormOpen(false);
        resetForm();
        load();
      } catch (err: any) {
        showToast(err?.message || 'Failed to record payment received', 'error');
      } finally {
        setSaving(false);
      }
      return;
    }

    setSaving(true);
    try {
      const payload = {
        txn_type: txnType,
        payment_date: entryDate,
        account_id: accountId || null,
        party_name: partyName.trim(),
        mobile: mobile.trim() || null,
        product_name: productName.trim() || null,
        customer_id: customerId,
        payment_mode: paymentMode,
        amount: amt,
        reference_no: referenceNo.trim() || null,
        branch_id: activeBranchId || null,
        financial_year: financialYear,
        notes: notes.trim() || null,
      };
      if (editingRow) {
        await paymentsApi.update(editingRow.id, payload);
        showToast(`${title} updated`);
      } else {
        await paymentsApi.create(payload);
        showToast(`${title} saved`);
      }
      setFormOpen(false);
      resetForm();
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save transaction', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await paymentsApi.remove(deleteTarget.id);
      showToast('Record deleted');
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Unable to delete record', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await paymentsApi.listPage({ txnType, page: 1, limit: 1000, search, branchId: activeBranchId });
      const rows = res?.items || [];
      if (!rows.length) {
        showToast('No records to export', 'error');
        return;
      }
      const headers = ['Payment No', 'Date', 'Branch', 'Party / Customer', 'Mobile', 'Product', 'Mode', 'Amount', 'Kasar', 'Due', 'Remarks'];
      const lines = rows.map((r) => [
        r.payment_no || r.txn_no,
        r.payment_date || r.txn_date,
        r.branch_name || '',
        r.party_name || '',
        r.mobile || '',
        r.product_name || '',
        r.payment_mode || '',
        Number(r.amount || 0).toFixed(2),
        Number(r.kasar || 0).toFixed(2),
        Number(r.due_amount || 0).toFixed(2),
        r.notes || '',
      ]);
      const csv = [headers, ...lines].map((row) => row.map(escapeCsv).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hopkid-${txnType.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${rows.length} record(s)`);
    } catch (err: any) {
      showToast(err?.message || 'Export failed', 'error');
    }
  };

  const shareText = `${title}\nDate: ${entryDate}\nCustomer: ${partyName}\nMobile: ${mobile}\nProduct: ${productName}\nAmount: ₹${amount || 0}\nMode: ${paymentMode}${notes ? `\nRemarks: ${notes}` : ''}`;

  // ── FORM VIEW (Add / Edit) ─────────────────────────────────────────────────
  if (formOpen) {
    return (
      <form onSubmit={handleSubmit} className="min-w-0 space-y-5 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-brand text-xl font-extrabold text-[#D94378]">
              {editingRow ? `Edit ${title}` : addLabel(txnType)}
            </h1>
            <p className="text-xs font-medium text-[#6B7280]">{subtitle}</p>
          </div>
          <PrimaryButton variant="cancel" onClick={() => { setFormOpen(false); resetForm(); }}>
            <RiArrowLeftLine className="h-4 w-4" /> Back to List
          </PrimaryButton>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={LABEL_CLS}>
                {txnType === 'OPENING_BALANCE' ? 'Entry Date' : txnType === 'PAYMENT_RECEIVED' ? 'Payment Date' : 'Date'}{' '}
                <span className="text-[#DC3545]">*</span>
              </label>
              <input type="date" required value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className={INPUT_CLS} />
            </div>

            {txnType !== 'OPENING_BALANCE' && (
              <div>
                <label className={LABEL_CLS}>
                  Payment Mode <span className="text-[#DC3545]">*</span>
                </label>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className={INPUT_CLS}>
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">BANK</option>
                  <option value="CARD">CARD</option>
                </select>
              </div>
            )}

            <div>
              <label className={LABEL_CLS}>
                {txnType === 'PAYMENT_RECEIVED' ? 'Given Amount (₹)' : 'Amount (₹)'}{' '}
                <span className="text-[#DC3545]">*</span>
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className={INPUT_CLS}
              />
            </div>

            {txnType === 'TAKE_MONEY_OUT' && (
              <div>
                <label className={LABEL_CLS}>
                  Person Name <span className="text-[#DC3545]">*</span>
                </label>
                <input required value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Enter person name" className={INPUT_CLS} />
              </div>
            )}

            {(txnType === 'ADVANCE_PAYMENT' || txnType === 'PAYMENT_RECEIVED') && (
              <>
                <div className="relative">
                  <label className={LABEL_CLS}>Search Customer (Name / Mobile)</label>
                  <input
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    placeholder="Type 2+ chars to search..."
                    className={INPUT_CLS}
                  />
                  {customers.length > 0 && (
                    <div className="absolute left-0 right-0 top-[68px] z-30 max-h-52 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-xl divide-y divide-[#F3F4F6]">
                      {customers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => selectCustomer(c)}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#EBF7F4]"
                        >
                          <span className="font-bold text-[#30343B]">{c.name}</span>
                          <span className="text-[#6B7280]">{c.mobile}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className={LABEL_CLS}>
                    Customer Name <span className="text-[#DC3545]">*</span>
                  </label>
                  <input required value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Customer name" className={INPUT_CLS} />
                </div>
                <div>
                  <label className={LABEL_CLS}>
                    Mobile Number {txnType === 'PAYMENT_RECEIVED' && <span className="text-[#DC3545]">*</span>}
                  </label>
                  <input value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="10-digit mobile" className={INPUT_CLS} />
                </div>
              </>
            )}

            {txnType === 'ADVANCE_PAYMENT' && (
              <div>
                <label className={LABEL_CLS}>
                  Product <span className="text-[#DC3545]">*</span>
                </label>
                <input
                  list="hopkid-adv-products"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Select or search product"
                  className={INPUT_CLS}
                />
                <datalist id="hopkid-adv-products">
                  {products.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>
            )}

            {txnType === 'PAYMENT_RECEIVED' && (
              <>
                <div>
                  <label className={LABEL_CLS}>Kasar (₹)</label>
                  <input type="number" min={0} step="0.01" value={kasar} onChange={(e) => setKasar(e.target.value)} className={INPUT_CLS} />
                </div>
                <div>
                  <label className={LABEL_CLS}>Total Outstanding (Calculated)</label>
                  <input readOnly value={formatCurrency(selectedOutstandingTotal)} className={`${INPUT_CLS} bg-[#FFF8F2] font-extrabold text-[#D94378]`} />
                </div>
                <div>
                  <label className={LABEL_CLS}>Total Due Amount (Calculated)</label>
                  <input readOnly value={formatCurrency(calculatedDue)} className={`${INPUT_CLS} bg-[#F3F4F6] font-extrabold text-[#30343B]`} />
                </div>
              </>
            )}

            {txnType !== 'OPENING_BALANCE' && banks.length > 0 && (
              <div>
                <label className={LABEL_CLS}>Bank / Account</label>
                <select value={accountId} onChange={(e) => setAccountId(Number(e.target.value))} className={INPUT_CLS}>
                  <option value={0}>Cash Drawer</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({formatCurrency(b.current_balance)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="md:col-span-2 lg:col-span-3">
              <label className={LABEL_CLS}>Remarks</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional remarks..."
                className="w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#30343B] outline-none focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
              />
            </div>
          </div>

          {/* Invoice Selection Table for Payment Received */}
          {txnType === 'PAYMENT_RECEIVED' && !editingRow && (
            <div className="border-t border-[#E5E7EB] px-5 py-4">
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wide text-[#D94378]">
                Select Outstanding Invoices
              </h3>
              <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="bg-[#FFF0CC] text-[11px] font-extrabold uppercase text-[#D94378]">
                    <tr>
                      <th className="w-12 px-3 py-2.5 text-center">Sel</th>
                      <th className="px-3 py-2.5">Invoice No</th>
                      <th className="px-3 py-2.5">Invoice Date</th>
                      <th className="px-3 py-2.5 text-right">Bill Amount</th>
                      <th className="px-3 py-2.5 text-right">Outstanding Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {loadingInvoices ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-[#6B7280]">Loading invoices...</td>
                      </tr>
                    ) : outstandingInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-[#6B7280]">
                          Search and select a customer to load outstanding invoices.
                        </td>
                      </tr>
                    ) : (
                      outstandingInvoices.map((inv) => {
                        const checked = selectedInvoiceIds.includes(inv.id);
                        return (
                          <tr key={inv.id} className="bg-white even:bg-[#FAFAFA]">
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedInvoiceIds((prev) =>
                                    e.target.checked ? [...prev, inv.id] : prev.filter((x) => x !== inv.id)
                                  )
                                }
                              />
                            </td>
                            <td className="px-3 py-2.5 font-bold text-[#278B77]">{inv.invoice_no}</td>
                            <td className="px-3 py-2.5">{inv.invoice_date}</td>
                            <td className="px-3 py-2.5 text-right">{formatCurrency(inv.total_amount)}</td>
                            <td className="px-3 py-2.5 text-right font-extrabold text-[#DC3545]">
                              {formatCurrency(inv.due_amount)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3.5">
            {txnType === 'ADVANCE_PAYMENT' && (
              <>
                <button
                  type="button"
                  onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#159B72] px-4 text-xs font-extrabold text-white hover:bg-[#107c5b]"
                >
                  <RiWhatsappLine className="h-4 w-4" /> Send WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(shareText)}`;
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-amber-500 px-4 text-xs font-extrabold text-white hover:bg-amber-600"
                >
                  <RiMailLine className="h-4 w-4" /> Send Email
                </button>
              </>
            )}
            <PrimaryButton variant="cancel" onClick={() => { setFormOpen(false); resetForm(); }}>
              Cancel
            </PrimaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
              {saving ? 'Saving...' : 'Save'}
            </PrimaryButton>
          </div>
        </div>
      </form>
    );
  }

  // ── LIST VIEW ──────────────────────────────────────────────────────────────
  const renderHeaders = () => {
    if (txnType === 'ADD_MONEY') return ['ACTION', 'DATE', 'AMOUNT', 'REMARKS'];
    if (txnType === 'TAKE_MONEY_OUT') return ['ACTION', 'DATE', 'AMOUNT', 'PERSON NAME', 'REMARKS'];
    if (txnType === 'ADVANCE_PAYMENT') return ['ACTIONS', 'DATE', 'CUSTOMER NAME', 'MOBILE NUMBER', 'PRODUCT', 'AMOUNT', 'REMARKS'];
    if (txnType === 'PAYMENT_RECEIVED') return ['ACTIONS', 'PAYMENT DATE', 'CUSTOMER NAME', 'TOTAL OUTSTANDING', 'GIVEN AMOUNT', 'KASAR', 'DUE AMOUNT', 'PAYMENT MODE'];
    return ['ACTIONS', 'BRANCH', 'ENTRY DATE', 'AMOUNT'];
  };

  const headers = renderHeaders();

  return (
    <div className="min-w-0 space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-brand text-xl font-extrabold text-[#D94378]">{title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <PrimaryButton variant="export" onClick={handleExportCsv}>
              <RiFileExcel2Line className="h-4 w-4" /> Export Excel
            </PrimaryButton>
            {canCreate && (
              <PrimaryButton onClick={openCreate}>
                <RiAddLine className="h-4 w-4" /> {addLabel(txnType)}
              </PrimaryButton>
            )}
          </div>
        </div>

        <TableToolbar
          pageSize={pageSize}
          onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
          search={search}
          onSearchChange={(v) => { setSearch(v); setPage(1); }}
          searchPlaceholder="Search here..."
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-y border-[#E5E7EB] bg-[#FFF0CC] text-[11px] font-extrabold uppercase tracking-wide text-[#D94378]">
              <tr>
                {headers.map((h) => (
                  <th
                    key={h}
                    className={`whitespace-nowrap px-4 py-3 ${
                      h === 'ACTION' || h === 'ACTIONS'
                        ? 'text-center'
                        : h.includes('AMOUNT') || h.includes('OUTSTANDING') || h === 'KASAR'
                        ? 'text-right'
                        : ''
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {loading ? (
                <tr>
                  <td colSpan={headers.length} className="px-4 py-10 text-center font-semibold text-[#6B7280]">Loading...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={headers.length} className="px-4 py-10 text-center font-semibold text-[#6B7280]">No data found</td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id} className="bg-white transition even:bg-[#FAFAFA] hover:bg-[#F5FAF8]">
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        {canEdit && txnType !== 'PAYMENT_RECEIVED' && (
                          <button type="button" onClick={() => openEdit(r)} title="Edit" className="rounded-lg p-1.5 text-[#3C9F89] hover:bg-[#EBF7F4]">
                            <RiEditLine className="h-4 w-4" />
                          </button>
                        )}
                        {canDelete && txnType !== 'PAYMENT_RECEIVED' && (
                          <button type="button" onClick={() => setDeleteTarget(r)} title="Delete" className="rounded-lg p-1.5 text-[#DC3545] hover:bg-rose-50">
                            <RiDeleteBinLine className="h-4 w-4" />
                          </button>
                        )}
                        {txnType === 'PAYMENT_RECEIVED' && (
                          <span className="text-[10px] font-bold text-[#6B7280]">Locked</span>
                        )}
                      </div>
                    </td>

                    {txnType === 'ADD_MONEY' && (
                      <>
                        <td className="px-4 py-3">{r.payment_date || r.txn_date}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#159B72]">{formatCurrency(r.amount)}</td>
                        <td className="px-4 py-3 text-[#6B7280]">{r.notes || '—'}</td>
                      </>
                    )}
                    {txnType === 'TAKE_MONEY_OUT' && (
                      <>
                        <td className="px-4 py-3">{r.payment_date || r.txn_date}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#DC3545]">{formatCurrency(r.amount)}</td>
                        <td className="px-4 py-3 font-bold text-[#30343B]">{r.party_name || '—'}</td>
                        <td className="px-4 py-3 text-[#6B7280]">{r.notes || '—'}</td>
                      </>
                    )}
                    {txnType === 'ADVANCE_PAYMENT' && (
                      <>
                        <td className="px-4 py-3">{r.payment_date || r.txn_date}</td>
                        <td className="px-4 py-3 font-bold text-[#30343B]">{r.party_name || '—'}</td>
                        <td className="px-4 py-3 text-[#6B7280]">{r.mobile || '—'}</td>
                        <td className="px-4 py-3 font-medium">{r.product_name || '—'}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#278B77]">{formatCurrency(r.amount)}</td>
                        <td className="px-4 py-3 text-[#6B7280]">{r.notes || '—'}</td>
                      </>
                    )}
                    {txnType === 'PAYMENT_RECEIVED' && (
                      <>
                        <td className="px-4 py-3">{r.payment_date || r.txn_date}</td>
                        <td className="px-4 py-3 font-bold text-[#30343B]">{r.party_name || '—'}</td>
                        <td className="px-4 py-3 text-right font-semibold">{formatCurrency(r.total_outstanding || r.amount)}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#159B72]">{formatCurrency(r.amount)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[#6B7280]">{formatCurrency(r.kasar || 0)}</td>
                        <td className="px-4 py-3 text-right font-bold text-[#DC3545]">{formatCurrency(r.due_amount || 0)}</td>
                        <td className="px-4 py-3 font-semibold">{r.payment_mode}</td>
                      </>
                    )}
                    {txnType === 'OPENING_BALANCE' && (
                      <>
                        <td className="px-4 py-3 font-bold text-[#30343B]">{r.branch_name || '—'}</td>
                        <td className="px-4 py-3">{r.payment_date || r.txn_date}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#278B77]">{formatCurrency(r.amount)}</td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Payment Record"
        message={`Are you sure you want to delete ${deleteTarget?.payment_no || 'this record'}? Bank balances will be adjusted automatically.`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};
