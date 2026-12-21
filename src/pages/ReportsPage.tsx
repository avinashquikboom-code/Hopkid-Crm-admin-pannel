import React, { useEffect, useState } from 'react';
import { RiDownload2Line, RiPrinterLine } from '../components/common/FaIcons';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

const REPORT_TABS: Record<string, Array<{ key: string; label: string }>> = {
  Sales: [
    { key: 'daily-sales-summary', label: 'Daily Sales Summary' },
    { key: 'sales-item-register', label: 'Sales and Item Register' },
    { key: 'sales-item-register-brand', label: 'Sales and Item Register Brand Wise' },
    { key: 'sales-return-item-register', label: 'Sales and Return Item Register' },
    { key: 'sales-return-item-register-brand', label: 'Sales and Return Item Register Brand Wise' },
    { key: 'sales-summary-brand', label: 'Sales Summary Brand Wise' },
  ],
  Purchase: [
    { key: 'purchase-summary', label: 'Purchase Summary' },
    { key: 'purchase-item-register', label: 'Purchase Item Register' },
  ],
  Inventory: [
    { key: 'stock-summary', label: 'Stock Summary' },
    { key: 'low-stock-alert', label: 'Low Stock Alert' },
    { key: 'stock-movements', label: 'Stock Movements' },
  ],
  Other: [
    { key: 'expense-summary', label: 'Expense Summary' },
    { key: 'customer-loyalty-summary', label: 'Customer Loyalty Summary' },
    { key: 'payment-mode-summary', label: 'Payment Mode Summary' },
  ],
  Vasy: [
    { key: 'vasy-gst-summary', label: 'GST Tax Summary' },
    { key: 'vasy-daybook', label: 'Vasy Daybook Ledger' },
  ],
};

export const ReportsPage: React.FC = () => {
  const { activeBranchId } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('Sales');
  const [selectedReport, setSelectedReport] = useState<string>('daily-sales-summary');
  const [fromDate, setFromDate] = useState('2026-04-01');
  const [toDate, setToDate] = useState('2027-03-31');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const runReport = async (reportKey = selectedReport) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ report: reportKey, fromDate, toDate });
      if (activeBranchId) qs.set('branchId', String(activeBranchId));
      const res = await apiRequest<{ rows: any[] }>(`/reports/run?${qs.toString()}`);
      setRows(res.rows || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runReport(selectedReport);
  }, [selectedReport, fromDate, toDate, activeBranchId]);

  const exportCsv = () => {
    if (rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedReport}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Reports Center</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Live SQL-backed Sales, Purchase, Inventory, Other & Vasy analytics
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={exportCsv} className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold hover:bg-[#EBF7F4]">
            <RiDownload2Line className="h-4 w-4 text-[#3BA38B]" /> Export CSV
          </button>
          <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
            <RiPrinterLine className="h-4 w-4" /> Print
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#EBEBEB] pb-2 no-print">
        {Object.keys(REPORT_TABS).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setActiveTab(tab);
              setSelectedReport(REPORT_TABS[tab][0].key);
            }}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
              activeTab === tab
                ? 'bg-[#3BA38B] text-white'
                : 'bg-white border border-[#EBEBEB] text-[#545454] hover:bg-[#EBF7F4]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Sub-report Pills + Date Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-3.5 no-print">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TABS[activeTab].map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setSelectedReport(r.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                selectedReport === r.key
                  ? 'bg-[#EBF7F4] text-[#057A70] border border-[#3BA38B]/40'
                  : 'bg-[#F8F8F8] text-[#545454] hover:bg-[#EBF7F4]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-2.5 py-1.5 font-semibold" />
          <span className="font-bold text-[#545454]">to</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-2.5 py-1.5 font-semibold" />
        </div>
      </div>

      {/* Report Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                {columns.map((col) => (
                  <th key={col} className="px-4 py-3 font-extrabold text-[#545454] uppercase">
                    {col.replace(/_/g, ' ')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                <tr><td colSpan={Math.max(1, columns.length)} className="py-8 text-center text-[#545454]">Running report...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={Math.max(1, columns.length)} className="py-8 text-center text-[#545454]">No records matched the selected filters.</td></tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F8F8F8]">
                    {columns.map((col) => (
                      <td key={col} className="px-4 py-2.5 font-semibold text-[#242424]">
                        {typeof row[col] === 'number' ? Number(row[col]).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : String(row[col] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
