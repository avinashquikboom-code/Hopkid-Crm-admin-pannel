import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { formatCurrency } from '@/shared/lib/format';
import { DataTable } from '@/shared/components/data-table';
import { useToast } from '@/shared/context/ToastContext';
import { accountingApi, type AccountingBranch } from '../api';
import { exportRowsToCsv, HqFilterBar, HqKpiCard, HqPageHeader } from '../components/AccountingShared';

export const GstTaxationPage: React.FC = () => {
  const { showToast } = useToast();
  const [branches, setBranches] = useState<AccountingBranch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    summary: Record<string, number>;
    slabs: any[];
    hsnSummary: any[];
    branchSummary: any[];
  } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [br, res] = await Promise.all([
        accountingApi.branches(),
        accountingApi.gst({ branchId, from, to }),
      ]);
      setBranches(br.branches || []);
      setData(res);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load GST & taxation summary.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId, from, to]);

  const slabColumns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'rate', header: 'GST Rate (%)', cell: ({ getValue }) => <span className="font-bold">{String(getValue())}%</span> },
      { accessorKey: 'outputTaxable', header: 'Output Taxable', cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'outputGst', header: 'Output GST', cell: ({ getValue }) => <span className="font-bold tabular-nums text-[#057A70]">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'inputTaxable', header: 'Input Taxable', cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'inputGst', header: 'Input GST (ITC)', cell: ({ getValue }) => <span className="font-bold tabular-nums text-[#374151]">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'netGst', header: 'Net GST', cell: ({ getValue }) => <span className="font-extrabold tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
    ],
    [],
  );

  const hsnColumns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'hsn', header: 'HSN Code', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
      { accessorKey: 'rate', header: 'GST %', cell: ({ getValue }) => `${String(getValue())}%` },
      { accessorKey: 'qty', header: 'Qty' },
      { accessorKey: 'taxable', header: 'Taxable', cell: ({ getValue }) => <span className="tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'gst', header: 'GST', cell: ({ getValue }) => <span className="font-bold tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
      { accessorKey: 'total', header: 'Total', cell: ({ getValue }) => <span className="font-extrabold tabular-nums">{formatCurrency(Number(getValue() || 0))}</span> },
    ],
    [],
  );

  const s = data?.summary || {};

  return (
    <div className="space-y-4">
      <HqPageHeader
        title="GST & Taxation"
        subtitle="Consolidated Output GST, Input Tax Credit (ITC), rate-wise slabs & HSN summary for filing."
        loading={loading}
        onRefresh={() => void load()}
        onExport={() => {
          exportRowsToCsv(
            'hq-gst-slab-summary.csv',
            ['GST Rate %', 'Output Taxable', 'Output GST', 'Input Taxable', 'Input GST', 'Net GST'],
            (data?.slabs || []).map((r) => [r.rate, r.outputTaxable, r.outputGst, r.inputTaxable, r.inputGst, r.netGst]),
          );
          showToast('GST summary exported.');
        }}
      />

      <HqFilterBar
        branches={branches}
        branchId={branchId}
        onBranchChange={setBranchId}
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HqKpiCard label="Output GST" value={formatCurrency(s.outputGst || 0)} sub={`CGST ${formatCurrency(s.cgstOutput || 0)} • SGST ${formatCurrency(s.sgstOutput || 0)}`} tone="teal" />
        <HqKpiCard label="Input GST (ITC)" value={formatCurrency(s.inputGst || 0)} sub={`Taxable: ${formatCurrency(s.inputTaxable || 0)}`} />
        <HqKpiCard label="Net GST Payable" value={formatCurrency(s.netGstPayable || 0)} tone={(s.netGstPayable || 0) > 0 ? 'amber' : 'neutral'} />
        <HqKpiCard label="ITC Carry Forward" value={formatCurrency(s.itcCarryForward || 0)} />
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#1F2937]">Rate-wise GST Slab Summary</h2>
        <DataTable data={data?.slabs || []} columns={slabColumns} loading={loading} emptyText="No GST transactions found." showPagination={false} />
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <h2 className="mb-3 text-sm font-extrabold text-[#1F2937]">HSN Summary (Top 50)</h2>
        <DataTable data={data?.hsnSummary || []} columns={hsnColumns} loading={loading} emptyText="No HSN data found." showPagination={false} />
      </div>
    </div>
  );
};
