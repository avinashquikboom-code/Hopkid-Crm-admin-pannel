import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditKpi, AuditStatusBadge, exportWorkbook } from '../components/AuditShared';

export const InventoryStockAuditPage: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('audit_compliance', 'canEdit');

  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{ branches: any[]; summary: Record<string, number>; items: any[] }>({ branches: [], summary: {}, items: [] });
  const [draftCounts, setDraftCounts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await auditApi.inventoryStock({ branchId, search });
      setData(res);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load inventory stock audit.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [branchId, search]);

  const handleSaveCount = async (row: any) => {
    const raw = draftCounts[row.id];
    const qty = raw !== undefined ? Number(raw) : row.physicalQty;
    if (!Number.isFinite(qty) || qty < 0) {
      showToast('Enter a valid non-negative physical count.', 'error');
      return;
    }
    setSavingId(row.id);
    try {
      await auditApi.saveStockCount({ branchId: row.branchId, variantId: row.variantId, physicalQty: qty });
      showToast(`Saved physical count for ${row.sku}`);
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save count.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const cols = useMemo<ColumnDef<any>[]>(() => [
    { accessorKey: 'branchName', header: 'Branch' },
    { accessorKey: 'sku', header: 'SKU / Code', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
    { accessorKey: 'productName', header: 'Product' },
    { accessorKey: 'systemQty', header: 'System Stock', cell: ({ getValue }) => <span className="font-bold tabular-nums">{String(getValue())}</span> },
    {
      id: 'physicalQty',
      header: 'Physical Count',
      cell: ({ row }) => {
        const val = draftCounts[row.original.id] ?? (row.original.physicalQty !== null ? String(row.original.physicalQty) : '');
        return canEdit ? (
          <input
            type="number"
            min={0}
            value={val}
            onChange={(e) => setDraftCounts((prev) => ({ ...prev, [row.original.id]: e.target.value }))}
            placeholder="Count"
            className="h-8 w-20 rounded-lg border border-[#D1D5DB] px-2 text-xs font-bold tabular-nums focus:border-[#3C9F89] focus:outline-none"
          />
        ) : (
          <span className="tabular-nums">{val || '—'}</span>
        );
      },
    },
    {
      accessorKey: 'variance',
      header: 'Variance',
      cell: ({ row }) => {
        if (row.original.physicalQty === null) return <span className="text-[#9CA3AF]">—</span>;
        const v = Number(row.original.variance || 0);
        return <span className={`font-extrabold tabular-nums ${v === 0 ? 'text-[#057A70]' : 'text-rose-600'}`}>{v > 0 ? `+${v}` : v}</span>;
      },
    },
    {
      accessorKey: 'varianceValue',
      header: 'Variance Value',
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.physicalQty === null ? '—' : formatCurrency(row.original.varianceValue || 0)}</span>
      ),
    },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <AuditStatusBadge status={String(getValue())} /> },
    {
      id: 'action',
      header: 'Action',
      cell: ({ row }) =>
        canEdit ? (
          <button
            type="button"
            disabled={savingId === row.original.id}
            onClick={() => void handleSaveCount(row.original)}
            className="h-7 cursor-pointer rounded-lg bg-[#3C9F89] px-3 text-[11px] font-bold text-white hover:bg-[#318572] disabled:opacity-50"
          >
            Save
          </button>
        ) : null,
    },
  ], [canEdit, draftCounts, savingId]);

  const s = data.summary || {};
  return (
    <div className="space-y-4">
      <AuditHeader
        title="Inventory & Stock Audit"
        subtitle="Compare Physical Stock vs System Stock safely — audit counts never silently modify live inventory."
        loading={loading}
        onRefresh={() => void load()}
        onPrintPdf={() => window.print()}
        onExportExcel={() => {
          exportWorkbook('inventory-stock-audit.xlsx', [{ name: 'Stock Audit', rows: data.items }]);
          showToast('Stock audit exported.');
        }}
      />
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-2 no-print">
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          <option value="">All Branches</option>
          {(data.branches || []).map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
        </select>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SKU, barcode, product..." className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AuditKpi label="Total SKUs" value={s.totalSkus || 0} />
        <AuditKpi label="Counted" value={s.counted || 0} tone="teal" />
        <AuditKpi label="Variances" value={s.variances || 0} tone={(s.variances || 0) > 0 ? 'rose' : 'teal'} />
        <AuditKpi label="Net Variance Value" value={formatCurrency(s.netVarianceValue || 0)} tone={(s.netVarianceValue || 0) !== 0 ? 'amber' : 'neutral'} />
      </div>
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable data={data.items} columns={cols} loading={loading} emptyText="No inventory levels found." showPagination={false} />
      </div>
    </div>
  );
};
