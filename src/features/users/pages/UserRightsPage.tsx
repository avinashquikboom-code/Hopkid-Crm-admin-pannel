import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiArrowLeftLine,
  RiArrowRightSLine,
  RiDeleteBinLine,
  RiEditLine,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiShieldUserLine,
} from '@remixicon/react';
import { useToast } from '@/shared/context/ToastContext';
import {
  usersApi,
  type PermissionRightState,
  type PermissionTreeNode,
  type RoleFullRecord,
} from '@/features/users/api';

const EMPTY_PERM: PermissionRightState = {
  canView: false,
  canCreate: false,
  canEdit: false,
  canDelete: false,
  backdays: 0,
};

type ActionKey = 'canView' | 'canCreate' | 'canEdit' | 'canDelete';

export const UserRightsPage: React.FC = () => {
  const { showToast } = useToast();

  const [view, setView] = useState<'LIST' | 'FORM'>('LIST');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [roles, setRoles] = useState<RoleFullRecord[]>([]);
  const [tree, setTree] = useState<PermissionTreeNode[]>([]);
  const [listSearch, setListSearch] = useState('');

  // Form state
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [roleCode, setRoleCode] = useState('');
  const [roleName, setRoleName] = useState('');
  const [description, setDescription] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [permissions, setPermissions] = useState<Record<string, PermissionRightState>>({});
  const [rights, setRights] = useState<Record<string, PermissionRightState>>({});
  const [permSearch, setPermSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [snapshot, setSnapshot] = useState<string>('');

  const buildInitialMatrix = useCallback(
    (nodes: PermissionTreeNode[], role?: RoleFullRecord | null) => {
      const nextPerms: Record<string, PermissionRightState> = {};
      const nextRights: Record<string, PermissionRightState> = {};
      for (const node of nodes) {
        const savedP = role?.permissions?.[node.key];
        nextPerms[node.key] = { ...EMPTY_PERM, ...(savedP || {}) };
        for (const ch of node.children) {
          const savedR = role?.rights?.[ch.key];
          nextRights[ch.key] = savedR
            ? { ...EMPTY_PERM, ...savedR }
            : { ...nextPerms[node.key] };
        }
      }
      return { nextPerms, nextRights };
    },
    [],
  );

  const loadRoles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await usersApi.listRolesFull();
      setRoles(res.items || []);
      setTree(res.permissionTree || []);
      setExpanded((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const init: Record<string, boolean> = {};
        (res.permissionTree || []).forEach((n) => {
          init[n.key] = true;
        });
        return init;
      });
    } catch (err: any) {
      showToast(err?.message || 'Failed to load roles & permissions', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const openCreateForm = () => {
    setEditingRoleId(null);
    setRoleCode('');
    setRoleName('');
    setDescription('');
    setIsDefault(false);
    const { nextPerms, nextRights } = buildInitialMatrix(tree, null);
    setPermissions(nextPerms);
    setRights(nextRights);
    setPermSearch('');
    setSnapshot(JSON.stringify({ code: '', name: '', description: '', isDefault: false, nextPerms, nextRights }));
    setView('FORM');
  };

  const openEditForm = async (role: RoleFullRecord) => {
    setEditingRoleId(role.id);
    setRoleCode(role.code || '');
    setRoleName(role.name || '');
    setDescription(role.description || '');
    setIsDefault(Boolean(role.is_default));
    const { nextPerms, nextRights } = buildInitialMatrix(tree, role);
    setPermissions(nextPerms);
    setRights(nextRights);
    setPermSearch('');
    setSnapshot(JSON.stringify({ code: role.code || '', name: role.name || '', description: role.description || '', isDefault: Boolean(role.is_default), nextPerms, nextRights }));
    setView('FORM');
  };

  const handleReset = () => {
    if (!snapshot) return;
    const s = JSON.parse(snapshot);
    setRoleCode(s.code);
    setRoleName(s.name);
    setDescription(s.description);
    setIsDefault(s.isDefault);
    setPermissions(s.nextPerms);
    setRights(s.nextRights);
  };

  const toggleParentAction = (node: PermissionTreeNode, action: ActionKey, checked: boolean) => {
    setPermissions((prev) => {
      const cur = { ...EMPTY_PERM, ...prev[node.key], [action]: checked };
      // Deselecting View clears Create/Edit/Delete dependencies? Keep children synced on View
      return { ...prev, [node.key]: cur };
    });
    setRights((prev) => {
      const next = { ...prev };
      for (const ch of node.children) {
        const cur = { ...EMPTY_PERM, ...next[ch.key], [action]: checked };
        if (action === 'canView' && !checked) {
          cur.canCreate = false;
          cur.canEdit = false;
          cur.canDelete = false;
        }
        next[ch.key] = cur;
      }
      return next;
    });
  };

  const toggleChildAction = (node: PermissionTreeNode, childKey: string, action: ActionKey, checked: boolean) => {
    setRights((prev) => {
      const cur = { ...EMPTY_PERM, ...prev[childKey], [action]: checked };
      if (action === 'canView' && !checked) {
        cur.canCreate = false;
        cur.canEdit = false;
        cur.canDelete = false;
      }
      const next = { ...prev, [childKey]: cur };
      const anyChildOn = node.children.some((ch) => Boolean(next[ch.key]?.[action]));
      setPermissions((pPrev) => ({
        ...pPrev,
        [node.key]: { ...EMPTY_PERM, ...pPrev[node.key], [action]: anyChildOn },
      }));
      return next;
    });
  };

  const setParentBackdays = (node: PermissionTreeNode, value: number) => {
    const val = Math.max(0, Math.min(3650, Math.floor(Number(value) || 0)));
    setPermissions((prev) => ({
      ...prev,
      [node.key]: { ...EMPTY_PERM, ...prev[node.key], backdays: val },
    }));
  };

  const setChildBackdays = (childKey: string, value: number) => {
    const val = Math.max(0, Math.min(3650, Math.floor(Number(value) || 0)));
    setRights((prev) => ({
      ...prev,
      [childKey]: { ...EMPTY_PERM, ...prev[childKey], backdays: val },
    }));
  };

  const applyBulkAction = (action: ActionKey | 'CLEAR', value = true) => {
    const nextPerms: Record<string, PermissionRightState> = {};
    const nextRights: Record<string, PermissionRightState> = {};
    for (const node of tree) {
      if (action === 'CLEAR') {
        nextPerms[node.key] = { ...EMPTY_PERM };
        for (const ch of node.children) nextRights[ch.key] = { ...EMPTY_PERM };
      } else {
        const curP = { ...EMPTY_PERM, ...permissions[node.key], [action]: value };
        nextPerms[node.key] = curP;
        for (const ch of node.children) {
          nextRights[ch.key] = { ...EMPTY_PERM, ...rights[ch.key], [action]: value };
        }
      }
    }
    setPermissions(nextPerms);
    setRights(nextRights);
  };

  const handleSave = async () => {
    if (saving) return;
    if (!roleName.trim()) {
      showToast('Role Name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: roleCode.trim().toUpperCase() || undefined,
        name: roleName.trim(),
        description: description.trim(),
        is_default: isDefault,
        permissions,
        rights,
      };
      if (editingRoleId) {
        await usersApi.updateRole(editingRoleId, payload);
        showToast('Role & permissions updated successfully');
      } else {
        await usersApi.createRole(payload);
        showToast('Role created successfully');
      }
      await loadRoles();
      setView('LIST');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save role', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (role: RoleFullRecord) => {
    if (role.name === 'Super Admin') {
      showToast('The Super Admin role cannot be deleted.', 'error');
      return;
    }
    if (role.user_count > 0) {
      showToast(`Reassign ${role.user_count} active user(s) before deleting this role.`, 'error');
      return;
    }
    if (!window.confirm(`Delete role "${role.name}"?`)) return;
    try {
      await usersApi.deleteRole(role.id);
      showToast(`Deleted role "${role.name}"`);
      await loadRoles();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete role', 'error');
    }
  };

  const filteredRoles = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        `${r.code || ''} ${r.name || ''} ${r.description || ''}`.toLowerCase().includes(q),
    );
  }, [roles, listSearch]);

  const filteredTree = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    if (!q) return tree;
    return tree
      .map((node) => {
        const parentMatches = node.label.toLowerCase().includes(q) || node.key.toLowerCase().includes(q);
        if (parentMatches) return node;
        const matchedChildren = node.children.filter(
          (ch) => ch.label.toLowerCase().includes(q) || ch.key.toLowerCase().includes(q),
        );
        return matchedChildren.length > 0 ? { ...node, children: matchedChildren } : null;
      })
      .filter(Boolean) as PermissionTreeNode[];
  }, [tree, permSearch]);

  if (view === 'LIST') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
              <RiShieldUserLine className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#A7144C]">
                User Rights &amp; Roles
              </h1>
              <p className="text-xs font-semibold text-[#545454]">
                Manage roles, module rights, CRUD permissions, and backdays limits.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70] cursor-pointer"
          >
            <RiAddLine className="h-4 w-4" />
            Add New Role &amp; Right
          </button>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full max-w-sm">
              <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Search role code, name, or description..."
                className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadRoles()}
              className="flex h-9 items-center gap-1 rounded-xl border border-[#EBEBEB] px-3 text-xs font-bold text-[#545454] hover:bg-[#EBF7F4] cursor-pointer"
            >
              <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#EBEBEB]">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EBEBEB] bg-[#FAF5E9] text-[10px] font-extrabold uppercase tracking-wide text-[#A7144C]">
                  <th className="px-3.5 py-2.5">Role Code</th>
                  <th className="px-3.5 py-2.5">Role Name</th>
                  <th className="px-3.5 py-2.5">Description</th>
                  <th className="px-3.5 py-2.5 text-center">Default</th>
                  <th className="px-3.5 py-2.5 text-center">Users</th>
                  <th className="px-3.5 py-2.5">Created</th>
                  <th className="px-3.5 py-2.5 text-right w-28">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#545454] font-semibold">
                      Loading roles...
                    </td>
                  </tr>
                ) : filteredRoles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#6B7280] font-semibold">
                      No roles found.
                    </td>
                  </tr>
                ) : (
                  filteredRoles.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3.5 py-3 font-mono font-extrabold text-[#057A70]">{r.code}</td>
                      <td className="px-3.5 py-3 font-bold text-[#242424]">{r.name}</td>
                      <td className="px-3.5 py-3 text-[#545454]">{r.description || '—'}</td>
                      <td className="px-3.5 py-3 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.is_default ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-[#F3F4F6] text-[#6B7280]'}`}>
                          {r.is_default ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-center font-bold tabular-nums">{r.user_count}</td>
                      <td className="px-3.5 py-3 text-[#545454]">
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => void openEditForm(r)}
                            title="Edit Role & Rights"
                            className="rounded-lg p-1.5 text-[#057A70] hover:bg-[#EBF7F4] cursor-pointer"
                          >
                            <RiEditLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={r.name === 'Super Admin' || r.user_count > 0}
                            onClick={() => void handleDelete(r)}
                            title={r.name === 'Super Admin' ? 'Protected role' : r.user_count > 0 ? 'Role has assigned users' : 'Delete Role'}
                            className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-35 cursor-pointer"
                          >
                            <RiDeleteBinLine className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#A7144C]">
            {editingRoleId ? 'Edit Role & Right' : 'Add New Role & Right'}
          </h1>
          <p className="text-xs font-semibold text-[#6B7280]">
            Home &rarr; User Management &rarr; {editingRoleId ? 'Edit Role & Right' : 'Add New Role & Right'}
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

      {/* Two-Column Role Form + Permission Matrix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left: Role Information Panel */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm lg:col-span-4 space-y-3.5 lg:sticky lg:top-4">
          <h2 className="border-b border-[#EBEBEB] pb-2 font-brand text-sm font-extrabold text-[#057A70]">
            Role Information
          </h2>
          <label className="block space-y-1 text-xs font-bold text-[#545454]">
            <span>Role Code</span>
            <input
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value.toUpperCase())}
              placeholder="e.g. STORE_MGR"
              className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-mono font-bold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </label>
          <label className="block space-y-1 text-xs font-bold text-[#545454]">
            <span>Role Name <span className="text-[#A7144C]">*</span></span>
            <input
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              disabled={editingRoleId !== null && roleName === 'Super Admin'}
              placeholder="e.g. Store Manager"
              className="h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white disabled:opacity-60"
            />
          </label>
          <label className="block space-y-1 text-xs font-bold text-[#545454]">
            <span>Description</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the responsibilities and access scope..."
              className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-3 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-[#242424] cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-[#3C9F89]"
            />
            Is Default Role
          </label>
        </section>

        {/* Right: Hierarchical Permission Matrix */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-4 shadow-sm lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] pb-2.5">
            <h2 className="font-brand text-sm font-extrabold text-[#A7144C]">
              Permission Matrix
            </h2>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
              <button type="button" onClick={() => applyBulkAction('canView', true)} className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[#057A70] hover:bg-[#3C9F89] hover:text-white cursor-pointer">Select All View</button>
              <button type="button" onClick={() => applyBulkAction('canCreate', true)} className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[#057A70] hover:bg-[#3C9F89] hover:text-white cursor-pointer">Select All Create</button>
              <button type="button" onClick={() => applyBulkAction('canEdit', true)} className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[#057A70] hover:bg-[#3C9F89] hover:text-white cursor-pointer">Select All Update</button>
              <button type="button" onClick={() => applyBulkAction('canDelete', true)} className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[#057A70] hover:bg-[#3C9F89] hover:text-white cursor-pointer">Select All Delete</button>
              <button type="button" onClick={() => applyBulkAction('CLEAR')} className="rounded-lg bg-red-50 px-2.5 py-1 text-red-700 hover:bg-red-600 hover:text-white cursor-pointer">Clear All</button>
            </div>
          </div>

          <div className="relative">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={permSearch}
              onChange={(e) => setPermSearch(e.target.value)}
              placeholder="Search module or right name..."
              className="h-9 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] pl-9 pr-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>

          <div className="max-h-[540px] overflow-auto rounded-xl border border-[#EBEBEB]">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#FAF5E9] border-b border-[#EBEBEB] text-[10px] font-extrabold uppercase text-[#A7144C]">
                <tr>
                  <th className="px-3 py-2.5">Right Name</th>
                  <th className="px-2 py-2.5 text-center w-20">Is View</th>
                  <th className="px-2 py-2.5 text-center w-20">Is Create</th>
                  <th className="px-2 py-2.5 text-center w-20">Is Update</th>
                  <th className="px-2 py-2.5 text-center w-20">Is Delete</th>
                  <th className="px-2 py-2.5 text-center w-24">Backdays</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBEB]">
                {filteredTree.map((node) => {
                  const pState = permissions[node.key] || EMPTY_PERM;
                  const isOpen = Boolean(expanded[node.key] ?? true);
                  return (
                    <React.Fragment key={node.key}>
                      <tr className="bg-[#EBF7F4]/50 font-extrabold text-[#057A70]">
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => setExpanded((prev) => ({ ...prev, [node.key]: !isOpen }))}
                            className="flex items-center gap-1.5 cursor-pointer"
                          >
                            {isOpen ? <RiArrowDownSLine className="h-4 w-4" /> : <RiArrowRightSLine className="h-4 w-4" />}
                            <span>{node.label}</span>
                          </button>
                        </td>
                        {(['canView', 'canCreate', 'canEdit', 'canDelete'] as ActionKey[]).map((act) => (
                          <td key={act} className="px-2 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(pState[act])}
                              onChange={(e) => toggleParentAction(node, act, e.target.checked)}
                              className="h-4 w-4 accent-[#3C9F89] cursor-pointer"
                            />
                          </td>
                        ))}
                        <td className="px-2 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={3650}
                            value={pState.backdays || 0}
                            onChange={(e) => setParentBackdays(node, Number(e.target.value))}
                            className="h-7 w-16 rounded-lg border border-[#EBEBEB] bg-white px-2 text-center text-xs font-bold text-[#242424]"
                          />
                        </td>
                      </tr>
                      {isOpen &&
                        node.children.map((ch) => {
                          const cState = rights[ch.key] || EMPTY_PERM;
                          return (
                            <tr key={ch.key} className="hover:bg-[#F8FAFC]">
                              <td className="py-2 pl-9 pr-3 font-semibold text-[#545454]">
                                {ch.label}
                              </td>
                              {(['canView', 'canCreate', 'canEdit', 'canDelete'] as ActionKey[]).map((act) => (
                                <td key={act} className="px-2 py-2 text-center">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(cState[act])}
                                    onChange={(e) => toggleChildAction(node, ch.key, act, e.target.checked)}
                                    className="h-3.5 w-3.5 accent-[#3C9F89] cursor-pointer"
                                  />
                                </td>
                              ))}
                              <td className="px-2 py-2 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={3650}
                                  value={cState.backdays || 0}
                                  onChange={(e) => setChildBackdays(ch.key, Number(e.target.value))}
                                  className="h-7 w-16 rounded-lg border border-[#EBEBEB] bg-white px-2 text-center text-[11px] font-semibold"
                                />
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-[#EBEBEB] bg-white p-3.5 shadow-sm">
        <button
          type="button"
          onClick={() => setView('LIST')}
          className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#242424] hover:bg-[#FAF5E9] cursor-pointer"
        >
          Reset
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60 cursor-pointer"
        >
          {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
          {saving ? 'Saving...' : 'Save Role'}
        </button>
      </div>
    </div>
  );
};
