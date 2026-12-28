import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApprovalStatus, Prisma, TaskPriority, TaskStatus, TaskType, WorkflowPhase } from '@prisma/client';
import { AccessService, atLeast } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, CurrentUser } from '../common/decorators';
import { assertDateRange, compact, diffChanges, toDate } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import {
  ApplyTemplateDto,
  CreateApprovalDto,
  CreateDecisionDto,
  CreateMilestoneDto,
  CreateWorkflowTemplateDto,
  UpdateApprovalDto,
  UpdateDecisionDto,
  UpdateMilestoneDto,
} from './roadmap.dto';

const USER_SELECT = { id: true, name: true, email: true } as const;

interface TemplateDefinition {
  milestones?: { phase: WorkflowPhase; title: string; description?: string; offsetDays?: number }[];
  tasks?: { title: string; type?: TaskType; priority?: TaskPriority; milestoneIndex?: number; offsetDays?: number }[];
}

@Injectable()
export class RoadmapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async overview(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const companyId = access.project.companyId;

    const [milestones, decisions, approvals, templates] = await Promise.all([
      this.prisma.milestone.findMany({
        where: { projectId, companyId },
        include: {
          owner: { select: USER_SELECT },
          tasks: { select: { id: true, status: true } },
        },
        orderBy: [{ sortOrder: 'asc' }, { dueDate: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.projectDecision.findMany({
        where: { projectId, companyId },
        include: { decidedBy: { select: USER_SELECT } },
        orderBy: [{ decidedAt: 'desc' }],
      }),
      this.prisma.clientApproval.findMany({
        where: { projectId, companyId },
        orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.workflowTemplate.findMany({
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      }),
    ]);

    return {
      milestones: milestones.map(({ tasks, ...m }) => ({
        ...m,
        taskCount: tasks.length,
        completedTaskCount: tasks.filter((t) => t.status === TaskStatus.DONE).length,
      })),
      decisions,
      approvals,
      templates,
      canEdit: atLeast(access.level, 'EDIT'),
    };
  }

  // ---------------------------------------------------------------- milestones

  async createMilestone(user: AuthUser, projectId: string, dto: CreateMilestoneDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    if (dto.ownerId) await this.assertOwner(dto.ownerId, projectId);
    const startDate = toDate(dto.startDate);
    const dueDate = toDate(dto.dueDate);
    assertDateRange(startDate, dueDate);

    const milestone = await this.prisma.milestone.create({
      data: {
        companyId,
        projectId,
        phase: dto.phase,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        status: dto.status,
        priority: dto.priority,
        startDate,
        dueDate,
        ownerId: dto.ownerId || null,
        sortOrder: dto.sortOrder ?? 0,
        createdById: user.id,
      },
      include: { owner: { select: USER_SELECT } },
    });

    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'Milestone',
      entityId: milestone.id,
      companyId,
      projectId,
      summary: `Created roadmap milestone "${milestone.title}" (${milestone.phase})`,
    });
    return milestone;
  }

  async updateMilestone(user: AuthUser, projectId: string, milestoneId: string, dto: UpdateMilestoneDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.milestone.findFirst({ where: { id: milestoneId, projectId, companyId } });
    if (!before) throw new NotFoundException('Milestone not found');
    if (dto.ownerId) await this.assertOwner(dto.ownerId, projectId);

    const startDate = toDate(dto.startDate);
    const dueDate = toDate(dto.dueDate);
    assertDateRange(
      startDate === undefined ? before.startDate : startDate,
      dueDate === undefined ? before.dueDate : dueDate,
    );

    const data = compact({
      phase: dto.phase,
      title: dto.title?.trim(),
      description: dto.description === undefined ? undefined : dto.description?.trim() || null,
      status: dto.status,
      priority: dto.priority,
      startDate,
      dueDate,
      ownerId: dto.ownerId === undefined ? undefined : dto.ownerId || null,
      sortOrder: dto.sortOrder,
    });

    const after = await this.prisma.milestone.update({
      where: { id: before.id },
      data,
      include: { owner: { select: USER_SELECT } },
    });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'Milestone',
        entityId: milestoneId,
        companyId,
        projectId,
        summary: `Updated milestone "${after.title}"`,
        changes,
      });
    }
    return after;
  }

  async removeMilestone(user: AuthUser, projectId: string, milestoneId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const m = await this.prisma.milestone.findFirst({ where: { id: milestoneId, projectId, companyId } });
    if (!m) throw new NotFoundException('Milestone not found');
    await this.prisma.milestone.delete({ where: { id: m.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'Milestone',
      entityId: milestoneId,
      companyId,
      projectId,
      summary: `Deleted milestone "${m.title}"`,
    });
    return { ok: true };
  }

  // ----------------------------------------------------------------- decisions

  async createDecision(user: AuthUser, projectId: string, dto: CreateDecisionDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const d = await this.prisma.projectDecision.create({
      data: {
        companyId,
        projectId,
        title: dto.title.trim(),
        context: dto.context.trim(),
        decisionMade: dto.decisionMade.trim(),
        rationale: dto.rationale?.trim() || null,
        alternatives: dto.alternatives?.trim() || null,
        impact: dto.impact?.trim() || null,
        status: dto.status,
        decidedById: user.id,
        decidedAt: toDate(dto.decidedAt) ?? new Date(),
      },
      include: { decidedBy: { select: USER_SELECT } },
    });

    await this.audit.log({
      actor: user,
      action: 'DECISION',
      entityType: 'ProjectDecision',
      entityId: d.id,
      companyId,
      projectId,
      summary: `Recorded project decision: "${d.title}"`,
    });
    return d;
  }

  async updateDecision(user: AuthUser, projectId: string, decisionId: string, dto: UpdateDecisionDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.projectDecision.findFirst({ where: { id: decisionId, projectId, companyId } });
    if (!before) throw new NotFoundException('Decision not found');

    const data = compact({
      title: dto.title?.trim(),
      context: dto.context?.trim(),
      decisionMade: dto.decisionMade?.trim(),
      rationale: dto.rationale === undefined ? undefined : dto.rationale?.trim() || null,
      alternatives: dto.alternatives === undefined ? undefined : dto.alternatives?.trim() || null,
      impact: dto.impact === undefined ? undefined : dto.impact?.trim() || null,
      status: dto.status,
      decidedAt: toDate(dto.decidedAt) || undefined,
    });

    const after = await this.prisma.projectDecision.update({
      where: { id: before.id },
      data,
      include: { decidedBy: { select: USER_SELECT } },
    });
    await this.audit.log({
      actor: user,
      action: 'UPDATE',
      entityType: 'ProjectDecision',
      entityId: decisionId,
      companyId,
      projectId,
      summary: `Updated project decision "${after.title}"`,
      changes: diffChanges(before, after, Object.keys(data)),
    });
    return after;
  }

  async removeDecision(user: AuthUser, projectId: string, decisionId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const d = await this.prisma.projectDecision.findFirst({ where: { id: decisionId, projectId, companyId } });
    if (!d) throw new NotFoundException('Decision not found');
    await this.prisma.projectDecision.delete({ where: { id: d.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'ProjectDecision',
      entityId: decisionId,
      companyId,
      projectId,
      summary: `Deleted decision "${d.title}"`,
    });
    return { ok: true };
  }

  // --------------------------------------------------------- client approvals

  async createApproval(user: AuthUser, projectId: string, dto: CreateApprovalDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const status = dto.status ?? ApprovalStatus.PENDING;

    const approval = await this.prisma.clientApproval.create({
      data: {
        companyId,
        projectId,
        entityType: dto.entityType,
        entityId: dto.entityId || null,
        title: dto.title.trim(),
        summary: dto.summary?.trim() || null,
        status,
        clientContact: dto.clientContact?.trim() || null,
        clientFeedback: dto.clientFeedback?.trim() || null,
        requestedById: user.id,
        decidedAt: status !== ApprovalStatus.PENDING ? new Date() : null,
      },
    });

    await this.audit.log({
      actor: user,
      action: 'APPROVAL_REQUEST',
      entityType: 'ClientApproval',
      entityId: approval.id,
      companyId,
      projectId,
      summary: `Recorded client approval item "${approval.title}" (${approval.status})`,
    });
    return approval;
  }

  async updateApproval(user: AuthUser, projectId: string, approvalId: string, dto: UpdateApprovalDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.clientApproval.findFirst({ where: { id: approvalId, projectId, companyId } });
    if (!before) throw new NotFoundException('Client approval record not found');

    let decidedAt: Date | null | undefined;
    if (dto.status !== undefined && dto.status !== before.status) {
      decidedAt = dto.status === ApprovalStatus.PENDING ? null : new Date();
    }

    const data = compact({
      entityType: dto.entityType,
      entityId: dto.entityId === undefined ? undefined : dto.entityId || null,
      title: dto.title?.trim(),
      summary: dto.summary === undefined ? undefined : dto.summary?.trim() || null,
      status: dto.status,
      clientContact: dto.clientContact === undefined ? undefined : dto.clientContact?.trim() || null,
      clientFeedback: dto.clientFeedback === undefined ? undefined : dto.clientFeedback?.trim() || null,
      decidedAt,
    });

    const after = await this.prisma.clientApproval.update({ where: { id: before.id }, data });
    await this.audit.log({
      actor: user,
      action: 'APPROVAL_UPDATE',
      entityType: 'ClientApproval',
      entityId: approvalId,
      companyId,
      projectId,
      summary: `Client approval "${after.title}" -> ${after.status}`,
      changes: diffChanges(before, after, Object.keys(data)),
    });
    return after;
  }

  async removeApproval(user: AuthUser, projectId: string, approvalId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const a = await this.prisma.clientApproval.findFirst({ where: { id: approvalId, projectId, companyId } });
    if (!a) throw new NotFoundException('Client approval record not found');
    await this.prisma.clientApproval.delete({ where: { id: a.id } });
    return { ok: true };
  }

  // ----------------------------------------------------------------- templates

  listTemplates() {
    return this.prisma.workflowTemplate.findMany({ orderBy: [{ isSystem: 'desc' }, { name: 'asc' }] });
  }

  async createTemplate(user: AuthUser, dto: CreateWorkflowTemplateDto) {
    const created = await this.prisma.workflowTemplate.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        sector: dto.sector ?? null,
        isSystem: false,
        definition: JSON.parse(JSON.stringify({ milestones: dto.milestones, tasks: dto.tasks })) as Prisma.InputJsonValue,
        createdById: user.id,
      },
    });
    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'WorkflowTemplate',
      entityId: created.id,
      summary: `Created reusable workflow template "${created.name}"`,
    });
    return created;
  }

  async removeTemplate(user: AuthUser, templateId: string) {
    const tpl = await this.prisma.workflowTemplate.findUnique({ where: { id: templateId } });
    if (!tpl) throw new NotFoundException('Workflow template not found');
    if (tpl.isSystem && !this.access.isAdmin(user)) {
      throw new ForbiddenException('Only admins can delete system templates');
    }
    if (!this.access.isAdmin(user) && tpl.createdById !== user.id) {
      throw new ForbiddenException('You can only delete templates you created');
    }
    await this.prisma.workflowTemplate.delete({ where: { id: templateId } });
    return { ok: true };
  }

  async applyTemplate(user: AuthUser, projectId: string, templateId: string, dto: ApplyTemplateDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const tpl = await this.prisma.workflowTemplate.findUnique({ where: { id: templateId } });
    if (!tpl) throw new NotFoundException('Workflow template not found');

    const def = (tpl.definition ?? {}) as TemplateDefinition;
    const baseDate = toDate(dto.startDate) ?? new Date();
    const addDays = (days?: number) => (days ? new Date(baseDate.getTime() + days * 86400_000) : null);

    const result = await this.prisma.$transaction(async (tx) => {
      const createdMilestones: { id: string }[] = [];
      const msList = def.milestones ?? [];
      for (let i = 0; i < msList.length; i++) {
        const m = msList[i];
        const created = await tx.milestone.create({
          data: {
            companyId,
            projectId,
            phase: m.phase ?? WorkflowPhase.EXECUTION,
            title: m.title,
            description: m.description ?? null,
            dueDate: addDays(m.offsetDays),
            sortOrder: i,
            createdById: user.id,
          },
          select: { id: true },
        });
        createdMilestones.push(created);
      }

      const taskList = def.tasks ?? [];
      if (taskList.length) {
        await tx.task.createMany({
          data: taskList.map((t) => ({
            companyId,
            projectId,
            milestoneId:
              t.milestoneIndex !== undefined && createdMilestones[t.milestoneIndex]
                ? createdMilestones[t.milestoneIndex].id
                : null,
            title: t.title,
            type: t.type ?? TaskType.OTHER,
            priority: t.priority ?? TaskPriority.MEDIUM,
            dueDate: addDays(t.offsetDays),
            createdById: user.id,
          })),
        });
      }

      await this.audit.log(
        {
          actor: user,
          action: 'TEMPLATE_APPLY',
          entityType: 'WorkflowTemplate',
          entityId: tpl.id,
          companyId,
          projectId,
          summary: `Applied workflow template "${tpl.name}" (+${createdMilestones.length} milestones, +${taskList.length} tasks)`,
        },
        tx,
      );
      return { milestonesCreated: createdMilestones.length, tasksCreated: taskList.length };
    });

    return result;
  }

  private async assertOwner(userId: string, projectId: string) {
    const level = await this.access.levelForUserId(userId, projectId);
    if (level === 'NONE') throw new BadRequestException('Owner must be an active member of this project');
  }
}

@Controller()
export class RoadmapController {
  constructor(private readonly roadmap: RoadmapService) {}

  @Get('workflow-templates')
  listTemplates() {
    return this.roadmap.listTemplates();
  }

  @Post('workflow-templates')
  createTemplate(@CurrentUser() user: AuthUser, @Body() dto: CreateWorkflowTemplateDto) {
    return this.roadmap.createTemplate(user, dto);
  }

  @Delete('workflow-templates/:templateId')
  removeTemplate(@CurrentUser() user: AuthUser, @Param('templateId') templateId: string) {
    return this.roadmap.removeTemplate(user, templateId);
  }

  @Get('projects/:projectId/roadmap')
  overview(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.roadmap.overview(user, projectId);
  }

  @Post('projects/:projectId/roadmap/milestones')
  createMilestone(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateMilestoneDto,
  ) {
    return this.roadmap.createMilestone(user, projectId, dto);
  }

  @Patch('projects/:projectId/roadmap/milestones/:milestoneId')
  updateMilestone(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('milestoneId') milestoneId: string,
    @Body() dto: UpdateMilestoneDto,
  ) {
    return this.roadmap.updateMilestone(user, projectId, milestoneId, dto);
  }

  @Delete('projects/:projectId/roadmap/milestones/:milestoneId')
  removeMilestone(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('milestoneId') milestoneId: string,
  ) {
    return this.roadmap.removeMilestone(user, projectId, milestoneId);
  }

  @Post('projects/:projectId/roadmap/decisions')
  createDecision(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateDecisionDto,
  ) {
    return this.roadmap.createDecision(user, projectId, dto);
  }

  @Patch('projects/:projectId/roadmap/decisions/:decisionId')
  updateDecision(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('decisionId') decisionId: string,
    @Body() dto: UpdateDecisionDto,
  ) {
    return this.roadmap.updateDecision(user, projectId, decisionId, dto);
  }

  @Delete('projects/:projectId/roadmap/decisions/:decisionId')
  removeDecision(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('decisionId') decisionId: string,
  ) {
    return this.roadmap.removeDecision(user, projectId, decisionId);
  }

  @Post('projects/:projectId/roadmap/approvals')
  createApproval(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateApprovalDto,
  ) {
    return this.roadmap.createApproval(user, projectId, dto);
  }

  @Patch('projects/:projectId/roadmap/approvals/:approvalId')
  updateApproval(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('approvalId') approvalId: string,
    @Body() dto: UpdateApprovalDto,
  ) {
    return this.roadmap.updateApproval(user, projectId, approvalId, dto);
  }

  @Delete('projects/:projectId/roadmap/approvals/:approvalId')
  removeApproval(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('approvalId') approvalId: string,
  ) {
    return this.roadmap.removeApproval(user, projectId, approvalId);
  }

  @Post('projects/:projectId/roadmap/templates/:templateId/apply')
  applyTemplate(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('templateId') templateId: string,
    @Body() dto: ApplyTemplateDto,
  ) {
    return this.roadmap.applyTemplate(user, projectId, templateId, dto);
  }
}

@Module({ controllers: [RoadmapController], providers: [RoadmapService] })
export class RoadmapModule {}
