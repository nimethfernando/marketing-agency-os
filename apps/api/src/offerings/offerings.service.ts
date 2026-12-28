import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators';
import { compact, diffChanges } from '../common/utils';
import { validateAttributes } from '../intake/intake.validator';
import { getSector } from '../intake/sectors';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfferingDto, UpdateOfferingDto } from './offerings.dto';

@Injectable()
export class OfferingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async list(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    return this.prisma.offering.findMany({
      where: { projectId, companyId: access.project.companyId },
      include: { _count: { select: { campaigns: true, tasks: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async create(user: AuthUser, projectId: string, dto: CreateOfferingDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const fields = getSector(access.project.sector).offeringFields;
    const attributes = validateAttributes(fields, dto.attributes);

    const offering = await this.prisma.offering.create({
      data: {
        companyId,
        projectId,
        name: dto.name.trim(),
        type: dto.type,
        stage: dto.stage,
        description: dto.description ?? null,
        valueProposition: dto.valueProposition ?? null,
        targetAudience: dto.targetAudience ?? null,
        pricingNotes: dto.pricingNotes ?? null,
        priceAmount: dto.priceAmount ?? null,
        currency: dto.currency ? dto.currency.toUpperCase() : null,
        attributes: attributes as Prisma.InputJsonValue,
      },
    });

    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'Offering',
      entityId: offering.id,
      companyId,
      projectId,
      summary: `Created product/offer ${offering.name}`,
    });
    return offering;
  }

  async get(user: AuthUser, projectId: string, offeringId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const offering = await this.prisma.offering.findFirst({
      where: { id: offeringId, projectId, companyId: access.project.companyId },
      include: { _count: { select: { campaigns: true, tasks: true } } },
    });
    if (!offering) throw new NotFoundException('Product/offer not found');
    return offering;
  }

  async update(user: AuthUser, projectId: string, offeringId: string, dto: UpdateOfferingDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.offering.findFirst({ where: { id: offeringId, projectId, companyId } });
    if (!before) throw new NotFoundException('Product/offer not found');

    const fields = getSector(access.project.sector).offeringFields;
    const attributes = dto.attributes === undefined ? undefined : (validateAttributes(fields, dto.attributes) as Prisma.InputJsonValue);

    const data: Prisma.OfferingUncheckedUpdateInput = compact({
      name: dto.name?.trim(),
      type: dto.type,
      stage: dto.stage,
      description: dto.description,
      valueProposition: dto.valueProposition,
      targetAudience: dto.targetAudience,
      pricingNotes: dto.pricingNotes,
      priceAmount: dto.priceAmount,
      currency: dto.currency === undefined ? undefined : dto.currency ? dto.currency.toUpperCase() : null,
      attributes,
    });

    const after = await this.prisma.offering.update({ where: { id: before.id }, data });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'Offering',
        entityId: offeringId,
        companyId,
        projectId,
        summary: `Updated product/offer ${after.name}`,
        changes,
      });
    }
    return after;
  }

  async remove(user: AuthUser, projectId: string, offeringId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const offering = await this.prisma.offering.findFirst({ where: { id: offeringId, projectId, companyId } });
    if (!offering) throw new NotFoundException('Product/offer not found');

    await this.prisma.offering.delete({ where: { id: offering.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'Offering',
      entityId: offeringId,
      companyId,
      projectId,
      summary: `Deleted product/offer ${offering.name}`,
    });
    return { ok: true };
  }
}
