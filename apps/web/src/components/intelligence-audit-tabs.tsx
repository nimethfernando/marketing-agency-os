'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Globe,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { StringListInput } from '@/components/intake-fields';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { ApiError, auditsApi, intelligenceApi, metaApi } from '@/lib/api';
import { formatDate, formatEnum, statusTone, toInputDate } from '@/lib/format';
import {
  AuditDimension,
  AuditFindingStatus,
  AuditSeverity,
  EvidenceConfidence,
  IntelligenceArea,
  IntelligenceItem,
  IntelligenceSourceType,
  PresenceAuditFinding,
  ProjectDetail,
} from '@/lib/types';

// -----------------------------------------------------------------------------
// MODULE 3: BUSINESS, MARKET & PRODUCT INTELLIGENCE
// -----------------------------------------------------------------------------

export function IntelligenceTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['project', project.id, 'intelligence'],
    queryFn: () => intelligenceApi.overview(project.id),
  });

  const [areaFilter, setAreaFilter] = useState<IntelligenceArea | 'ALL'>('ALL');
  const [execSummary, setExecSummary] = useState('');
  const [focusAnswers, setFocusAnswers] = useState<Record<string, string>>({});
  const [nonAdvisoryConfirmed, setNonAdvisoryConfirmed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ open: boolean; item?: IntelligenceItem }>({ open: false });

  useEffect(() => {
    if (data && !dirty) {
      setExecSummary(data.assessment.executiveSummary ?? '');
      setFocusAnswers(data.assessment.sectorFocusAnswers ?? {});
      setNonAdvisoryConfirmed(data.assessment.nonAdvisoryConfirmed ?? false);
    }
  }, [data, dirty]);

  const saveMut = useMutation({
    mutationFn: () =>
      intelligenceApi.updateAssessment(project.id, {
        executiveSummary: execSummary.trim() || null,
        sectorFocusAnswers: focusAnswers,
        nonAdvisoryConfirmed,
      }),
    onSuccess: () => {
      setDirty(false);
      setSavedBanner(true);
      setError(null);
      qc.invalidateQueries({ queryKey: ['project', project.id, 'intelligence'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save assessment'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => intelligenceApi.removeItem(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'intelligence'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to delete finding'),
  });

  if (isLoading || !data) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading 360° market & product intelligence…</Card>;
  }

  const visibleItems = data.items.filter((i) => areaFilter === 'ALL' || i.area === areaFilter);

  return (
    <div className="space-y-6">
      {data.cryptoNotice && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            Crypto / Blockchain Non-Advisory Safeguard
          </div>
          <p className="mt-1">{data.cryptoNotice}</p>
          {data.canEdit && (
            <label className="mt-2 inline-flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={nonAdvisoryConfirmed}
                onChange={(e) => {
                  setDirty(true);
                  setNonAdvisoryConfirmed(e.target.checked);
                }}
                className="h-4 w-4 rounded border-amber-400"
              />
              Confirmed: this intelligence review avoids investment/legal/financial advice and flags uncertain claims.
            </label>
          )}
        </div>
      )}

      <ErrorBanner message={error} />

      {/* Executive Summary & Sector-Adapted 360° Prompts */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              360° Business, Market & Product Intelligence — {project.sectorInfo.label}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Synthesizes public research, client-provided material, and authorized connections adapted to this business
              type.
            </p>
          </div>
          {data.canEdit && (
            <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              <Save className="h-3.5 w-3.5" />
              {saveMut.isPending ? 'Saving…' : dirty ? 'Save Assessment' : 'Save Summary'}
            </Button>
          )}
        </div>

        {savedBanner && (
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Assessment saved.
          </div>
        )}

        <Field label="Executive 360° Summary">
          <Textarea
            rows={3}
            disabled={!data.canEdit}
            value={execSummary}
            onChange={(e) => {
              setDirty(true);
              setSavedBanner(false);
              setExecSummary(e.target.value);
            }}
            placeholder="Overall market opportunity, competitive wedge, product strength, and growth constraints…"
          />
        </Field>

        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          {data.sectorPrompts.map((prompt) => (
            <Field key={prompt.key} label={prompt.label}>
              <Textarea
                rows={2}
                disabled={!data.canEdit}
                value={focusAnswers[prompt.key] ?? ''}
                onChange={(e) => {
                  setDirty(true);
                  setSavedBanner(false);
                  setFocusAnswers((prev) => ({ ...prev, [prompt.key]: e.target.value }));
                }}
              />
            </Field>
          ))}
        </div>
      </Card>

      {/* Area Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.areas.map((a) => {
          const active = areaFilter === a.key;
          return (
            <button
              key={a.key}
              type="button"
              onClick={() => setAreaFilter(active ? 'ALL' : a.key)}
              className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{a.label}</span>
                <Badge tone={active ? 'neutral' : 'blue'}>{a.itemCount}</Badge>
              </div>
              <p className={`mt-1 line-clamp-2 text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                {a.description}
              </p>
              {a.uncertainCount > 0 && (
                <div className={`mt-1.5 text-[11px] font-medium ${active ? 'text-amber-300' : 'text-amber-700'}`}>
                  {a.uncertainCount} uncertain / unverified
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Intelligence Findings ({visibleItems.length})
          </h3>
          {areaFilter !== 'ALL' && (
            <Button size="sm" variant="ghost" onClick={() => setAreaFilter('ALL')}>
              Show all areas
            </Button>
          )}
        </div>
        {data.canEdit && (
          <Button size="sm" onClick={() => setModal({ open: true })}>
            <Plus className="h-3.5 w-3.5" />
            Add Intelligence Finding
          </Button>
        )}
      </div>

      {visibleItems.length === 0 ? (
        <EmptyState
          title="No intelligence items in this view"
          description="Document evidence-linked market demand, competitor moves, product value, retention, and risk assessments."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visibleItems.map((item) => (
            <Card key={item.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="blue">{formatEnum(item.area)}</Badge>
                  <Badge tone={statusTone(item.sourceType)}>{formatEnum(item.sourceType)}</Badge>
                  <Badge tone={statusTone(item.confidence)}>{formatEnum(item.confidence)}</Badge>
                  {item.isUncertain && <Badge tone="amber">Uncertain / Needs Verification</Badge>}
                </div>
                {data.canEdit && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setModal({ open: true, item })}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete "${item.title}"?`)) deleteMut.mutate(item.id);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
              <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">{item.summary}</p>

              {(item.keyFindings?.length || item.opportunities?.length || item.risks?.length) && (
                <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs">
                  {item.keyFindings && item.keyFindings.length > 0 && (
                    <div>
                      <span className="font-semibold text-slate-700">Key findings: </span>
                      <span className="text-slate-600">{item.keyFindings.join(' · ')}</span>
                    </div>
                  )}
                  {item.opportunities && item.opportunities.length > 0 && (
                    <div>
                      <span className="font-semibold text-emerald-800">Opportunities: </span>
                      <span className="text-slate-700">{item.opportunities.join(' · ')}</span>
                    </div>
                  )}
                  {item.risks && item.risks.length > 0 && (
                    <div>
                      <span className="font-semibold text-rose-800">Risks: </span>
                      <span className="text-slate-700">{item.risks.join(' · ')}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                {item.sourceLabel && <span>Source: {item.sourceLabel}</span>}
                {item.sourceUrl && (
                  <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sky-700 hover:underline">
                    Link <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {item.checkedAt && <span>· Checked {formatDate(item.checkedAt)}</span>}
              </div>
            </Card>
          ))}
        </div>
      )}

      <IntelligenceItemModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        projectId={project.id}
        initial={modal.item}
      />
    </div>
  );
}

function IntelligenceItemModal({
  open,
  onClose,
  projectId,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  initial?: IntelligenceItem;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [area, setArea] = useState<IntelligenceArea>('MARKET_DEMAND');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [keyFindings, setKeyFindings] = useState<string[]>([]);
  const [opportunities, setOpportunities] = useState<string[]>([]);
  const [risks, setRisks] = useState<string[]>([]);
  const [sourceType, setSourceType] = useState<IntelligenceSourceType>('PUBLIC_RESEARCH');
  const [sourceLabel, setSourceLabel] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [confidence, setConfidence] = useState<EvidenceConfidence>('MEDIUM');
  const [isUncertain, setIsUncertain] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setArea(initial?.area ?? 'MARKET_DEMAND');
    setTitle(initial?.title ?? '');
    setSummary(initial?.summary ?? '');
    setKeyFindings(initial?.keyFindings ?? []);
    setOpportunities(initial?.opportunities ?? []);
    setRisks(initial?.risks ?? []);
    setSourceType(initial?.sourceType ?? 'PUBLIC_RESEARCH');
    setSourceLabel(initial?.sourceLabel ?? '');
    setSourceUrl(initial?.sourceUrl ?? '');
    setCheckedAt(toInputDate(initial?.checkedAt));
    setConfidence(initial?.confidence ?? 'MEDIUM');
    setIsUncertain(initial?.isUncertain ?? false);
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        area,
        title: title.trim(),
        summary: summary.trim(),
        keyFindings,
        opportunities,
        risks,
        sourceType,
        sourceLabel: sourceLabel.trim() || null,
        sourceUrl: sourceUrl.trim() || null,
        checkedAt: checkedAt || null,
        confidence,
        isUncertain,
      };
      return initial
        ? intelligenceApi.updateItem(projectId, initial.id, payload)
        : intelligenceApi.createItem(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'intelligence'] });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save intelligence item'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Intelligence Item' : 'New Intelligence Finding'} maxWidth="max-w-2xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Area">
            <Select value={area} onChange={(e) => setArea(e.target.value as IntelligenceArea)}>
              {enums?.intelligenceArea.map((a) => (
                <option key={a} value={a}>
                  {formatEnum(a)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Source Type">
            <Select value={sourceType} onChange={(e) => setSourceType(e.target.value as IntelligenceSourceType)}>
              {enums?.intelligenceSourceType.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Confidence">
            <Select value={confidence} onChange={(e) => setConfidence(e.target.value as EvidenceConfidence)}>
              {enums?.evidenceConfidence.map((c) => (
                <option key={c} value={c}>
                  {formatEnum(c)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Title" required>
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Assessment Summary" required>
          <Textarea required rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Key Findings">
            <StringListInput value={keyFindings} onChange={setKeyFindings} placeholder="Add finding…" />
          </Field>
          <Field label="Opportunities">
            <StringListInput value={opportunities} onChange={setOpportunities} placeholder="Add opportunity…" />
          </Field>
          <Field label="Risks">
            <StringListInput value={risks} onChange={setRisks} placeholder="Add risk…" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Source Label">
            <Input value={sourceLabel} onChange={(e) => setSourceLabel(e.target.value)} />
          </Field>
          <Field label="Source URL">
            <Input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." />
          </Field>
          <Field label="Date Checked">
            <Input type="date" value={checkedAt} onChange={(e) => setCheckedAt(e.target.value)} />
          </Field>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input type="checkbox" checked={isUncertain} onChange={(e) => setIsUncertain(e.target.checked)} className="h-4 w-4 rounded" />
          Flag as uncertain / unverified claim
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// MODULE 4: ONLINE PRESENCE & PRODUCT HEALTH AUDIT
// -----------------------------------------------------------------------------

export function PresenceAuditTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['project', project.id, 'audit'],
    queryFn: () => auditsApi.overview(project.id),
  });

  const [dimFilter, setDimFilter] = useState<AuditDimension | 'ALL'>('ALL');
  const [overallSummary, setOverallSummary] = useState('');
  const [scoringNotes, setScoringNotes] = useState('');
  const [dirty, setDirty] = useState(false);
  const [probeUrl, setProbeUrl] = useState('');
  const [probeResult, setProbeResult] = useState<Awaited<ReturnType<typeof auditsApi.checkUrl>> | null>(null);
  const [modal, setModal] = useState<{ open: boolean; item?: PresenceAuditFinding; dim?: AuditDimension }>({ open: false });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (data && !dirty) {
      setOverallSummary(data.audit.overallSummary ?? '');
      setScoringNotes(data.audit.scoringNotes ?? '');
    }
  }, [data, dirty]);

  const saveSummaryMut = useMutation({
    mutationFn: () =>
      auditsApi.updateSummary(project.id, {
        overallSummary: overallSummary.trim() || null,
        scoringNotes: scoringNotes.trim() || null,
      }),
    onSuccess: () => {
      setDirty(false);
      setError(null);
      qc.invalidateQueries({ queryKey: ['project', project.id, 'audit'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save audit summary'),
  });

  const checkUrlMut = useMutation({
    mutationFn: () => auditsApi.checkUrl(project.id, probeUrl.trim()),
    onSuccess: (res) => {
      setProbeResult(res);
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'URL check failed'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => auditsApi.removeFinding(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'audit'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to delete finding'),
  });

  if (isLoading || !data) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading presence & product health audit…</Card>;
  }

  const visibleFindings = data.findings.filter((f) => dimFilter === 'ALL' || f.dimension === dimFilter);

  return (
    <div className="space-y-6">
      {/* Score & Missing Data Banner */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Overall Presence Health Score</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900">
                {data.overallScore !== null ? `${data.overallScore}/100` : 'Unscored'}
              </span>
              {data.overallScore !== null && (
                <Badge tone={data.overallScore >= 75 ? 'green' : data.overallScore >= 50 ? 'amber' : 'red'}>
                  {data.overallScore >= 75 ? 'Strong' : data.overallScore >= 50 ? 'Needs Work' : 'Critical'}
                </Badge>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Computed strictly from <strong>VERIFIED</strong> findings. {data.unscoredDimensionsCount} of 7 dimensions
              currently have no verified score.
            </p>
          </div>
          {data.missingOrUnverifiedCount > 0 && (
            <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {data.missingOrUnverifiedCount} findings flagged Missing / Inaccessible / Unverifiable (never guessed).
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Executive Health Summary & Scoring Notes</h2>
            {data.canEdit && (
              <Button size="sm" onClick={() => saveSummaryMut.mutate()} disabled={saveSummaryMut.isPending}>
                <Save className="h-3.5 w-3.5" />
                {saveSummaryMut.isPending ? 'Saving…' : 'Save Summary'}
              </Button>
            )}
          </div>
          <Textarea
            rows={2}
            disabled={!data.canEdit}
            value={overallSummary}
            onChange={(e) => {
              setDirty(true);
              setOverallSummary(e.target.value);
            }}
            placeholder="Overall assessment of website, search visibility, brand consistency, reviews, social, and competitor standing…"
          />
          <Input
            disabled={!data.canEdit}
            value={scoringNotes}
            onChange={(e) => {
              setDirty(true);
              setScoringNotes(e.target.value);
            }}
            placeholder="Scoring methodology / access caveats (e.g. private analytics not yet provided)"
          />
        </Card>
      </div>

      {/* Live Public URL Inspector */}
      {data.canEdit && (
        <Card className="p-4 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (probeUrl.trim()) checkUrlMut.mutate();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <Globe className="h-4 w-4 text-slate-500" />
            <span className="text-xs font-semibold text-slate-800">Quick Public URL Check:</span>
            <Input
              type="url"
              value={probeUrl}
              onChange={(e) => setProbeUrl(e.target.value)}
              placeholder="https://client-website.com"
              className="max-w-md flex-1"
            />
            <Button size="sm" type="submit" variant="secondary" disabled={checkUrlMut.isPending || !probeUrl.trim()}>
              {checkUrlMut.isPending ? 'Checking…' : 'Inspect Live Page'}
            </Button>
          </form>
          {probeResult && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={probeResult.reachable ? 'green' : 'red'}>{probeResult.status}</Badge>
                {probeResult.httpStatus && <span>HTTP {probeResult.httpStatus}</span>}
                {probeResult.responseTimeMs !== undefined && <span>· {probeResult.responseTimeMs}ms</span>}
                {probeResult.finalUrl && <span className="text-slate-500">· {probeResult.finalUrl}</span>}
              </div>
              {probeResult.error && <div className="text-rose-700">{probeResult.error}</div>}
              {probeResult.title && <div><strong>Title:</strong> {probeResult.title}</div>}
              {probeResult.h1 && <div><strong>H1:</strong> {probeResult.h1}</div>}
              {probeResult.metaDescription && <div><strong>Meta Description:</strong> {probeResult.metaDescription}</div>}
            </div>
          )}
        </Card>
      )}

      <ErrorBanner message={error} />

      {/* 7 Dimension Scorecards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.dimensions.map((d) => {
          const active = dimFilter === d.key;
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => setDimFilter(active ? 'ALL' : d.key)}
              className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold">{d.label}</span>
                <span className={`text-sm font-bold ${active ? 'text-amber-300' : 'text-slate-900'}`}>
                  {d.score !== null ? `${d.score}` : '—'}
                </span>
              </div>
              <p className={`mt-1 text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>{d.criteria}</p>
              <div className={`mt-2 text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                {d.verifiedCount} verified · {d.unavailableCount} missing/unverified
              </div>
            </button>
          );
        })}
      </div>

      {/* Findings List */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Evidence-Linked Audit Findings ({visibleFindings.length})</h3>
          {dimFilter !== 'ALL' && (
            <Button size="sm" variant="ghost" onClick={() => setDimFilter('ALL')}>
              Show all dimensions
            </Button>
          )}
        </div>
        {data.canEdit && (
          <Button size="sm" onClick={() => setModal({ open: true, dim: dimFilter === 'ALL' ? undefined : dimFilter })}>
            <Plus className="h-3.5 w-3.5" />
            Add Audit Finding
          </Button>
        )}
      </div>

      {visibleFindings.length === 0 ? (
        <EmptyState
          title="No audit findings recorded"
          description="Assess publicly visible pages, SEO, messaging, reviews, social, listings, and competitors with source links and dates."
        />
      ) : (
        <div className="space-y-3">
          {visibleFindings.map((f) => (
            <Card key={f.id} className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="blue">{formatEnum(f.dimension)}</Badge>
                  <Badge tone={statusTone(f.status)}>{formatEnum(f.status)}</Badge>
                  {f.score !== null && <Badge tone="green">Score: {f.score}/100</Badge>}
                  <Badge tone={statusTone(f.severity)}>Severity: {formatEnum(f.severity)}</Badge>
                  <Badge tone={statusTone(f.confidence)}>Confidence: {formatEnum(f.confidence)}</Badge>
                </div>
                {data.canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setModal({ open: true, item: f })}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete finding "${f.title}"?`)) deleteMut.mutate(f.id);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <h4 className="text-sm font-semibold text-slate-900">{f.title}</h4>
              <p className="text-xs text-slate-700 whitespace-pre-line">{f.finding}</p>
              {f.recommendedAction && (
                <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-800">
                  <strong>Recommended action:</strong> {f.recommendedAction}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                {f.scoringCriteria && <span>Criteria: {f.scoringCriteria}</span>}
                {f.evidenceUrl && (
                  <a href={f.evidenceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sky-700 hover:underline">
                    Evidence link <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {f.checkedAt && <span>Checked {formatDate(f.checkedAt)}</span>}
              </div>
            </Card>
          ))}
        </div>
      )}

      <AuditFindingModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        projectId={project.id}
        initial={modal.item}
        defaultDim={modal.dim}
      />
    </div>
  );
}

function AuditFindingModal({
  open,
  onClose,
  projectId,
  initial,
  defaultDim,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  initial?: PresenceAuditFinding;
  defaultDim?: AuditDimension;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [dimension, setDimension] = useState<AuditDimension>('WEBSITE_UX');
  const [status, setStatus] = useState<AuditFindingStatus>('VERIFIED');
  const [score, setScore] = useState('');
  const [scoringCriteria, setScoringCriteria] = useState('');
  const [title, setTitle] = useState('');
  const [finding, setFinding] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [confidence, setConfidence] = useState<EvidenceConfidence>('HIGH');
  const [severity, setSeverity] = useState<AuditSeverity>('MEDIUM');
  const [recommendedAction, setRecommendedAction] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDimension(initial?.dimension ?? defaultDim ?? 'WEBSITE_UX');
    setStatus(initial?.status ?? 'VERIFIED');
    setScore(initial?.score !== null && initial?.score !== undefined ? String(initial.score) : '');
    setScoringCriteria(initial?.scoringCriteria ?? '');
    setTitle(initial?.title ?? '');
    setFinding(initial?.finding ?? '');
    setEvidenceUrl(initial?.evidenceUrl ?? '');
    setCheckedAt(toInputDate(initial?.checkedAt) || new Date().toISOString().slice(0, 10));
    setConfidence(initial?.confidence ?? 'HIGH');
    setSeverity(initial?.severity ?? 'MEDIUM');
    setRecommendedAction(initial?.recommendedAction ?? '');
  }, [open, initial, defaultDim]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        dimension,
        status,
        score: status === 'VERIFIED' && score.trim() !== '' ? Number(score) : null,
        scoringCriteria: scoringCriteria.trim() || null,
        title: title.trim(),
        finding: finding.trim(),
        evidenceUrl: evidenceUrl.trim() || null,
        checkedAt: checkedAt || null,
        confidence: status === 'VERIFIED' ? confidence : 'UNVERIFIED',
        severity,
        recommendedAction: recommendedAction.trim() || null,
      };
      return initial
        ? auditsApi.updateFinding(projectId, initial.id, payload)
        : auditsApi.createFinding(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'audit'] });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save audit finding'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Audit Finding' : 'New Audit Finding'}
      subtitle="Numeric scores apply only to VERIFIED findings — mark missing or inaccessible sources explicitly instead of guessing."
      maxWidth="max-w-2xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Dimension">
            <Select value={dimension} onChange={(e) => setDimension(e.target.value as AuditDimension)}>
              {enums?.auditDimension.map((d) => (
                <option key={d} value={d}>
                  {formatEnum(d)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Verification Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as AuditFindingStatus)}>
              {enums?.auditFindingStatus.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Score (0–100)" help={status !== 'VERIFIED' ? 'Disabled unless Verified' : undefined}>
            <Input
              type="number"
              min="0"
              max="100"
              disabled={status !== 'VERIFIED'}
              value={status === 'VERIFIED' ? score : ''}
              onChange={(e) => setScore(e.target.value)}
              placeholder={status === 'VERIFIED' ? 'e.g. 72' : 'Unscored'}
            />
          </Field>
        </div>

        <Field label="Finding Headline" required>
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Observed Evidence / Explanation" required>
          <Textarea required rows={3} value={finding} onChange={(e) => setFinding(e.target.value)} />
        </Field>
        <Field label="Recommended Action">
          <Textarea rows={2} value={recommendedAction} onChange={(e) => setRecommendedAction(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Evidence / Source URL">
            <Input type="url" value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} placeholder="https://..." />
          </Field>
          <Field label="Date Checked">
            <Input type="date" value={checkedAt} onChange={(e) => setCheckedAt(e.target.value)} />
          </Field>
          <Field label="Scoring Criteria">
            <Input value={scoringCriteria} onChange={(e) => setScoringCriteria(e.target.value)} placeholder="Rubric used" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Confidence">
            <Select disabled={status !== 'VERIFIED'} value={status === 'VERIFIED' ? confidence : 'UNVERIFIED'} onChange={(e) => setConfidence(e.target.value as EvidenceConfidence)}>
              {enums?.evidenceConfidence.map((c) => (
                <option key={c} value={c}>
                  {formatEnum(c)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Severity">
            <Select value={severity} onChange={(e) => setSeverity(e.target.value as AuditSeverity)}>
              {enums?.auditSeverity.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Saving…' : 'Save Finding'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
