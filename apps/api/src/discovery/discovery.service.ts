import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ChecklistItemStatus,
  DiscoveryCategory,
  DiscoveryEntryStatus,
  EvidenceClassification,
  EvidenceConfidence,
  TaskPriority,
  TaskType,
} from '@prisma/client';
import { AccessService, atLeast } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators';
import { compact, diffChanges, toDate } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import {
  analyzeDiscoveryGaps,
  DONE_CHECKLIST_STATUSES,
  isFieldRefFilled,
  starterChecklistFor,
} from './discovery-checklist';
import {
  CreateChecklistItemDto,
  CreateDiscoveryEntryDto,
  PromoteDiscoveryEntryDto,
  UpdateChecklistItemDto,
  UpdateDiscoveryEntryDto,
} from './discovery.dto';

const OWNER_SELECT = { id: true, name: true, email: true } as const;

@Injectable()
export class DiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async overview(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    const [project, entries, checklist] = await Promise.all([
      this.prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        select: {
          id: true,
          companyId: true,
          sector: true,
          customerModels: true,
          intake: true,
          intakeMeta: true,
          baseline: true,
          company: { select: { brandGuidelines: true, audiences: true, competitors: true } },
        },
      }),
      this.prisma.discoveryEntry.findMany({
        where: { projectId, companyId: access.project.companyId },
        include: { owner: { select: OWNER_SELECT } },
        orderBy: [{ classification: 'asc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.discoveryChecklistItem.findMany({
        where: { projectId, companyId: access.project.companyId },
        include: { owner: { select: OWNER_SELECT } },
        orderBy: [{ status: 'asc' }, { priority: 'desc' }, { createdAt: 'asc' }],
      }),
    ]);

    const gaps = analyzeDiscoveryGaps({
      sector: project.sector,
      customerModels: project.customerModels,
      intake: project.intake,
      baseline: project.baseline,
      company: project.company,
      entries,
    });

    const countsByClassification: Record<EvidenceClassification, number> = {
      CONFIRMED_CLIENT: 0,
      PUBLIC_RESEARCH: 0,
      TEAM_ASSUMPTION: 0,
      OPEN_QUESTION: 0,
    };
    for (const e of entries) {
      if (e.status !== DiscoveryEntryStatus.ARCHIVED) {
        countsByClassification[e.classification]++;
      }
    }

    const activeChecklist = checklist.filter((i) => i.status !== ChecklistItemStatus.NOT_APPLICABLE);
    const completedChecklist = activeChecklist.filter(
      (i) => i.status === ChecklistItemStatus.RECEIVED || i.status === ChecklistItemStatus.VERIFIED,
    ).length;
    const missingCount = checklist.filter(
      (i) => i.status === ChecklistItemStatus.MISSING || i.status === ChecklistItemStatus.REQUESTED,
    ).length;

    return {
      entries,
      checklist,
      gaps,
      intakeMeta: project.intakeMeta ?? {},
      countsByClassification,
      checklistProgress: {
        total: activeChecklist.length,
        completed: completedChecklist,
        missing: missingCount,
        completion: activeChecklist.length === 0 ? 100 : Math.round((completedChecklist / activeChecklist.length) * 100),
      },
      canEdit: atLeast(access.level, 'EDIT'),
    };
  }

  // ------------------------------------------------------------------ entries

  async createEntry(user: AuthUser, projectId: string, dto: CreateDiscoveryEntryDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    if (dto.ownerId) await this.assertOwner(dto.ownerId, projectId);

    const defaultStatus =
      dto.classification === EvidenceClassification.OPEN_QUESTION
        ? DiscoveryEntryStatus.OPEN
        : DiscoveryEntryStatus.ACTIVE;

    const entry = await this.prisma.discoveryEntry.create({
      data: {
        companyId,
        projectId,
        classification: dto.classification,
        category: dto.category ?? DiscoveryCategory.BACKGROUND,
        status: dto.status ?? defaultStatus,
        title: dto.title.trim(),
        content: dto.content.trim(),
        sourceLabel: dto.sourceLabel?.trim() || null,
        sourceUrl: dto.sourceUrl?.trim() || null,
        checkedAt: toDate(dto.checkedAt) ?? null,
        confidence:
          dto.confidence ??
          (dto.classification === EvidenceClassification.CONFIRMED_CLIENT
            ? EvidenceConfidence.HIGH
            : dto.classification === EvidenceClassification.TEAM_ASSUMPTION
              ? EvidenceConfidence.LOW
              : EvidenceConfidence.MEDIUM),
        resolution: dto.resolution?.trim() || null,
        ownerId: dto.ownerId || null,
        createdById: user.id,
      },
      include: { owner: { select: OWNER_SELECT } },
    });

    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'DiscoveryEntry',
      entityId: entry.id,
      companyId,
      projectId,
      summary: `Added ${entry.classification.toLowerCase().replace(/_/g, ' ')}: "${entry.title}"`,
    });
    return entry;
  }

  async updateEntry(user: AuthUser, projectId: string, entryId: string, dto: UpdateDiscoveryEntryDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.discoveryEntry.findFirst({ where: { id: entryId, projectId, companyId } });
    if (!before) throw new NotFoundException('Discovery entry not found');
    if (dto.ownerId) await this.assertOwner(dto.ownerId, projectId);

    const data = compact({
      classification: dto.classification,
      category: dto.category,
      status: dto.status,
      title: dto.title?.trim(),
      content: dto.content?.trim(),
      sourceLabel: dto.sourceLabel === undefined ? undefined : dto.sourceLabel?.trim() || null,
      sourceUrl: dto.sourceUrl === undefined ? undefined : dto.sourceUrl?.trim() || null,
      checkedAt: toDate(dto.checkedAt),
      confidence: dto.confidence,
      resolution: dto.resolution === undefined ? undefined : dto.resolution?.trim() || null,
      ownerId: dto.ownerId === undefined ? undefined : dto.ownerId || null,
    });

    const after = await this.prisma.discoveryEntry.update({
      where: { id: before.id },
      data,
      include: { owner: { select: OWNER_SELECT } },
    });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'DiscoveryEntry',
        entityId: entryId,
        companyId,
        projectId,
        summary: `Updated discovery entry "${after.title}"`,
        changes,
      });
    }
    return after;
  }

  async promoteEntry(user: AuthUser, projectId: string, entryId: string, dto: PromoteDiscoveryEntryDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const source = await this.prisma.discoveryEntry.findFirst({ where: { id: entryId, projectId, companyId } });
    if (!source) throw new NotFoundException('Discovery entry not found');

    const resolvedStatus =
      source.classification === EvidenceClassification.OPEN_QUESTION
        ? DiscoveryEntryStatus.ANSWERED
        : DiscoveryEntryStatus.VALIDATED;

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedOriginal = await tx.discoveryEntry.update({
        where: { id: source.id },
        data: { status: resolvedStatus, resolution: dto.resolution.trim() },
      });

      const promoted = await tx.discoveryEntry.create({
        data: {
          companyId,
          projectId,
          classification: dto.targetClassification,
          category: source.category,
          status: DiscoveryEntryStatus.ACTIVE,
          title: source.title,
          content: dto.resolution.trim(),
          sourceLabel: dto.sourceLabel?.trim() || source.sourceLabel || `Resolved from: ${source.title}`,
          sourceUrl: dto.sourceUrl === undefined ? source.sourceUrl : dto.sourceUrl?.trim() || null,
          checkedAt: new Date(),
          confidence: dto.confidence ?? EvidenceConfidence.HIGH,
          ownerId: source.ownerId,
          createdById: user.id,
        },
        include: { owner: { select: OWNER_SELECT } },
      });

      await this.audit.log(
        {
          actor: user,
          action: 'PROMOTE',
          entityType: 'DiscoveryEntry',
          entityId: promoted.id,
          companyId,
          projectId,
          summary: `Resolved "${source.title}" into ${dto.targetClassification}`,
        },
        tx,
      );
      return { original: updatedOriginal, promoted };
    });

    return result;
  }

  async deleteEntry(user: AuthUser, projectId: string, entryId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const entry = await this.prisma.discoveryEntry.findFirst({ where: { id: entryId, projectId, companyId } });
    if (!entry) throw new NotFoundException('Discovery entry not found');

    await this.prisma.discoveryEntry.delete({ where: { id: entry.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'DiscoveryEntry',
      entityId: entryId,
      companyId,
      projectId,
      summary: `Deleted discovery entry "${entry.title}"`,
    });
    return { ok: true };
  }

  // ----------------------------------------------------------------- checklist

  async syncChecklist(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const [project, existing, entries] = await Promise.all([
      this.prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        select: {
          sector: true,
          customerModels: true,
          intake: true,
          baseline: true,
          company: { select: { brandGuidelines: true, audiences: true, competitors: true } },
        },
      }),
      this.prisma.discoveryChecklistItem.findMany({ where: { projectId, companyId } }),
      this.prisma.discoveryEntry.findMany({
        where: { projectId, companyId },
        select: { classification: true, status: true },
      }),
    ]);

    const gaps = analyzeDiscoveryGaps({
      sector: project.sector,
      customerModels: project.customerModels,
      intake: project.intake,
      baseline: project.baseline,
      company: project.company,
      entries,
    });
    const starters = starterChecklistFor(project.sector, project.customerModels);

    const existingRefs = new Set(existing.map((i) => i.fieldRef).filter(Boolean) as string[]);
    const existingTitles = new Set(existing.map((i) => i.title.trim().toLowerCase()));

    // Mark items whose linked field is now filled as RECEIVED (unless already VERIFIED / N/A)
    const toReceiveIds: string[] = [];
    for (const item of existing) {
      if (
        item.fieldRef &&
        (item.status === ChecklistItemStatus.MISSING || item.status === ChecklistItemStatus.REQUESTED) &&
        isFieldRefFilled(item.fieldRef, project.intake, project.baseline, project.company.brandGuidelines)
      ) {
        toReceiveIds.push(item.id);
      }
    }

    const toCreate: {
      companyId: string;
      projectId: string;
      category: DiscoveryCategory;
      title: string;
      description: string;
      priority: TaskPriority;
      sourceType: string;
      fieldRef: string | null;
      status: ChecklistItemStatus;
      completedAt: Date | null;
      createdById: string;
    }[] = [];

    for (const s of starters) {
      if (s.fieldRef && existingRefs.has(s.fieldRef)) continue;
      if (existingTitles.has(s.title.toLowerCase())) continue;
      const filled = s.fieldRef
        ? isFieldRefFilled(s.fieldRef, project.intake, project.baseline, project.company.brandGuidelines)
        : false;
      toCreate.push({
        companyId,
        projectId,
        category: s.category,
        title: s.title,
        description: s.description,
        priority: s.priority,
        sourceType: s.sourceType,
        fieldRef: s.fieldRef ?? null,
        status: filled ? ChecklistItemStatus.RECEIVED : ChecklistItemStatus.MISSING,
        completedAt: filled ? new Date() : null,
        createdById: user.id,
      });
      if (s.fieldRef) existingRefs.add(s.fieldRef);
      existingTitles.add(s.title.toLowerCase());
    }

    for (const g of gaps) {
      if (!g.fieldRef) continue;
      if (existingRefs.has(g.fieldRef) || existingTitles.has(g.title.toLowerCase())) continue;
      toCreate.push({
        companyId,
        projectId,
        category: g.category,
        title: g.title,
        description: g.description,
        priority: g.priority,
        sourceType: g.sourceType,
        fieldRef: g.fieldRef,
        status: ChecklistItemStatus.MISSING,
        completedAt: null,
        createdById: user.id,
      });
      existingRefs.add(g.fieldRef);
      existingTitles.add(g.title.toLowerCase());
    }

    await this.prisma.$transaction(async (tx) => {
      if (toReceiveIds.length) {
        await tx.discoveryChecklistItem.updateMany({
          where: { id: { in: toReceiveIds }, projectId, companyId },
          data: { status: ChecklistItemStatus.RECEIVED, completedAt: new Date() },
        });
      }
      if (toCreate.length) {
        await tx.discoveryChecklistItem.createMany({ data: toCreate });
      }
    });

    if (toReceiveIds.length || toCreate.length) {
      await this.audit.log({
        actor: user,
        action: 'CHECKLIST_SYNC',
        entityType: 'DiscoveryChecklistItem',
        entityId: projectId,
        companyId,
        projectId,
        summary: `Synced discovery checklist (+${toCreate.length} added, ${toReceiveIds.length} marked received)`,
      });
    }

    return this.overview(user, projectId);
  }

  async createChecklistItem(user: AuthUser, projectId: string, dto: CreateChecklistItemDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    if (dto.ownerId) await this.assertOwner(dto.ownerId, projectId);

    const status = dto.status ?? ChecklistItemStatus.MISSING;
    const item = await this.prisma.discoveryChecklistItem.create({
      data: {
        companyId,
        projectId,
        category: dto.category,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        status,
        priority: dto.priority ?? TaskPriority.HIGH,
        sourceType: dto.sourceType?.trim() || 'CLIENT_INPUT',
        evidenceUrl: dto.evidenceUrl?.trim() || null,
        notes: dto.notes?.trim() || null,
        ownerId: dto.ownerId || null,
        dueDate: toDate(dto.dueDate) ?? null,
        completedAt: DONE_CHECKLIST_STATUSES.includes(status) ? new Date() : null,
        createdById: user.id,
      },
      include: { owner: { select: OWNER_SELECT } },
    });

    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'DiscoveryChecklistItem',
      entityId: item.id,
      companyId,
      projectId,
      summary: `Added discovery checklist item "${item.title}"`,
    });
    return item;
  }

  async updateChecklistItem(user: AuthUser, projectId: string, itemId: string, dto: UpdateChecklistItemDto) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const before = await this.prisma.discoveryChecklistItem.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!before) throw new NotFoundException('Checklist item not found');
    if (dto.ownerId) await this.assertOwner(dto.ownerId, projectId);

    let completedAt: Date | null | undefined;
    if (dto.status !== undefined && dto.status !== before.status) {
      if (DONE_CHECKLIST_STATUSES.includes(dto.status)) completedAt = new Date();
      else if (DONE_CHECKLIST_STATUSES.includes(before.status)) completedAt = null;
    }

    const data = compact({
      category: dto.category,
      title: dto.title?.trim(),
      description: dto.description === undefined ? undefined : dto.description?.trim() || null,
      status: dto.status,
      priority: dto.priority,
      sourceType: dto.sourceType === undefined ? undefined : dto.sourceType?.trim() || null,
      evidenceUrl: dto.evidenceUrl === undefined ? undefined : dto.evidenceUrl?.trim() || null,
      notes: dto.notes === undefined ? undefined : dto.notes?.trim() || null,
      ownerId: dto.ownerId === undefined ? undefined : dto.ownerId || null,
      dueDate: toDate(dto.dueDate),
      completedAt,
    });

    const after = await this.prisma.discoveryChecklistItem.update({
      where: { id: before.id },
      data,
      include: { owner: { select: OWNER_SELECT } },
    });
    const changes = diffChanges(before, after, Object.keys(data));
    if (Object.keys(changes).length) {
      await this.audit.log({
        actor: user,
        action: 'UPDATE',
        entityType: 'DiscoveryChecklistItem',
        entityId: itemId,
        companyId,
        projectId,
        summary: `Updated checklist item "${after.title}"`,
        changes,
      });
    }
    return after;
  }

  async deleteChecklistItem(user: AuthUser, projectId: string, itemId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const item = await this.prisma.discoveryChecklistItem.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!item) throw new NotFoundException('Checklist item not found');

    await this.prisma.discoveryChecklistItem.delete({ where: { id: item.id } });
    await this.audit.log({
      actor: user,
      action: 'DELETE',
      entityType: 'DiscoveryChecklistItem',
      entityId: itemId,
      companyId,
      projectId,
      summary: `Deleted checklist item "${item.title}"`,
    });
    return { ok: true };
  }

  async createTaskFromChecklistItem(user: AuthUser, projectId: string, itemId: string) {
    const access = await this.access.requireProject(user, projectId, 'EDIT');
    const companyId = access.project.companyId;
    const item = await this.prisma.discoveryChecklistItem.findFirst({ where: { id: itemId, projectId, companyId } });
    if (!item) throw new NotFoundException('Checklist item not found');

    const task = await this.prisma.$transaction(async (tx) => {
      const created = await tx.task.create({
        data: {
          companyId,
          projectId,
          title: `Discovery: ${item.title}`.slice(0, 200),
          description: item.description ?? item.notes ?? null,
          type: item.sourceType === 'ACCOUNT_ACCESS' ? TaskType.ADMIN : TaskType.RESEARCH,
          priority: item.priority,
          assigneeId: item.ownerId,
          dueDate: item.dueDate,
          createdById: user.id,
        },
      });
      if (item.status === ChecklistItemStatus.MISSING) {
        await tx.discoveryChecklistItem.update({
          where: { id: item.id },
          data: { status: ChecklistItemStatus.IN_PROGRESS },
        });
      }
      await this.audit.log(
        {
          actor: user,
          action: 'CREATE',
          entityType: 'Task',
          entityId: created.id,
          companyId,
          projectId,
          summary: `Created discovery task from checklist: "${item.title}"`,
        },
        tx,
      );
      return created;
    });
    return task;
  }

  private async assertOwner(userId: string, projectId: string) {
    const level = await this.access.levelForUserId(userId, projectId);
    if (level === 'NONE') {
      throw new BadRequestException('Owner must be an active member of this project');
    }
  }
}
