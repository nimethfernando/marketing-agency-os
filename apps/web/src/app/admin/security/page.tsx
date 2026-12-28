'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Bot, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { CredentialsVaultPanel } from '@/components/ai-security-panels';
import { AppShell } from '@/components/app-shell';
import { StringListInput } from '@/components/intake-fields';
import { useAuth } from '@/components/providers';
import { Badge, Button, Card, ErrorBanner, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { ApiError, aiApi, metaApi } from '@/lib/api';
import { formatEnum } from '@/lib/format';
import { AiProviderItem, AiProviderType, PromptCategory } from '@/lib/types';

export default function AdminSecurityPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const { data: providers } = useQuery({
    queryKey: ['ai', 'providers'],
    queryFn: aiApi.listProviders,
    enabled: user?.platformRole === 'ADMIN',
  });
  const { data: prompts } = useQuery({
    queryKey: ['ai', 'prompts', 'global'],
    queryFn: () => aiApi.listPrompts(),
    enabled: user?.platformRole === 'ADMIN',
  });

  const [providerModal, setProviderModal] = useState<{ open: boolean; item?: AiProviderItem }>({ open: false });
  const [promptModal, setPromptModal] = useState(false);
  const [testResult, setTestResult] = useState<{ id: string; ok: boolean; msg: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const testMut = useMutation({
    mutationFn: (id: string) => aiApi.testProvider(id),
    onSuccess: (res, id) =>
      setTestResult({
        id,
        ok: res.ok,
        msg: res.ok ? `Connected (${res.model}, ${res.latencyMs}ms): ${res.preview}` : `Failed: ${res.error}`,
      }),
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Test failed'),
  });

  const deleteProviderMut = useMutation({
    mutationFn: (id: string) => aiApi.removeProvider(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai', 'providers'] }),
  });

  const deletePromptMut = useMutation({
    mutationFn: (id: string) => aiApi.removePrompt(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai', 'prompts', 'global'] }),
  });

  if (user?.platformRole !== 'ADMIN') {
    return (
      <AppShell>
        <Card className="p-8 text-center text-sm text-slate-600">
          Administrator access is required to manage AI providers and agency credentials.
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">AI Providers & Security Vault</h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure DeepSeek, OpenRouter, Gemini, OpenAI, Anthropic, or self-hosted open-weight models, manage
            reusable agency prompts, and store encrypted agency-wide credentials.
          </p>
        </div>

        <ErrorBanner message={error} />

        {/* AI Providers */}
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Bot className="h-4 w-4" />
                Configured Model Providers & Routing Order
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Keys are AES-256-GCM encrypted in the database and never exposed to non-admin team members.
              </p>
            </div>
            <Button size="sm" onClick={() => setProviderModal({ open: true })}>
              <Plus className="h-3.5 w-3.5" />
              Add AI Provider
            </Button>
          </div>

          {!providers?.length ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              No AI providers configured yet. Add DeepSeek, OpenRouter (supports free/open-weight models), Gemini, or
              Ollama.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {providers.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900">{p.name}</span>
                      <Badge tone="blue">{p.providerType}</Badge>
                      <Badge tone={p.isEnabled ? 'green' : 'neutral'}>{p.isEnabled ? 'Enabled' : 'Disabled'}</Badge>
                      {p.isFreeTier && <Badge tone="amber">Free Tier / Credits</Badge>}
                      <Badge>Priority #{p.priorityOrder}</Badge>
                      {p.keyHint && <Badge>Key: {p.keyHint}</Badge>}
                    </div>
                    <div className="mt-1 text-slate-500">
                      Default: <strong>{p.defaultModel}</strong> · Models: {p.availableModels.join(', ')}
                    </div>
                    {testResult?.id === p.id && (
                      <div className={`mt-1 font-medium ${testResult.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {testResult.msg}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => testMut.mutate(p.id)} disabled={testMut.isPending}>
                      <Activity className="h-3.5 w-3.5" />
                      Test
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setProviderModal({ open: true, item: p })}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteProviderMut.mutate(p.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Reusable Prompts */}
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-slate-700" />
                Agency Reusable Prompt Library ({prompts?.length ?? 0})
              </h2>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setPromptModal(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Prompt Template
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {prompts?.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge tone="blue">{formatEnum(t.category)}</Badge>
                    <span className="font-semibold text-slate-900">{t.title}</span>
                  </div>
                  <button type="button" onClick={() => deletePromptMut.mutate(t.id)} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {t.description && <p className="text-slate-600">{t.description}</p>}
              </div>
            ))}
          </div>
        </Card>

        {/* Agency Credential Vault */}
        <CredentialsVaultPanel scope="AGENCY" canManage />
      </div>

      <ProviderModal open={providerModal.open} onClose={() => setProviderModal({ open: false })} initial={providerModal.item} enums={enums} />
      <PromptModal open={promptModal} onClose={() => setPromptModal(false)} enums={enums} />
    </AppShell>
  );
}

function ProviderModal({
  open,
  onClose,
  initial,
  enums,
}: {
  open: boolean;
  onClose: () => void;
  initial?: AiProviderItem;
  enums?: { aiProviderType: AiProviderType[] };
}) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [providerType, setProviderType] = useState<AiProviderType>('DEEPSEEK');
  const [baseUrl, setBaseUrl] = useState('');
  const [defaultModel, setDefaultModel] = useState('deepseek-chat');
  const [models, setModels] = useState<string[]>(['deepseek-chat', 'deepseek-reasoner']);
  const [apiKey, setApiKey] = useState('');
  const [priorityOrder, setPriorityOrder] = useState('10');
  const [isFreeTier, setIsFreeTier] = useState(false);
  const [isEnabled, setIsEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(initial?.name ?? '');
    setProviderType(initial?.providerType ?? 'DEEPSEEK');
    setBaseUrl(initial?.baseUrl ?? '');
    setDefaultModel(initial?.defaultModel ?? 'deepseek-chat');
    setModels(initial?.availableModels ?? ['deepseek-chat', 'deepseek-reasoner']);
    setApiKey('');
    setPriorityOrder(String(initial?.priorityOrder ?? 10));
    setIsFreeTier(initial?.isFreeTier ?? false);
    setIsEnabled(initial?.isEnabled ?? true);
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        providerType,
        baseUrl: baseUrl.trim() || null,
        defaultModel: defaultModel.trim(),
        availableModels: models.length ? models : [defaultModel.trim()],
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        priorityOrder: Number(priorityOrder) || 10,
        isFreeTier,
        isEnabled,
      };
      return initial ? aiApi.updateProvider(initial.id, payload) : aiApi.createProvider(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai', 'providers'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save provider'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? `Edit ${initial.name}` : 'Add AI Model Provider'}>
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Display Name" required><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="DeepSeek API" /></Field>
          <Field label="Provider Type">
            <Select
              value={providerType}
              onChange={(e) => {
                const t = e.target.value as AiProviderType;
                setProviderType(t);
                if (!initial) {
                  if (t === 'DEEPSEEK') { setDefaultModel('deepseek-chat'); setModels(['deepseek-chat', 'deepseek-reasoner']); }
                  else if (t === 'OPENROUTER') { setDefaultModel('deepseek/deepseek-r1:free'); setModels(['deepseek/deepseek-r1:free', 'meta-llama/llama-3.3-70b-instruct:free']); setIsFreeTier(true); }
                  else if (t === 'GEMINI') { setDefaultModel('gemini-2.5-flash'); setModels(['gemini-2.5-flash', 'gemini-2.5-pro']); }
                  else if (t === 'OPENAI') { setDefaultModel('gpt-4o-mini'); setModels(['gpt-4o-mini', 'gpt-4o']); }
                  else if (t === 'ANTHROPIC') { setDefaultModel('claude-3-5-sonnet-latest'); setModels(['claude-3-5-sonnet-latest']); }
                  else if (t === 'OLLAMA') { setDefaultModel('llama3.2'); setModels(['llama3.2', 'qwen2.5']); }
                }
              }}
            >
              {(enums?.aiProviderType ?? ['DEEPSEEK', 'OPENROUTER', 'GEMINI', 'OPENAI', 'ANTHROPIC', 'OLLAMA', 'CUSTOM_OPENAI']).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Default Model" required><Input required value={defaultModel} onChange={(e) => setDefaultModel(e.target.value)} /></Field>
          <Field label="Priority Order" help="Lower runs first on auto-route"><Input type="number" min="1" value={priorityOrder} onChange={(e) => setPriorityOrder(e.target.value)} /></Field>
        </div>
        <Field label="Available Models"><StringListInput value={models} onChange={setModels} /></Field>
        <Field label="API Base URL (optional override)"><Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="Leave blank for standard provider URL" /></Field>
        <Field label={initial ? 'Rotate API Key (leave blank to keep existing)' : 'API Key'}>
          <Input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-..." />
        </Field>
        <div className="flex gap-5 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isFreeTier} onChange={(e) => setIsFreeTier(e.target.checked)} className="h-4 w-4 rounded" />
            Free tier / promotional credits
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="h-4 w-4 rounded" />
            Enabled for team
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save Provider'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function PromptModal({
  open,
  onClose,
  enums,
}: {
  open: boolean;
  onClose: () => void;
  enums?: { promptCategory: PromptCategory[] };
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PromptCategory>('ANALYSIS');
  const [description, setDescription] = useState('');
  const [userPromptTemplate, setUserPromptTemplate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () =>
      aiApi.createPrompt({
        title: title.trim(),
        category,
        description: description.trim() || undefined,
        userPromptTemplate: userPromptTemplate.trim(),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai', 'prompts', 'global'] });
      setTitle('');
      setDescription('');
      setUserPromptTemplate('');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create prompt'),
  });

  return (
    <Modal open={open} onClose={onClose} title="New Reusable Prompt Template">
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" required><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value as PromptCategory)}>
              {(enums?.promptCategory ?? ['RESEARCH', 'ANALYSIS', 'WRITING', 'PLANNING', 'REPORTING', 'CUSTOM']).map((c) => (
                <option key={c} value={c}>{formatEnum(c)}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Description"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <Field label="Prompt Template" required><Textarea required rows={4} value={userPromptTemplate} onChange={(e) => setUserPromptTemplate(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mut.isPending}>Save Prompt</Button>
        </div>
      </form>
    </Modal>
  );
}
