import assert from 'node:assert/strict';
import test from 'node:test';
import { ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import {
  AiProviderType,
  AuditDimension,
  AuditFindingStatus,
  BudgetCategory,
  BudgetFrequency,
  BudgetScenarioType,
  ChecklistItemStatus,
  CompanyRole,
  DiscoveryCategory,
  DiscoveryEntryStatus,
  EvidenceClassification,
  IntelligenceArea,
  PlatformRole,
  ProjectRole,
  Sector,
  TaskStatus,
  WebsitePlatformType,
  WorkflowPhase,
} from '@prisma/client';
import { AccessService } from '../src/access/access.service';
import { AiService } from '../src/ai/ai.service';
import { AuditService } from '../src/audit/audit.service';
import { AuditsService } from '../src/audits/audits.module';
import { BudgetsService } from '../src/budgets/budgets.module';
import { CampaignsService } from '../src/campaigns/campaigns.service';
import { parseSafeHttpUrl } from '../src/common/url-safety';
import { CompaniesService } from '../src/companies/companies.service';
import { ConnectorsService } from '../src/connectors/connectors.service';
import {
  PLATFORM_PRESETS,
  analyzeSitemapXml,
  buildCanonicalBlogUrl,
  computeBenchmarkScore,
  stripAiMarkdownFormatting,
} from '../src/connectors/platform-presets';
import { DashboardService } from '../src/dashboard/dashboard.module';
import { analyzeDiscoveryGaps, isFieldRefFilled, starterChecklistFor } from '../src/discovery/discovery-checklist';
import { DiscoveryService } from '../src/discovery/discovery.service';
import { sectorIntelligencePromptsFor } from '../src/intelligence/intelligence.dto';
import { IntelligenceService } from '../src/intelligence/intelligence.module';
import { intakeProgress, validateAttributes, validateIntake, validateIntakeMeta } from '../src/intake/intake.validator';
import { buildIntakeSchema, getSector, SECTORS, starterTasksFor } from '../src/intake/sectors';
import { OfferingsService } from '../src/offerings/offerings.service';
import { ProjectsService } from '../src/projects/projects.service';
import { RoadmapService } from '../src/roadmap/roadmap.module';
import { CredentialsService } from '../src/security/credentials.service';
import { CryptoService } from '../src/security/crypto.service';
import { TasksService } from '../src/tasks/tasks.service';

// ---------------------------------------------------------------------------
// 1. Adaptive Sector Intake & Validator
// ---------------------------------------------------------------------------

test('all sectors produce valid schemas, starter tasks and offering fields', () => {
  assert.ok(SECTORS.length >= 11);
  for (const sector of SECTORS) {
    const b2bSchema = buildIntakeSchema(sector.key, ['B2B']);
    const b2cSchema = buildIntakeSchema(sector.key, ['B2C']);
    assert.ok(b2bSchema.some((s) => s.origin === 'customer-model' && s.key === 'b2b'));
    assert.ok(b2cSchema.some((s) => s.origin === 'customer-model' && s.key === 'b2c'));
    assert.ok(b2bSchema.some((s) => s.origin === 'sector'), `${sector.key} missing sector section`);
    assert.ok(starterTasksFor(sector.key).length >= 3);
  }
});

test('crypto sector enforces compliance notices and validates attributes cleanly', () => {
  const crypto = getSector(Sector.CRYPTO_BLOCKCHAIN);
  assert.ok(crypto.notices.some((n) => n.toLowerCase().includes('investment, legal or financial advice')));

  const attrs = validateAttributes(crypto.offeringFields, {
    component: 'Protocol',
    chains: ['Ethereum', 'Base'],
    docsUrl: 'https://docs.example.com',
    unknownField: 'should-be-stripped',
  });
  assert.deepEqual(attrs, {
    component: 'Protocol',
    chains: ['Ethereum', 'Base'],
    docsUrl: 'https://docs.example.com',
  });

  assert.throws(
    () => validateAttributes(crypto.offeringFields, { docsUrl: 'javascript:alert(1)' }),
    (err: unknown) => err instanceof BadRequestException,
  );
});

test('adaptive intake computes completion accurately and strips unknown fields', () => {
  const schema = buildIntakeSchema(Sector.MANUFACTURING, ['B2B']);
  const cleaned = validateIntake(schema, {
    business: {
      businessModelSummary: 'OEM factory producing heat pumps',
      geographies: ['Germany', 'Austria'],
    },
    manufacturing: {
      productsManufactured: ['Model X'],
      productionCapacity: '2000 units/month',
    },
    unknownSection: { foo: 'bar' },
  });

  assert.equal((cleaned as Record<string, unknown>).unknownSection, undefined);
  const progress = intakeProgress(schema, cleaned);
  assert.ok(progress.requiredTotal >= 6);
  assert.ok(progress.requiredFilled >= 4);
  assert.ok(progress.completion > 0 && progress.completion < 100);
  assert.ok(progress.missing.some((m) => m.fieldKey === 'icp'));
});

// ---------------------------------------------------------------------------
// 2. Strict Data Isolation (AccessService + Services)
// ---------------------------------------------------------------------------

function makeInMemoryEnv() {
  const users = [
    { id: 'u-admin', email: 'admin@a.com', name: 'Admin', platformRole: PlatformRole.ADMIN, isActive: true },
    { id: 'u-maya', email: 'maya@a.com', name: 'Maya', platformRole: PlatformRole.MEMBER, isActive: true },
    { id: 'u-liam', email: 'liam@a.com', name: 'Liam', platformRole: PlatformRole.MEMBER, isActive: true },
    { id: 'u-chloe', email: 'chloe@a.com', name: 'Chloe', platformRole: PlatformRole.MEMBER, isActive: true },
  ];

  const companies = [
    { id: 'c-helios', name: 'Helios', slug: 'helios', status: 'ACTIVE' },
    { id: 'c-verve', name: 'Verve', slug: 'verve', status: 'ACTIVE' },
  ];

  const companyMembers = [
    { id: 'cm-1', companyId: 'c-helios', userId: 'u-maya', role: CompanyRole.CONTRIBUTOR },
    { id: 'cm-2', companyId: 'c-helios', userId: 'u-liam', role: CompanyRole.VIEWER },
    { id: 'cm-3', companyId: 'c-verve', userId: 'u-chloe', role: CompanyRole.MANAGER },
  ];

  const projects = [
    {
      id: 'p-hel-oem',
      companyId: 'c-helios',
      name: 'Helios OEM',
      sector: Sector.MANUFACTURING,
      customerModels: ['B2B'],
      businessUnitId: null,
      status: 'ACTIVE',
      intake: {},
    },
    {
      id: 'p-hel-d2c',
      companyId: 'c-helios',
      name: 'Helios D2C',
      sector: Sector.ECOMMERCE,
      customerModels: ['D2C'],
      businessUnitId: null,
      status: 'DISCOVERY',
      intake: {},
    },
    {
      id: 'p-verve-v2',
      companyId: 'c-verve',
      name: 'Verve v2',
      sector: Sector.CRYPTO_BLOCKCHAIN,
      customerModels: ['B2B'],
      businessUnitId: null,
      status: 'ACTIVE',
      intake: {},
    },
  ];

  let projectMembers = [
    { id: 'pm-1', companyId: 'c-helios', projectId: 'p-hel-oem', userId: 'u-maya', role: ProjectRole.CONTRIBUTOR },
    { id: 'pm-2', companyId: 'c-helios', projectId: 'p-hel-oem', userId: 'u-liam', role: ProjectRole.LEAD },
  ];

  const offerings = [
    { id: 'off-hel-1', companyId: 'c-helios', projectId: 'p-hel-oem', name: 'HT-400' },
    { id: 'off-verve-1', companyId: 'c-verve', projectId: 'p-verve-v2', name: 'SDK' },
  ];

  const campaigns = [
    { id: 'camp-hel-1', companyId: 'c-helios', projectId: 'p-hel-oem', offeringId: 'off-hel-1', name: 'Intersolar' },
  ];

  const tasks: Record<string, unknown>[] = [
    { id: 'task-existing-1', companyId: 'c-helios', projectId: 'p-hel-oem', title: 'Existing 1', status: TaskStatus.TODO },
    { id: 'task-existing-2', companyId: 'c-helios', projectId: 'p-hel-oem', title: 'Existing 2', status: TaskStatus.TODO },
    { id: 'task-verve-1', companyId: 'c-verve', projectId: 'p-verve-v2', title: 'Verve 1', status: TaskStatus.TODO },
  ];
  const taskDependencies: Record<string, unknown>[] = [];
  const discoveryEntries: Record<string, unknown>[] = [];
  const discoveryChecklist: Record<string, unknown>[] = [];
  const auditFindings: Record<string, unknown>[] = [];
  const presenceAudits: Record<string, unknown>[] = [];
  const budgetScenarios: Record<string, unknown>[] = [];
  const budgetLineItems: Record<string, unknown>[] = [];
  const milestones: Record<string, unknown>[] = [];
  const workflowTemplates: Record<string, unknown>[] = [
    {
      id: 'tpl-1',
      name: 'Sprint Template',
      isSystem: true,
      definition: {
        milestones: [{ phase: WorkflowPhase.DISCOVERY, title: 'Discovery Gate', offsetDays: 7 }],
        tasks: [{ title: 'Kickoff Review', milestoneIndex: 0, offsetDays: 3 }],
      },
    },
  ];
  const aiProviders: Record<string, unknown>[] = [
    {
      id: 'ai-1',
      name: 'DeepSeek Direct',
      providerType: AiProviderType.DEEPSEEK,
      baseUrl: 'https://api.deepseek.com/v1',
      defaultModel: 'deepseek-chat',
      availableModels: ['deepseek-chat', 'deepseek-reasoner'],
      encryptedApiKey: 'v1:fake:fake:fake',
      keyHint: 'sk-...9999',
      isFreeTier: false,
      priorityOrder: 1,
      isEnabled: true,
    },
  ];
  const credentialsList: Record<string, unknown>[] = [];
  const websiteConnections: Record<string, unknown>[] = [];
  const websiteLinkChecks: Record<string, unknown>[] = [];
  const auditLogs: Record<string, unknown>[] = [];

  const prisma = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => users.find((u) => u.id === where.id) ?? null,
    },
    company: {
      findUnique: async ({ where, select }: { where: { id: string }; select?: { members?: { where: { userId: string } } } }) => {
        const c = companies.find((x) => x.id === where.id);
        if (!c) return null;
        const uid = select?.members?.where.userId;
        return { ...c, members: uid ? companyMembers.filter((m) => m.companyId === c.id && m.userId === uid) : [] };
      },
      findMany: async ({ where }: { where?: { members?: { some?: { userId: string } } } }) => {
        const uid = where?.members?.some?.userId;
        const list = uid
          ? companies.filter((c) => companyMembers.some((m) => m.companyId === c.id && m.userId === uid))
          : companies;
        return list.map((c) => ({ ...c, members: [], _count: { businessUnits: 0 } }));
      },
    },
    companyMember: {
      findFirst: async ({ where }: { where: { id: string; companyId: string } }) => {
        const m = companyMembers.find((x) => x.id === where.id && x.companyId === where.companyId);
        if (!m) return null;
        const u = users.find((x) => x.id === m.userId);
        return { ...m, user: { name: u?.name ?? '' } };
      },
      count: async ({ where }: { where: { companyId: string; role: CompanyRole } }) =>
        companyMembers.filter((m) => m.companyId === where.companyId && m.role === where.role).length,
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = companyMembers.findIndex((m) => m.id === where.id);
        if (idx >= 0) companyMembers.splice(idx, 1);
      },
    },
    project: {
      findUnique: async ({ where, select }: { where: { id: string }; select?: { members?: { where: { userId: string } } } }) => {
        const p = projects.find((x) => x.id === where.id);
        if (!p) return null;
        const uid = select?.members?.where.userId;
        return {
          ...p,
          members: uid ? projectMembers.filter((m) => m.projectId === p.id && m.userId === uid) : [],
          company: { members: uid ? companyMembers.filter((m) => m.companyId === p.companyId && m.userId === uid) : [] },
        };
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const p = projects.find((x) => x.id === where.id)!;
        return {
          ...p,
          baseline: [],
          intakeMeta: {},
          company: { brandGuidelines: null, audiences: [], competitors: [] },
        };
      },
      findMany: async ({ where }: { where?: Record<string, unknown> }) => {
        const matchesProject = (p: (typeof projects)[number], w: Record<string, unknown> | undefined): boolean => {
          if (!w) return true;
          if (Array.isArray(w.AND)) return w.AND.every((sub) => matchesProject(p, sub as Record<string, unknown>));
          if (Array.isArray(w.OR)) return w.OR.some((sub) => matchesProject(p, sub as Record<string, unknown>));
          if (w.companyId !== undefined && p.companyId !== w.companyId) return false;
          const membersSome = (w.members as { some?: { userId?: string } } | undefined)?.some;
          if (membersSome?.userId && !projectMembers.some((m) => m.projectId === p.id && m.userId === membersSome.userId)) {
            return false;
          }
          const compMembersSome = (
            w.company as { members?: { some?: { userId?: string; role?: { in?: CompanyRole[] } } } } | undefined
          )?.members?.some;
          if (compMembersSome?.userId) {
            const roles = compMembersSome.role?.in;
            if (
              !companyMembers.some(
                (m) =>
                  m.companyId === p.companyId &&
                  m.userId === compMembersSome.userId &&
                  (!roles || roles.includes(m.role)),
              )
            ) {
              return false;
            }
          }
          return true;
        };

        return projects
          .filter((p) => matchesProject(p, where))
          .map((p) => ({
            ...p,
            businessUnit: null,
            offerings: [],
            campaigns: [],
            _count: { offerings: 0, campaigns: 0, tasks: 0 },
          }));
      },
    },
    projectMember: {
      deleteMany: async ({ where }: { where: { companyId: string; userId: string } }) => {
        projectMembers = projectMembers.filter((m) => !(m.companyId === where.companyId && m.userId === where.userId));
      },
    },
    offering: {
      findFirst: async ({ where }: { where: { id: string; projectId: string; companyId: string } }) =>
        offerings.find((o) => o.id === where.id && o.projectId === where.projectId && o.companyId === where.companyId) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => ({ id: `off-${offerings.length + 1}`, ...data }),
    },
    campaign: {
      findFirst: async ({ where }: { where: { id: string; projectId: string; companyId: string } }) =>
        campaigns.find((c) => c.id === where.id && c.projectId === where.projectId && c.companyId === where.companyId) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => ({ id: `camp-${campaigns.length + 1}`, ...data }),
    },
    task: {
      findFirst: async ({ where }: { where: { id: string; projectId: string; companyId: string } }) =>
        tasks.find((t) => t.id === where.id && t.projectId === where.projectId && t.companyId === where.companyId) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const t = { id: `task-${tasks.length + 1}`, ...data };
        tasks.push(t);
        return t;
      },
      createMany: async ({ data }: { data: Record<string, unknown>[] }) => {
        for (const d of data) tasks.push({ id: `task-${tasks.length + 1}`, ...d });
      },
    },
    taskDependency: {
      findMany: async ({ where }: { where: { projectId: string; companyId: string } }) =>
        taskDependencies.filter((d) => d.projectId === where.projectId && d.companyId === where.companyId),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const dep = { id: `dep-${taskDependencies.length + 1}`, ...data };
        taskDependencies.push(dep);
        return dep;
      },
    },
    intelligenceAssessment: {
      findUnique: async () => null,
    },
    intelligenceItem: {
      findMany: async () => [],
    },
    presenceAudit: {
      findUnique: async ({ where }: { where: { projectId: string } }) =>
        presenceAudits.find((a) => a.projectId === where.projectId) ?? null,
      upsert: async ({ where, create, update }: { where: { projectId: string }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const idx = presenceAudits.findIndex((a) => a.projectId === where.projectId);
        if (idx >= 0) {
          presenceAudits[idx] = { ...presenceAudits[idx], ...update };
          return presenceAudits[idx];
        }
        const rec = { id: `pa-${presenceAudits.length + 1}`, ...create };
        presenceAudits.push(rec);
        return rec;
      },
    },
    presenceAuditFinding: {
      findMany: async ({ where }: { where: { projectId: string; companyId: string } }) =>
        auditFindings.filter((f) => f.projectId === where.projectId && f.companyId === where.companyId),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const f = { id: `paf-${auditFindings.length + 1}`, ...data };
        auditFindings.push(f);
        return f;
      },
    },
    milestone: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const m = { id: `ms-${milestones.length + 1}`, ...data };
        milestones.push(m);
        return m;
      },
    },
    workflowTemplate: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        workflowTemplates.find((t) => t.id === where.id) ?? null,
    },
    budgetScenario: {
      findMany: async ({ where }: { where: { projectId: string; companyId: string } }) =>
        budgetScenarios
          .filter((s) => s.projectId === where.projectId && s.companyId === where.companyId)
          .map((s) => ({ ...s, lineItems: budgetLineItems.filter((li) => li.scenarioId === s.id) })),
      findFirst: async ({ where }: { where: { id: string; projectId: string; companyId: string } }) =>
        budgetScenarios.find((s) => s.id === where.id && s.projectId === where.projectId && s.companyId === where.companyId) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const s = { id: `bs-${budgetScenarios.length + 1}`, ...data };
        budgetScenarios.push(s);
        return s;
      },
      updateMany: async ({ where, data }: { where: { projectId: string; companyId: string }; data: Record<string, unknown> }) => {
        for (const s of budgetScenarios) {
          if (s.projectId === where.projectId && s.companyId === where.companyId) Object.assign(s, data);
        }
      },
    },
    budgetLineItem: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const li = { id: `bli-${budgetLineItems.length + 1}`, ...data };
        budgetLineItems.push(li);
        return li;
      },
    },
    aiProviderConfig: {
      findMany: async ({ where }: { where?: { isEnabled?: boolean } }) =>
        where?.isEnabled ? aiProviders.filter((p) => p.isEnabled) : aiProviders,
    },
    credentialSecret: {
      findMany: async ({ where }: { where?: Record<string, unknown> }) =>
        credentialsList.filter((c) => (!where?.projectId || c.projectId === where.projectId) && (!where?.scope || c.scope === where.scope)),
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        credentialsList.find((c) => {
          if (where.id && c.id !== where.id) return false;
          if (where.companyId && c.companyId !== where.companyId) return false;
          if (where.isActive !== undefined && c.isActive !== where.isActive) return false;
          if (Array.isArray(where.OR)) {
            return (where.OR as Record<string, unknown>[]).some(
              (branch) =>
                (!branch.scope || c.scope === branch.scope) &&
                (!branch.projectId || c.projectId === branch.projectId),
            );
          }
          return true;
        }) ?? null,
      create: async ({ data, select }: { data: Record<string, unknown>; select?: Record<string, boolean> }) => {
        const item = { id: `cred-${credentialsList.length + 1}`, isActive: true, ...data };
        credentialsList.push(item);
        if (!select) return item;
        return Object.fromEntries(Object.entries(item).filter(([k]) => select[k]));
      },
    },
    websiteConnection: {
      findMany: async ({ where }: { where: Record<string, unknown> }) => {
        const projectFilter = where.project as { OR?: Record<string, unknown>[] } | undefined;
        let allowedProjectIds: Set<string> | null = null;
        if (projectFilter?.OR) {
          allowedProjectIds = new Set(
            projects
              .filter((p) => {
                const isMember = projectMembers.some((m) => m.projectId === p.id && m.userId === 'u-maya');
                const compMgr = companyMembers.some(
                  (cm) => cm.companyId === p.companyId && cm.userId === 'u-maya' && (cm.role === 'OWNER' || cm.role === 'MANAGER'),
                );
                return (where.project && JSON.stringify(where.project).includes('u-maya') ? isMember || compMgr : true);
              })
              .map((p) => p.id),
          );
        }
        return websiteConnections
          .filter((w) => {
            if (where.projectId && w.projectId !== where.projectId) return false;
            if (where.companyId && w.companyId !== where.companyId) return false;
            if (allowedProjectIds && !allowedProjectIds.has(w.projectId as string)) return false;
            return true;
          })
          .map((w) => {
            const comp = companies.find((c) => c.id === w.companyId)!;
            const proj = projects.find((p) => p.id === w.projectId)!;
            return {
              ...w,
              company: { id: comp.id, name: comp.name, slug: comp.slug },
              project: { id: proj.id, name: proj.name, code: null, sector: proj.sector },
              credential: null,
              blogPosts: [],
              linkChecks: [],
              _count: { blogPosts: 0, linkChecks: 0 },
            };
          });
      },
      findFirst: async ({ where }: { where: { id: string; companyId: string; projectId: string } }) =>
        websiteConnections.find((w) => w.id === where.id && w.companyId === where.companyId && w.projectId === where.projectId) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: `wc-${websiteConnections.length + 1}`, ...data, credential: null };
        websiteConnections.push(rec);
        return rec;
      },
    },
    websiteLinkCheck: {
      groupBy: async () => [],
      createMany: async ({ data }: { data: Record<string, unknown>[] }) => {
        for (const d of data) websiteLinkChecks.push(d);
      },
    },
    discoveryEntry: {
      findMany: async ({ where }: { where: { projectId: string; companyId: string } }) =>
        discoveryEntries.filter((e) => e.projectId === where.projectId && e.companyId === where.companyId),
      findFirst: async ({ where }: { where: { id: string; projectId: string; companyId: string } }) =>
        discoveryEntries.find((e) => e.id === where.id && e.projectId === where.projectId && e.companyId === where.companyId) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const e = { id: `de-${discoveryEntries.length + 1}`, owner: null, ...data };
        discoveryEntries.push(e);
        return e;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const idx = discoveryEntries.findIndex((e) => e.id === where.id);
        discoveryEntries[idx] = { ...discoveryEntries[idx], ...data };
        return discoveryEntries[idx];
      },
    },
    discoveryChecklistItem: {
      findMany: async ({ where }: { where: { projectId: string; companyId: string } }) =>
        discoveryChecklist.filter((c) => c.projectId === where.projectId && c.companyId === where.companyId),
      findFirst: async ({ where }: { where: { id: string; projectId: string; companyId: string } }) =>
        discoveryChecklist.find((c) => c.id === where.id && c.projectId === where.projectId && c.companyId === where.companyId) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const item = { id: `dci-${discoveryChecklist.length + 1}`, owner: null, ...data };
        discoveryChecklist.push(item);
        return item;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const idx = discoveryChecklist.findIndex((c) => c.id === where.id);
        discoveryChecklist[idx] = { ...discoveryChecklist[idx], ...data };
        return discoveryChecklist[idx];
      },
      updateMany: async ({ where, data }: { where: { id: { in: string[] } }; data: Record<string, unknown> }) => {
        for (const item of discoveryChecklist) {
          if (where.id.in.includes(item.id as string)) Object.assign(item, data);
        }
      },
      createMany: async ({ data }: { data: Record<string, unknown>[] }) => {
        for (const d of data) discoveryChecklist.push({ id: `dci-${discoveryChecklist.length + 1}`, owner: null, ...d });
      },
    },
    auditLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => auditLogs.push(data),
    },
    $transaction: async (arg: unknown) => (typeof arg === 'function' ? arg(prisma) : arg),
  };

  const mockConfig = {
    get: (k: string) => (k === 'JWT_SECRET' ? 'super-secret-jwt-key-at-least-32-characters-long' : undefined),
    getOrThrow: (k: string) => {
      if (k === 'JWT_SECRET') return 'super-secret-jwt-key-at-least-32-characters-long';
      throw new Error(`Missing config ${k}`);
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cryptoSvc = new CryptoService(mockConfig as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const access = new AccessService(prisma as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const audit = new AuditService(prisma as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const credentials = new CredentialsService(prisma as any, access, audit, cryptoSvc);
  return {
    users,
    access,
    audit,
    cryptoSvc,
    credentials,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    companies: new CompaniesService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    projects: new ProjectsService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    offerings: new OfferingsService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    campaigns: new CampaignsService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tasks: new TasksService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    discovery: new DiscoveryService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    intelligence: new IntelligenceService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    audits: new AuditsService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    roadmap: new RoadmapService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    budgets: new BudgetsService(prisma as any, access, audit),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ai: new AiService(prisma as any, access, audit, cryptoSvc, credentials),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    connectors: new ConnectorsService(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma as any,
      access,
      audit,
      credentials,
      cryptoSvc,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      new AiService(prisma as any, access, audit, cryptoSvc, credentials),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      new AuditsService(prisma as any, access, audit),
    ),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dashboard: new DashboardService(prisma as any, access),
  };
}

test('company isolation: member of Helios cannot read or touch Verve (returns 404 NotFound)', async () => {
  const env = makeInMemoryEnv();
  const maya = env.users[1];

  await assert.rejects(
    () => env.access.requireCompany(maya, 'c-verve', 'VIEW'),
    (err: unknown) => err instanceof NotFoundException,
  );
  await assert.rejects(
    () => env.access.requireProject(maya, 'p-verve-v2', 'VIEW'),
    (err: unknown) => err instanceof NotFoundException,
  );
});

test('project isolation within same company: Maya sees Helios OEM but NOT Helios D2C', async () => {
  const env = makeInMemoryEnv();
  const maya = env.users[1];

  const accessOem = await env.access.requireProject(maya, 'p-hel-oem', 'EDIT');
  assert.equal(accessOem.level, 'EDIT');

  await assert.rejects(
    () => env.access.requireProject(maya, 'p-hel-d2c', 'VIEW'),
    (err: unknown) => err instanceof NotFoundException,
  );

  const visibleProjects = await env.projects.listForCompany(maya, 'c-helios', {});
  assert.deepEqual(
    visibleProjects.map((p) => p.id),
    ['p-hel-oem'],
  );
});

test('company VIEWER role caps project access to VIEW even if projectRole is LEAD', async () => {
  const env = makeInMemoryEnv();
  const liam = env.users[2];

  const accessOem = await env.access.requireProject(liam, 'p-hel-oem', 'VIEW');
  assert.equal(accessOem.level, 'VIEW');

  await assert.rejects(
    () => env.offerings.create(liam, 'p-hel-oem', { name: 'Blocked Edit', type: 'PHYSICAL_PRODUCT' }),
    (err: unknown) => err instanceof ForbiddenException,
  );
});

test('cross-project / cross-company linking and out-of-project task assignees are blocked', async () => {
  const env = makeInMemoryEnv();
  const maya = env.users[1];

  // Cannot create a campaign in Helios OEM linked to Verve SDK offering
  await assert.rejects(
    () =>
      env.campaigns.create(maya, 'p-hel-oem', {
        name: 'Cross-Tenant Leak Attempt',
        offeringId: 'off-verve-1',
        channels: ['LinkedIn'],
      }),
    (err: unknown) => err instanceof BadRequestException,
  );

  // Cannot assign a task in Helios OEM to Chloe (who only belongs to Verve)
  await assert.rejects(
    () =>
      env.tasks.create(maya, 'p-hel-oem', {
        title: 'Assign outside company',
        assigneeId: 'u-chloe',
      }),
    (err: unknown) => err instanceof BadRequestException,
  );

  // Valid task creation within same project succeeds
  const created = await env.tasks.create(maya, 'p-hel-oem', {
    title: 'Valid OEM task',
    offeringId: 'off-hel-1',
    campaignId: 'camp-hel-1',
    assigneeId: 'u-maya',
    status: TaskStatus.DONE,
  });
  assert.ok(created.completedAt instanceof Date);
});

test('removing a user from a company immediately revokes all their project access in that company', async () => {
  const env = makeInMemoryEnv();
  const admin = env.users[0];
  const maya = env.users[1];

  await env.companies.removeMember(admin, 'c-helios', 'cm-1');
  await assert.rejects(
    () => env.access.requireProject(maya, 'p-hel-oem', 'VIEW'),
    (err: unknown) => err instanceof NotFoundException,
  );
});

// ---------------------------------------------------------------------------
// 3. Module 2: Setup & Discovery (Gap Analysis, Epistemic Metadata, Checklist)
// ---------------------------------------------------------------------------

test('discovery gap detection, epistemic intake metadata, and checklist sync work end-to-end', async () => {
  const schema = buildIntakeSchema(Sector.SAAS, ['B2B']);
  const meta = validateIntakeMeta(schema, {
    'business.businessModelSummary': {
      classification: EvidenceClassification.CONFIRMED_CLIENT,
      sourceLabel: 'Client Kickoff Notes',
    },
    'assets.analyticsAccess': {
      classification: EvidenceClassification.OPEN_QUESTION,
    },
    'nonexistent.field': {
      classification: EvidenceClassification.TEAM_ASSUMPTION,
    },
  });
  assert.equal(meta['business.businessModelSummary']?.classification, EvidenceClassification.CONFIRMED_CLIENT);
  assert.equal(meta['nonexistent.field'], undefined);
  assert.throws(
    () =>
      validateIntakeMeta(schema, {
        'business.businessModelSummary': {
          classification: EvidenceClassification.PUBLIC_RESEARCH,
          sourceUrl: 'ftp://bad-protocol',
        },
      }),
    (err: unknown) => err instanceof BadRequestException,
  );

  const gaps = analyzeDiscoveryGaps({
    sector: Sector.SAAS,
    customerModels: ['B2B'],
    intake: { business: { businessModelSummary: 'B2B SaaS subscription', geographies: ['US'] } },
    baseline: [],
    company: { brandGuidelines: null, audiences: [], competitors: [] },
    entries: [{ classification: EvidenceClassification.OPEN_QUESTION, status: DiscoveryEntryStatus.OPEN }],
  });
  assert.ok(gaps.some((g) => g.key === 'project:baseline'));
  assert.ok(gaps.some((g) => g.key === 'company:brand'));
  assert.ok(gaps.some((g) => g.key === 'discovery:open_questions'));
  assert.ok(gaps.some((g) => g.fieldRef === 'saas.activationEvent'));
  assert.ok(starterChecklistFor(Sector.SAAS, ['B2B']).some((s) => s.fieldRef === 'b2b.icp'));
  assert.equal(
    isFieldRefFilled('business.businessModelSummary', { business: { businessModelSummary: 'Done' } }, [], null),
    true,
  );
});

test('discovery entries enforce project isolation, support open question promotion, and sync checklist', async () => {
  const env = makeInMemoryEnv();
  const maya = env.users[1];
  const liam = env.users[2];
  const chloe = env.users[3];

  // Liam (company VIEWER) cannot create discovery entries in Helios OEM
  await assert.rejects(
    () =>
      env.discovery.createEntry(liam, 'p-hel-oem', {
        classification: EvidenceClassification.TEAM_ASSUMPTION,
        title: 'Blocked',
        content: 'Should fail for VIEWER',
      }),
    (err: unknown) => err instanceof ForbiddenException,
  );

  // Chloe (Verve) cannot view Helios OEM discovery at all (404 NotFound)
  await assert.rejects(
    () => env.discovery.overview(chloe, 'p-hel-oem'),
    (err: unknown) => err instanceof NotFoundException,
  );

  // Maya creates an Open Question in Helios OEM and promotes it to Confirmed Client Data
  const q = await env.discovery.createEntry(maya, 'p-hel-oem', {
    classification: EvidenceClassification.OPEN_QUESTION,
    category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
    title: 'Confirm CRM tool',
    content: 'Does Helios OEM use HubSpot or Salesforce?',
  });
  assert.equal(q.status, DiscoveryEntryStatus.OPEN);

  const promoted = await env.discovery.promoteEntry(maya, 'p-hel-oem', q.id, {
    targetClassification: 'CONFIRMED_CLIENT',
    resolution: 'Client confirmed HubSpot Enterprise with 2 regional pipelines.',
    sourceLabel: 'Client Ops Call',
  });
  assert.equal(promoted.original.status, DiscoveryEntryStatus.ANSWERED);
  assert.equal(promoted.promoted.classification, EvidenceClassification.CONFIRMED_CLIENT);

  // Sync checklist + turn item into a Task
  const synced = await env.discovery.syncChecklist(maya, 'p-hel-oem');
  assert.ok(synced.checklist.length >= 8);
  const firstMissing = synced.checklist.find((i) => i.status === ChecklistItemStatus.MISSING);
  assert.ok(firstMissing);
  const task = await env.discovery.createTaskFromChecklistItem(maya, 'p-hel-oem', firstMissing.id);
  assert.ok(String(task.title).startsWith('Discovery:'));
});

// ---------------------------------------------------------------------------
// 4. Modules 3, 4, 6, 7, 13 & 17
// ---------------------------------------------------------------------------

test('intelligence adapts questions per sector and enforces crypto safeguards', async () => {
  const mfgPrompts = sectorIntelligencePromptsFor(Sector.MANUFACTURING);
  const cryptoPrompts = sectorIntelligencePromptsFor(Sector.CRYPTO_BLOCKCHAIN);
  assert.ok(mfgPrompts.some((p) => p.key === 'supplyCapacity'));
  assert.ok(cryptoPrompts.some((p) => p.key === 'claimsComplianceRisk'));

  const env = makeInMemoryEnv();
  const chloe = env.users[3];
  const overview = await env.intelligence.overview(chloe, 'p-verve-v2');
  assert.equal(overview.isCrypto, true);
  assert.ok(overview.cryptoNotice?.includes('investment, legal, or financial advice'));
  assert.equal(overview.areas.find((a) => a.key === IntelligenceArea.MARKET_DEMAND)?.itemCount, 0);
});

test('presence audit refuses scores on MISSING/UNVERIFIABLE findings and blocks SSRF targets', async () => {
  const env = makeInMemoryEnv();
  const maya = env.users[1];

  // Missing finding strips any guessed numeric score
  const missingFinding = await env.audits.createFinding(maya, 'p-hel-oem', {
    dimension: AuditDimension.REVIEWS_REPUTATION,
    status: AuditFindingStatus.MISSING,
    score: 80, // should be forced to null because status != VERIFIED
    title: 'Missing review access',
    finding: 'Private customer feedback portal is inaccessible.',
  });
  assert.equal(missingFinding.score, null);

  await env.audits.createFinding(maya, 'p-hel-oem', {
    dimension: AuditDimension.WEBSITE_UX,
    status: AuditFindingStatus.VERIFIED,
    score: 70,
    title: 'Homepage clarity',
    finding: 'Hero CTA verified on live page.',
  });

  const summary = await env.audits.overview(maya, 'p-hel-oem');
  assert.equal(summary.overallScore, 70);
  assert.equal(summary.missingOrUnverifiedCount, 1);

  await assert.rejects(
    () => env.audits.checkPublicUrl(maya, 'p-hel-oem', 'http://127.0.0.1:4000/api/health'),
    (err: unknown) => err instanceof BadRequestException,
  );
  await assert.rejects(
    () => env.audits.checkPublicUrl(maya, 'p-hel-oem', 'http://169.254.169.254/latest/meta-data/'),
    (err: unknown) => err instanceof BadRequestException,
  );
});

test('task dependencies prevent cycles and cross-project links; workflow templates instantiate milestones & tasks', async () => {
  const env = makeInMemoryEnv();
  const maya = env.users[1];

  // Task 1 depends on Task 2 -> valid
  await env.tasks.addDependency(maya, 'p-hel-oem', 'task-existing-1', 'task-existing-2');

  // Task 2 depends on Task 1 -> cycle blocked
  await assert.rejects(
    () => env.tasks.addDependency(maya, 'p-hel-oem', 'task-existing-2', 'task-existing-1'),
    (err: unknown) => err instanceof BadRequestException,
  );

  // Cross-project dependency blocked
  await assert.rejects(
    () => env.tasks.addDependency(maya, 'p-hel-oem', 'task-existing-1', 'task-verve-1'),
    (err: unknown) => err instanceof BadRequestException,
  );

  // Apply workflow template
  const applied = await env.roadmap.applyTemplate(maya, 'p-hel-oem', 'tpl-1', {});
  assert.equal(applied.milestonesCreated, 1);
  assert.equal(applied.tasksCreated, 1);
});

test('budget scenarios calculate monthly/quarterly/one-time estimate totals accurately', async () => {
  const env = makeInMemoryEnv();
  const maya = env.users[1];

  const scenario = await env.budgets.createScenario(maya, 'p-hel-oem', {
    name: 'Recommended Plan',
    type: BudgetScenarioType.RECOMMENDED,
    currency: 'EUR',
  });
  await env.budgets.createLineItem(maya, 'p-hel-oem', scenario.id, {
    category: BudgetCategory.RESEARCH,
    title: 'Initial audit',
    amount: 1000,
    frequency: BudgetFrequency.ONE_TIME,
    durationMonths: 3,
  });
  await env.budgets.createLineItem(maya, 'p-hel-oem', scenario.id, {
    category: BudgetCategory.MEDIA,
    title: 'LinkedIn Ads',
    amount: 2000,
    frequency: BudgetFrequency.MONTHLY,
    durationMonths: 3,
  });

  const overview = await env.budgets.overview(maya, 'p-hel-oem');
  assert.equal(overview.scenarios.length, 1);
  assert.equal(overview.scenarios[0].totalAmount, 7000);
  assert.equal(overview.scenarios[0].categoryTotals.MEDIA, 6000);
});

test('credential vault encrypts/masks secrets, scrubs prompts, and hides AI provider hints from non-admins', async () => {
  const env = makeInMemoryEnv();
  const admin = env.users[0];
  const maya = env.users[1];
  const chloe = env.users[3];

  const plain = 'sk-super-secret-token-987654';
  const cipher = env.cryptoSvc.encrypt(plain);
  assert.ok(!cipher.includes(plain));
  assert.equal(env.cryptoSvc.decrypt(cipher), plain);
  assert.equal(env.cryptoSvc.scrub(`Use key ${plain} here`, [plain]), 'Use key [REDACTED_SECRET] here');

  // Maya is CONTRIBUTOR (EDIT, not MANAGE) on Helios OEM -> cannot store project credentials
  await assert.rejects(
    () =>
      env.credentials.createProject(maya, 'p-hel-oem', {
        provider: 'Meta Ads',
        label: 'Test',
        secret: plain,
      }),
    (err: unknown) => err instanceof ForbiddenException,
  );

  // Chloe is MANAGER on Verve -> can store Verve credential, and returned object never leaks plaintext/ciphertext
  const saved = await env.credentials.createProject(chloe, 'p-verve-v2', {
    provider: 'Telegram Bot',
    label: 'Community Bot',
    secret: plain,
  });
  assert.equal((saved as Record<string, unknown>).encryptedSecret, undefined);
  assert.equal(saved.secretHint, 'sk-s...7654');

  // AI providers: Admin sees keyHint, Member sees hasApiKey but keyHint is null
  const adminProviders = await env.ai.listProviders(admin);
  const memberProviders = await env.ai.listProviders(maya);
  assert.equal(adminProviders[0].keyHint, 'sk-...9999');
  assert.equal(memberProviders[0].keyHint, null);
  assert.equal(memberProviders[0].hasApiKey, true);
});

// ---------------------------------------------------------------------------
// 5. Website Connectors, Avora Bank Benchmark & Ditya Group Slug Auditing
// ---------------------------------------------------------------------------

test('platform presets reflect Avora Bank benchmark standard, GBN /blogs prefix, and Avora Library AI Book Studio', () => {
  const avoraBankScore = computeBenchmarkScore(PLATFORM_PRESETS.AVORA_BANK.benchmarkChecks);
  assert.equal(avoraBankScore, 100);
  assert.equal(PLATFORM_PRESETS.AVORA_BANK.isBenchmark, true);
  assert.equal(PLATFORM_PRESETS.AVORA_BANK.authType, 'BEARER_JWT');

  assert.equal(
    buildCanonicalBlogUrl('https://gbncircle.com', PLATFORM_PRESETS.GBN_CIRCLE.defaultBlogBasePath, 'trust-network', false),
    'https://gbncircle.com/blogs/trust-network',
  );
  assert.equal(
    buildCanonicalBlogUrl('https://www.dityagroup.com', PLATFORM_PRESETS.DITYA_GROUP.defaultBlogBasePath, 'bay-leaf', true),
    'https://www.dityagroup.com/blog/bay-leaf/',
  );
  assert.equal(PLATFORM_PRESETS.AVORA_LIBRARY.capabilities.supportsAiBooks, true);
  assert.equal(
    stripAiMarkdownFormatting('**Avora Headline** with `code` and __accent__'),
    'Avora Headline with code and accent',
  );
});

test('sitemap analyzer detects blog_ext_ leaks, /contact 404s, and trailing-slash mismatches', () => {
  const dirtySitemap = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>https://www.dityagroup.com/</loc></url>
      <url><loc>https://www.dityagroup.com/blog/valid-post/</loc></url>
      <url><loc>https://www.dityagroup.com/blog/missing-slash</loc></url>
      <url><loc>https://www.dityagroup.com/blog_ext_my-post</loc></url>
      <url><loc>https://www.dityagroup.com/contact</loc></url>
    </urlset>`;
  const analyzed = analyzeSitemapXml(dirtySitemap, true, { checkDityaContactRoute: true });
  assert.equal(analyzed.filter((x) => x.issueType === 'OK').length, 2);
  assert.ok(analyzed.some((x) => x.issueType === 'TRAILING_SLASH_MISMATCH' && x.url.endsWith('missing-slash')));
  assert.ok(analyzed.some((x) => x.issueType === 'BLOG_EXT_LEAK'));
  assert.ok(analyzed.some((x) => x.issueType === 'BROKEN_CONTACT_ROUTE'));

  // Non-Ditya platforms treat /contact as valid
  const nonDityaAnalyzed = analyzeSitemapXml(dirtySitemap, true, { checkDityaContactRoute: false });
  assert.equal(nonDityaAnalyzed.some((x) => x.issueType === 'BROKEN_CONTACT_ROUTE'), false);

  assert.throws(() => parseSafeHttpUrl('http://127.0.0.1:4000'), (e: unknown) => e instanceof BadRequestException);
  assert.throws(() => parseSafeHttpUrl('http://localhost:3000'), (e: unknown) => e instanceof BadRequestException);
});

test('website connections enforce strict workspace & credential isolation across companies', async () => {
  const env = makeInMemoryEnv();
  const admin = env.users[0];
  const maya = env.users[1];
  const chloe = env.users[3];

  const verveCred = await env.credentials.createProject(chloe, 'p-verve-v2', {
    provider: 'GBN Circle Admin',
    label: 'GBN Admin Session',
    accountIdentifier: 'admin@example.com',
    secret: 'SuperSecretPass!2026',
  });

  // Chloe creates Verve's WebsiteConnection with Verve's isolated credential
  const verveConn = await env.connectors.create(chloe, 'p-verve-v2', {
    name: 'GBN Circle CMS',
    platformType: WebsitePlatformType.GBN_CIRCLE,
    siteUrl: 'https://gbncircle.com',
    credentialId: verveCred.id,
  });
  assert.equal(verveConn.companyId, 'c-verve');
  assert.equal(verveConn.blogBasePath, '/blogs');

  // Even platform ADMIN cannot bind Verve's Vault credential into Helios OEM!
  await assert.rejects(
    () =>
      env.connectors.create(admin, 'p-hel-oem', {
        name: 'Cross-Tenant Credential Abuse',
        platformType: WebsitePlatformType.AVORA_INNOVATIONS,
        siteUrl: 'https://avorainnovations.com',
        credentialId: verveCred.id,
      }),
    (err: unknown) => err instanceof BadRequestException,
  );

  // Maya cannot see Verve's website connections in her accessible list or project endpoints
  await assert.rejects(
    () => env.connectors.listForProject(maya, 'p-verve-v2'),
    (err: unknown) => err instanceof NotFoundException,
  );
  const mayaAccessible = await env.connectors.listAccessibleConnections(maya);
  assert.equal(mayaAccessible.length, 0);
});
