import { Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Put } from '@nestjs/common';
import { StrategyPillar } from '@prisma/client';
import { AccessService, atLeast } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, CurrentUser } from '../common/decorators';
import { toJson } from '../common/json';
import { compact, diffChanges } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateStrategyRecommendationDto,
  STRATEGY_PILLAR_META,
  UpdateStrategyRecommendationDto,
  UpdateStrategyWorkspaceDto,
} from './strategy.dto';

@Injectable()
export class StrategyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async overview(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const companyId = access.project.companyId;
    const [workspace, recommendations] = await Promise.all([
      this.prisma.strategyWorkspace.findUnique({ where: { projectId } }),
      this.prisma.strategyRecommendation.findMany({
        where: { projectId, companyId },
        orderBy: [{ pillar: 'asc' }, { priority: 'desc' }, { updatedAt: 'desc' }],
      }),
    ]);

    const pillars = (Object.keys(STRATEGY_PILLAR_META) as StrategyPillar[]).map((pillar) => ({
      key: pillar,
      ...STRATEGY_PILLAR_META[pillar],
      count: recommendations.filter((r) => r.pillar === pillar).length,
    }));

    return {
      workspace: workspace ?? {
        id: null,
        companyId,
        projectId,
        positioningStatement: null,
        valueProposition: null,
        messagingHierarchy: {},
        offerPackaging: {},
        customerJourney: {},
        gtmApproach: null,
        swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] },
        funnelAnalysis: { stages: [] },
        competitorMapping: { entries: [] },
      },
      pillars,
      recommendations,
      canEdit: atLeast(access.level, 'EDIT'),
    };
  }

  async updateWorkspace(user: AuthUser, projectId: string, dto: UpdateStrategyWorkspaceDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;

    const updated = await this.prisma.strategyWorkspace.upsert({
      where: { projectId },
      create: {
        companyId,
        projectId,
        positioningStatement: dto.positioningStatement?.trim() || null,
        valueProposition: dto.valueProposition?.trim() || null,
        messagingHierarchy: toJson(dto.messagingHierarchy),
        offerPackaging: toJson(dto.offerPackaging),
        customerJourney: toJson(dto.customerJourney),
        gtmApproach: dto.gtmApproach?.trim() || null,
        swot: toJson(dto.swot),
        funnelAnalysis: toJson(dto.funnelAnalysis),
        competitorMapping: toJson(dto.competitorMapping),
        updatedById: user.id,
      },
      update: compact({
        positioningStatement:
          dto.positioningStatement === undefined ? undefined : dto.positioningStatement?.trim() || null,
        valueProposition: dto.valueProposition === undefined ? undefined : dto.valueProposition?.trim() || null,
        messagingHierarchy: toJson(dto.messagingHierarchy),
        offerPackaging: toJson(dto.offerPackaging),
        customerJourney: toJson(dto.customerJourney),
        gtmApproach: dto.gtmApproach === undefined ? undefined : dto.gtmApproach?.trim() || null,
        swot: toJson(dto.swot),
        funnelAnalysis: toJson(dto.funnelAnalysis),
        competitorMapping: toJson(dto.competitorMapping),
        updatedById: user.id,
      }),
    });

    await this.audit.log({
      actor: user,
      action: 'UPDATE',
      entityType: 'StrategyWorkspace',
      entityId: updated.id,
      companyId,
      projectId,
      summary: 'Updated project strategy & product framing',
    });
    return updated;
  }

  async createRecommendation(user: AuthUser, projectId: string, dto: CreateStrategyRecommendationDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;

    const rec = await this.prisma.strategyRecommendation.create({
      data: {
        companyId,
        projectId,
        pillar: dto.pillar,
        title: dto.title.trim(),
        recommendation: dto.recommendation.trim(),
        whyRecommended: dto.whyRecommended.trim(),
        supportingEvidence: dto.supportingEvidence?.trim() || null,
        assumptionsRemaining: dto.assumptionsRemaining?.trim() || null,
        successMeasures: dto.successMeasures?.trim() || null,
        priority: dto.priority,
        status: dto.status,
        createdById: user.id,
      },
    });

    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'StrategyRecommendation',
      entityId: rec.id,
      companyId,
      projectId,
      summary: `Added strategy recommendation "${rec.title}" (${rec.pillar})`,
    });
    return rec;
  }

  async updateRecommendation(
    user: AuthUser,
    projectId: string,
    itemId: string,
    dto: UpdateStrategyRecommendationDto,
  ) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.strategyRecommendation.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!before) throw new NotFoundException('Strategy recommendation not found');

    const data = compact({
      pillar: dto.pillar,
      title: dto.title?.trim(),
      recommendation: dto.recommendation?.trim(),
      whyRecommended: dto.whyRecommended?.trim(),
      supportingEvidence: dto.supportingEvidence === undefined ? undefined : dto.supportingEvidence?.trim() || null,
      assumptionsRemaining:
        dto.assumptionsRemaining === undefined ? undefined : dto.assumptionsRemaining?.trim() || null,
      successMeasures: dto.successMeasures === undefined ? undefined : dto.successMeasures?.trim() || null,
      priority: dto.priority,
      status: dto.status,
    });

    const after = await this.prisma.strategyRecommendation.update({ where: { id: before.id }, data });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'StrategyRecommendation',
        entityId: itemId,
        companyId,
        projectId,
        summary: `Updated strategy recommendation "${after.title}"`,
        changes,
      });
    }
    return after;
  }

  async removeRecommendation(user: AuthUser, projectId: string, itemId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const item = await this.prisma.strategyRecommendation.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!item) throw new NotFoundException('Strategy recommendation not found');

    await this.prisma.strategyRecommendation.delete({ where: { id: item.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'StrategyRecommendation',
      entityId: itemId,
      companyId,
      projectId,
      summary: `Deleted strategy recommendation "${item.title}"`,
    });
    return { ok: true };
  }
}

@Controller('projects/:projectId/strategy')
export class StrategyController {
  constructor(private readonly strategy: StrategyService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.strategy.overview(user, projectId);
  }

  @Put()
  updateWorkspace(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: UpdateStrategyWorkspaceDto,
  ) {
    return this.strategy.updateWorkspace(user, projectId, dto);
  }

  @Post('recommendations')
  createRecommendation(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateStrategyRecommendationDto,
  ) {
    return this.strategy.createRecommendation(user, projectId, dto);
  }

  @Patch('recommendations/:itemId')
  updateRecommendation(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateStrategyRecommendationDto,
  ) {
    return this.strategy.updateRecommendation(user, projectId, itemId, dto);
  }

  @Delete('recommendations/:itemId')
  removeRecommendation(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.strategy.removeRecommendation(user, projectId, itemId);
  }
}

@Module({ controllers: [StrategyController], providers: [StrategyService] })
export class StrategyModule {}
