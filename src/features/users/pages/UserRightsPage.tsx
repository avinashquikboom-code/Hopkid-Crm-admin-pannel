import React, { useEffect, useState } from 'react';
import { RiAddLine, RiDeleteBinLine, RiSaveLine } from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { usersApi } from '@/features/users/api';
import type { PermissionSet, Role } from '@/schemas';

const NO_ACCESS: PermissionSet = { canView: false, canCreate: false, canEdit: false, canDelete: false };

export const UserRightsPage: React.FC = () => {
  const { showToast } = useToast();
  const [roles, setRoles] = useState<Role[]>([]);
  const [modules, setModules] = useState<string[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number>(0);
  const [matrix, setMatrix] = useState<Record<string, PermissionSet>>({});

  const load = async (keepRoleId?: number) => {
    const { items, modules } = await usersApi.listRoles();
    setRoles(items);
    setModules(modules);
    const role = items.find((r) => r.id === keepRoleId) ?? items[0];
    if (role) selectRole(role, modules);
  };

  const selectRole = (role: Role, mods = modules) => {
    setSelectedRoleId(role.id);
    setMatrix(Object.fromEntries(mods.map((m) => [m, { ...NO_ACCESS, ...role.permissions[m] }])));
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const savePermissions = async () => {
    if (!selectedRoleId) return;
    try {
      await usersApi.updatePermissions(selectedRoleId, matrix);
      showToast('Role permissions updated');
      await load(selectedRoleId);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update permissions', 'error');
    }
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
                {(['canView', 'canCreate', 'canEdit', 'canDelete'] as const).map((field) => (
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

