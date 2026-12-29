import { Controller, Get, Module, NotFoundException, Param, Query } from '@nestjs/common';
import {
  AiProviderType,
  ApprovalEntityType,
  ApprovalStatus,
  AuditDimension,
  AuditFindingStatus,
  AuditSeverity,
  BudgetCategory,
  BudgetFrequency,
  BudgetScenarioType,
  BusinessStage,
  BusinessUnitType,
  CampaignObjective,
  CampaignStatus,
  ChecklistItemStatus,
  CompanyRole,
  CompanyStatus,
  DecisionStatus,
  DiscoveryCategory,
  DiscoveryEntryStatus,
  EvidenceClassification,
  EvidenceConfidence,
  IntelligenceArea,
  IntelligenceSourceType,
  MilestoneStatus,
  OfferingStage,
  OfferingType,
  ProjectRole,
  ProjectStatus,
  PromptCategory,
  Sector,
  StrategyItemStatus,
  StrategyPillar,
  TaskPriority,
  TaskStatus,
  TaskType,
  WebsitePlatformType,
  WebsiteSyncStatus,
  WorkflowPhase,
} from '@prisma/client';
import { buildIntakeSchema, CHANNELS, CUSTOMER_MODELS, getSector, SECTORS, starterTasksFor } from '../intake/sectors';

@Controller('meta')
export class MetaController {
  /** All enum values used by forms on the frontend. */
  @Get('enums')
  enums() {
    return {
      companyStatus: Object.values(CompanyStatus),
      companyRole: Object.values(CompanyRole),
      projectRole: Object.values(ProjectRole),
      businessUnitType: Object.values(BusinessUnitType),
      sector: Object.values(Sector),
      businessStage: Object.values(BusinessStage),
      projectStatus: Object.values(ProjectStatus),
      offeringType: Object.values(OfferingType),
      offeringStage: Object.values(OfferingStage),
      campaignObjective: Object.values(CampaignObjective),
      campaignStatus: Object.values(CampaignStatus),
      taskType: Object.values(TaskType),
      taskStatus: Object.values(TaskStatus),
      taskPriority: Object.values(TaskPriority),
      discoveryCategory: Object.values(DiscoveryCategory),
      evidenceClassification: Object.values(EvidenceClassification),
      discoveryEntryStatus: Object.values(DiscoveryEntryStatus),
      checklistItemStatus: Object.values(ChecklistItemStatus),
      evidenceConfidence: Object.values(EvidenceConfidence),
      intelligenceArea: Object.values(IntelligenceArea),
      intelligenceSourceType: Object.values(IntelligenceSourceType),
      auditDimension: Object.values(AuditDimension),
      auditFindingStatus: Object.values(AuditFindingStatus),
      auditSeverity: Object.values(AuditSeverity),
      strategyPillar: Object.values(StrategyPillar),
      strategyItemStatus: Object.values(StrategyItemStatus),
      workflowPhase: Object.values(WorkflowPhase),
      milestoneStatus: Object.values(MilestoneStatus),
      decisionStatus: Object.values(DecisionStatus),
      approvalEntityType: Object.values(ApprovalEntityType),
      approvalStatus: Object.values(ApprovalStatus),
      budgetScenarioType: Object.values(BudgetScenarioType),
      budgetCategory: Object.values(BudgetCategory),
      budgetFrequency: Object.values(BudgetFrequency),
      aiProviderType: Object.values(AiProviderType),
      promptCategory: Object.values(PromptCategory),
      websitePlatformType: Object.values(WebsitePlatformType),
      websiteSyncStatus: Object.values(WebsiteSyncStatus),
      customerModels: CUSTOMER_MODELS,
      channels: CHANNELS,
    };
  }

  @Get('sectors')
  sectors() {
    return SECTORS.map((s) => ({
      key: s.key,
      label: s.label,
      description: s.description,
      examples: s.examples,
      defaultOfferingType: s.defaultOfferingType,
      suggestedOfferingTypes: s.suggestedOfferingTypes,
      suggestedChannels: s.suggestedChannels,
      notices: s.notices,
      offeringFields: s.offeringFields,
    }));
  }

  /** Sector definition + intake preview, e.g. /meta/sectors/SAAS?models=B2B,B2C */
  @Get('sectors/:key')
  sector(@Param('key') key: string, @Query('models') models?: string) {
    if (!(Object.values(Sector) as string[]).includes(key)) throw new NotFoundException('Unknown sector');
    const def = getSector(key as Sector);
    return {
      ...def,
      starterTasks: starterTasksFor(def.key),
      intakePreview: buildIntakeSchema(def.key, (models ?? '').split(',').filter(Boolean)),
    };
  }
}

@Module({ controllers: [MetaController] })
export class MetaModule {}
