import { PartialType } from '@nestjs/mapped-types';
import {
  ChecklistItemStatus,
  DiscoveryCategory,
  DiscoveryEntryStatus,
  EvidenceClassification,
  EvidenceConfidence,
  TaskPriority,
} from '@prisma/client';
import { IsDateString, IsEnum, IsIn, IsOptional, IsString, IsUrl, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class CreateDiscoveryEntryDto {
  @IsEnum(EvidenceClassification)
  classification: EvidenceClassification;

  @IsOptional()
  @IsEnum(DiscoveryCategory)
  category?: DiscoveryCategory;

  @IsOptional()
  @IsEnum(DiscoveryEntryStatus)
  status?: DiscoveryEntryStatus;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @IsString()
  @MinLength(2)
  @MaxLength(10000)
  content: string;

  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(300) sourceLabel?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsUrl({ require_protocol: true }, { message: 'sourceUrl must include https:// or http://' })
  @MaxLength(1000)
  sourceUrl?: string | null;

  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() checkedAt?: string | null;

  @IsOptional()
  @IsEnum(EvidenceConfidence)
  confidence?: EvidenceConfidence;

  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(10000) resolution?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() ownerId?: string | null;
}

export class UpdateDiscoveryEntryDto extends PartialType(CreateDiscoveryEntryDto) {}

export class PromoteDiscoveryEntryDto {
  @IsIn([EvidenceClassification.CONFIRMED_CLIENT, EvidenceClassification.PUBLIC_RESEARCH])
  targetClassification: 'CONFIRMED_CLIENT' | 'PUBLIC_RESEARCH';

  @IsString()
  @MinLength(2)
  @MaxLength(10000)
  resolution: string;

  @IsOptional() @IsString() @MaxLength(300) sourceLabel?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsUrl({ require_protocol: true }, { message: 'sourceUrl must include https:// or http://' })
  @MaxLength(1000)
  sourceUrl?: string | null;

  @IsOptional()
  @IsEnum(EvidenceConfidence)
  confidence?: EvidenceConfidence;
}

export class CreateChecklistItemDto {
  @IsEnum(DiscoveryCategory)
  category: DiscoveryCategory;

  @IsString()
  @MinLength(2)
  @MaxLength(240)
  title: string;

  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) description?: string | null;
  @IsOptional() @IsEnum(ChecklistItemStatus) status?: ChecklistItemStatus;
  @IsOptional() @IsEnum(TaskPriority) priority?: TaskPriority;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(40) sourceType?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsUrl({ require_protocol: true }, { message: 'evidenceUrl must include https:// or http://' })
  @MaxLength(1000)
  evidenceUrl?: string | null;

  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) notes?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() ownerId?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() dueDate?: string | null;
}

export class UpdateChecklistItemDto extends PartialType(CreateChecklistItemDto) {}
