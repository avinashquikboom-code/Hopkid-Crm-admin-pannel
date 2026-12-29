import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { RiAddLine, RiCloseLine } from '@/shared/components/FaIcons';
import { DataTable } from '@/shared/components/data-table';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditKpi, AuditStatusBadge, exportWorkbook, SeverityBadge } from '../components/AuditShared';

export const AuditFindingsPage: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('audit_compliance', 'canCreate');
  const canEdit = hasPermission('audit_compliance', 'canEdit');

  const [status, setStatus] = useState('ALL');
  const [severity, setSeverity] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [employees, setEmployees] = useState<any[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('GST');
  const [sev, setSev] = useState('MEDIUM');
  const [linkedRef, setLinkedRef] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const [active, setActive] = useState<any | null>(null);
  const [nextStatus, setNextStatus] = useState('IN_PROGRESS');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [comment, setComment] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [meta, res] = await Promise.all([auditApi.meta(), auditApi.findings({ status, severity, search })]);
      setEmployees(meta.employees || []);
      setRows(res.items || []);
      setSummary(res.summary || {});
    } catch (err: any) {
      showToast(err?.message || 'Failed to load audit findings.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [status, severity, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await auditApi.createFinding({ title, category, severity: sev, linkedRef, assignedTo, description });
      showToast('Audit observation recorded.');
      setCreateOpen(false);
      setTitle('');
      setLinkedRef('');
      setDescription('');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create observation.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || saving) return;
    setSaving(true);
    try {
      await auditApi.updateFinding(active.id, { status: nextStatus, correctiveAction, comment });
      showToast(`Updated ${active.code} to ${nextStatus}`);
      setActive(null);
      setComment('');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update finding.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const cols = useMemo<ColumnDef<any>[]>(() => [
    { accessorKey: 'code', header: 'Finding ID', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
    { accessorKey: 'title', header: 'Observation' },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'linkedRef', header: 'Linked Ref' },
    { accessorKey: 'assignedTo', header: 'Assigned To' },
    { accessorKey: 'severity', header: 'Severity', cell: ({ getValue }) => <SeverityBadge severity={String(getValue())} /> },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <AuditStatusBadge status={String(getValue())} /> },
    {
      id: 'action',
      header: 'Review',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => {
            setActive(row.original);
            setNextStatus(row.original.status);
            setCorrectiveAction(row.original.correctiveAction || '');
            setComment('');
          }}
          className="h-7 cursor-pointer rounded-lg border border-[#3C9F89]/35 bg-white px-3 text-[11px] font-bold text-[#057A70] hover:bg-[#EBF7F4]"
        >
          Manage
        </button>
      ),
    },
  ], []);

  return (
    <div className="space-y-4">
      <AuditHeader
        title="Audit Observations & Findings"
        subtitle="Log findings without modifying original invoices or payments. Track Open → In Progress → Resolved → Closed."
        loading={loading}
        onRefresh={() => void load()}
        onPrintPdf={() => window.print()}
        onExportExcel={() => {
          exportWorkbook('audit-observations-findings.xlsx', [{ name: 'Findings', rows }]);
          showToast('Audit findings exported.');
        }}
        actions={
          canCreate && (
            <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#318572]">
              <RiAddLine className="h-4 w-4" />
              Log Observation
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-3 no-print">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          <option value="ALL">All Severities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="CRITICAL">Critical</option>
        </select>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, title, ref..." className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <AuditKpi label="Total" value={summary.total || 0} />
        <AuditKpi label="Open" value={summary.open || 0} tone="amber" />
        <AuditKpi label="In Progress" value={summary.inProgress || 0} tone="teal" />
        <AuditKpi label="Resolved" value={summary.resolved || 0} tone="teal" />
        <AuditKpi label="Critical Open" value={summary.critical || 0} tone={(summary.critical || 0) > 0 ? 'rose' : 'neutral'} />
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable data={rows} columns={cols} loading={loading} emptyText="No audit observations logged yet." showPagination={false} />
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
          <form onSubmit={handleCreate} className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <h2 className="text-base font-extrabold text-[#1F2937]">Log Audit Observation</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div><label className="mb-1 block font-bold">Observation Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="mb-1 block font-bold">Category</label><select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold"><option value="GST">GST</option><option value="SALES">Sales / Invoice</option><option value="PURCHASE">Purchase</option><option value="BANK">Bank / Payment</option><option value="EXPENSE">Expense</option><option value="STOCK">Inventory / Stock</option><option value="TAX">Tax Compliance</option></select></div>
                <div><label className="mb-1 block font-bold">Severity</label><select value={sev} onChange={(e) => setSev(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold"><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="CRITICAL">Critical</option></select></div>
              </div>
              <div><label className="mb-1 block font-bold">Linked Invoice / Bill / Ref</label><input value={linkedRef} onChange={(e) => setLinkedRef(e.target.value)} placeholder="e.g. INV-2026-0001" className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" /></div>
              <div>
                <label className="mb-1 block font-bold">Assign Responsible Employee</label>
                <input list="audit-emps" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} placeholder="Select or type employee" className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" />
                <datalist id="audit-emps">{employees.map((e) => <option key={e.id} value={e.name}>{e.designation}</option>)}</datalist>
              </div>
              <div><label className="mb-1 block font-bold">Details / Observation</label><textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-[#D1D5DB] p-3 font-semibold" /></div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3.5">
              <button type="button" onClick={() => setCreateOpen(false)} className="h-9 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="h-9 cursor-pointer rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Save Observation'}</button>
            </div>
          </form>
        </div>
      )}

      {active && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
          <form onSubmit={handleUpdate} className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div><h2 className="text-base font-extrabold text-[#1F2937]">{active.code}</h2><p className="text-xs text-[#6B7280]">{active.title}</p></div>
              <button type="button" onClick={() => setActive(null)} className="cursor-pointer rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">{active.description || 'No description provided.'}</div>
              <div>
                <label className="mb-1 block font-bold">Status</label>
                <select disabled={!canEdit} value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold">
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed (Approved)</option>
                </select>
              </div>
              <div><label className="mb-1 block font-bold">Corrective Action</label><textarea disabled={!canEdit} rows={2} value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} className="w-full rounded-xl border border-[#D1D5DB] p-3 font-semibold" /></div>
              <div><label className="mb-1 block font-bold">Add Comment</label><textarea disabled={!canEdit} rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Review note or resolution update..." className="w-full rounded-xl border border-[#D1D5DB] p-3 font-semibold" /></div>
              {(active.comments || []).length > 0 && (
                <div className="space-y-2">
                  <p className="font-bold text-[#374151]">Comment History</p>
                  {active.comments.map((c: any, idx: number) => (
                    <div key={idx} className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                      <p className="font-bold text-[#057A70]">{c.by} <span className="font-normal text-[#9CA3AF]">• {new Date(c.at).toLocaleString('en-IN')}</span></p>
                      <p className="mt-0.5 text-[#374151]">{c.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3.5">
              <button type="button" onClick={() => setActive(null)} className="h-9 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold">Close</button>
              {canEdit && <button type="submit" disabled={saving} className="h-9 cursor-pointer rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white disabled:opacity-50">{saving ? 'Updating...' : 'Save Update'}</button>}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
