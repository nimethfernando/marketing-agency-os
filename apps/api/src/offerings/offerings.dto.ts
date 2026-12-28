import { PartialType } from '@nestjs/mapped-types';
import { OfferingStage, OfferingType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateOfferingDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @IsEnum(OfferingType)
  type: OfferingType;

  @IsOptional()
  @IsEnum(OfferingStage)
  stage?: OfferingStage;

  @IsOptional() @IsString() @MaxLength(10000) description?: string | null;
  @IsOptional() @IsString() @MaxLength(5000) valueProposition?: string | null;
  @IsOptional() @IsString() @MaxLength(5000) targetAudience?: string | null;
  @IsOptional() @IsString() @MaxLength(500) pricingNotes?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999_999_999_999.99)
  priceAmount?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Matches(/^[A-Za-z]{3}$/, { message: 'currency must be a 3-letter ISO code (e.g. USD)' })
  currency?: string | null;

  /** Sector-specific attributes validated against SectorDefinition.offeringFields */
  @IsOptional()
  @IsObject()
  attributes?: Record<string, unknown>;
}

export class UpdateOfferingDto extends PartialType(CreateOfferingDto) {}
