import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditEntry {
  actor: Pick<AuthUser, 'id' | 'name'> | null;
  action: string; // CREATE | UPDATE | DELETE | MEMBER_ADD | ...
  entityType: string; // Company | BusinessUnit | Project | Offering | Campaign | Task | ...
  entityId: string;
  companyId?: string | null;
  projectId?: string | null;
  summary?: string;
  changes?: unknown;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Never throws: an audit failure must not break the user's action, but it is logged. */
  async log(entry: AuditEntry, tx?: Prisma.TransactionClient) {
    try {
      const client = tx ?? this.prisma;
      await client.auditLog.create({
        data: {
          actorId: entry.actor?.id ?? null,
          actorName: entry.actor?.name ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          companyId: entry.companyId ?? null,
          projectId: entry.projectId ?? null,
          summary: entry.summary?.slice(0, 500),
          changes:
            entry.changes === undefined || entry.changes === null
              ? Prisma.JsonNull
              : (JSON.parse(JSON.stringify(entry.changes)) as Prisma.InputJsonValue),
        },
      });
    } catch (err) {
      this.logger.error(`Failed to write audit log: ${(err as Error).message}`);
    }
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
