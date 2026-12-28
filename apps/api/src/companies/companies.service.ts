import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CompanyRole, Prisma } from '@prisma/client';
import { AccessService, CompanyAccess } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators';
import { cleanList, toJson } from '../common/json';
import { compact, diffChanges, slugify } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddCompanyMemberDto,
  CreateBusinessUnitDto,
  CreateCompanyDto,
  UpdateBusinessUnitDto,
  UpdateCompanyDto,
  UpdateCompanyMemberDto,
} from './companies.dto';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  // ------------------------------------------------------------------ companies

  async list(user: AuthUser, includeArchived = false) {
    const companies = await this.prisma.company.findMany({
      where: {
        ...this.access.accessibleCompanyWhere(user),
        ...(includeArchived ? {} : { status: { not: 'ARCHIVED' } }),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        industry: true,
        website: true,
        status: true,
        updatedAt: true,
        members: { where: { userId: user.id }, select: { role: true } },
        _count: { select: { businessUnits: true } },
      },
      orderBy: { name: 'asc' },
    });

    // Project counts must respect project-level isolation, so count with the access filter.
    const projectCounts = await this.prisma.project.groupBy({
      by: ['companyId'],
      where: { AND: [this.access.accessibleProjectWhere(user), { companyId: { in: companies.map((c) => c.id) } }] },
      _count: { _all: true },
    });
    const countMap = new Map(projectCounts.map((p) => [p.companyId, p._count._all]));

    return companies.map(({ members, _count, ...c }) => ({
      ...c,
      myRole: members[0]?.role ?? null,
      businessUnitCount: _count.businessUnits,
      projectCount: countMap.get(c.id) ?? 0,
    }));
  }

  async create(user: AuthUser, dto: CreateCompanyDto) {
    const slug = await this.uniqueSlug(dto.name);
    const company = await this.prisma.$transaction(async (tx) => {
      const created = await tx.company.create({
        data: { ...this.companyData(dto), name: dto.name.trim(), slug, createdById: user.id },
      });
      await tx.companyMember.create({ data: { companyId: created.id, userId: user.id, role: CompanyRole.OWNER } });
      await this.audit.log(
        { actor: user, action: 'CREATE', entityType: 'Company', entityId: created.id, companyId: created.id, summary: `Created company ${created.name}` },
        tx,
      );
      return created;
    });
    return company;
  }

  async get(user: AuthUser, companyId: string) {
    const access = await this.access.requireCompany(user, companyId, 'VIEW');
    const company = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      include: { businessUnits: { orderBy: { name: 'asc' } } },
    });
    const projectCount = await this.prisma.project.count({ where: this.access.projectScope(user, access) });
    return { ...company, projectCount, access: this.describeAccess(access) };
  }

  async update(user: AuthUser, companyId: string, dto: UpdateCompanyDto) {
    await this.access.requireCompany(user, companyId, 'EDIT');
    const before = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const data = compact({ ...this.companyData(dto), name: dto.name?.trim() });
    const after = await this.prisma.company.update({ where: { id: companyId }, data });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({ actor: user, action: 'UPDATE', entityType: 'Company', entityId: companyId, companyId, summary: `Updated company ${after.name}`, changes });
    }
    return after;
  }

  async remove(user: AuthUser, companyId: string) {
    // Platform admins only (enforced in the controller). Hard delete cascades to the whole hierarchy.
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');
    await this.prisma.company.delete({ where: { id: companyId } });
    await this.audit.log({ actor: user, action: 'DELETE', entityType: 'Company', entityId: companyId, companyId, summary: `Deleted company ${company.name}` });
    return { ok: true };
  }

  /** Full hierarchy visible to the user: Company → Business Units → Projects → Offerings → Campaigns. */
  async tree(user: AuthUser, companyId: string) {
    const access = await this.access.requireCompany(user, companyId, 'VIEW');
    const [company, businessUnits, projects] = await Promise.all([
      this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, select: { id: true, name: true, status: true } }),
      this.prisma.businessUnit.findMany({
        where: { companyId },
        select: { id: true, name: true, type: true, isActive: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.project.findMany({
        where: this.access.projectScope(user, access),
        select: {
          id: true,
          name: true,
          sector: true,
          status: true,
          businessUnitId: true,
          intakeCompletion: true,
          offerings: { select: { id: true, name: true, type: true }, orderBy: { name: 'asc' } },
          campaigns: { select: { id: true, name: true, status: true, offeringId: true }, orderBy: { name: 'asc' } },
          _count: { select: { tasks: true } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const shapeProject = ({ _count, ...p }: (typeof projects)[number]) => ({ ...p, taskCount: _count.tasks });
    return {
      company,
      access: this.describeAccess(access),
      businessUnits: businessUnits.map((bu) => ({
        ...bu,
        projects: projects.filter((p) => p.businessUnitId === bu.id).map(shapeProject),
      })),
      unassignedProjects: projects.filter((p) => !p.businessUnitId).map(shapeProject),
    };
  }

  async activity(user: AuthUser, companyId: string, take = 100) {
    const access = await this.access.requireCompany(user, companyId, 'VIEW');
    let where: Prisma.AuditLogWhereInput = { companyId };
    if (!access.seesAllProjects) {
      const visible = await this.prisma.project.findMany({ where: this.access.projectScope(user, access), select: { id: true } });
      where = { companyId, OR: [{ projectId: null }, { projectId: { in: visible.map((p) => p.id) } }] };
    }
    return this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: Math.min(take, 200) });
  }

  // ------------------------------------------------------------- business units

  async listBusinessUnits(user: AuthUser, companyId: string) {
    await this.access.requireCompany(user, companyId, 'VIEW');
    return this.prisma.businessUnit.findMany({ where: { companyId }, orderBy: { name: 'asc' } });
  }

  async createBusinessUnit(user: AuthUser, companyId: string, dto: CreateBusinessUnitDto) {
    await this.access.requireCompany(user, companyId, 'EDIT');
    const bu = await this.prisma.businessUnit.create({
      data: {
        companyId,
        name: dto.name.trim(),
        type: dto.type,
        description: dto.description,
        markets: toJson(cleanList(dto.markets)),
        isActive: dto.isActive,
      },
    });
    await this.audit.log({ actor: user, action: 'CREATE', entityType: 'BusinessUnit', entityId: bu.id, companyId, summary: `Created business unit ${bu.name}` });
    return bu;
  }

  async updateBusinessUnit(user: AuthUser, companyId: string, buId: string, dto: UpdateBusinessUnitDto) {
    await this.access.requireCompany(user, companyId, 'EDIT');
    const before = await this.findBusinessUnit(companyId, buId);
    const data = compact({
      name: dto.name?.trim(),
      type: dto.type,
      description: dto.description,
      markets: toJson(cleanList(dto.markets)),
      isActive: dto.isActive,
    });
    const after = await this.prisma.businessUnit.update({ where: { id: before.id }, data });
    await this.audit.log({ actor: user, action: 'UPDATE', entityType: 'BusinessUnit', entityId: buId, companyId, summary: `Updated business unit ${after.name}`, changes: diffChanges(before, after, Object.keys(data)) });
    return after;
  }

  async removeBusinessUnit(user: AuthUser, companyId: string, buId: string) {
    await this.access.requireCompany(user, companyId, 'EDIT');
    const bu = await this.findBusinessUnit(companyId, buId);
    await this.prisma.businessUnit.delete({ where: { id: bu.id } }); // projects keep existing (businessUnitId -> NULL)
    await this.audit.log({ actor: user, action: 'DELETE', entityType: 'BusinessUnit', entityId: buId, companyId, summary: `Deleted business unit ${bu.name}` });
    return { ok: true };
  }

  private async findBusinessUnit(companyId: string, buId: string) {
    const bu = await this.prisma.businessUnit.findFirst({ where: { id: buId, companyId } });
    if (!bu) throw new NotFoundException('Business unit not found');
    return bu;
  }

  // -------------------------------------------------------------------- members

  async listMembers(user: AuthUser, companyId: string) {
    await this.access.requireCompany(user, companyId, 'VIEW');
    return this.prisma.companyMember.findMany({
      where: { companyId },
      select: {
        id: true,
        role: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, platformRole: true, isActive: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addMember(user: AuthUser, companyId: string, dto: AddCompanyMemberDto) {
    await this.access.requireCompany(user, companyId, 'MANAGE');
    const target = await this.prisma.user.findUnique({ where: { id: dto.userId } });
    if (!target || !target.isActive) throw new BadRequestException('User not found or inactive');
    const member = await this.prisma.companyMember.create({
      data: { companyId, userId: dto.userId, role: dto.role },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    await this.audit.log({ actor: user, action: 'MEMBER_ADD', entityType: 'CompanyMember', entityId: member.id, companyId, summary: `Added ${target.name} as ${dto.role}` });
    return member;
  }

  async updateMember(user: AuthUser, companyId: string, memberId: string, dto: UpdateCompanyMemberDto) {
    await this.access.requireCompany(user, companyId, 'MANAGE');
    const member = await this.findMember(companyId, memberId);
    if (member.role === CompanyRole.OWNER && dto.role !== CompanyRole.OWNER) await this.assertNotLastOwner(companyId);
    const updated = await this.prisma.companyMember.update({ where: { id: member.id }, data: { role: dto.role } });
    await this.audit.log({ actor: user, action: 'MEMBER_ROLE', entityType: 'CompanyMember', entityId: member.id, companyId, summary: `Changed ${member.user.name} from ${member.role} to ${dto.role}` });
    return updated;
  }

  async removeMember(user: AuthUser, companyId: string, memberId: string) {
    await this.access.requireCompany(user, companyId, 'MANAGE');
    const member = await this.findMember(companyId, memberId);
    if (member.role === CompanyRole.OWNER) await this.assertNotLastOwner(companyId);
    await this.prisma.$transaction([
      // Removing someone from a company revokes every project membership they had in it.
      this.prisma.projectMember.deleteMany({ where: { companyId, userId: member.userId } }),
      this.prisma.companyMember.delete({ where: { id: member.id } }),
    ]);
    await this.audit.log({ actor: user, action: 'MEMBER_REMOVE', entityType: 'CompanyMember', entityId: member.id, companyId, summary: `Removed ${member.user.name} from company` });
    return { ok: true };
  }

  private async findMember(companyId: string, memberId: string) {
    const m = await this.prisma.companyMember.findFirst({
      where: { id: memberId, companyId },
      include: { user: { select: { name: true } } },
    });
    if (!m) throw new NotFoundException('Member not found');
    return m;
  }

  private async assertNotLastOwner(companyId: string) {
    const owners = await this.prisma.companyMember.count({ where: { companyId, role: CompanyRole.OWNER } });
    if (owners <= 1) throw new BadRequestException('A company must keep at least one owner');
  }

  // -------------------------------------------------------------------- helpers

  private companyData(dto: UpdateCompanyDto) {
    return {
      legalName: dto.legalName === '' ? null : dto.legalName,
      website: dto.website === '' ? null : dto.website,
      industry: dto.industry === '' ? null : dto.industry,
      headquarters: dto.headquarters === '' ? null : dto.headquarters,
      description: dto.description === '' ? null : dto.description,
      markets: toJson(cleanList(dto.markets)),
      locations: toJson(cleanList(dto.locations)),
      goals: toJson(cleanList(dto.goals)),
      audiences: toJson(dto.audiences),
      competitors: toJson(dto.competitors),
      brandGuidelines: toJson(dto.brandGuidelines),
      status: dto.status,
    };
  }

  private describeAccess(a: CompanyAccess) {
    return {
      level: a.level,
      role: a.role,
      isAdmin: a.isAdmin,
      canEdit: a.level === 'EDIT' || a.level === 'MANAGE',
      canManageMembers: a.level === 'MANAGE',
      canCreateProjects: a.level === 'EDIT' || a.level === 'MANAGE',
      seesAllProjects: a.seesAllProjects,
    };
  }

  private async uniqueSlug(name: string) {
    const base = slugify(name);
    let slug = base;
    for (let i = 2; await this.prisma.company.findUnique({ where: { slug }, select: { id: true } }); i++) {
      slug = `${base}-${i}`;
    }
    return slug;
  }
}
