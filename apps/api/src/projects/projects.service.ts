import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProjectRole, Sector, TaskStatus } from '@prisma/client';
import { AccessService, ProjectAccess, atLeast } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators';
import { toJson } from '../common/json';
import { assertDateRange, compact, diffChanges, toDate } from '../common/utils';
import { intakeProgress, validateIntake, validateIntakeMeta } from '../intake/intake.validator';
import { buildIntakeSchema, getSector, INTAKE_VERSION, normaliseCustomerModels, starterTasksFor } from '../intake/sectors';
import { starterChecklistFor } from '../discovery/discovery-checklist';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto, ProjectTeamMemberDto, UpdateProjectDto, UpdateProjectMemberDto } from './projects.dto';

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async listForCompany(
    user: AuthUser,
    companyId: string,
    filters: { businessUnitId?: string; status?: string; sector?: string },
  ) {
    const companyAccess = await this.access.requireCompany(user, companyId, 'VIEW');
    const where: Prisma.ProjectWhereInput = {
      AND: [
        this.access.projectScope(user, companyAccess),
        compact({
          businessUnitId: filters.businessUnitId === 'none' ? null : filters.businessUnitId,
          status: filters.status as Prisma.ProjectWhereInput['status'],
          sector: filters.sector as Prisma.ProjectWhereInput['sector'],
        }) as Prisma.ProjectWhereInput,
      ],
    };
    const projects = await this.prisma.project.findMany({
      where,
      select: {
        id: true,
        name: true,
        code: true,
        sector: true,
        customerModels: true,
        stage: true,
        status: true,
        startDate: true,
        endDate: true,
        intakeCompletion: true,
        updatedAt: true,
        businessUnit: { select: { id: true, name: true } },
        _count: { select: { offerings: true, campaigns: true, tasks: true } },
      },
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
    });
    return projects.map((p) => ({ ...p, sectorLabel: getSector(p.sector).label }));
  }

  async create(user: AuthUser, companyId: string, dto: CreateProjectDto) {
    await this.access.requireCompany(user, companyId, 'EDIT');
    if (dto.businessUnitId) await this.assertBusinessUnit(companyId, dto.businessUnitId);

    const customerModels = normaliseCustomerModels(dto.customerModels);
    const schema = buildIntakeSchema(dto.sector, customerModels);
    const intake = validateIntake(schema, dto.intake);
    const progress = intakeProgress(schema, intake);
    const startDate = toDate(dto.startDate);
    const endDate = toDate(dto.endDate);
    assertDateRange(startDate, endDate);

    const team = await this.validateTeam(companyId, dto.team ?? []);

    const project = await this.prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          companyId,
          businessUnitId: dto.businessUnitId || null,
          name: dto.name.trim(),
          code: dto.code?.toUpperCase() || null,
          sector: dto.sector,
          customerModels,
          stage: dto.stage,
          objective: dto.objective.trim(),
          scope: dto.scope,
          baseline: toJson(dto.baseline),
          startDate,
          endDate,
          status: dto.status,
          intake: intake as Prisma.InputJsonValue,
          intakeCompletion: progress.completion,
          intakeVersion: INTAKE_VERSION,
          createdById: user.id,
        },
      });

      // Creator leads the project; additional team members as requested.
      const members = new Map<string, ProjectRole>([[user.id, ProjectRole.LEAD]]);
      for (const m of team) if (m.userId !== user.id) members.set(m.userId, m.role);
      await tx.projectMember.createMany({
        data: [...members].map(([userId, role]) => ({ companyId, projectId: created.id, userId, role })),
      });

      if (dto.seedStarterTasks !== false) {
        await tx.task.createMany({
          data: starterTasksFor(dto.sector).map((t) => ({
            companyId,
            projectId: created.id,
            title: t.title,
            type: t.type,
            createdById: user.id,
          })),
        });
      }

      if (dto.seedDiscoveryChecklist !== false) {
        await tx.discoveryChecklistItem.createMany({
          data: starterChecklistFor(dto.sector, customerModels).map((item) => ({
            companyId,
            projectId: created.id,
            category: item.category,
            title: item.title,
            description: item.description,
            priority: item.priority,
            sourceType: item.sourceType,
            fieldRef: item.fieldRef ?? null,
            createdById: user.id,
          })),
        });
      }

      await this.audit.log(
        {
          actor: user,
          action: 'CREATE',
          entityType: 'Project',
          entityId: created.id,
          companyId,
          projectId: created.id,
          summary: `Created project ${created.name} (${getSector(created.sector).label})`,
        },
        tx,
      );
      return created;
    });
    return project;
  }

  async get(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const [project, taskStats] = await Promise.all([
      this.prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        include: {
          company: { select: { id: true, name: true, slug: true } },
          businessUnit: { select: { id: true, name: true, type: true } },
          presenceAudit: { select: { overallScore: true, checkedAt: true } },
          _count: {
            select: {
              offerings: true,
              campaigns: true,
              tasks: true,
              members: true,
              discoveryEntries: true,
              discoveryChecklist: true,
              intelligenceItems: true,
              auditFindings: true,
              strategyItems: true,
              milestones: true,
              decisions: true,
              approvals: true,
              budgetScenarios: true,
              aiRuns: true,
              credentials: true,
              websiteConnections: true,
            },
          },
        },
      }),
      this.prisma.task.groupBy({ by: ['status'], where: { projectId }, _count: { _all: true } }),
    ]);
    const def = getSector(project.sector);
    const overdue = await this.prisma.task.count({
      where: { projectId, dueDate: { lt: new Date() }, status: { notIn: [TaskStatus.DONE, TaskStatus.CANCELLED] } },
    });
    return {
      ...project,
      sectorInfo: {
        key: def.key,
        label: def.label,
        notices: def.notices,
        suggestedChannels: def.suggestedChannels,
        suggestedOfferingTypes: def.suggestedOfferingTypes,
        defaultOfferingType: def.defaultOfferingType,
        offeringFields: def.offeringFields,
      },
      taskStats: {
        byStatus: Object.fromEntries(taskStats.map((s) => [s.status, s._count._all])),
        overdue,
      },
      access: this.describeAccess(access),
    };
  }

  async update(user: AuthUser, projectId: string, dto: UpdateProjectDto) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const companyId = access.project.companyId;
    const before = await this.prisma.project.findUniqueOrThrow({ where: { id: projectId } });
    if (dto.businessUnitId) await this.assertBusinessUnit(companyId, dto.businessUnitId);

    const sector = dto.sector ?? before.sector;
    const customerModels = dto.customerModels ? normaliseCustomerModels(dto.customerModels) : before.customerModels;
    const startDate = toDate(dto.startDate);
    const endDate = toDate(dto.endDate);
    assertDateRange(startDate === undefined ? before.startDate : startDate, endDate === undefined ? before.endDate : endDate);

    const data: Prisma.ProjectUncheckedUpdateInput = compact({
      name: dto.name?.trim(),
      code: dto.code === undefined ? undefined : dto.code?.toUpperCase() || null,
      businessUnitId: dto.businessUnitId === undefined ? undefined : dto.businessUnitId || null,
      sector: dto.sector,
      customerModels: dto.customerModels ? (customerModels as Prisma.InputJsonValue) : undefined,
      stage: dto.stage,
      objective: dto.objective?.trim(),
      scope: dto.scope,
      baseline: toJson(dto.baseline),
      startDate,
      endDate,
      status: dto.status,
    });
    if (dto.sector || dto.customerModels) {
      // Intake form changes shape when sector / customer model changes -> recompute completeness.
      data.intakeCompletion = intakeProgress(buildIntakeSchema(sector, customerModels), before.intake).completion;
    }

    const after = await this.prisma.project.update({ where: { id: projectId }, data });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({ actor: user, action: 'UPDATE', entityType: 'Project', entityId: projectId, companyId, projectId, summary: `Updated project ${after.name}`, changes });
    }
    return after;
  }

  async remove(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    // Deleting a whole project additionally requires company-level edit rights.
    await this.access.requireCompany(user, access.project.companyId, 'EDIT');
    await this.prisma.project.delete({ where: { id: projectId } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'Project',
      entityId: projectId,
      companyId: access.project.companyId,
      projectId,
      summary: `Deleted project ${access.project.name}`,
    });
    return { ok: true };
  }

  // ---------------------------------------------------------------------- intake

  async getIntake(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { sector: true, customerModels: true, intake: true, intakeMeta: true, intakeVersion: true },
    });
    const schema = buildIntakeSchema(project.sector, project.customerModels);
    const def = getSector(project.sector);
    return {
      sector: { key: def.key, label: def.label, notices: def.notices },
      customerModels: normaliseCustomerModels(project.customerModels),
      schema,
      answers: project.intake ?? {},
      meta: project.intakeMeta ?? {},
      progress: intakeProgress(schema, project.intake),
      intakeVersion: project.intakeVersion,
      canEdit: atLeast(access.level, 'EDIT'),
    };
  }

  async saveIntake(
    user: AuthUser,
    projectId: string,
    answers: Record<string, unknown>,
    meta?: Record<string, unknown>,
  ) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const before = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { sector: true, customerModels: true, intake: true, intakeMeta: true },
    });
    const schema = buildIntakeSchema(before.sector, before.customerModels);
    const clean = validateIntake(schema, answers);
    const cleanMeta = meta === undefined ? undefined : validateIntakeMeta(schema, meta);
    const progress = intakeProgress(schema, clean);

    await this.prisma.project.update({
      where: { id: projectId },
      data: {
        intake: clean as Prisma.InputJsonValue,
        ...(cleanMeta !== undefined ? { intakeMeta: cleanMeta as unknown as Prisma.InputJsonValue } : {}),
        intakeCompletion: progress.completion,
        intakeVersion: INTAKE_VERSION,
      },
    });

    const prev = (before.intake ?? {}) as Record<string, unknown>;
    const changedSections = schema
      .filter((s) => JSON.stringify(prev[s.key] ?? null) !== JSON.stringify((clean as Record<string, unknown>)[s.key] ?? null))
      .map((s) => s.title);
    if (changedSections.length) {
      await this.audit.log({
        actor: user,
        action: 'INTAKE_UPDATE',
        entityType: 'Project',
        entityId: projectId,
        companyId: access.project.companyId,
        projectId,
        summary: `Updated intake: ${changedSections.join(', ')} (${progress.completion}% complete)`,
        changes: { sections: changedSections },
      });
    }
    return { answers: clean, meta: cleanMeta ?? before.intakeMeta ?? {}, progress };
  }

  // --------------------------------------------------------------------- members

  async listMembers(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const [members, companyMembers] = await Promise.all([
      this.prisma.projectMember.findMany({
        where: { projectId },
        select: { id: true, role: true, createdAt: true, user: { select: { id: true, name: true, email: true, platformRole: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.companyMember.findMany({ where: { companyId: access.project.companyId }, select: { userId: true, role: true } }),
    ]);
    const companyRoles = new Map(companyMembers.map((m) => [m.userId, m.role]));
    return members.map((m) => {
      const companyRole = companyRoles.get(m.user.id) ?? null;
      return {
        ...m,
        companyRole,
        effectiveLevel: this.access.resolveProjectLevel(m.user.platformRole === 'ADMIN', companyRole, m.role),
      };
    });
  }

  async addMember(user: AuthUser, projectId: string, dto: ProjectTeamMemberDto) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const companyId = access.project.companyId;
    const [target] = await this.validateTeam(companyId, [dto]);
    const member = await this.prisma.projectMember.create({
      data: { companyId, projectId, userId: target.userId, role: target.role },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    await this.audit.log({ actor: user, action: 'MEMBER_ADD', entityType: 'ProjectMember', entityId: member.id, companyId, projectId, summary: `Added ${member.user.name} to project as ${dto.role}` });
    return member;
  }

  async updateMember(user: AuthUser, projectId: string, memberId: string, dto: UpdateProjectMemberDto) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const member = await this.findMember(projectId, memberId);
    const updated = await this.prisma.projectMember.update({ where: { id: member.id }, data: { role: dto.role } });
    await this.audit.log({ actor: user, action: 'MEMBER_ROLE', entityType: 'ProjectMember', entityId: member.id, companyId: access.project.companyId, projectId, summary: `Changed ${member.user.name} from ${member.role} to ${dto.role}` });
    return updated;
  }

  async removeMember(user: AuthUser, projectId: string, memberId: string) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const member = await this.findMember(projectId, memberId);
    await this.prisma.projectMember.delete({ where: { id: member.id } });
    await this.audit.log({ actor: user, action: 'MEMBER_REMOVE', entityType: 'ProjectMember', entityId: member.id, companyId: access.project.companyId, projectId, summary: `Removed ${member.user.name} from project` });
    return { ok: true };
  }

  async activity(user: AuthUser, projectId: string) {
    await this.access.requireProject(user, projectId, 'VIEW');
    return this.prisma.auditLog.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  // --------------------------------------------------------------------- helpers

  private async findMember(projectId: string, memberId: string) {
    const m = await this.prisma.projectMember.findFirst({
      where: { id: memberId, projectId },
      include: { user: { select: { name: true } } },
    });
    if (!m) throw new NotFoundException('Project member not found');
    return m;
  }

  private async assertBusinessUnit(companyId: string, businessUnitId: string) {
    const bu = await this.prisma.businessUnit.findFirst({ where: { id: businessUnitId, companyId }, select: { id: true } });
    if (!bu) throw new BadRequestException('Business unit does not belong to this company');
  }

  /** Team members must belong to the same company (or be platform admins). */
  private async validateTeam(companyId: string, team: ProjectTeamMemberDto[]) {
    if (!team.length) return [];
    const ids = [...new Set(team.map((t) => t.userId))];
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids }, isActive: true },
      select: { id: true, platformRole: true, companyMemberships: { where: { companyId }, select: { id: true } } },
    });
    const allowed = new Set(users.filter((u) => u.platformRole === 'ADMIN' || u.companyMemberships.length).map((u) => u.id));
    const rejected = ids.filter((id) => !allowed.has(id));
    if (rejected.length) {
      throw new BadRequestException('Project team members must first be added to the company');
    }
    return team;
  }

  private describeAccess(a: ProjectAccess) {
    return {
      level: a.level,
      companyRole: a.companyRole,
      projectRole: a.projectRole,
      canEdit: atLeast(a.level, 'EDIT'),
      canManage: atLeast(a.level, 'MANAGE'),
    };
  }

  static sectorOf(sector: Sector) {
    return getSector(sector);
  }
}
