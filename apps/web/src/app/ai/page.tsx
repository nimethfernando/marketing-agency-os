'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AiWorkspacePanel } from '@/components/ai-security-panels';
import { AppShell } from '@/components/app-shell';
import { Card, Select } from '@/components/ui';
import { companiesApi, projectsApi } from '@/lib/api';

export default function AiWorkspacePage() {
  const [companyId, setCompanyId] = useState('');
  const [projectId, setProjectId] = useState('');

  const { data: companies } = useQuery({ queryKey: ['companies'], queryFn: () => companiesApi.list(false) });
  const { data: projects } = useQuery({
    queryKey: ['company', companyId, 'projects'],
    queryFn: () => projectsApi.listForCompany(companyId),
    enabled: !!companyId,
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Internal AI Workspace</h1>
          <p className="mt-1 text-sm text-slate-500">
            Run private research, analysis, writing, planning, and reporting tasks across DeepSeek and configured
            open-weight or hosted models. Optionally scope to one isolated project.
          </p>
        </div>

        <Card className="flex flex-wrap items-center gap-4 p-4">
          <div className="w-full sm:w-64">
            <label className="mb-1 block text-xs font-medium text-slate-700">Client Company Context</label>
            <Select
              value={companyId}
              onChange={(e) => {
                setCompanyId(e.target.value);
                setProjectId('');
              }}
            >
              <option value="">General agency task (no client)</option>
              {companies?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          {companyId && (
            <div className="w-full sm:w-64">
              <label className="mb-1 block text-xs font-medium text-slate-700">Project Workspace</label>
              <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Select project…</option>
                {projects?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </Card>

        <AiWorkspacePanel projectId={projectId || undefined} />
      </div>
    </AppShell>
  );
}
