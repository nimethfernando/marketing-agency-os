import dns from 'node:dns/promises';
import net from 'node:net';
import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Put } from '@nestjs/common';
import { AuditDimension, AuditFindingStatus, EvidenceConfidence, Prisma } from '@prisma/client';
import { AccessService, atLeast } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, CurrentUser } from '../common/decorators';
import { compact, diffChanges, toDate } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_DIMENSION_META,
  CreateAuditFindingDto,
  UpdateAuditFindingDto,
  UpdatePresenceAuditDto,
  CheckPublicUrlDto,
} from './audits.dto';

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    return low === '::1' || low === '::' || low.startsWith('fe80:') || low.startsWith('fc') || low.startsWith('fd');
  }
  return true;
}

@Injectable()
export class AuditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async overview(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const companyId = access.project.companyId;
    const [summary, findings] = await Promise.all([
      this.prisma.presenceAudit.findUnique({ where: { projectId } }),
      this.prisma.presenceAuditFinding.findMany({
        where: { projectId, companyId },
        orderBy: [{ dimension: 'asc' }, { updatedAt: 'desc' }],
      }),
    ]);

    const { overallScore, dimensions } = this.computeDimensionStats(findings);
    const missingOrUnverified = findings.filter((f) => f.status !== AuditFindingStatus.VERIFIED).length;
    const unscoredDimensions = dimensions.filter((d) => d.score === null).length;

    return {
      audit: summary ?? {
        id: null,
        companyId,
        projectId,
        overallSummary: null,
        scoringNotes: null,
        overallScore,
        dimensionScores: null,
        checkedAt: null,
      },
      overallScore,
      missingOrUnverifiedCount: missingOrUnverified,
      unscoredDimensionsCount: unscoredDimensions,
      dimensions,
      findings,
      canEdit: atLeast(access.level, 'EDIT'),
    };
  }

  async updateSummary(user: AuthUser, projectId: string, dto: UpdatePresenceAuditDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const findings = await this.prisma.presenceAuditFinding.findMany({ where: { projectId, companyId } });
    const { overallScore, dimensionScoreMap } = this.computeDimensionStats(findings);

    const updated = await this.prisma.presenceAudit.upsert({
      where: { projectId },
      create: {
        companyId,
        projectId,
        overallSummary: dto.overallSummary?.trim() || null,
        scoringNotes: dto.scoringNotes?.trim() || null,
        overallScore,
        dimensionScores: dimensionScoreMap as Prisma.InputJsonValue,
        checkedAt: toDate(dto.checkedAt) ?? new Date(),
        updatedById: user.id,
      },
      update: compact({
        overallSummary: dto.overallSummary === undefined ? undefined : dto.overallSummary?.trim() || null,
        scoringNotes: dto.scoringNotes === undefined ? undefined : dto.scoringNotes?.trim() || null,
        overallScore,
        dimensionScores: dimensionScoreMap as Prisma.InputJsonValue,
        checkedAt: toDate(dto.checkedAt),
        updatedById: user.id,
      }),
    });

    await this.audit.log({
      actor: user,
      action: 'UPDATE',
      entityType: 'PresenceAudit',
      entityId: updated.id,
      companyId,
      projectId,
      summary: `Updated online presence audit summary${overallScore !== null ? ` (overall score ${overallScore}/100)` : ''}`,
    });
    return updated;
  }

  async createFinding(user: AuthUser, projectId: string, dto: CreateAuditFindingDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const status = dto.status ?? AuditFindingStatus.VERIFIED;
    // Never allow guessing a numeric score when evidence is missing, inaccessible, or unverifiable.
    const score = status === AuditFindingStatus.VERIFIED ? (dto.score ?? null) : null;
    const confidence =
      status === AuditFindingStatus.VERIFIED
        ? (dto.confidence ?? EvidenceConfidence.MEDIUM)
        : EvidenceConfidence.UNVERIFIED;

    const finding = await this.prisma.presenceAuditFinding.create({
      data: {
        companyId,
        projectId,
        dimension: dto.dimension,
        status,
        score,
        scoringCriteria: dto.scoringCriteria?.trim() || null,
        title: dto.title.trim(),
        finding: dto.finding.trim(),
        evidenceUrl: dto.evidenceUrl?.trim() || null,
        checkedAt: toDate(dto.checkedAt) ?? new Date(),
        confidence,
        severity: dto.severity,
        recommendedAction: dto.recommendedAction?.trim() || null,
        createdById: user.id,
      },
    });

    await this.syncAuditRollup(companyId, projectId, user.id);
    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'PresenceAuditFinding',
      entityId: finding.id,
      companyId,
      projectId,
      summary: `Added ${finding.dimension} audit finding (${finding.status}): "${finding.title}"`,
    });
    return finding;
  }

  async updateFinding(user: AuthUser, projectId: string, findingId: string, dto: UpdateAuditFindingDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.presenceAuditFinding.findFirst({ where: { id: findingId, projectId, companyId } });
    if (!before) throw new NotFoundException('Audit finding not found');

    const nextStatus = dto.status ?? before.status;
    const score = nextStatus === AuditFindingStatus.VERIFIED ? dto.score : null;

    const data = compact({
      dimension: dto.dimension,
      status: dto.status,
      score,
      scoringCriteria: dto.scoringCriteria === undefined ? undefined : dto.scoringCriteria?.trim() || null,
      title: dto.title?.trim(),
      finding: dto.finding?.trim(),
      evidenceUrl: dto.evidenceUrl === undefined ? undefined : dto.evidenceUrl?.trim() || null,
      checkedAt: toDate(dto.checkedAt),
      confidence:
        nextStatus !== AuditFindingStatus.VERIFIED ? EvidenceConfidence.UNVERIFIED : dto.confidence,
      severity: dto.severity,
      recommendedAction: dto.recommendedAction === undefined ? undefined : dto.recommendedAction?.trim() || null,
    });

    const after = await this.prisma.presenceAuditFinding.update({ where: { id: before.id }, data });
    await this.syncAuditRollup(companyId, projectId, user.id);
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'PresenceAuditFinding',
        entityId: findingId,
        companyId,
        projectId,
        summary: `Updated audit finding "${after.title}"`,
        changes,
      });
    }
    return after;
  }

  async removeFinding(user: AuthUser, projectId: string, findingId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const finding = await this.prisma.presenceAuditFinding.findFirst({ where: { id: findingId, projectId, companyId } });
    if (!finding) throw new NotFoundException('Audit finding not found');

    await this.prisma.presenceAuditFinding.delete({ where: { id: finding.id } });
    await this.syncAuditRollup(companyId, projectId, user.id);
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'PresenceAuditFinding',
      entityId: findingId,
      companyId,
      projectId,
      summary: `Deleted audit finding "${finding.title}"`,
    });
    return { ok: true };
  }

  /** Checks a publicly reachable URL (with SSRF guards) and extracts basic page metadata without guessing. */
  async checkPublicUrl(user: AuthUser, projectId: string, urlStr: string) {
    await this.access.requireProject(user, projectId, 'EDIT');
    let parsed: URL;
    try {
      parsed = new URL(urlStr);
    } catch {
      throw new BadRequestException('Invalid URL');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new BadRequestException('Only http(s) URLs are supported');
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.local') || (net.isIP(host) && isPrivateIp(host))) {
      throw new BadRequestException('Private or local network URLs cannot be checked');
    }

    try {
      const records = await dns.lookup(host, { all: true });
      if (!records.length || records.some((r) => isPrivateIp(r.address))) {
        throw new BadRequestException('Target host resolves to a restricted network address');
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      return {
        reachable: false,
        status: AuditFindingStatus.INACCESSIBLE,
        checkedAt: new Date().toISOString(),
        error: `DNS lookup failed: ${(err as Error).message}`,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const t0 = Date.now();
    try {
      const res = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'NimethAuditCheck/1.0 (+internal-agency-os)' },
      });
      const responseTimeMs = Date.now() - t0;
      const html = (await res.text()).slice(0, 262_144);
      const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim() ?? null;
      const metaDescription =
        html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1]?.trim() ??
        html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i)?.[1]?.trim() ??
        null;
      const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() ?? null;
      const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i)?.[1]?.trim() ?? null;

      return {
        reachable: res.ok,
        status: res.ok ? AuditFindingStatus.VERIFIED : AuditFindingStatus.INACCESSIBLE,
        httpStatus: res.status,
        finalUrl: res.url,
        responseTimeMs,
        checkedAt: new Date().toISOString(),
        title,
        metaDescription,
        h1,
        canonical,
      };
    } catch (err) {
      return {
        reachable: false,
        status: AuditFindingStatus.INACCESSIBLE,
        checkedAt: new Date().toISOString(),
        error: `Fetch failed: ${(err as Error).message}`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private computeDimensionStats(
    findings: { dimension: AuditDimension; status: AuditFindingStatus; score: number | null }[],
  ) {
    const dimensionScoreMap: Partial<Record<AuditDimension, number | null>> = {};
    const dimensions = (Object.keys(AUDIT_DIMENSION_META) as AuditDimension[]).map((dim) => {
      const list = findings.filter((f) => f.dimension === dim);
      const scored = list.filter((f) => f.status === AuditFindingStatus.VERIFIED && f.score !== null);
      const score = scored.length
        ? Math.round(scored.reduce((acc, f) => acc + (f.score ?? 0), 0) / scored.length)
        : null;
      const unavailableCount = list.filter((f) => f.status !== AuditFindingStatus.VERIFIED).length;
      dimensionScoreMap[dim] = score;
      return {
        key: dim,
        ...AUDIT_DIMENSION_META[dim],
        score,
        findingCount: list.length,
        verifiedCount: list.length - unavailableCount,
        unavailableCount,
      };
    });

    const validScores = dimensions.map((d) => d.score).filter((s): s is number => s !== null);
    const overallScore = validScores.length
      ? Math.round(validScores.reduce((acc, s) => acc + s, 0) / validScores.length)
      : null;

    return { overallScore, dimensions, dimensionScoreMap };
  }

  private async syncAuditRollup(companyId: string, projectId: string, actorId: string) {
    const findings = await this.prisma.presenceAuditFinding.findMany({ where: { projectId, companyId } });
    const { overallScore, dimensionScoreMap } = this.computeDimensionStats(findings);
    await this.prisma.presenceAudit.upsert({
      where: { projectId },
      create: {
        companyId,
        projectId,
        overallScore,
        dimensionScores: dimensionScoreMap as Prisma.InputJsonValue,
        checkedAt: new Date(),
        updatedById: actorId,
      },
      update: {
        overallScore,
        dimensionScores: dimensionScoreMap as Prisma.InputJsonValue,
        checkedAt: new Date(),
        updatedById: actorId,
      },
    });
  }
}

@Controller('projects/:projectId/audit')
export class AuditsController {
  constructor(private readonly audits: AuditsService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.audits.overview(user, projectId);
  }

  @Put()
  updateSummary(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: UpdatePresenceAuditDto,
  ) {
    return this.audits.updateSummary(user, projectId, dto);
  }

  @Post('findings')
  createFinding(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateAuditFindingDto,
  ) {
    return this.audits.createFinding(user, projectId, dto);
  }

  @Patch('findings/:findingId')
  updateFinding(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('findingId') findingId: string,
    @Body() dto: UpdateAuditFindingDto,
  ) {
    return this.audits.updateFinding(user, projectId, findingId, dto);
  }

  @Delete('findings/:findingId')
  removeFinding(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('findingId') findingId: string,
  ) {
    return this.audits.removeFinding(user, projectId, findingId);
  }

  @Post('check-url')
  checkUrl(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CheckPublicUrlDto,
  ) {
    return this.audits.checkPublicUrl(user, projectId, dto.url);
  }
}

@Module({ controllers: [AuditsController], providers: [AuditsService] })
export class AuditsModule {}
