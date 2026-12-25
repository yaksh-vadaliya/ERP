import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PERMISSION_CATALOG, PERMISSIONS, type PermissionKey, isFullAccessRole, roleLabel, roleLevel } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  role: { id: string; name: string };
}

interface RoleRow {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  userCount: number;
  permissions: PermissionKey[];
}

function UsersAndRolesInner({ myRole }: { myRole: string }) {
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Create User Dialog state
  const createUserDialogRef = useRef<HTMLDialogElement>(null);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRoleId, setNewRoleId] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  // Role Editor state
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [draftRolePerms, setDraftRolePerms] = useState<Set<PermissionKey>>(new Set());
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const createRoleDialogRef = useRef<HTMLDialogElement>(null);
  const resetPwdDialogRef = useRef<HTMLDialogElement>(null);
  const [resetTargetUser, setResetTargetUser] = useState<UserRow | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resettingPwd, setResettingPwd] = useState(false);

  const loadData = async (query = search) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        apiFetch<UserRow[]>(`/users?search=${encodeURIComponent(query)}`),
        apiFetch<RoleRow[]>('/roles'),
      ]);
      setUsers(usersRes.data);
      setRoles(rolesRes.data);
      if (rolesRes.data.length > 0 && !newRoleId) {
        const staff = rolesRes.data.find((r) => r.name === 'STAFF') ?? rolesRes.data[0];
        setNewRoleId(staff.id);
      }
      if (rolesRes.data.length > 0 && !selectedRoleId) {
        const staff = rolesRes.data.find((r) => r.name === 'STAFF') ?? rolesRes.data[0];
        setSelectedRoleId(staff.id);
        setDraftRolePerms(new Set(staff.permissions));
      }
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to load users and roles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData('');
  }, []);

  const permissionsByModule = useMemo(() => {
    const groups = new Map<string, typeof PERMISSION_CATALOG>();
    for (const item of PERMISSION_CATALOG) {
      const list = groups.get(item.module) ?? [];
      list.push(item);
      groups.set(item.module, list);
    }
    return Array.from(groups.entries());
  }, []);

  const canManage = (roleName: string) => roleLevel(roleName) <= roleLevel(myRole);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  const handleSelectRole = (role: RoleRow) => {
    setSelectedRoleId(role.id);
    setDraftRolePerms(new Set(role.permissions));
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    setErrorMessage(null);
    try {
      await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newFullName,
          email: newEmail,
          password: newPassword,
          roleId: newRoleId,
        }),
      });
      createUserDialogRef.current?.close();
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setStatusMessage('User account created.');
      await loadData();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to create user');
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleUserStatus = async (userRow: UserRow) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/users/${userRow.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !userRow.isActive }),
      });
      setStatusMessage(`${userRow.fullName} is now ${!userRow.isActive ? 'active' : 'deactivated'}.`);
      await loadData();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to update user status');
    }
  };

  const handleChangeUserRole = async (userRow: UserRow, roleId: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/users/${userRow.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ roleId }),
      });
      setStatusMessage(`Updated role for ${userRow.fullName}.`);
      await loadData();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to update user role');
    }
  };

  const handleSaveRolePermissions = async () => {
    if (!selectedRole) return;
    setErrorMessage(null);
    try {
      await apiFetch(`/roles/${selectedRole.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ permissions: Array.from(draftRolePerms) }),
      });
      setStatusMessage(`Saved permissions for role ${selectedRole.name}.`);
      await loadData();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to update role permissions');
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      const res = await apiFetch<RoleRow>('/roles', {
        method: 'POST',
        body: JSON.stringify({
          name: newRoleName,
          description: newRoleDesc,
          permissions: [PERMISSIONS.DASHBOARD_VIEW],
        }),
      });
      createRoleDialogRef.current?.close();
      setNewRoleName('');
      setNewRoleDesc('');
      setStatusMessage(`Role ${res.data.name} created.`);
      await loadData();
      setSelectedRoleId(res.data.id);
      setDraftRolePerms(new Set(res.data.permissions));
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to create role');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="User and role sections" className="inline-flex flex-wrap rounded-xl bg-soft border border-line p-1 gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'users'}
            onClick={() => setTab('users')}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              tab === 'users' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
            }`}
          >
            Users ({users.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'roles'}
            onClick={() => setTab('roles')}
            className={`min-h-10 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              tab === 'roles' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
            }`}
          >
            Roles & Permissions ({roles.length})
          </button>
        </div>

        {tab === 'users' ? (
          <button
            type="button"
            onClick={() => createUserDialogRef.current?.showModal()}
            className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
          >
            + New User
          </button>
        ) : (
          <button
            type="button"
            onClick={() => createRoleDialogRef.current?.showModal()}
            className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
          >
            + New Role
          </button>
        )}
      </div>

      {statusMessage && (
        <div role="status" className="rounded-xl border border-line-strong/50 bg-soft-strong/45 px-4 py-3 text-sm font-medium text-ink">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          ❌ {errorMessage}
        </div>
      )}

      {tab === 'users' && (
        <Card className="rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-line bg-canvas/50">
            <search>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadData(search);
                }}
                className="flex flex-wrap gap-2"
              >
                <label htmlFor="user-search" className="visually-hidden">
                  Search users by name or email
                </label>
                <input
                  id="user-search"
                  type="search"
                  placeholder="Search name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="min-h-11 flex-1 min-w-56 rounded-xl border border-line-strong/50 bg-surface px-3.5 py-2 text-sm text-ink"
                />
                <button
                  type="submit"
                  className="min-h-11 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas transition-colors"
                >
                  Search
                </button>
              </form>
            </search>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="visually-hidden">ERP system user accounts</caption>
              <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">Name</th>
                  <th scope="col" className="px-4 py-3">Email</th>
                  <th scope="col" className="px-4 py-3">Role</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted"><Writing label="Loading users" /></td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="px-4 py-3 font-medium text-ink">{u.fullName}</td>
                      <td className="px-4 py-3 text-muted">{u.email}</td>
                      <td className="px-4 py-3">
                        <label htmlFor={`role-${u.id}`} className="visually-hidden">
                          Role for {u.fullName}
                        </label>
                        <select
                          id={`role-${u.id}`}
                          value={u.role.id}
                          disabled={!canManage(u.role.name)}
                          onChange={(e) => void handleChangeUserRole(u, e.target.value)}
                          className="disabled:opacity-60 min-h-9 rounded-lg border border-line-strong/50 px-2.5 py-1 text-sm bg-surface text-ink"
                        >
                          {roles.filter((r) => canManage(r.name) || r.id === u.role.id).map((r) => (
                            <option key={r.id} value={r.id}>
                              {roleLabel(r.name)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            u.isActive ? 'bg-soft-strong text-ink' : 'bg-canvas border border-line text-muted'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!canManage(u.role.name)}
                            onClick={() => void handleToggleUserStatus(u)}
                            className="disabled:opacity-50 min-h-9 px-3 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas transition-colors"
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            disabled={!canManage(u.role.name)}
                            onClick={() => {
                              setErrorMessage(null);
                              setResetTargetUser(u);
                              setResetNewPassword('');
                              resetPwdDialogRef.current?.showModal();
                            }}
                            className="disabled:opacity-50 min-h-9 px-3 py-1 rounded-lg border border-line-strong/50 bg-surface text-xs font-medium text-ink hover:bg-canvas transition-colors"
                          >
                            Reset Password
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'roles' && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="rounded-2xl p-4 space-y-2 h-fit">
            <h2 className="text-sm font-bold text-ink px-2">Roles</h2>
            <ul className="space-y-1">
              {roles.map((role) => (
                <li key={role.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectRole(role)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-sm transition-colors ${
                      role.id === selectedRoleId
                        ? 'border-primary bg-soft text-ink font-semibold'
                        : 'border-transparent hover:bg-canvas text-ink'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{roleLabel(role.name)}</span>
                      <span className="text-xs text-muted">{role.userCount} users</span>
                    </div>
                    <p className="text-xs text-muted font-normal mt-0.5">{role.description}</p>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          {selectedRole && (
            <Card className="lg:col-span-2 rounded-2xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h2 className="text-base font-bold text-ink">
                    Permissions: {selectedRole.name}
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    {isFullAccessRole(selectedRole.name)
                      ? 'This role always keeps every permission.'
                      : 'Select module permissions granted to users in this role.'}
                  </p>
                </div>
                {!isFullAccessRole(selectedRole.name) && (
                  <button
                    type="button"
                    onClick={() => void handleSaveRolePermissions()}
                    className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
                  >
                    Save Permissions
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {permissionsByModule.map(([moduleName, perms]) => (
                  <fieldset key={moduleName} className="border border-line bg-canvas/30 rounded-xl p-3.5 space-y-2">
                    <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                      {moduleName}
                    </legend>
                    {perms.map((perm) => {
                      const checked = draftRolePerms.has(perm.key);
                      const disabled = isFullAccessRole(selectedRole.name);
                      return (
                        <div key={perm.key} className="flex items-start gap-2.5">
                          <input
                            id={`perm-${perm.key}`}
                            type="checkbox"
                            disabled={disabled}
                            checked={checked}
                            onChange={(e) => {
                              const next = new Set(draftRolePerms);
                              if (e.target.checked) next.add(perm.key);
                              else next.delete(perm.key);
                              setDraftRolePerms(next);
                            }}
                            className="mt-0.5 h-4 w-4 accent-primary"
                          />
                          <label htmlFor={`perm-${perm.key}`} className="text-xs text-ink leading-snug">
                            <span className="font-mono font-medium block">{perm.key}</span>
                            <span className="text-muted">{perm.description}</span>
                          </label>
                        </div>
                      );
                    })}
                  </fieldset>
                ))}
              </div>
            </Card>
          )}
        </section>
      )}

      {/* New User Native Modal Dialog */}
      <dialog
        ref={createUserDialogRef}
        aria-labelledby="create-user-title"
        className="m-auto w-full max-w-md rounded-2xl border border-line p-0 shadow-2xl"
      >
        <form onSubmit={handleCreateUser} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id="create-user-title" className="text-lg font-bold text-ink">
              Create User
            </h2>
            <button
              type="button"
              onClick={() => createUserDialogRef.current?.close()}
              aria-label="Close dialog"
              className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas"
            >
              ✕
            </button>
          </div>
          {errorMessage && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label htmlFor="new-full-name" className="text-sm font-medium text-ink">
              Full name
            </label>
            <input
              id="new-full-name"
              type="text"
              required
              autoComplete="name"
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="new-email" className="text-sm font-medium text-ink">
              Email address
            </label>
            <input
              id="new-email"
              type="email"
              required
              spellCheck={false}
              autoCapitalize="none"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="new-role" className="text-sm font-medium text-ink">
              Role
            </label>
            <select
              id="new-role"
              value={newRoleId}
              onChange={(e) => setNewRoleId(e.target.value)}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm bg-surface text-ink"
            >
              {roles.filter((r) => canManage(r.name)).map((r) => (
                <option key={r.id} value={r.id}>
                  {roleLabel(r.name)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="new-user-password" className="text-sm font-medium text-ink">
              Temporary password
            </label>
            <span className="text-xs text-muted">
              Min 8 chars with uppercase, lowercase, number, and symbol.
            </span>
            <input
              id="new-user-password"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => createUserDialogRef.current?.close()}
              className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong disabled:opacity-60 transition-colors"
            >
              {savingUser ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </dialog>

      {/* New Role Native Modal Dialog */}
      <dialog
        ref={createRoleDialogRef}
        aria-labelledby="create-role-title"
        className="m-auto w-full max-w-md rounded-2xl border border-line p-0 shadow-2xl"
      >
        <form onSubmit={handleCreateRole} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 id="create-role-title" className="text-lg font-bold text-ink">
              Create Custom Role
            </h2>
            <button
              type="button"
              onClick={() => createRoleDialogRef.current?.close()}
              aria-label="Close dialog"
              className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas"
            >
              ✕
            </button>
          </div>
          {errorMessage && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              ❌ {errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label htmlFor="new-role-name" className="text-sm font-medium text-ink">
              Role name
            </label>
            <input
              id="new-role-name"
              type="text"
              required
              placeholder="e.g. BILLING_CLERK"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="new-role-desc" className="text-sm font-medium text-ink">
              Description
            </label>
            <input
              id="new-role-desc"
              type="text"
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
              className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => createRoleDialogRef.current?.close()}
              className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong transition-colors"
            >
              Create Role
            </button>
          </div>
        </form>
      </dialog>

      {/* Admin Reset User Password Dialog */}
      <dialog
        ref={resetPwdDialogRef}
        aria-labelledby="admin-reset-pwd-title"
        className="m-auto w-full max-w-md rounded-2xl border border-line p-0 shadow-2xl"
      >
        {resetTargetUser && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setResettingPwd(true);
              setErrorMessage(null);
              try {
                await apiFetch(`/users/${resetTargetUser.id}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ password: resetNewPassword }),
                });
                resetPwdDialogRef.current?.close();
                setStatusMessage(`Password updated for ${resetTargetUser.fullName}.`);
              } catch (err) {
                setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to reset password');
              } finally {
                setResettingPwd(false);
              }
            }}
            className="p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 id="admin-reset-pwd-title" className="text-lg font-bold text-ink">
                Reset Password — {resetTargetUser.fullName}
              </h2>
              <button
                type="button"
                onClick={() => resetPwdDialogRef.current?.close()}
                aria-label="Close dialog"
                className="min-w-9 min-h-9 rounded-lg text-muted hover:bg-canvas"
              >
                ✕
              </button>
            </div>
            {errorMessage && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                ❌ {errorMessage}
              </div>
            )}
            <div className="flex flex-col gap-1">
              <label htmlFor="admin-new-pwd" className="text-sm font-medium text-ink">
                New Password
              </label>
              <span className="text-xs text-muted">
                Min 8 chars with uppercase, lowercase, number, and symbol.
              </span>
              <input
                id="admin-new-pwd"
                type="password"
                required
                minLength={8}
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                className="min-h-11 rounded-xl border border-line-strong/50 px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => resetPwdDialogRef.current?.close()}
                className="min-h-10 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resettingPwd}
                className="min-h-10 px-4 py-2 rounded-xl bg-primary text-on-strong text-sm font-semibold hover:bg-strong disabled:opacity-60 transition-colors"
              >
                {resettingPwd ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}

export function UsersAndRolesPanel() {
  return (
    <AppShell pageTitle="Users & Roles" activePath="/users" requiredPermission={PERMISSIONS.USERS_MANAGE}>
      {(user) => <UsersAndRolesInner myRole={user.roleName} />}
    </AppShell>
  );
}
