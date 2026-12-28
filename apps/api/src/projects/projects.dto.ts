import { OmitType, PartialType } from '@nestjs/mapped-types';
import { BusinessStage, ProjectRole, ProjectStatus, Sector } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CUSTOMER_MODELS } from '../intake/sectors';

export class BaselineMetricDto {
  @IsString() @MaxLength(160) metric: string;
  @IsString() @MaxLength(160) value: string;
  @IsOptional() @IsString() @MaxLength(40) unit?: string;
  @IsOptional() @IsDateString() asOf?: string;
  @IsOptional() @IsString() @MaxLength(300) source?: string;
}

export class ProjectTeamMemberDto {
  @IsString() userId: string;
  @IsEnum(ProjectRole) role: ProjectRole;
}

export class CreateProjectDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsString()
  @MaxLength(32)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'code may only contain letters, numbers, - and _' })
  code?: string | null;

  @IsOptional() @IsString() businessUnitId?: string | null;

  @IsEnum(Sector) sector: Sector;

  @IsArray()
  @ArrayMinSize(1, { message: 'Select at least one customer model (B2B, B2C, …)' })
  @IsIn(CUSTOMER_MODELS as unknown as string[], { each: true })
  customerModels: string[];

  @IsOptional() @IsEnum(BusinessStage) stage?: BusinessStage;

  @IsString()
  @MinLength(5)
  @MaxLength(5000)
  objective: string;

  @IsOptional() @IsString() @MaxLength(10000) scope?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => BaselineMetricDto)
  baseline?: BaselineMetricDto[];

  @IsOptional() @IsDateString() startDate?: string | null;
  @IsOptional() @IsDateString() endDate?: string | null;
  @IsOptional() @IsEnum(ProjectStatus) status?: ProjectStatus;

  /** Adaptive intake answers – validated against the sector schema. */
  @IsOptional() @IsObject() intake?: Record<string, unknown>;

  /** Create the common + sector-specific starter tasks (default true). */
  @IsOptional() @IsBoolean() seedStarterTasks?: boolean;

  /** Create the initial structured discovery checklist (default true). */
  @IsOptional() @IsBoolean() seedDiscoveryChecklist?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ProjectTeamMemberDto)
  team?: ProjectTeamMemberDto[];
}

export class UpdateProjectDto extends PartialType(
  OmitType(CreateProjectDto, ['intake', 'seedStarterTasks', 'seedDiscoveryChecklist', 'team'] as const),
) {}

export class SaveIntakeDto {
  @IsObject() answers: Record<string, unknown>;
  @IsOptional() @IsObject() meta?: Record<string, unknown>;
}

export class UpdateProjectMemberDto {
  @IsEnum(ProjectRole) role: ProjectRole;
}
