import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCloseLine,
  RiEyeLine,
  RiFileExcel2Line,
  RiPrinterLine,
  RiSearchLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { inventoryApi } from '@/features/inventory/api';
import { stockTransferApi } from '@/features/stock-transfer/api';
import type { StockMovement, StockTransfer, Variant } from '@/schemas';

type StatusTab = 'ALL' | 'PENDING' | 'COMPLETE' | 'CANCELLED';

const normalizeStatus = (raw?: string | null): Exclude<StatusTab, 'ALL'> => {
  const s = String(raw || '').trim().toUpperCase();
  if (s === 'COMPLETED' || s === 'COMPLETE' || s === 'RECEIVED' || s === 'APPROVED') return 'COMPLETE';
  if (s === 'CANCELLED' || s === 'CANCELED' || s === 'REJECTED') return 'CANCELLED';
  return 'PENDING';
};

const formatCurrency = (val: unknown): string => {
  const n = Number(val);
  if (!Number.isFinite(n)) return '₹0.00';
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatDate = (val?: string | null): string => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const escapeCsv = (val: unknown): string => {
  const str = val == null ? '' : String(val);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

const getExtra = (t: StockTransfer, key: string): unknown => (t as Record<string, unknown>)[key];

const statusBadgeClass = (bucket: Exclude<StatusTab, 'ALL'>) => {
  if (bucket === 'COMPLETE') return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  if (bucket === 'CANCELLED') return 'bg-rose-50 text-rose-700 border border-rose-200';
  return 'bg-amber-50 text-amber-700 border border-amber-200';
};

export const StockTransferListPage: React.FC = () => {
  const navigate = useNavigate();
  const { branches } = useAuth();
  const { showToast } = useToast();
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showCreate, setShowCreate] = useState(false);
  const [detailModal, setDetailModal] = useState<{ item: Record<string, any>; items: Array<Record<string, any>> } | null>(null);

  const [activeTab, setActiveTab] = useState<StatusTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);

  const [sourceId, setSourceId] = useState<number>(branches[1]?.id || branches[0]?.id || 1);
  const [destId, setDestId] = useState<number>(branches[0]?.id || 1);
  const [variantId, setVariantId] = useState<number>(0);
  const [qty, setQty] = useState<number>(5);

  const load = async () => {
    setLoading(true);
    // Loaded independently so one unavailable list does not blank the others.
    const [transfersRes, movementsRes, variantsRes] = await Promise.allSettled([
      stockTransferApi.listTransfers(),
      stockTransferApi.listMovements(),
      inventoryApi.listVariants(),
    ]);
    if (transfersRes.status === 'fulfilled') setTransfers(transfersRes.value);
    if (movementsRes.status === 'fulfilled') setMovements(movementsRes.value);
    if (variantsRes.status === 'fulfilled') {
      const { items } = variantsRes.value;
      setVariants(items);
      if (items[0]) setVariantId(items[0].id);
    }
    setLoading(false);
  };

  useEffect(() => {
    load().catch(() => setLoading(false));
  }, []);

  const counts = useMemo(() => {
    const c = { ALL: transfers.length, PENDING: 0, COMPLETE: 0, CANCELLED: 0 };
    for (const t of transfers) {
      c[normalizeStatus(t.status)] += 1;
    }
    return c;
  }, [transfers]);

  const filteredTransfers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transfers.filter((t) => {
      if (activeTab !== 'ALL' && normalizeStatus(t.status) !== activeTab) return false;
      if (!q) return true;
      const purchaseNo = String(getExtra(t, 'purchase_no') || '').toLowerCase();
      return (
        String(t.transfer_no || '').toLowerCase().includes(q) ||
        purchaseNo.includes(q) ||
        String(t.source_branch_name || '').toLowerCase().includes(q) ||
        String(t.dest_branch_name || '').toLowerCase().includes(q)
      );
    });
  }, [transfers, activeTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredTransfers.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [activeTab, searchQuery, pageSize]);

  const paginatedTransfers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTransfers.slice(start, start + pageSize);
  }, [filteredTransfers, safePage, pageSize]);

  const startEntry = filteredTransfers.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endEntry = Math.min(safePage * pageSize, filteredTransfers.length);

  const handleExportCsv = () => {
    if (filteredTransfers.length === 0) {
      showToast('No stock transfers to export', 'error');
      return;
    }
    const headers = [
      'Transfer No',
      'Transfer Date',
      'Purchase No',
      'From Location',
      'To Location',
      'Net Amount',
      'Total Amount',
      'Qty',
      'Status',
    ];
    const rows = filteredTransfers.map((t) => [
      t.transfer_no,
      formatDate(t.transfer_date),
      String(getExtra(t, 'purchase_no') || ''),
      t.source_branch_name || '',
      t.dest_branch_name || '',
      Number(getExtra(t, 'net_amount') ?? 0).toFixed(2),
      Number(getExtra(t, 'total_amount') ?? 0).toFixed(2),
      t.total_qty ?? 0,
      t.status || '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stock-transfers-${activeTab.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredTransfers.length} transfer${filteredTransfers.length === 1 ? '' : 's'}`);
  };

  const openTransferDetails = async (id: number) => {
    try {
      setDetailModal(await stockTransferApi.getTransfer(id));
    } catch (err: any) {
      showToast(err?.message || 'Failed to load transfer details', 'error');
    }
  };

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailModal(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockTransferApi.createTransfer({
        source_branch_id: sourceId,
        dest_branch_id: destId,
        items: [{ variant_id: variantId, qty }],
      });
      showToast('Stock transfer completed');
      setShowCreate(false);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Transfer failed', 'error');
    }
  };

  const tabs: Array<{ key: StatusTab; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: counts.ALL },
    { key: 'PENDING', label: 'Pending', count: counts.PENDING },
    { key: 'COMPLETE', label: 'Complete', count: counts.COMPLETE },
    { key: 'CANCELLED', label: 'Cancelled', count: counts.CANCELLED },
  ];

  return (
    <div className="min-w-0 space-y-5">
      {/* Main Stock Transfer List Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {/* Card Header */}
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#057A70]">
              Stock Transfer List
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
              Transfer inventory between warehouses and retail stores
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
            >
              <RiFileExcel2Line className="h-4 w-4" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={() => navigate('/stock-transfer/new')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
            >
              <RiAddLine className="h-4 w-4" />
              Add Stock Transfer
            </button>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="overflow-x-auto border-b border-[#E5E7EB] px-5">
          <div className="flex min-w-max items-center gap-6">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative flex items-center gap-2 whitespace-nowrap py-3 text-xs font-extrabold transition ${
                    isActive
                      ? 'border-b-2 border-[#057A70] text-[#057A70]'
                      : 'border-b-2 border-transparent text-[#6B7280] hover:text-[#242424]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      isActive ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-[#F3F4F6] text-[#6B7280]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Table Controls */}
        <div className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#545454]">
            <span>Show entries</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-[#242424] focus:border-[#3C9F89] focus:outline-none"
            >
              {[10, 25, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
          <div className="relative w-full sm:w-72">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search here..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs font-semibold text-[#242424] placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-y border-[#E5E7EB] bg-[#EBF7F4] text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">
              <tr>
                <th className="px-4 py-3 text-center">ACTION</th>
                <th className="px-4 py-3">TRANSFER NO</th>
                <th className="px-4 py-3">TRANSFER DATE</th>
                <th className="px-4 py-3">PURCHASE NO</th>
                <th className="px-4 py-3">FROM LOCATION</th>
                <th className="px-4 py-3">TO LOCATION</th>
                <th className="px-4 py-3 text-right">NET AMOUNT</th>
                <th className="px-4 py-3 text-right">TOTAL AMOUNT</th>
                <th className="px-4 py-3 text-right">QTY</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                    Loading stock transfers...
                  </td>
                </tr>
              ) : paginatedTransfers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                    No stock transfers found.
                  </td>
                </tr>
              ) : (
                paginatedTransfers.map((t) => {
                  const purchaseNo = getExtra(t, 'purchase_no');
                  const netAmount = getExtra(t, 'net_amount');
                  const totalAmount = getExtra(t, 'total_amount');
                  return (
                    <tr key={t.id} className="bg-white transition even:bg-[#FFFFFF] hover:bg-[#EBF7F4]/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openTransferDetails(t.id)}
                            title="View Details"
                            className="rounded-lg p-1.5 text-[#057A70] transition hover:bg-[#EBF7F4]"
                          >
                            <RiEyeLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            title="Print"
                            className="rounded-lg p-1.5 text-[#3C9F89] transition hover:bg-[#EBF7F4]"
                          >
                            <RiPrinterLine className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-extrabold text-[#057A70]">{t.transfer_no}</td>
                      <td className="px-4 py-3 font-medium text-[#374151]">{formatDate(t.transfer_date)}</td>
                      <td className="px-4 py-3 font-medium text-[#545454]">
                        {purchaseNo ? String(purchaseNo) : '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#242424]">{t.source_branch_name || '—'}</td>
                      <td className="px-4 py-3 font-semibold text-[#242424]">{t.dest_branch_name || '—'}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#374151]">
                        {formatCurrency(netAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#242424]">
                        {formatCurrency(totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-[#057A70]">{t.total_qty ?? 0}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="divide-y divide-[#E5E7EB] md:hidden">
          {loading ? (
            <div className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">
              Loading stock transfers...
            </div>
          ) : paginatedTransfers.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">
              No stock transfers found.
            </div>
          ) : (
            paginatedTransfers.map((t) => {
              const bucket = normalizeStatus(t.status);
              const purchaseNo = getExtra(t, 'purchase_no');
              const netAmount = getExtra(t, 'net_amount');
              const totalAmount = getExtra(t, 'total_amount');
              return (
                <div key={t.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-[#057A70]">{t.transfer_no}</p>
                      <p className="text-[11px] font-medium text-[#6B7280]">{formatDate(t.transfer_date)}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${statusBadgeClass(bucket)}`}>
                      {t.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[#057A70]">From</p>
                      <p className="font-semibold text-[#242424]">{t.source_branch_name || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[#057A70]">To</p>
                      <p className="font-semibold text-[#242424]">{t.dest_branch_name || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[#057A70]">Purchase No</p>
                      <p className="font-medium text-[#374151]">{purchaseNo ? String(purchaseNo) : '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[#057A70]">Qty</p>
                      <p className="font-extrabold text-[#057A70]">{t.total_qty ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[#057A70]">Net Amount</p>
                      <p className="font-semibold text-[#374151]">{formatCurrency(netAmount)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[#057A70]">Total Amount</p>
                      <p className="font-bold text-[#242424]">{formatCurrency(totalAmount)}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openTransferDetails(t.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3C9F89] px-3 py-1.5 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4]"
                    >
                      <RiEyeLine className="h-3.5 w-3.5" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC]"
                    >
                      <RiPrinterLine className="h-3.5 w-3.5" />
                      Print
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col gap-3 border-t border-[#E5E7EB] bg-[#FFFFFF] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-semibold text-[#6B7280]">
            Showing <span className="font-extrabold text-[#242424]">{startEntry}</span>–
            <span className="font-extrabold text-[#242424]">{endEntry}</span> of{' '}
            <span className="font-extrabold text-[#242424]">{filteredTransfers.length}</span> entries
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#374151] transition hover:bg-[#EBF7F4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RiArrowLeftSLine className="h-4 w-4" />
              Prev
            </button>
            <span className="px-2 text-xs font-bold text-[#057A70]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#374151] transition hover:bg-[#EBF7F4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
              <RiArrowRightSLine className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Stock Movement History */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-extrabold text-[#057A70]">Recent Stock Movement History</h2>
        <div className="max-h-64 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#EBF7F4] text-[10px] font-extrabold uppercase text-[#057A70]">
              <tr>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Ref</th>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2">Change</th>
                <th className="px-3 py-2">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {movements.slice(0, 15).map((m) => (
                <tr key={m.id} className="hover:bg-[#FFFFFF]">
                  <td className="px-3 py-2 font-bold">{m.movement_type}</td>
                  <td className="px-3 py-2 text-[#057A70]">{m.ref_no}</td>
                  <td className="px-3 py-2">
                    {m.product_name} ({m.item_code})
                  </td>
                  <td className={`px-3 py-2 font-extrabold ${m.qty_change >= 0 ? 'text-[#22C55E]' : 'text-[#DB1215]'}`}>
                    {m.qty_change >= 0 ? `+${m.qty_change}` : m.qty_change}
                  </td>
                  <td className="px-3 py-2 font-bold">{m.balance_after ?? '—'}</td>
                </tr>
              ))}
              {movements.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-[#6B7280]">
                    No stock movements recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Stock Transfer Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#057A70]">Create Stock Transfer</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Source Warehouse / Branch</label>
              <select
                value={sourceId}
                onChange={(e) => setSourceId(Number(e.target.value))}
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Destination Warehouse / Branch</label>
              <select
                value={destId}
                onChange={(e) => setDestId(Number(e.target.value))}
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Product Variant</label>
              <select
                value={variantId}
                onChange={(e) => setVariantId(Number(e.target.value))}
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
              >
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.product_name} ({v.item_code}) · Avail: {v.stock_qty}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Transfer Qty</label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-5 py-2 text-xs font-extrabold text-white"
              >
                Transfer Stock
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Transfer Details Modal */}
      {detailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <div>
                <h2 className="font-brand text-lg font-extrabold text-[#057A70]">Stock Transfer Details</h2>
                <p className="text-xs font-semibold text-[#6B7280]">
                  {detailModal.item.transfer_no} · {detailModal.item.source_branch_name} → {detailModal.item.dest_branch_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="rounded-lg p-1.5 hover:bg-[#F8FAFC]"
              >
                <RiCloseLine className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 flex-1 overflow-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#EBF7F4] text-[10px] font-extrabold uppercase text-[#057A70]">
                  <tr>
                    <th className="px-3 py-2.5">Barcode</th>
                    <th className="px-3 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Pattern</th>
                    <th className="px-3 py-2.5 text-right">Price</th>
                    <th className="px-3 py-2.5 text-center">Status</th>
                    <th className="px-3 py-2.5">Received On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {detailModal.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-mono text-[11px] font-bold text-[#057A70]">{it.barcode}</td>
                      <td className="px-3 py-2 font-bold text-[#242424]">
                        {it.product_name} (Qty: {it.qty})
                      </td>
                      <td className="px-3 py-2 text-[#545454]">{it.pattern_code || '—'}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        ₹{Number(it.price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            it.status === 'RECEIVED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : it.status === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {it.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[#545454]">
                        {it.received_on ? new Date(it.received_on).toLocaleString('en-IN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end border-t border-[#EBEBEB] pt-3">
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-5 py-2 text-xs font-extrabold text-white hover:opacity-95"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
