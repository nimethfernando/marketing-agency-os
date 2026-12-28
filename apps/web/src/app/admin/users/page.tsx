'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, UserPlus } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { useAuth } from '@/components/providers';
import { Badge, Button, Card, ErrorBanner, Field, Input, Modal, Select } from '@/components/ui';
import { ApiError, usersApi } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { AdminUser, PlatformRole } from '@/lib/types';

export default function AdminUsersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<PlatformRole>('MEMBER');
  const [newPassword, setNewPassword] = useState('');

  const { data: users, isLoading } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: usersApi.list,
    enabled: user?.platformRole === 'ADMIN',
  });

  const createMut = useMutation({
    mutationFn: () => usersApi.create({ name, email, password, platformRole: role }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['users', 'directory'] });
      setCreateOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      setRole('MEMBER');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create user'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { isActive?: boolean; platformRole?: string; password?: string } }) =>
      usersApi.update(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['users', 'directory'] });
      setResetTarget(null);
      setNewPassword('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to update user'),
  });

  if (user?.platformRole !== 'ADMIN') {
    return (
      <AppShell>
        <Card className="p-8 text-center text-sm text-slate-600">
          Administrator access is required to manage agency user accounts.
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Agency Team Accounts</h1>
            <p className="mt-1 text-sm text-slate-500">
              Provision internal users. Team members only see companies and projects they are explicitly assigned to.
            </p>
          </div>
          <Button onClick={() => { setError(null); setCreateOpen(true); }}>
            <UserPlus className="h-4 w-4" />
            Add Team Member
          </Button>
        </div>

        <ErrorBanner message={error} />

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-slate-500">Loading users…</Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Platform Role</th>
                    <th className="px-4 py-3">Companies</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Login</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users?.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{u.email}</td>
                      <td className="px-4 py-3">
                        <Select
                          value={u.platformRole}
                          disabled={u.id === user.id}
                          onChange={(e) => updateMut.mutate({ id: u.id, payload: { platformRole: e.target.value } })}
                          className="w-32 py-1 text-xs"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="MEMBER">MEMBER</option>
                        </Select>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{u._count.companyMemberships}</td>
                      <td className="px-4 py-3">
                        <Badge tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Disabled'}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.lastLoginAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setError(null);
                              setNewPassword('');
                              setResetTarget(u);
                            }}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Reset password
                          </Button>
                          {u.id !== user.id && (
                            <Button
                              size="sm"
                              variant={u.isActive ? 'ghost' : 'secondary'}
                              onClick={() => updateMut.mutate({ id: u.id, payload: { isActive: !u.isActive } })}
                            >
                              {u.isActive ? 'Deactivate' : 'Reactivate'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Agency Team Member">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-4"
        >
          <ErrorBanner message={error} />
          <Field label="Full Name" required>
            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" />
          </Field>
          <Field label="Work Email" required>
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@agency.com" />
          </Field>
          <Field label="Initial Password" required help="Minimum 10 characters.">
            <Input type="password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="Platform Role">
            <Select value={role} onChange={(e) => setRole(e.target.value as PlatformRole)}>
              <option value="MEMBER">MEMBER (restricted to assigned companies & projects)</option>
              <option value="ADMIN">ADMIN (sees all companies & manages team accounts)</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              {createMut.isPending ? 'Creating…' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!resetTarget}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.name ?? ''}`}
        subtitle="Existing sessions for this user will be immediately invalidated."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (resetTarget) updateMut.mutate({ id: resetTarget.id, payload: { password: newPassword } });
          }}
          className="space-y-4"
        >
          <ErrorBanner message={error} />
          <Field label="New Password" required help="Minimum 10 characters.">
            <Input
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMut.isPending}>
              {updateMut.isPending ? 'Saving…' : 'Set New Password'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
