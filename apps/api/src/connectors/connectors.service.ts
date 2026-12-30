import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AuditDimension,
  AuditFindingStatus,
  AuditSeverity,
  EvidenceConfidence,
  Prisma,
  WebsitePlatformType,
  WebsiteSyncStatus,
} from '@prisma/client';
import { AccessService, atLeast } from '../access/access.service';
import { AiService } from '../ai/ai.service';
import { AuditService } from '../audit/audit.service';
import { AuditsService } from '../audits/audits.module';
import { AuthUser } from '../common/decorators';
import { assertSafeResolvedHost, parseSafeHttpUrl } from '../common/url-safety';
import { compact, diffChanges, slugify } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import { CredentialsService, parseCredentialLoginPayload } from '../security/credentials.service';
import { CryptoService } from '../security/crypto.service';
import {
  BookStudioActionDto,
  CreateWebsiteConnectionDto,
  PublishToWebsiteDto,
  UpdateWebsiteConnectionDto,
  VerifyLinksDto,
} from './connectors.dto';
import {
  AVORA_BANK_BENCHMARK_CRITERIA,
  PLATFORM_PRESETS,
  analyzeSitemapXml,
  buildCanonicalBlogUrl,
  computeBenchmarkScore,
  extractSetCookieHeader,
  stripAiMarkdownFormatting,
} from './platform-presets';

const CONNECTION_CREDENTIAL_SELECT = {
  id: true,
  scope: true,
  provider: true,
  label: true,
  accountIdentifier: true,
  secretHint: true,
  isActive: true,
} as const;

interface NormalizedRemotePost {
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
  publishedAt: Date | null;
  rawMeta: Record<string, unknown>;
}

@Injectable()
export class ConnectorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly credentials: CredentialsService,
    private readonly crypto: CryptoService,
    private readonly ai: AiService,
    private readonly audits: AuditsService,
  ) {}

  presets() {
    return {
      benchmarkCriteria: AVORA_BANK_BENCHMARK_CRITERIA,
      platforms: Object.values(PLATFORM_PRESETS).map((p) => ({
        ...p,
        benchmarkScore: computeBenchmarkScore(p.benchmarkChecks),
      })),
    };
  }

  /** Agency-wide list scoped strictly to the companies/projects the current user may access. */
  async listAccessibleConnections(user: AuthUser) {
    const projectWhere = this.access.accessibleProjectWhere(user);
    const rows = await this.prisma.websiteConnection.findMany({
      where: { project: projectWhere },
      include: {
        company: { select: { id: true, name: true, slug: true } },
        project: { select: { id: true, name: true, code: true, sector: true } },
        credential: { select: CONNECTION_CREDENTIAL_SELECT },
        _count: { select: { blogPosts: true, linkChecks: true } },
      },
      orderBy: [{ isBenchmark: 'desc' }, { company: { name: 'asc' } }, { name: 'asc' }],
    });

    const brokenCounts = await this.prisma.websiteLinkCheck.groupBy({
      by: ['connectionId'],
      where: { connectionId: { in: rows.map((r) => r.id) }, OR: [{ isBroken: true }, { isMismatched: true }] },
      _count: { _all: true },
    });
    const brokenMap = new Map(brokenCounts.map((b) => [b.connectionId, b._count._all]));

    return rows.map((r) => {
      const preset = PLATFORM_PRESETS[r.platformType];
      return {
        ...r,
        preset,
        benchmarkScore: computeBenchmarkScore(preset.benchmarkChecks),
        issueCount: brokenMap.get(r.id) ?? 0,
      };
    });
  }

  async listForProject(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const companyId = access.project.companyId;
    const rows = await this.prisma.websiteConnection.findMany({
      where: { projectId, companyId },
      include: {
        credential: { select: CONNECTION_CREDENTIAL_SELECT },
        blogPosts: { orderBy: [{ sourceKind: 'asc' }, { syncedAt: 'desc' }], take: 60 },
        linkChecks: { orderBy: { checkedAt: 'desc' }, take: 50 },
        _count: { select: { blogPosts: true, linkChecks: true } },
      },
      orderBy: [{ isBenchmark: 'desc' }, { createdAt: 'asc' }],
    });

    return {
      connections: rows.map((r) => {
        const preset = PLATFORM_PRESETS[r.platformType];
        return {
          ...r,
          preset,
          benchmarkScore: computeBenchmarkScore(preset.benchmarkChecks),
        };
      }),
      canEdit: atLeast(access.level, 'EDIT'),
      canManage: atLeast(access.level, 'MANAGE'),
      benchmarkCriteria: AVORA_BANK_BENCHMARK_CRITERIA,
    };
  }

  async create(user: AuthUser, projectId: string, dto: CreateWebsiteConnectionDto) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const companyId = access.project.companyId;
    const preset = PLATFORM_PRESETS[dto.platformType];

    const siteUrl = this.normalizeOutboundOrigin(dto.siteUrl);
    const apiBaseUrl = this.normalizeOutboundOrigin(dto.apiBaseUrl ?? siteUrl);

    if (dto.credentialId) {
      await this.credentials.getScopedDecryptedCredential(companyId, projectId, dto.credentialId);
    }

    const created = await this.prisma.websiteConnection.create({
      data: {
        companyId,
        projectId,
        name: dto.name.trim(),
        platformType: dto.platformType,
        siteUrl,
        apiBaseUrl,
        blogBasePath: this.normalizePathPrefix(dto.blogBasePath ?? preset.defaultBlogBasePath),
        trailingSlash: dto.trailingSlash ?? preset.trailingSlash,
        isBenchmark: dto.isBenchmark ?? preset.isBenchmark,
        authType: dto.authType ?? preset.authType,
        loginPath: dto.loginPath !== undefined ? dto.loginPath : preset.loginPath,
        authCookieName: dto.authCookieName !== undefined ? dto.authCookieName : preset.authCookieName,
        credentialId: dto.credentialId || null,
        capabilities: preset.capabilities as Prisma.InputJsonValue,
        benchmarkProfile: {
          benchmarkPlatform: WebsitePlatformType.AVORA_BANK,
          score: computeBenchmarkScore(preset.benchmarkChecks),
          checks: preset.benchmarkChecks,
          gitInfo: preset.gitInfo,
        } as unknown as Prisma.InputJsonValue,
        status: dto.credentialId || (dto.authType ?? preset.authType) === 'NONE'
          ? WebsiteSyncStatus.UNCONFIGURED
          : WebsiteSyncStatus.AUTH_REQUIRED,
        createdById: user.id,
      },
      include: { credential: { select: CONNECTION_CREDENTIAL_SELECT } },
    });

    await this.audit.log({
      actor: user,
      action: 'WEBSITE_CONNECTOR_CREATE',
      entityType: 'WebsiteConnection',
      entityId: created.id,
      companyId,
      projectId,
      summary: `Configured website connection "${created.name}" (${created.platformType}) for ${created.siteUrl}`,
    });
    return created;
  }

  async update(user: AuthUser, projectId: string, id: string, dto: UpdateWebsiteConnectionDto) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const companyId = access.project.companyId;
    const before = await this.requireScopedConnection(companyId, projectId, id);

    if (dto.credentialId) {
      await this.credentials.getScopedDecryptedCredential(companyId, projectId, dto.credentialId);
    }

    const nextPlatform = dto.platformType ?? before.platformType;
    const preset = PLATFORM_PRESETS[nextPlatform];

    const data = compact({
      name: dto.name?.trim(),
      platformType: dto.platformType,
      siteUrl: dto.siteUrl ? this.normalizeOutboundOrigin(dto.siteUrl) : undefined,
      apiBaseUrl: dto.apiBaseUrl ? this.normalizeOutboundOrigin(dto.apiBaseUrl) : undefined,
      blogBasePath: dto.blogBasePath !== undefined ? this.normalizePathPrefix(dto.blogBasePath) : undefined,
      trailingSlash: dto.trailingSlash,
      isBenchmark: dto.isBenchmark,
      authType: dto.authType,
      loginPath: dto.loginPath === undefined ? undefined : dto.loginPath?.trim() || null,
      authCookieName: dto.authCookieName === undefined ? undefined : dto.authCookieName?.trim() || null,
      credentialId: dto.credentialId === undefined ? undefined : dto.credentialId || null,
      isEnabled: dto.isEnabled,
      capabilities: dto.platformType ? (preset.capabilities as Prisma.InputJsonValue) : undefined,
      benchmarkProfile: dto.platformType
        ? ({
            benchmarkPlatform: WebsitePlatformType.AVORA_BANK,
            score: computeBenchmarkScore(preset.benchmarkChecks),
            checks: preset.benchmarkChecks,
            gitInfo: preset.gitInfo,
          } as unknown as Prisma.InputJsonValue)
        : undefined,
    });

    const after = await this.prisma.websiteConnection.update({
      where: { id: before.id },
      data,
      include: { credential: { select: CONNECTION_CREDENTIAL_SELECT } },
    });

    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'WEBSITE_CONNECTOR_UPDATE',
        entityType: 'WebsiteConnection',
        entityId: id,
        companyId,
        projectId,
        summary: `Updated website connection "${after.name}"`,
        changes,
      });
    }
    return after;
  }

  async remove(user: AuthUser, projectId: string, id: string) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const companyId = access.project.companyId;
    const existing = await this.requireScopedConnection(companyId, projectId, id);
    await this.prisma.websiteConnection.delete({ where: { id: existing.id } });
    await this.audit.log({
      actor: user,
      action: 'WEBSITE_CONNECTOR_DELETE',
      entityType: 'WebsiteConnection',
      entityId: id,
      companyId,
      projectId,
      summary: `Removed website connection "${existing.name}"`,
    });
    return { ok: true };
  }

  /** Tests public reachability, blog API feed reachability, and scoped Vault credential authentication. */
  async testConnection(user: AuthUser, projectId: string, id: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const conn = await this.requireScopedConnection(companyId, projectId, id);
    const preset = PLATFORM_PRESETS[conn.platformType];

    const siteProbe = await this.safeFetch(conn.siteUrl, { method: 'GET' });
    const blogIndexUrl = buildCanonicalBlogUrl(conn.siteUrl, conn.blogBasePath, '', conn.trailingSlash);
    const blogPageProbe = await this.safeFetch(blogIndexUrl, { method: 'GET' });

    const feedUrl = `${conn.apiBaseUrl}${preset.endpoints.publicBlogs}`;
    let feedProbe = await this.safeFetch(feedUrl, { method: 'GET' });
    if (!feedProbe.ok && preset.endpoints.publicBlogFallback) {
      feedProbe = await this.safeFetch(`${conn.apiBaseUrl}${preset.endpoints.publicBlogFallback}`, { method: 'GET' });
    }
    if (!feedProbe.ok && preset.endpoints.phpFallback) {
      feedProbe = await this.safeFetch(`${conn.siteUrl}${preset.endpoints.phpFallback}?public=1`, { method: 'GET' });
    }

    const authResult = await this.resolveRemoteAuth(conn);

    const status: WebsiteSyncStatus = !siteProbe.ok && !feedProbe.ok
      ? WebsiteSyncStatus.ERROR
      : authResult.attempted && !authResult.authenticated
        ? WebsiteSyncStatus.AUTH_REQUIRED
        : siteProbe.ok && feedProbe.ok
          ? authResult.authenticated || conn.authType === 'NONE'
            ? WebsiteSyncStatus.CONNECTED
            : WebsiteSyncStatus.DEGRADED
          : WebsiteSyncStatus.DEGRADED;

    const snapshot = {
      checkedAt: new Date().toISOString(),
      siteOk: siteProbe.ok,
      siteStatus: siteProbe.status,
      blogPageOk: blogPageProbe.ok,
      blogPageStatus: blogPageProbe.status,
      blogPageUrl: blogIndexUrl,
      feedOk: feedProbe.ok,
      feedStatus: feedProbe.status,
      feedUrl: feedProbe.finalUrl ?? feedUrl,
      authAttempted: authResult.attempted,
      authenticated: authResult.authenticated,
      authMessage: authResult.message,
    };

    const updated = await this.prisma.websiteConnection.update({
      where: { id: conn.id },
      data: {
        status,
        lastCheckedAt: new Date(),
        lastError: authResult.error ?? feedProbe.error ?? siteProbe.error ?? null,
        lastHealthSnapshot: snapshot as Prisma.InputJsonValue,
      },
      include: { credential: { select: CONNECTION_CREDENTIAL_SELECT } },
    });

    await this.audit.log({
      actor: user,
      action: 'WEBSITE_CONNECTOR_TEST',
      entityType: 'WebsiteConnection',
      entityId: conn.id,
      companyId,
      projectId,
      summary: `Tested "${conn.name}": ${status} (site ${siteProbe.status ?? 'err'}, feed ${feedProbe.status ?? 'err'})`,
    });

    return { connection: updated, snapshot };
  }

  /** Pulls live blogs (and stories for Avora Library) into isolated RemoteBlogSnapshot records. */
  async syncContent(user: AuthUser, projectId: string, id: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const conn = await this.requireScopedConnection(companyId, projectId, id);
    const preset = PLATFORM_PRESETS[conn.platformType];
    const auth = await this.resolveRemoteAuth(conn);

    const posts: NormalizedRemotePost[] = [];
    const errors: string[] = [];

    // 1. Try authenticated admin blogs first (includes drafts), else fallback to public blogs feed
    let pulledAdmin = false;
    if (auth.authenticated && preset.endpoints.adminBlogsList) {
      const res = await this.safeFetch(`${conn.apiBaseUrl}${preset.endpoints.adminBlogsList}`, {
        method: 'GET',
        headers: auth.headers,
      });
      if (res.ok && res.json) {
        posts.push(...this.normalizeBlogList(conn, res.json, 'BLOG'));
        pulledAdmin = true;
      }
    }

    if (!pulledAdmin) {
      const candidates = [
        `${conn.apiBaseUrl}${preset.endpoints.publicBlogs}`,
        ...(preset.endpoints.publicBlogFallback ? [`${conn.apiBaseUrl}${preset.endpoints.publicBlogFallback}`] : []),
        ...(preset.endpoints.phpFallback ? [`${conn.siteUrl}${preset.endpoints.phpFallback}?public=1`] : []),
      ];
      let gotFeed = false;
      for (const url of candidates) {
        const res = await this.safeFetch(url, { method: 'GET' });
        if (res.ok && res.json) {
          posts.push(...this.normalizeBlogList(conn, res.json, 'BLOG'));
          gotFeed = true;
          break;
        }
      }
      if (!gotFeed) errors.push(`Could not fetch blog feed from ${candidates[0]}`);
    }

    // 2. For Avora Library (Wattpad), also sync serialized stories (/api/stories or static Hostinger sitemap fallback)
    if (conn.platformType === WebsitePlatformType.AVORA_LIBRARY && preset.endpoints.storiesList) {
      const sRes = await this.safeFetch(`${conn.apiBaseUrl}${preset.endpoints.storiesList}`, { method: 'GET' });
      if (sRes.ok && sRes.json) {
        posts.push(...this.normalizeStoryList(conn, sRes.json));
      } else {
        const sitemapPosts = await this.syncAvoraLibraryFromSitemap(conn);
        if (sitemapPosts.length > 0) {
          posts.push(...sitemapPosts);
        } else if (!pulledAdmin) {
          errors.push('Could not fetch /api/stories feed or sitemap fallback');
        }
      }
    }

    for (const p of posts) {
      await this.prisma.remoteBlogSnapshot.upsert({
        where: {
          connectionId_sourceKind_slug: {
            connectionId: conn.id,
            sourceKind: p.sourceKind,
            slug: p.slug,
          },
        },
        create: {
          companyId,
          projectId,
          connectionId: conn.id,
          remoteId: p.remoteId,
          sourceKind: p.sourceKind,
          slug: p.slug,
          title: p.title,
          category: p.category,
          excerpt: p.excerpt,
          publicUrl: p.publicUrl,
          isPublished: p.isPublished,
          isFeatured: p.isFeatured,
          hasCoverImage: p.hasCoverImage,
          publishedAt: p.publishedAt,
          rawMeta: p.rawMeta as Prisma.InputJsonValue,
          syncedAt: new Date(),
        },
        update: {
          remoteId: p.remoteId,
          title: p.title,
          category: p.category,
          excerpt: p.excerpt,
          publicUrl: p.publicUrl,
          isPublished: p.isPublished,
          isFeatured: p.isFeatured,
          hasCoverImage: p.hasCoverImage,
          publishedAt: p.publishedAt,
          rawMeta: p.rawMeta as Prisma.InputJsonValue,
          syncedAt: new Date(),
        },
      });
    }

    await this.prisma.websiteConnection.update({
      where: { id: conn.id },
      data: {
        lastSyncedAt: new Date(),
        status:
          posts.length > 0 || (errors.length === 0 && (auth.authenticated || conn.platformType === WebsitePlatformType.AVORA_LIBRARY))
            ? WebsiteSyncStatus.CONNECTED
            : WebsiteSyncStatus.DEGRADED,
        lastError: errors.length ? errors.join('; ') : null,
      },
    });

    await this.audit.log({
      actor: user,
      action: 'WEBSITE_BLOG_SYNC',
      entityType: 'WebsiteConnection',
      entityId: conn.id,
      companyId,
      projectId,
      summary: `Synced ${posts.length} item(s) from ${conn.name}${pulledAdmin ? ' (incl. admin drafts)' : ''}`,
    });

    return { syncedCount: posts.length, pulledAdmin, errors, posts };
  }

  /**
   * Verifies /blog (or /blogs) index, sitemap.xml leaks/mismatches, and individual blog slug URLs.
   * Built specifically for Ditya Group's /blog slug/link audit as well as cross-site SEO hygiene.
   */
  async verifyLinks(user: AuthUser, projectId: string, id: string, dto: VerifyLinksDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const conn = await this.requireScopedConnection(companyId, projectId, id);
    const maxPosts = dto.maxPostsToCheck ?? 15;

    const checks: {
      sourceType: string;
      testedUrl: string;
      expectedCanonical: string | null;
      httpStatus: number | null;
      finalUrl: string | null;
      isRedirected: boolean;
      isBroken: boolean;
      isMismatched: boolean;
      issueDetail: string | null;
    }[] = [];

    // 1. Verify blog index route
    const expectedBlogIndex = buildCanonicalBlogUrl(conn.siteUrl, conn.blogBasePath, '', conn.trailingSlash);
    const indexRes = await this.safeFetch(expectedBlogIndex, { method: 'GET' });
    checks.push({
      sourceType: 'ROUTE_CHECK',
      testedUrl: expectedBlogIndex,
      expectedCanonical: expectedBlogIndex,
      httpStatus: indexRes.status,
      finalUrl: indexRes.finalUrl,
      isRedirected: Boolean(indexRes.finalUrl && indexRes.finalUrl !== expectedBlogIndex),
      isBroken: !indexRes.ok,
      isMismatched: Boolean(!indexRes.ok || (conn.trailingSlash && indexRes.finalUrl && !indexRes.finalUrl.endsWith('/'))),
      issueDetail: !indexRes.ok
        ? `Blog index returned HTTP ${indexRes.status ?? 'network error'}`
        : null,
    });

    // For GBN Circle (/blogs), verify whether /blog 404s without redirect
    if (conn.blogBasePath === '/blogs') {
      const singularUrl = `${conn.siteUrl}/blog`;
      const singularRes = await this.safeFetch(singularUrl, { method: 'GET' });
      const pointsToBlogs = singularRes.ok && singularRes.finalUrl?.includes('/blogs');
      checks.push({
        sourceType: 'ROUTE_CHECK',
        testedUrl: singularUrl,
        expectedCanonical: expectedBlogIndex,
        httpStatus: singularRes.status,
        finalUrl: singularRes.finalUrl,
        isRedirected: Boolean(singularRes.finalUrl && singularRes.finalUrl !== singularUrl),
        isBroken: !singularRes.ok,
        isMismatched: !pointsToBlogs,
        issueDetail: !pointsToBlogs
          ? 'Singular /blog path does not redirect to canonical /blogs (404 risk on inbound links)'
          : null,
      });
    }

    // 2. Inspect sitemap.xml for leaked internal rows (blog_ext_*), /contact 404s, trailing slash mismatches
    const sitemapUrl = `${conn.siteUrl}/sitemap.xml`;
    const sitemapRes = await this.safeFetch(sitemapUrl, { method: 'GET' });
    if (!sitemapRes.ok || !sitemapRes.text) {
      checks.push({
        sourceType: 'SITEMAP',
        testedUrl: sitemapUrl,
        expectedCanonical: sitemapUrl,
        httpStatus: sitemapRes.status,
        finalUrl: sitemapRes.finalUrl,
        isRedirected: false,
        isBroken: true,
        isMismatched: true,
        issueDetail: `Could not fetch sitemap.xml (HTTP ${sitemapRes.status ?? 'error'})`,
      });
    } else {
      const parsedItems = analyzeSitemapXml(sitemapRes.text, conn.trailingSlash, {
        checkDityaContactRoute: conn.platformType === WebsitePlatformType.DITYA_GROUP,
      });
      const flagged = parsedItems.filter((item) => item.issueType !== 'OK');
      if (flagged.length === 0) {
        checks.push({
          sourceType: 'SITEMAP',
          testedUrl: sitemapUrl,
          expectedCanonical: sitemapUrl,
          httpStatus: sitemapRes.status,
          finalUrl: sitemapRes.finalUrl,
          isRedirected: false,
          isBroken: false,
          isMismatched: false,
          issueDetail: `Verified ${parsedItems.length} sitemap URL(s) with 0 structural mismatches.`,
        });
      } else {
        for (const item of flagged.slice(0, 20)) {
          checks.push({
            sourceType: 'SITEMAP',
            testedUrl: item.url,
            expectedCanonical: null,
            httpStatus: null,
            finalUrl: null,
            isRedirected: false,
            isBroken: item.issueType === 'BLOG_EXT_LEAK' || item.issueType === 'BROKEN_CONTACT_ROUTE',
            isMismatched: true,
            issueDetail: item.detail ?? item.issueType,
          });
        }
      }
    }

    // 3. Probe synced blog post URLs + check protected cover image leaks
    const syncedPosts = await this.prisma.remoteBlogSnapshot.findMany({
      where: { connectionId: conn.id, companyId, projectId, isPublished: true, sourceKind: 'BLOG' },
      orderBy: { syncedAt: 'desc' },
      take: maxPosts,
    });

    for (const post of syncedPosts) {
      const expected = buildCanonicalBlogUrl(conn.siteUrl, conn.blogBasePath, post.slug, conn.trailingSlash);
      const res = await this.safeFetch(expected, { method: 'GET' });
      const html = res.text ?? '';
      const canonical =
        html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i)?.[1]?.trim() ?? null;
      const metaRaw = (post.rawMeta ?? {}) as Record<string, unknown>;
      const rawCover = typeof metaRaw.coverImage === 'string' ? metaRaw.coverImage : '';
      const protectedImageLeak = rawCover.includes('/api/admin/ai/image/');

      const canonicalMismatch = Boolean(canonical && !canonical.includes(encodeURIComponent(post.slug)) && !canonical.includes(post.slug));
      const slashMismatch = Boolean(res.finalUrl && conn.trailingSlash && !new URL(res.finalUrl).pathname.endsWith('/'));

      const issues: string[] = [];
      if (!res.ok) issues.push(`HTTP ${res.status ?? 'error'} loading blog post URL`);
      if (canonicalMismatch) issues.push(`Canonical tag (${canonical}) differs from slug (${post.slug})`);
      if (slashMismatch) issues.push(`Final URL (${res.finalUrl}) omits expected trailing slash`);
      if (protectedImageLeak) issues.push(`Cover uses auth-protected /api/admin/ai/image/ URL (401 for public visitors)`);

      const isBroken = !res.ok;
      const isMismatched = isBroken || canonicalMismatch || slashMismatch || protectedImageLeak;

      checks.push({
        sourceType: 'FEED_POST',
        testedUrl: expected,
        expectedCanonical: canonical,
        httpStatus: res.status,
        finalUrl: res.finalUrl,
        isRedirected: Boolean(res.finalUrl && res.finalUrl !== expected),
        isBroken,
        isMismatched,
        issueDetail: issues.length ? issues.join('; ') : null,
      });

      await this.prisma.remoteBlogSnapshot.update({
        where: { id: post.id },
        data: {
          urlCheckOk: !isMismatched,
          urlCheckStatus: res.status,
          urlCheckError: issues.length ? issues.join('; ').slice(0, 300) : null,
          urlCheckedAt: new Date(),
        },
      });
    }

    // Store fresh check history (keep historical audit manageable by creating current run's rows)
    await this.prisma.websiteLinkCheck.createMany({
      data: checks.map((c) => ({
        companyId,
        projectId,
        connectionId: conn.id,
        ...c,
      })),
    });

    const brokenCount = checks.filter((c) => c.isBroken).length;
    const issueCount = checks.filter((c) => c.isBroken || c.isMismatched).length;

    // Optionally push summarized issues into Module 4 Health Audit so everything is evidence-linked
    if (dto.recordAuditFindings && issueCount > 0) {
      const sampleIssues = checks
        .filter((c) => c.isBroken || c.isMismatched)
        .slice(0, 6)
        .map((c) => `- ${c.testedUrl}: ${c.issueDetail ?? 'Issue detected'}`)
        .join('\n');
      await this.audits.createFinding(user, projectId, {
        dimension: AuditDimension.SEO_SEARCH,
        status: AuditFindingStatus.VERIFIED,
        score: Math.max(20, 100 - issueCount * 10),
        scoringCriteria: 'Live blog URL reachability, trailing-slash canonical alignment, and sitemap integrity',
        title: `${conn.name}: ${issueCount} /blog slug & sitemap link issue(s) found`,
        finding: sampleIssues,
        evidenceUrl: expectedBlogIndex,
        confidence: EvidenceConfidence.HIGH,
        severity: brokenCount > 0 ? AuditSeverity.HIGH : AuditSeverity.MEDIUM,
        recommendedAction: 'Fix sitemap filters, align trailingSlash & canonical URLs, and re-run Verify Links.',
      });
    }

    await this.audit.log({
      actor: user,
      action: 'WEBSITE_LINK_VERIFY',
      entityType: 'WebsiteConnection',
      entityId: conn.id,
      companyId,
      projectId,
      summary: `Verified ${checks.length} URL(s) on ${conn.name}: ${issueCount} issue(s), ${brokenCount} broken`,
    });

    return {
      totalChecked: checks.length,
      brokenCount,
      issueCount,
      checks,
    };
  }

  /**
   * Publishes or AI-generates a blog post directly to the connected website using its native CMS API contract.
   */
  async publishBlog(user: AuthUser, projectId: string, id: string, dto: PublishToWebsiteDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const conn = await this.requireScopedConnection(companyId, projectId, id);
    const preset = PLATFORM_PRESETS[conn.platformType];
    const auth = await this.resolveRemoteAuth(conn);

    if (conn.authType !== 'NONE' && conn.platformType !== WebsitePlatformType.AVORA_LIBRARY && !auth.authenticated) {
      throw new BadRequestException(
        `No authenticated session/credential for ${conn.name}. Store login credentials in this project/company Vault and link them to this connection first.`,
      );
    }

    let finalTitle = dto.title?.trim() ?? '';
    let finalSlug = dto.slug?.trim() ?? '';
    let finalExcerpt = dto.excerpt?.trim() ?? '';
    let finalContent = dto.content?.trim() ?? '';
    let finalCategory = dto.category?.trim() ?? '';
    let finalTags = dto.tags ?? [];
    let finalTakeaways = dto.takeaways ?? [];

    // Option 3: Generate via Avora AI Workspace grounded in project context + Avora Bank hygiene, then push
    if (dto.mode === 'avora_ai_then_push' || dto.mode === 'nimeth_ai_then_push') {
      const topic = dto.topic?.trim() || finalTitle;
      if (!topic) throw new BadRequestException('Topic or title is required for AI generation');
      const aiRun = await this.ai.run(user, {
        projectId,
        providerId: dto.providerId,
        model: dto.model,
        taskTitle: `Draft blog for ${conn.name}: ${topic}`,
        prompt: [
          `Write a publish-ready article for ${conn.name} (${conn.siteUrl}) on topic: "${topic}".`,
          dto.customPrompt ? `Extra instructions: ${dto.customPrompt}` : '',
          `Follow Avora Bank editorial hygiene: clean human prose, NO **bold**, NO __underline__, NO inline code backticks.`,
          `Respond strictly as JSON: {"title":"...","slug":"...","excerpt":"...","category":"...","tags":["..."],"takeaways":["..."],"content":"HTML paragraphs/h2/ul without markdown asterisks"}`,
        ]
          .filter(Boolean)
          .join('\n'),
        includeProjectKnowledge: true,
        allowFallback: true,
      });

      const parsed = this.extractAiArticleJson(aiRun.outputText, topic);
      finalTitle = stripAiMarkdownFormatting(parsed.title || topic);
      finalSlug = parsed.slug ? slugify(parsed.slug) : slugify(finalTitle);
      finalExcerpt = stripAiMarkdownFormatting(parsed.excerpt || `${finalTitle} — published from Avora Agency OS.`);
      finalContent = stripAiMarkdownFormatting(parsed.content || aiRun.outputText);
      finalCategory = finalCategory || parsed.category || 'Insights';
      finalTags = finalTags.length ? finalTags : parsed.tags;
      finalTakeaways = finalTakeaways.length ? finalTakeaways : parsed.takeaways;
    }

    // Platform native AI auto-publish
    if (dto.mode === 'platform_ai') {
      const topic = dto.topic?.trim() || finalTitle;
      if (!topic) throw new BadRequestException('Topic is required for platform AI auto-publish');
      const endpoint = `${conn.apiBaseUrl}${preset.endpoints.aiAutoPublish}`;
      const body = this.buildPlatformAiPayload(conn.platformType, { ...dto, topic });
      const res = await this.safeFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth.headers },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        throw new BadRequestException(
          `Remote AI auto-publish on ${conn.name} failed (${res.status ?? 'network'}): ${res.error ?? res.text?.slice(0, 240) ?? 'Unknown error'}`,
        );
      }
      await this.syncContent(user, projectId, id).catch(() => null);
      await this.audit.log({
        actor: user,
        action: 'WEBSITE_BLOG_AI_PUBLISH',
        entityType: 'WebsiteConnection',
        entityId: conn.id,
        companyId,
        projectId,
        summary: `Triggered platform AI blog publish on ${conn.name} for "${topic}"`,
      });
      return { ok: true, mode: dto.mode, endpoint, remoteResponse: res.json ?? res.text };
    }

    // Manual or Avora-generated push
    if (!finalTitle || !finalContent) {
      throw new BadRequestException('Both title and content are required to publish');
    }
    if (!finalSlug) finalSlug = slugify(finalTitle);

    let endpoint = `${conn.apiBaseUrl}${preset.endpoints.adminBlogCreate}`;
    let payload = this.buildManualBlogPayload(conn.platformType, {
      title: finalTitle,
      slug: finalSlug,
      excerpt: finalExcerpt || finalTitle,
      content: finalContent,
      category: finalCategory,
      tags: finalTags,
      takeaways: finalTakeaways,
      coverImage: dto.coverImage,
      authorName: dto.authorName,
      isPublished: dto.isPublished ?? true,
      isFeatured: dto.isFeatured ?? false,
    });

    let res = await this.safeFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth.headers },
      body: JSON.stringify(payload),
    });

    // If Avora Library is running in Hostinger static PHP mode, fall back cleanly to /api/blogs.php
    if (!res.ok && conn.platformType === WebsitePlatformType.AVORA_LIBRARY && preset.endpoints.phpFallback) {
      endpoint = `${conn.siteUrl}${preset.endpoints.phpFallback}`;
      payload = {
        action: 'upsert_post',
        post: payload.post,
      };
      res = await this.safeFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth.headers },
        body: JSON.stringify(payload),
      });
    }

    if (!res.ok) {
      throw new BadRequestException(
        `Publishing to ${conn.name} failed (${res.status ?? 'network'}): ${res.error ?? res.text?.slice(0, 240) ?? 'Unknown error'}`,
      );
    }

    await this.syncContent(user, projectId, id).catch(() => null);
    await this.audit.log({
      actor: user,
      action: 'WEBSITE_BLOG_PUBLISH',
      entityType: 'WebsiteConnection',
      entityId: conn.id,
      companyId,
      projectId,
      summary: `Published "${finalTitle}" to ${conn.name} (${dto.mode})`,
    });

    return { ok: true, mode: dto.mode, endpoint, slug: finalSlug, remoteResponse: res.json ?? res.text };
  }

  /** Proxies AI Book Studio generation/publish calls specifically for Avora Library (Wattpad). */
  async runBookStudio(user: AuthUser, projectId: string, id: string, dto: BookStudioActionDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const conn = await this.requireScopedConnection(companyId, projectId, id);
    if (conn.platformType !== WebsitePlatformType.AVORA_LIBRARY) {
      throw new BadRequestException('AI Book Studio is only available on Avora Library connections');
    }
    const auth = await this.resolveRemoteAuth(conn);

    const endpoint =
      dto.action === 'publish'
        ? `${conn.apiBaseUrl}/api/ai-books/drafts/${encodeURIComponent(dto.draftId ?? '')}/publish`
        : `${conn.apiBaseUrl}/api/ai-books/generate`;
    if (dto.action === 'publish' && !dto.draftId) {
      throw new BadRequestException('draftId is required to publish a book draft');
    }

    const body =
      dto.action === 'publish'
        ? {}
        : {
            action: dto.action,
            prompt: dto.prompt,
            draftId: dto.draftId,
            customTitle: dto.customTitle,
            genre: dto.genre ?? 'Fantasy',
            bookFormat: dto.bookFormat ?? 'novel',
            targetPages: dto.targetPages ?? 24,
            ageRating: dto.ageRating ?? '13+',
            startPage: dto.startPage ?? 1,
            batchSize: dto.batchSize ?? 4,
            pageNumber: dto.pageNumber ?? 1,
            instruction: dto.instruction,
          };

    const res = await this.safeFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth.headers },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new BadRequestException(
        `Avora Library Book Studio failed (${res.status ?? 'network'}): ${res.error ?? res.text?.slice(0, 240) ?? 'Unknown error'}`,
      );
    }

    await this.audit.log({
      actor: user,
      action: 'WEBSITE_BOOK_STUDIO',
      entityType: 'WebsiteConnection',
      entityId: conn.id,
      companyId,
      projectId,
      summary: `Executed Avora Library AI Book Studio action "${dto.action}"`,
    });

    return { ok: true, action: dto.action, remoteResponse: res.json ?? res.text };
  }

  // ------------------------------------------------------------------ internals

  private async requireScopedConnection(companyId: string, projectId: string, id: string) {
    const conn = await this.prisma.websiteConnection.findFirst({
      where: { id, companyId, projectId },
    });
    if (!conn) throw new NotFoundException('Website connection not found in this project');
    return conn;
  }

  private normalizeOutboundOrigin(urlStr: string): string {
    const parsed = parseSafeHttpUrl(urlStr, { allowLocalDev: true });
    return parsed.origin;
  }

  private normalizePathPrefix(pathStr: string): string {
    const cleaned = `/${pathStr.trim().replace(/^\/+|\/+$/g, '')}`;
    return cleaned === '/' ? '/blog' : cleaned;
  }

  private async safeFetch(
    urlStr: string,
    init?: RequestInit,
  ): Promise<{
    ok: boolean;
    status: number | null;
    finalUrl: string | null;
    headers: Headers | null;
    text: string | null;
    json: unknown;
    error: string | null;
  }> {
    const parsed = parseSafeHttpUrl(urlStr, { allowLocalDev: true });
    try {
      await assertSafeResolvedHost(parsed.hostname, { allowLocalDev: true });
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      return {
        ok: false,
        status: null,
        finalUrl: null,
        headers: null,
        text: null,
        json: null,
        error: `DNS lookup failed: ${(err as Error).message}`,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
      const res = await fetch(parsed.toString(), {
        ...init,
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'AvoraWebsiteConnector/1.0 (+internal-agency-os)',
          ...(init?.headers ?? {}),
        },
      });
      const contentType = res.headers.get('content-type') ?? '';
      const rawText = await res.text();
      const looksJson = contentType.includes('json') || rawText.trimStart().startsWith('{') || rawText.trimStart().startsWith('[');
      // JSON feeds often include inline base64 cover art (1-9 MB); cap text-only HTML probes at 512 KB.
      const text = rawText.slice(0, looksJson ? 16_777_216 : 524_288);
      let json: unknown = null;
      if (text && looksJson) {
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
      }
      return { ok: res.ok, status: res.status, finalUrl: res.url, headers: res.headers, text, json, error: null };
    } catch (err) {
      return {
        ok: false,
        status: null,
        finalUrl: null,
        headers: null,
        text: null,
        json: null,
        error: `Request failed: ${(err as Error).message}`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private async resolveRemoteAuth(conn: {
    companyId: string;
    projectId: string;
    apiBaseUrl: string;
    authType: string;
    loginPath: string | null;
    authCookieName: string | null;
    credentialId: string | null;
  }): Promise<{
    attempted: boolean;
    authenticated: boolean;
    headers: Record<string, string>;
    message: string;
    error?: string;
  }> {
    if (!conn.credentialId) {
      return {
        attempted: false,
        authenticated: false,
        headers: {},
        message: 'No Vault credential linked to this connection',
      };
    }

    const scoped = await this.credentials.getScopedDecryptedCredential(conn.companyId, conn.projectId, conn.credentialId);
    const parsed = parseCredentialLoginPayload(scoped.accountIdentifier, scoped.plaintextSecret);

    if (conn.authType === 'API_KEY') {
      return {
        attempted: true,
        authenticated: Boolean(parsed.token),
        headers: parsed.token ? { 'x-api-key': parsed.token, Authorization: `Bearer ${parsed.token}` } : {},
        message: parsed.token ? 'Using scoped API key from Vault' : 'Empty token',
      };
    }

    if (conn.authType === 'BEARER_JWT') {
      if (parsed.email && parsed.password && conn.loginPath) {
        const loginRes = await this.safeFetch(`${conn.apiBaseUrl}${conn.loginPath}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: parsed.email, password: parsed.password }),
        });
        const body = (loginRes.json ?? {}) as Record<string, unknown>;
        const jwt =
          (typeof body.token === 'string' && body.token) ||
          (typeof body.accessToken === 'string' && body.accessToken) ||
          (typeof (body.data as Record<string, unknown> | undefined)?.token === 'string' &&
            ((body.data as Record<string, unknown>).token as string)) ||
          '';
        if (loginRes.ok && jwt) {
          return { attempted: true, authenticated: true, headers: { Authorization: `Bearer ${jwt}` }, message: 'Authenticated via JWT login' };
        }
        return {
          attempted: true,
          authenticated: false,
          headers: {},
          message: `JWT login failed (${loginRes.status ?? 'network'})`,
          error: this.crypto.scrub(loginRes.error ?? 'Remote JWT authentication failed', [scoped.plaintextSecret]),
        };
      }
      if (parsed.token) {
        return { attempted: true, authenticated: true, headers: { Authorization: `Bearer ${parsed.token}` }, message: 'Using stored Bearer JWT' };
      }
    }

    if (conn.authType === 'COOKIE_LOGIN') {
      if (parsed.email && parsed.password && conn.loginPath) {
        const loginRes = await this.safeFetch(`${conn.apiBaseUrl}${conn.loginPath}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: parsed.email, password: parsed.password }),
        });
        const cookieStr = loginRes.headers ? extractSetCookieHeader(loginRes.headers) : null;
        if (loginRes.ok && cookieStr) {
          return { attempted: true, authenticated: true, headers: { Cookie: cookieStr }, message: 'Authenticated via session cookie' };
        }
        return {
          attempted: true,
          authenticated: false,
          headers: {},
          message: `Cookie login failed (${loginRes.status ?? 'network'})`,
          error: this.crypto.scrub(loginRes.error ?? 'Remote cookie login failed', [scoped.plaintextSecret]),
        };
      }
      if (parsed.token) {
        const cookiePair = parsed.token.includes('=')
          ? parsed.token
          : `${conn.authCookieName ?? 'session'}=${parsed.token}`;
        return { attempted: true, authenticated: true, headers: { Cookie: cookiePair }, message: 'Using stored session cookie' };
      }
    }

    return { attempted: false, authenticated: false, headers: {}, message: 'No auth headers configured' };
  }

  private normalizeBlogList(
    conn: { siteUrl: string; blogBasePath: string; trailingSlash: boolean },
    payload: unknown,
    sourceKind: 'BLOG' | 'AI_DRAFT',
  ): NormalizedRemotePost[] {
    const obj = (payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}) as Record<string, unknown>;
    const rawArray = Array.isArray(payload)
      ? payload
      : Array.isArray(obj.blogs)
        ? obj.blogs
        : Array.isArray(obj.blogPosts)
          ? obj.blogPosts
          : Array.isArray(obj.data)
            ? obj.data
            : [];

    const out: NormalizedRemotePost[] = [];
    for (const item of rawArray) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const title = typeof r.title === 'string' ? r.title.trim() : '';
      const slug = typeof r.slug === 'string' ? r.slug.trim() : slugify(title);
      if (!title || !slug) continue;

      const coverImage =
        (typeof r.coverImage === 'string' && r.coverImage) ||
        (typeof r.image === 'string' && r.image) ||
        (typeof r.bannerSvgUrl === 'string' && r.bannerSvgUrl) ||
        '';
      const isPublished =
        typeof r.isPublished === 'boolean'
          ? r.isPublished
          : typeof r.published === 'boolean'
            ? r.published
            : r.status !== 'draft';
      const pubRaw = r.publishedAt ?? r.createdAt;
      const pubDate = typeof pubRaw === 'string' && !Number.isNaN(new Date(pubRaw).getTime()) ? new Date(pubRaw) : null;

      out.push({
        remoteId: typeof r.id === 'string' ? r.id.slice(0, 160) : null,
        sourceKind,
        slug: slug.slice(0, 180),
        title: title.slice(0, 300),
        category: typeof r.category === 'string' ? r.category.slice(0, 100) : null,
        excerpt:
          (typeof r.excerpt === 'string' && r.excerpt) ||
          (typeof r.summary === 'string' && r.summary) ||
          null,
        publicUrl: buildCanonicalBlogUrl(conn.siteUrl, conn.blogBasePath, slug, conn.trailingSlash).slice(0, 600),
        isPublished,
        isFeatured: Boolean(r.isFeatured ?? r.featured),
        hasCoverImage: Boolean(coverImage),
        publishedAt: pubDate,
        rawMeta: {
          coverImage: coverImage
            ? coverImage.startsWith('data:') && coverImage.length > 256
              ? '[inline-data-uri]'
              : coverImage.slice(0, 500)
            : null,
          readTime: r.readTime ?? null,
          authorName: r.authorName ?? r.author ?? null,
        },
      });
    }
    return out;
  }

  /** Fallback for Hostinger Static + PHP deployments (e.g. Avora Library /story/1..16 & /blog/* in sitemap.xml). */
  private async syncAvoraLibraryFromSitemap(conn: {
    siteUrl: string;
    blogBasePath: string;
    trailingSlash: boolean;
  }): Promise<NormalizedRemotePost[]> {
    const res = await this.safeFetch(`${conn.siteUrl}/sitemap.xml`, { method: 'GET' });
    if (!res.ok || !res.text) return [];
    const locs = [...res.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].trim());
    const out: NormalizedRemotePost[] = [];
    for (const loc of locs) {
      let pathname = '';
      try {
        pathname = new URL(loc).pathname;
      } catch {
        continue;
      }
      if (pathname.startsWith('/blog/') && pathname.length > 6) {
        const slug = decodeURIComponent(pathname.slice('/blog/'.length).replace(/\/+$/, ''));
        if (!slug) continue;
        out.push({
          remoteId: null,
          sourceKind: 'BLOG',
          slug: slug.slice(0, 180),
          title: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 300),
          category: 'Editorial',
          excerpt: 'Synced from static sitemap route.',
          publicUrl: loc.slice(0, 600),
          isPublished: true,
          isFeatured: false,
          hasCoverImage: false,
          publishedAt: null,
          rawMeta: { source: 'sitemap-static-fallback' },
        });
      } else if (pathname.startsWith('/story/') && pathname.length > 7) {
        const slug = decodeURIComponent(pathname.slice('/story/'.length).replace(/\/+$/, ''));
        if (!slug) continue;
        out.push({
          remoteId: slug.slice(0, 160),
          sourceKind: 'STORY',
          slug: slug.slice(0, 180),
          title: `Serialized Story #${slug}`,
          category: 'Serialized Story',
          excerpt: 'Static catalog story indexed in sitemap.xml.',
          publicUrl: loc.slice(0, 600),
          isPublished: true,
          isFeatured: false,
          hasCoverImage: false,
          publishedAt: null,
          rawMeta: { source: 'sitemap-static-fallback' },
        });
      }
    }
    return out;
  }

  private normalizeStoryList(conn: { siteUrl: string }, payload: unknown): NormalizedRemotePost[] {
    const obj = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
    const rawArray = Array.isArray(obj.stories) ? obj.stories : [];
    const out: NormalizedRemotePost[] = [];
    for (const item of rawArray) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      const title = typeof s.title === 'string' ? s.title.trim() : '';
      const slug = typeof s.slug === 'string' ? s.slug.trim() : slugify(title);
      if (!title || !slug) continue;
      out.push({
        remoteId: typeof s.id === 'string' ? s.id.slice(0, 160) : null,
        sourceKind: 'STORY',
        slug: slug.slice(0, 180),
        title: title.slice(0, 300),
        category: typeof s.genre === 'string' ? s.genre.slice(0, 100) : 'Story',
        excerpt: typeof s.synopsis === 'string' ? s.synopsis : typeof s.description === 'string' ? s.description : null,
        publicUrl: `${conn.siteUrl}/story/${encodeURIComponent(slug)}`.slice(0, 600),
        isPublished: true,
        isFeatured: false,
        hasCoverImage: Boolean(s.coverImage ?? s.cover),
        publishedAt: null,
        rawMeta: { ageRating: s.ageRating ?? null, type: s.type ?? null },
      });
    }
    return out;
  }

  private buildManualBlogPayload(
    platformType: WebsitePlatformType,
    input: {
      title: string;
      slug: string;
      excerpt: string;
      content: string;
      category: string;
      tags: string[];
      takeaways: string[];
      coverImage?: string;
      authorName?: string;
      isPublished: boolean;
      isFeatured: boolean;
    },
  ): Record<string, unknown> {
    switch (platformType) {
      case WebsitePlatformType.AVORA_BANK:
        return {
          title: input.title,
          slug: input.slug,
          summary: input.excerpt,
          excerpt: input.excerpt,
          content: input.content,
          category: input.category || 'Market Research',
          tags: input.tags,
          keyTakeaways: input.takeaways,
          coverImage: input.coverImage,
          authorName: input.authorName || 'Avora Bank Research Team',
          isPublished: input.isPublished,
          isFeatured: input.isFeatured,
        };
      case WebsitePlatformType.AVORA_INNOVATIONS:
        return {
          title: input.title,
          slug: input.slug,
          excerpt: input.excerpt,
          content: input.content,
          category: input.category || 'Technology',
          tags: input.tags,
          keyTakeaways: input.takeaways,
          coverImage: input.coverImage,
          authorName: input.authorName,
          isPublished: input.isPublished,
          isFeatured: input.isFeatured,
        };
      case WebsitePlatformType.DITYA_GROUP:
        return {
          title: input.title,
          slug: input.slug,
          excerpt: input.excerpt,
          content: input.content,
          category: input.category || 'Business & Wealth',
          image: input.coverImage,
          takeaways: input.takeaways,
          authorName: input.authorName,
          published: input.isPublished,
          featured: input.isFeatured,
          autoDedupeSlug: true,
        };
      case WebsitePlatformType.GBN_CIRCLE:
        return {
          title: input.title,
          slug: input.slug,
          excerpt: input.excerpt,
          content: input.content,
          category: input.category || 'Networking & Trust',
          tags: input.tags,
          takeaways: input.takeaways,
          image: input.coverImage,
          authorName: input.authorName,
          published: input.isPublished,
          featured: input.isFeatured,
        };
      case WebsitePlatformType.AVORA_LIBRARY:
        return {
          post: {
            title: input.title,
            slug: input.slug,
            excerpt: input.excerpt,
            content: input.content,
            category: input.category || 'Editorial',
            tags: input.tags,
            takeaways: input.takeaways,
            coverImage: input.coverImage,
            author: input.authorName,
            status: input.isPublished ? 'published' : 'draft',
            featured: input.isFeatured,
          },
        };
      default:
        return { ...input };
    }
  }

  private buildPlatformAiPayload(platformType: WebsitePlatformType, dto: PublishToWebsiteDto): Record<string, unknown> {
    const topic = dto.topic ?? '';
    switch (platformType) {
      case WebsitePlatformType.AVORA_BANK:
        return {
          topic,
          customPrompt: dto.customPrompt,
          categoryOverride: dto.category,
          includeMeme: true,
          autoTrackNews: true,
        };
      case WebsitePlatformType.AVORA_INNOVATIONS:
        return {
          mode: 'full',
          topic,
          instructions: dto.customPrompt,
          category: dto.category,
          publishImmediately: dto.isPublished ?? true,
          isFeatured: dto.isFeatured ?? false,
        };
      case WebsitePlatformType.DITYA_GROUP:
        return {
          topic,
          instructions: dto.customPrompt,
          category: dto.category,
          mode: dto.isPublished === false ? 'draft' : 'publish',
        };
      case WebsitePlatformType.GBN_CIRCLE:
        return {
          topic,
          instructions: dto.customPrompt,
          category: dto.category || 'Auto',
          publishNow: dto.isPublished ?? true,
          featured: dto.isFeatured ?? false,
        };
      case WebsitePlatformType.AVORA_LIBRARY:
        return {
          topic,
          instructions: dto.customPrompt,
          category: dto.category || 'Editorial',
          status: dto.isPublished === false ? 'draft' : 'published',
          featured: dto.isFeatured ?? false,
          autoTrackNews: true,
        };
      default:
        return { topic, instructions: dto.customPrompt, category: dto.category };
    }
  }

  private extractAiArticleJson(raw: string, fallbackTitle: string) {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const obj = JSON.parse(match[0]) as Record<string, unknown>;
        return {
          title: typeof obj.title === 'string' ? obj.title : fallbackTitle,
          slug: typeof obj.slug === 'string' ? obj.slug : '',
          excerpt: typeof obj.excerpt === 'string' ? obj.excerpt : '',
          content: typeof obj.content === 'string' ? obj.content : raw,
          category: typeof obj.category === 'string' ? obj.category : '',
          tags: Array.isArray(obj.tags) ? obj.tags.map(String) : [],
          takeaways: Array.isArray(obj.takeaways) ? obj.takeaways.map(String) : [],
        };
      } catch {
        // fall through
      }
    }
    return { title: fallbackTitle, slug: '', excerpt: '', content: raw, category: '', tags: [], takeaways: [] };
  }
}
