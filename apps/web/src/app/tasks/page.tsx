'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/app-shell';
import { Badge, Card, EmptyState, Select } from '@/components/ui';
import { companiesApi, metaApi, tasksApi } from '@/lib/api';
import { formatDate, formatEnum, statusTone } from '@/lib/format';

export default function TasksPage() {
  const [mine, setMine] = useState(true);
  const [status, setStatus] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [overdue, setOverdue] = useState(false);

  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const { data: companies } = useQuery({ queryKey: ['companies'], queryFn: () => companiesApi.list(false) });

  const { data: tasks, isLoading } = useQuery({
    queryKey: ['tasks', 'global', mine, status, companyId, overdue],
    queryFn: () =>
      tasksApi.listAcross({
        mine: mine || undefined,
        status: status || undefined,
        companyId: companyId || undefined,
        overdue: overdue || undefined,
      }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tasks & Deliverables</h1>
            <p className="mt-1 text-sm text-slate-500">
              Tasks across your accessible projects. Open any task&apos;s project to edit status, links or details.
            </p>
          </div>
          <div className="grid w-full grid-cols-2 rounded-lg border border-slate-200 bg-white p-1 sm:flex sm:w-auto">
            <button
              type="button"
              onClick={() => setMine(true)}
              className={`rounded-md px-3 py-1.5 text-center text-xs font-medium cursor-pointer ${
                mine ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Assigned to me
            </button>
            <button
              type="button"
              onClick={() => setMine(false)}
              className={`rounded-md px-3 py-1.5 text-center text-xs font-medium cursor-pointer ${
                !mine ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All accessible
            </button>
          </div>
        </div>

        <Card className="flex flex-wrap items-center gap-3 p-4">
          <div className="w-full sm:w-52">
            <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              <option value="">All accessible companies</option>
              {companies?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full sm:w-44">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {enums?.taskStatus.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={overdue}
              onChange={(e) => setOverdue(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Overdue only
          </label>
        </Card>

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-slate-500">Loading tasks…</Card>
        ) : !tasks?.length ? (
          <EmptyState
            title="No matching tasks"
            description="Adjust the filters or open a project to create tasks and deliverables."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Task</th>
                    <th className="px-4 py-3">Company / Project</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Assignee</th>
                    <th className="px-4 py-3">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tasks.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          href={`/projects/${t.projectId}?tab=tasks`}
                          className="font-medium text-slate-900 hover:underline"
                        >
                          {t.title}
                        </Link>
                        {(t.offering || t.campaign) && (
                          <div className="mt-0.5 text-xs text-slate-500">
                            {t.offering ? `Offer: ${t.offering.name}` : ''}
                            {t.offering && t.campaign ? ' · ' : ''}
                            {t.campaign ? `Campaign: ${t.campaign.name}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{t.company?.name}</div>
                        <div>{t.project?.name}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge>{formatEnum(t.type)}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(t.status)}>{formatEnum(t.status)}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(t.priority)}>{formatEnum(t.priority)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.assignee?.name ?? 'Unassigned'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDate(t.dueDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
