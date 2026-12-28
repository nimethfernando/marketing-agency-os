import { PartialType } from '@nestjs/mapped-types';
import { BusinessUnitType, CompanyRole, CompanyStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class AudienceDto {
  @IsString()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}

export class CompetitorDto {
  @IsString()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class BrandGuidelinesDto {
  @IsOptional() @IsString() @MaxLength(2000) voice?: string;
  @IsOptional() @IsString() @MaxLength(2000) tone?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) colors?: string[];
  @IsOptional() @IsString() @MaxLength(1000) typography?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) dos?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) donts?: string[];
  @IsOptional() @IsString() @MaxLength(1000) assetsUrl?: string;
  @IsOptional() @IsString() @MaxLength(5000) notes?: string;
}

export class CreateCompanyDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsUrl({ require_protocol: true }, { message: 'website must be a full URL including https://' })
  @MaxLength(500)
  website?: string | null;

  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(200) legalName?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(160) industry?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(200) headquarters?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(10000) description?: string | null;

  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) markets?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) locations?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) goals?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => AudienceDto)
  audiences?: AudienceDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CompetitorDto)
  competitors?: CompetitorDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => BrandGuidelinesDto)
  brandGuidelines?: BrandGuidelinesDto;

  @IsOptional() @IsEnum(CompanyStatus) status?: CompanyStatus;
}

export class UpdateCompanyDto extends PartialType(CreateCompanyDto) {}

export class CreateBusinessUnitDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @IsOptional() @IsEnum(BusinessUnitType) type?: BusinessUnitType;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) markets?: string[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateBusinessUnitDto extends PartialType(CreateBusinessUnitDto) {}

export class AddCompanyMemberDto {
  @IsString()
  userId: string;

  @IsEnum(CompanyRole)
  role: CompanyRole;
}

export class UpdateCompanyMemberDto {
  @IsEnum(CompanyRole)
  role: CompanyRole;
}
