'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronRight, FolderKanban } from 'lucide-react';
import { AiWorkspacePanel } from '@/components/ai-security-panels';
import { AppShell } from '@/components/app-shell';
import { DiscoveryTab } from '@/components/discovery-tab';
import { IntelligenceTab, PresenceAuditTab } from '@/components/intelligence-audit-tabs';
import {
  CampaignsTab,
  OfferingsTab,
  ProjectActivityTab,
  ProjectIntakeTab,
  ProjectMembersTab,
  ProjectOverviewTab,
  TasksTab,
} from '@/components/project-tabs';
import { BudgetsTab, RoadmapTab, StrategyTab } from '@/components/strategy-roadmap-budget-tabs';
import { WebsiteConnectorTab } from '@/components/website-connector-tab';
import { Badge, Card } from '@/components/ui';
import { companiesApi, projectsApi } from '@/lib/api';
import { formatEnum, statusTone } from '@/lib/format';

type Tab =
  | 'overview'
  | 'discovery'
  | 'intake'
  | 'intelligence'
  | 'audit'
  | 'strategy'
  | 'offerings'
  | 'campaigns'
  | 'roadmap'
  | 'tasks'
  | 'budgets'
  | 'websites'
  | 'ai'
  | 'members'
  | 'activity';

export default function ProjectDetailPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <Card className="p-8 text-center text-sm text-slate-500">Loading project workspace…</Card>
        </AppShell>
      }
    >
      <ProjectDetailContent />
    </Suspense>
  );
}

function ProjectDetailContent() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = (searchParams.get('tab') as Tab) || 'overview';

  const setTab = (next: Tab) => router.replace(`/projects/${projectId}?tab=${next}`);

  const { data: project, isLoading, error } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId),
  });

  const { data: company } = useQuery({
    queryKey: ['company', project?.companyId],
    queryFn: () => companiesApi.get(project!.companyId),
    enabled: !!project?.companyId,
  });

  if (isLoading) {
    return (
      <AppShell>
        <Card className="p-8 text-center text-sm text-slate-500">Loading project workspace…</Card>
      </AppShell>
    );
  }

  if (error || !project) {
    return (
      <AppShell>
        <Card className="p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">Project not found or access denied</h2>
          <p className="mt-1 text-xs text-slate-500">
            Projects are strictly isolated by company and project membership.
          </p>
          <Link href="/companies" className="mt-4 inline-block text-sm font-medium text-slate-900 underline">
            Back to Companies
          </Link>
        </Card>
      </AppShell>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    {
      key: 'discovery',
      label: `Setup & Discovery (${project._count.discoveryChecklist ?? 0})`,
    },
    { key: 'intake', label: `Intake (${project.intakeCompletion}%)` },
    { key: 'intelligence', label: `Intelligence (${project._count.intelligenceItems ?? 0})` },
    {
      key: 'audit',
      label:
        project.presenceAudit?.overallScore !== null && project.presenceAudit?.overallScore !== undefined
          ? `Health Audit (${project.presenceAudit.overallScore})`
          : `Health Audit (${project._count.auditFindings ?? 0})`,
    },
    { key: 'strategy', label: `Strategy (${project._count.strategyItems ?? 0})` },
    { key: 'offerings', label: `Offers (${project._count.offerings})` },
    { key: 'campaigns', label: `Campaigns (${project._count.campaigns})` },
    { key: 'roadmap', label: `Roadmap & Approvals (${project._count.milestones ?? 0})` },
    { key: 'tasks', label: `Tasks (${project._count.tasks})` },
    { key: 'budgets', label: `Budgets (${project._count.budgetScenarios ?? 0})` },
    { key: 'websites', label: `Websites & CMS (${project._count.websiteConnections ?? 0})` },
    { key: 'ai', label: `AI (${project._count.aiRuns ?? 0})` },
    { key: 'members', label: 'Team & Vault' },
    { key: 'activity', label: 'Activity' },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Hierarchy Breadcrumb */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link href="/companies" className="hover:text-slate-900">
            Companies
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href={`/companies/${project.company.id}`} className="hover:text-slate-900">
            {project.company.name}
          </Link>
          {project.businessUnit && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <Link href={`/companies/${project.company.id}?tab=units`} className="hover:text-slate-900">
                {project.businessUnit.name}
              </Link>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-slate-900">{project.name}</span>
        </div>

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
              <FolderKanban className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{project.name}</h1>
                {project.code && <Badge>{project.code}</Badge>}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge tone={statusTone(project.sector)}>{project.sectorInfo.label}</Badge>
                {project.customerModels.map((m) => (
                  <Badge key={m} tone="blue">
                    {m}
                  </Badge>
                ))}
                <Badge tone={statusTone(project.status)}>{formatEnum(project.status)}</Badge>
                <Badge>{formatEnum(project.stage)}</Badge>
                <Badge>Access: {project.access.level}</Badge>
              </div>
            </div>
          </div>
        </div>

        {project.sectorInfo.notices.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {project.sectorInfo.label} Safeguards & Working Rules
            </div>
            <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
              {project.sectorInfo.notices.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Tabs */}
        <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-200">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                tab === t.key
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <ProjectOverviewTab project={project} businessUnits={company?.businessUnits ?? []} />
        )}
        {tab === 'discovery' && <DiscoveryTab project={project} onNavigateTab={setTab} />}
        {tab === 'intake' && <ProjectIntakeTab projectId={project.id} />}
        {tab === 'intelligence' && <IntelligenceTab project={project} />}
        {tab === 'audit' && <PresenceAuditTab project={project} />}
        {tab === 'strategy' && <StrategyTab project={project} />}
        {tab === 'offerings' && <OfferingsTab project={project} />}
        {tab === 'campaigns' && <CampaignsTab project={project} />}
        {tab === 'roadmap' && <RoadmapTab project={project} />}
        {tab === 'tasks' && <TasksTab project={project} />}
        {tab === 'budgets' && <BudgetsTab project={project} />}
        {tab === 'websites' && <WebsiteConnectorTab project={project} />}
        {tab === 'ai' && <AiWorkspacePanel projectId={project.id} />}
        {tab === 'members' && <ProjectMembersTab project={project} />}
        {tab === 'activity' && <ProjectActivityTab projectId={project.id} />}
      </div>
    </AppShell>
  );
}
