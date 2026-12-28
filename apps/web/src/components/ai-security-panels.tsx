'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Copy, FileText, KeyRound, Lock, Plus, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { ApiError, aiApi, credentialsApi } from '@/lib/api';
import { formatDateTime, formatEnum, statusTone } from '@/lib/format';
import { CredentialScope } from '@/lib/types';

// -----------------------------------------------------------------------------
// MODULE 13: PRIVATE INTERNAL AI WORKSPACE
// -----------------------------------------------------------------------------

const KNOWLEDGE_SECTIONS = [
  { key: 'project', label: 'Project & Brand' },
  { key: 'offerings', label: 'Products & Offers' },
  { key: 'discovery', label: 'Discovery & Open Questions' },
  { key: 'intelligence', label: '360° Intelligence' },
  { key: 'audit', label: 'Health Audit' },
  { key: 'strategy', label: 'Strategy' },
];

export function AiWorkspacePanel({ projectId }: { projectId?: string }) {
  const qc = useQueryClient();
  const { data: providers } = useQuery({ queryKey: ['ai', 'providers'], queryFn: aiApi.listProviders });
  const { data: prompts } = useQuery({ queryKey: ['ai', 'prompts', projectId ?? 'global'], queryFn: () => aiApi.listPrompts(projectId) });
  const { data: runs, isLoading: runsLoading } = useQuery({
    queryKey: ['ai', 'runs', projectId ?? 'global'],
    queryFn: () => aiApi.listRuns(projectId),
  });

  const [providerId, setProviderId] = useState('');
  const [model, setModel] = useState('');
  const [promptTemplateId, setPromptTemplateId] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [includeProjectKnowledge, setIncludeProjectKnowledge] = useState(Boolean(projectId));
  const [knowledgeSections, setKnowledgeSections] = useState<string[]>(KNOWLEDGE_SECTIONS.map((s) => s.key));
  const [suppliedSources, setSuppliedSources] = useState<{ name: string; content: string }[]>([]);
  const [usedExternalResearch, setUsedExternalResearch] = useState(false);
  const [allowFallback, setAllowFallback] = useState(true);
  const [sourceNameDraft, setSourceNameDraft] = useState('');
  const [sourceContentDraft, setSourceContentDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedProvider = providers?.find((p) => p.id === providerId) ?? providers?.[0];

  const runMut = useMutation({
    mutationFn: () =>
      aiApi.run({
        projectId,
        providerId: providerId || undefined,
        model: model || undefined,
        promptTemplateId: promptTemplateId || undefined,
        taskTitle: taskTitle.trim(),
        prompt: prompt.trim(),
        includeProjectKnowledge: projectId ? includeProjectKnowledge : false,
        knowledgeSections: projectId && includeProjectKnowledge ? knowledgeSections : undefined,
        suppliedSources: suppliedSources.length ? suppliedSources : undefined,
        usedExternalResearch,
        allowFallback,
      }),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['ai', 'runs', projectId ?? 'global'] });
      if (projectId) qc.invalidateQueries({ queryKey: ['project', projectId] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'AI run failed'),
  });

  const applyTemplate = (id: string) => {
    setPromptTemplateId(id);
    const tpl = prompts?.find((t) => t.id === id);
    if (!tpl) return;
    if (!taskTitle.trim()) setTaskTitle(tpl.title);
    setPrompt(tpl.userPromptTemplate);
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setSuppliedSources((prev) => [...prev, { name: file.name, content: text.slice(0, 24000) }]);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Bot className="h-4 w-4 text-slate-700" />
              Private Internal AI Workspace
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Multi-provider routing (DeepSeek, OpenRouter, Gemini, OpenAI, Anthropic, or self-hosted Ollama). Every run
              records exact model, project knowledge, and supplied-file attribution.
            </p>
          </div>
          <Badge tone="green">Credentials scrubbed automatically</Badge>
        </div>

        <ErrorBanner message={error} />

        {(!providers || providers.length === 0) && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            No AI providers are enabled yet. Ask an agency administrator to configure DeepSeek, OpenRouter, Gemini, OpenAI,
            or Ollama under <strong>Admin → AI &amp; Security</strong>.
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Provider Route">
              <Select
                value={providerId}
                onChange={(e) => {
                  setProviderId(e.target.value);
                  setModel('');
                }}
              >
                <option value="">Auto-route by priority</option>
                {providers?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.defaultModel}){p.isFreeTier ? ' · Free/Credits' : ''}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Model">
              <Select value={model} onChange={(e) => setModel(e.target.value)}>
                <option value="">Provider default ({selectedProvider?.defaultModel ?? '—'})</option>
                {(selectedProvider?.availableModels ?? []).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Reusable Prompt">
              <Select value={promptTemplateId} onChange={(e) => applyTemplate(e.target.value)}>
                <option value="">Custom prompt…</option>
                {prompts?.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{formatEnum(t.category)}] {t.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Task Title" required>
            <Input
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Synthesize Q2 DACH buyer objections"
            />
          </Field>

          <Field label="Instruction / Prompt" required>
            <Textarea
              required
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the research, analysis, writing, planning, or reporting task…"
            />
          </Field>

          {projectId && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeProjectKnowledge}
                  onChange={(e) => setIncludeProjectKnowledge(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Ground response in this project’s isolated knowledge base
              </label>
              {includeProjectKnowledge && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {KNOWLEDGE_SECTIONS.map((sec) => {
                    const checked = knowledgeSections.includes(sec.key);
                    return (
                      <button
                        key={sec.key}
                        type="button"
                        onClick={() =>
                          setKnowledgeSections((prev) =>
                            checked ? prev.filter((x) => x !== sec.key) : [...prev, sec.key],
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                          checked ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {sec.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Supplied text / reference files */}
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Supplied Files / Reference Excerpts</span>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer">
                <FileText className="h-3.5 w-3.5" />
                Attach text/CSV/JSON/MD
                <input type="file" accept=".txt,.md,.csv,.json" className="hidden" onChange={handleFileAttach} />
              </label>
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <Input
                value={sourceNameDraft}
                onChange={(e) => setSourceNameDraft(e.target.value)}
                placeholder="Source name (e.g. Client Brief)"
              />
              <Input
                value={sourceContentDraft}
                onChange={(e) => setSourceContentDraft(e.target.value)}
                placeholder="Paste excerpt…"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (sourceNameDraft.trim() && sourceContentDraft.trim()) {
                    setSuppliedSources((p) => [
                      ...p,
                      { name: sourceNameDraft.trim(), content: sourceContentDraft.trim() },
                    ]);
                    setSourceNameDraft('');
                    setSourceContentDraft('');
                  }
                }}
              >
                Add
              </Button>
            </div>
            {suppliedSources.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {suppliedSources.map((s, idx) => (
                  <Badge key={idx} tone="blue">
                    {s.name} ({s.content.length} chars)
                    <button
                      type="button"
                      onClick={() => setSuppliedSources((p) => p.filter((_, i) => i !== idx))}
                      className="ml-1 text-sky-900 hover:text-rose-700 cursor-pointer"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-4 text-xs text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={usedExternalResearch}
                  onChange={(e) => setUsedExternalResearch(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Mark as incorporating external research
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowFallback}
                  onChange={(e) => setAllowFallback(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Auto-fallback if provider credits/tier fail
              </label>
            </div>

            <Button type="submit" disabled={runMut.isPending || !providers?.length}>
              <Send className="h-4 w-4" />
              {runMut.isPending ? 'Running…' : 'Run Private AI Task'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Run History */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">AI Run Log & Source Attribution ({runs?.length ?? 0})</h3>
        {runsLoading ? (
          <Card className="p-6 text-center text-xs text-slate-500">Loading AI history…</Card>
        ) : !runs?.length ? (
          <EmptyState
            title="No AI runs yet"
            description="Run a research, analysis, writing, planning, or reporting task above. All outputs remain reviewable and attributed to their sources."
          />
        ) : (
          runs.map((r) => (
            <Card key={r.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                    <Badge tone="blue">{r.providerName} · {r.modelName}</Badge>
                    {r.usedProjectKnowledge && <Badge tone="green">Project Knowledge</Badge>}
                    {r.suppliedSources && r.suppliedSources.length > 0 && (
                      <Badge tone="purple">Supplied Files ({r.suppliedSources.length})</Badge>
                    )}
                    {r.usedExternalResearch && <Badge tone="amber">External Research</Badge>}
                  </div>
                  <h4 className="mt-1.5 text-sm font-semibold text-slate-900">{r.taskTitle}</h4>
                  <div className="text-[11px] text-slate-500">
                    {r.actorName ?? 'Team'} · {formatDateTime(r.createdAt)}
                    {r.latencyMs ? ` · ${r.latencyMs}ms` : ''}
                  </div>
                </div>
                {r.outputText && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      navigator.clipboard.writeText(r.outputText);
                      setCopiedId(r.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedId === r.id ? 'Copied' : 'Copy'}
                  </Button>
                )}
              </div>

              {r.errorMessage ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  {r.errorMessage}
                </div>
              ) : (
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-4 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
                  {r.outputText}
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// MODULE 17 (EXTENDED): ENCRYPTED CREDENTIAL VAULT PANEL
// -----------------------------------------------------------------------------

export function CredentialsVaultPanel({
  scope,
  targetId,
  canManage,
}: {
  scope: CredentialScope;
  targetId?: string;
  canManage: boolean;
}) {
  const qc = useQueryClient();
  const queryKey = ['credentials', scope, targetId ?? 'agency'];

  const { data: items, isLoading } = useQuery({
    queryKey,
    queryFn: () => {
      if (scope === 'AGENCY') return credentialsApi.listAgency();
      if (scope === 'COMPANY') return credentialsApi.listCompany(targetId!);
      return credentialsApi.listProject(targetId!);
    },
  });

  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState('');
  const [label, setLabel] = useState('');
  const [accountIdentifier, setAccountIdentifier] = useState('');
  const [permissionsNote, setPermissionsNote] = useState('');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createMut = useMutation({
    mutationFn: () => {
      const payload = {
        provider: provider.trim(),
        label: label.trim(),
        accountIdentifier: accountIdentifier.trim() || null,
        permissionsNote: permissionsNote.trim() || null,
        secret: secret.trim(),
      };
      if (scope === 'AGENCY') return credentialsApi.createAgency(payload);
      if (scope === 'COMPANY') return credentialsApi.createCompany(targetId!, payload);
      return credentialsApi.createProject(targetId!, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      setOpen(false);
      setProvider('');
      setLabel('');
      setAccountIdentifier('');
      setPermissionsNote('');
      setSecret('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to store credential'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => {
      if (scope === 'AGENCY') return credentialsApi.removeAgency(id);
      if (scope === 'COMPANY') return credentialsApi.removeCompany(targetId!, id);
      return credentialsApi.removeProject(targetId!, id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey }),
  });

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Lock className="h-4 w-4 text-emerald-600" />
            Encrypted Credential Vault ({scope})
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Secrets are encrypted with AES-256-GCM at rest, masked in the UI, and scrubbed automatically from AI prompts.
          </p>
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Store Credential
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-xs text-slate-500">Loading credentials…</p>
      ) : !items?.length ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
          No encrypted credentials stored in this scope.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{c.provider}</span>
                  <span className="text-slate-700">— {c.label}</span>
                  <Badge tone="neutral">
                    <KeyRound className="h-3 w-3" />
                    {c.secretHint}
                  </Badge>
                </div>
                {(c.accountIdentifier || c.permissionsNote) && (
                  <div className="mt-0.5 text-slate-500">
                    {c.accountIdentifier ? `Account: ${c.accountIdentifier}` : ''}
                    {c.accountIdentifier && c.permissionsNote ? ' · ' : ''}
                    {c.permissionsNote ? `Scope: ${c.permissionsNote}` : ''}
                  </div>
                )}
              </div>
              {canManage && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (confirm(`Revoke stored credential "${c.provider} — ${c.label}"?`)) deleteMut.mutate(c.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  Revoke
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={`Store Encrypted ${formatEnum(scope)} Credential`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-4"
        >
          <ErrorBanner message={error} />
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>Once saved, plaintext secrets are never sent back to the browser. Only a masked hint is visible.</span>
          </div>
          <Field label="Provider / Platform" required>
            <Input required value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="e.g. Google Analytics, Telegram Bot, Meta Ads" />
          </Field>
          <Field label="Label" required>
            <Input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Read-only GA4 Service Token" />
          </Field>
          <Field label="Account ID / Handle">
            <Input value={accountIdentifier} onChange={(e) => setAccountIdentifier(e.target.value)} placeholder="Optional property or account ID" />
          </Field>
          <Field label="Authorized Permissions / Limits">
            <Input value={permissionsNote} onChange={(e) => setPermissionsNote(e.target.value)} placeholder="e.g. Read-only reporting approved by client" />
          </Field>
          <Field label="API Key / Token / Secret" required>
            <Input type="password" required minLength={4} value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="••••••••••••" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMut.isPending}>{createMut.isPending ? 'Encrypting…' : 'Encrypt & Store'}</Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
