import type {
  AdminUser,
  AiProviderItem,
  AiRunItem,
  AuditLogEntry,
  AuthUser,
  BudgetLineItem,
  BudgetScenario,
  BudgetsOverviewResponse,
  BusinessUnit,
  Campaign,
  ClientApprovalItem,
  CompanyDetail,
  CompanyMemberItem,
  CompanySummary,
  CompanyTree,
  ConnectorsOverviewResponse,
  ConnectorsPresetsResponse,
  CredentialSecretItem,
  ProjectWebsiteConnectionItem,
  RemoteBlogSnapshotItem,
  WebsiteConnectionSummary,
  WebsiteLinkCheckItem,
  DashboardResponse,
  DirectoryUser,
  DiscoveryChecklistItem,
  DiscoveryEntry,
  DiscoveryOverviewResponse,
  EnumsResponse,
  IntakeResponse,
  IntelligenceItem,
  IntelligenceOverviewResponse,
  MilestoneItem,
  Offering,
  PresenceAuditFinding,
  PresenceAuditOverviewResponse,
  ProjectDecisionItem,
  ProjectDetail,
  ProjectMemberItem,
  ProjectSummary,
  PromptTemplateItem,
  RoadmapOverviewResponse,
  SectorDetail,
  SectorSummary,
  StrategyOverviewResponse,
  StrategyRecommendation,
  TaskItem,
  WorkflowTemplateItem,
} from './types';

const BASE = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  errors?: string[];

  constructor(status: number, message: string, errors?: string[]) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const text = await res.text();
  let body: Record<string, unknown> | null = null;
  if (text) {
    try {
      body = JSON.parse(text) as Record<string, unknown>;
    } catch {
      body = null;
    }
  }

  if (!res.ok) {
    const rawMsg = body?.message;
    const msg = Array.isArray(rawMsg)
      ? rawMsg.join('; ')
      : typeof rawMsg === 'string'
        ? rawMsg
        : `Request failed (${res.status})`;
    const errs = Array.isArray(body?.errors) ? (body.errors as string[]) : undefined;
    throw new ApiError(res.status, msg, errs);
  }

  return body as T;
}

function qs(params: Record<string, string | boolean | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const authApi = {
  me: () => apiFetch<AuthUser>('/auth/me'),
  login: (email: string, password: string) =>
    apiFetch<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiFetch<{ ok: boolean }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

export const metaApi = {
  enums: () => apiFetch<EnumsResponse>('/meta/enums'),
  sectors: () => apiFetch<SectorSummary[]>('/meta/sectors'),
  sectorDetail: (key: string, models: string[]) =>
    apiFetch<SectorDetail>(`/meta/sectors/${encodeURIComponent(key)}${qs({ models: models.join(',') })}`),
};

export const dashboardApi = {
  overview: () => apiFetch<DashboardResponse>('/dashboard'),
};

export const usersApi = {
  directory: () => apiFetch<DirectoryUser[]>('/users/directory'),
  list: () => apiFetch<AdminUser[]>('/users'),
  create: (payload: { email: string; name: string; password: string; platformRole?: string }) =>
    apiFetch<AdminUser>('/users', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id: string, payload: { name?: string; platformRole?: string; isActive?: boolean; password?: string }) =>
    apiFetch<AdminUser>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
};

export const companiesApi = {
  list: (includeArchived = false) => apiFetch<CompanySummary[]>(`/companies${qs({ includeArchived })}`),
  get: (id: string) => apiFetch<CompanyDetail>(`/companies/${id}`),
  create: (payload: Record<string, unknown>) =>
    apiFetch<CompanyDetail>('/companies', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id: string, payload: Record<string, unknown>) =>
    apiFetch<CompanyDetail>(`/companies/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  remove: (id: string) => apiFetch<{ ok: boolean }>(`/companies/${id}`, { method: 'DELETE' }),
  tree: (id: string) => apiFetch<CompanyTree>(`/companies/${id}/tree`),
  activity: (id: string) => apiFetch<AuditLogEntry[]>(`/companies/${id}/activity`),

  // Business units
  createBusinessUnit: (companyId: string, payload: Record<string, unknown>) =>
    apiFetch<BusinessUnit>(`/companies/${companyId}/business-units`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBusinessUnit: (companyId: string, buId: string, payload: Record<string, unknown>) =>
    apiFetch<BusinessUnit>(`/companies/${companyId}/business-units/${buId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeBusinessUnit: (companyId: string, buId: string) =>
    apiFetch<{ ok: boolean }>(`/companies/${companyId}/business-units/${buId}`, { method: 'DELETE' }),

  // Members
  listMembers: (companyId: string) => apiFetch<CompanyMemberItem[]>(`/companies/${companyId}/members`),
  addMember: (companyId: string, payload: { userId: string; role: string }) =>
    apiFetch<CompanyMemberItem>(`/companies/${companyId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMember: (companyId: string, memberId: string, payload: { role: string }) =>
    apiFetch<CompanyMemberItem>(`/companies/${companyId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeMember: (companyId: string, memberId: string) =>
    apiFetch<{ ok: boolean }>(`/companies/${companyId}/members/${memberId}`, { method: 'DELETE' }),
};

export const projectsApi = {
  listForCompany: (companyId: string, filters?: { businessUnitId?: string; status?: string; sector?: string }) =>
    apiFetch<ProjectSummary[]>(`/companies/${companyId}/projects${qs(filters ?? {})}`),
  create: (companyId: string, payload: Record<string, unknown>) =>
    apiFetch<ProjectDetail>(`/companies/${companyId}/projects`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  get: (projectId: string) => apiFetch<ProjectDetail>(`/projects/${projectId}`),
  update: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<ProjectDetail>(`/projects/${projectId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  remove: (projectId: string) => apiFetch<{ ok: boolean }>(`/projects/${projectId}`, { method: 'DELETE' }),
  getIntake: (projectId: string) => apiFetch<IntakeResponse>(`/projects/${projectId}/intake`),
  saveIntake: (projectId: string, answers: Record<string, unknown>, meta?: Record<string, unknown>) =>
    apiFetch<{
      answers: IntakeResponse['answers'];
      meta: IntakeResponse['meta'];
      progress: IntakeResponse['progress'];
    }>(`/projects/${projectId}/intake`, { method: 'PUT', body: JSON.stringify({ answers, meta }) }),
  activity: (projectId: string) => apiFetch<AuditLogEntry[]>(`/projects/${projectId}/activity`),
  listMembers: (projectId: string) => apiFetch<ProjectMemberItem[]>(`/projects/${projectId}/members`),
  addMember: (projectId: string, payload: { userId: string; role: string }) =>
    apiFetch<ProjectMemberItem>(`/projects/${projectId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMember: (projectId: string, memberId: string, payload: { role: string }) =>
    apiFetch<ProjectMemberItem>(`/projects/${projectId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeMember: (projectId: string, memberId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/members/${memberId}`, { method: 'DELETE' }),
};

export const offeringsApi = {
  list: (projectId: string) => apiFetch<Offering[]>(`/projects/${projectId}/offerings`),
  create: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<Offering>(`/projects/${projectId}/offerings`, { method: 'POST', body: JSON.stringify(payload) }),
  update: (projectId: string, offeringId: string, payload: Record<string, unknown>) =>
    apiFetch<Offering>(`/projects/${projectId}/offerings/${offeringId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (projectId: string, offeringId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/offerings/${offeringId}`, { method: 'DELETE' }),
};

export const campaignsApi = {
  list: (projectId: string, filters?: { status?: string; offeringId?: string }) =>
    apiFetch<Campaign[]>(`/projects/${projectId}/campaigns${qs(filters ?? {})}`),
  create: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<Campaign>(`/projects/${projectId}/campaigns`, { method: 'POST', body: JSON.stringify(payload) }),
  update: (projectId: string, campaignId: string, payload: Record<string, unknown>) =>
    apiFetch<Campaign>(`/projects/${projectId}/campaigns/${campaignId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (projectId: string, campaignId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/campaigns/${campaignId}`, { method: 'DELETE' }),
};

export const tasksApi = {
  listAcross: (filters?: { mine?: boolean; status?: string; companyId?: string; projectId?: string; overdue?: boolean }) =>
    apiFetch<TaskItem[]>(`/tasks${qs(filters ?? {})}`),
  listForProject: (
    projectId: string,
    filters?: { status?: string; type?: string; campaignId?: string; offeringId?: string; overdue?: boolean },
  ) => apiFetch<TaskItem[]>(`/projects/${projectId}/tasks${qs(filters ?? {})}`),
  create: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<TaskItem>(`/projects/${projectId}/tasks`, { method: 'POST', body: JSON.stringify(payload) }),
  update: (projectId: string, taskId: string, payload: Record<string, unknown>) =>
    apiFetch<TaskItem>(`/projects/${projectId}/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  remove: (projectId: string, taskId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/tasks/${taskId}`, { method: 'DELETE' }),
  addDependency: (projectId: string, taskId: string, dependsOnTaskId: string) =>
    apiFetch<unknown>(`/projects/${projectId}/tasks/${taskId}/dependencies`, {
      method: 'POST',
      body: JSON.stringify({ dependsOnTaskId }),
    }),
  removeDependency: (projectId: string, taskId: string, depTaskId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/tasks/${taskId}/dependencies/${depTaskId}`, {
      method: 'DELETE',
    }),
};

export const discoveryApi = {
  overview: (projectId: string) => apiFetch<DiscoveryOverviewResponse>(`/projects/${projectId}/discovery`),
  createEntry: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<DiscoveryEntry>(`/projects/${projectId}/discovery/entries`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateEntry: (projectId: string, entryId: string, payload: Record<string, unknown>) =>
    apiFetch<DiscoveryEntry>(`/projects/${projectId}/discovery/entries/${entryId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  promoteEntry: (projectId: string, entryId: string, payload: Record<string, unknown>) =>
    apiFetch<{ original: DiscoveryEntry; promoted: DiscoveryEntry }>(
      `/projects/${projectId}/discovery/entries/${entryId}/promote`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  deleteEntry: (projectId: string, entryId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/discovery/entries/${entryId}`, { method: 'DELETE' }),
  syncChecklist: (projectId: string) =>
    apiFetch<DiscoveryOverviewResponse>(`/projects/${projectId}/discovery/checklist/sync`, { method: 'POST' }),
  createChecklistItem: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<DiscoveryChecklistItem>(`/projects/${projectId}/discovery/checklist`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateChecklistItem: (projectId: string, itemId: string, payload: Record<string, unknown>) =>
    apiFetch<DiscoveryChecklistItem>(`/projects/${projectId}/discovery/checklist/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteChecklistItem: (projectId: string, itemId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/discovery/checklist/${itemId}`, { method: 'DELETE' }),
  createTaskFromChecklistItem: (projectId: string, itemId: string) =>
    apiFetch<TaskItem>(`/projects/${projectId}/discovery/checklist/${itemId}/create-task`, { method: 'POST' }),
};

export const intelligenceApi = {
  overview: (projectId: string) => apiFetch<IntelligenceOverviewResponse>(`/projects/${projectId}/intelligence`),
  updateAssessment: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<unknown>(`/projects/${projectId}/intelligence/assessment`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  createItem: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<IntelligenceItem>(`/projects/${projectId}/intelligence/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateItem: (projectId: string, itemId: string, payload: Record<string, unknown>) =>
    apiFetch<IntelligenceItem>(`/projects/${projectId}/intelligence/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeItem: (projectId: string, itemId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/intelligence/items/${itemId}`, { method: 'DELETE' }),
};

export const auditsApi = {
  overview: (projectId: string) => apiFetch<PresenceAuditOverviewResponse>(`/projects/${projectId}/audit`),
  updateSummary: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<unknown>(`/projects/${projectId}/audit`, { method: 'PUT', body: JSON.stringify(payload) }),
  createFinding: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<PresenceAuditFinding>(`/projects/${projectId}/audit/findings`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFinding: (projectId: string, findingId: string, payload: Record<string, unknown>) =>
    apiFetch<PresenceAuditFinding>(`/projects/${projectId}/audit/findings/${findingId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeFinding: (projectId: string, findingId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/audit/findings/${findingId}`, { method: 'DELETE' }),
  checkUrl: (projectId: string, url: string) =>
    apiFetch<{
      reachable: boolean;
      status: string;
      httpStatus?: number;
      finalUrl?: string;
      responseTimeMs?: number;
      checkedAt: string;
      title?: string | null;
      metaDescription?: string | null;
      h1?: string | null;
      canonical?: string | null;
      error?: string;
    }>(`/projects/${projectId}/audit/check-url`, { method: 'POST', body: JSON.stringify({ url }) }),
};

export const strategyApi = {
  overview: (projectId: string) => apiFetch<StrategyOverviewResponse>(`/projects/${projectId}/strategy`),
  updateWorkspace: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<unknown>(`/projects/${projectId}/strategy`, { method: 'PUT', body: JSON.stringify(payload) }),
  createRecommendation: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<StrategyRecommendation>(`/projects/${projectId}/strategy/recommendations`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRecommendation: (projectId: string, itemId: string, payload: Record<string, unknown>) =>
    apiFetch<StrategyRecommendation>(`/projects/${projectId}/strategy/recommendations/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeRecommendation: (projectId: string, itemId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/strategy/recommendations/${itemId}`, { method: 'DELETE' }),
};

export const roadmapApi = {
  overview: (projectId: string) => apiFetch<RoadmapOverviewResponse>(`/projects/${projectId}/roadmap`),
  createMilestone: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<MilestoneItem>(`/projects/${projectId}/roadmap/milestones`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMilestone: (projectId: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<MilestoneItem>(`/projects/${projectId}/roadmap/milestones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeMilestone: (projectId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/roadmap/milestones/${id}`, { method: 'DELETE' }),
  createDecision: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<ProjectDecisionItem>(`/projects/${projectId}/roadmap/decisions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDecision: (projectId: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<ProjectDecisionItem>(`/projects/${projectId}/roadmap/decisions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeDecision: (projectId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/roadmap/decisions/${id}`, { method: 'DELETE' }),
  createApproval: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<ClientApprovalItem>(`/projects/${projectId}/roadmap/approvals`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateApproval: (projectId: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<ClientApprovalItem>(`/projects/${projectId}/roadmap/approvals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeApproval: (projectId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/roadmap/approvals/${id}`, { method: 'DELETE' }),
  listTemplates: () => apiFetch<WorkflowTemplateItem[]>('/workflow-templates'),
  createTemplate: (payload: Record<string, unknown>) =>
    apiFetch<WorkflowTemplateItem>('/workflow-templates', { method: 'POST', body: JSON.stringify(payload) }),
  applyTemplate: (projectId: string, templateId: string, startDate?: string) =>
    apiFetch<{ milestonesCreated: number; tasksCreated: number }>(
      `/projects/${projectId}/roadmap/templates/${templateId}/apply`,
      { method: 'POST', body: JSON.stringify({ startDate }) },
    ),
};

export const budgetsApi = {
  overview: (projectId: string) => apiFetch<BudgetsOverviewResponse>(`/projects/${projectId}/budgets`),
  createStarter: (projectId: string) =>
    apiFetch<BudgetsOverviewResponse>(`/projects/${projectId}/budgets/starter`, { method: 'POST' }),
  createScenario: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<BudgetScenario>(`/projects/${projectId}/budgets/scenarios`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateScenario: (projectId: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<BudgetScenario>(`/projects/${projectId}/budgets/scenarios/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeScenario: (projectId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/budgets/scenarios/${id}`, { method: 'DELETE' }),
  createLineItem: (projectId: string, scenarioId: string, payload: Record<string, unknown>) =>
    apiFetch<BudgetLineItem>(`/projects/${projectId}/budgets/scenarios/${scenarioId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateLineItem: (projectId: string, itemId: string, payload: Record<string, unknown>) =>
    apiFetch<BudgetLineItem>(`/projects/${projectId}/budgets/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeLineItem: (projectId: string, itemId: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/budgets/items/${itemId}`, { method: 'DELETE' }),
};

export const aiApi = {
  listProviders: () => apiFetch<AiProviderItem[]>('/ai/providers'),
  createProvider: (payload: Record<string, unknown>) =>
    apiFetch<AiProviderItem>('/ai/providers', { method: 'POST', body: JSON.stringify(payload) }),
  updateProvider: (id: string, payload: Record<string, unknown>) =>
    apiFetch<AiProviderItem>(`/ai/providers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  removeProvider: (id: string) => apiFetch<{ ok: boolean }>(`/ai/providers/${id}`, { method: 'DELETE' }),
  testProvider: (id: string) =>
    apiFetch<{ ok: boolean; model: string; latencyMs: number; preview?: string; error?: string }>(
      `/ai/providers/${id}/test`,
      { method: 'POST' },
    ),
  listPrompts: (projectId?: string) => apiFetch<PromptTemplateItem[]>(`/ai/prompts${qs({ projectId })}`),
  createPrompt: (payload: Record<string, unknown>) =>
    apiFetch<PromptTemplateItem>('/ai/prompts', { method: 'POST', body: JSON.stringify(payload) }),
  removePrompt: (id: string) => apiFetch<{ ok: boolean }>(`/ai/prompts/${id}`, { method: 'DELETE' }),
  listRuns: (projectId?: string) => apiFetch<AiRunItem[]>(`/ai/runs${qs({ projectId })}`),
  run: (payload: Record<string, unknown>) =>
    apiFetch<AiRunItem>('/ai/run', { method: 'POST', body: JSON.stringify(payload) }),
};

export const credentialsApi = {
  listAgency: () => apiFetch<CredentialSecretItem[]>('/credentials/agency'),
  createAgency: (payload: Record<string, unknown>) =>
    apiFetch<CredentialSecretItem>('/credentials/agency', { method: 'POST', body: JSON.stringify(payload) }),
  removeAgency: (id: string) => apiFetch<{ ok: boolean }>(`/credentials/agency/${id}`, { method: 'DELETE' }),
  listProject: (projectId: string) => apiFetch<CredentialSecretItem[]>(`/credentials/projects/${projectId}`),
  createProject: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<CredentialSecretItem>(`/credentials/projects/${projectId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  removeProject: (projectId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/credentials/projects/${projectId}/${id}`, { method: 'DELETE' }),
  listCompany: (companyId: string) => apiFetch<CredentialSecretItem[]>(`/credentials/companies/${companyId}`),
  createCompany: (companyId: string, payload: Record<string, unknown>) =>
    apiFetch<CredentialSecretItem>(`/credentials/companies/${companyId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  removeCompany: (companyId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/credentials/companies/${companyId}/${id}`, { method: 'DELETE' }),
};

export const connectorsApi = {
  presets: () => apiFetch<ConnectorsPresetsResponse>('/connectors/presets'),
  listAccessible: () => apiFetch<WebsiteConnectionSummary[]>('/connectors'),
  listForProject: (projectId: string) => apiFetch<ConnectorsOverviewResponse>(`/projects/${projectId}/connectors`),
  create: (projectId: string, payload: Record<string, unknown>) =>
    apiFetch<ProjectWebsiteConnectionItem>(`/projects/${projectId}/connectors`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (projectId: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<ProjectWebsiteConnectionItem>(`/projects/${projectId}/connectors/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (projectId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/projects/${projectId}/connectors/${id}`, { method: 'DELETE' }),
  test: (projectId: string, id: string) =>
    apiFetch<{ connection: ProjectWebsiteConnectionItem; snapshot: Record<string, unknown> }>(
      `/projects/${projectId}/connectors/${id}/test`,
      { method: 'POST' },
    ),
  syncContent: (projectId: string, id: string) =>
    apiFetch<{ syncedCount: number; pulledAdmin: boolean; errors: string[]; posts: RemoteBlogSnapshotItem[] }>(
      `/projects/${projectId}/connectors/${id}/sync-content`,
      { method: 'POST' },
    ),
  verifyLinks: (projectId: string, id: string, payload?: { recordAuditFindings?: boolean; maxPostsToCheck?: number }) =>
    apiFetch<{ totalChecked: number; brokenCount: number; issueCount: number; checks: WebsiteLinkCheckItem[] }>(
      `/projects/${projectId}/connectors/${id}/verify-links`,
      { method: 'POST', body: JSON.stringify(payload ?? {}) },
    ),
  publishBlog: (projectId: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<{ ok: boolean; mode: string; endpoint: string; slug?: string; remoteResponse: unknown }>(
      `/projects/${projectId}/connectors/${id}/publish-blog`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  runBookStudio: (projectId: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<{ ok: boolean; action: string; remoteResponse: unknown }>(
      `/projects/${projectId}/connectors/${id}/book-studio`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),
};
