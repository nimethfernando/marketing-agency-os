import {
  ApprovalEntityType,
  ApprovalStatus,
  AuditDimension,
  AuditFindingStatus,
  AuditSeverity,
  BudgetCategory,
  BudgetFrequency,
  BudgetScenarioType,
  BusinessStage,
  BusinessUnitType,
  CampaignObjective,
  CampaignStatus,
  ChecklistItemStatus,
  CompanyRole,
  CompanyStatus,
  DecisionStatus,
  DiscoveryCategory,
  DiscoveryEntryStatus,
  EvidenceClassification,
  EvidenceConfidence,
  IntelligenceArea,
  IntelligenceSourceType,
  MilestoneStatus,
  OfferingStage,
  OfferingType,
  PlatformRole,
  PrismaClient,
  ProjectRole,
  ProjectStatus,
  PromptCategory,
  Sector,
  StrategyItemStatus,
  StrategyPillar,
  TaskPriority,
  TaskStatus,
  TaskType,
  WorkflowPhase,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { starterChecklistFor } from '../src/discovery/discovery-checklist';
import { intakeProgress } from '../src/intake/intake.validator';
import { buildIntakeSchema, INTAKE_VERSION, starterTasksFor } from '../src/intake/sectors';
import { seedAvoraPortfolio } from './seed-websites';

// Load apps/api/.env when invoked via `npm run db:seed` (tsx doesn't load .env automatically)
try {
  process.loadEnvFile();
} catch {
  // Environment variables may already be provided by the shell / process manager
}

const prisma = new PrismaClient();
const ROUNDS = 12;

async function main() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@agency.local').trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe!2026';
  const adminName = process.env.SEED_ADMIN_NAME ?? 'Agency Admin';

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash: await bcrypt.hash(adminPassword, ROUNDS),
      platformRole: PlatformRole.ADMIN,
    },
  });

  console.log(`Admin ready: ${admin.email}`);

  // Always ensure reusable system Prompt Templates & Workflow Templates exist
  if ((await prisma.promptTemplate.count({ where: { isSystem: true } })) === 0) {
    await prisma.promptTemplate.createMany({
      data: [
        {
          title: '360° Market & Competitor Synthesis',
          category: PromptCategory.RESEARCH,
          description: 'Synthesizes verified market demand, substitutes, and gaps without inventing claims.',
          systemPrompt: 'Distinguish verified client data from public research and assumptions.',
          userPromptTemplate:
            'Summarize the strongest market demand signals, competitor gaps, and missing evidence for this project.',
          isSystem: true,
          createdById: admin.id,
        },
        {
          title: 'Audit Findings → Prioritized Actions',
          category: PromptCategory.ANALYSIS,
          description: 'Turns online presence audit findings into sequenced fixes while highlighting missing data.',
          userPromptTemplate:
            'Review the audit findings and missing dimensions. Propose the top 5 highest-impact actions with clear evidence links.',
          isSystem: true,
          createdById: admin.id,
        },
        {
          title: 'Brand-Aligned Messaging & Offer Framing',
          category: PromptCategory.WRITING,
          description: 'Drafts positioning statements and messaging pillars grounded in approved brand guidelines.',
          userPromptTemplate:
            'Draft a positioning statement, 3 proof-backed messaging pillars, and key objection responses aligned to brand voice.',
          isSystem: true,
          createdById: admin.id,
        },
        {
          title: 'GTM Strategy & 90-Day Roadmap Draft',
          category: PromptCategory.PLANNING,
          description: 'Outlines milestones, target segments, risks, and validation experiments.',
          userPromptTemplate:
            'Propose a phased 90-day GTM roadmap covering Discovery, Strategy, Production, Launch, and Measurement.',
          isSystem: true,
          createdById: admin.id,
        },
        {
          title: 'Client Executive Update Summary',
          category: PromptCategory.REPORTING,
          description: 'Prepares a concise internal-review summary distinguishing measured facts from next-step recommendations.',
          userPromptTemplate:
            'Create an executive progress summary covering completed work, open blockers/client inputs needed, and recommended next actions.',
          isSystem: true,
          createdById: admin.id,
        },
      ],
    });
  }

  if ((await prisma.workflowTemplate.count({ where: { isSystem: true } })) === 0) {
    await prisma.workflowTemplate.createMany({
      data: [
        {
          name: 'Standard Agency Discovery & GTM Sprint',
          description: 'Full workflow from discovery and audit through strategy, client sign-off, launch, and measurement.',
          isSystem: true,
          definition: {
            milestones: [
              { phase: WorkflowPhase.DISCOVERY, title: 'Discovery & Baseline Lock', offsetDays: 7 },
              { phase: WorkflowPhase.RESEARCH, title: '360° Intelligence & Presence Audit', offsetDays: 14 },
              { phase: WorkflowPhase.STRATEGY, title: 'Strategy, Positioning & Budget Sign-off', offsetDays: 21 },
              { phase: WorkflowPhase.EXECUTION, title: 'Campaign Production & Launch', offsetDays: 35 },
              { phase: WorkflowPhase.MEASUREMENT, title: 'Initial Performance Review & Pivot', offsetDays: 60 },
            ],
            tasks: [
              { title: 'Complete adaptive intake & resolve open discovery questions', type: TaskType.RESEARCH, priority: TaskPriority.HIGH, milestoneIndex: 0, offsetDays: 5 },
              { title: 'Run 7-dimension online presence health audit', type: TaskType.RESEARCH, priority: TaskPriority.HIGH, milestoneIndex: 1, offsetDays: 12 },
              { title: 'Prepare positioning, offer framing & budget scenarios', type: TaskType.DECISION, priority: TaskPriority.HIGH, milestoneIndex: 2, offsetDays: 19 },
              { title: 'Obtain written client approval on strategy & budget', type: TaskType.APPROVAL, priority: TaskPriority.URGENT, milestoneIndex: 2, offsetDays: 21 },
              { title: 'Launch primary campaign assets & tracking verification', type: TaskType.CAMPAIGN, priority: TaskPriority.HIGH, milestoneIndex: 3, offsetDays: 33 },
              { title: 'Run What Worked / What Didn’t / Next Pivot review', type: TaskType.RESEARCH, priority: TaskPriority.MEDIUM, milestoneIndex: 4, offsetDays: 60 },
            ],
          },
          createdById: admin.id,
        },
        {
          name: 'B2B Pipeline & Outbound Rollout',
          description: 'Tailored for B2B SaaS, manufacturing, and professional service engagements.',
          sector: Sector.SAAS,
          isSystem: true,
          definition: {
            milestones: [
              { phase: WorkflowPhase.DISCOVERY, title: 'ICP & Buying Committee Alignment', offsetDays: 7 },
              { phase: WorkflowPhase.PRODUCTION, title: 'Sales Collateral & Landing Funnel', offsetDays: 21 },
              { phase: WorkflowPhase.EXECUTION, title: 'Outbound + LinkedIn Demand Launch', offsetDays: 35 },
            ],
            tasks: [
              { title: 'Verify CRM pipeline stages & sales follow-up SLA', type: TaskType.ADMIN, priority: TaskPriority.HIGH, milestoneIndex: 0, offsetDays: 5 },
              { title: 'Draft proof-backed spec/case-study assets', type: TaskType.CONTENT, priority: TaskPriority.HIGH, milestoneIndex: 1, offsetDays: 18 },
              { title: 'Set up lead routing & conversion tracking', type: TaskType.DELIVERABLE, priority: TaskPriority.HIGH, milestoneIndex: 2, offsetDays: 30 },
            ],
          },
          createdById: admin.id,
        },
      ],
    });
  }

  if (process.env.SEED_DEMO_DATA !== 'true') {
    console.log('SEED_DEMO_DATA is not "true"; skipping demo records.');
    return;
  }

  const seededWebsites = await seedAvoraPortfolio(prisma, admin.id);
  console.log(`Portfolio website workspaces ensured (${seededWebsites} created).`);

  const existingCompanies = await prisma.company.count();
  if (existingCompanies > seededWebsites) {
    console.log('Existing companies already present; skipping generic Helios/Verve demo seed.');
    return;
  }

  // Team members to demonstrate strict company & project isolation
  const [maya, liam, chloe] = await Promise.all([
    prisma.user.create({
      data: {
        email: 'maya@agency.local',
        name: 'Maya Patel (Account Lead)',
        passwordHash: await bcrypt.hash('DemoPass!2026', ROUNDS),
        platformRole: PlatformRole.MEMBER,
      },
    }),
    prisma.user.create({
      data: {
        email: 'liam@agency.local',
        name: 'Liam Chen (Growth Strategist)',
        passwordHash: await bcrypt.hash('DemoPass!2026', ROUNDS),
        platformRole: PlatformRole.MEMBER,
      },
    }),
    prisma.user.create({
      data: {
        email: 'chloe@agency.local',
        name: 'Chloe Brooks (Content Specialist)',
        passwordHash: await bcrypt.hash('DemoPass!2026', ROUNDS),
        platformRole: PlatformRole.MEMBER,
      },
    }),
  ]);

  // ---------------------------------------------------------------------------
  // Company 1: Helios Industrial Group (Manufacturing + Ecommerce B2B/B2C)
  // ---------------------------------------------------------------------------
  const helios = await prisma.company.create({
    data: {
      name: 'Helios Industrial Group',
      slug: 'helios-industrial-group',
      legalName: 'Helios Thermal & Solar Manufacturing Ltd.',
      website: 'https://helios-industrial.example.com',
      industry: 'CleanTech & Industrial Manufacturing',
      headquarters: 'Munich, Germany',
      description: 'Precision solar thermal panels for commercial OEM partners and modular home kits.',
      markets: ['Germany', 'Netherlands', 'Nordics', 'UK'],
      locations: ['Munich Factory', 'Rotterdam Warehouse'],
      goals: [
        'Increase OEM distributor inquiries by 35% in DACH',
        'Launch direct-to-homeowner thermal kit in Q2',
      ],
      audiences: [
        { name: 'Commercial HVAC Integrators', description: 'Mid-market B2B installers seeking reliable OEM supply' },
        { name: 'Eco-conscious Homeowners', description: 'Detached home owners reducing heating bills' },
      ],
      competitors: [
        { name: 'Viessmann Commercial', website: 'https://example.com', notes: 'Incumbent brand, slower custom lead times' },
      ],
      brandGuidelines: {
        voice: 'Engineering-led, factual, transparent',
        tone: 'Confident without exaggeration',
        colors: ['#0F172A', '#D97706', '#F8FAFC'],
        dos: ['Cite ISO testing numbers and lead times explicitly'],
        donts: ['Never promise guaranteed energy bill savings percentages'],
      },
      status: CompanyStatus.ACTIVE,
      createdById: admin.id,
      members: {
        create: [
          { userId: admin.id, role: CompanyRole.OWNER },
          { userId: maya.id, role: CompanyRole.MANAGER },
          { userId: liam.id, role: CompanyRole.CONTRIBUTOR },
        ],
      },
    },
  });

  const [buOem, buDirect] = await Promise.all([
    prisma.businessUnit.create({
      data: {
        companyId: helios.id,
        name: 'EMEA OEM Supply',
        type: BusinessUnitType.DIVISION,
        description: 'Factory-direct wholesale solar collectors for commercial integrators.',
        markets: ['Germany', 'Austria', 'Switzerland'],
      },
    }),
    prisma.businessUnit.create({
      data: {
        companyId: helios.id,
        name: 'Helios Home Direct',
        type: BusinessUnitType.SUB_BRAND,
        description: 'Consumer-ready modular kits sold online.',
        markets: ['Germany', 'Netherlands'],
      },
    }),
  ]);

  const heliosIntakeAnswers = {
    business: {
      businessModelSummary: 'Manufactures evacuated-tube solar collectors in Munich and sells B2B OEM batches plus D2C kits.',
      revenueStreams: ['Wholesale OEM contracts', 'Direct online kit sales'],
      geographies: ['Germany', 'Netherlands', 'Austria'],
    },
    goals: {
      primaryGoals: ['Generate 40 qualified OEM distributor RFQs per quarter'],
      successMeasures: ['Qualified RFQs', 'Cost per RFQ', 'Quote-to-order rate'],
      budgetRange: '10k – 50k',
    },
    customers: {
      targetCustomers: 'Engineering directors and procurement leads at regional HVAC firms.',
    },
    b2b: {
      icp: 'Commercial HVAC contractors with 20–250 staff operating in DACH',
      salesCycle: '3 – 6 months',
      hasSalesTeam: true,
    },
    manufacturing: {
      productsManufactured: ['Helios HT-400 Collector', 'Helios Rack Mount System'],
      productionCapacity: '4,500 collector units / month',
      capacityUtilisation: 72,
      moq: '25 units for OEM pricing',
      leadTimes: '3 weeks standard, 5 weeks custom',
      certifications: ['ISO 9001', 'Solar Keymark EN 12975'],
    },
  };
  const heliosSchema = buildIntakeSchema(Sector.MANUFACTURING, ['B2B']);
  const heliosProgress = intakeProgress(heliosSchema, heliosIntakeAnswers);

  const heliosProject = await prisma.project.create({
    data: {
      companyId: helios.id,
      businessUnitId: buOem.id,
      name: 'DACH OEM Distributor Pipeline 2026',
      code: 'HEL-OEM',
      sector: Sector.MANUFACTURING,
      customerModels: ['B2B'],
      stage: BusinessStage.GROWTH,
      objective: 'Build a predictable B2B RFQ pipeline across Germany, Austria and Switzerland.',
      scope: 'Trade positioning, LinkedIn outbound, spec sheet hub, and Intersolar trade show campaign.',
      baseline: [
        { metric: 'Qualified OEM RFQs / month', value: '11', unit: 'RFQs', asOf: '2026-11-01', source: 'Client CRM' },
      ],
      status: ProjectStatus.ACTIVE,
      intake: heliosIntakeAnswers,
      intakeCompletion: heliosProgress.completion,
      intakeVersion: INTAKE_VERSION,
      createdById: admin.id,
      members: {
        create: [
          { companyId: helios.id, userId: admin.id, role: ProjectRole.LEAD },
          { companyId: helios.id, userId: liam.id, role: ProjectRole.CONTRIBUTOR },
        ],
      },
    },
  });

  // Note: Liam is intentionally NOT assigned to this second Helios project to demonstrate project isolation!
  const heliosD2cProject = await prisma.project.create({
    data: {
      companyId: helios.id,
      businessUnitId: buDirect.id,
      name: 'Helios Home Storefront Launch',
      code: 'HEL-D2C',
      sector: Sector.ECOMMERCE,
      customerModels: ['D2C', 'B2C'],
      stage: BusinessStage.PRE_LAUNCH,
      objective: 'Launch Shopify storefront for modular residential solar kits in Germany.',
      status: ProjectStatus.DISCOVERY,
      intake: {},
      intakeCompletion: 0,
      intakeVersion: INTAKE_VERSION,
      createdById: admin.id,
      members: {
        create: [{ companyId: helios.id, userId: maya.id, role: ProjectRole.LEAD }],
      },
    },
  });

  const ht400 = await prisma.offering.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      name: 'Helios HT-400 Collector Array',
      type: OfferingType.PHYSICAL_PRODUCT,
      stage: OfferingStage.LIVE,
      valueProposition: 'High-efficiency evacuated-tube array rated for sub-zero northern European winters.',
      targetAudience: 'Commercial HVAC engineering contractors',
      pricingNotes: 'Tiered wholesale starting at 25 units',
      priceAmount: 1450,
      currency: 'EUR',
      attributes: {
        moq: 25,
        leadTimeDays: 21,
        customisable: true,
        certifications: ['ISO 9001', 'Solar Keymark'],
      },
    },
  });

  const heliosCampaign = await prisma.campaign.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      offeringId: ht400.id,
      name: 'Intersolar DACH Spec-Sheet Outreach',
      objective: CampaignObjective.LEADS,
      channels: ['LinkedIn', 'Trade shows', 'Outbound sales'],
      audience: 'Commercial HVAC engineering leads in Germany & Austria',
      keyMessage: '21-day guaranteed European factory lead times with certified EN 12975 specs.',
      kpis: ['Spec-sheet downloads', 'Qualified RFQs', 'Booked booth meetings'],
      status: CampaignStatus.LIVE,
      budgetAmount: 18500,
      currency: 'EUR',
    },
  });

  await prisma.task.createMany({
    data: [
      ...starterTasksFor(Sector.MANUFACTURING).map((t) => ({
        companyId: helios.id,
        projectId: heliosProject.id,
        title: t.title,
        type: t.type,
        status: TaskStatus.DONE,
        completedAt: new Date(),
        createdById: admin.id,
      })),
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        offeringId: ht400.id,
        campaignId: heliosCampaign.id,
        title: 'Finalize German-language HT-400 spec sheet and RFQ form',
        type: TaskType.DELIVERABLE,
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.HIGH,
        assigneeId: liam.id,
        dueDate: new Date(Date.now() + 4 * 86400_000),
        createdById: admin.id,
      },
      {
        companyId: helios.id,
        projectId: heliosD2cProject.id,
        title: 'Await client Shopify admin credentials and shipping matrix',
        type: TaskType.ADMIN,
        status: TaskStatus.WAITING_CLIENT,
        priority: TaskPriority.HIGH,
        assigneeId: maya.id,
        dueDate: new Date(Date.now() + 2 * 86400_000),
        createdById: maya.id,
      },
    ],
  });

  // ---------------------------------------------------------------------------
  // Company 2: VerveLedger Protocol (Crypto / Blockchain) – Isolated from Maya & Liam!
  // ---------------------------------------------------------------------------
  const verve = await prisma.company.create({
    data: {
      name: 'VerveLedger Labs',
      slug: 'verveledger-labs',
      website: 'https://verveledger.example.com',
      industry: 'Web3 / DeFi Infrastructure',
      headquarters: 'Zug, Switzerland',
      description: 'Non-custodial treasury tooling for multi-chain DAOs and organisations.',
      markets: ['Global'],
      goals: ['Grow developer SDK adoption and verified treasury governance users'],
      status: CompanyStatus.ACTIVE,
      createdById: admin.id,
      members: {
        create: [
          { userId: admin.id, role: CompanyRole.OWNER },
          { userId: chloe.id, role: CompanyRole.CONTRIBUTOR },
        ],
      },
    },
  });

  const verveProject = await prisma.project.create({
    data: {
      companyId: verve.id,
      name: 'Verve Treasury v2 Protocol Rollout',
      code: 'VLV-V2',
      sector: Sector.CRYPTO_BLOCKCHAIN,
      customerModels: ['B2B', 'B2C'],
      stage: BusinessStage.LAUNCHED,
      objective: 'Educate treasury operators on v2 governance tooling and verify all public documentation claims.',
      status: ProjectStatus.ACTIVE,
      intake: {
        crypto: {
          projectCategory: 'Infrastructure / tooling',
          chains: ['Ethereum', 'Arbitrum', 'Base'],
          tokenStatus: 'No token',
          claimsToVerify: ['Smart contract audit coverage for v2 modules'],
        },
      },
      intakeCompletion: 30,
      intakeVersion: INTAKE_VERSION,
      createdById: admin.id,
      members: {
        create: [
          { companyId: verve.id, userId: admin.id, role: ProjectRole.LEAD },
          { companyId: verve.id, userId: chloe.id, role: ProjectRole.CONTRIBUTOR },
        ],
      },
    },
  });

  const verveOffering = await prisma.offering.create({
    data: {
      companyId: verve.id,
      projectId: verveProject.id,
      name: 'Verve Multi-Sig Treasury SDK',
      type: OfferingType.TOKEN_PROTOCOL,
      stage: OfferingStage.LIVE,
      valueProposition: 'Open-source policy module for cross-chain DAO spend controls.',
      attributes: {
        component: 'Infrastructure',
        chains: ['Ethereum', 'Arbitrum', 'Base'],
        claimsToVerify: ['Audit report hash on public docs'],
      },
    },
  });

  await prisma.task.createMany({
    data: [
      ...starterTasksFor(Sector.CRYPTO_BLOCKCHAIN).map((t) => ({
        companyId: verve.id,
        projectId: verveProject.id,
        offeringId: verveOffering.id,
        title: t.title,
        type: t.type,
        assigneeId: chloe.id,
        createdById: admin.id,
      })),
    ],
  });

  // Seed Discovery Checklist items & epistemic Discovery Entries across both companies
  await prisma.discoveryChecklistItem.createMany({
    data: [
      ...starterChecklistFor(Sector.MANUFACTURING, ['B2B']).map((c, idx) => ({
        companyId: helios.id,
        projectId: heliosProject.id,
        category: c.category,
        title: c.title,
        description: c.description,
        priority: c.priority,
        sourceType: c.sourceType,
        fieldRef: c.fieldRef ?? null,
        status: idx < 3 ? ChecklistItemStatus.VERIFIED : ChecklistItemStatus.MISSING,
        completedAt: idx < 3 ? new Date() : null,
        ownerId: liam.id,
        createdById: admin.id,
      })),
      ...starterChecklistFor(Sector.CRYPTO_BLOCKCHAIN, ['B2B', 'B2C']).map((c) => ({
        companyId: verve.id,
        projectId: verveProject.id,
        category: c.category,
        title: c.title,
        description: c.description,
        priority: c.priority,
        sourceType: c.sourceType,
        fieldRef: c.fieldRef ?? null,
        status: ChecklistItemStatus.MISSING,
        ownerId: chloe.id,
        createdById: admin.id,
      })),
    ],
  });

  await prisma.discoveryEntry.createMany({
    data: [
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        classification: EvidenceClassification.CONFIRMED_CLIENT,
        category: DiscoveryCategory.SECTOR_SPECIFIC,
        status: DiscoveryEntryStatus.ACTIVE,
        title: 'Munich factory capacity & standard OEM lead time',
        content: '4,500 collector units/month capacity at 72% current utilisation; 3-week standard OEM lead time.',
        sourceLabel: 'Client Operations Brief (Nov 2026)',
        confidence: EvidenceConfidence.HIGH,
        ownerId: liam.id,
        createdById: admin.id,
      },
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        classification: EvidenceClassification.PUBLIC_RESEARCH,
        category: DiscoveryCategory.COMPETITION_BUYERS,
        status: DiscoveryEntryStatus.ACTIVE,
        title: 'Competitor custom lead time benchmark',
        content: 'Public dealer forum feedback indicates 8–10 week wait times on custom commercial manifolds from incumbents.',
        sourceLabel: 'HVAC Trade Directory Review',
        sourceUrl: 'https://example.com/hvac-trade-notes',
        checkedAt: new Date(),
        confidence: EvidenceConfidence.MEDIUM,
        ownerId: liam.id,
        createdById: admin.id,
      },
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        classification: EvidenceClassification.TEAM_ASSUMPTION,
        category: DiscoveryCategory.COMPETITION_BUYERS,
        status: DiscoveryEntryStatus.ACTIVE,
        title: 'Engineering directors prefer downloadable CAD/EN-12975 packs before booking calls',
        content: 'Hypothesis that gating technical BIM/CAD specs on a light RFQ form will outperform generic contact forms.',
        confidence: EvidenceConfidence.LOW,
        ownerId: liam.id,
        createdById: admin.id,
      },
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        classification: EvidenceClassification.OPEN_QUESTION,
        category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
        status: DiscoveryEntryStatus.OPEN,
        title: 'Who approves German-language technical claims before Intersolar?',
        content: 'Need named engineering sign-off contact and turnaround SLA from Helios Munich.',
        confidence: EvidenceConfidence.UNVERIFIED,
        ownerId: liam.id,
        createdById: admin.id,
      },
      {
        companyId: verve.id,
        projectId: verveProject.id,
        classification: EvidenceClassification.OPEN_QUESTION,
        category: DiscoveryCategory.SECTOR_SPECIFIC,
        status: DiscoveryEntryStatus.OPEN,
        title: 'Final smart-contract audit report URL for v2 modules',
        content: 'Public docs reference a completed audit, but the commit hash and PDF report link are not yet verified.',
        confidence: EvidenceConfidence.UNVERIFIED,
        ownerId: chloe.id,
        createdById: admin.id,
      },
    ],
  });

  // Seed Intelligence, Health Audit, Strategy, Milestones, Decisions, Approvals & Budget Scenarios
  await prisma.intelligenceAssessment.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      executiveSummary:
        'Helios has strong European factory lead-time differentiation (21 days vs 8–10 weeks) and ISO/EN-12975 certifications, but lacks downloadable BIM/CAD specification packs and German-language digital RFQ tracking.',
      sectorFocusAnswers: {
        supplyCapacity: '4,500 collectors/month capacity at 72% utilisation; room for +1,200 units/month without new capex.',
        distributionNetwork: 'Currently relies on direct outreach and trade shows; regional HVAC wholesaler tier underdeveloped.',
      },
      updatedById: admin.id,
    },
  });

  await prisma.intelligenceItem.createMany({
    data: [
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        area: IntelligenceArea.PRODUCT_VALUE,
        title: '21-day DACH factory lead time beats incumbent custom cycles',
        summary: 'Verified production turnaround gives HVAC engineering firms predictability ahead of summer commercial installs.',
        keyFindings: ['3-week standard OEM lead time', 'Solar Keymark EN 12975 certified'],
        opportunities: ['Position fast European dispatch directly in LinkedIn & Intersolar outreach'],
        risks: ['Custom rack orders stretch to 5 weeks if aluminium extrusion stock tightens'],
        sourceType: IntelligenceSourceType.CONFIRMED_CLIENT,
        sourceLabel: 'Client Operations Brief',
        confidence: EvidenceConfidence.HIGH,
        isUncertain: false,
        createdById: liam.id,
      },
      {
        companyId: verve.id,
        projectId: verveProject.id,
        area: IntelligenceArea.SECTOR_ASSESSMENT,
        title: 'Public documentation audit links require commit-hash verification',
        summary: 'Public landing page claims v2 policy modules are audited; independent verification of the exact commit hash is still pending.',
        risks: ['Unverified security claims create reputational and compliance exposure'],
        sourceType: IntelligenceSourceType.PUBLIC_RESEARCH,
        sourceLabel: 'Verve Public Docs',
        sourceUrl: 'https://verveledger.example.com',
        checkedAt: new Date(),
        confidence: EvidenceConfidence.UNVERIFIED,
        isUncertain: true,
        createdById: chloe.id,
      },
    ],
  });

  await prisma.presenceAudit.createMany({
    data: [
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        overallSummary: 'Strong engineering credibility offline, but website technical spec UX and organic DACH search need improvement. Reviews dimension remains unverified due to B2B offline sales.',
        scoringNotes: 'Overall score reflects 2 scored dimensions; 1 dimension marked Unverifiable rather than guessed.',
        overallScore: 68,
        dimensionScores: { WEBSITE_UX: 64, BRAND_MESSAGING: 72, REVIEWS_REPUTATION: null },
        checkedAt: new Date(),
        updatedById: liam.id,
      },
      {
        companyId: verve.id,
        projectId: verveProject.id,
        overallSummary: 'Developer docs are active; social/community health requires access to private Discord analytics before scoring.',
        overallScore: null,
        dimensionScores: { SOCIAL_COMMUNITY: null },
        checkedAt: new Date(),
        updatedById: chloe.id,
      },
    ],
  });

  await prisma.presenceAuditFinding.createMany({
    data: [
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        dimension: AuditDimension.WEBSITE_UX,
        status: AuditFindingStatus.VERIFIED,
        score: 64,
        scoringCriteria: 'Clear conversion path & technical spec availability',
        title: 'German technical spec sheets require 3-step email request instead of instant gated download',
        finding: 'Checked public product pages: HT-400 datasheet link redirects to a generic contact form without SKU pre-fill.',
        evidenceUrl: 'https://helios-industrial.example.com',
        checkedAt: new Date(),
        confidence: EvidenceConfidence.HIGH,
        severity: AuditSeverity.HIGH,
        recommendedAction: 'Publish dedicated HT-400 German spec landing page with direct RFQ tracking.',
        createdById: liam.id,
      },
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        dimension: AuditDimension.BRAND_MESSAGING,
        status: AuditFindingStatus.VERIFIED,
        score: 72,
        scoringCriteria: 'Clarity of OEM differentiation vs generic solar claims',
        title: 'EN 12975 certification proof is buried in footer PDF rather than hero messaging',
        finding: 'Hero section highlights general sustainability rather than 21-day OEM lead times and certification.',
        checkedAt: new Date(),
        confidence: EvidenceConfidence.HIGH,
        severity: AuditSeverity.MEDIUM,
        recommendedAction: 'Lead with 21-day DACH factory dispatch and EN 12975 proof points.',
        createdById: liam.id,
      },
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        dimension: AuditDimension.REVIEWS_REPUTATION,
        status: AuditFindingStatus.UNVERIFIABLE,
        score: null,
        title: 'Public installer reviews are minimal/unverifiable online',
        finding: 'B2B OEM contracts are handled offline; insufficient public review platforms exist to score reliably.',
        checkedAt: new Date(),
        confidence: EvidenceConfidence.UNVERIFIED,
        severity: AuditSeverity.INFO,
        recommendedAction: 'Request verified installer reference quotes directly from client.',
        createdById: liam.id,
      },
      {
        companyId: verve.id,
        projectId: verveProject.id,
        dimension: AuditDimension.SOCIAL_COMMUNITY,
        status: AuditFindingStatus.MISSING,
        score: null,
        title: 'Private Discord server analytics not yet connected',
        finding: 'Member retention and active developer counts inside Discord are inaccessible without read permissions.',
        checkedAt: new Date(),
        confidence: EvidenceConfidence.UNVERIFIED,
        severity: AuditSeverity.MEDIUM,
        recommendedAction: 'Request read-only Discord/Telegram analytics export from client.',
        createdById: chloe.id,
      },
    ],
  });

  await prisma.strategyWorkspace.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      positioningStatement:
        'For commercial HVAC integrators across DACH, Helios delivers Solar Keymark EN-12975 evacuated-tube arrays with guaranteed 21-day Munich dispatch.',
      valueProposition: 'Predictable 3-week European OEM supply backed by full engineering BIM/CAD documentation.',
      messagingHierarchy: {
        primaryMessage: 'Certified German Solar Thermal OEM Supply in 21 Days',
        proofPoints: ['ISO 9001 & EN 12975 certified', '4,500 units/month capacity', 'Munich direct engineering support'],
        brandVoice: 'Engineering-led, factual, transparent',
      },
      gtmApproach: 'Combine pre-Intersolar LinkedIn account-based outreach with a German HT-400 technical spec download funnel.',
      swot: {
        strengths: ['21-day European lead time', 'EN 12975 & ISO 9001 certified'],
        weaknesses: ['Weak digital RFQ conversion flow'],
        opportunities: ['Intersolar DACH trade show demand', 'Regional HVAC distributor tiers'],
        threats: ['Aluminium input cost volatility'],
      },
      updatedById: admin.id,
    },
  });

  await prisma.strategyRecommendation.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      pillar: StrategyPillar.GO_TO_MARKET,
      title: 'Launch German Spec-Pack Funnel ahead of Intersolar',
      recommendation: 'Replace generic contact form with a dedicated German HT-400 technical spec download + RFQ qualification flow.',
      whyRecommended: 'Audit showed current datasheet link drops buyers into a generic form while 21-day lead time is a primary differentiator.',
      supportingEvidence: 'Website UX Audit Finding (score 64) + Client Ops Brief (21-day SLA)',
      assumptionsRemaining: 'Engineering directors will submit company details for BIM/CAD spec access.',
      successMeasures: 'Spec downloads -> Qualified RFQs >= 18/month',
      priority: TaskPriority.HIGH,
      status: StrategyItemStatus.APPROVED,
      createdById: admin.id,
    },
  });

  const m1 = await prisma.milestone.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      phase: WorkflowPhase.PRODUCTION,
      title: 'German HT-400 Spec Hub & Tracking Live',
      description: 'Publish German technical page, CAD downloads, and CRM-connected RFQ routing.',
      status: MilestoneStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: new Date(Date.now() + 10 * 86400_000),
      ownerId: liam.id,
      sortOrder: 1,
      createdById: admin.id,
    },
  });

  await prisma.projectDecision.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      title: 'Prioritize DACH commercial HVAC integrators before UK market',
      context: 'Client factory capacity has 28% headroom; spreading budget across 4 countries diluted previous outreach.',
      decisionMade: 'Focus 80% of Q2 OEM budget on Germany and Austria ahead of Intersolar.',
      rationale: 'Shortest shipping radius from Munich and highest verified inquiry volume.',
      alternatives: 'Split budget evenly across UK, Nordics, and DACH.',
      impact: 'Higher density of booth meetings and lower freight overhead.',
      status: DecisionStatus.APPROVED,
      decidedById: admin.id,
    },
  });

  await prisma.clientApproval.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      entityType: ApprovalEntityType.STRATEGY,
      title: 'Approve Q2 DACH OEM Positioning & Spec-Pack Funnel Plan',
      summary: 'Sign-off requested on German HT-400 messaging hierarchy and 21-day SLA phrasing.',
      status: ApprovalStatus.PENDING,
      clientContact: 'Dr. Weber (Helios Munich)',
      requestedById: admin.id,
    },
  });

  const heliosRecommendedBudget = await prisma.budgetScenario.create({
    data: {
      companyId: helios.id,
      projectId: heliosProject.id,
      name: 'Recommended Plan',
      type: BudgetScenarioType.RECOMMENDED,
      currency: 'EUR',
      timelineLabel: 'Q2 2026 (3 Months)',
      isSelected: true,
      assumptions: 'All figures are editable estimates assuming internal sales responds to RFQs within 24 hours.',
      activitiesSummary: 'German spec hub, LinkedIn ABM outreach, and Intersolar trade show pre-booking.',
      measurementApproach: 'CRM-verified qualified RFQs and booked booth demos.',
      createdById: admin.id,
    },
  });

  await prisma.budgetLineItem.createMany({
    data: [
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        scenarioId: heliosRecommendedBudget.id,
        category: BudgetCategory.CONTENT_CREATIVE,
        title: 'German HT-400 Spec Hub & BIM/CAD Packaging',
        amount: 3200,
        frequency: BudgetFrequency.ONE_TIME,
        durationMonths: 1,
        isEstimate: true,
      },
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        scenarioId: heliosRecommendedBudget.id,
        category: BudgetCategory.MEDIA,
        title: 'LinkedIn ABM Ads (DACH HVAC Directors)',
        amount: 4500,
        frequency: BudgetFrequency.MONTHLY,
        durationMonths: 3,
        isEstimate: true,
      },
      {
        companyId: helios.id,
        projectId: heliosProject.id,
        scenarioId: heliosRecommendedBudget.id,
        category: BudgetCategory.DISTRIBUTION,
        title: 'Intersolar Pre-Show Appointment Outreach',
        amount: 1800,
        frequency: BudgetFrequency.ONE_TIME,
        durationMonths: 1,
        isEstimate: true,
      },
    ],
  });

  // Link the existing IN_PROGRESS task to milestone m1 for clarity
  await prisma.task.updateMany({
    where: { projectId: heliosProject.id, status: TaskStatus.IN_PROGRESS },
    data: { milestoneId: m1.id },
  });

  await prisma.auditLog.createMany({
    data: [
      {
        actorId: admin.id,
        actorName: admin.name,
        action: 'CREATE',
        entityType: 'Company',
        entityId: helios.id,
        companyId: helios.id,
        summary: `Seeded company ${helios.name}`,
      },
      {
        actorId: admin.id,
        actorName: admin.name,
        action: 'CREATE',
        entityType: 'Company',
        entityId: verve.id,
        companyId: verve.id,
        summary: `Seeded company ${verve.name}`,
      },
    ],
  });

  console.log('Seeded demo companies, projects, adaptive intakes, offerings, campaigns and tasks.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
