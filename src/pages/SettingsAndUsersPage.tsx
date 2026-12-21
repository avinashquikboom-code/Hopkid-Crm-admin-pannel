import React, { useEffect, useState } from 'react';
import { RiAddLine, RiDeleteBinLine, RiSaveLine } from '../components/common/FaIcons';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const UserCreationPage: React.FC = () => {
  const { branches } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    username: '',
    name: '',
    email: '',
    password: '',
    role_id: 2,
    branch_id: 1,
    active: 1,
  });

  const load = async () => {
    const [uRes, rRes]: any[] = await Promise.all([apiRequest('/users'), apiRequest('/roles')]);
    setUsers(uRes.items || []);
    setRoles(rRes.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/users', { method: 'POST', body: JSON.stringify(form) });
      showToast('User created');
      setShowModal(false);
      setForm({ username: '', name: '', email: '', password: '', role_id: 2, branch_id: 1, active: 1 });
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create user', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this user?')) return;
    try {
      await apiRequest(`/users/${id}`, { method: 'DELETE' });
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
                <td className="px-4 py-3">{u.branch_name || 'All'}</td>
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
            <select value={form.role_id} onChange={(e) => setForm({ ...form, role_id: Number(e.target.value) })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: Number(e.target.value) })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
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

export const UserRightsPage: React.FC = () => {
  const { showToast } = useToast();
  const [roles, setRoles] = useState<any[]>([]);
  const [modules, setModules] = useState<string[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number>(0);
  const [matrix, setMatrix] = useState<Record<string, { can_view: boolean; can_create: boolean; can_edit: boolean; can_delete: boolean }>>({});

  const load = async () => {
    const res = await apiRequest<{ items: any[]; modules: string[] }>('/roles');
    setRoles(res.items || []);
    setModules(res.modules || []);
    if (res.items?.[0]) selectRole(res.items[0], res.modules || []);
  };

  const selectRole = (role: any, mods = modules) => {
    setSelectedRoleId(role.id);
    const next: typeof matrix = {};
    for (const m of mods) {
      const found = (role.permissions || []).find((p: any) => p.module === m);
      next[m] = {
        can_view: Boolean(found?.can_view),
        can_create: Boolean(found?.can_create),
        can_edit: Boolean(found?.can_edit),
        can_delete: Boolean(found?.can_delete),
      };
    }
    setMatrix(next);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const savePermissions = async () => {
    const payload = modules.map((m) => ({ module: m, ...matrix[m] }));
    await apiRequest(`/roles/${selectedRoleId}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissions: payload }),
    });
    showToast('Role permissions updated');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">User Rights & Permissions</h1>
          <p className="text-xs font-semibold text-[#545454]">Enforce module-level CRUD access by role</p>
        </div>
        <button type="button" onClick={savePermissions} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          <RiSaveLine className="h-4 w-4" /> Save Permissions
        </button>
      </div>

      <div className="flex gap-2">
        {roles.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => selectRole(r)}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold ${
              selectedRoleId === r.id ? 'bg-[#3BA38B] text-white' : 'bg-white border border-[#EBEBEB] text-[#545454]'
            }`}
          >
            {r.name}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Module</th>
              <th className="px-4 py-3 text-center font-extrabold">View</th>
              <th className="px-4 py-3 text-center font-extrabold">Create</th>
              <th className="px-4 py-3 text-center font-extrabold">Edit</th>
              <th className="px-4 py-3 text-center font-extrabold">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {modules.map((m) => (
              <tr key={m}>
                <td className="px-4 py-2.5 font-extrabold uppercase text-[#242424]">{m.replace(/_/g, ' ')}</td>
                {(['can_view', 'can_create', 'can_edit', 'can_delete'] as const).map((field) => (
                  <td key={field} className="px-4 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(matrix[m]?.[field])}
                      onChange={(e) =>
                        setMatrix((prev) => ({
                          ...prev,
                          [m]: { ...prev[m], [field]: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#3BA38B]"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SettingsConfigPage: React.FC<{
  settingKey: string;
  category: string;
  title: string;
  subtitle: string;
}> = ({ settingKey, category, title, subtitle }) => {
  const { showToast } = useToast();
  const [config, setConfig] = useState<Record<string, any>>({});

  useEffect(() => {
    apiRequest<{ settings: Record<string, any> }>('/settings')
      .then((res) => setConfig(res.settings?.[settingKey] || {}))
      .catch(() => {});
  }, [settingKey]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/settings/${settingKey}`, {
        method: 'PUT',
        body: JSON.stringify({ category, value: config }),
      });
      showToast(`${title} saved`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save settings', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
        <p className="text-xs font-semibold text-[#545454]">{subtitle}</p>
      </div>
      <form onSubmit={handleSave} className="max-w-2xl rounded-2xl border border-[#EBEBEB] bg-white p-6 space-y-4">
        {Object.entries(config).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 border-b border-[#EBEBEB] pb-3">
            <label className="text-xs font-extrabold text-[#242424] uppercase">{k.replace(/([A-Z])/g, ' $1')}</label>
            {typeof v === 'boolean' ? (
              <input
                type="checkbox"
                checked={v}
                onChange={(e) => setConfig({ ...config, [k]: e.target.checked })}
                className="h-4 w-4 accent-[#3BA38B]"
              />
            ) : (
              <input
                type="text"
                value={Array.isArray(v) ? v.join(', ') : String(v ?? '')}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    [k]: Array.isArray(v) ? e.target.value.split(',').map((s) => s.trim()) : e.target.value,
                  })
                }
                className="w-72 rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-1.5 text-xs font-semibold"
              />
            )}
          </div>
        ))}
        <div className="flex justify-end">
          <button type="submit" className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
            <RiSaveLine className="h-4 w-4" /> Save Configuration
          </button>
        </div>
      </form>
    </div>
  );
};
