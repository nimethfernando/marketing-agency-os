import { PartialType } from '@nestjs/mapped-types';
import {
  ApprovalEntityType,
  ApprovalStatus,
  DecisionStatus,
  MilestoneStatus,
  Sector,
  TaskPriority,
  TaskType,
  WorkflowPhase,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class CreateMilestoneDto {
  @IsOptional() @IsEnum(WorkflowPhase) phase?: WorkflowPhase;
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) description?: string | null;
  @IsOptional() @IsEnum(MilestoneStatus) status?: MilestoneStatus;
  @IsOptional() @IsEnum(TaskPriority) priority?: TaskPriority;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() startDate?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() dueDate?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() ownerId?: string | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(1000) sortOrder?: number;
}

export class UpdateMilestoneDto extends PartialType(CreateMilestoneDto) {}

export class CreateDecisionDto {
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsString() @MinLength(2) @MaxLength(10000) context: string;
  @IsString() @MinLength(2) @MaxLength(10000) decisionMade: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) rationale?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) alternatives?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) impact?: string | null;
  @IsOptional() @IsEnum(DecisionStatus) status?: DecisionStatus;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() decidedAt?: string | null;
}

export class UpdateDecisionDto extends PartialType(CreateDecisionDto) {}

export class CreateApprovalDto {
  @IsOptional() @IsEnum(ApprovalEntityType) entityType?: ApprovalEntityType;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() entityId?: string | null;
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) summary?: string | null;
  @IsOptional() @IsEnum(ApprovalStatus) status?: ApprovalStatus;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(160) clientContact?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) clientFeedback?: string | null;
}

export class UpdateApprovalDto extends PartialType(CreateApprovalDto) {}

export class TemplateMilestoneDto {
  @IsEnum(WorkflowPhase) phase: WorkflowPhase;
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(365) offsetDays?: number;
}

export class TemplateTaskDto {
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsOptional() @IsEnum(TaskType) type?: TaskType;
  @IsOptional() @IsEnum(TaskPriority) priority?: TaskPriority;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100) milestoneIndex?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(365) offsetDays?: number;
}

export class CreateWorkflowTemplateDto {
  @IsString() @MinLength(2) @MaxLength(160) name: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsEnum(Sector) sector?: Sector;

  @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => TemplateMilestoneDto)
  milestones: TemplateMilestoneDto[];

  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => TemplateTaskDto)
  tasks: TemplateTaskDto[];
}

export class ApplyTemplateDto {
  @IsOptional() @IsDateString() startDate?: string;
}
