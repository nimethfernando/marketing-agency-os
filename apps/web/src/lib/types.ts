export type PlatformRole = 'ADMIN' | 'MEMBER';
export type CompanyRole = 'OWNER' | 'MANAGER' | 'CONTRIBUTOR' | 'VIEWER';
export type ProjectRole = 'LEAD' | 'CONTRIBUTOR' | 'VIEWER';
export type AccessLevel = 'NONE' | 'VIEW' | 'EDIT' | 'MANAGE';

export type CompanyStatus = 'PROSPECT' | 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
export type BusinessUnitType = 'DIVISION' | 'SUB_BRAND' | 'REGION' | 'PRODUCT_LINE' | 'OTHER';
export type Sector =
  | 'PHYSICAL_GOODS'
  | 'ECOMMERCE'
  | 'MARKETPLACE'
  | 'DIGITAL_PRODUCT'
  | 'SAAS'
  | 'SERVICES'
  | 'COACHING_EDUCATION'
  | 'MANUFACTURING'
  | 'LOCAL_BUSINESS'
  | 'CRYPTO_BLOCKCHAIN'
  | 'OTHER';
export type BusinessStage = 'IDEA' | 'PRE_LAUNCH' | 'LAUNCHED' | 'GROWTH' | 'MATURE' | 'TURNAROUND';
export type ProjectStatus = 'DRAFT' | 'DISCOVERY' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
export type OfferingType =
  | 'PHYSICAL_PRODUCT'
  | 'DIGITAL_PRODUCT'
  | 'SOFTWARE'
  | 'SERVICE'
  | 'SUBSCRIPTION'
  | 'PROGRAM'
  | 'BUNDLE'
  | 'TOKEN_PROTOCOL'
  | 'OTHER';
export type OfferingStage = 'CONCEPT' | 'DEVELOPMENT' | 'LAUNCHING' | 'LIVE' | 'IMPROVING' | 'SUNSET';
export type CampaignObjective =
  | 'AWARENESS'
  | 'CONSIDERATION'
  | 'LEADS'
  | 'CONVERSIONS'
  | 'RETENTION'
  | 'LAUNCH'
  | 'COMMUNITY'
  | 'OTHER';
export type CampaignStatus = 'PLANNING' | 'READY' | 'LIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
export type TaskType =
  | 'RESEARCH'
  | 'DECISION'
  | 'CONTENT'
  | 'CREATIVE'
  | 'CAMPAIGN'
  | 'APPROVAL'
  | 'DELIVERABLE'
  | 'ADMIN'
  | 'OTHER';
export type TaskStatus =
  | 'TODO'
  | 'IN_PROGRESS'
  | 'BLOCKED'
  | 'WAITING_CLIENT'
  | 'IN_REVIEW'
  | 'DONE'
  | 'CANCELLED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type DiscoveryCategory =
  | 'BACKGROUND'
  | 'GOALS_CONSTRAINTS'
  | 'RESEARCH_ASSETS'
  | 'COMPETITION_BUYERS'
  | 'TEAM_ACCESS_TOOLS'
  | 'OPEN_QUESTIONS'
  | 'SECTOR_SPECIFIC';
export type EvidenceClassification =
  | 'CONFIRMED_CLIENT'
  | 'PUBLIC_RESEARCH'
  | 'TEAM_ASSUMPTION'
  | 'OPEN_QUESTION';
export type DiscoveryEntryStatus = 'ACTIVE' | 'VALIDATED' | 'DISPROVEN' | 'OPEN' | 'ANSWERED' | 'ARCHIVED';
export type ChecklistItemStatus = 'MISSING' | 'REQUESTED' | 'IN_PROGRESS' | 'RECEIVED' | 'VERIFIED' | 'NOT_APPLICABLE';
export type EvidenceConfidence = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNVERIFIED';
export type IntelligenceArea =
  | 'MARKET_DEMAND'
  | 'COMPETITION'
  | 'PRODUCT_VALUE'
  | 'BUSINESS_MODEL'
  | 'ONLINE_REPUTATION'
  | 'DISTRIBUTION_RETENTION'
  | 'RISKS_BARRIERS'
  | 'SECTOR_ASSESSMENT';
export type IntelligenceSourceType =
  | 'CONFIRMED_CLIENT'
  | 'PUBLIC_RESEARCH'
  | 'TEAM_ASSUMPTION'
  | 'CONNECTED_ACCOUNT';
export type AuditDimension =
  | 'WEBSITE_UX'
  | 'SEO_SEARCH'
  | 'BRAND_MESSAGING'
  | 'REVIEWS_REPUTATION'
  | 'SOCIAL_COMMUNITY'
  | 'LISTINGS_DEMAND'
  | 'COMPETITOR_VISIBILITY';
export type AuditFindingStatus = 'VERIFIED' | 'MISSING' | 'INACCESSIBLE' | 'UNVERIFIABLE';
export type AuditSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type StrategyPillar =
  | 'TARGET_SEGMENTS'
  | 'POSITIONING_VALUE_PROP'
  | 'OFFER_STRUCTURE'
  | 'MESSAGING_VOICE'
  | 'CUSTOMER_JOURNEY'
  | 'GO_TO_MARKET'
  | 'GROWTH_EXPANSION'
  | 'RISKS_VALIDATION';
export type StrategyItemStatus = 'DRAFT' | 'PROPOSED' | 'APPROVED' | 'IN_EXECUTION' | 'RETIRED';
export type WorkflowPhase =
  | 'DISCOVERY'
  | 'RESEARCH'
  | 'STRATEGY'
  | 'PRODUCTION'
  | 'APPROVAL'
  | 'EXECUTION'
  | 'MEASUREMENT'
  | 'ITERATION';
export type MilestoneStatus = 'PLANNED' | 'IN_PROGRESS' | 'AT_RISK' | 'COMPLETED';
export type DecisionStatus = 'PROPOSED' | 'APPROVED' | 'REVISED' | 'SUPERSEDED';
export type ApprovalEntityType = 'STRATEGY' | 'ROADMAP' | 'BUDGET' | 'CONTENT' | 'DELIVERABLE' | 'CAMPAIGN' | 'OTHER';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
export type BudgetScenarioType = 'MINIMUM_VIABLE' | 'RECOMMENDED' | 'GROWTH' | 'CUSTOM';
export type BudgetCategory =
  | 'MEDIA'
  | 'CONTENT_CREATIVE'
  | 'TECHNOLOGY'
  | 'RESEARCH'
  | 'VENDORS'
  | 'DISTRIBUTION'
  | 'OTHER';
export type BudgetFrequency = 'ONE_TIME' | 'MONTHLY' | 'QUARTERLY';
export type AiProviderType = 'DEEPSEEK' | 'OPENROUTER' | 'OPENAI' | 'ANTHROPIC' | 'GEMINI' | 'OLLAMA' | 'CUSTOM_OPENAI';
export type PromptCategory = 'RESEARCH' | 'ANALYSIS' | 'WRITING' | 'PLANNING' | 'REPORTING' | 'CUSTOM';
export type AiRunStatus = 'COMPLETED' | 'FAILED';
export type CredentialScope = 'AGENCY' | 'COMPANY' | 'PROJECT';
export type WebsitePlatformType =
  | 'AVORA_BANK'
  | 'AVORA_INNOVATIONS'
  | 'DITYA_GROUP'
  | 'GBN_CIRCLE'
  | 'AVORA_LIBRARY'
  | 'GENERIC_REST';
export type WebsiteSyncStatus = 'UNCONFIGURED' | 'CONNECTED' | 'AUTH_REQUIRED' | 'DEGRADED' | 'ERROR';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
  lastLoginAt?: string | null;
}

export interface DirectoryUser {
  id: string;
  name: string;
  email: string;
  platformRole: PlatformRole;
}

export interface AdminUser extends DirectoryUser {
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  _count: { companyMemberships: number };
}

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'boolean'
  | 'date'
  | 'url'
  | 'list';

export interface IntakeField {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  help?: string;
  placeholder?: string;
}

export interface IntakeSection {
  key: string;
  title: string;
  description?: string;
  origin: 'core' | 'sector' | 'customer-model';
  fields: IntakeField[];
}

export interface SectorSummary {
  key: Sector;
  label: string;
  description: string;
  examples: string[];
  defaultOfferingType: OfferingType;
  suggestedOfferingTypes: OfferingType[];
  suggestedChannels: string[];
  notices: string[];
  offeringFields: IntakeField[];
}

export interface SectorDetail extends SectorSummary {
  sections: Omit<IntakeSection, 'origin'>[];
  starterTasks: { title: string; type: TaskType }[];
  intakePreview: IntakeSection[];
}

export interface EnumsResponse {
  companyStatus: CompanyStatus[];
  companyRole: CompanyRole[];
  projectRole: ProjectRole[];
  businessUnitType: BusinessUnitType[];
  sector: Sector[];
  businessStage: BusinessStage[];
  projectStatus: ProjectStatus[];
  offeringType: OfferingType[];
  offeringStage: OfferingStage[];
  campaignObjective: CampaignObjective[];
  campaignStatus: CampaignStatus[];
  taskType: TaskType[];
  taskStatus: TaskStatus[];
  taskPriority: TaskPriority[];
  discoveryCategory: DiscoveryCategory[];
  evidenceClassification: EvidenceClassification[];
  discoveryEntryStatus: DiscoveryEntryStatus[];
  checklistItemStatus: ChecklistItemStatus[];
  evidenceConfidence: EvidenceConfidence[];
  intelligenceArea: IntelligenceArea[];
  intelligenceSourceType: IntelligenceSourceType[];
  auditDimension: AuditDimension[];
  auditFindingStatus: AuditFindingStatus[];
  auditSeverity: AuditSeverity[];
  strategyPillar: StrategyPillar[];
  strategyItemStatus: StrategyItemStatus[];
  workflowPhase: WorkflowPhase[];
  milestoneStatus: MilestoneStatus[];
  decisionStatus: DecisionStatus[];
  approvalEntityType: ApprovalEntityType[];
  approvalStatus: ApprovalStatus[];
  budgetScenarioType: BudgetScenarioType[];
  budgetCategory: BudgetCategory[];
  budgetFrequency: BudgetFrequency[];
  aiProviderType: AiProviderType[];
  promptCategory: PromptCategory[];
  websitePlatformType?: WebsitePlatformType[];
  websiteSyncStatus?: WebsiteSyncStatus[];
  customerModels: string[];
  channels: string[];
}

export interface CompanySummary {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  website: string | null;
  status: CompanyStatus;
  updatedAt: string;
  myRole: CompanyRole | null;
  businessUnitCount: number;
  projectCount: number;
}

export interface BusinessUnit {
  id: string;
  companyId: string;
  name: string;
  type: BusinessUnitType;
  description: string | null;
  markets: string[] | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AudienceItem {
  name: string;
  description?: string;
}

export interface CompetitorItem {
  name: string;
  website?: string;
  notes?: string;
}

export interface BrandGuidelines {
  voice?: string;
  tone?: string;
  colors?: string[];
  typography?: string;
  dos?: string[];
  donts?: string[];
  assetsUrl?: string;
  notes?: string;
}

export interface CompanyAccessInfo {
  level: AccessLevel;
  role: CompanyRole | null;
  isAdmin: boolean;
  canEdit: boolean;
  canManageMembers: boolean;
  canCreateProjects: boolean;
  seesAllProjects: boolean;
}

export interface CompanyDetail {
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  website: string | null;
  industry: string | null;
  headquarters: string | null;
  description: string | null;
  markets: string[] | null;
  locations: string[] | null;
  goals: string[] | null;
  audiences: AudienceItem[] | null;
  competitors: CompetitorItem[] | null;
  brandGuidelines: BrandGuidelines | null;
  status: CompanyStatus;
  businessUnits: BusinessUnit[];
  projectCount: number;
  access: CompanyAccessInfo;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyTreeProject {
  id: string;
  name: string;
  sector: Sector;
  status: ProjectStatus;
  businessUnitId: string | null;
  intakeCompletion: number;
  offerings: { id: string; name: string; type: OfferingType }[];
  campaigns: { id: string; name: string; status: CampaignStatus; offeringId: string | null }[];
  taskCount: number;
}

export interface CompanyTree {
  company: { id: string; name: string; status: CompanyStatus };
  access: CompanyAccessInfo;
  businessUnits: {
    id: string;
    name: string;
    type: BusinessUnitType;
    isActive: boolean;
    projects: CompanyTreeProject[];
  }[];
  unassignedProjects: CompanyTreeProject[];
}

export interface CompanyMemberItem {
  id: string;
  role: CompanyRole;
  createdAt: string;
  user: { id: string; name: string; email: string; platformRole: PlatformRole; isActive: boolean };
}

export interface ProjectSummary {
  id: string;
  name: string;
  code: string | null;
  sector: Sector;
  sectorLabel: string;
  customerModels: string[];
  stage: BusinessStage;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  intakeCompletion: number;
  updatedAt: string;
  businessUnit: { id: string; name: string } | null;
  _count: { offerings: number; campaigns: number; tasks: number };
}

export interface BaselineMetric {
  metric: string;
  value: string;
  unit?: string;
  asOf?: string;
  source?: string;
}

export interface ProjectDetail {
  id: string;
  companyId: string;
  businessUnitId: string | null;
  name: string;
  code: string | null;
  sector: Sector;
  customerModels: string[];
  stage: BusinessStage;
  objective: string;
  scope: string | null;
  baseline: BaselineMetric[] | null;
  startDate: string | null;
  endDate: string | null;
  status: ProjectStatus;
  intake: Record<string, Record<string, unknown>> | null;
  intakeCompletion: number;
  intakeVersion: number;
  company: { id: string; name: string; slug: string };
  businessUnit: { id: string; name: string; type: BusinessUnitType } | null;
  presenceAudit?: { overallScore: number | null; checkedAt: string | null } | null;
  _count: {
    offerings: number;
    campaigns: number;
    tasks: number;
    members: number;
    discoveryEntries?: number;
    discoveryChecklist?: number;
    intelligenceItems?: number;
    auditFindings?: number;
    strategyItems?: number;
    milestones?: number;
    decisions?: number;
    approvals?: number;
    budgetScenarios?: number;
    aiRuns?: number;
    credentials?: number;
    websiteConnections?: number;
  };
  sectorInfo: {
    key: Sector;
    label: string;
    notices: string[];
    suggestedChannels: string[];
    suggestedOfferingTypes: OfferingType[];
    defaultOfferingType: OfferingType;
    offeringFields: IntakeField[];
  };
  taskStats: {
    byStatus: Partial<Record<TaskStatus, number>>;
    overdue: number;
  };
  access: {
    level: AccessLevel;
    companyRole: CompanyRole | null;
    projectRole: ProjectRole | null;
    canEdit: boolean;
    canManage: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface IntakeFieldMeta {
  classification: EvidenceClassification;
  sourceLabel?: string;
  sourceUrl?: string;
  checkedAt?: string;
}

export interface IntakeResponse {
  sector: { key: Sector; label: string; notices: string[] };
  customerModels: string[];
  schema: IntakeSection[];
  answers: Record<string, Record<string, unknown>>;
  meta: Record<string, IntakeFieldMeta>;
  progress: {
    completion: number;
    requiredTotal: number;
    requiredFilled: number;
    answeredTotal: number;
    missing: { sectionKey: string; sectionTitle: string; fieldKey: string; label: string }[];
  };
  intakeVersion: number;
  canEdit: boolean;
}

export interface DiscoveryEntry {
  id: string;
  companyId: string;
  projectId: string;
  classification: EvidenceClassification;
  category: DiscoveryCategory;
  status: DiscoveryEntryStatus;
  title: string;
  content: string;
  sourceLabel: string | null;
  sourceUrl: string | null;
  checkedAt: string | null;
  confidence: EvidenceConfidence;
  resolution: string | null;
  ownerId: string | null;
  owner: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface DiscoveryChecklistItem {
  id: string;
  companyId: string;
  projectId: string;
  category: DiscoveryCategory;
  title: string;
  description: string | null;
  status: ChecklistItemStatus;
  priority: TaskPriority;
  sourceType: string | null;
  fieldRef: string | null;
  evidenceUrl: string | null;
  notes: string | null;
  ownerId: string | null;
  owner: { id: string; name: string; email: string } | null;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DiscoveryGap {
  key: string;
  category: DiscoveryCategory;
  title: string;
  description: string;
  priority: TaskPriority;
  sourceType: string;
  fieldRef?: string;
  targetArea: 'intake' | 'project' | 'company' | 'discovery';
}

export interface DiscoveryOverviewResponse {
  entries: DiscoveryEntry[];
  checklist: DiscoveryChecklistItem[];
  gaps: DiscoveryGap[];
  intakeMeta: Record<string, IntakeFieldMeta>;
  countsByClassification: Record<EvidenceClassification, number>;
  checklistProgress: {
    total: number;
    completed: number;
    missing: number;
    completion: number;
  };
  canEdit: boolean;
}

export interface ProjectMemberItem {
  id: string;
  role: ProjectRole;
  createdAt: string;
  companyRole: CompanyRole | null;
  effectiveLevel: AccessLevel;
  user: { id: string; name: string; email: string; platformRole: PlatformRole };
}

export interface Offering {
  id: string;
  companyId: string;
  projectId: string;
  name: string;
  type: OfferingType;
  stage: OfferingStage;
  description: string | null;
  valueProposition: string | null;
  targetAudience: string | null;
  pricingNotes: string | null;
  priceAmount: string | number | null;
  currency: string | null;
  attributes: Record<string, unknown> | null;
  _count?: { campaigns: number; tasks: number };
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  companyId: string;
  projectId: string;
  offeringId: string | null;
  name: string;
  objective: CampaignObjective;
  channels: string[];
  audience: string | null;
  keyMessage: string | null;
  kpis: string[] | null;
  status: CampaignStatus;
  startDate: string | null;
  endDate: string | null;
  budgetAmount: string | number | null;
  currency: string | null;
  offering: { id: string; name: string; type: OfferingType } | null;
  _count?: { tasks: number };
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  companyId: string;
  projectId: string;
  milestoneId?: string | null;
  offeringId: string | null;
  campaignId: string | null;
  title: string;
  description: string | null;
  blockerNote?: string | null;
  type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  dueDate: string | null;
  completedAt: string | null;
  milestone?: { id: string; title: string; phase: WorkflowPhase } | null;
  offering: { id: string; name: string } | null;
  campaign: { id: string; name: string } | null;
  assignee: { id: string; name: string; email: string } | null;
  dependencies?: { id: string; dependsOnTask: { id: string; title: string; status: TaskStatus } }[];
  dependents?: { id: string; task: { id: string; title: string; status: TaskStatus } }[];
  company?: { id: string; name: string };
  project?: { id: string; name: string; sector: Sector };
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  companyId: string | null;
  projectId: string | null;
  actorId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string | null;
  changes: unknown;
  createdAt: string;
}

export interface DashboardResponse {
  counts: {
    companies: number;
    projects: number;
    activeCampaigns: number;
    openTasks: number;
    overdueTasks: number;
    blockedOrWaitingTasks: number;
  };
  myTasks: TaskItem[];
  attentionTasks: TaskItem[];
  recentProjects: {
    id: string;
    name: string;
    code: string | null;
    sector: Sector;
    sectorLabel: string;
    status: ProjectStatus;
    intakeCompletion: number;
    updatedAt: string;
    company: { id: string; name: string };
    businessUnit: { id: string; name: string } | null;
    _count: { offerings: number; campaigns: number; tasks: number };
  }[];
  recentActivity: AuditLogEntry[];
}

export interface IntelligenceItem {
  id: string;
  companyId: string;
  projectId: string;
  area: IntelligenceArea;
  title: string;
  summary: string;
  keyFindings: string[] | null;
  opportunities: string[] | null;
  risks: string[] | null;
  sourceType: IntelligenceSourceType;
  sourceLabel: string | null;
  sourceUrl: string | null;
  checkedAt: string | null;
  confidence: EvidenceConfidence;
  isUncertain: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IntelligenceOverviewResponse {
  assessment: {
    id: string | null;
    companyId: string;
    projectId: string;
    executiveSummary: string | null;
    sectorFocusAnswers: Record<string, string> | null;
    nonAdvisoryConfirmed: boolean;
  };
  sector: Sector;
  isCrypto: boolean;
  cryptoNotice: string | null;
  sectorPrompts: { key: string; label: string; help?: string }[];
  areas: { key: IntelligenceArea; label: string; description: string; itemCount: number; uncertainCount: number }[];
  items: IntelligenceItem[];
  canEdit: boolean;
}

export interface PresenceAuditFinding {
  id: string;
  companyId: string;
  projectId: string;
  dimension: AuditDimension;
  status: AuditFindingStatus;
  score: number | null;
  scoringCriteria: string | null;
  title: string;
  finding: string;
  evidenceUrl: string | null;
  checkedAt: string | null;
  confidence: EvidenceConfidence;
  severity: AuditSeverity;
  recommendedAction: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PresenceAuditOverviewResponse {
  audit: {
    id: string | null;
    overallSummary: string | null;
    scoringNotes: string | null;
    overallScore: number | null;
    checkedAt: string | null;
  };
  overallScore: number | null;
  missingOrUnverifiedCount: number;
  unscoredDimensionsCount: number;
  dimensions: {
    key: AuditDimension;
    label: string;
    description: string;
    criteria: string;
    score: number | null;
    findingCount: number;
    verifiedCount: number;
    unavailableCount: number;
  }[];
  findings: PresenceAuditFinding[];
  canEdit: boolean;
}

export interface StrategyRecommendation {
  id: string;
  companyId: string;
  projectId: string;
  pillar: StrategyPillar;
  title: string;
  recommendation: string;
  whyRecommended: string;
  supportingEvidence: string | null;
  assumptionsRemaining: string | null;
  successMeasures: string | null;
  priority: TaskPriority;
  status: StrategyItemStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StrategyOverviewResponse {
  workspace: {
    id: string | null;
    positioningStatement: string | null;
    valueProposition: string | null;
    messagingHierarchy: {
      primaryMessage?: string;
      brandVoice?: string;
      proofPoints?: string[];
      principles?: string[];
    } | null;
    offerPackaging: { coreOffer?: string; packagingNotes?: string; pricingApproach?: string } | null;
    customerJourney: {
      awareness?: string;
      consideration?: string;
      conversion?: string;
      retention?: string;
      referral?: string;
    } | null;
    gtmApproach: string | null;
    swot: { strengths?: string[]; weaknesses?: string[]; opportunities?: string[]; threats?: string[] } | null;
  };
  pillars: { key: StrategyPillar; label: string; description: string; count: number }[];
  recommendations: StrategyRecommendation[];
  canEdit: boolean;
}

export interface MilestoneItem {
  id: string;
  companyId: string;
  projectId: string;
  phase: WorkflowPhase;
  title: string;
  description: string | null;
  status: MilestoneStatus;
  priority: TaskPriority;
  startDate: string | null;
  dueDate: string | null;
  ownerId: string | null;
  owner: { id: string; name: string; email: string } | null;
  taskCount: number;
  completedTaskCount: number;
}

export interface ProjectDecisionItem {
  id: string;
  companyId: string;
  projectId: string;
  title: string;
  context: string;
  decisionMade: string;
  rationale: string | null;
  alternatives: string | null;
  impact: string | null;
  status: DecisionStatus;
  decidedBy: { id: string; name: string; email: string } | null;
  decidedAt: string;
}

export interface ClientApprovalItem {
  id: string;
  companyId: string;
  projectId: string;
  entityType: ApprovalEntityType;
  entityId: string | null;
  title: string;
  summary: string | null;
  status: ApprovalStatus;
  clientContact: string | null;
  clientFeedback: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface WorkflowTemplateItem {
  id: string;
  name: string;
  description: string | null;
  sector: Sector | null;
  isSystem: boolean;
  definition: {
    milestones?: { phase: WorkflowPhase; title: string; offsetDays?: number }[];
    tasks?: { title: string; type?: TaskType; priority?: TaskPriority; milestoneIndex?: number }[];
  };
}

export interface RoadmapOverviewResponse {
  milestones: MilestoneItem[];
  decisions: ProjectDecisionItem[];
  approvals: ClientApprovalItem[];
  templates: WorkflowTemplateItem[];
  canEdit: boolean;
}

export interface BudgetLineItem {
  id: string;
  scenarioId: string;
  category: BudgetCategory;
  title: string;
  description: string | null;
  amount: string | number;
  frequency: BudgetFrequency;
  durationMonths: number;
  isEstimate: boolean;
  notes: string | null;
  computedTotal: number;
}

export interface BudgetScenario {
  id: string;
  companyId: string;
  projectId: string;
  name: string;
  type: BudgetScenarioType;
  currency: string;
  timelineLabel: string | null;
  isSelected: boolean;
  assumptions: string | null;
  activitiesSummary: string | null;
  measurementApproach: string | null;
  notes: string | null;
  lineItems: BudgetLineItem[];
  totalAmount: number;
  categoryTotals: Partial<Record<BudgetCategory, number>>;
}

export interface BudgetsOverviewResponse {
  scenarios: BudgetScenario[];
  estimateNotice: string;
  canEdit: boolean;
}

export interface AiProviderItem {
  id: string;
  name: string;
  providerType: AiProviderType;
  baseUrl: string | null;
  defaultModel: string;
  availableModels: string[];
  hasApiKey: boolean;
  keyHint: string | null;
  isFreeTier: boolean;
  priorityOrder: number;
  isEnabled: boolean;
  notes: string | null;
}

export interface PromptTemplateItem {
  id: string;
  companyId: string | null;
  projectId: string | null;
  title: string;
  category: PromptCategory;
  description: string | null;
  systemPrompt: string | null;
  userPromptTemplate: string;
  preferredModel: string | null;
  isSystem: boolean;
}

export interface AiRunItem {
  id: string;
  companyId: string | null;
  projectId: string | null;
  actorName: string | null;
  providerName: string;
  modelName: string;
  taskTitle: string;
  userPrompt: string;
  usedProjectKnowledge: boolean;
  projectKnowledgeSections: string[] | null;
  suppliedSources: string[] | null;
  usedExternalResearch: boolean;
  outputText: string;
  status: AiRunStatus;
  errorMessage: string | null;
  latencyMs: number | null;
  createdAt: string;
}

export interface CredentialSecretItem {
  id: string;
  scope: CredentialScope;
  companyId: string | null;
  projectId: string | null;
  provider: string;
  label: string;
  accountIdentifier: string | null;
  permissionsNote: string | null;
  secretHint: string;
  isActive: boolean;
  lastVerifiedAt: string | null;
  createdAt: string;
}

export interface BenchmarkCriterion {
  key: string;
  label: string;
  description: string;
  benchmarkStandard: string;
}

export interface BenchmarkCheckResult {
  criterionKey: string;
  label: string;
  status: 'PASS' | 'PARTIAL' | 'GAP';
  note: string;
}

export interface PlatformPreset {
  platformType: WebsitePlatformType;
  label: string;
  domain: string;
  defaultSiteUrl: string;
  defaultApiBaseUrl: string;
  defaultBlogBasePath: string;
  trailingSlash: boolean;
  isBenchmark: boolean;
  authType: 'BEARER_JWT' | 'COOKIE_LOGIN' | 'API_KEY' | 'NONE';
  loginPath: string | null;
  authCookieName: string | null;
  gitInfo: {
    repoFolder: string;
    remoteUrl: string;
    branch: string;
    localSha: string | null;
    remoteSha: string | null;
    aheadBehindNote: string;
  };
  endpoints: {
    publicBlogs: string;
    publicBlogFallback?: string;
    adminBlogsList: string;
    adminBlogCreate: string;
    aiAutoPublish: string;
    qaStudio?: string;
    scheduler?: string;
    storiesList?: string;
    aiBooksConfig?: string;
    aiBooksGenerate?: string;
    phpFallback?: string;
  };
  capabilities: {
    supportsAiAutoPublish: boolean;
    supportsQaStudio: boolean;
    supportsScheduler: boolean;
    supportsStories: boolean;
    supportsAiBooks: boolean;
    hasPhpFallback: boolean;
  };
  benchmarkChecks: BenchmarkCheckResult[];
  benchmarkScore?: number | null;
}

export interface RemoteBlogSnapshotItem {
  id: string;
  remoteId: string | null;
  sourceKind: 'BLOG' | 'STORY' | 'AI_DRAFT';
  slug: string;
  title: string;
  category: string | null;
  excerpt: string | null;
  publicUrl: string;
  isPublished: boolean;
  isFeatured: boolean;
  hasCoverImage: boolean;
  urlCheckOk: boolean | null;
  urlCheckStatus: number | null;
  urlCheckError: string | null;
  urlCheckedAt: string | null;
  publishedAt: string | null;
  syncedAt: string;
}

export interface WebsiteLinkCheckItem {
  id?: string;
  sourceType: string;
  testedUrl: string;
  expectedCanonical: string | null;
  httpStatus: number | null;
  finalUrl: string | null;
  isRedirected: boolean;
  isBroken: boolean;
  isMismatched: boolean;
  issueDetail: string | null;
  checkedAt?: string;
}

export interface ProjectWebsiteConnectionItem {
  id: string;
  companyId: string;
  projectId: string;
  name: string;
  platformType: WebsitePlatformType;
  siteUrl: string;
  apiBaseUrl: string;
  blogBasePath: string;
  trailingSlash: boolean;
  isBenchmark: boolean;
  authType: 'BEARER_JWT' | 'COOKIE_LOGIN' | 'API_KEY' | 'NONE';
  loginPath: string | null;
  authCookieName: string | null;
  credentialId: string | null;
  credential: {
    id: string;
    scope: CredentialScope;
    provider: string;
    label: string;
    accountIdentifier: string | null;
    secretHint: string;
    isActive: boolean;
  } | null;
  status: WebsiteSyncStatus;
  lastCheckedAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  lastHealthSnapshot: Record<string, unknown> | null;
  isEnabled: boolean;
  preset: PlatformPreset;
  benchmarkScore: number | null;
  blogPosts: RemoteBlogSnapshotItem[];
  linkChecks: WebsiteLinkCheckItem[];
  _count: { blogPosts: number; linkChecks: number };
}

export interface WebsiteConnectionSummary {
  id: string;
  companyId: string;
  projectId: string;
  name: string;
  platformType: WebsitePlatformType;
  siteUrl: string;
  apiBaseUrl: string;
  blogBasePath: string;
  trailingSlash: boolean;
  isBenchmark: boolean;
  status: WebsiteSyncStatus;
  lastCheckedAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  credential: { id: string; provider: string; label: string; secretHint: string } | null;
  company: { id: string; name: string; slug: string };
  project: { id: string; name: string; code: string | null; sector: Sector };
  preset: PlatformPreset;
  benchmarkScore: number | null;
  issueCount: number;
  _count: { blogPosts: number; linkChecks: number };
}

export interface ConnectorsOverviewResponse {
  connections: ProjectWebsiteConnectionItem[];
  canEdit: boolean;
  canManage: boolean;
  benchmarkCriteria: BenchmarkCriterion[];
}

export interface ConnectorsPresetsResponse {
  benchmarkCriteria: BenchmarkCriterion[];
  platforms: PlatformPreset[];
}
