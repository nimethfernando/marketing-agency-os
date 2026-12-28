import { EvidenceConfidence, IntelligenceArea, IntelligenceSourceType, Sector } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export interface SectorIntelligencePrompt {
  key: string;
  label: string;
  help?: string;
}

export const INTELLIGENCE_AREA_META: Record<
  IntelligenceArea,
  { label: string; description: string }
> = {
  MARKET_DEMAND: {
    label: 'Market Demand & Audience Needs',
    description: 'Demand drivers, customer segments, pain points, and buying motivations.',
  },
  COMPETITION: {
    label: 'Competitors, Substitutes & Trends',
    description: 'Direct competitors, alternatives, category trends, positioning, and market gaps.',
  },
  PRODUCT_VALUE: {
    label: 'Product Value, Packaging & Pricing',
    description: 'Usefulness, differentiation, packaging, pricing approach, and perceived value.',
  },
  BUSINESS_MODEL: {
    label: 'Business Model & Sales Experience',
    description: 'Offer structure, unit/revenue mechanics, sales journey, and customer experience.',
  },
  ONLINE_REPUTATION: {
    label: 'Visibility, Reviews & Reputation',
    description: 'Website, search visibility, content, social presence, public reviews, and sentiment.',
  },
  DISTRIBUTION_RETENTION: {
    label: 'Distribution, Channels & Retention',
    description: 'Partnerships, sales channels, onboarding, and repeat/retention opportunities.',
  },
  RISKS_BARRIERS: {
    label: 'Risks, Dependencies & Growth Barriers',
    description: 'Operational limits, market dependencies, compliance hurdles, and risks.',
  },
  SECTOR_ASSESSMENT: {
    label: 'Sector-Specific Deep Dive',
    description: 'Assessment questions tailored specifically to this project’s business model and sector.',
  },
};

export function sectorIntelligencePromptsFor(sector: Sector): SectorIntelligencePrompt[] {
  switch (sector) {
    case Sector.MANUFACTURING:
    case Sector.PHYSICAL_GOODS:
      return [
        { key: 'supplyCapacity', label: 'Manufacturing capacity, bottlenecks & seasonal constraints' },
        { key: 'distributionNetwork', label: 'Distribution, wholesale & retail dependency analysis' },
        { key: 'unitMarginPosition', label: 'Landed cost, wholesale margin & pricing competitiveness' },
        { key: 'qualityCertifications', label: 'Quality standards, certifications & physical proof points' },
      ];
    case Sector.COACHING_EDUCATION:
      return [
        { key: 'programmeDesign', label: 'Programme structure, curriculum fit & delivery format effectiveness' },
        { key: 'enrolmentFunnel', label: 'Enrolment drivers, lead-to-call/checkout friction & intake cadence' },
        { key: 'studentRetention', label: 'Completion rates, verifiable student outcomes & alumni upsell path' },
      ];
    case Sector.SAAS:
    case Sector.DIGITAL_PRODUCT:
      return [
        { key: 'adoptionActivation', label: 'Time-to-value, activation rate & first-use onboarding friction' },
        { key: 'retentionExpansion', label: 'Churn drivers, habit loops & account expansion opportunities' },
        { key: 'packagingTiers', label: 'Plan tier clarity, free-trial vs. demo motion & willingness to pay' },
      ];
    case Sector.CRYPTO_BLOCKCHAIN:
      return [
        { key: 'publicDocsVerification', label: 'Review of public documentation, whitepaper claims & audit links' },
        { key: 'onchainPublicSignals', label: 'Verifiable public ecosystem/usage data (cite source & date)' },
        { key: 'claimsComplianceRisk', label: 'Unverified claims, ad-platform restrictions & jurisdiction boundaries' },
      ];
    case Sector.ECOMMERCE:
      return [
        { key: 'merchandisingAov', label: 'Hero SKU economics, bundle opportunities & AOV drivers' },
        { key: 'repeatCohort', label: 'Post-purchase retention, subscription/replenishment & return rates' },
      ];
    case Sector.MARKETPLACE:
      return [
        { key: 'liquidityBalance', label: 'Supply vs. demand constraint analysis by geography/category' },
        { key: 'trustSafetyDisintermediation', label: 'Trust signals, take-rate sensitivity & platform leakage risks' },
      ];
    case Sector.LOCAL_BUSINESS:
      return [
        { key: 'catchmentDemand', label: 'Local catchment radius, walk-in/booking friction & peak utilization' },
        { key: 'localReputation', label: 'Google Business Profile, map pack ranking & recurring review themes' },
      ];
    case Sector.SERVICES:
      return [
        { key: 'deliveryCapacity', label: 'Service delivery bandwidth, utilization & referral concentration risk' },
        { key: 'proofTrustSignals', label: 'Verified case studies, authority signals & sales qualification clarity' },
      ];
    default:
      return [
        { key: 'sectorContext', label: 'Unique industry dynamics, value chain & demand constraints' },
        { key: 'complianceRisks', label: 'Sector-specific trust, operational or regulatory dependencies' },
      ];
  }
}

export class UpdateIntelligenceAssessmentDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(15000) executiveSummary?: string | null;
  @IsOptional() @IsObject() sectorFocusAnswers?: Record<string, string>;
  @IsOptional() @IsBoolean() nonAdvisoryConfirmed?: boolean;
}

export class CreateIntelligenceItemDto {
  @IsEnum(IntelligenceArea) area: IntelligenceArea;
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsString() @MinLength(2) @MaxLength(10000) summary: string;

  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) keyFindings?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) opportunities?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) risks?: string[];

  @IsOptional() @IsEnum(IntelligenceSourceType) sourceType?: IntelligenceSourceType;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(300) sourceLabel?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsUrl({ require_protocol: true }, { message: 'sourceUrl must include https:// or http://' })
  @MaxLength(1000)
  sourceUrl?: string | null;

  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() checkedAt?: string | null;
  @IsOptional() @IsEnum(EvidenceConfidence) confidence?: EvidenceConfidence;
  @IsOptional() @Type(() => Boolean) @IsBoolean() isUncertain?: boolean;
}

export class UpdateIntelligenceItemDto {
  @IsOptional() @IsEnum(IntelligenceArea) area?: IntelligenceArea;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(10000) summary?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) keyFindings?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) opportunities?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) risks?: string[];
  @IsOptional() @IsEnum(IntelligenceSourceType) sourceType?: IntelligenceSourceType;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(300) sourceLabel?: string | null;
  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsUrl({ require_protocol: true }, { message: 'sourceUrl must include https:// or http://' })
  @MaxLength(1000)
  sourceUrl?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsDateString() checkedAt?: string | null;
  @IsOptional() @IsEnum(EvidenceConfidence) confidence?: EvidenceConfidence;
  @IsOptional() @IsBoolean() isUncertain?: boolean;
}
