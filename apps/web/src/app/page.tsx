'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, Building2, CheckCircle2, FolderKanban, Megaphone } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { useAuth } from '@/components/providers';
import { Badge, Card } from '@/components/ui';
import { dashboardApi } from '@/lib/api';
import { formatDate, formatDateTime, formatEnum, statusTone } from '@/lib/format';

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.overview,
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Welcome back, {user?.name?.split(' ')[0]}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Your isolated agency overview across authorized companies and projects.
            </p>
          </div>
          <Link
            href="/companies"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Building2 className="h-4 w-4" />
            Browse Companies
          </Link>
        </div>

        {isLoading && <Card className="p-8 text-center text-sm text-slate-500">Loading workspace summary…</Card>}
        {error && (
          <Card className="border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            Could not load dashboard summary.
          </Card>
        )}

        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Accessible Companies" value={data.counts.companies} icon={Building2} href="/companies" />
              <StatCard label="Active Projects" value={data.counts.projects} icon={FolderKanban} href="/companies" />
              <StatCard label="Live Campaigns" value={data.counts.activeCampaigns} icon={Megaphone} />
              <StatCard
                label="Open Tasks"
                value={data.counts.openTasks}
                sub={`${data.counts.overdueTasks} overdue · ${data.counts.blockedOrWaitingTasks} blocked/waiting`}
                icon={CheckCircle2}
                href="/tasks"
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">My Open Tasks</h2>
                  <Link href="/tasks" className="text-xs font-medium text-slate-600 hover:text-slate-900">
                    View all →
                  </Link>
                </div>
                <div className="mt-4 divide-y divide-slate-100">
                  {data.myTasks.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">No open tasks assigned to you.</p>
                  ) : (
                    data.myTasks.map((t) => (
                      <Link
                        key={t.id}
                        href={`/projects/${t.projectId}?tab=tasks`}
                        className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900">{t.title}</div>
                          <div className="mt-0.5 truncate text-xs text-slate-500">
                            {t.company?.name} · {t.project?.name}
                            {t.dueDate ? ` · Due ${formatDate(t.dueDate)}` : ''}
                          </div>
                        </div>
                        <Badge tone={statusTone(t.status)}>{formatEnum(t.status)}</Badge>
                      </Link>
                    ))
                  )}
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    Blocked, Waiting Client or Overdue
                  </h2>
                </div>
                <div className="mt-4 divide-y divide-slate-100">
                  {data.attentionTasks.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">No blocked or overdue items right now.</p>
                  ) : (
                    data.attentionTasks.map((t) => (
                      <Link
                        key={t.id}
                        href={`/projects/${t.projectId}?tab=tasks`}
                        className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900">{t.title}</div>
                          <div className="mt-0.5 truncate text-xs text-slate-500">
                            {t.company?.name} · {t.project?.name}
                            {t.assignee ? ` · ${t.assignee.name}` : ' · Unassigned'}
                          </div>
                        </div>
                        <Badge tone={statusTone(t.status)}>{formatEnum(t.status)}</Badge>
                      </Link>
                    ))
                  )}
                </div>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="p-5 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Recent Projects</h2>
                  <Link href="/companies" className="text-xs font-medium text-slate-600 hover:text-slate-900">
                    All companies →
                  </Link>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {data.recentProjects.length === 0 ? (
                    <p className="col-span-2 py-8 text-center text-xs text-slate-500">
                      You have no assigned projects yet.
                    </p>
                  ) : (
                    data.recentProjects.map((p) => (
                      <Link
                        key={p.id}
                        href={`/projects/${p.id}`}
                        className="group rounded-xl border border-slate-200 p-4 transition hover:border-slate-400 hover:bg-slate-50/50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-slate-500">
                              {p.company.name}
                              {p.businessUnit ? ` / ${p.businessUnit.name}` : ''}
                            </div>
                            <div className="mt-0.5 truncate text-sm font-semibold text-slate-900 group-hover:underline">
                              {p.name}
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-slate-700" />
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <Badge tone={statusTone(p.sector)}>{p.sectorLabel}</Badge>
                          <Badge tone={statusTone(p.status)}>{formatEnum(p.status)}</Badge>
                        </div>
                        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                          <span>
                            {p._count.offerings} offers · {p._count.campaigns} campaigns · {p._count.tasks} tasks
                          </span>
                          <span>Intake {p.intakeCompletion}%</span>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </Card>

              <Card className="p-5">
                <h2 className="text-sm font-semibold text-slate-900">Recent Activity</h2>
                <div className="mt-4 space-y-3">
                  {data.recentActivity.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">No activity recorded yet.</p>
                  ) : (
                    data.recentActivity.map((a) => (
                      <div key={a.id} className="border-l-2 border-slate-200 pl-3">
                        <p className="text-xs font-medium text-slate-800">{a.summary || `${a.action} ${a.entityType}`}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {a.actorName ?? 'System'} · {formatDateTime(a.createdAt)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  href,
}: {
  label: string;
  value: number;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
}) {
  const inner = (
    <Card className="p-5 transition hover:border-slate-300">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <div className="mt-2 text-2xl font-semibold text-slate-900">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </Card>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}
