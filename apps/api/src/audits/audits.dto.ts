import { PartialType } from '@nestjs/mapped-types';
import { AuditDimension, AuditFindingStatus, AuditSeverity, EvidenceConfidence } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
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
} from 'class-validator';

export const AUDIT_DIMENSION_META: Record<
  AuditDimension,
  { label: string; description: string; criteria: string }
> = {
  WEBSITE_UX: {
    label: 'Website, UX & Conversion Paths',
    description: 'Functionality, content clarity, mobile UX, conversion paths, and technical issues.',
    criteria: '85–100: fast, clear journey & tracking | 70–84: usable with minor friction | <70: broken/unclear conversion paths',
  },
  SEO_SEARCH: {
    label: 'Search Presence & Organic SEO',
    description: 'Search visibility, keyword coverage, indexability, and organic content footprint.',
    criteria: '85–100: strong non-brand ranking & structured content | 70–84: indexed basics | <70: poor discoverability',
  },
  BRAND_MESSAGING: {
    label: 'Brand Positioning & Messaging',
    description: 'Value proposition clarity, visual/voice consistency, and public perception.',
    criteria: '85–100: differentiated & consistent | 70–84: clear offer, minor drift | <70: generic or contradictory claims',
  },
  REVIEWS_REPUTATION: {
    label: 'Reviews, Feedback & Reputation',
    description: 'Customer reviews, recurring complaints, response quality, and trust risks.',
    criteria: '85–100: high volume/rating & responsive | 70–84: mixed/thin volume | <70: unresolved complaints',
  },
  SOCIAL_COMMUNITY: {
    label: 'Social Presence & Community Health',
    description: 'Channel activity, content quality, audience engagement, and community health.',
    criteria: '85–100: consistent, engaged audience | 70–84: active but low interaction | <70: dormant or misaligned',
  },
  LISTINGS_DEMAND: {
    label: 'Listings, Marketplaces & Demand Signals',
    description: 'Directories, app stores, marketplaces, Google Business Profile, and public demand.',
    criteria: '85–100: complete verified profiles | 70–84: partial coverage | <70: outdated/unclaimed listings',
  },
  COMPETITOR_VISIBILITY: {
    label: 'Competitor Visibility & Offers',
    description: 'How competitors position, price, and capture demand in public channels.',
    criteria: 'Scored on relative clarity & differentiation vs. category leaders observed in public channels.',
  },
};

export class UpdatePresenceAuditDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(15000) overallSummary?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) scoringNotes?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() checkedAt?: string | null;
}

export class CreateAuditFindingDto {
  @IsEnum(AuditDimension) dimension: AuditDimension;
  @IsOptional() @IsEnum(AuditFindingStatus) status?: AuditFindingStatus;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  score?: number | null;

  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(500) scoringCriteria?: string | null;
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsString() @MinLength(2) @MaxLength(10000) finding: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsUrl({ require_protocol: true }, { message: 'evidenceUrl must include https:// or http://' })
  @MaxLength(1000)
  evidenceUrl?: string | null;

  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() checkedAt?: string | null;
  @IsOptional() @IsEnum(EvidenceConfidence) confidence?: EvidenceConfidence;
  @IsOptional() @IsEnum(AuditSeverity) severity?: AuditSeverity;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) recommendedAction?: string | null;
}

export class UpdateAuditFindingDto extends PartialType(CreateAuditFindingDto) {}

export class CheckPublicUrlDto {
  @IsUrl({ require_protocol: true }, { message: 'url must include https:// or http://' })
  @MaxLength(1000)
  url: string;
}
