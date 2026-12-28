import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { CampaignStatus, CompanyStatus, Prisma, ProjectStatus, TaskStatus } from '@prisma/client';
import { AccessService } from '../access/access.service';
import { AuthUser, CurrentUser } from '../common/decorators';
import { getSector } from '../intake/sectors';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async overview(user: AuthUser) {
    const companyWhere = { ...this.access.accessibleCompanyWhere(user), status: { not: CompanyStatus.ARCHIVED } };
    const projectWhere = { ...this.access.accessibleProjectWhere(user), status: { not: ProjectStatus.ARCHIVED } };
    const now = new Date();
    const openStatuses = [
      TaskStatus.TODO,
      TaskStatus.IN_PROGRESS,
      TaskStatus.BLOCKED,
      TaskStatus.WAITING_CLIENT,
      TaskStatus.IN_REVIEW,
    ];

    const [
      visibleCompanies,
      visibleProjects,
      activeCampaigns,
      openTasks,
      overdueTasks,
      blockedOrWaitingTasks,
      myTasks,
      attentionTasks,
      recentProjects,
    ] = await Promise.all([
      this.prisma.company.findMany({ where: companyWhere, select: { id: true } }),
      this.prisma.project.findMany({ where: projectWhere, select: { id: true } }),
      this.prisma.campaign.count({ where: { project: projectWhere, status: CampaignStatus.LIVE } }),
      this.prisma.task.count({ where: { project: projectWhere, status: { in: openStatuses } } }),
      this.prisma.task.count({
        where: { project: projectWhere, status: { in: openStatuses }, dueDate: { lt: now } },
      }),
      this.prisma.task.count({
        where: { project: projectWhere, status: { in: [TaskStatus.BLOCKED, TaskStatus.WAITING_CLIENT] } },
      }),
      this.prisma.task.findMany({
        where: { project: projectWhere, assigneeId: user.id, status: { in: openStatuses } },
        include: {
          company: { select: { id: true, name: true } },
          project: { select: { id: true, name: true } },
          campaign: { select: { id: true, name: true } },
        },
        orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
        take: 10,
      }),
      this.prisma.task.findMany({
        where: {
          project: projectWhere,
          status: { in: openStatuses },
          OR: [{ status: { in: [TaskStatus.BLOCKED, TaskStatus.WAITING_CLIENT] } }, { dueDate: { lt: now } }],
        },
        include: {
          company: { select: { id: true, name: true } },
          project: { select: { id: true, name: true } },
          assignee: { select: { id: true, name: true } },
        },
        orderBy: [{ dueDate: 'asc' }, { updatedAt: 'desc' }],
        take: 10,
      }),
      this.prisma.project.findMany({
        where: projectWhere,
        select: {
          id: true,
          name: true,
          code: true,
          sector: true,
          status: true,
          intakeCompletion: true,
          updatedAt: true,
          company: { select: { id: true, name: true } },
          businessUnit: { select: { id: true, name: true } },
          _count: { select: { offerings: true, campaigns: true, tasks: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 6,
      }),
    ]);

    const companyIds = visibleCompanies.map((c) => c.id);
    const projectIds = visibleProjects.map((p) => p.id);

    let activityWhere: Prisma.AuditLogWhereInput = {};
    if (!this.access.isAdmin(user)) {
      activityWhere =
        companyIds.length === 0
          ? { id: '__none__' }
          : {
              companyId: { in: companyIds },
              OR: [{ projectId: null }, ...(projectIds.length ? [{ projectId: { in: projectIds } }] : [])],
            };
    }

    const recentActivity = await this.prisma.auditLog.findMany({
      where: activityWhere,
      orderBy: { createdAt: 'desc' },
      take: 15,
    });

    return {
      counts: {
        companies: visibleCompanies.length,
        projects: visibleProjects.length,
        activeCampaigns,
        openTasks,
        overdueTasks,
        blockedOrWaitingTasks,
      },
      myTasks,
      attentionTasks,
      recentProjects: recentProjects.map((p) => ({ ...p, sectorLabel: getSector(p.sector).label })),
      recentActivity,
    };
  }
}

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser) {
    return this.dashboard.overview(user);
  }
}

@Module({ controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule {}
