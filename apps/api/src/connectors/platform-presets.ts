import { WebsitePlatformType } from '@prisma/client';

export interface BenchmarkCriterion {
  key: string;
  label: string;
  description: string;
  benchmarkStandard: string;
}

export const AVORA_BANK_BENCHMARK_CRITERIA: BenchmarkCriterion[] = [
  {
    key: 'admin_auth',
    label: 'Strict Admin Route Auth',
    description: 'Mutating admin CMS and AI endpoints enforce verified JWT/session auth.',
    benchmarkStandard: 'JWT Bearer + requireAdmin + security headers & retired /admin honeypots',
  },
  {
    key: 'slug_dedupe',
    label: 'Collision-Free Slug & Jaccard Dedupe',
    description: 'Prevents overwriting existing posts on slug collisions and avoids near-duplicate AI titles.',
    benchmarkStandard: 'Unique slug suffixing + Jaccard >= 0.72 title similarity guard',
  },
  {
    key: 'grounded_ai',
    label: 'Grounded Multi-Stage AI Pipeline',
    description: 'Grounds AI posts in live market/RSS feeds or curated Q&A knowledge with deterministic fallback.',
    benchmarkStandard: 'Yahoo/Finnhub/AlphaVantage/RSS + Q&A RAG + deterministic template fallback',
  },
  {
    key: 'prose_hygiene',
    label: 'Compliance & Clean Editorial Prose',
    description: 'Strips raw markdown symbols (**bold**, backticks) and blocks restricted financial claims.',
    benchmarkStandard: 'stripAiMarkdownFormatting + prohibited-claim rewriter + disclosures',
  },
  {
    key: 'seo_schema',
    label: 'SEO Canonicals, Sitemap & JSON-LD',
    description: 'Emits clean BlogPosting + FAQPage JSON-LD, accurate canonicals, and non-leaking sitemap URLs.',
    benchmarkStandard: 'Canonical /blog/<slug>/ + BlogPosting + FAQPage JSON-LD + clean sitemap',
  },
  {
    key: 'cover_media',
    label: 'Cover Media & SVG Banner Fallback',
    description: 'Persists AI cover images in DB/CDN and falls back to dynamic server-rendered SVG banners.',
    benchmarkStandard: 'DB-persisted DALL-E 3 /api/v1/cms/media/banner/:slug.svg fallback',
  },
  {
    key: 'cron_protection',
    label: 'Protected Scheduler & Freshness Cron',
    description: 'Runs scheduled jobs cleanly with single-flight locking and authenticated or localhost triggers.',
    benchmarkStandard: 'In-process node-cron + DiwScheduledBlogJob state machine',
  },
  {
    key: 'static_routing',
    label: 'Static Export & Dynamic Shell Hygiene',
    description: 'Consistent trailing slashes and _live fallback routing for post-build dynamic slugs.',
    benchmarkStandard: 'trailingSlash: true + build-hostinger cache + .htaccess _live fallback',
  },
];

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
}

export const PLATFORM_PRESETS: Record<WebsitePlatformType, PlatformPreset> = {
  AVORA_BANK: {
    platformType: WebsitePlatformType.AVORA_BANK,
    label: 'Avora Bank (Benchmark Standard)',
    domain: 'avorabank.com',
    defaultSiteUrl: 'https://avorabank.com',
    defaultApiBaseUrl: 'https://digital-investment-wallet-platform.onrender.com',
    defaultBlogBasePath: '/blog',
    trailingSlash: true,
    isBenchmark: true,
    authType: 'BEARER_JWT',
    loginPath: '/api/v1/auth/login',
    authCookieName: null,
    gitInfo: {
      repoFolder: 'Digital-Investment-Wallet-Platform',
      remoteUrl: 'https://github.com/nimethfernando/Digital-Investment-Wallet-Platform.git',
      branch: 'main',
      localSha: '2b46ff3bc1b5ab7350efd1c97300224b831b8471',
      remoteSha: '2b46ff3bc1b5ab7350efd1c97300224b831b8471',
      aheadBehindNote:
        '0 ahead / 0 behind vs local origin/main tracking ref (commit: Auto-detect Hostinger FTP web root to deploy directly to domain root). Working-tree dirty check unavailable via sandboxed git CLI.',
    },
    endpoints: {
      publicBlogs: '/api/v1/cms/blogs',
      adminBlogsList: '/api/v1/cms/admin/blogs',
      adminBlogCreate: '/api/v1/cms/admin/blogs',
      aiAutoPublish: '/api/v1/cms/admin/blogs/auto-publish',
      qaStudio: '/api/v1/cms/admin/qa/generate-blog',
      scheduler: '/api/v1/cms/admin/blogs/scheduled',
    },
    capabilities: {
      supportsAiAutoPublish: true,
      supportsQaStudio: true,
      supportsScheduler: true,
      supportsStories: false,
      supportsAiBooks: false,
      hasPhpFallback: false,
    },
    benchmarkChecks: [
      { criterionKey: 'admin_auth', label: 'Strict Admin Route Auth', status: 'PASS', note: 'JWT Bearer + requireAdmin on all /cms/admin/* endpoints.' },
      { criterionKey: 'slug_dedupe', label: 'Collision-Free Slug & Jaccard Dedupe', status: 'PASS', note: 'Unique slugging + Jaccard >= 0.72 title similarity guard.' },
      { criterionKey: 'grounded_ai', label: 'Grounded Multi-Stage AI Pipeline', status: 'PASS', note: 'Yahoo OHLCV + Finnhub/AlphaVantage/RSS + Q&A RAG + deterministic fallback.' },
      { criterionKey: 'prose_hygiene', label: 'Compliance & Clean Editorial Prose', status: 'PASS', note: 'stripAiMarkdownFormatting + prohibited investment claim sanitizer.' },
      { criterionKey: 'seo_schema', label: 'SEO Canonicals, Sitemap & JSON-LD', status: 'PASS', note: 'BlogPosting + FAQPage JSON-LD, /announcements canonicalized to /blog/.' },
      { criterionKey: 'cover_media', label: 'Cover Media & SVG Banner Fallback', status: 'PASS', note: 'DALL-E 3 in diw_uploaded_assets + /cms/media/banner/:slug.svg fallback.' },
      { criterionKey: 'cron_protection', label: 'Protected Scheduler & Freshness Cron', status: 'PASS', note: 'In-process node-cron single-flight jobs (no open public trigger).' },
      { criterionKey: 'static_routing', label: 'Static Export & Dynamic Shell Hygiene', status: 'PASS', note: 'trailingSlash: true + build-hostinger cache + .htaccess _live fallback.' },
    ],
  },

  AVORA_INNOVATIONS: {
    platformType: WebsitePlatformType.AVORA_INNOVATIONS,
    label: 'Avora Innovations (Next.js CMS)',
    domain: 'avorainnovations.com',
    defaultSiteUrl: 'https://avorainnovations.com',
    defaultApiBaseUrl: 'https://avorainnovations.com',
    defaultBlogBasePath: '/blog',
    trailingSlash: false,
    isBenchmark: false,
    authType: 'COOKIE_LOGIN',
    loginPath: '/api/admin/login',
    authCookieName: 'avora_admin_token',
    gitInfo: {
      repoFolder: 'avorainnovations',
      remoteUrl: 'https://github.com/nimethfernando/avorainnovations.git',
      branch: 'main',
      localSha: null,
      remoteSha: '5c007f35df2aa46ae619d9163515a0d299558f65',
      aheadBehindNote: 'packed-refs origin/main at 5c007f35df2aa46ae619d9163515a0d299558f65; local refs/heads/main inaccessible from sandbox ACL.',
    },
    endpoints: {
      publicBlogs: '/api/blogs',
      publicBlogFallback: '/api/admin/blogs',
      adminBlogsList: '/api/admin/blogs',
      adminBlogCreate: '/api/admin/ai/publish-blog',
      aiAutoPublish: '/api/admin/ai/quick-blog',
      qaStudio: '/api/admin/ai/qna',
      scheduler: '/api/admin/ai/scheduler',
    },
    capabilities: {
      supportsAiAutoPublish: true,
      supportsQaStudio: true,
      supportsScheduler: true,
      supportsStories: false,
      supportsAiBooks: false,
      hasPhpFallback: false,
    },
    benchmarkChecks: [
      { criterionKey: 'admin_auth', label: 'Strict Admin Route Auth', status: 'GAP', note: '/api/admin/blogs* and /api/admin/media lack requireAdmin() checks (only /admin/* UI + /api/admin/ai/* enforce cookie auth).' },
      { criterionKey: 'slug_dedupe', label: 'Collision-Free Slug & Jaccard Dedupe', status: 'PARTIAL', note: '/api/admin/ai/publish-blog runs getUniqueBlogSlug, but manual POST /api/admin/blogs overwrites on slug collision.' },
      { criterionKey: 'grounded_ai', label: 'Grounded Multi-Stage AI Pipeline', status: 'PASS', note: 'Dual-provider failover + Finnhub/AlphaVantage/RSS news sync + Q&A Studio.' },
      { criterionKey: 'prose_hygiene', label: 'Compliance & Clean Editorial Prose', status: 'PARTIAL', note: '/api/admin/ai/publish-blog runs sanitizeHumanHtml; manual POST /api/admin/blogs passes raw HTML/Markdown directly to dangerouslySetInnerHTML.' },
      { criterionKey: 'seo_schema', label: 'SEO Canonicals, Sitemap & JSON-LD', status: 'PARTIAL', note: 'BlogPosting + FAQPage JSON-LD present, but generateMetadata does not interpolate {{token}} placeholders in title/excerpt.' },
      { criterionKey: 'cover_media', label: 'Cover Media & SVG Banner Fallback', status: 'PASS', note: 'media_blob DB storage (/api/media/[id]) + SVG /api/blog-banner fallback.' },
      { criterionKey: 'cron_protection', label: 'Protected Scheduler & Freshness Cron', status: 'PASS', note: '/api/cron/ai-scheduler enforces internal token, CRON_SECRET/ADMIN_JWT_SECRET Bearer, or admin cookie.' },
      { criterionKey: 'static_routing', label: 'Static Export & Dynamic Shell Hygiene', status: 'PARTIAL', note: 'Home BlogSection fetches /api/admin/blogs instead of /api/blogs; /api/blogs lacks pagination.' },
    ],
  },

  DITYA_GROUP: {
    platformType: WebsitePlatformType.DITYA_GROUP,
    label: 'Ditya Group (CMS & /blog Audit)',
    domain: 'dityagroup.com',
    defaultSiteUrl: 'https://www.dityagroup.com',
    defaultApiBaseUrl: 'https://www.dityagroup.com',
    defaultBlogBasePath: '/blog',
    trailingSlash: true,
    isBenchmark: false,
    authType: 'COOKIE_LOGIN',
    loginPath: '/api/admin/login',
    authCookieName: 'ditya_admin_session',
    gitInfo: {
      repoFolder: 'dityagroup',
      remoteUrl: 'https://github.com/nimethfernando/dityagroup.git',
      branch: 'main',
      localSha: '9ae2977a9831565ac48a13fb82afb889534accc6',
      remoteSha: '9ae2977a9831565ac48a13fb82afb889534accc6',
      aheadBehindNote: 'Local main and origin/main match at 9ae2977a9831565ac48a13fb82afb889534accc6 ("Implement AI tokens, news sync, custom scheduler, SEO schema, and fix dynamic blog routing").',
    },
    endpoints: {
      publicBlogs: '/api/blogs',
      publicBlogFallback: '/api/admin/blogs',
      adminBlogsList: '/api/admin/blogs',
      adminBlogCreate: '/api/admin/blogs',
      aiAutoPublish: '/api/admin/ai/one-click',
      qaStudio: '/api/admin/ai/qa',
      scheduler: '/api/admin/blogs/scheduler',
    },
    capabilities: {
      supportsAiAutoPublish: true,
      supportsQaStudio: true,
      supportsScheduler: true,
      supportsStories: false,
      supportsAiBooks: false,
      hasPhpFallback: true,
    },
    benchmarkChecks: [
      { criterionKey: 'admin_auth', label: 'Strict Admin Route Auth', status: 'PARTIAL', note: 'src/proxy.ts gates /api/admin/* via ditya_admin_session cookie, though /api/admin/inquiries lacks in-handler check and /api/admin/ai/image/[id] blocks public cover renders (401).' },
      { criterionKey: 'slug_dedupe', label: 'Collision-Free Slug & Jaccard Dedupe', status: 'PARTIAL', note: 'Supports autoDedupeSlug on POST, but PUT slug edits orphan blog_ext_<oldSlug> rows and getBlogBySlug cache key invalidation mismatches (blog_<slug> vs blog_<slug>_pub).' },
      { criterionKey: 'grounded_ai', label: 'Grounded Multi-Stage AI Pipeline', status: 'PASS', note: 'Smart AI failover + Finnhub/AlphaVantage/RSS news sync + Q&A builder.' },
      { criterionKey: 'prose_hygiene', label: 'Compliance & Clean Editorial Prose', status: 'PASS', note: 'Sanitizes AI prose and interpolates {{tokens}} cleanly.' },
      { criterionKey: 'seo_schema', label: 'SEO Canonicals, Sitemap & JSON-LD', status: 'GAP', note: 'Verified sitemap & slug mismatches: blog_ext_<slug> and /contact (404) leak into sitemap.xml; legacy aliases emit duplicate canonicals and self in Recent Posts; broken ?q= SearchAction.' },
      { criterionKey: 'cover_media', label: 'Cover Media & SVG Banner Fallback', status: 'PARTIAL', note: 'SVG /api/blogs/banner/[slug] fallback works, but raw /api/admin/ai/image/[id] URLs 401 publicly unless inlined as JPEG data URL.' },
      { criterionKey: 'cron_protection', label: 'Protected Scheduler & Freshness Cron', status: 'GAP', note: '/api/cron/publish-scheduled is unauthenticated (publicly triggerable).' },
      { criterionKey: 'static_routing', label: 'Static Export & Dynamic Shell Hygiene', status: 'GAP', note: 'Hostinger static export uses trailingSlash: true, while sitemap.xml, /announcements/ rewrite, and admin preview links omit trailing slashes.' },
    ],
  },

  GBN_CIRCLE: {
    platformType: WebsitePlatformType.GBN_CIRCLE,
    label: 'GBN Circle (Next.js Prisma CMS)',
    domain: 'gbncircle.com',
    defaultSiteUrl: 'https://gbncircle.com',
    defaultApiBaseUrl: 'https://gbncircle.com',
    defaultBlogBasePath: '/blogs',
    trailingSlash: false,
    isBenchmark: false,
    authType: 'COOKIE_LOGIN',
    loginPath: '/api/admin/login',
    authCookieName: 'gbn_admin_session',
    gitInfo: {
      repoFolder: 'gbn-circle',
      remoteUrl: 'https://github.com/nimethfernando/gbn-circle.git',
      branch: 'main',
      localSha: '1dc22eb17c80ccd4f09f7f3dab1ae4fd27be3589',
      remoteSha: '1dc22eb17c80ccd4f09f7f3dab1ae4fd27be3589',
      aheadBehindNote: 'Local main and origin/main match at 1dc22eb17c80ccd4f09f7f3dab1ae4fd27be3589.',
    },
    endpoints: {
      publicBlogs: '/api/blogs',
      publicBlogFallback: '/api/admin/blogs',
      adminBlogsList: '/api/admin/blogs',
      adminBlogCreate: '/api/admin/ai/publish-blog',
      aiAutoPublish: '/api/admin/ai/quick-publish',
      scheduler: '/api/admin/ai/scheduler',
    },
    capabilities: {
      supportsAiAutoPublish: true,
      supportsQaStudio: false,
      supportsScheduler: true,
      supportsStories: false,
      supportsAiBooks: false,
      hasPhpFallback: false,
    },
    benchmarkChecks: [
      { criterionKey: 'admin_auth', label: 'Strict Admin Route Auth', status: 'PASS', note: 'src/proxy.ts enforces gbn_admin_session cookie across all /api/admin/* endpoints.' },
      { criterionKey: 'slug_dedupe', label: 'Collision-Free Slug & Jaccard Dedupe', status: 'PARTIAL', note: 'POST /api/admin/blogs & publish-blog run generateUniqueBlogSlug, though PATCH writes slug verbatim without re-deduping.' },
      { criterionKey: 'grounded_ai', label: 'Grounded Multi-Stage AI Pipeline', status: 'PASS', note: '4-tier image failover + primary/backup LLM + recent 20-title deduplication + news updates.' },
      { criterionKey: 'prose_hygiene', label: 'Compliance & Clean Editorial Prose', status: 'PASS', note: 'cleanHeadline & sanitizeHumanProse strip markdown noise on publish.' },
      { criterionKey: 'seo_schema', label: 'SEO Canonicals, Sitemap & JSON-LD', status: 'PARTIAL', note: 'Uses plural /blogs & /blogs/[slug] consistently (404s on /blog); BlogPosting + FAQPage JSON-LD present; admin table label says /<slug>.' },
      { criterionKey: 'cover_media', label: 'Cover Media & SVG Banner Fallback', status: 'PASS', note: '4-tier image + MediaAsset DB storage + /api/media/banner/:slug SVG fallback.' },
      { criterionKey: 'cron_protection', label: 'Protected Scheduler & Freshness Cron', status: 'GAP', note: '/api/cron/ai-scheduler is unauthenticated (no CRON_SECRET or cookie check).' },
      { criterionKey: 'static_routing', label: 'Static Export & Dynamic Shell Hygiene', status: 'PARTIAL', note: '/blogs client falls back to hardcoded ARTICLES that 404 if DB has 0 published blogs; /blogs newsletter form is local-only.' },
    ],
  },

  AVORA_LIBRARY: {
    platformType: WebsitePlatformType.AVORA_LIBRARY,
    label: 'Avora Library (Serialized & AI Book Studio)',
    domain: 'avoralibrary.com',
    defaultSiteUrl: 'https://www.avoralibrary.com',
    defaultApiBaseUrl: 'https://www.avoralibrary.com',
    defaultBlogBasePath: '/blog',
    trailingSlash: false,
    isBenchmark: false,
    authType: 'COOKIE_LOGIN',
    loginPath: null,
    authCookieName: 'avora_session',
    gitInfo: {
      repoFolder: 'Wattpad',
      remoteUrl: 'https://github.com/nimethfernando/Wattpad.git',
      branch: 'main',
      localSha: null,
      remoteSha: null,
      aheadBehindNote: 'Branch main tracks origin/main (Wattpad.git); ref SHA read timed out and git CLI blocked by sandbox ACL.',
    },
    endpoints: {
      publicBlogs: '/api/cms/blogs',
      publicBlogFallback: '/api/blogs',
      adminBlogsList: '/api/blogs',
      adminBlogCreate: '/api/blogs',
      aiAutoPublish: '/api/cms/admin/blogs/auto-publish',
      qaStudio: '/api/blogs/ai',
      scheduler: '/api/cron/blogs',
      storiesList: '/api/stories',
      aiBooksConfig: '/api/ai-books/config',
      aiBooksGenerate: '/api/ai-books/generate',
      phpFallback: '/api/blogs.php',
    },
    capabilities: {
      supportsAiAutoPublish: true,
      supportsQaStudio: true,
      supportsScheduler: true,
      supportsStories: true,
      supportsAiBooks: true,
      hasPhpFallback: true,
    },
    benchmarkChecks: [
      { criterionKey: 'admin_auth', label: 'Strict Admin Route Auth', status: 'GAP', note: 'CRITICAL: Inspected /api/ai-books/*, /api/blogs*, /api/cms/admin/*, POST /api/stories, and hostinger/api/blogs.php currently execute without route-level auth enforcement.' },
      { criterionKey: 'slug_dedupe', label: 'Collision-Free Slug & Jaccard Dedupe', status: 'PASS', note: 'aiBlogCore enforces anti-repetition checks & unique slugging on blogs and serialized stories.' },
      { criterionKey: 'grounded_ai', label: 'Grounded Multi-Stage AI Pipeline', status: 'PASS', note: 'Supports both AI Book Studio (outline, batch chapters, cover art, rewrite) and AI Blog Studio + news wire.' },
      { criterionKey: 'prose_hygiene', label: 'Compliance & Clean Editorial Prose', status: 'PASS', note: 'Strips **bold**, __, and backticks; enforces age ratings (3+ to 18+) via lib/agePolicy.js.' },
      { criterionKey: 'seo_schema', label: 'SEO Canonicals, Sitemap & JSON-LD', status: 'PASS', note: 'Canonical https://avoralibrary.com, BlogPosting JSON-LD via buildBlogPostJsonLd, sitemap.js.' },
      { criterionKey: 'cover_media', label: 'Cover Media & SVG Banner Fallback', status: 'PASS', note: 'AI Book covers + /api/cms/media/banner/[slug] SVG fallback.' },
      { criterionKey: 'cron_protection', label: 'Protected Scheduler & Freshness Cron', status: 'GAP', note: '/api/cron/blogs & hostinger/api/blogs-cron.php accept unauthenticated triggers.' },
      { criterionKey: 'static_routing', label: 'Static Export & Dynamic Shell Hygiene', status: 'PASS', note: 'Canonical 308 Vercel redirect + dual Node/Hostinger PHP fallback.' },
    ],
  },

  GENERIC_REST: {
    platformType: WebsitePlatformType.GENERIC_REST,
    label: 'Custom REST / Webhook CMS',
    domain: 'example.com',
    defaultSiteUrl: 'https://example.com',
    defaultApiBaseUrl: 'https://example.com',
    defaultBlogBasePath: '/blog',
    trailingSlash: false,
    isBenchmark: false,
    authType: 'API_KEY',
    loginPath: null,
    authCookieName: null,
    gitInfo: {
      repoFolder: 'custom',
      remoteUrl: '',
      branch: 'main',
      localSha: null,
      remoteSha: null,
      aheadBehindNote: 'Custom integration endpoint.',
    },
    endpoints: {
      publicBlogs: '/api/blogs',
      publicBlogFallback: '/api/admin/blogs',
      adminBlogsList: '/api/admin/blogs',
      adminBlogCreate: '/api/admin/blogs',
      aiAutoPublish: '/api/admin/blogs',
    },
    capabilities: {
      supportsAiAutoPublish: false,
      supportsQaStudio: false,
      supportsScheduler: false,
      supportsStories: false,
      supportsAiBooks: false,
      hasPhpFallback: false,
    },
    benchmarkChecks: [],
  },
};

/** Benchmark hygiene modeled directly on Avora Bank's stripAiMarkdownFormatting helper. */
export function stripAiMarkdownFormatting(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Builds a public blog URL respecting each platform's /blog vs /blogs base path and trailingSlash convention. */
export function buildCanonicalBlogUrl(siteUrl: string, blogBasePath: string, slug: string, trailingSlash: boolean): string {
  const origin = siteUrl.replace(/\/+$/, '');
  const base = `/${blogBasePath.replace(/^\/+|\/+$/g, '')}`;
  const cleanSlug = encodeURIComponent(slug.replace(/^\/+|\/+$/g, ''));
  const path = cleanSlug ? `${base}/${cleanSlug}` : base;
  return trailingSlash ? `${origin}${path}/` : `${origin}${path}`;
}

export interface SitemapAnalysisItem {
  url: string;
  issueType: 'BLOG_EXT_LEAK' | 'BROKEN_CONTACT_ROUTE' | 'TRAILING_SLASH_MISMATCH' | 'OK';
  detail?: string;
}

/** Parses sitemap.xml <loc> URLs and detects leaks & canonical trailing-slash mismatches (e.g. Ditya Group pitfalls). */
export function analyzeSitemapXml(
  xml: string,
  trailingSlashExpected: boolean,
  options?: { checkDityaContactRoute?: boolean },
): SitemapAnalysisItem[] {
  const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].trim());
  const results: SitemapAnalysisItem[] = [];
  for (const loc of locs) {
    let pathname = '';
    try {
      pathname = new URL(loc).pathname;
    } catch {
      continue;
    }
    if (pathname.includes('/blog_ext_')) {
      results.push({
        url: loc,
        issueType: 'BLOG_EXT_LEAK',
        detail: 'Internal PageContent row (blog_ext_*) leaked into sitemap.xml',
      });
      continue;
    }
    if (options?.checkDityaContactRoute && (pathname === '/contact' || pathname === '/contact/')) {
      results.push({
        url: loc,
        issueType: 'BROKEN_CONTACT_ROUTE',
        detail: 'Emits /contact instead of actual /contact-us route (causes 404)',
      });
      continue;
    }
    const isRoot = pathname === '/';
    const hasTrailing = pathname.endsWith('/');
    if (!isRoot && trailingSlashExpected !== hasTrailing) {
      results.push({
        url: loc,
        issueType: 'TRAILING_SLASH_MISMATCH',
        detail: trailingSlashExpected
          ? 'Expected trailing slash (Hostinger static directory export) but URL omits trailing /'
          : 'Expected no trailing slash but URL ends with /',
      });
      continue;
    }
    results.push({ url: loc, issueType: 'OK' });
  }
  return results;
}

/** Extracts `name=value` cookie pairs from an HTTP response `set-cookie` header list. */
export function extractSetCookieHeader(headers: Headers): string | null {
  const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const rawList = typeof getSetCookie === 'function' ? getSetCookie.call(headers) : [];
  const fallbackSingle = headers.get('set-cookie');
  const all = rawList.length ? rawList : fallbackSingle ? [fallbackSingle] : [];
  const pairs = all
    .map((line) => line.split(';')[0]?.trim())
    .filter((p): p is string => Boolean(p && p.includes('=')));
  return pairs.length ? pairs.join('; ') : null;
}

export function computeBenchmarkScore(checks: BenchmarkCheckResult[]): number | null {
  if (!checks.length) return null;
  const points = checks.reduce((sum, c) => sum + (c.status === 'PASS' ? 100 : c.status === 'PARTIAL' ? 50 : 0), 0);
  return Math.round(points / checks.length);
}
