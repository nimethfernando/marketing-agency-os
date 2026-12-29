import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CredentialScope } from '@prisma/client';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators';
import { compact } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from './crypto.service';

export class CreateCredentialDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  provider: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  label: string;

  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(200) accountIdentifier?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) permissionsNote?: string | null;

  @IsString()
  @MinLength(4, { message: 'Secret/API key must be at least 4 characters' })
  @MaxLength(4000)
  secret: string;
}

export class UpdateCredentialDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) provider?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) label?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(200) accountIdentifier?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) permissionsNote?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(4000)
  secret?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

const PUBLIC_CREDENTIAL_SELECT = {
  id: true,
  scope: true,
  companyId: true,
  projectId: true,
  provider: true,
  label: true,
  accountIdentifier: true,
  permissionsNote: true,
  secretHint: true,
  isActive: true,
  lastVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class CredentialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
  ) {}

  listAgency() {
    return this.prisma.credentialSecret.findMany({
      where: { scope: CredentialScope.AGENCY },
      select: PUBLIC_CREDENTIAL_SELECT,
      orderBy: [{ provider: 'asc' }, { label: 'asc' }],
    });
  }

  async createAgency(actor: AuthUser, dto: CreateCredentialDto) {
    const item = await this.prisma.credentialSecret.create({
      data: {
        scope: CredentialScope.AGENCY,
        provider: dto.provider.trim(),
        label: dto.label.trim(),
        accountIdentifier: dto.accountIdentifier?.trim() || null,
        permissionsNote: dto.permissionsNote?.trim() || null,
        encryptedSecret: this.crypto.encrypt(dto.secret.trim()),
        secretHint: this.crypto.mask(dto.secret),
        createdById: actor.id,
      },
      select: PUBLIC_CREDENTIAL_SELECT,
    });
    await this.audit.log({
      actor,
      action: 'CREDENTIAL_CREATE',
      entityType: 'CredentialSecret',
      entityId: item.id,
      summary: `Stored agency credential for ${item.provider} (${item.label})`,
    });
    return item;
  }

  async updateAgency(actor: AuthUser, id: string, dto: UpdateCredentialDto) {
    const existing = await this.prisma.credentialSecret.findFirst({
      where: { id, scope: CredentialScope.AGENCY },
    });
    if (!existing) throw new NotFoundException('Credential not found');
    const updated = await this.prisma.credentialSecret.update({
      where: { id: existing.id },
      data: compact({
        provider: dto.provider?.trim(),
        label: dto.label?.trim(),
        accountIdentifier: dto.accountIdentifier === undefined ? undefined : dto.accountIdentifier?.trim() || null,
        permissionsNote: dto.permissionsNote === undefined ? undefined : dto.permissionsNote?.trim() || null,
        encryptedSecret: dto.secret ? this.crypto.encrypt(dto.secret.trim()) : undefined,
        secretHint: dto.secret ? this.crypto.mask(dto.secret) : undefined,
        isActive: dto.isActive,
      }),
      select: PUBLIC_CREDENTIAL_SELECT,
    });
    await this.audit.log({
      actor,
      action: dto.secret ? 'CREDENTIAL_ROTATE' : 'CREDENTIAL_UPDATE',
      entityType: 'CredentialSecret',
      entityId: id,
      summary: `Updated agency credential ${updated.provider} (${updated.label})`,
    });
    return updated;
  }

  async removeAgency(actor: AuthUser, id: string) {
    const existing = await this.prisma.credentialSecret.findFirst({
      where: { id, scope: CredentialScope.AGENCY },
    });
    if (!existing) throw new NotFoundException('Credential not found');
    await this.prisma.credentialSecret.delete({ where: { id: existing.id } });
    await this.audit.log({
      actor,
      action: 'CREDENTIAL_DELETE',
      entityType: 'CredentialSecret',
      entityId: id,
      summary: `Revoked agency credential ${existing.provider} (${existing.label})`,
    });
    return { ok: true };
  }

  // ------------------------------------------------------------------ company

  async listCompany(user: AuthUser, companyId: string) {
    await this.access.requireCompany(user, companyId, 'VIEW');
    return this.prisma.credentialSecret.findMany({
      where: { scope: CredentialScope.COMPANY, companyId },
      select: PUBLIC_CREDENTIAL_SELECT,
      orderBy: [{ provider: 'asc' }, { label: 'asc' }],
    });
  }

  async createCompany(user: AuthUser, companyId: string, dto: CreateCredentialDto) {
    await this.access.requireCompany(user, companyId, 'MANAGE');
    const item = await this.prisma.credentialSecret.create({
      data: {
        scope: CredentialScope.COMPANY,
        companyId,
        provider: dto.provider.trim(),
        label: dto.label.trim(),
        accountIdentifier: dto.accountIdentifier?.trim() || null,
        permissionsNote: dto.permissionsNote?.trim() || null,
        encryptedSecret: this.crypto.encrypt(dto.secret.trim()),
        secretHint: this.crypto.mask(dto.secret),
        createdById: user.id,
      },
      select: PUBLIC_CREDENTIAL_SELECT,
    });
    await this.audit.log({
      actor: user,
      action: 'CREDENTIAL_CREATE',
      entityType: 'CredentialSecret',
      entityId: item.id,
      companyId,
      summary: `Stored company credential for ${item.provider} (${item.label})`,
    });
    return item;
  }

  async removeCompany(user: AuthUser, companyId: string, id: string) {
    await this.access.requireCompany(user, companyId, 'MANAGE');
    const existing = await this.prisma.credentialSecret.findFirst({
      where: { id, scope: CredentialScope.COMPANY, companyId },
    });
    if (!existing) throw new NotFoundException('Credential not found');
    await this.prisma.credentialSecret.delete({ where: { id: existing.id } });
    await this.audit.log({
      actor: user,
      action: 'CREDENTIAL_DELETE',
      entityType: 'CredentialSecret',
      entityId: id,
      companyId,
      summary: `Removed company credential ${existing.provider} (${existing.label})`,
    });
    return { ok: true };
  }

  // ------------------------------------------------------------------ project

  async listProject(user: AuthUser, projectId: string) {
    const access = await this.access.requireProject(user, projectId, 'VIEW');
    return this.prisma.credentialSecret.findMany({
      where: { scope: CredentialScope.PROJECT, projectId, companyId: access.project.companyId },
      select: PUBLIC_CREDENTIAL_SELECT,
      orderBy: [{ provider: 'asc' }, { label: 'asc' }],
    });
  }

  async createProject(user: AuthUser, projectId: string, dto: CreateCredentialDto) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const companyId = access.project.companyId;
    const item = await this.prisma.credentialSecret.create({
      data: {
        scope: CredentialScope.PROJECT,
        companyId,
        projectId,
        provider: dto.provider.trim(),
        label: dto.label.trim(),
        accountIdentifier: dto.accountIdentifier?.trim() || null,
        permissionsNote: dto.permissionsNote?.trim() || null,
        encryptedSecret: this.crypto.encrypt(dto.secret.trim()),
        secretHint: this.crypto.mask(dto.secret),
        createdById: user.id,
      },
      select: PUBLIC_CREDENTIAL_SELECT,
    });
    await this.audit.log({
      actor: user,
      action: 'CREDENTIAL_CREATE',
      entityType: 'CredentialSecret',
      entityId: item.id,
      companyId,
      projectId,
      summary: `Stored project credential for ${item.provider} (${item.label})`,
    });
    return item;
  }

  async updateProject(user: AuthUser, projectId: string, id: string, dto: UpdateCredentialDto) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const companyId = access.project.companyId;
    const existing = await this.prisma.credentialSecret.findFirst({
      where: { id, scope: CredentialScope.PROJECT, projectId, companyId },
    });
    if (!existing) throw new NotFoundException('Credential not found');
    const updated = await this.prisma.credentialSecret.update({
      where: { id: existing.id },
      data: compact({
        provider: dto.provider?.trim(),
        label: dto.label?.trim(),
        accountIdentifier: dto.accountIdentifier === undefined ? undefined : dto.accountIdentifier?.trim() || null,
        permissionsNote: dto.permissionsNote === undefined ? undefined : dto.permissionsNote?.trim() || null,
        encryptedSecret: dto.secret ? this.crypto.encrypt(dto.secret.trim()) : undefined,
        secretHint: dto.secret ? this.crypto.mask(dto.secret) : undefined,
        isActive: dto.isActive,
      }),
      select: PUBLIC_CREDENTIAL_SELECT,
    });
    await this.audit.log({
      actor: user,
      action: dto.secret ? 'CREDENTIAL_ROTATE' : 'CREDENTIAL_UPDATE',
      entityType: 'CredentialSecret',
      entityId: id,
      companyId,
      projectId,
      summary: `Updated project credential ${updated.provider} (${updated.label})`,
    });
    return updated;
  }

  async removeProject(user: AuthUser, projectId: string, id: string) {
    const access = await this.access.requireProject(user, projectId, 'MANAGE');
    const companyId = access.project.companyId;
    const existing = await this.prisma.credentialSecret.findFirst({
      where: { id, scope: CredentialScope.PROJECT, projectId, companyId },
    });
    if (!existing) throw new NotFoundException('Credential not found');
    await this.prisma.credentialSecret.delete({ where: { id: existing.id } });
    await this.audit.log({
      actor: user,
      action: 'CREDENTIAL_DELETE',
      entityType: 'CredentialSecret',
      entityId: id,
      companyId,
      projectId,
      summary: `Revoked project credential ${existing.provider} (${existing.label})`,
    });
    return { ok: true };
  }

  /** Internal helper: gathers plaintext secrets scoped to a project/company/agency so AI prompts can scrub them. */
  async getPlaintextSecretsForScrubbing(companyId?: string | null, projectId?: string | null): Promise<string[]> {
    const rows = await this.prisma.credentialSecret.findMany({
      where: {
        isActive: true,
        OR: [
          { scope: CredentialScope.AGENCY },
          ...(companyId ? [{ scope: CredentialScope.COMPANY, companyId }] : []),
          ...(projectId ? [{ scope: CredentialScope.PROJECT, projectId }] : []),
        ],
      },
      select: { encryptedSecret: true },
    });
    const out: string[] = [];
    for (const r of rows) {
      try {
        out.push(this.crypto.decrypt(r.encryptedSecret));
      } catch {
        // ignore undecryptable legacy records
      }
    }
    return out;
  }

  /**
   * Internal-only helper for Website Connections: fetches & decrypts a credential strictly scoped
   * to the same companyId (never agency-wide or cross-company).
   */
  async getScopedDecryptedCredential(companyId: string, projectId: string, credentialId: string) {
    const row = await this.prisma.credentialSecret.findFirst({
      where: {
        id: credentialId,
        companyId,
        isActive: true,
        OR: [{ scope: CredentialScope.COMPANY }, { scope: CredentialScope.PROJECT, projectId }],
      },
    });
    if (!row) {
      throw new BadRequestException(
        'Credential not found, inactive, or not isolated to this company/project workspace',
      );
    }
    let plaintextSecret: string;
    try {
      plaintextSecret = this.crypto.decrypt(row.encryptedSecret);
    } catch {
      throw new BadRequestException('Stored credential could not be decrypted with current key');
    }
    return {
      id: row.id,
      scope: row.scope,
      provider: row.provider,
      label: row.label,
      accountIdentifier: row.accountIdentifier,
      secretHint: row.secretHint,
      plaintextSecret,
    };
  }
}

export function parseCredentialLoginPayload(accountIdentifier: string | null | undefined, plaintextSecret: string) {
  const trimmed = plaintextSecret.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      return {
        email: typeof parsed.email === 'string' ? parsed.email.trim() : accountIdentifier?.trim() || undefined,
        password: typeof parsed.password === 'string' ? parsed.password : undefined,
        token: typeof parsed.token === 'string' ? parsed.token.trim() : undefined,
      };
    } catch {
      // fall through as raw secret
    }
  }
  if (accountIdentifier?.trim()) {
    return { email: accountIdentifier.trim(), password: trimmed, token: trimmed };
  }
  return { token: trimmed };
}
