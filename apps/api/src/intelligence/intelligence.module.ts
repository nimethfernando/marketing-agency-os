import { Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Put } from '@nestjs/common';
import { EvidenceConfidence, IntelligenceArea, Prisma, Sector } from '@prisma/client';
import { AccessService, atLeast } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, CurrentUser } from '../common/decorators';
import { cleanList, toJson } from '../common/json';
import { compact, diffChanges, toDate } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateIntelligenceItemDto,
  INTELLIGENCE_AREA_META,
  sectorIntelligencePromptsFor,
  UpdateIntelligenceAssessmentDto,
  UpdateIntelligenceItemDto,
} from './intelligence.dto';

@Injectable()
export class IntelligenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async overview(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const companyId = access.project.companyId;
    const [assessment, items] = await Promise.all([
      this.prisma.intelligenceAssessment.findUnique({ where: { projectId } }),
      this.prisma.intelligenceItem.findMany({
        where: { projectId, companyId },
        orderBy: [{ area: 'asc' }, { updatedAt: 'desc' }],
      }),
    ]);

    const areas = (Object.keys(INTELLIGENCE_AREA_META) as IntelligenceArea[]).map((area) => {
      const areaItems = items.filter((i) => i.area === area);
      return {
        key: area,
        ...INTELLIGENCE_AREA_META[area],
        itemCount: areaItems.length,
        uncertainCount: areaItems.filter((i) => i.isUncertain || i.confidence === EvidenceConfidence.UNVERIFIED).length,
      };
    });

    const isCrypto = access.project.sector === Sector.CRYPTO_BLOCKCHAIN;
    return {
      assessment: assessment ?? {
        id: null,
        companyId,
        projectId,
        executiveSummary: null,
        sectorFocusAnswers: {},
        nonAdvisoryConfirmed: false,
      },
      sector: access.project.sector,
      isCrypto,
      cryptoNotice: isCrypto
        ? 'Crypto/blockchain safeguard: Label uncertain or unverified public claims explicitly and do not present marketing analysis as investment, legal, or financial advice.'
        : null,
      sectorPrompts: sectorIntelligencePromptsFor(access.project.sector),
      areas,
      items,
      canEdit: atLeast(access.level, 'EDIT'),
    };
  }

  async updateAssessment(user: AuthUser, projectId: string, dto: UpdateIntelligenceAssessmentDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;

    const cleanFocus: Record<string, string> = {};
    if (dto.sectorFocusAnswers) {
      const allowed = new Set(sectorIntelligencePromptsFor(access.project.sector).map((p) => p.key));
      for (const [k, v] of Object.entries(dto.sectorFocusAnswers)) {
        if (allowed.has(k) && typeof v === 'string' && v.trim()) {
          cleanFocus[k] = v.trim().slice(0, 10000);
        }
      }
    }

    const updated = await this.prisma.intelligenceAssessment.upsert({
      where: { projectId },
      create: {
        companyId,
        projectId,
        executiveSummary: dto.executiveSummary?.trim() || null,
        sectorFocusAnswers: Object.keys(cleanFocus).length ? (cleanFocus as Prisma.InputJsonValue) : Prisma.JsonNull,
        nonAdvisoryConfirmed: dto.nonAdvisoryConfirmed ?? false,
        updatedById: user.id,
      },
      update: compact({
        executiveSummary: dto.executiveSummary === undefined ? undefined : dto.executiveSummary?.trim() || null,
        sectorFocusAnswers:
          dto.sectorFocusAnswers === undefined
            ? undefined
            : Object.keys(cleanFocus).length
              ? (cleanFocus as Prisma.InputJsonValue)
              : Prisma.JsonNull,
        nonAdvisoryConfirmed: dto.nonAdvisoryConfirmed,
        updatedById: user.id,
      }),
    });

    await this.audit.log({
      actor: user,
      action: 'UPDATE',
      entityType: 'IntelligenceAssessment',
      entityId: updated.id,
      companyId,
      projectId,
      summary: 'Updated 360° market & product intelligence assessment',
    });
    return updated;
  }

  async createItem(user: AuthUser, projectId: string, dto: CreateIntelligenceItemDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const confidence = dto.confidence ?? EvidenceConfidence.MEDIUM;
    const isUncertain =
      dto.isUncertain ?? (confidence === EvidenceConfidence.UNVERIFIED || confidence === EvidenceConfidence.LOW);

    const item = await this.prisma.intelligenceItem.create({
      data: {
        companyId,
        projectId,
        area: dto.area,
        title: dto.title.trim(),
        summary: dto.summary.trim(),
        keyFindings: toJson(cleanList(dto.keyFindings)),
        opportunities: toJson(cleanList(dto.opportunities)),
        risks: toJson(cleanList(dto.risks)),
        sourceType: dto.sourceType,
        sourceLabel: dto.sourceLabel?.trim() || null,
        sourceUrl: dto.sourceUrl?.trim() || null,
        checkedAt: toDate(dto.checkedAt) ?? null,
        confidence,
        isUncertain,
        createdById: user.id,
      },
    });

    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'IntelligenceItem',
      entityId: item.id,
      companyId,
      projectId,
      summary: `Added ${item.area} intelligence: "${item.title}"`,
    });
    return item;
  }

  async updateItem(user: AuthUser, projectId: string, itemId: string, dto: UpdateIntelligenceItemDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.intelligenceItem.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!before) throw new NotFoundException('Intelligence item not found');

    const data = compact({
      area: dto.area,
      title: dto.title?.trim(),
      summary: dto.summary?.trim(),
      keyFindings: toJson(cleanList(dto.keyFindings)),
      opportunities: toJson(cleanList(dto.opportunities)),
      risks: toJson(cleanList(dto.risks)),
      sourceType: dto.sourceType,
      sourceLabel: dto.sourceLabel === undefined ? undefined : dto.sourceLabel?.trim() || null,
      sourceUrl: dto.sourceUrl === undefined ? undefined : dto.sourceUrl?.trim() || null,
      checkedAt: toDate(dto.checkedAt),
      confidence: dto.confidence,
      isUncertain: dto.isUncertain,
    });

    const after = await this.prisma.intelligenceItem.update({ where: { id: before.id }, data });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'IntelligenceItem',
        entityId: itemId,
        companyId,
        projectId,
        summary: `Updated intelligence "${after.title}"`,
        changes,
      });
    }
    return after;
  }

  async removeItem(user: AuthUser, projectId: string, itemId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const item = await this.prisma.intelligenceItem.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!item) throw new NotFoundException('Intelligence item not found');

    await this.prisma.intelligenceItem.delete({ where: { id: item.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'IntelligenceItem',
      entityId: itemId,
      companyId,
      projectId,
      summary: `Deleted intelligence item "${item.title}"`,
    });
    return { ok: true };
  }
}

@Controller('projects/:projectId/intelligence')
export class IntelligenceController {
  constructor(private readonly intelligence: IntelligenceService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.intelligence.overview(user, projectId);
  }

  @Put('assessment')
  updateAssessment(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: UpdateIntelligenceAssessmentDto,
  ) {
    return this.intelligence.updateAssessment(user, projectId, dto);
  }

  @Post('items')
  createItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateIntelligenceItemDto,
  ) {
    return this.intelligence.createItem(user, projectId, dto);
  }

  @Patch('items/:itemId')
  updateItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateIntelligenceItemDto,
  ) {
    return this.intelligence.updateItem(user, projectId, itemId, dto);
  }

  @Delete('items/:itemId')
  removeItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.intelligence.removeItem(user, projectId, itemId);
  }
}

@Module({ controllers: [IntelligenceController], providers: [IntelligenceService] })
export class IntelligenceModule {}
