import { PartialType } from '@nestjs/mapped-types';
import { BudgetCategory, BudgetFrequency, BudgetScenarioType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateBudgetScenarioDto {
  @IsString() @MinLength(2) @MaxLength(160) name: string;
  @IsOptional() @IsEnum(BudgetScenarioType) type?: BudgetScenarioType;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{3}$/, { message: 'currency must be a 3-letter ISO code' })
  currency?: string;

  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(120) timelineLabel?: string | null;
  @IsOptional() @IsBoolean() isSelected?: boolean;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(10000) assumptions?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(10000) activitiesSummary?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(10000) measurementApproach?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) notes?: string | null;
}

export class UpdateBudgetScenarioDto extends PartialType(CreateBudgetScenarioDto) {}

export class CreateBudgetLineItemDto {
  @IsEnum(BudgetCategory) category: BudgetCategory;
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(3000) description?: string | null;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999_999_999_999.99)
  amount: number;

  @IsOptional() @IsEnum(BudgetFrequency) frequency?: BudgetFrequency;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(120) durationMonths?: number;
  @IsOptional() @IsBoolean() isEstimate?: boolean;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(2000) notes?: string | null;
}

export class UpdateBudgetLineItemDto extends PartialType(CreateBudgetLineItemDto) {}
