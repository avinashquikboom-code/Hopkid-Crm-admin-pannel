import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RiAddLine,
  RiArrowLeftLine,
  RiDeleteBinLine,
  RiDownload2Line,
  RiEditLine,
  RiMailLine,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiUser3Line,
  RiWhatsappLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { usersApi, type RoleFullRecord } from '@/features/users/api';
import { inventoryApi } from '@/features/inventory/api';

interface UserFormState {
  company_name: string;
  branch_id: string;
  role_id: string;
  name: string;
  username: string;
  password: string;
  mobile: string;
  alt_mobile: string;
  email: string;
  gender: 'Male' | 'Female';
  dob: string;
  address: string;
  profile_image: string;
  active: boolean;
}

const EMPTY_FORM: UserFormState = {
  company_name: 'Hopkid Retail',
  branch_id: '',
  role_id: '',
  name: '',
  username: '',
  password: '',
  mobile: '',
  alt_mobile: '',
  email: '',
  gender: 'Male',
  dob: '',
  address: '',
  profile_image: '',
  active: true,
};

export const UserCreationPage: React.FC = () => {
  const { branches } = useAuth();
  const { showToast } = useToast();

  const [view, setView] = useState<'LIST' | 'FORM'>('LIST');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [users, setUsers] = useState<Array<Record<string, any>>>([]);
  const [roles, setRoles] = useState<RoleFullRecord[]>([]);

  // List controls
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<UserFormState>(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([usersApi.listFull(), usersApi.listRolesFull()]);
      setUsers(uRes.items || []);
      setRoles(rRes.items || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      `${u.company_name || ''} ${u.branch_name || ''} ${u.role_name || ''} ${u.name || ''} ${u.username || ''} ${u.mobile || ''} ${u.alt_mobile || ''} ${u.email || ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [users, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      branch_id: branches[0] ? String(branches[0].id) : '',
      role_id: roles[0] ? String(roles[0].id) : '',
    });
    setView('FORM');
  };

  const openEdit = (u: Record<string, any>) => {
    setEditingId(Number(u.id));
    setForm({
      company_name: u.company_name || 'Hopkid Retail',
      branch_id: u.branch_id ? String(u.branch_id) : '',
      role_id: u.role_id ? String(u.role_id) : '',
      name: u.name || '',
      username: u.username || '',
      password: '',
      mobile: u.mobile || '',
      alt_mobile: u.alt_mobile || '',
      email: u.email || '',
      gender: u.gender === 'Female' ? 'Female' : 'Male',
      dob: u.dob || '',
      address: u.address || '',
      profile_image: u.profile_image || '',
      active: Boolean(u.active),
    });
    setView('FORM');
  };

  const handleImageUpload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }
    setUploadingImg(true);
    try {
      const url = await inventoryApi.uploadProductImage(file);
      if (url) setForm((p) => ({ ...p, profile_image: String(url) }));
      showToast('Profile image uploaded');
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload image', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    if (!form.role_id || !form.username.trim() || !form.name.trim() || !form.email.trim()) {
      showToast('Company, Branch, Role, Display Name, Username, and Email are required.', 'error');
      return;
    }
    if (!editingId && !form.password.trim()) {
      showToast('Password is required for a new user.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        company_name: form.company_name.trim(),
        branch_id: form.branch_id ? Number(form.branch_id) : null,
        role_id: Number(form.role_id),
        name: form.name.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        mobile: form.mobile.trim(),
        alt_mobile: form.alt_mobile.trim(),
        gender: form.gender,
        dob: form.dob,
        address: form.address.trim(),
        profile_image: form.profile_image,
        active: form.active,
      };
      if (form.password.trim()) payload.password = form.password.trim();

      if (editingId) {
        await usersApi.updateFull(editingId, payload);
        showToast('User updated successfully');
      } else {
        await usersApi.createFull(payload);
        showToast('User created successfully');
      }
      await load();
      setView('LIST');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u: Record<string, any>) => {
    if (!window.confirm(`Delete user "${u.name}" (${u.username})?`)) return;
    try {
      await usersApi.remove(Number(u.id));
      showToast('User deleted');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete user', 'error');
    }
  };

  const exportCsv = () => {
    const header = ['Company', 'Branch', 'Role', 'Display Name', 'Username', 'Mobile No', 'Alt Mobile No', 'Email', 'Status'];
    const rows = filtered.map((u) => [
      u.company_name || 'Hopkid Retail',
      u.branch_name || branches.find((b: any) => b.id === u.branch_id)?.name || 'All',
      u.role_name || '',
      u.name || '',
      u.username || '',
      u.mobile || '',
      u.alt_mobile || '',
      u.email || '',
      u.active ? 'Active' : 'Inactive',
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendWhatsApp = () => {
    const clean = form.mobile.replace(/\D/g, '');
    if (clean.length < 10) {
      showToast('Enter a valid Mobile No to send WhatsApp.', 'error');
      return;
    }
    const msg = encodeURIComponent(
      `Welcome to Hopkid ERP, ${form.name || form.username}! Your username is: ${form.username}.`,
    );
    window.open(`https://wa.me/91${clean.slice(-10)}?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = () => {
    if (!form.email.trim()) {
      showToast('Enter a valid Email address first.', 'error');
      return;
    }
    const subject = encodeURIComponent('Your Hopkid ERP Account');
    const body = encodeURIComponent(
      `Hello ${form.name || form.username},\n\nYour Hopkid ERP account has been created.\nUsername: ${form.username}\n`,
    );
    window.location.href = `mailto:${encodeURIComponent(form.email.trim())}?subject=${subject}&body=${body}`;
  };

  if (view === 'FORM') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#A7144C]">
              {editingId ? 'Edit User' : 'Add New User'}
            </h1>
            <p className="text-xs font-semibold text-[#6B7280]">
              Home &rarr; User Management &rarr; {editingId ? 'Edit User' : 'Add New User'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView('LIST')}
            className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer"
          >
            <RiArrowLeftLine className="h-4 w-4" />
            Back to List
          </button>
        </div>

        <form onSubmit={handleSave} className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs">
            {/* Row 1 */}
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Company <span className="text-[#A7144C]">*</span></span>
              <input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Branch <span className="text-[#A7144C]">*</span></span>
              <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]">
                <option value="">-- Select Branch --</option>
                {branches.map((b: any) => (
                  <option key={b.id} value={String(b.id)}>{b.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 font-bold text-[#545454]">
              <span>User Role <span className="text-[#A7144C]">*</span></span>
              <select value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]">
                <option value="">-- Select Role --</option>
                {roles.map((r) => (
                  <option key={r.id} value={String(r.id)}>{r.name}</option>
                ))}
              </select>
            </label>

            {/* Row 2 */}
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Display Name <span className="text-[#A7144C]">*</span></span>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>
            <label className="space-y-1 font-bold text-[#545454]">
              <span>User Name <span className="text-[#A7144C]">*</span></span>
              <input required disabled={editingId !== null} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="login username" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424] disabled:opacity-60" />
            </label>
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Password {editingId ? '(optional)' : <span className="text-[#A7144C]">*</span>}</span>
              <input type="password" required={!editingId} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={editingId ? 'Leave blank to keep unchanged' : 'Enter password'} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>

            {/* Row 3 */}
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Mobile No</span>
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="10-digit mobile" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Alternative Mobile No</span>
              <input value={form.alt_mobile} onChange={(e) => setForm({ ...form, alt_mobile: e.target.value })} placeholder="Optional secondary mobile" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Email <span className="text-[#A7144C]">*</span></span>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="user@hopkid.in" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>

            {/* Row 4 */}
            <div className="space-y-1 font-bold text-[#545454]">
              <span>Gender</span>
              <div className="flex h-10 items-center gap-4 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3">
                {(['Male', 'Female'] as const).map((g) => (
                  <label key={g} className="flex items-center gap-1.5 text-xs font-semibold text-[#242424] cursor-pointer">
                    <input type="radio" name="gender" checked={form.gender === g} onChange={() => setForm({ ...form, gender: g })} className="accent-[#3C9F89]" />
                    {g}
                  </label>
                ))}
              </div>
            </div>
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Date of Birth</span>
              <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>
            <label className="space-y-1 font-bold text-[#545454]">
              <span>Address</span>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Complete address" className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424]" />
            </label>

            {/* Row 5 */}
            <div className="space-y-1 font-bold text-[#545454]">
              <span>Profile Image</span>
              <div className="flex items-center gap-3">
                {form.profile_image ? (
                  <img src={form.profile_image} alt="Profile" className="h-10 w-10 rounded-full object-cover border border-[#EBEBEB]" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EBF7F4] text-[#057A70]">
                    <RiUser3Line className="h-5 w-5" />
                  </div>
                )}
                <input type="file" accept="image/*" disabled={uploadingImg} onChange={(e) => void handleImageUpload(e.target.files?.[0])} className="text-[11px]" />
              </div>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-bold text-[#242424] cursor-pointer">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[#3C9F89]" />
                Is Active
              </label>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EBEBEB] pt-4">
            <button type="submit" disabled={saving} className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] disabled:opacity-60 cursor-pointer">
              {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button type="button" onClick={handleSendWhatsApp} className="flex items-center gap-1.5 rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-white hover:bg-[#16A34A] cursor-pointer">
              <RiWhatsappLine className="h-4 w-4" />
              Send WhatsApp
            </button>
            <button type="button" onClick={handleSendEmail} className="flex items-center gap-1.5 rounded-xl bg-[#057A70] px-4 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer">
              <RiMailLine className="h-4 w-4" />
              Send Email
            </button>
            <button type="button" onClick={() => setView('LIST')} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC] cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#A7144C]">User List</h1>
          <p className="text-xs font-semibold text-[#545454]">Manage staff accounts, roles, branches, and contact details</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={exportCsv} className="flex items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-white px-3.5 py-2 text-xs font-bold text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer">
            <RiDownload2Line className="h-4 w-4" />
            Export Excel
          </button>
          <button type="button" onClick={openCreate} className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70] cursor-pointer">
            <RiAddLine className="h-4 w-4" />
            Add New User
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full max-w-sm">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search user, role, branch, mobile..." className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white" />
          </div>
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="h-9 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-bold">
            <option value={10}>10 entries</option>
            <option value={25}>25 entries</option>
            <option value={50}>50 entries</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] bg-[#FAF5E9] text-[10px] font-extrabold uppercase tracking-wide text-[#A7144C]">
                <th className="px-3 py-2.5 w-24">Actions</th>
                <th className="px-3 py-2.5">Company</th>
                <th className="px-3 py-2.5">Branch</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Display Name</th>
                <th className="px-3 py-2.5">Mobile No</th>
                <th className="px-3 py-2.5">Alt. Mobile No</th>
                <th className="px-3 py-2.5 text-center">Is Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                <tr><td colSpan={8} className="py-10 text-center text-[#545454]">Loading users...</td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={8} className="py-10 text-center text-[#6B7280]">No users found.</td></tr>
              ) : (
                paged.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => openEdit(u)} title="Edit" className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer"><RiEditLine className="h-4 w-4" /></button>
                        <button type="button" onClick={() => void handleDelete(u)} title="Delete" className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"><RiDeleteBinLine className="h-4 w-4" /></button>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#545454]">{u.company_name || 'Hopkid Retail'}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#242424]">{u.branch_name || branches.find((b: any) => b.id === u.branch_id)?.name || 'All'}</td>
                    <td className="px-3 py-2.5 font-bold text-[#057A70]">{u.role_name || '—'}</td>
                    <td className="px-3 py-2.5 font-extrabold text-[#242424]">{u.name}</td>
                    <td className="px-3 py-2.5 tabular-nums font-semibold">{u.mobile || '—'}</td>
                    <td className="px-3 py-2.5 tabular-nums text-[#545454]">{u.alt_mobile || '—'}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${u.active ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-rose-50 text-[#DB1215]'}`}>
                        {u.active ? 'Yes' : 'No'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-[#545454]">
          <span>{filtered.length} user(s) · Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer">Prev</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[#EBEBEB] px-3 py-1 disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
};
