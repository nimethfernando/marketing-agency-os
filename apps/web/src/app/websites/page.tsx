'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Award, ExternalLink, GitBranch, Globe, KeyRound, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { Badge, Card, EmptyState } from '@/components/ui';
import { connectorsApi } from '@/lib/api';
import { formatDateTime, formatEnum, statusTone } from '@/lib/format';

export default function WebsitesHubPage() {
  const { data: connections, isLoading } = useQuery({
    queryKey: ['connectors', 'all'],
    queryFn: connectorsApi.listAccessible,
  });

  const benchmark = connections?.find((c) => c.isBenchmark);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Connected Websites &amp; CMS Hub</h1>
          <p className="mt-1 text-sm text-slate-500">
            Strictly workspace-isolated overview of all connected client/portfolio platforms benchmarked against Avora
            Bank’s AI blog workflow and backend API standard.
          </p>
        </div>

        {benchmark && (
          <Card className="border-amber-200 bg-amber-50/60 p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                <Award className="h-4 w-4 text-amber-700" />
                Benchmark Standard: {benchmark.name} ({benchmark.benchmarkScore ?? 100}/100)
              </div>
              <Link
                href={`/projects/${benchmark.projectId}?tab=websites`}
                className="text-xs font-semibold text-amber-900 underline"
              >
                Open Benchmark Workspace →
              </Link>
            </div>
            <p className="text-xs text-amber-900 flex items-start gap-1.5">
              <GitBranch className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>{benchmark.preset.gitInfo.aheadBehindNote}</span>
            </p>
          </Card>
        )}

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-slate-500">Loading connected websites…</Card>
        ) : !connections?.length ? (
          <EmptyState
            title="No connected websites visible in your workspaces"
            description="Open any Company Project and open the Websites & CMS tab to connect its API and Vault credentials."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {connections.map((c) => (
              <Card key={c.id} className="p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-slate-700" />
                      <h2 className="text-base font-semibold text-slate-900">{c.company.name}</h2>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {c.isBenchmark && <Badge tone="amber">Benchmark</Badge>}
                      <Badge tone={statusTone(c.status)}>{formatEnum(c.status)}</Badge>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-slate-800">{c.name}</span>
                      <span>·</span>
                      <a href={c.siteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sky-700 hover:underline">
                        {c.siteUrl} <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <div>
                      Blog route: <code>{c.blogBasePath}</code>
                      {c.trailingSlash ? '/' : ''} · Synced items: <strong>{c._count.blogPosts}</strong> · Link issues:{' '}
                      <strong className={c.issueCount > 0 ? 'text-rose-700' : 'text-emerald-700'}>{c.issueCount}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                    {c.benchmarkScore !== null && (
                      <Badge tone={c.benchmarkScore >= 85 ? 'green' : c.benchmarkScore >= 60 ? 'amber' : 'red'}>
                        Benchmark Parity: {c.benchmarkScore}/100
                      </Badge>
                    )}
                    {c.credential ? (
                      <Badge tone="green">
                        <KeyRound className="h-3 w-3" />
                        Vault: {c.credential.secretHint}
                      </Badge>
                    ) : (
                      <Badge tone="neutral">
                        <ShieldCheck className="h-3 w-3" />
                        Vault Unlinked
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-500">Checked {formatDateTime(c.lastCheckedAt)}</span>
                  <Link
                    href={`/projects/${c.projectId}?tab=websites`}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
                  >
                    Open Workspace Connector →
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
