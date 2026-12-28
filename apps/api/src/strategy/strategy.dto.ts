import { PartialType } from '@nestjs/mapped-types';
import { StrategyItemStatus, StrategyPillar, TaskPriority } from '@prisma/client';
import { IsEnum, IsObject, IsOptional, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';

export const STRATEGY_PILLAR_META: Record<StrategyPillar, { label: string; description: string }> = {
  TARGET_SEGMENTS: {
    label: 'Target Segments & Needs',
    description: 'Priority customer segments, pain points, and buying criteria.',
  },
  POSITIONING_VALUE_PROP: {
    label: 'Positioning & Value Proposition',
    description: 'Differentiation, core promise, and verifiable proof points.',
  },
  OFFER_STRUCTURE: {
    label: 'Product, Service & Offer Structure',
    description: 'Packages, tiers, bundles, and pricing/commercial framing.',
  },
  MESSAGING_VOICE: {
    label: 'Messaging Hierarchy & Brand Voice',
    description: 'Primary narrative, supporting pillars, tone, and communication rules.',
  },
  CUSTOMER_JOURNEY: {
    label: 'Customer Journey & Lifecycle',
    description: 'Path from awareness to consideration, purchase, retention, and referral.',
  },
  GO_TO_MARKET: {
    label: 'Go-To-Market & Launch Approach',
    description: 'Channel priorities, sequencing, launch motion, and partnership triggers.',
  },
  GROWTH_EXPANSION: {
    label: 'Growth, Turnaround & Expansion',
    description: 'New segments, markets, retention levers, and turnaround interventions.',
  },
  RISKS_VALIDATION: {
    label: 'Risks, Assumptions & Validation',
    description: 'Strategic dependencies, untested assumptions, and validation experiments.',
  },
};

export class UpdateStrategyWorkspaceDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(10000) positioningStatement?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(10000) valueProposition?: string | null;
  @IsOptional() @IsObject() messagingHierarchy?: Record<string, unknown>;
  @IsOptional() @IsObject() offerPackaging?: Record<string, unknown>;
  @IsOptional() @IsObject() customerJourney?: Record<string, unknown>;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(15000) gtmApproach?: string | null;
  @IsOptional() @IsObject() swot?: Record<string, unknown>;
  @IsOptional() @IsObject() funnelAnalysis?: Record<string, unknown>;
  @IsOptional() @IsObject() competitorMapping?: Record<string, unknown>;
}

export class CreateStrategyRecommendationDto {
  @IsEnum(StrategyPillar) pillar: StrategyPillar;
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsString() @MinLength(2) @MaxLength(10000) recommendation: string;
  @IsString() @MinLength(2) @MaxLength(10000) whyRecommended: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) supportingEvidence?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) assumptionsRemaining?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(5000) successMeasures?: string | null;
  @IsOptional() @IsEnum(TaskPriority) priority?: TaskPriority;
  @IsOptional() @IsEnum(StrategyItemStatus) status?: StrategyItemStatus;
}

export class UpdateStrategyRecommendationDto extends PartialType(CreateStrategyRecommendationDto) {}
