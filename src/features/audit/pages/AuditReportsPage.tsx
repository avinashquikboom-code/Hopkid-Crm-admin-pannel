import React, { useEffect, useState } from 'react';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditKpi, exportWorkbook, FY_OPTIONS } from '../components/AuditShared';

export const AuditReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const [financialYear, setFinancialYear] = useState(FY_OPTIONS[0]);
  const [branchId, setBranchId] = useState('');
  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [meta, res] = await Promise.all([auditApi.meta(), auditApi.report({ financialYear, branchId })]);
      setBranches(meta.branches || []);
      setReport(res);
    } catch (err: any) {
      showToast(err?.message || 'Failed to generate consolidated audit report.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [financialYear, branchId]);

  const handleExportExcel = () => {
    if (!report) return;
    exportWorkbook(`hopkid-audit-report-${financialYear.replace(/\s+/g, '-')}.xlsx`, [
      { name: 'Executive Summary', rows: [{ ...report.profitAndLoss, ...report.gstSummary, GeneratedAt: report.generatedAt, FinancialYear: report.financialYear }] },
      { name: 'GST Discrepancies', rows: report.gstDiscrepancies || [] },
      { name: 'Sales-Purchase Exceptions', rows: report.purchaseSalesDiscrepancies || [] },
      { name: 'Expense Flags', rows: report.expenseFlags || [] },
      { name: 'Stock Variances', rows: report.stockVariances || [] },
      { name: 'Findings', rows: report.findings || [] },
      { name: 'Compliance', rows: report.compliance || [] },
    ]);
    showToast('Consolidated Audit Report workbook exported (.xlsx).');
  };

  const pl = report?.profitAndLoss || {};
  const gst = report?.gstSummary || {};

  return (
    <div className="space-y-4">
      <AuditHeader
        title="Audit Reports & Export"
        subtitle="Generate consolidated statutory/internal audit packs in multi-sheet Excel (.xlsx) or printable PDF."
        loading={loading}
        onRefresh={() => void load()}
        onPrintPdf={() => window.print()}
        onExportExcel={handleExportExcel}
      />

      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-2 no-print">
        <select value={financialYear} onChange={(e) => setFinancialYear(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          {FY_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          <option value="">All Branches (Consolidated HQ)</option>
          {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AuditKpi label="Total Revenue" value={formatCurrency(pl.totalRevenue || 0)} tone="teal" />
        <AuditKpi label="Net Profit" value={formatCurrency(pl.netProfit || 0)} />
        <AuditKpi label="Net GST Payable" value={formatCurrency(gst.netGstPayable || 0)} tone="amber" />
        <AuditKpi label="Open Findings" value={report?.findingsSummary?.open || 0} tone={(report?.findingsSummary?.open || 0) > 0 ? 'rose' : 'teal'} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs text-xs space-y-2">
          <h2 className="text-sm font-extrabold text-[#1F2937]">Verification Summary</h2>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Audit Plans (Total / Completed)</span><strong>{report?.auditPlansSummary?.total || 0} / {report?.auditPlansSummary?.completed || 0}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>GST Mismatches</span><strong>{report?.gstDiscrepancies?.length || 0}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Purchase / Sales Exceptions</span><strong>{report?.purchaseSalesSummary?.discrepanciesFound || 0}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Bank Pending Reconciliation</span><strong>{report?.paymentBankSummary?.pendingCount || 0}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Expense Flags</span><strong>{report?.expenseSummary?.flaggedCount || 0}</strong></div>
          <div className="flex justify-between py-1"><span>Inventory Stock Variances</span><strong>{report?.stockAuditSummary?.variances || 0}</strong></div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs text-xs space-y-2">
          <h2 className="text-sm font-extrabold text-[#1F2937]">Compliance & Observations</h2>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Compliance Completed</span><strong>{report?.complianceSummary?.completed || 0} / {report?.complianceSummary?.total || 0}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Compliance Overdue</span><strong className="text-rose-600">{report?.complianceSummary?.overdue || 0}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Total Observations</span><strong>{report?.findingsSummary?.total || 0}</strong></div>
          <div className="flex justify-between py-1 border-b border-[#F3F4F6]"><span>Critical Open Findings</span><strong className="text-rose-600">{report?.findingsSummary?.critical || 0}</strong></div>
          <div className="flex justify-between py-1"><span>Report Financial Year</span><strong>{report?.financialYear || financialYear}</strong></div>
        </div>
      </div>
    </div>
  );
};
