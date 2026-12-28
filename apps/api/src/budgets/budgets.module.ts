import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { BudgetCategory, BudgetFrequency, BudgetScenarioType } from '@prisma/client';
import { AccessService, atLeast } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, CurrentUser } from '../common/decorators';
import { compact, diffChanges } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateBudgetLineItemDto,
  CreateBudgetScenarioDto,
  UpdateBudgetLineItemDto,
  UpdateBudgetScenarioDto,
} from './budgets.dto';

function computeItemTotal(amount: unknown, frequency: BudgetFrequency, durationMonths: number): number {
  const base = Number(amount ?? 0);
  if (!Number.isFinite(base)) return 0;
  if (frequency === BudgetFrequency.MONTHLY) return Math.round(base * durationMonths * 100) / 100;
  if (frequency === BudgetFrequency.QUARTERLY) {
    const quarters = Math.max(1, Math.ceil(durationMonths / 3));
    return Math.round(base * quarters * 100) / 100;
  }
  return Math.round(base * 100) / 100;
}

@Injectable()
export class BudgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async overview(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const companyId = access.project.companyId;

    const scenarios = await this.prisma.budgetScenario.findMany({
      where: { projectId, companyId },
      include: { lineItems: { orderBy: [{ category: 'asc' }, { title: 'asc' }] } },
      orderBy: [{ type: 'asc' }, { createdAt: 'asc' }],
    });

    const shaped = scenarios.map((s) => {
      const categoryTotals: Partial<Record<BudgetCategory, number>> = {};
      let totalAmount = 0;
      const items = s.lineItems.map((item) => {
        const lineTotal = computeItemTotal(item.amount, item.frequency, item.durationMonths);
        totalAmount += lineTotal;
        categoryTotals[item.category] = Math.round(((categoryTotals[item.category] ?? 0) + lineTotal) * 100) / 100;
        return { ...item, computedTotal: lineTotal };
      });
      return {
        ...s,
        lineItems: items,
        totalAmount: Math.round(totalAmount * 100) / 100,
        categoryTotals,
      };
    });

    return {
      scenarios: shaped,
      estimateNotice:
        'All budget figures are editable estimates for planning purposes and do not imply guaranteed campaign or business results.',
      canEdit: atLeast(access.level, 'EDIT'),
    };
  }

  async createStarterScenarios(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const existingCount = await this.prisma.budgetScenario.count({ where: { projectId, companyId } });
    if (existingCount > 0) {
      throw new BadRequestException('Budget scenarios already exist for this project');
    }

    await this.prisma.$transaction(async (tx) => {
      const specs: {
        type: BudgetScenarioType;
        name: string;
        timelineLabel: string;
        isSelected: boolean;
        assumptions: string;
        activitiesSummary: string;
        measurementApproach: string;
        items: { category: BudgetCategory; title: string; amount: number; frequency: BudgetFrequency; durationMonths: number }[];
      }[] = [
        {
          type: BudgetScenarioType.MINIMUM_VIABLE,
          name: 'Minimum Viable Plan',
          timelineLabel: '3 Months (Lean Validation)',
          isSelected: false,
          assumptions: 'Focuses only on essential discovery validation, foundational messaging, and one primary test channel.',
          activitiesSummary: 'Core audit fixes, foundational landing copy, and lean single-channel test.',
          measurementApproach: 'Baseline conversion tracking + weekly lead/traffic check.',
          items: [
            { category: BudgetCategory.RESEARCH, title: 'Discovery & baseline audit', amount: 1200, frequency: BudgetFrequency.ONE_TIME, durationMonths: 1 },
            { category: BudgetCategory.CONTENT_CREATIVE, title: 'Core copy & creative starter pack', amount: 1500, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
            { category: BudgetCategory.MEDIA, title: 'Validation test media budget (estimate)', amount: 1000, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
          ],
        },
        {
          type: BudgetScenarioType.RECOMMENDED,
          name: 'Recommended Plan',
          timelineLabel: '3 Months (Balanced Execution)',
          isSelected: true,
          assumptions: 'Covers full multi-channel rollout, iterative creative testing, and analytics instrumentation.',
          activitiesSummary: 'Full strategy execution across 2–3 priority channels with ongoing optimization.',
          measurementApproach: 'Channel-attributed conversion tracking + monthly What Worked / Next Pivot reviews.',
          items: [
            { category: BudgetCategory.RESEARCH, title: 'Deep market & competitor intelligence', amount: 2000, frequency: BudgetFrequency.ONE_TIME, durationMonths: 1 },
            { category: BudgetCategory.CONTENT_CREATIVE, title: 'Content calendar, SEO & creative production', amount: 2800, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
            { category: BudgetCategory.MEDIA, title: 'Multi-channel paid acquisition (estimate)', amount: 3500, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
            { category: BudgetCategory.TECHNOLOGY, title: 'Analytics, attribution & landing tooling', amount: 400, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
          ],
        },
        {
          type: BudgetScenarioType.GROWTH,
          name: 'Larger Growth Plan',
          timelineLabel: '3 Months (Accelerated Scale)',
          isSelected: false,
          assumptions: 'Assumes validated product-market fit and capacity to handle higher lead/order volume.',
          activitiesSummary: 'Expanded media, video/creative variants, partnerships/KOLs, and lifecycle automation.',
          measurementApproach: 'Full-funnel cohort CAC/retention tracking + bi-weekly creative & channel experiments.',
          items: [
            { category: BudgetCategory.RESEARCH, title: 'Customer research & conversion testing', amount: 3000, frequency: BudgetFrequency.ONE_TIME, durationMonths: 1 },
            { category: BudgetCategory.CONTENT_CREATIVE, title: 'Full video, design & editorial production', amount: 5000, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
            { category: BudgetCategory.MEDIA, title: 'Scaled paid media across primary & expansion channels', amount: 8000, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
            { category: BudgetCategory.DISTRIBUTION, title: 'Partnerships, PR & community distribution', amount: 2500, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
            { category: BudgetCategory.TECHNOLOGY, title: 'CRM, lifecycle automation & BI reporting', amount: 750, frequency: BudgetFrequency.MONTHLY, durationMonths: 3 },
          ],
        },
      ];

      for (const spec of specs) {
        const scenario = await tx.budgetScenario.create({
          data: {
            companyId,
            projectId,
            name: spec.name,
            type: spec.type,
            currency: 'USD',
            timelineLabel: spec.timelineLabel,
            isSelected: spec.isSelected,
            assumptions: spec.assumptions,
            activitiesSummary: spec.activitiesSummary,
            measurementApproach: spec.measurementApproach,
            createdById: user.id,
          },
        });
        await tx.budgetLineItem.createMany({
          data: spec.items.map((item) => ({
            companyId,
            projectId,
            scenarioId: scenario.id,
            category: item.category,
            title: item.title,
            amount: item.amount,
            frequency: item.frequency,
            durationMonths: item.durationMonths,
            isEstimate: true,
          })),
        });
      }

      await this.audit.log(
        {
          actor: user,
          action: 'CREATE',
          entityType: 'BudgetScenario',
          entityId: projectId,
          companyId,
          projectId,
          summary: 'Initialized Minimum Viable, Recommended & Growth budget scenarios',
        },
        tx,
      );
    });

    return this.overview(user, projectId);
  }

  async createScenario(user: AuthUser, projectId: string, dto: CreateBudgetScenarioDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;

    const scenario = await this.prisma.$transaction(async (tx) => {
      if (dto.isSelected) {
        await tx.budgetScenario.updateMany({ where: { projectId, companyId }, data: { isSelected: false } });
      }
      const created = await tx.budgetScenario.create({
        data: {
          companyId,
          projectId,
          name: dto.name.trim(),
          type: dto.type ?? BudgetScenarioType.CUSTOM,
          currency: (dto.currency ?? 'USD').toUpperCase(),
          timelineLabel: dto.timelineLabel?.trim() || null,
          isSelected: dto.isSelected ?? false,
          assumptions: dto.assumptions?.trim() || null,
          activitiesSummary: dto.activitiesSummary?.trim() || null,
          measurementApproach: dto.measurementApproach?.trim() || null,
          notes: dto.notes?.trim() || null,
          createdById: user.id,
        },
      });
      await this.audit.log(
        {
          actor: user,
          action: 'CREATE',
          entityType: 'BudgetScenario',
          entityId: created.id,
          companyId,
          projectId,
          summary: `Created budget scenario "${created.name}"`,
        },
        tx,
      );
      return created;
    });
    return scenario;
  }

  async updateScenario(user: AuthUser, projectId: string, scenarioId: string, dto: UpdateBudgetScenarioDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.budgetScenario.findFirst({ where: { id: scenarioId, projectId, companyId } });
    if (!before) throw new NotFoundException('Budget scenario not found');

    const data = compact({
      name: dto.name?.trim(),
      type: dto.type,
      currency: dto.currency?.toUpperCase(),
      timelineLabel: dto.timelineLabel === undefined ? undefined : dto.timelineLabel?.trim() || null,
      isSelected: dto.isSelected,
      assumptions: dto.assumptions === undefined ? undefined : dto.assumptions?.trim() || null,
      activitiesSummary: dto.activitiesSummary === undefined ? undefined : dto.activitiesSummary?.trim() || null,
      measurementApproach:
        dto.measurementApproach === undefined ? undefined : dto.measurementApproach?.trim() || null,
      notes: dto.notes === undefined ? undefined : dto.notes?.trim() || null,
    });

    const after = await this.prisma.$transaction(async (tx) => {
      if (dto.isSelected) {
        await tx.budgetScenario.updateMany({ where: { projectId, companyId }, data: { isSelected: false } });
      }
      return tx.budgetScenario.update({ where: { id: before.id }, data });
    });

    await this.audit.log({
      actor: user,
      action: 'UPDATE',
      entityType: 'BudgetScenario',
      entityId: scenarioId,
      companyId,
      projectId,
      summary: `Updated budget scenario "${after.name}"`,
      changes: diffChanges(before, after, Object.keys(data)),
    });
    return after;
  }

  async removeScenario(user: AuthUser, projectId: string, scenarioId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const scenario = await this.prisma.budgetScenario.findFirst({ where: { id: scenarioId, projectId, companyId } });
    if (!scenario) throw new NotFoundException('Budget scenario not found');

    await this.prisma.budgetScenario.delete({ where: { id: scenario.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'BudgetScenario',
      entityId: scenarioId,
      companyId,
      projectId,
      summary: `Deleted budget scenario "${scenario.name}"`,
    });
    return { ok: true };
  }

  async createLineItem(user: AuthUser, projectId: string, scenarioId: string, dto: CreateBudgetLineItemDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const scenario = await this.prisma.budgetScenario.findFirst({ where: { id: scenarioId, projectId, companyId } });
    if (!scenario) throw new NotFoundException('Budget scenario not found');

    const item = await this.prisma.budgetLineItem.create({
      data: {
        companyId,
        projectId,
        scenarioId,
        category: dto.category,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        amount: dto.amount,
        frequency: dto.frequency ?? BudgetFrequency.ONE_TIME,
        durationMonths: dto.durationMonths ?? 1,
        isEstimate: dto.isEstimate ?? true,
        notes: dto.notes?.trim() || null,
      },
    });
    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'BudgetLineItem',
      entityId: item.id,
      companyId,
      projectId,
      summary: `Added budget estimate "${item.title}" to ${scenario.name}`,
    });
    return item;
  }

  async updateLineItem(user: AuthUser, projectId: string, itemId: string, dto: UpdateBudgetLineItemDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.budgetLineItem.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!before) throw new NotFoundException('Budget line item not found');

    const data = compact({
      category: dto.category,
      title: dto.title?.trim(),
      description: dto.description === undefined ? undefined : dto.description?.trim() || null,
      amount: dto.amount,
      frequency: dto.frequency,
      durationMonths: dto.durationMonths,
      isEstimate: dto.isEstimate,
      notes: dto.notes === undefined ? undefined : dto.notes?.trim() || null,
    });

    const after = await this.prisma.budgetLineItem.update({ where: { id: before.id }, data });
    await this.audit.log({
      actor: user,
      action: 'UPDATE',
      entityType: 'BudgetLineItem',
      entityId: itemId,
      companyId,
      projectId,
      summary: `Updated budget item "${after.title}"`,
      changes: diffChanges(before, after, Object.keys(data)),
    });
    return after;
  }

  async removeLineItem(user: AuthUser, projectId: string, itemId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const item = await this.prisma.budgetLineItem.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!item) throw new NotFoundException('Budget line item not found');

    await this.prisma.budgetLineItem.delete({ where: { id: item.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'BudgetLineItem',
      entityId: itemId,
      companyId,
      projectId,
      summary: `Deleted budget item "${item.title}"`,
    });
    return { ok: true };
  }
}

@Controller('projects/:projectId/budgets')
export class BudgetsController {
  constructor(private readonly budgets: BudgetsService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.budgets.overview(user, projectId);
  }

  @Post('starter')
  createStarter(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.budgets.createStarterScenarios(user, projectId);
  }

  @Post('scenarios')
  createScenario(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateBudgetScenarioDto,
  ) {
    return this.budgets.createScenario(user, projectId, dto);
  }

  @Patch('scenarios/:scenarioId')
  updateScenario(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('scenarioId') scenarioId: string,
    @Body() dto: UpdateBudgetScenarioDto,
  ) {
    return this.budgets.updateScenario(user, projectId, scenarioId, dto);
  }

  @Delete('scenarios/:scenarioId')
  removeScenario(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('scenarioId') scenarioId: string,
  ) {
    return this.budgets.removeScenario(user, projectId, scenarioId);
  }

  @Post('scenarios/:scenarioId/items')
  createLineItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('scenarioId') scenarioId: string,
    @Body() dto: CreateBudgetLineItemDto,
  ) {
    return this.budgets.createLineItem(user, projectId, scenarioId, dto);
  }

  @Patch('items/:itemId')
  updateLineItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateBudgetLineItemDto,
  ) {
    return this.budgets.updateLineItem(user, projectId, itemId, dto);
  }

  @Delete('items/:itemId')
  removeLineItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.budgets.removeLineItem(user, projectId, itemId);
  }
}

@Module({ controllers: [BudgetsController], providers: [BudgetsService] })
export class BudgetsModule {}
