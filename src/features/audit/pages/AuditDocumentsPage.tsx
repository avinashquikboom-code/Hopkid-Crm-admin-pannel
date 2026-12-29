import React, { useEffect, useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { RiAddLine, RiCloseLine } from '@/shared/components/FaIcons';
import { DataTable } from '@/shared/components/data-table';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { auditApi } from '../api';
import { AuditHeader, AuditStatusBadge, exportWorkbook, FY_OPTIONS } from '../components/AuditShared';

export const AuditDocumentsPage: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('audit_compliance', 'canCreate');

  const [category, setCategory] = useState('ALL');
  const [accessLevel, setAccessLevel] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState('EVIDENCE');
  const [fy, setFy] = useState(FY_OPTIONS[0]);
  const [access, setAccess] = useState('CA_REVIEW');
  const [linkedRef, setLinkedRef] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await auditApi.documents({ category, accessLevel, search });
      setRows(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load audit documents.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [category, accessLevel, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await auditApi.createDocument({ title, category: cat, financialYear: fy, accessLevel: access, linkedRef, fileUrl, notes });
      showToast('Supporting document recorded.');
      setOpen(false);
      setTitle('');
      setFileUrl('');
      setLinkedRef('');
      setNotes('');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to add document.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const cols = useMemo<ColumnDef<any>[]>(() => [
    { accessorKey: 'code', header: 'Doc ID', cell: ({ getValue }) => <span className="font-mono font-bold text-[#3C9F89]">{String(getValue())}</span> },
    { accessorKey: 'title', header: 'Document Title' },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'financialYear', header: 'FY' },
    { accessorKey: 'linkedRef', header: 'Linked Ref' },
    { accessorKey: 'accessLevel', header: 'Access Control', cell: ({ getValue }) => <AuditStatusBadge status={String(getValue())} /> },
    { accessorKey: 'uploadedBy', header: 'Uploaded By' },
    {
      accessorKey: 'fileUrl',
      header: 'File',
      cell: ({ getValue }) => {
        const url = String(getValue() || '').trim();
        return url ? <a href={url} target="_blank" rel="noreferrer" className="font-bold text-[#3C9F89] underline">Open</a> : <span className="text-[#9CA3AF]">—</span>;
      },
    },
  ], []);

  return (
    <div className="space-y-4">
      <AuditHeader
        title="Audit Documents & Evidence"
        subtitle="Controlled repository of supporting vouchers, bank statements, GST returns & CA evidence files."
        loading={loading}
        onRefresh={() => void load()}
        onExportExcel={() => {
          exportWorkbook('audit-documents-register.xlsx', [{ name: 'Documents', rows }]);
          showToast('Document register exported.');
        }}
        actions={
          canCreate && (
            <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 text-xs font-extrabold text-white hover:bg-[#318572]">
              <RiAddLine className="h-4 w-4" />
              Add Evidence
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-2xs sm:grid-cols-3">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          <option value="ALL">All Categories</option>
          <option value="EVIDENCE">Evidence</option>
          <option value="BANK_STATEMENT">Bank Statement</option>
          <option value="GST_RETURN">GST Return</option>
          <option value="INVOICE_COPY">Invoice Copy</option>
          <option value="CA_REPORT">CA Report</option>
        </select>
        <select value={accessLevel} onChange={(e) => setAccessLevel(e.target.value)} className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold">
          <option value="ALL">All Access Levels</option>
          <option value="INTERNAL">Internal Only</option>
          <option value="CA_REVIEW">CA Review</option>
          <option value="RESTRICTED">Restricted</option>
        </select>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, ID, ref..." className="h-9 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] px-3 text-xs font-semibold" />
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <DataTable data={rows} columns={cols} loading={loading} emptyText="No audit evidence documents added yet." showPagination={false} />
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
          <form onSubmit={handleSave} className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <h2 className="text-base font-extrabold text-[#1F2937]">Add Audit Evidence</h2>
              <button type="button" onClick={() => setOpen(false)} className="cursor-pointer rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"><RiCloseLine className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div><label className="mb-1 block font-bold">Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="mb-1 block font-bold">Category</label><select value={cat} onChange={(e) => setCat(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold"><option value="EVIDENCE">Evidence</option><option value="BANK_STATEMENT">Bank Statement</option><option value="GST_RETURN">GST Return</option><option value="INVOICE_COPY">Invoice Copy</option><option value="CA_REPORT">CA Report</option></select></div>
                <div><label className="mb-1 block font-bold">Access Level</label><select value={access} onChange={(e) => setAccess(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold"><option value="INTERNAL">Internal Only</option><option value="CA_REVIEW">CA Review</option><option value="RESTRICTED">Restricted</option></select></div>
              </div>
              <div><label className="mb-1 block font-bold">Financial Year</label><select value={fy} onChange={(e) => setFy(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold">{FY_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}</select></div>
              <div><label className="mb-1 block font-bold">Linked Audit / Finding / Invoice Ref</label><input value={linkedRef} onChange={(e) => setLinkedRef(e.target.value)} className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" /></div>
              <div><label className="mb-1 block font-bold">Secure File URL (S3 / Drive)</label><input type="url" value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="https://..." className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 font-semibold" /></div>
              <div><label className="mb-1 block font-bold">Notes</label><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-[#D1D5DB] p-3 font-semibold" /></div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3.5">
              <button type="button" onClick={() => setOpen(false)} className="h-9 cursor-pointer rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="h-9 cursor-pointer rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Save Document'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
