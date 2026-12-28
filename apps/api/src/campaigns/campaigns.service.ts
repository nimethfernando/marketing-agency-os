import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CampaignStatus, Prisma } from '@prisma/client';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators';
import { cleanList, toJson } from '../common/json';
import { assertDateRange, compact, diffChanges, toDate } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCampaignDto, UpdateCampaignDto } from './campaigns.dto';

@Injectable()
export class CampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async list(user: AuthUser, projectId: string, filters: { status?: string; offeringId?: string }) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const where: Prisma.CampaignWhereInput = {
      projectId,
      companyId: access.project.companyId,
      ...(filters.status ? { status: filters.status as CampaignStatus } : {}),
      ...(filters.offeringId ? { offeringId: filters.offeringId === 'none' ? null : filters.offeringId } : {}),
    };
    return this.prisma.campaign.findMany({
      where,
      include: {
        offering: { select: { id: true, name: true, type: true } },
        _count: { select: { tasks: true } },
      },
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
    });
  }

  async create(user: AuthUser, projectId: string, dto: CreateCampaignDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    if (dto.offeringId) await this.assertOffering(companyId, projectId, dto.offeringId);

    const channels = cleanList(dto.channels) ?? [];
    if (!channels.length) throw new BadRequestException('Select at least one channel');

    const startDate = toDate(dto.startDate);
    const endDate = toDate(dto.endDate);
    assertDateRange(startDate, endDate);

    const campaign = await this.prisma.campaign.create({
      data: {
        companyId,
        projectId,
        offeringId: dto.offeringId || null,
        name: dto.name.trim(),
        objective: dto.objective,
        channels: channels as Prisma.InputJsonValue,
        audience: dto.audience ?? null,
        keyMessage: dto.keyMessage ?? null,
        kpis: toJson(cleanList(dto.kpis)),
        status: dto.status,
        startDate,
        endDate,
        budgetAmount: dto.budgetAmount ?? null,
        currency: dto.currency ? dto.currency.toUpperCase() : null,
      },
      include: { offering: { select: { id: true, name: true, type: true } } },
    });

    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'Campaign',
      entityId: campaign.id,
      companyId,
      projectId,
      summary: `Created campaign ${campaign.name}`,
    });
    return campaign;
  }

  async get(user: AuthUser, projectId: string, campaignId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const campaign = await this.prisma.campaign.findFirst({
      where: { id: campaignId, projectId, companyId: access.project.companyId },
      include: {
        offering: { select: { id: true, name: true, type: true } },
        _count: { select: { tasks: true } },
      },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return campaign;
  }

  async update(user: AuthUser, projectId: string, campaignId: string, dto: UpdateCampaignDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.campaign.findFirst({ where: { id: campaignId, projectId, companyId } });
    if (!before) throw new NotFoundException('Campaign not found');

    if (dto.offeringId) await this.assertOffering(companyId, projectId, dto.offeringId);

    const channels = dto.channels === undefined ? undefined : cleanList(dto.channels);
    if (channels !== undefined && !channels.length) throw new BadRequestException('Select at least one channel');

    const startDate = toDate(dto.startDate);
    const endDate = toDate(dto.endDate);
    assertDateRange(startDate === undefined ? before.startDate : startDate, endDate === undefined ? before.endDate : endDate);

    const data: Prisma.CampaignUncheckedUpdateInput = compact({
      name: dto.name?.trim(),
      offeringId: dto.offeringId === undefined ? undefined : dto.offeringId || null,
      objective: dto.objective,
      channels: channels as Prisma.InputJsonValue | undefined,
      audience: dto.audience,
      keyMessage: dto.keyMessage,
      kpis: toJson(cleanList(dto.kpis)),
      status: dto.status,
      startDate,
      endDate,
      budgetAmount: dto.budgetAmount,
      currency: dto.currency === undefined ? undefined : dto.currency ? dto.currency.toUpperCase() : null,
    });

    const after = await this.prisma.campaign.update({
      where: { id: before.id },
      data,
      include: { offering: { select: { id: true, name: true, type: true } } },
    });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'Campaign',
        entityId: campaignId,
        companyId,
        projectId,
        summary: `Updated campaign ${after.name}`,
        changes,
      });
    }
    return after;
  }

  async remove(user: AuthUser, projectId: string, campaignId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const campaign = await this.prisma.campaign.findFirst({ where: { id: campaignId, projectId, companyId } });
    if (!campaign) throw new NotFoundException('Campaign not found');

    await this.prisma.campaign.delete({ where: { id: campaign.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'Campaign',
      entityId: campaignId,
      companyId,
      projectId,
      summary: `Deleted campaign ${campaign.name}`,
    });
    return { ok: true };
  }

  private async assertOffering(companyId: string, projectId: string, offeringId: string) {
    const exists = await this.prisma.offering.findFirst({
      where: { id: offeringId, projectId, companyId },
      select: { id: true },
    });
    if (!exists) throw new BadRequestException('Product/offer does not belong to this project');
  }
}
