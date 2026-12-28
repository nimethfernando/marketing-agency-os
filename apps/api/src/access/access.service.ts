import { ForbiddenException, Global, Injectable, Module, NotFoundException } from '@nestjs/common';
import { CompanyRole, PlatformRole, Prisma, ProjectRole, Sector } from '@prisma/client';
import { AuthUser } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';

/**
 * AccessService is the single source of truth for data isolation.
 *
 *  Company level
 *   - platform ADMIN           -> MANAGE (every company)
 *   - OWNER                    -> MANAGE (incl. company members)
 *   - MANAGER                  -> EDIT   (profile, business units, all projects)
 *   - CONTRIBUTOR / VIEWER     -> VIEW   (company profile + ONLY assigned projects)
 *   - not a member             -> NONE   (company is reported as "not found")
 *
 *  Project level
 *   - platform ADMIN, company OWNER/MANAGER          -> MANAGE
 *   - company CONTRIBUTOR + project LEAD             -> MANAGE
 *   - company CONTRIBUTOR + project CONTRIBUTOR      -> EDIT
 *   - company CONTRIBUTOR + project VIEWER           -> VIEW
 *   - company VIEWER + any project membership        -> VIEW (capped)
 *   - anything else                                  -> NONE ("not found")
 *
 * Removing someone from a company revokes all their project access in that company.
 */
export type AccessLevel = 'NONE' | 'VIEW' | 'EDIT' | 'MANAGE';
const RANK: Record<AccessLevel, number> = { NONE: 0, VIEW: 1, EDIT: 2, MANAGE: 3 };
export const atLeast = (have: AccessLevel, need: AccessLevel) => RANK[have] >= RANK[need];

const COMPANY_LEVEL: Record<CompanyRole, AccessLevel> = {
  OWNER: 'MANAGE',
  MANAGER: 'EDIT',
  CONTRIBUTOR: 'VIEW',
  VIEWER: 'VIEW',
};

type Actor = Pick<AuthUser, 'id' | 'platformRole'>;

export interface CompanyAccess {
  companyId: string;
  level: AccessLevel;
  role: CompanyRole | null;
  isAdmin: boolean;
  /** true when the actor can see every project of the company */
  seesAllProjects: boolean;
}

export interface ProjectAccess {
  level: AccessLevel;
  companyRole: CompanyRole | null;
  projectRole: ProjectRole | null;
  project: {
    id: string;
    companyId: string;
    name: string;
    sector: Sector;
    customerModels: Prisma.JsonValue;
    businessUnitId: string | null;
  };
}

@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  isAdmin(user: Actor) {
    return user.platformRole === PlatformRole.ADMIN;
  }

  async companyAccess(user: Actor, companyId: string): Promise<CompanyAccess | null> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, members: { where: { userId: user.id }, select: { role: true } } },
    });
    if (!company) return null;
    const isAdmin = this.isAdmin(user);
    const role = company.members[0]?.role ?? null;
    const level: AccessLevel = isAdmin ? 'MANAGE' : role ? COMPANY_LEVEL[role] : 'NONE';
    return {
      companyId,
      level,
      role,
      isAdmin,
      seesAllProjects: isAdmin || role === CompanyRole.OWNER || role === CompanyRole.MANAGER,
    };
  }

  async requireCompany(user: Actor, companyId: string, need: AccessLevel): Promise<CompanyAccess> {
    const access = await this.companyAccess(user, companyId);
    if (!access || access.level === 'NONE') throw new NotFoundException('Company not found');
    if (!atLeast(access.level, need)) {
      throw new ForbiddenException('You do not have permission to do this for this company');
    }
    return access;
  }

  resolveProjectLevel(isAdmin: boolean, companyRole: CompanyRole | null, projectRole: ProjectRole | null): AccessLevel {
    if (isAdmin) return 'MANAGE';
    if (!companyRole) return 'NONE';
    if (companyRole === CompanyRole.OWNER || companyRole === CompanyRole.MANAGER) return 'MANAGE';
    if (!projectRole) return 'NONE';
    if (companyRole === CompanyRole.VIEWER) return 'VIEW';
    if (projectRole === ProjectRole.LEAD) return 'MANAGE';
    if (projectRole === ProjectRole.CONTRIBUTOR) return 'EDIT';
    return 'VIEW';
  }

  async projectAccess(user: Actor, projectId: string): Promise<ProjectAccess | null> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        companyId: true,
        name: true,
        sector: true,
        customerModels: true,
        businessUnitId: true,
        members: { where: { userId: user.id }, select: { role: true } },
        company: { select: { members: { where: { userId: user.id }, select: { role: true } } } },
      },
    });
    if (!project) return null;
    const companyRole = project.company.members[0]?.role ?? null;
    const projectRole = project.members[0]?.role ?? null;
    const { members: _m, company: _c, ...rest } = project;
    return {
      level: this.resolveProjectLevel(this.isAdmin(user), companyRole, projectRole),
      companyRole,
      projectRole,
      project: rest,
    };
  }

  async requireProject(user: Actor, projectId: string, need: AccessLevel): Promise<ProjectAccess> {
    const access = await this.projectAccess(user, projectId);
    if (!access || access.level === 'NONE') throw new NotFoundException('Project not found');
    if (!atLeast(access.level, need)) {
      throw new ForbiddenException('You do not have permission to do this in this project');
    }
    return access;
  }

  /** Prisma filter for the projects of one company that the actor may see. */
  projectScope(user: Actor, company: CompanyAccess): Prisma.ProjectWhereInput {
    if (company.seesAllProjects) return { companyId: company.companyId };
    return { companyId: company.companyId, members: { some: { userId: user.id } } };
  }

  /** Prisma filter for every project (across companies) the actor may see. */
  accessibleProjectWhere(user: Actor): Prisma.ProjectWhereInput {
    if (this.isAdmin(user)) return {};
    return {
      OR: [
        {
          company: {
            members: { some: { userId: user.id, role: { in: [CompanyRole.OWNER, CompanyRole.MANAGER] } } },
          },
        },
        {
          AND: [
            { members: { some: { userId: user.id } } },
            { company: { members: { some: { userId: user.id } } } },
          ],
        },
      ],
    };
  }

  /** Prisma filter for companies the actor may see. */
  accessibleCompanyWhere(user: Actor): Prisma.CompanyWhereInput {
    if (this.isAdmin(user)) return {};
    return { members: { some: { userId: user.id } } };
  }

  /** Access level another (active) user has on a project – used to validate assignees. */
  async levelForUserId(userId: string, projectId: string): Promise<AccessLevel> {
    const target = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, platformRole: true, isActive: true },
    });
    if (!target || !target.isActive) return 'NONE';
    const access = await this.projectAccess(target, projectId);
    return access?.level ?? 'NONE';
  }
}

@Global()
@Module({ providers: [AccessService], exports: [AccessService] })
export class AccessModule {}
