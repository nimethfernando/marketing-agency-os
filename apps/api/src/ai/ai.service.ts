import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AiProviderConfig, AiProviderType, AiRunStatus, Prisma, Sector } from '@prisma/client';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators';
import { cleanList, toJson } from '../common/json';
import { compact } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import { CredentialsService } from '../security/credentials.service';
import { CryptoService } from '../security/crypto.service';
import { CreateAiProviderDto, CreatePromptTemplateDto, RunAiTaskDto, UpdateAiProviderDto } from './ai.dto';

const DEFAULT_ENDPOINTS: Record<AiProviderType, string> = {
  DEEPSEEK: 'https://api.deepseek.com/v1',
  OPENROUTER: 'https://openrouter.ai/api/v1',
  OPENAI: 'https://api.openai.com/v1',
  GEMINI: 'https://generativelanguage.googleapis.com/v1beta/openai',
  ANTHROPIC: 'https://api.anthropic.com/v1',
  OLLAMA: 'http://127.0.0.1:11434/v1',
  CUSTOM_OPENAI: '',
};

const SAFE_PROVIDER_SELECT = {
  id: true,
  name: true,
  providerType: true,
  baseUrl: true,
  defaultModel: true,
  availableModels: true,
  keyHint: true,
  isFreeTier: true,
  priorityOrder: true,
  isEnabled: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
    private readonly credentials: CredentialsService,
  ) {}

  // ----------------------------------------------------------------- providers

  async listProviders(user: AuthUser) {
    const isAdmin = this.access.isAdmin(user);
    const rows = await this.prisma.aiProviderConfig.findMany({
      where: isAdmin ? {} : { isEnabled: true },
      select: { ...SAFE_PROVIDER_SELECT, encryptedApiKey: true },
      orderBy: [{ priorityOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(({ encryptedApiKey, keyHint, ...rest }) => ({
      ...rest,
      hasApiKey: Boolean(encryptedApiKey),
      keyHint: isAdmin ? keyHint : null,
    }));
  }

  async createProvider(actor: AuthUser, dto: CreateAiProviderDto) {
    const models = cleanList(dto.availableModels) ?? [dto.defaultModel.trim()];
    const baseUrl = (dto.baseUrl?.trim() || DEFAULT_ENDPOINTS[dto.providerType] || '').replace(/\/$/, '') || null;
    if (!baseUrl) throw new BadRequestException('baseUrl is required for this provider type');

    const created = await this.prisma.aiProviderConfig.create({
      data: {
        name: dto.name.trim(),
        providerType: dto.providerType,
        baseUrl,
        defaultModel: dto.defaultModel.trim(),
        availableModels: models,
        encryptedApiKey: dto.apiKey ? this.crypto.encrypt(dto.apiKey.trim()) : null,
        keyHint: dto.apiKey ? this.crypto.mask(dto.apiKey) : null,
        isFreeTier: dto.isFreeTier ?? false,
        priorityOrder: dto.priorityOrder ?? 10,
        isEnabled: dto.isEnabled ?? true,
        notes: dto.notes?.trim() || null,
        createdById: actor.id,
      },
      select: SAFE_PROVIDER_SELECT,
    });
    await this.audit.log({
      actor,
      action: 'CREATE',
      entityType: 'AiProviderConfig',
      entityId: created.id,
      summary: `Configured AI provider ${created.name} (${created.providerType})`,
    });
    return created;
  }

  async updateProvider(actor: AuthUser, id: string, dto: UpdateAiProviderDto) {
    const existing = await this.prisma.aiProviderConfig.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('AI provider not found');

    const nextType = dto.providerType ?? existing.providerType;
    const baseUrl =
      dto.baseUrl === undefined
        ? undefined
        : (dto.baseUrl?.trim() || DEFAULT_ENDPOINTS[nextType] || '').replace(/\/$/, '') || null;

    const updated = await this.prisma.aiProviderConfig.update({
      where: { id },
      data: compact({
        name: dto.name?.trim(),
        providerType: dto.providerType,
        baseUrl,
        defaultModel: dto.defaultModel?.trim(),
        availableModels: dto.availableModels ? toJson(cleanList(dto.availableModels)) : undefined,
        encryptedApiKey:
          dto.apiKey === undefined ? undefined : dto.apiKey ? this.crypto.encrypt(dto.apiKey.trim()) : null,
        keyHint: dto.apiKey === undefined ? undefined : dto.apiKey ? this.crypto.mask(dto.apiKey) : null,
        isFreeTier: dto.isFreeTier,
        priorityOrder: dto.priorityOrder,
        isEnabled: dto.isEnabled,
        notes: dto.notes === undefined ? undefined : dto.notes?.trim() || null,
      }),
      select: SAFE_PROVIDER_SELECT,
    });
    await this.audit.log({
      actor,
      action: 'UPDATE',
      entityType: 'AiProviderConfig',
      entityId: id,
      summary: `Updated AI provider ${updated.name}`,
    });
    return updated;
  }

  async removeProvider(actor: AuthUser, id: string) {
    const existing = await this.prisma.aiProviderConfig.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('AI provider not found');
    await this.prisma.aiProviderConfig.delete({ where: { id } });
    await this.audit.log({
      actor,
      action: 'DELETE',
      entityType: 'AiProviderConfig',
      entityId: id,
      summary: `Deleted AI provider ${existing.name}`,
    });
    return { ok: true };
  }

  async testProvider(id: string) {
    const provider = await this.prisma.aiProviderConfig.findUnique({ where: { id } });
    if (!provider) throw new NotFoundException('AI provider not found');
    const t0 = Date.now();
    try {
      const res = await this.callProvider(
        provider,
        provider.defaultModel,
        'You are a health check responder.',
        'Reply with exactly: OK',
      );
      return { ok: true, model: provider.defaultModel, latencyMs: Date.now() - t0, preview: res.text.slice(0, 120) };
    } catch (err) {
      return { ok: false, model: provider.defaultModel, latencyMs: Date.now() - t0, error: (err as Error).message };
    }
  }

  // ------------------------------------------------------------------- prompts

  async listPrompts(user: AuthUser, projectId?: string) {
    let projectFilter: Prisma.PromptTemplateWhereInput[] = [{ companyId: null, projectId: null }];
    if (projectId) {
      const access = await this.access.requireProject(user, projectId, 'VIEW');
      projectFilter = [...projectFilter, { projectId, companyId: access.project.companyId }];
    }
    return this.prisma.promptTemplate.findMany({
      where: { OR: projectFilter },
      orderBy: [{ isSystem: 'desc' }, { category: 'asc' }, { title: 'asc' }],
    });
  }

  async createPrompt(user: AuthUser, dto: CreatePromptTemplateDto) {
    let companyId: string | null = null;
    let projectId: string | null = null;
    if (dto.projectId) {
      const access = await this.access.requireProject(user, dto.projectId, 'EDIT');
      companyId = access.project.companyId;
      projectId = dto.projectId;
    } else if (!this.access.isAdmin(user)) {
      throw new ForbiddenException('Only admins can create global agency prompt templates');
    }

    const created = await this.prisma.promptTemplate.create({
      data: {
        companyId,
        projectId,
        title: dto.title.trim(),
        category: dto.category,
        description: dto.description?.trim() || null,
        systemPrompt: dto.systemPrompt?.trim() || null,
        userPromptTemplate: dto.userPromptTemplate,
        preferredModel: dto.preferredModel?.trim() || null,
        createdById: user.id,
      },
    });
    await this.audit.log({
      actor: user,
      action: 'CREATE',
      entityType: 'PromptTemplate',
      entityId: created.id,
      companyId,
      projectId,
      summary: `Created AI prompt template "${created.title}"`,
    });
    return created;
  }

  async removePrompt(user: AuthUser, id: string) {
    const template = await this.prisma.promptTemplate.findUnique({ where: { id } });
    if (!template) throw new NotFoundException('Prompt template not found');
    if (template.projectId) {
      await this.access.requireProject(user, template.projectId, 'EDIT');
    } else if (!this.access.isAdmin(user)) {
      throw new ForbiddenException('Only admins can remove global prompt templates');
    }
    await this.prisma.promptTemplate.delete({ where: { id } });
    return { ok: true };
  }

  // ---------------------------------------------------------------------- runs

  async listRuns(user: AuthUser, projectId?: string) {
    if (projectId) {
      const access = await this.access.requireProject(user, projectId, 'VIEW');
      return this.prisma.aiRun.findMany({
        where: { projectId, companyId: access.project.companyId },
        orderBy: { createdAt: 'desc' },
        take: 40,
      });
    }
    return this.prisma.aiRun.findMany({
      where: { projectId: null, actorId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
  }

  async run(user: AuthUser, dto: RunAiTaskDto) {
    let companyId: string | null = null;
    let projectId: string | null = null;
    let projectSector: Sector | null = null;
    let knowledgeBlock = '';
    let includedSections: string[] = [];

    if (dto.projectId) {
      const access = await this.access.requireProject(user, dto.projectId, 'EDIT');
      companyId = access.project.companyId;
      projectId = dto.projectId;
      projectSector = access.project.sector;
      if (dto.includeProjectKnowledge !== false) {
        const built = await this.buildProjectKnowledge(dto.projectId, companyId, dto.knowledgeSections);
        knowledgeBlock = built.text;
        includedSections = built.sections;
      }
    }

    const providers = await this.selectProviders(dto.providerId, dto.allowFallback !== false);
    if (!providers.length) {
      throw new BadRequestException(
        'No enabled AI providers configured. Ask an administrator to add an AI provider (e.g. DeepSeek, OpenRouter, Gemini or Ollama) in AI & Security Admin.',
      );
    }

    // Never allow stored credentials or API keys to leak into prompts or outputs
    const secretsToScrub = [
      ...(await this.credentials.getPlaintextSecretsForScrubbing(companyId, projectId)),
      ...providers.map((p) => (p.encryptedApiKey ? this.safeDecrypt(p.encryptedApiKey) : '')).filter(Boolean),
    ];

    let templateSystem = '';
    if (dto.promptTemplateId) {
      const tpl = await this.prisma.promptTemplate.findUnique({ where: { id: dto.promptTemplateId } });
      if (tpl && (!tpl.projectId || tpl.projectId === projectId)) {
        templateSystem = tpl.systemPrompt ?? '';
      }
    }

    const systemPrompt = this.buildSystemPrompt(projectSector, templateSystem);
    const suppliedText = (dto.suppliedSources ?? [])
      .map((s) => `### Supplied Source: ${s.name}\n${s.content}`)
      .join('\n\n');

    const fullUserPrompt = this.crypto.scrub(
      [
        dto.prompt.trim(),
        knowledgeBlock ? `\n\n---\n## AUTHORIZED PROJECT KNOWLEDGE\n${knowledgeBlock}` : '',
        suppliedText ? `\n\n---\n## SUPPLIED REFERENCE MATERIAL\n${suppliedText}` : '',
      ]
        .filter(Boolean)
        .join(''),
      secretsToScrub,
    );

    const safePromptSummary = this.crypto.scrub(dto.prompt.trim(), secretsToScrub);
    const suppliedNames = (dto.suppliedSources ?? []).map((s) => s.name);

    const errors: string[] = [];
    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      const chosenModel = i === 0 && dto.model?.trim() ? dto.model.trim() : provider.defaultModel;
      const t0 = Date.now();
      try {
        const res = await this.callProvider(provider, chosenModel, systemPrompt, fullUserPrompt);
        const safeOutput = this.crypto.scrub(res.text, secretsToScrub);

        const saved = await this.prisma.aiRun.create({
          data: {
            companyId,
            projectId,
            actorId: user.id,
            actorName: user.name,
            providerId: provider.id,
            providerName: provider.name,
            modelName: chosenModel,
            promptTemplateId: dto.promptTemplateId ?? null,
            taskTitle: dto.taskTitle.trim(),
            userPrompt: safePromptSummary,
            usedProjectKnowledge: Boolean(knowledgeBlock),
            projectKnowledgeSections: includedSections.length ? includedSections : Prisma.JsonNull,
            suppliedSources: suppliedNames.length ? suppliedNames : Prisma.JsonNull,
            usedExternalResearch: dto.usedExternalResearch ?? false,
            outputText: safeOutput,
            status: AiRunStatus.COMPLETED,
            latencyMs: Date.now() - t0,
            tokenUsage: res.usage ? (res.usage as Prisma.InputJsonValue) : Prisma.JsonNull,
          },
        });

        await this.audit.log({
          actor: user,
          action: 'AI_RUN',
          entityType: 'AiRun',
          entityId: saved.id,
          companyId,
          projectId,
          summary: `Ran AI task "${saved.taskTitle}" on ${saved.providerName} (${saved.modelName})`,
        });
        return saved;
      } catch (err) {
        errors.push(`${provider.name} (${chosenModel}): ${(err as Error).message}`);
      }
    }

    // Record failure cleanly with transparent error
    const first = providers[0];
    const failed = await this.prisma.aiRun.create({
      data: {
        companyId,
        projectId,
        actorId: user.id,
        actorName: user.name,
        providerId: first.id,
        providerName: first.name,
        modelName: dto.model?.trim() || first.defaultModel,
        promptTemplateId: dto.promptTemplateId ?? null,
        taskTitle: dto.taskTitle.trim(),
        userPrompt: safePromptSummary,
        usedProjectKnowledge: Boolean(knowledgeBlock),
        projectKnowledgeSections: includedSections.length ? includedSections : Prisma.JsonNull,
        suppliedSources: suppliedNames.length ? suppliedNames : Prisma.JsonNull,
        usedExternalResearch: dto.usedExternalResearch ?? false,
        outputText: '',
        status: AiRunStatus.FAILED,
        errorMessage: errors.join(' | ').slice(0, 4000),
      },
    });
    return failed;
  }

  // ------------------------------------------------------------------ helpers

  private async selectProviders(providerId: string | undefined, allowFallback: boolean): Promise<AiProviderConfig[]> {
    const enabled = await this.prisma.aiProviderConfig.findMany({
      where: { isEnabled: true },
      orderBy: [{ priorityOrder: 'asc' }, { name: 'asc' }],
    });
    if (!providerId) return allowFallback ? enabled : enabled.slice(0, 1);
    const chosen = enabled.find((p) => p.id === providerId);
    if (!chosen) throw new BadRequestException('Selected AI provider is not enabled or does not exist');
    if (!allowFallback) return [chosen];
    return [chosen, ...enabled.filter((p) => p.id !== chosen.id)];
  }

  private safeDecrypt(ciphertext: string): string {
    try {
      return this.crypto.decrypt(ciphertext);
    } catch {
      return '';
    }
  }

  private buildSystemPrompt(sector: Sector | null, customSystem: string): string {
    const rules = [
      'You are Nimeth, an internal marketing agency assistant.',
      'Follow strict evidence discipline:',
      '1. Clearly separate VERIFIED PROJECT DATA from TEAM ASSUMPTIONS, ESTIMATES, and RECOMMENDATIONS.',
      '2. NEVER invent client metrics, case studies, testimonials, research findings, or product claims.',
      '3. When information is missing or unverified, state that explicitly and list what needs confirmation.',
      '4. Cite whether conclusions come from [Project Knowledge], [Supplied Reference Material], or general reasoning.',
    ];
    if (sector === Sector.CRYPTO_BLOCKCHAIN) {
      rules.push(
        '5. CRYPTO/BLOCKCHAIN SAFEGUARD: Label uncertain/unverified claims explicitly and NEVER present marketing analysis as investment, legal, or financial advice.',
      );
    }
    if (customSystem.trim()) rules.push(`\nTask-specific instructions:\n${customSystem.trim()}`);
    return rules.join('\n');
  }

  private async buildProjectKnowledge(projectId: string, companyId: string, requestedSections?: string[]) {
    const want = requestedSections?.length ? new Set(requestedSections) : null;
    const include = (key: string) => !want || want.has(key);

    const [project, offerings, discovery, intelligence, audit, strategy] = await Promise.all([
      this.prisma.project.findFirstOrThrow({
        where: { id: projectId, companyId },
        include: {
          company: {
            select: {
              name: true,
              industry: true,
              website: true,
              description: true,
              markets: true,
              goals: true,
              brandGuidelines: true,
            },
          },
        },
      }),
      include('offerings')
        ? this.prisma.offering.findMany({ where: { projectId, companyId }, take: 20 })
        : Promise.resolve([]),
      include('discovery')
        ? this.prisma.discoveryEntry.findMany({ where: { projectId, companyId }, take: 40 })
        : Promise.resolve([]),
      include('intelligence')
        ? this.prisma.intelligenceItem.findMany({ where: { projectId, companyId }, take: 30 })
        : Promise.resolve([]),
      include('audit')
        ? this.prisma.presenceAuditFinding.findMany({ where: { projectId, companyId }, take: 30 })
        : Promise.resolve([]),
      include('strategy')
        ? this.prisma.strategyWorkspace.findFirst({ where: { projectId, companyId } })
        : Promise.resolve(null),
    ]);

    const parts: string[] = [];
    const sections: string[] = [];

    if (include('project')) {
      sections.push('Project & Company Context');
      parts.push(
        `### Company: ${project.company.name} (${project.company.industry ?? 'Unspecified'})\n` +
          `Project: ${project.name} | Sector: ${project.sector} | Stage: ${project.stage}\n` +
          `Objective: ${project.objective}\n` +
          (project.scope ? `Scope: ${project.scope}\n` : '') +
          (project.baseline ? `Baseline Metrics: ${JSON.stringify(project.baseline)}\n` : '') +
          (project.company.brandGuidelines ? `Brand Guidelines: ${JSON.stringify(project.company.brandGuidelines)}\n` : ''),
      );
    }

    if (offerings.length) {
      sections.push('Products & Offers');
      parts.push(
        `### Products & Offers\n` +
          offerings
            .map((o) => `- ${o.name} (${o.type}, ${o.stage}): ${o.valueProposition ?? o.description ?? 'No summary'}`)
            .join('\n'),
      );
    }

    if (discovery.length) {
      sections.push('Discovery Facts, Assumptions & Open Questions');
      parts.push(
        `### Discovery Records\n` +
          discovery
            .map((d) => `- [${d.classification} | ${d.status}] ${d.title}: ${d.content}${d.sourceLabel ? ` (Source: ${d.sourceLabel})` : ''}`)
            .join('\n'),
      );
    }

    if (intelligence.length) {
      sections.push('360 Market & Product Intelligence');
      parts.push(
        `### Market & Product Intelligence\n` +
          intelligence
            .map((i) => `- [${i.area} | ${i.sourceType} | Confidence: ${i.confidence}] ${i.title}: ${i.summary}`)
            .join('\n'),
      );
    }

    if (audit.length) {
      sections.push('Online Presence Health Audit');
      parts.push(
        `### Presence Audit Findings\n` +
          audit
            .map((a) => `- [${a.dimension} | ${a.status}${a.score !== null ? ` | Score ${a.score}/100` : ''}] ${a.title}: ${a.finding}`)
            .join('\n'),
      );
    }

    if (strategy) {
      sections.push('Strategy & Positioning');
      parts.push(
        `### Strategy Framing\n` +
          (strategy.positioningStatement ? `Positioning: ${strategy.positioningStatement}\n` : '') +
          (strategy.valueProposition ? `Value Prop: ${strategy.valueProposition}\n` : '') +
          (strategy.gtmApproach ? `GTM: ${strategy.gtmApproach}\n` : ''),
      );
    }

    return { text: parts.join('\n\n').slice(0, 32000), sections };
  }

  private async callProvider(
    provider: AiProviderConfig,
    model: string,
    systemPrompt: string,
    userPrompt: string,
  ): Promise<{ text: string; usage?: unknown }> {
    const apiKey = provider.encryptedApiKey ? this.crypto.decrypt(provider.encryptedApiKey) : '';
    if (!apiKey && provider.providerType !== AiProviderType.OLLAMA) {
      throw new Error(`No API key stored for provider "${provider.name}"`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);

    try {
      const base = (provider.baseUrl || DEFAULT_ENDPOINTS[provider.providerType]).replace(/\/$/, '');

      if (provider.providerType === AiProviderType.ANTHROPIC) {
        const res = await fetch(`${base}/messages`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model,
            max_tokens: 2048,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
          }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          content?: { type: string; text?: string }[];
          error?: { message?: string };
          usage?: unknown;
        };
        if (!res.ok) throw new Error(body.error?.message || `HTTP ${res.status}`);
        const text = (body.content ?? []).map((c) => c.text ?? '').join('\n').trim();
        return { text, usage: body.usage };
      }

      // OpenAI-compatible protocol (DeepSeek, OpenRouter, Gemini OpenAI endpoint, OpenAI, Ollama, Custom)
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.3,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        choices?: { message?: { content?: string } }[];
        error?: { message?: string };
        usage?: unknown;
      };
      if (!res.ok) throw new Error(body.error?.message || `HTTP ${res.status}`);
      const text = body.choices?.[0]?.message?.content?.trim() ?? '';
      if (!text) throw new Error('Provider returned an empty response');
      return { text, usage: body.usage };
    } finally {
      clearTimeout(timer);
    }
  }
}
