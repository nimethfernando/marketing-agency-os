import {
  AuditDimension,
  AuditFindingStatus,
  AuditSeverity,
  BusinessStage,
  CompanyRole,
  CompanyStatus,
  DiscoveryCategory,
  DiscoveryEntryStatus,
  EvidenceClassification,
  EvidenceConfidence,
  OfferingStage,
  OfferingType,
  PlatformRole,
  Prisma,
  PrismaClient,
  ProjectRole,
  ProjectStatus,
  Sector,
  WebsitePlatformType,
  WebsiteSyncStatus,
} from '@prisma/client';
import { PLATFORM_PRESETS, computeBenchmarkScore } from '../src/connectors/platform-presets';
import { intakeProgress } from '../src/intake/intake.validator';
import { buildIntakeSchema, INTAKE_VERSION, starterTasksFor } from '../src/intake/sectors';
import { starterChecklistFor } from '../src/discovery/discovery-checklist';

try {
  process.loadEnvFile();
} catch {
  // Ignore when env vars come from parent process
}

interface PortfolioSpec {
  slug: string;
  companyName: string;
  legalName: string;
  website: string;
  industry: string;
  headquarters: string;
  description: string;
  markets: string[];
  goals: string[];
  brandGuidelines: Prisma.InputJsonValue;
  projectCode: string;
  projectName: string;
  sector: Sector;
  customerModels: string[];
  stage: BusinessStage;
  objective: string;
  scope: string;
  platformType: WebsitePlatformType;
  connectionName: string;
  offerings: { name: string; type: OfferingType; valueProposition: string }[];
  auditSummary: string;
  findings: {
    dimension: AuditDimension;
    status: AuditFindingStatus;
    score: number | null;
    title: string;
    finding: string;
    evidenceUrl?: string;
    severity: AuditSeverity;
    recommendedAction: string;
  }[];
  discoveryNotes: {
    classification: EvidenceClassification;
    category: DiscoveryCategory;
    title: string;
    content: string;
    sourceLabel: string;
  }[];
}

const PORTFOLIO: PortfolioSpec[] = [
  {
    slug: 'avora-bank',
    companyName: 'Avora Bank',
    legalName: 'Avora Digital Investment & Wallet Platform',
    website: 'https://avorabank.com',
    industry: 'FinTech / Digital Banking & Investments',
    headquarters: 'Global Digital Operations',
    description:
      'Flagship digital investment wallet platform and internal benchmark standard for AI blog workflows, compliance guardrails, and hardened CMS REST APIs.',
    markets: ['Global'],
    goals: [
      'Serve as internal engineering & AI blog workflow benchmark across portfolio websites',
      'Publish grounded market-research and Q&A articles with zero unverified financial promises',
    ],
    brandGuidelines: {
      voice: 'Institutional, analytical, compliant, jargon-free',
      tone: 'Objective market intelligence without hype or advisory claims',
      dos: [
        'Ground articles in live Yahoo/Finnhub/AlphaVantage/RSS data',
        'Strip raw markdown artifacts (**bold**, __, backticks)',
        'Attach risk disclosures to sensitive wealth/security topics',
      ],
      donts: ['Never imply guaranteed returns, risk-free yields, or government-insured principal'],
    },
    projectCode: 'AVB-MAIN',
    projectName: 'Avora Bank Portal & AI Blog Benchmark',
    sector: Sector.SAAS,
    customerModels: ['B2B', 'B2C'],
    stage: BusinessStage.LAUNCHED,
    objective: 'Maintain flagship AI blog, Q&A RAG studio, and hardened /api/v1/cms/* API standard.',
    scope: 'Benchmark CMS APIs, hostinger static pre-rendering with _live shell, and SEO schema hygiene.',
    platformType: WebsitePlatformType.AVORA_BANK,
    connectionName: 'Avora Bank CMS (/api/v1/cms)',
    offerings: [
      {
        name: 'Avora Digital Investment Wallet & Fixed Yield Platform',
        type: OfferingType.SOFTWARE,
        valueProposition: 'Multi-corridor wallet, OTC, P2P, and institutional portfolio insights.',
      },
    ],
    auditSummary:
      'Benchmark standard verified across all 8 criteria (100/100): Bearer JWT admin auth, Jaccard dedupe, compliance claim sanitizer, BlogPosting + FAQPage JSON-LD, SVG banner fallback, and protected cron jobs.',
    findings: [
      {
        dimension: AuditDimension.SEO_SEARCH,
        status: AuditFindingStatus.VERIFIED,
        score: 100,
        title: 'Avora Bank AI Blog & Backend API Benchmark Verified',
        finding:
          'Checked codebase (Digital-Investment-Wallet-Platform, branch main @ 2b46ff3bc1b5ab7350efd1c97300224b831b8471 matching origin/main): /api/v1/cms/admin/* enforces Bearer JWT + requireAdmin, /cms/blogs implements dynamic tokens + FAQPage/BlogPosting JSON-LD, and build-hostinger pre-renders static slugs with .htaccess _live fallback.',
        evidenceUrl: 'https://avorabank.com/blog/',
        severity: AuditSeverity.INFO,
        recommendedAction: 'Use this architecture to bring Avora Innovations, Ditya Group, GBN Circle, and Avora Library up to benchmark parity.',
      },
    ],
    discoveryNotes: [
      {
        classification: EvidenceClassification.CONFIRMED_CLIENT,
        category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
        title: 'Git push status check (Digital-Investment-Wallet-Platform)',
        content:
          'Branch main (origin https://github.com/nimethfernando/Digital-Investment-Wallet-Platform.git) has both HEAD and cached origin/main at 2b46ff3bc1b5ab7350efd1c97300224b831b8471 ("Auto-detect Hostinger FTP web root to deploy directly to domain root") — 0 committed changes ahead.',
        sourceLabel: 'Repository .git metadata inspection',
      },
    ],
  },
  {
    slug: 'avora-innovations',
    companyName: 'Avora Innovations',
    legalName: 'Avora Innovations Consulting',
    website: 'https://avorainnovations.com',
    industry: 'Engineering & AI Software Consultancy',
    headquarters: 'Global',
    description: 'Next-gen AI and digital product engineering consultancy powered by Next.js 16 + MariaDB CMS.',
    markets: ['Global'],
    goals: ['Connect Next.js/MariaDB blog & AI studio workflows cleanly inside isolated agency workspace'],
    brandGuidelines: {
      voice: 'Technical authority, architecture-first, concise engineering prose',
      tone: 'Modern enterprise engineering',
      dos: ['Publish via sanitized AI pipeline (/api/admin/ai/publish-blog)', 'Keep client credentials isolated'],
      donts: ['Avoid unauthenticated admin route mutations or raw Markdown leakage in HTML slots'],
    },
    projectCode: 'AVI-CMS',
    projectName: 'Avora Innovations CMS & Blog Pipeline',
    sector: Sector.SERVICES,
    customerModels: ['B2B'],
    stage: BusinessStage.LAUNCHED,
    objective: 'Connect Next.js CMS backend and AI blog routes while closing security/auth gaps vs Avora Bank.',
    scope: 'MariaDB blog publishing, AI quick-blog & Q&A Studio, and admin auth hardening audit.',
    platformType: WebsitePlatformType.AVORA_INNOVATIONS,
    connectionName: 'Avora Innovations Next.js CMS',
    offerings: [
      {
        name: 'Custom AI & Full-Stack Engineering Services',
        type: OfferingType.SERVICE,
        valueProposition: 'Production web platforms, AI agents, and enterprise software architecture.',
      },
    ],
    auditSummary:
      'Next.js CMS and AI Studio (/api/admin/ai/*) are rich, but security & route gaps remain compared to the Avora Bank benchmark.',
    findings: [
      {
        dimension: AuditDimension.WEBSITE_UX,
        status: AuditFindingStatus.VERIFIED,
        score: 55,
        title: 'Admin blog/media CRUD routes lack requireAdmin() enforcement',
        finding:
          'Inspected avorainnovations codebase: middleware.ts only protects /admin/:path*, while /api/admin/blogs, /api/admin/blogs/[id], and /api/admin/media have no session guard (BlogSection.tsx also queries /api/admin/blogs directly).',
        evidenceUrl: 'https://avorainnovations.com/blog',
        severity: AuditSeverity.CRITICAL,
        recommendedAction:
          'Enforce requireAdmin() on all /api/admin/* handlers, point BlogSection.tsx to /api/blogs, and consider Bearer token support alongside avora_admin_token cookie.',
      },
      {
        dimension: AuditDimension.SEO_SEARCH,
        status: AuditFindingStatus.VERIFIED,
        score: 70,
        title: 'Manual POST /api/admin/blogs skips slug deduplication and HTML sanitization',
        finding:
          'Unlike /api/admin/ai/publish-blog, manual POST /api/admin/blogs does not invoke getUniqueBlogSlug() or sanitizeHumanHtml(), risking overwrites and unparsed Markdown output; generateMetadata also skips {{token}} interpolation.',
        evidenceUrl: 'https://avorainnovations.com/blog',
        severity: AuditSeverity.MEDIUM,
        recommendedAction:
          'Route all publishes through /api/admin/ai/publish-blog when using Nimeth Connector, and add server-side dedupe/interpolation on manual saves.',
      },
    ],
    discoveryNotes: [
      {
        classification: EvidenceClassification.PUBLIC_RESEARCH,
        category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
        title: 'Authentication mechanism for remote connector',
        content:
          'POST /api/admin/login authenticates via email + password and sets HttpOnly cookie avora_admin_token. Store admin login email in Account Identifier and password in Vault Secret for this project.',
        sourceLabel: 'avorainnovations/src/lib/admin-auth.ts inspection',
      },
    ],
  },
  {
    slug: 'ditya-group',
    companyName: 'Ditya Group',
    legalName: 'Ditya Group Advisory & Venture Houses',
    website: 'https://www.dityagroup.com',
    industry: 'Multi-House Advisory, Wealth & Knowledge Platforms',
    headquarters: 'India / Global',
    description: 'Ancient wisdom meets modern solutions across Ditya Wealth House and strategic advisory initiatives.',
    markets: ['India', 'Global'],
    goals: ['Connect CMS/blog API to Nimeth and eliminate all /blog slug, canonical, and sitemap mismatches'],
    brandGuidelines: {
      voice: 'Measured strategic wisdom grounded in actionable modern guidance',
      tone: 'Executive, trustworthy, clear',
      dos: ['Always link to trailing-slash /blog/<slug>/ on static Hostinger exports'],
      donts: ['Never leak blog_ext_* records or broken /contact links into sitemap.xml'],
    },
    projectCode: 'DTG-WEB',
    projectName: 'Ditya Group CMS & /blog Slug Audit',
    sector: Sector.SERVICES,
    customerModels: ['B2C', 'B2B'],
    stage: BusinessStage.LAUNCHED,
    objective: 'Connect /api/admin/blogs & /api/admin/ai/one-click and continuously audit /blog slugs & links.',
    scope: 'Sitemap sanitization, trailing-slash alignment, alias canonicals, and Hostinger PHP fallback parity.',
    platformType: WebsitePlatformType.DITYA_GROUP,
    connectionName: 'Ditya Group Next.js / Hostinger CMS',
    offerings: [
      {
        name: 'Ditya Strategic Advisory & Content Hub',
        type: OfferingType.SERVICE,
        valueProposition: 'Structured strategic advisory and thought leadership across Six Ditya Houses.',
      },
    ],
    auditSummary:
      'CMS & AI blog automation work, but code & static export inspection uncovered verified /blog slug, trailing-slash, sitemap leak, and cache-invalidation mismatches.',
    findings: [
      {
        dimension: AuditDimension.SEO_SEARCH,
        status: AuditFindingStatus.VERIFIED,
        score: 52,
        title: 'Internal blog_ext_<slug> rows & /contact (404) leak into sitemap.xml',
        finding:
          'Checked dityagroup sitemap.ts & out/sitemap.xml: systemSlugs omits "contact" (emitting broken /contact instead of /contact-us) and does not exclude blog_ext_<slug> PageContent rows, which also appear in /admin/pages and /services cards.',
        evidenceUrl: 'https://www.dityagroup.com/sitemap.xml',
        severity: AuditSeverity.HIGH,
        recommendedAction: 'Exclude blog_ext_* and "contact" in sitemap.ts, admin/pages/route.ts, and services/page.tsx.',
      },
      {
        dimension: AuditDimension.WEBSITE_UX,
        status: AuditFindingStatus.VERIFIED,
        score: 58,
        title: 'Trailing-slash mismatch across static export, sitemap, .htaccess & admin links',
        finding:
          'next.config.mjs builds Hostinger static export with trailingSlash: true (/blog/<slug>/), whereas sitemap.ts, hostinger/.htaccess (/announcements/<slug>), and admin <Link href="/blog/${slug}"> omit trailing slashes.',
        evidenceUrl: 'https://www.dityagroup.com/blog/',
        severity: AuditSeverity.MEDIUM,
        recommendedAction: 'Align all internal /blog links, sitemap <loc> entries, and .htaccess redirects to include trailing slashes.',
      },
      {
        dimension: AuditDimension.SEO_SEARCH,
        status: AuditFindingStatus.VERIFIED,
        score: 60,
        title: 'Legacy alias canonicals, broken ?q= SearchAction, & 401 cover image risk',
        finding:
          'Legacy alias slugs (e.g. 10-myths-of-not-hiring-a-virtual-assistant) emit alias URL in rel="canonical" and self-reference in Recent Posts; /blog?q=... SearchAction is ignored by BlogListingClient; /api/admin/ai/image/[id] 401s for guests if not converted to data URLs; getBlogBySlug cache invalidation misses _pub/_draft suffix.',
        evidenceUrl: 'https://www.dityagroup.com/blog/',
        severity: AuditSeverity.MEDIUM,
        recommendedAction: 'Canonicalize aliases to post.slug, parse ?q=/?category= query params, and fix invalidateBlogCache key suffix.',
      },
    ],
    discoveryNotes: [
      {
        classification: EvidenceClassification.PUBLIC_RESEARCH,
        category: DiscoveryCategory.OPEN_QUESTIONS,
        title: 'Verify live Hostinger deployment after fixing sitemap & trailing slashes',
        content:
          'Use Websites & CMS -> Verify /blog Slugs & Sitemap after deploying fixes to confirm zero remaining 404s or sitemap leaks on www.dityagroup.com.',
        sourceLabel: 'dityagroup static out/ & src/ inspection',
      },
    ],
  },
  {
    slug: 'gbn-circle',
    companyName: 'GBN Circle',
    legalName: 'Global Business Network Circle',
    website: 'https://gbncircle.com',
    industry: 'Global Business Networking & Leadership Community',
    headquarters: 'Tbilisi / Global',
    description: 'Executive business networking community platform running Next.js 16 + Prisma MySQL.',
    markets: ['Georgia', 'Global'],
    goals: ['Connect /api/admin/blogs and /api/admin/ai/* workflow inside an isolated GBN workspace'],
    brandGuidelines: {
      voice: 'Executive, relationship-driven, trust-centered leadership voice',
      tone: 'High-trust business community',
      dos: ['Always link articles to plural /blogs/<slug> (never /blog/<slug>)', 'Use GBN Executive Board byline defaults'],
      donts: ['Do not leave /api/blogs fallback cards orphaned if DB is empty'],
    },
    projectCode: 'GBN-NET',
    projectName: 'GBN Circle Portal & Editorial Workflow',
    sector: Sector.SERVICES,
    customerModels: ['B2B', 'B2C'],
    stage: BusinessStage.LAUNCHED,
    objective: 'Automate & monitor GBN Circle blog publishing while fixing cron auth and /blog fallback routing.',
    scope: 'Admin cookie session integration (gbn_admin_session), /blogs plural link checks, and event/blog alignment.',
    platformType: WebsitePlatformType.GBN_CIRCLE,
    connectionName: 'GBN Circle Admin & Blogs API',
    offerings: [
      {
        name: 'GBN Circle Executive Membership & Events',
        type: OfferingType.PROGRAM,
        valueProposition: 'Vetted business leaders network, executive roundtables, and editorial insights.',
      },
    ],
    auditSummary:
      'Strong proxy authentication (gbn_admin_session across /api/admin/*) and plural /blogs consistency; main gaps vs benchmark are unauthenticated /api/cron/ai-scheduler and missing /blog -> /blogs redirect.',
    findings: [
      {
        dimension: AuditDimension.SEO_SEARCH,
        status: AuditFindingStatus.VERIFIED,
        score: 76,
        title: 'Blog section lives at plural /blogs (singular /blog returns 404)',
        finding:
          'Header, Footer, sitemap.ts, and quick-publish consistently link to /blogs and /blogs/[slug], while next.config.mjs has no /blog -> /blogs redirect; admin table displays /<slug> shorthand.',
        evidenceUrl: 'https://gbncircle.com/blogs',
        severity: AuditSeverity.LOW,
        recommendedAction: 'Configure Nimeth connector blogBasePath="/blogs" (pre-set) and add a 301 /blog -> /blogs redirect upstream.',
      },
      {
        dimension: AuditDimension.WEBSITE_UX,
        status: AuditFindingStatus.VERIFIED,
        score: 68,
        title: '/api/cron/ai-scheduler lacks secret/cookie authentication & /blogs subscribe is local-only',
        finding:
          'Unlike Avora Bank internal crons, GET|POST /api/cron/ai-scheduler accepts unauthenticated public calls. Also, the newsletter form on /blogs updates React state without calling an API.',
        evidenceUrl: 'https://gbncircle.com/blogs',
        severity: AuditSeverity.MEDIUM,
        recommendedAction: 'Protect /api/cron/ai-scheduler with CRON_SECRET Bearer auth and wire /blogs newsletter submit to backend.',
      },
    ],
    discoveryNotes: [
      {
        classification: EvidenceClassification.PUBLIC_RESEARCH,
        category: DiscoveryCategory.TEAM_ACCESS_TOOLS,
        title: 'Admin login account restriction verified in GBN Circle',
        content:
          'POST /api/admin/login validates ADMIN_PRIMARY_EMAIL (gbncircle@gmail.com) and issues gbn_admin_session cookie.',
        sourceLabel: 'gbn-circle/src/lib/adminSecurity.ts inspection',
      },
    ],
  },
  {
    slug: 'avora-library',
    companyName: 'Avora Library',
    legalName: 'Avora Library Serialized Stories & AI Book Studio',
    website: 'https://www.avoralibrary.com',
    industry: 'Digital Publishing, Serialized Fiction & AI Book Creation',
    headquarters: 'Global',
    description:
      'Serialized reading and AI Book Studio platform supporting novels, picture books, age-gated reading modes (Kids 3+ to Mature 18+), and dual Node/Hostinger PHP blog workflows.',
    markets: ['Global'],
    goals: [
      'Connect AI Book Studio (/api/ai-books/*) and Story/Blog publishing (/api/stories, /api/blogs/ai, /api/cms/blogs) inside Nimeth',
      'Enforce Avora Library visual & editorial brand guidelines and isolate credentials',
    ],
    brandGuidelines: {
      voice: 'Warm, imaginative, story-first, reader-respecting editorial clarity',
      tone: 'Inviting literary platform bridging young readers and mature serialized fiction',
      colors: ['#ea580c', '#f97316', '#c2410c', '#f43f5e', '#f59e0b', '#10b981', '#fdfbf7', '#faf5eb'],
      typography: 'Outfit, Plus Jakarta Sans, sans-serif',
      dos: [
        'Use approved blog categories: Writing Advice, Author Spotlight, Platform Update, Editorial, Kids & Families, Q&A Guide, Industry News, Community',
        'Support EN, KA, HI audiences cleanly',
        'Respect ageRating policy (3+, 7+, 13+, 16+) and clean prose rules (no **bold**, __, or backticks)',
      ],
      donts: ['Never expose mature themes under Kids experience mode or leave markdown tokens in published prose'],
    },
    projectCode: 'AVL-LIB',
    projectName: 'Avora Library Serialized & AI Book Studio',
    sector: Sector.DIGITAL_PRODUCT,
    customerModels: ['B2C'],
    stage: BusinessStage.LAUNCHED,
    objective: 'Orchestrate AI Book Studio chapters/covers, serialized stories, and Node/PHP blog publishing from Nimeth.',
    scope: 'AI Book Studio workflows (/api/ai-books/*), Stories (/api/stories), Blogs (/api/blogs/ai & /api/blogs.php), and auth remediation.',
    platformType: WebsitePlatformType.AVORA_LIBRARY,
    connectionName: 'Avora Library Book Studio & CMS',
    offerings: [
      {
        name: 'Avora AI Book Studio (Novels & Picture Books)',
        type: OfferingType.DIGITAL_PRODUCT,
        valueProposition: 'Generates structured outlines, multi-chapter prose batches, and DALL-E/Imagen cover art.',
      },
      {
        name: 'Avora Serialized Reading Hub',
        type: OfferingType.DIGITAL_PRODUCT,
        valueProposition: 'Multilingual (EN/KA/HI) serialized reading with Kids & Mature age policies.',
      },
    ],
    auditSummary:
      'Dual-mode AI Book Studio + Blog Studio is feature-rich across Node & Hostinger PHP, but route-level authentication is critically missing vs the Avora Bank benchmark.',
    findings: [
      {
        dimension: AuditDimension.WEBSITE_UX,
        status: AuditFindingStatus.VERIFIED,
        score: 35,
        title: 'CRITICAL: AI Book Studio, Blogs, Stories POST & PHP admin APIs lack route auth',
        finding:
          'Inspected Wattpad codebase: middleware.js only enforces vercel-to-avoralibrary.com canonical redirects, and /api/ai-books/*, /api/blogs*, /api/cms/admin/blogs/auto-publish, POST /api/stories, and hostinger/api/blogs.php execute without checking admin session/JWT.',
        evidenceUrl: 'https://www.avoralibrary.com/blog',
        severity: AuditSeverity.CRITICAL,
        recommendedAction:
          'Immediately enforce verified admin JWT/session auth on all mutation/generation endpoints (matching Avora Bank pattern) before production scaling.',
      },
    ],
    discoveryNotes: [
      {
        classification: EvidenceClassification.CONFIRMED_CLIENT,
        category: DiscoveryCategory.BACKGROUND,
        title: 'Brand identity extracted from Wattpad tailwind.config.js & app/layout.js',
        content:
          'Theme color #ea580c (Brand Orange), Outfit + Plus Jakarta Sans font stack, warm sepia/cream paper surfaces (#fdfbf7 / #faf5eb), canonical https://www.avoralibrary.com, EN/KA/HI localization.',
        sourceLabel: 'Wattpad/tailwind.config.js & app/layout.js inspection',
      },
    ],
  },
];

export async function seedAvoraPortfolio(prisma: PrismaClient, adminId: string) {
  let createdCount = 0;

  for (const spec of PORTFOLIO) {
    let company = await prisma.company.findUnique({ where: { slug: spec.slug } });
    if (!company) {
      company = await prisma.company.create({
        data: {
          name: spec.companyName,
          slug: spec.slug,
          legalName: spec.legalName,
          website: spec.website,
          industry: spec.industry,
          headquarters: spec.headquarters,
          description: spec.description,
          markets: spec.markets,
          goals: spec.goals,
          brandGuidelines: spec.brandGuidelines,
          status: CompanyStatus.ACTIVE,
          createdById: adminId,
          members: {
            create: [{ userId: adminId, role: CompanyRole.OWNER }],
          },
        },
      });
      createdCount++;
    }

    let project = await prisma.project.findFirst({
      where: { companyId: company.id, code: spec.projectCode },
    });

    if (!project) {
      const schema = buildIntakeSchema(spec.sector, spec.customerModels);
      const answers = {
        business: {
          businessModelSummary: spec.description,
          geographies: spec.markets,
        },
        goals: {
          primaryGoals: spec.goals,
        },
        team_access: {
          toolsStack: `GitHub Repo (${PLATFORM_PRESETS[spec.platformType].gitInfo.repoFolder}), Hostinger / Next.js`,
        },
      };
      const progress = intakeProgress(schema, answers);

      project = await prisma.project.create({
        data: {
          companyId: company.id,
          name: spec.projectName,
          code: spec.projectCode,
          sector: spec.sector,
          customerModels: spec.customerModels,
          stage: spec.stage,
          objective: spec.objective,
          scope: spec.scope,
          status: ProjectStatus.ACTIVE,
          intake: answers as Prisma.InputJsonValue,
          intakeCompletion: progress.completion,
          intakeVersion: INTAKE_VERSION,
          createdById: adminId,
          members: {
            create: [{ companyId: company.id, userId: adminId, role: ProjectRole.LEAD }],
          },
        },
      });

      await prisma.offering.createMany({
        data: spec.offerings.map((o) => ({
          companyId: company.id,
          projectId: project!.id,
          name: o.name,
          type: o.type,
          stage: OfferingStage.LIVE,
          valueProposition: o.valueProposition,
        })),
      });

      await prisma.task.createMany({
        data: starterTasksFor(spec.sector).map((t) => ({
          companyId: company.id,
          projectId: project!.id,
          title: t.title,
          type: t.type,
          createdById: adminId,
        })),
      });

      await prisma.discoveryChecklistItem.createMany({
        data: starterChecklistFor(spec.sector, spec.customerModels).map((c) => ({
          companyId: company.id,
          projectId: project!.id,
          category: c.category,
          title: c.title,
          description: c.description,
          priority: c.priority,
          sourceType: c.sourceType,
          fieldRef: c.fieldRef ?? null,
          ownerId: adminId,
          createdById: adminId,
        })),
      });

      await prisma.discoveryEntry.createMany({
        data: spec.discoveryNotes.map((d) => ({
          companyId: company.id,
          projectId: project!.id,
          classification: d.classification,
          category: d.category,
          status: d.classification === EvidenceClassification.OPEN_QUESTION ? DiscoveryEntryStatus.OPEN : DiscoveryEntryStatus.ACTIVE,
          title: d.title,
          content: d.content,
          sourceLabel: d.sourceLabel,
          confidence:
            d.classification === EvidenceClassification.CONFIRMED_CLIENT
              ? EvidenceConfidence.HIGH
              : EvidenceConfidence.MEDIUM,
          ownerId: adminId,
          createdById: adminId,
        })),
      });

      const avgScore = (() => {
        const scores = spec.findings.map((f) => f.score).filter((s): s is number => s !== null);
        return scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
      })();

      await prisma.presenceAudit.create({
        data: {
          companyId: company.id,
          projectId: project.id,
          overallSummary: spec.auditSummary,
          overallScore: avgScore,
          checkedAt: new Date(),
          updatedById: adminId,
        },
      });

      await prisma.presenceAuditFinding.createMany({
        data: spec.findings.map((f) => ({
          companyId: company.id,
          projectId: project!.id,
          dimension: f.dimension,
          status: f.status,
          score: f.score,
          title: f.title,
          finding: f.finding,
          evidenceUrl: f.evidenceUrl ?? spec.website,
          checkedAt: new Date(),
          confidence: EvidenceConfidence.HIGH,
          severity: f.severity,
          recommendedAction: f.recommendedAction,
          createdById: adminId,
        })),
      });
    }

    const existingConn = await prisma.websiteConnection.findFirst({
      where: { companyId: company.id, projectId: project.id, platformType: spec.platformType },
    });

    const preset = PLATFORM_PRESETS[spec.platformType];
    if (!existingConn) {
      await prisma.websiteConnection.create({
        data: {
          companyId: company.id,
          projectId: project.id,
          name: spec.connectionName,
          platformType: spec.platformType,
          siteUrl: preset.defaultSiteUrl,
          apiBaseUrl: preset.defaultApiBaseUrl,
          blogBasePath: preset.defaultBlogBasePath,
          trailingSlash: preset.trailingSlash,
          isBenchmark: preset.isBenchmark,
          authType: preset.authType,
          loginPath: preset.loginPath,
          authCookieName: preset.authCookieName,
          capabilities: preset.capabilities as Prisma.InputJsonValue,
          benchmarkProfile: {
            benchmarkPlatform: WebsitePlatformType.AVORA_BANK,
            score: computeBenchmarkScore(preset.benchmarkChecks),
            checks: preset.benchmarkChecks,
            gitInfo: preset.gitInfo,
          } as unknown as Prisma.InputJsonValue,
          status:
            preset.authType === 'NONE' || spec.platformType === WebsitePlatformType.AVORA_LIBRARY
              ? WebsiteSyncStatus.UNCONFIGURED
              : WebsiteSyncStatus.AUTH_REQUIRED,
          createdById: adminId,
        },
      });
    } else if (
      spec.platformType === WebsitePlatformType.AVORA_BANK &&
      existingConn.apiBaseUrl === 'https://avorabank.com'
    ) {
      await prisma.websiteConnection.update({
        where: { id: existingConn.id },
        data: { apiBaseUrl: preset.defaultApiBaseUrl },
      });
    }
  }

  return createdCount;
}

async function runStandalone() {
  const prisma = new PrismaClient();
  try {
    const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@agency.local').trim().toLowerCase();
    const admin = await prisma.user.findFirst({
      where: { OR: [{ email: adminEmail }, { platformRole: PlatformRole.ADMIN }] },
    });
    if (!admin) {
      throw new Error('No admin user found. Run `npm run db:seed` first to create the agency admin.');
    }
    const created = await seedAvoraPortfolio(prisma, admin.id);
    console.log(`Avora & portfolio website workspaces synced (${created} new company workspace(s) created).`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runStandalone().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
