'use client';

import React, { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { useAuth } from '@/components/providers';
import { Badge, Button, Card, ErrorBanner, Field, Input } from '@/components/ui';
import { ApiError, authApi } from '@/lib/api';

export default function SettingsPage() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Account Settings</h1>
          <p className="mt-1 text-sm text-slate-500">Manage your sign-in credentials and session security.</p>
        </div>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-base font-semibold text-slate-900">{user?.name}</div>
              <div className="text-sm text-slate-500">{user?.email}</div>
            </div>
            <Badge tone={user?.platformRole === 'ADMIN' ? 'amber' : 'blue'}>{user?.platformRole}</Badge>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-sm font-semibold text-slate-900">Change Password</h2>
          <p className="mt-1 text-xs text-slate-500">
            Changing your password invalidates any older sessions on other devices.
          </p>
          <form onSubmit={onSubmit} className="mt-4 space-y-4">
            <ErrorBanner message={error} />
            {saved && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                Password updated successfully.
              </div>
            )}
            <Field label="Current Password" required>
              <Input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </Field>
            <Field label="New Password" required help="Minimum 10 characters.">
              <Input
                type="password"
                required
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              {busy ? 'Updating…' : 'Update Password'}
            </Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
