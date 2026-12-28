import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TaskPriority, TaskStatus, TaskType } from '@prisma/client';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators';
import { compact, diffChanges, toDate } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto, UpdateTaskDto } from './tasks.dto';

const TASK_INCLUDE = {
  milestone: { select: { id: true, title: true, phase: true } },
  offering: { select: { id: true, name: true } },
  campaign: { select: { id: true, name: true } },
  assignee: { select: { id: true, name: true, email: true } },
  dependencies: { include: { dependsOnTask: { select: { id: true, title: true, status: true } } } },
  dependents: { include: { task: { select: { id: true, title: true, status: true } } } },
} satisfies Prisma.TaskInclude;

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async listAcrossProjects(
    user: AuthUser,
    filters: {
      mine?: boolean;
      status?: string;
      companyId?: string;
      projectId?: string;
      overdue?: boolean;
      limit?: number;
    },
  ) {
    const where: Prisma.TaskWhereInput = {
      AND: [
        { project: this.access.accessibleProjectWhere(user) },
        compact({
          assigneeId: filters.mine ? user.id : undefined,
          status: filters.status as TaskStatus | undefined,
          companyId: filters.companyId,
          projectId: filters.projectId,
        }) as Prisma.TaskWhereInput,
        filters.overdue
          ? { dueDate: { lt: new Date() }, status: { notIn: [TaskStatus.DONE, TaskStatus.CANCELLED] } }
          : {},
      ],
    };

    return this.prisma.task.findMany({
      where,
      include: {
        ...TASK_INCLUDE,
        company: { select: { id: true, name: true } },
        project: { select: { id: true, name: true, sector: true } },
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { priority: 'desc' }, { createdAt: 'desc' }],
      take: Math.min(filters.limit ?? 100, 250),
    });
  }

  async listForProject(
    user: AuthUser,
    projectId: string,
    filters: {
      status?: string;
      type?: string;
      priority?: string;
      campaignId?: string;
      offeringId?: string;
      assigneeId?: string;
      overdue?: boolean;
    },
  ) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const where: Prisma.TaskWhereInput = {
      projectId,
      companyId: access.project.companyId,
      ...compact({
        status: filters.status as TaskStatus | undefined,
        type: filters.type as TaskType | undefined,
        priority: filters.priority as TaskPriority | undefined,
        campaignId: filters.campaignId === 'none' ? null : filters.campaignId,
        offeringId: filters.offeringId === 'none' ? null : filters.offeringId,
        assigneeId: filters.assigneeId === 'unassigned' ? null : filters.assigneeId,
      }),
      ...(filters.overdue
        ? { dueDate: { lt: new Date() }, status: { notIn: [TaskStatus.DONE, TaskStatus.CANCELLED] } }
        : {}),
    };

    return this.prisma.task.findMany({
      where,
      include: TASK_INCLUDE,
      orderBy: [{ status: 'asc' }, { priority: 'desc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async create(user: AuthUser, projectId: string, dto: CreateTaskDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    await this.validateLinks(companyId, projectId, dto.offeringId, dto.campaignId, dto.milestoneId);
    if (dto.assigneeId) await this.assertAssignee(dto.assigneeId, projectId);

    const status = dto.status ?? TaskStatus.TODO;
    const dueDate = toDate(dto.dueDate);

    const task = await this.prisma.task.create({
      data: {
        companyId,
        projectId,
        milestoneId: dto.milestoneId || null,
        offeringId: dto.offeringId || null,
        campaignId: dto.campaignId || null,
        title: dto.title.trim(),
        description: dto.description ?? null,
        blockerNote: dto.blockerNote?.trim() || null,
        type: dto.type,
        status,
        priority: dto.priority,
        assigneeId: dto.assigneeId || null,
        dueDate,
        completedAt: status === TaskStatus.DONE ? new Date() : null,
        createdById: user.id,
      },
      include: TASK_INCLUDE,
    });

    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'Task',
      entityId: task.id,
      companyId,
      projectId,
      summary: `Created task "${task.title}"`,
    });
    return task;
  }

  async update(user: AuthUser, projectId: string, taskId: string, dto: UpdateTaskDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.task.findFirst({ where: { id: taskId, projectId, companyId } });
    if (!before) throw new NotFoundException('Task not found');

    const nextOfferingId = dto.offeringId === undefined ? before.offeringId : dto.offeringId || null;
    const nextCampaignId = dto.campaignId === undefined ? before.campaignId : dto.campaignId || null;
    const nextMilestoneId = dto.milestoneId === undefined ? before.milestoneId : dto.milestoneId || null;
    if (dto.offeringId !== undefined || dto.campaignId !== undefined || dto.milestoneId !== undefined) {
      await this.validateLinks(companyId, projectId, nextOfferingId, nextCampaignId, nextMilestoneId);
    }
    if (dto.assigneeId) await this.assertAssignee(dto.assigneeId, projectId);

    const dueDate = toDate(dto.dueDate);
    let completedAt: Date | null | undefined;
    if (dto.status !== undefined && dto.status !== before.status) {
      if (dto.status === TaskStatus.DONE) completedAt = new Date();
      else if (before.status === TaskStatus.DONE) completedAt = null;
    }

    const data: Prisma.TaskUncheckedUpdateInput = compact({
      title: dto.title?.trim(),
      description: dto.description,
      blockerNote: dto.blockerNote === undefined ? undefined : dto.blockerNote?.trim() || null,
      type: dto.type,
      status: dto.status,
      priority: dto.priority,
      milestoneId: dto.milestoneId === undefined ? undefined : dto.milestoneId || null,
      offeringId: dto.offeringId === undefined ? undefined : dto.offeringId || null,
      campaignId: dto.campaignId === undefined ? undefined : dto.campaignId || null,
      assigneeId: dto.assigneeId === undefined ? undefined : dto.assigneeId || null,
      dueDate,
      completedAt,
    });

    const after = await this.prisma.task.update({
      where: { id: before.id },
      data,
      include: TASK_INCLUDE,
    });

    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'Task',
        entityId: taskId,
        companyId,
        projectId,
        summary: `Updated task "${after.title}"`,
        changes,
      });
    }
    return after;
  }

  async remove(user: AuthUser, projectId: string, taskId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const task = await this.prisma.task.findFirst({ where: { id: taskId, projectId, companyId } });
    if (!task) throw new NotFoundException('Task not found');

    await this.prisma.task.delete({ where: { id: task.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'Task',
      entityId: taskId,
      companyId,
      projectId,
      summary: `Deleted task "${task.title}"`,
    });
    return { ok: true };
  }

  async addDependency(user: AuthUser, projectId: string, taskId: string, dependsOnTaskId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    if (taskId === dependsOnTaskId) throw new BadRequestException('A task cannot depend on itself');

    const [task, blocker] = await Promise.all([
      this.prisma.task.findFirst({ where: { id: taskId, projectId, companyId }, select: { id: true, title: true } }),
      this.prisma.task.findFirst({
        where: { id: dependsOnTaskId, projectId, companyId },
        select: { id: true, title: true },
      }),
    ]);
    if (!task || !blocker) throw new BadRequestException('Both tasks must belong to this project');

    // Cycle check: ensure dependsOnTask does not already depend (transitively) on taskId
    const allDeps = await this.prisma.taskDependency.findMany({
      where: { projectId, companyId },
      select: { taskId: true, dependsOnTaskId: true },
    });
    const adj = new Map<string, string[]>();
    for (const d of allDeps) {
      const list = adj.get(d.taskId) ?? [];
      list.push(d.dependsOnTaskId);
      adj.set(d.taskId, list);
    }
    const stack = [dependsOnTaskId];
    const visited = new Set<string>();
    while (stack.length) {
      const curr = stack.pop()!;
      if (curr === taskId) {
        throw new BadRequestException('Adding this dependency would create a circular dependency');
      }
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const next of adj.get(curr) ?? []) stack.push(next);
    }

    const dep = await this.prisma.taskDependency.create({
      data: { companyId, projectId, taskId, dependsOnTaskId },
      include: { dependsOnTask: { select: { id: true, title: true, status: true } } },
    });
    await this.audit.log({
      actor: user,
      action: 'DEPENDENCY_ADD',
      entityType: 'Task',
      entityId: taskId,
      companyId,
      projectId,
      summary: `Linked dependency: "${task.title}" depends on "${blocker.title}"`,
    });
    return dep;
  }

  async removeDependency(user: AuthUser, projectId: string, taskId: string, dependsOnTaskId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const dep = await this.prisma.taskDependency.findFirst({
      where: { taskId, dependsOnTaskId, projectId, companyId },
    });
    if (!dep) throw new NotFoundException('Dependency not found');
    await this.prisma.taskDependency.delete({ where: { id: dep.id } });
    return { ok: true };
  }

  private async validateLinks(
    companyId: string,
    projectId: string,
    offeringId?: string | null,
    campaignId?: string | null,
    milestoneId?: string | null,
  ) {
    if (milestoneId) {
      const milestone = await this.prisma.milestone.findFirst({
        where: { id: milestoneId, projectId, companyId },
        select: { id: true },
      });
      if (!milestone) throw new BadRequestException('Selected milestone does not belong to this project');
    }
    if (offeringId) {
      const offering = await this.prisma.offering.findFirst({
        where: { id: offeringId, projectId, companyId },
        select: { id: true },
      });
      if (!offering) throw new BadRequestException('Selected product/offer does not belong to this project');
    }
    if (campaignId) {
      const campaign = await this.prisma.campaign.findFirst({
        where: { id: campaignId, projectId, companyId },
        select: { id: true, offeringId: true },
      });
      if (!campaign) throw new BadRequestException('Selected campaign does not belong to this project');
      if (offeringId && campaign.offeringId && campaign.offeringId !== offeringId) {
        throw new BadRequestException('Selected campaign is linked to a different product/offer');
      }
    }
  }

  private async assertAssignee(userId: string, projectId: string) {
    const level = await this.access.levelForUserId(userId, projectId);
    if (level === 'NONE') {
      throw new BadRequestException('Assignee must be an active member of this project');
    }
  }
}
