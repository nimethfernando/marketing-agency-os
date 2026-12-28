import { PartialType } from '@nestjs/mapped-types';
import { AiProviderType, PromptCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class CreateAiProviderDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;

  @IsEnum(AiProviderType) providerType: AiProviderType;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsUrl({ require_protocol: true }, { message: 'baseUrl must include https:// or http://' })
  @MaxLength(500)
  baseUrl?: string | null;

  @IsString() @MinLength(2) @MaxLength(120) defaultModel: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(40) @IsString({ each: true }) availableModels: string[];

  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsString() @MinLength(4) @MaxLength(4000) apiKey?: string | null;
  @IsOptional() @IsBoolean() isFreeTier?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) priorityOrder?: number;
  @IsOptional() @IsBoolean() isEnabled?: boolean;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(2000) notes?: string | null;
}

export class UpdateAiProviderDto extends PartialType(CreateAiProviderDto) {}

export class CreatePromptTemplateDto {
  @IsOptional() @IsString() projectId?: string;
  @IsString() @MinLength(2) @MaxLength(160) title: string;
  @IsOptional() @IsEnum(PromptCategory) category?: PromptCategory;
  @IsOptional() @IsString() @MaxLength(400) description?: string;
  @IsOptional() @IsString() @MaxLength(5000) systemPrompt?: string;
  @IsString() @MinLength(5) @MaxLength(20000) userPromptTemplate: string;
  @IsOptional() @IsString() @MaxLength(120) preferredModel?: string;
}

export class SuppliedSourceDto {
  @IsString() @MinLength(1) @MaxLength(160) name: string;
  @IsString() @MinLength(1) @MaxLength(25000) content: string;
}

export class RunAiTaskDto {
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() providerId?: string;
  @IsOptional() @IsString() @MaxLength(120) model?: string;
  @IsOptional() @IsString() promptTemplateId?: string;
  @IsString() @MinLength(2) @MaxLength(200) taskTitle: string;
  @IsString() @MinLength(2) @MaxLength(20000) prompt: string;
  @IsOptional() @IsBoolean() includeProjectKnowledge?: boolean;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) knowledgeSections?: string[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => SuppliedSourceDto)
  suppliedSources?: SuppliedSourceDto[];
  @IsOptional() @IsBoolean() usedExternalResearch?: boolean;
  @IsOptional() @IsBoolean() allowFallback?: boolean;
}
