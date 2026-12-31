'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileCheck,
  Flag,
  Layers,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { StringListInput } from '@/components/intake-fields';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { ApiError, budgetsApi, metaApi, roadmapApi, strategyApi } from '@/lib/api';
import { formatDate, formatEnum, formatMoney, statusTone, toInputDate } from '@/lib/format';
import {
  ApprovalEntityType,
  ApprovalStatus,
  BudgetCategory,
  BudgetFrequency,
  BudgetLineItem,
  BudgetScenario,
  BudgetScenarioType,
  ClientApprovalItem,
  DecisionStatus,
  MilestoneItem,
  MilestoneStatus,
  ProjectDecisionItem,
  ProjectDetail,
  StrategyItemStatus,
  StrategyPillar,
  StrategyRecommendation,
  TaskPriority,
  WorkflowPhase,
} from '@/lib/types';

// -----------------------------------------------------------------------------
// MODULE 5: STRATEGY & PRODUCT FRAMING
// -----------------------------------------------------------------------------

export function StrategyTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['project', project.id, 'strategy'],
    queryFn: () => strategyApi.overview(project.id),
  });

  const [positioning, setPositioning] = useState('');
  const [valueProp, setValueProp] = useState('');
  const [primaryMessage, setPrimaryMessage] = useState('');
  const [brandVoice, setBrandVoice] = useState('');
  const [proofPoints, setProofPoints] = useState<string[]>([]);
  const [coreOffer, setCoreOffer] = useState('');
  const [pricingApproach, setPricingApproach] = useState('');
  const [gtmApproach, setGtmApproach] = useState('');
  const [journey, setJourney] = useState<Record<string, string>>({});
  const [swot, setSwot] = useState<{ strengths: string[]; weaknesses: string[]; opportunities: string[]; threats: string[] }>({
    strengths: [],
    weaknesses: [],
    opportunities: [],
    threats: [],
  });
  const [dirty, setDirty] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [recModal, setRecModal] = useState<{ open: boolean; item?: StrategyRecommendation }>({ open: false });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (data && !dirty) {
      const w = data.workspace;
      setPositioning(w.positioningStatement ?? '');
      setValueProp(w.valueProposition ?? '');
      setPrimaryMessage(w.messagingHierarchy?.primaryMessage ?? '');
      setBrandVoice(w.messagingHierarchy?.brandVoice ?? '');
      setProofPoints(w.messagingHierarchy?.proofPoints ?? []);
      setCoreOffer(w.offerPackaging?.coreOffer ?? '');
      setPricingApproach(w.offerPackaging?.pricingApproach ?? '');
      setGtmApproach(w.gtmApproach ?? '');
      setJourney((w.customerJourney as Record<string, string>) ?? {});
      setSwot({
        strengths: w.swot?.strengths ?? [],
        weaknesses: w.swot?.weaknesses ?? [],
        opportunities: w.swot?.opportunities ?? [],
        threats: w.swot?.threats ?? [],
      });
    }
  }, [data, dirty]);

  const saveMut = useMutation({
    mutationFn: () =>
      strategyApi.updateWorkspace(project.id, {
        positioningStatement: positioning.trim() || null,
        valueProposition: valueProp.trim() || null,
        messagingHierarchy: { primaryMessage, brandVoice, proofPoints },
        offerPackaging: { coreOffer, pricingApproach },
        customerJourney: journey,
        gtmApproach: gtmApproach.trim() || null,
        swot,
      }),
    onSuccess: () => {
      setDirty(false);
      setSavedBanner(true);
      setError(null);
      qc.invalidateQueries({ queryKey: ['project', project.id, 'strategy'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save strategy'),
  });

  const deleteRecMut = useMutation({
    mutationFn: (id: string) => strategyApi.removeRecommendation(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'strategy'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
  });

  if (isLoading || !data) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading strategy workspace…</Card>;
  }

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} />

      <Card className="p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Positioning, Messaging, Offer & GTM Framing</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Translate discovery & audit findings into concrete strategy supported by evidence and testable assumptions.
            </p>
          </div>
          {data.canEdit && (
            <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              <Save className="h-3.5 w-3.5" />
              {saveMut.isPending ? 'Saving…' : dirty ? 'Save Strategy Changes' : 'Save Strategy'}
            </Button>
          )}
        </div>

        {savedBanner && (
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Strategy workspace saved.
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Positioning Statement">
            <Textarea
              rows={3}
              disabled={!data.canEdit}
              value={positioning}
              onChange={(e) => {
                setDirty(true);
                setPositioning(e.target.value);
              }}
            />
          </Field>
          <Field label="Core Value Proposition">
            <Textarea
              rows={3}
              disabled={!data.canEdit}
              value={valueProp}
              onChange={(e) => {
                setDirty(true);
                setValueProp(e.target.value);
              }}
            />
          </Field>
          <Field label="Primary Messaging Narrative">
            <Input
              disabled={!data.canEdit}
              value={primaryMessage}
              onChange={(e) => {
                setDirty(true);
                setPrimaryMessage(e.target.value);
              }}
            />
          </Field>
          <Field label="Brand Voice & Communication Principles">
            <Input
              disabled={!data.canEdit}
              value={brandVoice}
              onChange={(e) => {
                setDirty(true);
                setBrandVoice(e.target.value);
              }}
            />
          </Field>
          <Field label="Core Package / Offer Structure">
            <Input
              disabled={!data.canEdit}
              value={coreOffer}
              onChange={(e) => {
                setDirty(true);
                setCoreOffer(e.target.value);
              }}
            />
          </Field>
          <Field label="Pricing Approach">
            <Input
              disabled={!data.canEdit}
              value={pricingApproach}
              onChange={(e) => {
                setDirty(true);
                setPricingApproach(e.target.value);
              }}
            />
          </Field>
        </div>

        <Field label="Verified Proof Points">
          <StringListInput
            disabled={!data.canEdit}
            value={proofPoints}
            onChange={(next) => {
              setDirty(true);
              setProofPoints(next);
            }}
          />
        </Field>

        <Field label="Go-To-Market & Launch Approach">
          <Textarea
            rows={3}
            disabled={!data.canEdit}
            value={gtmApproach}
            onChange={(e) => {
              setDirty(true);
              setGtmApproach(e.target.value);
            }}
          />
        </Field>

        <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-5">
          {['awareness', 'consideration', 'conversion', 'retention', 'referral'].map((stage) => (
            <Field key={stage} label={`Journey: ${formatEnum(stage)}`}>
              <Textarea
                rows={2}
                disabled={!data.canEdit}
                value={journey[stage] ?? ''}
                onChange={(e) => {
                  setDirty(true);
                  setJourney((prev) => ({ ...prev, [stage]: e.target.value }));
                }}
              />
            </Field>
          ))}
        </div>

        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <Field label="SWOT — Strengths">
            <StringListInput
              disabled={!data.canEdit}
              value={swot.strengths}
              onChange={(v) => {
                setDirty(true);
                setSwot((p) => ({ ...p, strengths: v }));
              }}
            />
          </Field>
          <Field label="SWOT — Weaknesses">
            <StringListInput
              disabled={!data.canEdit}
              value={swot.weaknesses}
              onChange={(v) => {
                setDirty(true);
                setSwot((p) => ({ ...p, weaknesses: v }));
              }}
            />
          </Field>
          <Field label="SWOT — Opportunities">
            <StringListInput
              disabled={!data.canEdit}
              value={swot.opportunities}
              onChange={(v) => {
                setDirty(true);
                setSwot((p) => ({ ...p, opportunities: v }));
              }}
            />
          </Field>
          <Field label="SWOT — Threats">
            <StringListInput
              disabled={!data.canEdit}
              value={swot.threats}
              onChange={(v) => {
                setDirty(true);
                setSwot((p) => ({ ...p, threats: v }));
              }}
            />
          </Field>
        </div>
      </Card>

      {/* Strategic Recommendations */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Evidence-Backed Strategy Recommendations ({data.recommendations.length})
          </h3>
          <p className="text-xs text-slate-500">
            Every recommendation states why it is proposed, supporting evidence, remaining assumptions, and KPIs.
          </p>
        </div>
        {data.canEdit && (
          <Button size="sm" onClick={() => setRecModal({ open: true })}>
            <Plus className="h-3.5 w-3.5" />
            Add Recommendation
          </Button>
        )}
      </div>

      {data.recommendations.length === 0 ? (
        <EmptyState
          title="No strategic recommendations yet"
          description="Turn research into concrete recommendations with clear rationale, supporting evidence, assumptions, and success measures."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.recommendations.map((r) => (
            <Card key={r.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="blue">{formatEnum(r.pillar)}</Badge>
                  <Badge tone={statusTone(r.status)}>{formatEnum(r.status)}</Badge>
                  <Badge tone={statusTone(r.priority)}>{formatEnum(r.priority)}</Badge>
                </div>
                {data.canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setRecModal({ open: true, item: r })}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete "${r.title}"?`)) deleteRecMut.mutate(r.id);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
              <h4 className="text-sm font-semibold text-slate-900">{r.title}</h4>
              <p className="text-xs text-slate-800 whitespace-pre-line">{r.recommendation}</p>
              <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                <div><strong>Why recommended:</strong> {r.whyRecommended}</div>
                {r.supportingEvidence && <div><strong>Evidence:</strong> {r.supportingEvidence}</div>}
                {r.assumptionsRemaining && <div><strong>Assumptions remaining:</strong> {r.assumptionsRemaining}</div>}
                {r.successMeasures && <div><strong>Success measures:</strong> {r.successMeasures}</div>}
              </div>
            </Card>
          ))}
        </div>
      )}

      <StrategyRecModal
        open={recModal.open}
        onClose={() => setRecModal({ open: false })}
        projectId={project.id}
        initial={recModal.item}
      />
    </div>
  );
}

function StrategyRecModal({
  open,
  onClose,
  projectId,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  initial?: StrategyRecommendation;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [pillar, setPillar] = useState<StrategyPillar>('GO_TO_MARKET');
  const [title, setTitle] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [whyRecommended, setWhyRecommended] = useState('');
  const [supportingEvidence, setSupportingEvidence] = useState('');
  const [assumptionsRemaining, setAssumptionsRemaining] = useState('');
  const [successMeasures, setSuccessMeasures] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('HIGH');
  const [status, setStatus] = useState<StrategyItemStatus>('PROPOSED');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPillar(initial?.pillar ?? 'GO_TO_MARKET');
    setTitle(initial?.title ?? '');
    setRecommendation(initial?.recommendation ?? '');
    setWhyRecommended(initial?.whyRecommended ?? '');
    setSupportingEvidence(initial?.supportingEvidence ?? '');
    setAssumptionsRemaining(initial?.assumptionsRemaining ?? '');
    setSuccessMeasures(initial?.successMeasures ?? '');
    setPriority(initial?.priority ?? 'HIGH');
    setStatus(initial?.status ?? 'PROPOSED');
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        pillar,
        title: title.trim(),
        recommendation: recommendation.trim(),
        whyRecommended: whyRecommended.trim(),
        supportingEvidence: supportingEvidence.trim() || null,
        assumptionsRemaining: assumptionsRemaining.trim() || null,
        successMeasures: successMeasures.trim() || null,
        priority,
        status,
      };
      return initial
        ? strategyApi.updateRecommendation(projectId, initial.id, payload)
        : strategyApi.createRecommendation(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'strategy'] });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save recommendation'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Strategy Recommendation' : 'New Strategy Recommendation'} maxWidth="max-w-2xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Pillar">
            <Select value={pillar} onChange={(e) => setPillar(e.target.value as StrategyPillar)}>
              {enums?.strategyPillar.map((p) => (
                <option key={p} value={p}>
                  {formatEnum(p)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as StrategyItemStatus)}>
              {enums?.strategyItemStatus.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              {enums?.taskPriority.map((p) => (
                <option key={p} value={p}>
                  {formatEnum(p)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Title" required>
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Recommended Action" required>
          <Textarea required rows={2} value={recommendation} onChange={(e) => setRecommendation(e.target.value)} />
        </Field>
        <Field label="Why Recommended" required>
          <Textarea required rows={2} value={whyRecommended} onChange={(e) => setWhyRecommended(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Supporting Evidence">
            <Textarea rows={2} value={supportingEvidence} onChange={(e) => setSupportingEvidence(e.target.value)} />
          </Field>
          <Field label="Assumptions Remaining">
            <Textarea rows={2} value={assumptionsRemaining} onChange={(e) => setAssumptionsRemaining(e.target.value)} />
          </Field>
          <Field label="Success Measures">
            <Textarea rows={2} value={successMeasures} onChange={(e) => setSuccessMeasures(e.target.value)} />
          </Field>
        </div>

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
// MODULE 6 (EXTENDED): ROADMAP, DECISIONS, CLIENT APPROVALS & TEMPLATES
// -----------------------------------------------------------------------------

export function RoadmapTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['project', project.id, 'roadmap'],
    queryFn: () => roadmapApi.overview(project.id),
  });
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [msModal, setMsModal] = useState<{ open: boolean; item?: MilestoneItem }>({ open: false });
  const [decModal, setDecModal] = useState<{ open: boolean; item?: ProjectDecisionItem }>({ open: false });
  const [appModal, setAppModal] = useState<{ open: boolean; item?: ClientApprovalItem }>({ open: false });
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyTemplateMut = useMutation({
    mutationFn: () => roadmapApi.applyTemplate(project.id, selectedTemplateId),
    onSuccess: (res) => {
      setAppliedMsg(`Added ${res.milestonesCreated} milestones and ${res.tasksCreated} tasks from template.`);
      setError(null);
      qc.invalidateQueries({ queryKey: ['project', project.id, 'roadmap'] });
      qc.invalidateQueries({ queryKey: ['project', project.id, 'tasks'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to apply template'),
  });

  const deleteMsMut = useMutation({
    mutationFn: (id: string) => roadmapApi.removeMilestone(project.id, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'roadmap'] }),
  });

  const deleteDecMut = useMutation({
    mutationFn: (id: string) => roadmapApi.removeDecision(project.id, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'roadmap'] }),
  });

  const deleteAppMut = useMutation({
    mutationFn: (id: string) => roadmapApi.removeApproval(project.id, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'roadmap'] }),
  });

  if (isLoading || !data) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading roadmap, decisions & approvals…</Card>;
  }

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} />
      {appliedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {appliedMsg}
        </div>
      )}

      {/* Apply Reusable Template */}
      {data.canEdit && data.templates.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <Layers className="h-4 w-4 text-slate-500" />
            <span>Apply Reusable Agency Workflow Template:</span>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full py-1.5 text-xs sm:w-72"
            >
              <option value="">Select workflow template…</option>
              {data.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.definition.milestones?.length ?? 0} milestones, {t.definition.tasks?.length ?? 0} tasks)
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              variant="secondary"
              disabled={!selectedTemplateId || applyTemplateMut.isPending}
              onClick={() => applyTemplateMut.mutate()}
            >
              {applyTemplateMut.isPending ? 'Applying…' : 'Apply to Project'}
            </Button>
          </div>
        </Card>
      )}

      {/* Milestones */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Flag className="h-4 w-4 text-slate-500" />
            Roadmap Milestones ({data.milestones.length})
          </h3>
          {data.canEdit && (
            <Button size="sm" onClick={() => setMsModal({ open: true })}>
              <Plus className="h-3.5 w-3.5" />
              Add Milestone
            </Button>
          )}
        </div>

        {data.milestones.length === 0 ? (
          <EmptyState title="No milestones yet" description="Create milestones across discovery, research, strategy, production, and launch—or apply a template above." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {data.milestones.map((m) => (
              <Card key={m.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="blue">{formatEnum(m.phase)}</Badge>
                    <Badge tone={statusTone(m.status)}>{formatEnum(m.status)}</Badge>
                    <Badge tone={statusTone(m.priority)}>{formatEnum(m.priority)}</Badge>
                  </div>
                  {data.canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setMsModal({ open: true, item: m })}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete milestone "${m.title}"?`)) deleteMsMut.mutate(m.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900">{m.title}</div>
                {m.description && <p className="text-xs text-slate-600">{m.description}</p>}
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {m.completedTaskCount}/{m.taskCount} tasks done
                    {m.owner ? ` · ${m.owner.name}` : ''}
                  </span>
                  <span>Due {formatDate(m.dueDate)}</span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Decisions & Client Approvals */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Project Decisions ({data.decisions.length})</h3>
            {data.canEdit && (
              <Button size="sm" variant="secondary" onClick={() => setDecModal({ open: true })}>
                <Plus className="h-3.5 w-3.5" />
                Log Decision
              </Button>
            )}
          </div>
          {data.decisions.length === 0 ? (
            <Card className="p-6 text-center text-xs text-slate-500">No project decisions recorded yet.</Card>
          ) : (
            data.decisions.map((d) => (
              <Card key={d.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge tone={statusTone(d.status)}>{formatEnum(d.status)}</Badge>
                    <span className="text-[11px] text-slate-500">{formatDate(d.decidedAt)}</span>
                  </div>
                  {data.canEdit && (
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => setDecModal({ open: true, item: d })} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => deleteDecMut.mutate(d.id)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900">{d.title}</div>
                <p className="text-xs text-slate-800"><strong>Decision:</strong> {d.decisionMade}</p>
                <p className="text-xs text-slate-600"><strong>Context:</strong> {d.context}</p>
                {d.rationale && <p className="text-xs text-slate-600"><strong>Rationale:</strong> {d.rationale}</p>}
              </Card>
            ))
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <FileCheck className="h-4 w-4 text-slate-500" />
              Client Feedback & Approvals ({data.approvals.length})
            </h3>
            {data.canEdit && (
              <Button size="sm" variant="secondary" onClick={() => setAppModal({ open: true })}>
                <Plus className="h-3.5 w-3.5" />
                Record Approval
              </Button>
            )}
          </div>
          {data.approvals.length === 0 ? (
            <Card className="p-6 text-center text-xs text-slate-500">No client approvals tracked yet.</Card>
          ) : (
            data.approvals.map((a) => (
              <Card key={a.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="blue">{formatEnum(a.entityType)}</Badge>
                    <Badge tone={statusTone(a.status)}>{formatEnum(a.status)}</Badge>
                  </div>
                  {data.canEdit && (
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => setAppModal({ open: true, item: a })} className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => deleteAppMut.mutate(a.id)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900">{a.title}</div>
                {a.summary && <p className="text-xs text-slate-600">{a.summary}</p>}
                {a.clientFeedback && (
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-800">
                    <strong>Client feedback:</strong> {a.clientFeedback}
                  </div>
                )}
                <div className="text-[11px] text-slate-500">
                  {a.clientContact ? `Approver: ${a.clientContact}` : 'Approver not specified'}
                  {a.decidedAt ? ` · Decided ${formatDate(a.decidedAt)}` : ''}
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      <MilestoneModal open={msModal.open} onClose={() => setMsModal({ open: false })} projectId={project.id} initial={msModal.item} enums={enums} />
      <DecisionModal open={decModal.open} onClose={() => setDecModal({ open: false })} projectId={project.id} initial={decModal.item} enums={enums} />
      <ApprovalModal open={appModal.open} onClose={() => setAppModal({ open: false })} projectId={project.id} initial={appModal.item} enums={enums} />
    </div>
  );
}

function MilestoneModal({
  open,
  onClose,
  projectId,
  initial,
  enums,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  initial?: MilestoneItem;
  enums?: { workflowPhase: WorkflowPhase[]; milestoneStatus: MilestoneStatus[]; taskPriority: TaskPriority[] };
}) {
  const qc = useQueryClient();
  const [phase, setPhase] = useState<WorkflowPhase>('EXECUTION');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<MilestoneStatus>('PLANNED');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPhase(initial?.phase ?? 'EXECUTION');
    setTitle(initial?.title ?? '');
    setDescription(initial?.description ?? '');
    setStatus(initial?.status ?? 'PLANNED');
    setPriority(initial?.priority ?? 'MEDIUM');
    setDueDate(toInputDate(initial?.dueDate));
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = { phase, title: title.trim(), description: description.trim() || null, status, priority, dueDate: dueDate || null };
      return initial ? roadmapApi.updateMilestone(projectId, initial.id, payload) : roadmapApi.createMilestone(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'roadmap'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save milestone'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Milestone' : 'New Roadmap Milestone'}>
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Phase">
            <Select value={phase} onChange={(e) => setPhase(e.target.value as WorkflowPhase)}>
              {(enums?.workflowPhase ?? ['DISCOVERY', 'RESEARCH', 'STRATEGY', 'PRODUCTION', 'APPROVAL', 'EXECUTION', 'MEASUREMENT', 'ITERATION']).map((p) => (
                <option key={p} value={p}>{formatEnum(p)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as MilestoneStatus)}>
              {(enums?.milestoneStatus ?? ['PLANNED', 'IN_PROGRESS', 'AT_RISK', 'COMPLETED']).map((s) => (
                <option key={s} value={s}>{formatEnum(s)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              {(enums?.taskPriority ?? ['LOW', 'MEDIUM', 'HIGH', 'URGENT']).map((p) => (
                <option key={p} value={p}>{formatEnum(p)}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Title" required><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Description"><Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <Field label="Due Date"><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function DecisionModal({
  open,
  onClose,
  projectId,
  initial,
  enums,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  initial?: ProjectDecisionItem;
  enums?: { decisionStatus: DecisionStatus[] };
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [context, setContext] = useState('');
  const [decisionMade, setDecisionMade] = useState('');
  const [rationale, setRationale] = useState('');
  const [status, setStatus] = useState<DecisionStatus>('APPROVED');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setTitle(initial?.title ?? '');
    setContext(initial?.context ?? '');
    setDecisionMade(initial?.decisionMade ?? '');
    setRationale(initial?.rationale ?? '');
    setStatus(initial?.status ?? 'APPROVED');
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = { title: title.trim(), context: context.trim(), decisionMade: decisionMade.trim(), rationale: rationale.trim() || null, status };
      return initial ? roadmapApi.updateDecision(projectId, initial.id, payload) : roadmapApi.createDecision(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'roadmap'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save decision'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Project Decision' : 'Log Project Decision'}>
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
        <ErrorBanner message={error} />
        <Field label="Decision Title" required><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Context / Situation" required><Textarea required rows={2} value={context} onChange={(e) => setContext(e.target.value)} /></Field>
        <Field label="Decision Made" required><Textarea required rows={2} value={decisionMade} onChange={(e) => setDecisionMade(e.target.value)} /></Field>
        <Field label="Rationale"><Textarea rows={2} value={rationale} onChange={(e) => setRationale(e.target.value)} /></Field>
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value as DecisionStatus)}>
            {(enums?.decisionStatus ?? ['PROPOSED', 'APPROVED', 'REVISED', 'SUPERSEDED']).map((s) => (
              <option key={s} value={s}>{formatEnum(s)}</option>
            ))}
          </Select>
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function ApprovalModal({
  open,
  onClose,
  projectId,
  initial,
  enums,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  initial?: ClientApprovalItem;
  enums?: { approvalEntityType: ApprovalEntityType[]; approvalStatus: ApprovalStatus[] };
}) {
  const qc = useQueryClient();
  const [entityType, setEntityType] = useState<ApprovalEntityType>('STRATEGY');
  const [status, setStatus] = useState<ApprovalStatus>('PENDING');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [clientFeedback, setClientFeedback] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEntityType(initial?.entityType ?? 'STRATEGY');
    setStatus(initial?.status ?? 'PENDING');
    setTitle(initial?.title ?? '');
    setSummary(initial?.summary ?? '');
    setClientContact(initial?.clientContact ?? '');
    setClientFeedback(initial?.clientFeedback ?? '');
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        entityType,
        status,
        title: title.trim(),
        summary: summary.trim() || null,
        clientContact: clientContact.trim() || null,
        clientFeedback: clientFeedback.trim() || null,
      };
      return initial ? roadmapApi.updateApproval(projectId, initial.id, payload) : roadmapApi.createApproval(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'roadmap'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save approval'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Client Approval' : 'Record Client Approval'}>
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Area">
            <Select value={entityType} onChange={(e) => setEntityType(e.target.value as ApprovalEntityType)}>
              {(enums?.approvalEntityType ?? ['STRATEGY', 'ROADMAP', 'BUDGET', 'CONTENT', 'DELIVERABLE', 'CAMPAIGN', 'OTHER']).map((t) => (
                <option key={t} value={t}>{formatEnum(t)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Approval Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as ApprovalStatus)}>
              {(enums?.approvalStatus ?? ['PENDING', 'APPROVED', 'CHANGES_REQUESTED', 'REJECTED']).map((s) => (
                <option key={s} value={s}>{formatEnum(s)}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Title" required><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Summary / Scope Approved"><Textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} /></Field>
        <Field label="Client Approver Name"><Input value={clientContact} onChange={(e) => setClientContact(e.target.value)} /></Field>
        <Field label="Client Feedback"><Textarea rows={2} value={clientFeedback} onChange={(e) => setClientFeedback(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// MODULE 7: BUDGET PLANNING & SCENARIOS
// -----------------------------------------------------------------------------

export function BudgetsTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['project', project.id, 'budgets'],
    queryFn: () => budgetsApi.overview(project.id),
  });

  const [scenarioModal, setScenarioModal] = useState<{ open: boolean; item?: BudgetScenario }>({ open: false });
  const [lineModal, setLineModal] = useState<{ open: boolean; scenarioId?: string; currency?: string; item?: BudgetLineItem }>({
    open: false,
  });
  const [error, setError] = useState<string | null>(null);

  const starterMut = useMutation({
    mutationFn: () => budgetsApi.createStarter(project.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'budgets'] }),
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create starter scenarios'),
  });

  const selectMut = useMutation({
    mutationFn: (scenarioId: string) => budgetsApi.updateScenario(project.id, scenarioId, { isSelected: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'budgets'] }),
  });

  const deleteScenarioMut = useMutation({
    mutationFn: (id: string) => budgetsApi.removeScenario(project.id, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'budgets'] }),
  });

  const deleteItemMut = useMutation({
    mutationFn: (id: string) => budgetsApi.removeLineItem(project.id, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'budgets'] }),
  });

  if (isLoading || !data) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading budget scenarios…</Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <strong>Estimates Only:</strong> {data.estimateNotice}
        </div>
      </div>

      <ErrorBanner message={error} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Budget Scenarios ({data.scenarios.length})
        </h2>
        {data.canEdit && (
          <div className="flex flex-wrap gap-2">
            {data.scenarios.length === 0 && (
              <Button size="sm" variant="secondary" onClick={() => starterMut.mutate()} disabled={starterMut.isPending}>
                <Sparkles className="h-3.5 w-3.5" />
                {starterMut.isPending ? 'Creating…' : 'Create Minimum Viable, Recommended & Growth Plans'}
              </Button>
            )}
            <Button size="sm" onClick={() => setScenarioModal({ open: true })}>
              <Plus className="h-3.5 w-3.5" />
              New Scenario
            </Button>
          </div>
        )}
      </div>

      {data.scenarios.length === 0 ? (
        <EmptyState
          title="No budget scenarios yet"
          description="Compare Minimum Viable, Recommended, and Larger Growth budget plans across media, creative, tech, research, and vendors."
        />
      ) : (
        <div className="space-y-6">
          {data.scenarios.map((s) => (
            <Card key={s.id} className={`p-5 space-y-4 ${s.isSelected ? 'ring-2 ring-slate-900' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{s.name}</h3>
                    <Badge tone={statusTone(s.type)}>{formatEnum(s.type)}</Badge>
                    {s.isSelected && <Badge tone="green">Selected Plan</Badge>}
                    {s.timelineLabel && <Badge>{s.timelineLabel}</Badge>}
                  </div>
                  <div className="mt-1 text-xl font-bold text-slate-900">
                    {formatMoney(s.totalAmount, s.currency)}{' '}
                    <span className="text-xs font-normal text-slate-500">estimated total</span>
                  </div>
                </div>

                {data.canEdit && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!s.isSelected && (
                      <Button size="sm" variant="secondary" onClick={() => selectMut.mutate(s.id)}>
                        Mark Selected
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setLineModal({ open: true, scenarioId: s.id, currency: s.currency })}>
                      <Plus className="h-3.5 w-3.5" />
                      Add Line Item
                    </Button>
                    <button type="button" onClick={() => setScenarioModal({ open: true, item: s })} className="rounded p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer">
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete scenario "${s.name}"?`)) deleteScenarioMut.mutate(s.id);
                      }}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {(s.assumptions || s.activitiesSummary || s.measurementApproach) && (
                <div className="grid gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="font-semibold text-slate-700">Activities Covered:</span>
                    <p className="mt-0.5 text-slate-600">{s.activitiesSummary || '—'}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Assumptions:</span>
                    <p className="mt-0.5 text-slate-600">{s.assumptions || '—'}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Measurement Approach:</span>
                    <p className="mt-0.5 text-slate-600">{s.measurementApproach || '—'}</p>
                  </div>
                </div>
              )}

              {s.lineItems.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2">Item</th>
                        <th className="px-3 py-2">Rate</th>
                        <th className="px-3 py-2">Frequency</th>
                        <th className="px-3 py-2">Months</th>
                        <th className="px-3 py-2 text-right">Est. Total</th>
                        {data.canEdit && <th className="px-3 py-2 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {s.lineItems.map((li) => (
                        <tr key={li.id}>
                          <td className="px-3 py-2"><Badge>{formatEnum(li.category)}</Badge></td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {li.title}
                            {li.isEstimate && <span className="ml-1.5 text-[10px] text-slate-400">(Est.)</span>}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{formatMoney(li.amount, s.currency)}</td>
                          <td className="px-3 py-2 text-slate-600">{formatEnum(li.frequency)}</td>
                          <td className="px-3 py-2 text-slate-600">{li.durationMonths}</td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-900">
                            {formatMoney(li.computedTotal, s.currency)}
                          </td>
                          {data.canEdit && (
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => setLineModal({ open: true, scenarioId: s.id, currency: s.currency, item: li })}
                                className="rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteItemMut.mutate(li.id)}
                                className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <BudgetScenarioModal open={scenarioModal.open} onClose={() => setScenarioModal({ open: false })} projectId={project.id} initial={scenarioModal.item} />
      <BudgetLineItemModal
        open={lineModal.open}
        onClose={() => setLineModal({ open: false })}
        projectId={project.id}
        scenarioId={lineModal.scenarioId ?? ''}
        currency={lineModal.currency ?? 'USD'}
        initial={lineModal.item}
      />
    </div>
  );
}

function BudgetScenarioModal({
  open,
  onClose,
  projectId,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  initial?: BudgetScenario;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [name, setName] = useState('');
  const [type, setType] = useState<BudgetScenarioType>('RECOMMENDED');
  const [currency, setCurrency] = useState('USD');
  const [timelineLabel, setTimelineLabel] = useState('');
  const [activitiesSummary, setActivitiesSummary] = useState('');
  const [assumptions, setAssumptions] = useState('');
  const [measurementApproach, setMeasurementApproach] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(initial?.name ?? '');
    setType(initial?.type ?? 'RECOMMENDED');
    setCurrency(initial?.currency ?? 'USD');
    setTimelineLabel(initial?.timelineLabel ?? '');
    setActivitiesSummary(initial?.activitiesSummary ?? '');
    setAssumptions(initial?.assumptions ?? '');
    setMeasurementApproach(initial?.measurementApproach ?? '');
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        type,
        currency: currency.trim().toUpperCase() || 'USD',
        timelineLabel: timelineLabel.trim() || null,
        activitiesSummary: activitiesSummary.trim() || null,
        assumptions: assumptions.trim() || null,
        measurementApproach: measurementApproach.trim() || null,
      };
      return initial ? budgetsApi.updateScenario(projectId, initial.id, payload) : budgetsApi.createScenario(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'budgets'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save scenario'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Budget Scenario' : 'New Budget Scenario'} maxWidth="max-w-2xl">
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Scenario Name" required><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Type">
            <Select value={type} onChange={(e) => setType(e.target.value as BudgetScenarioType)}>
              {enums?.budgetScenarioType.map((t) => <option key={t} value={t}>{formatEnum(t)}</option>)}
            </Select>
          </Field>
          <Field label="Currency"><Input maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} /></Field>
        </div>
        <Field label="Timeline Label"><Input value={timelineLabel} onChange={(e) => setTimelineLabel(e.target.value)} placeholder="e.g. Q2 2026 (3 Months)" /></Field>
        <Field label="Activities Covered"><Textarea rows={2} value={activitiesSummary} onChange={(e) => setActivitiesSummary(e.target.value)} /></Field>
        <Field label="Assumptions"><Textarea rows={2} value={assumptions} onChange={(e) => setAssumptions(e.target.value)} /></Field>
        <Field label="Measurement Approach"><Textarea rows={2} value={measurementApproach} onChange={(e) => setMeasurementApproach(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function BudgetLineItemModal({
  open,
  onClose,
  projectId,
  scenarioId,
  currency,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  scenarioId: string;
  currency: string;
  initial?: BudgetLineItem;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [category, setCategory] = useState<BudgetCategory>('MEDIA');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<BudgetFrequency>('MONTHLY');
  const [durationMonths, setDurationMonths] = useState('3');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCategory(initial?.category ?? 'MEDIA');
    setTitle(initial?.title ?? '');
    setAmount(initial ? String(initial.amount) : '');
    setFrequency(initial?.frequency ?? 'MONTHLY');
    setDurationMonths(initial ? String(initial.durationMonths) : '3');
    setNotes(initial?.notes ?? '');
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        category,
        title: title.trim(),
        amount: Number(amount),
        frequency,
        durationMonths: Number(durationMonths) || 1,
        notes: notes.trim() || null,
      };
      return initial
        ? budgetsApi.updateLineItem(projectId, initial.id, payload)
        : budgetsApi.createLineItem(projectId, scenarioId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'budgets'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save line item'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Budget Estimate' : `New Budget Line Item (${currency})`}>
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
        <ErrorBanner message={error} />
        <Field label="Category">
          <Select value={category} onChange={(e) => setCategory(e.target.value as BudgetCategory)}>
            {enums?.budgetCategory.map((c) => <option key={c} value={c}>{formatEnum(c)}</option>)}
          </Select>
        </Field>
        <Field label="Line Item Title" required><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={`Amount (${currency})`} required><Input type="number" step="0.01" min="0" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Frequency">
            <Select value={frequency} onChange={(e) => setFrequency(e.target.value as BudgetFrequency)}>
              {enums?.budgetFrequency.map((f) => <option key={f} value={f}>{formatEnum(f)}</option>)}
            </Select>
          </Field>
          <Field label="Months"><Input type="number" min="1" max="120" value={durationMonths} onChange={(e) => setDurationMonths(e.target.value)} /></Field>
        </div>
        <Field label="Notes"><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  );
}
