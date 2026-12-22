import React, { useEffect, useState } from 'react';
import { RiAddLine, RiDeleteBinLine, RiSaveLine } from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { usersApi } from '@/features/users/api';
import type { Role, UserRow } from '@/schemas';

// role_id and branch_id of 0 mean "first option in the list", which is what the selects show.
const EMPTY_FORM = { username: '', name: '', email: '', password: '', role_id: 0, branch_id: 0, active: 1 };

export const UserCreationPage: React.FC = () => {
  const { branches } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);

  const load = async () => {
    const [users, { items: roles }] = await Promise.all([usersApi.list(), usersApi.listRoles()]);
    setUsers(users);
    setRoles(roles);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await usersApi.create({ ...form, role_id: form.role_id || roles[0]?.id || 0, branch_id: form.branch_id || branches[0]?.id });
      showToast('User created');
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create user', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this user?')) return;
    try {
      await usersApi.remove(id);
      showToast('User deleted');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete user', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">User Creation</h1>
          <p className="text-xs font-semibold text-[#545454]">Create staff accounts, assign roles and branch access</p>
        </div>
        <button type="button" onClick={() => setShowModal(true)} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          <RiAddLine className="h-4 w-4" />
          New User
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Username</th>
              <th className="px-4 py-3 font-extrabold">Name</th>
              <th className="px-4 py-3 font-extrabold">Email</th>
              <th className="px-4 py-3 font-extrabold">Role</th>
              <th className="px-4 py-3 font-extrabold">Default Branch</th>
              <th className="px-4 py-3 font-extrabold">Status</th>
              <th className="px-4 py-3 text-right font-extrabold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-bold text-[#057A70]">{u.username}</td>
                <td className="px-4 py-3 font-extrabold">{u.name}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{u.role_name}</td>
                <td className="px-4 py-3">{branches.find((b) => b.id === u.branch_id)?.name || 'All'}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${u.active ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-rose-50 text-[#DB1215]'}`}>
                    {u.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => handleDelete(u.id)} className="rounded-lg p-1.5 text-[#545454] hover:bg-rose-50 hover:text-[#DB1215]">
                    <RiDeleteBinLine className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-3xl border border-[#EBEBEB] bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-lg font-extrabold">Create CRM User</h2>
            <input required placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            <input required type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            <select value={form.role_id || roles[0]?.id || ''} onChange={(e) => setForm({ ...form, role_id: Number(e.target.value) })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <select value={form.branch_id || branches[0]?.id || ''} onChange={(e) => setForm({ ...form, branch_id: Number(e.target.value) })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white">Create User</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

