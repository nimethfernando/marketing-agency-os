import {
  ChecklistItemStatus,
  DiscoveryCategory,
  DiscoveryEntryStatus,
  EvidenceClassification,
  Sector,
  TaskPriority,
} from '@prisma/client';
import { intakeProgress } from '../intake/intake.validator';
import { buildIntakeSchema, normaliseCustomerModels } from '../intake/sectors';

export interface ChecklistSeed {
  category: DiscoveryCategory;
  title: string;
  description: string;
  priority: TaskPriority;
  sourceType: 'CLIENT_INPUT' | 'ACCOUNT_ACCESS' | 'RESEARCH' | 'INTERNAL_SETUP';
  fieldRef?: string;
}

export interface DiscoveryGap {
  key: string;
  category: DiscoveryCategory;
  title: string;
  description: string;
  priority: TaskPriority;
  sourceType: 'CLIENT_INPUT' | 'ACCOUNT_ACCESS' | 'RESEARCH' | 'INTERNAL_SETUP';
  fieldRef?: string;
  targetArea: 'intake' | 'project' | 'company' | 'discovery';
}

const CORE_CHECKLIST: ChecklistSeed[] = [
  {
    category: DiscoveryCategory.BACKGROUND,
    title: 'Confirm business model, revenue streams & target markets',
    description: 'Verify how the company makes money, current business stage, and active geographies.',
    priority: TaskPriority.HIGH,
    sourceType: 'CLIENT_INPUT',
    fieldRef: 'business.businessModelSummary',
  },
  {
    category: DiscoveryCategory.GOALS_CONSTRAINTS,
    title: 'Lock primary goals, KPIs, timeline & constraints',
    description: 'Agree measurable success criteria, deadlines, and brand/legal/budget constraints with client.',
    priority: TaskPriority.URGENT,
    sourceType: 'CLIENT_INPUT',
    fieldRef: 'goals.primaryGoals',
  },
  {
    category: DiscoveryCategory.GOALS_CONSTRAINTS,
    title: 'Record baseline metrics with source & date',
    description: 'Capture starting performance figures before launching new work (e.g. traffic, leads, revenue).',
    priority: TaskPriority.HIGH,
    sourceType: 'CLIENT_INPUT',
    fieldRef: 'project.baseline',
  },
  {
    category: DiscoveryCategory.RESEARCH_ASSETS,
    title: 'Collect brand guidelines, creative assets & tone rules',
    description: 'Ensure approved brand material is stored or linked before creating deliverables.',
    priority: TaskPriority.HIGH,
    sourceType: 'CLIENT_INPUT',
    fieldRef: 'assets.brandMaterials',
  },
  {
    category: DiscoveryCategory.RESEARCH_ASSETS,
    title: 'Gather existing research, sales data, customer feedback & past campaigns',
    description: 'Collect prior campaign results, sales pipeline metrics, reviews, and support themes.',
    priority: TaskPriority.MEDIUM,
    sourceType: 'CLIENT_INPUT',
    fieldRef: 'assets.salesInfo',
  },
  {
    category: DiscoveryCategory.COMPETITION_BUYERS,
    title: 'Document direct competitors, substitutes & customer buying process',
    description: 'Capture who buyers compare this offer against and common objections.',
    priority: TaskPriority.MEDIUM,
    sourceType: 'RESEARCH',
    fieldRef: 'customers.decisionProcess',
  },
  {
    category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
    title: 'Confirm available team, client approvers, tools & account access',
    description: 'Verify GA4, Search Console, ad accounts, CRM, CMS, and who approves work.',
    priority: TaskPriority.URGENT,
    sourceType: 'ACCOUNT_ACCESS',
    fieldRef: 'assets.analyticsAccess',
  },
  {
    category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
    title: 'Catalog client-provided files & marketing/sales stack',
    description: 'List every dataset, spreadsheet, deck, and software tool available to the team.',
    priority: TaskPriority.MEDIUM,
    sourceType: 'CLIENT_INPUT',
    fieldRef: 'team_access.clientProvidedData',
  },
];

const SECTOR_CHECKLIST: Partial<Record<Sector, ChecklistSeed[]>> = {
  MANUFACTURING: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Confirm factory capacity, MOQs, lead times & certifications',
      description: 'Required before promising delivery timelines or targeting distributors.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'manufacturing.productionCapacity',
    },
  ],
  PHYSICAL_GOODS: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Verify retail/distributor channels, fulfilment & unit margins',
      description: 'Confirm where physical stock is sold and any inventory or seasonal limits.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'physical_goods.salesChannels',
    },
  ],
  ECOMMERCE: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Verify store platform, AOV, conversion rate & repeat rate',
      description: 'Confirm baseline ecommerce economics and shipping regions.',
      priority: TaskPriority.HIGH,
      sourceType: 'ACCOUNT_ACCESS',
      fieldRef: 'ecommerce.platform',
    },
  ],
  SAAS: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Confirm sales motion, trial model, MRR, churn & activation event',
      description: 'Establish how users activate and convert from trial or demo to paid.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'saas.activationEvent',
    },
  ],
  DIGITAL_PRODUCT: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Confirm delivery platform, pricing model & activation definition',
      description: 'Clarify adoption steps and known barriers to first value.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'digital_product.deliveryPlatform',
    },
  ],
  COACHING_EDUCATION: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Verify programme format, enrolment dates & verifiable student outcomes',
      description: 'Do not use unverified outcome claims in copy; collect real proof.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'coaching.programmeFormat',
    },
  ],
  SERVICES: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Confirm service capacity, deal value & verified case studies',
      description: 'Ensure delivery team capacity aligns with lead targets.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'services.capacity',
    },
  ],
  MARKETPLACE: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Identify supply vs. demand constraint & trust/safety rules',
      description: 'Determine which side of the marketplace needs growth priority.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'marketplace.constrainedSide',
    },
  ],
  LOCAL_BUSINESS: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Verify locations, service area, Google Business Profile & booking flow',
      description: 'Check listing ownership and current public review profile.',
      priority: TaskPriority.HIGH,
      sourceType: 'RESEARCH',
      fieldRef: 'local.serviceArea',
    },
  ],
  CRYPTO_BLOCKCHAIN: [
    {
      category: DiscoveryCategory.SECTOR_SPECIFIC,
      title: 'Review public docs, smart-contract audits & compliance contact',
      description: 'Label unverified claims clearly; never frame marketing as investment/legal advice.',
      priority: TaskPriority.URGENT,
      sourceType: 'RESEARCH',
      fieldRef: 'crypto.tokenStatus',
    },
  ],
};

export function starterChecklistFor(sector: Sector, customerModels: unknown): ChecklistSeed[] {
  const models = normaliseCustomerModels(customerModels);
  const items = [...CORE_CHECKLIST, ...(SECTOR_CHECKLIST[sector] ?? [])];
  if (models.some((m) => m === 'B2B' || m === 'B2B2C' || m === 'B2G')) {
    items.push({
      category: DiscoveryCategory.COMPETITION_BUYERS,
      title: 'Confirm B2B ICP, buying committee roles & sales cycle',
      description: 'Clarify who approves purchases and whether an internal sales team follows up leads.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'b2b.icp',
    });
  }
  return items;
}

function isFilled(v: unknown): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v === 'string') return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'number') return Number.isFinite(v);
  return typeof v === 'boolean';
}

const SECTION_TO_CATEGORY: Record<string, DiscoveryCategory> = {
  business: DiscoveryCategory.BACKGROUND,
  goals: DiscoveryCategory.GOALS_CONSTRAINTS,
  customers: DiscoveryCategory.COMPETITION_BUYERS,
  competition: DiscoveryCategory.COMPETITION_BUYERS,
  assets: DiscoveryCategory.RESEARCH_ASSETS,
  team_access: DiscoveryCategory.TEAM_ACCESS_TOOLS,
  open_questions: DiscoveryCategory.OPEN_QUESTIONS,
  b2b: DiscoveryCategory.COMPETITION_BUYERS,
  b2c: DiscoveryCategory.COMPETITION_BUYERS,
};

export interface GapAnalysisInput {
  sector: Sector;
  customerModels: unknown;
  intake: unknown;
  baseline: unknown;
  company: {
    brandGuidelines: unknown;
    audiences: unknown;
    competitors: unknown;
  };
  entries: { classification: EvidenceClassification; status: DiscoveryEntryStatus }[];
}

/** Identifies missing project/company discovery information automatically. */
export function analyzeDiscoveryGaps(input: GapAnalysisInput): DiscoveryGap[] {
  const schema = buildIntakeSchema(input.sector, input.customerModels);
  const answers = (input.intake && typeof input.intake === 'object' ? input.intake : {}) as Record<
    string,
    Record<string, unknown>
  >;
  const progress = intakeProgress(schema, answers);
  const gaps: DiscoveryGap[] = [];
  const seenRefs = new Set<string>();

  // 1. Every missing required field in adaptive intake
  for (const m of progress.missing) {
    const ref = `${m.sectionKey}.${m.fieldKey}`;
    seenRefs.add(ref);
    gaps.push({
      key: `intake:${ref}`,
      category: SECTION_TO_CATEGORY[m.sectionKey] ?? DiscoveryCategory.SECTOR_SPECIFIC,
      title: `Missing required intake: ${m.label}`,
      description: `Required in "${m.sectionTitle}" for ${input.sector.toLowerCase().replace(/_/g, ' ')} projects.`,
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: ref,
      targetArea: 'intake',
    });
  }

  // 2. Key discovery inputs (even if not hard-required during early setup)
  const keyChecks: {
    ref: string;
    section: string;
    field: string;
    category: DiscoveryCategory;
    title: string;
    description: string;
    sourceType: DiscoveryGap['sourceType'];
    priority: TaskPriority;
  }[] = [
    {
      ref: 'assets.salesInfo',
      section: 'assets',
      field: 'salesInfo',
      category: DiscoveryCategory.RESEARCH_ASSETS,
      title: 'Missing sales & pipeline context',
      description: 'Collect historical sales volume, conversion numbers, or pricing performance from the client.',
      sourceType: 'CLIENT_INPUT',
      priority: TaskPriority.MEDIUM,
    },
    {
      ref: 'assets.customerFeedback',
      section: 'assets',
      field: 'customerFeedback',
      category: DiscoveryCategory.RESEARCH_ASSETS,
      title: 'Missing customer feedback & review insights',
      description: 'Collect support tickets, customer interviews, or public reviews.',
      sourceType: 'RESEARCH',
      priority: TaskPriority.MEDIUM,
    },
    {
      ref: 'assets.previousCampaigns',
      section: 'assets',
      field: 'previousCampaigns',
      category: DiscoveryCategory.RESEARCH_ASSETS,
      title: 'Missing previous campaign learnings',
      description: 'Record what channels and campaigns the client tried previously and what worked.',
      sourceType: 'CLIENT_INPUT',
      priority: TaskPriority.MEDIUM,
    },
    {
      ref: 'assets.analyticsAccess',
      section: 'assets',
      field: 'analyticsAccess',
      category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
      title: 'Account & analytics access not confirmed',
      description: 'Specify which analytics, ad, CRM, or ecommerce accounts the team has access to.',
      sourceType: 'ACCOUNT_ACCESS',
      priority: TaskPriority.URGENT,
    },
    {
      ref: 'team_access.toolsStack',
      section: 'team_access',
      field: 'toolsStack',
      category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
      title: 'Tools & stack not documented',
      description: 'Record active CMS, CRM, analytics, and email/marketing tools.',
      sourceType: 'CLIENT_INPUT',
      priority: TaskPriority.MEDIUM,
    },
    {
      ref: 'team_access.availableTeam',
      section: 'team_access',
      field: 'availableTeam',
      category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
      title: 'Available internal & client team not listed',
      description: 'Identify who is available for discovery, approvals, and execution.',
      sourceType: 'INTERNAL_SETUP',
      priority: TaskPriority.MEDIUM,
    },
  ];

  for (const check of keyChecks) {
    if (seenRefs.has(check.ref)) continue;
    const val = (answers[check.section] ?? {})[check.field];
    const empty = !isFilled(val) || (Array.isArray(val) && val.length === 1 && val[0] === 'None yet');
    if (empty) {
      gaps.push({
        key: `intake:${check.ref}`,
        category: check.category,
        title: check.title,
        description: check.description,
        priority: check.priority,
        sourceType: check.sourceType,
        fieldRef: check.ref,
        targetArea: 'intake',
      });
    }
  }

  // 3. Project baseline metrics
  if (!Array.isArray(input.baseline) || input.baseline.length === 0) {
    gaps.push({
      key: 'project:baseline',
      category: DiscoveryCategory.GOALS_CONSTRAINTS,
      title: 'No project baseline metrics recorded',
      description: 'Add at least one starting metric with unit, date, and source on Project Overview.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'project.baseline',
      targetArea: 'project',
    });
  }

  // 4. Company-level brand / competitor context
  const brand = (input.company.brandGuidelines ?? {}) as Record<string, unknown>;
  if (!brand.voice && !brand.tone && !brand.assetsUrl) {
    gaps.push({
      key: 'company:brand',
      category: DiscoveryCategory.RESEARCH_ASSETS,
      title: 'Company brand guidelines not documented',
      description: 'Add brand voice, tone, visual rules, or assets folder link on the Company profile.',
      priority: TaskPriority.MEDIUM,
      sourceType: 'CLIENT_INPUT',
      fieldRef: 'company.brandGuidelines',
      targetArea: 'company',
    });
  }

  if (!Array.isArray(input.company.competitors) || input.company.competitors.length === 0) {
    const intakeComps = (answers.competition ?? {}).competitors;
    if (!isFilled(intakeComps)) {
      gaps.push({
        key: 'company:competitors',
        category: DiscoveryCategory.COMPETITION_BUYERS,
        title: 'No competitors documented yet',
        description: 'List direct competitors or substitutes in Intake or on the Company profile.',
        priority: TaskPriority.MEDIUM,
        sourceType: 'RESEARCH',
        fieldRef: 'competition.competitors',
        targetArea: 'intake',
      });
    }
  }

  // 5. Epistemic checks: open questions & unvalidated assumptions
  const openQuestionsCount = input.entries.filter(
    (e) => e.classification === EvidenceClassification.OPEN_QUESTION && e.status === DiscoveryEntryStatus.OPEN,
  ).length;
  if (openQuestionsCount > 0) {
    gaps.push({
      key: 'discovery:open_questions',
      category: DiscoveryCategory.OPEN_QUESTIONS,
      title: `${openQuestionsCount} open discovery question${openQuestionsCount > 1 ? 's' : ''} awaiting answer`,
      description: 'Follow up with the client or complete research to resolve open questions.',
      priority: TaskPriority.HIGH,
      sourceType: 'CLIENT_INPUT',
      targetArea: 'discovery',
    });
  }

  const unvalidatedAssumptions = input.entries.filter(
    (e) => e.classification === EvidenceClassification.TEAM_ASSUMPTION && e.status === DiscoveryEntryStatus.ACTIVE,
  ).length;
  if (unvalidatedAssumptions > 0) {
    gaps.push({
      key: 'discovery:assumptions',
      category: DiscoveryCategory.OPEN_QUESTIONS,
      title: `${unvalidatedAssumptions} team assumption${unvalidatedAssumptions > 1 ? 's' : ''} not yet validated`,
      description: 'Validate internal team assumptions with client confirmation or public evidence.',
      priority: TaskPriority.MEDIUM,
      sourceType: 'RESEARCH',
      targetArea: 'discovery',
    });
  }

  return gaps;
}

export function isFieldRefFilled(
  fieldRef: string,
  intake: unknown,
  baseline: unknown,
  brandGuidelines: unknown,
): boolean {
  if (fieldRef === 'project.baseline') return Array.isArray(baseline) && baseline.length > 0;
  if (fieldRef === 'company.brandGuidelines') {
    const b = (brandGuidelines ?? {}) as Record<string, unknown>;
    return Boolean(b.voice || b.tone || b.assetsUrl);
  }
  const [section, field] = fieldRef.split('.');
  if (!section || !field) return false;
  const data = (intake && typeof intake === 'object' ? intake : {}) as Record<string, Record<string, unknown>>;
  const val = (data[section] ?? {})[field];
  if (Array.isArray(val) && val.length === 1 && val[0] === 'None yet') return false;
  return isFilled(val);
}

export const DONE_CHECKLIST_STATUSES: ChecklistItemStatus[] = [
  ChecklistItemStatus.RECEIVED,
  ChecklistItemStatus.VERIFIED,
  ChecklistItemStatus.NOT_APPLICABLE,
];
