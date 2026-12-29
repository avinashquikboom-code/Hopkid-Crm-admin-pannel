import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { RiAddLine, RiCloseLine } from '@/shared/components/FaIcons';
import { DataTable } from '@/shared/components/data-table';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditKpi, AuditStatusBadge, exportWorkbook, FY_OPTIONS } from '../components/AuditShared';

export const AuditPlansPage: React.FC<{ auditType: 'INTERNAL' | 'EXTERNAL_CA' }> = ({ auditType }) => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('audit_compliance', 'canCreate');
  const canEdit = hasPermission('audit_compliance', 'canEdit');

  const isCa = auditType === 'EXTERNAL_CA';
  const [financialYear, setFinancialYear] = useState('ALL');
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [branches, setBranches] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [fy, setFy] = useState(FY_OPTIONS[0]);
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');
  const [planBranchId, setPlanBranchId] = useState('');
  const [leadAuditor, setLeadAuditor] = useState('');
  const [scope, setScope] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [meta, res] = await Promise.all([
        auditApi.meta(),
        auditApi.plans({ auditType, financialYear, branchId, status, search }),
      ]);
      setBranches(meta.branches || []);
      setUsers(meta.users || []);
      setRows(res.items || []);
      setSummary(res.summary || {});
    } catch (err: any) {
      showToast(err?.message || 'Failed to load audit plans.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [auditType, financialYear, branchId, status, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await auditApi.createPlan({
        title,
        auditType,
        financialYear: fy,
        periodFrom,
        periodTo,
        branchId: planBranchId || null,
        leadAuditor,
        scope,
      });
      showToast('Audit plan created.');
      setDrawerOpen(false);
      setTitle('');
      setScope('');
      setPeriodFrom('');
      setPeriodTo('');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create audit plan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const advanceStatus = async (row: any, nextStatus: string) => {
    try {
      await auditApi.updatePlan(row.id, { status: nextStatus });
      showToast(`Audit ${row.code} marked ${nextStatus.replace(/_/g, ' ')}.`);
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update status.', 'error');
    }
  };

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      { accessorKey: 'code', header: 'Audit Code', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
      { accessorKey: 'title', header: 'Audit Title' },
      { accessorKey: 'financialYear', header: 'FY' },
      { accessorKey: 'branchName', header: 'Store / Scope' },
      { id: 'period', header: 'Period', cell: ({ row }) => <span>{row.original.periodFrom || '—'} to {row.original.periodTo || '—'}</span> },
      { accessorKey: 'leadAuditor', header: isCa ? 'CA / Reviewer' : 'Lead Auditor' },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <AuditStatusBadge status={String(getValue())} /> },
      {
        id: 'actions',
        header: 'Workflow',
        cell: ({ row }) => {
          if (!canEdit) return <span className="text-[11px] text-[#9CA3AF]">View only</span>;
          const st = row.original.status;
          if (st === 'PLANNED') {
            return <button type="button" onClick={() => void advanceStatus(row.original, 'IN_PROGRESS')} className="h-7 cursor-pointer rounded-lg bg-[#EBF7F4] px-2.5 text-[11px] font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white">Start</button>;
          }
          if (st === 'IN_PROGRESS') {
            return <button type="button" onClick={() => void advanceStatus(row.original, isCa ? 'COMPLETED' : 'SUBMITTED_FOR_CA')} className="h-7 cursor-pointer rounded-lg bg-[#3C9F89] px-2.5 text-[11px] font-bold text-white hover:bg-[#318572]">{isCa ? 'Complete' : 'Submit to CA'}</button>;
          }
          if (st === 'SUBMITTED_FOR_CA') {
            return <button type="button" onClick={() => void advanceStatus(row.original, 'COMPLETED')} className="h-7 cursor-pointer rounded-lg bg-[#3C9F89] px-2.5 text-[11px] font-bold text-white hover:bg-[#318572]">Mark Complete</button>;
          }
          return <span className="text-[11px] font-semibold text-emerald-700">Signed Off</span>;
        },
      },
    ],
    [canEdit, isCa],
  );

  return (
    <div className="space-y-4">
      <AuditHeader
        title={isCa ? 'External / CA Audit' : 'Internal Audit'}
        subtitle={
          isCa
            ? 'Plan statutory/external CA reviews, submit records for verification, and track review completion.'
            : 'Schedule HQ and store-level internal financial audits by financial year and period.'
        }
        badge={isCa ? 'CA Review' : 'Internal Control'}
        loading={loading}
        onRefresh={() => void load()}
        onExportExcel={() => {
          exportWorkbook(`${isCa ? 'ca-audits' : 'internal-audits'}.xlsx`, [{ name: 'Audit Plans', rows }]);
          showToast('Audit plans exported to Excel.');
        }}
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#318572]"
            >
              <RiAddLine className="h-4 w-4" />
              New Audit Plan
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Financial Year</label>
          <select value={financialYear} onChange={(e) => setFinancialYear(e.target.value)} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
            <option value="ALL">All Years</option>
            {FY_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Branch Scope</label>
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
            <option value="">All Branches (HQ)</option>
            {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
            <option value="ALL">All</option>
            <option value="PLANNED">Planned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="SUBMITTED_FOR_CA">Submitted for CA</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#6B7280] uppercase">Search</label>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Code, title, auditor..." className="h-9 w-full rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AuditKpi label="Total Plans" value={summary.total || 0} />
        <AuditKpi label="In Progress" value={summary.inProgress || 0} tone="teal" />
        <AuditKpi label="Submitted for CA" value={summary.submitted || 0} tone="amber" />
        <AuditKpi label="Completed" value={summary.completed || 0} tone="teal" />
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable data={rows} columns={columns} loading={loading} emptyText="No audit plans created yet." showPagination={false} />
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
          <form onSubmit={handleCreate} className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <h2 className="text-base font-extrabold text-[#1F2937]">{isCa ? 'New External / CA Audit' : 'New Internal Audit'}</h2>
              <button type="button" onClick={() => setDrawerOpen(false)} className="cursor-pointer rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Audit Title *</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isCa ? 'e.g. FY 2026-27 Statutory CA Audit' : 'e.g. Q3 Store Cash & Stock Internal Audit'} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold outline-none focus:border-[#3C9F89]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-[#374151]">Financial Year</label>
                  <select value={fy} onChange={(e) => setFy(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold">
                    {FY_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#374151]">Branch Scope</label>
                  <select value={planBranchId} onChange={(e) => setPlanBranchId(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold">
                    <option value="">All Branches (HQ)</option>
                    {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-[#374151]">Period From</label>
                  <input type="date" value={periodFrom} onChange={(e) => setPeriodFrom(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#374151]">Period To</label>
                  <input type="date" value={periodTo} onChange={(e) => setPeriodTo(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#374151]">{isCa ? 'Assigned CA / Reviewer' : 'Lead Auditor'}</label>
                <input list="auditor-users" value={leadAuditor} onChange={(e) => setLeadAuditor(e.target.value)} placeholder="Select or type name" className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" />
                <datalist id="auditor-users">{users.map((u) => <option key={u.id} value={u.name}>{u.role}</option>)}</datalist>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#374151]">Audit Scope & Objectives</label>
                <textarea rows={3} value={scope} onChange={(e) => setScope(e.target.value)} placeholder="GST, invoices, bank reconciliation, physical stock..." className="w-full rounded-xl border border-[#D1D5DB] p-3 font-semibold" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3.5">
              <button type="button" onClick={() => setDrawerOpen(false)} className="h-9 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#374151]">Cancel</button>
              <button type="submit" disabled={saving} className="h-9 cursor-pointer rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white hover:bg-[#318572] disabled:opacity-50">{saving ? 'Creating...' : 'Create Plan'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
