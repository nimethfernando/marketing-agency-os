import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { PlatformRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { BCRYPT_ROUNDS } from '../auth/auth.service';
import { AdminOnly, AuthUser, CurrentUser } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';

class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @IsString()
  @MinLength(10, { message: 'Password must be at least 10 characters' })
  @MaxLength(200)
  password: string;

  @IsOptional()
  @IsEnum(PlatformRole)
  platformRole?: PlatformRole;
}

class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsEnum(PlatformRole)
  platformRole?: PlatformRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(10, { message: 'Password must be at least 10 characters' })
  @MaxLength(200)
  password?: string;
}

const PUBLIC_USER = {
  id: true,
  email: true,
  name: true,
  platformRole: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.prisma.user.findMany({
      select: { ...PUBLIC_USER, _count: { select: { companyMemberships: true } } },
      orderBy: { name: 'asc' },
    });
  }

  /** Minimal directory of active team members (for pickers). */
  directory() {
    return this.prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true, email: true, platformRole: true },
      orderBy: { name: 'asc' },
    });
  }

  async create(actor: AuthUser, dto: CreateUserDto) {
    const user = await this.prisma.user.create({
      data: {
        email: dto.email.trim().toLowerCase(),
        name: dto.name.trim(),
        passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
        platformRole: dto.platformRole ?? PlatformRole.MEMBER,
      },
      select: PUBLIC_USER,
    });
    await this.audit.log({ actor, action: 'CREATE', entityType: 'User', entityId: user.id, summary: `Created user ${user.email}` });
    return user;
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto) {
    if (id === actor.id && (dto.isActive === false || dto.platformRole === PlatformRole.MEMBER)) {
      throw new BadRequestException('You cannot deactivate or demote your own account');
    }
    const revoke = dto.password !== undefined || dto.isActive === false || dto.platformRole !== undefined;
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        platformRole: dto.platformRole,
        isActive: dto.isActive,
        passwordHash: dto.password ? await bcrypt.hash(dto.password, BCRYPT_ROUNDS) : undefined,
        tokenVersion: revoke ? { increment: 1 } : undefined,
      },
      select: PUBLIC_USER,
    });
    const changed = Object.keys(dto).filter((k) => k !== 'password');
    await this.audit.log({
      actor,
      action: 'UPDATE',
      entityType: 'User',
      entityId: id,
      summary: `Updated user ${user.email}${dto.password ? ' (password reset)' : ''}`,
      changes: { fields: changed },
    });
    return user;
  }
}

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('directory')
  directory() {
    return this.users.directory();
  }

  @AdminOnly()
  @Get()
  list() {
    return this.users.list();
  }

  @AdminOnly()
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateUserDto) {
    return this.users.create(user, dto);
  }

  @AdminOnly()
  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(user, id, dto);
  }
}

@Module({ controllers: [UsersController], providers: [UsersService] })
export class UsersModule {}
