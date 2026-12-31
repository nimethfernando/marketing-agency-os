'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Megaphone,
  Package,
  Plus,
  Save,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { CredentialsVaultPanel } from '@/components/ai-security-panels';
import { IntakeFieldInput, StringListInput } from '@/components/intake-fields';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import {
  ApiError,
  campaignsApi,
  companiesApi,
  metaApi,
  offeringsApi,
  projectsApi,
  roadmapApi,
  tasksApi,
} from '@/lib/api';
import { CLASSIFICATION_META, formatDate, formatDateTime, formatEnum, formatMoney, statusTone, toInputDate } from '@/lib/format';
import {
  BaselineMetric,
  BusinessStage,
  BusinessUnit,
  Campaign,
  CampaignObjective,
  CampaignStatus,
  EvidenceClassification,
  IntakeFieldMeta,
  Offering,
  OfferingStage,
  OfferingType,
  ProjectDetail,
  ProjectRole,
  ProjectStatus,
  Sector,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '@/lib/types';

// -----------------------------------------------------------------------------
// OVERVIEW & EDIT PROJECT
// -----------------------------------------------------------------------------

export function ProjectOverviewTab({
  project,
  businessUnits,
}: {
  project: ProjectDetail;
  businessUnits: BusinessUnit[];
}) {
  const [editOpen, setEditOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">Adaptive Intake</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900">{project.intakeCompletion}%</div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full bg-slate-900" style={{ width: `${project.intakeCompletion}%` }} />
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">Products / Offers</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900">{project._count.offerings}</div>
          <div className="mt-1 text-xs text-slate-500">Scoped to this project</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">Campaigns</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900">{project._count.campaigns}</div>
          <div className="mt-1 text-xs text-slate-500">Linked to offers & channels</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">Tasks & Deliverables</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900">{project._count.tasks}</div>
          <div className="mt-1 text-xs text-slate-500">
            {project.taskStats.overdue} overdue · {project.taskStats.byStatus.BLOCKED ?? 0} blocked
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Objective & Scope</h2>
            {project.access.canManage && (
              <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
                <Edit3 className="h-3.5 w-3.5" />
                Edit Project
              </Button>
            )}
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Objective</div>
            <p className="mt-1 text-sm text-slate-800 whitespace-pre-line">{project.objective}</p>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Scope</div>
            <p className="mt-1 text-sm text-slate-700 whitespace-pre-line">{project.scope || 'No scope notes added.'}</p>
          </div>
          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3 text-xs">
            <div>
              <span className="text-slate-500">Business Unit</span>
              <div className="mt-0.5 font-medium text-slate-900">{project.businessUnit?.name || 'Company-wide'}</div>
            </div>
            <div>
              <span className="text-slate-500">Start Date</span>
              <div className="mt-0.5 font-medium text-slate-900">{formatDate(project.startDate)}</div>
            </div>
            <div>
              <span className="text-slate-500">Target End Date</span>
              <div className="mt-0.5 font-medium text-slate-900">{formatDate(project.endDate)}</div>
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Baseline Metrics</h2>
          {!project.baseline?.length ? (
            <p className="text-xs text-slate-400">
              No baseline metrics recorded yet. Add starting metrics in Edit Project.
            </p>
          ) : (
            <div className="space-y-2.5">
              {project.baseline.map((b, i) => (
                <div key={i} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                  <div className="font-medium text-slate-900">{b.metric}</div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900">
                    {b.value} {b.unit || ''}
                  </div>
                  {(b.source || b.asOf) && (
                    <div className="mt-1 text-[11px] text-slate-500">
                      {b.source ? `Source: ${b.source}` : ''}
                      {b.source && b.asOf ? ' · ' : ''}
                      {b.asOf ? `As of ${formatDate(b.asOf)}` : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <EditProjectModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
        businessUnits={businessUnits}
      />
    </div>
  );
}

function EditProjectModal({
  open,
  onClose,
  project,
  businessUnits,
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectDetail;
  businessUnits: BusinessUnit[];
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const { data: sectors } = useQuery({ queryKey: ['meta', 'sectors'], queryFn: metaApi.sectors });

  const [name, setName] = useState(project.name);
  const [code, setCode] = useState(project.code ?? '');
  const [businessUnitId, setBusinessUnitId] = useState(project.businessUnitId ?? '');
  const [sector, setSector] = useState<Sector>(project.sector);
  const [customerModels, setCustomerModels] = useState<string[]>(project.customerModels);
  const [stage, setStage] = useState<BusinessStage>(project.stage);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [startDate, setStartDate] = useState(toInputDate(project.startDate));
  const [endDate, setEndDate] = useState(toInputDate(project.endDate));
  const [objective, setObjective] = useState(project.objective);
  const [scope, setScope] = useState(project.scope ?? '');
  const [baseline, setBaseline] = useState<BaselineMetric[]>(project.baseline ?? []);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(project.name);
    setCode(project.code ?? '');
    setBusinessUnitId(project.businessUnitId ?? '');
    setSector(project.sector);
    setCustomerModels(project.customerModels);
    setStage(project.stage);
    setStatus(project.status);
    setStartDate(toInputDate(project.startDate));
    setEndDate(toInputDate(project.endDate));
    setObjective(project.objective);
    setScope(project.scope ?? '');
    setBaseline(project.baseline ?? []);
  }, [open, project]);

  const mut = useMutation({
    mutationFn: () =>
      projectsApi.update(project.id, {
        name: name.trim(),
        code: code.trim() || null,
        businessUnitId: businessUnitId || null,
        sector,
        customerModels,
        stage,
        status,
        startDate: startDate || null,
        endDate: endDate || null,
        objective: objective.trim(),
        scope: scope.trim() || undefined,
        baseline: baseline.filter((b) => b.metric.trim() && b.value.trim()),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      qc.invalidateQueries({ queryKey: ['project', project.id, 'intake'] });
      qc.invalidateQueries({ queryKey: ['company', project.companyId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to update project'),
  });

  return (
    <Modal open={open} onClose={onClose} title="Edit Project Settings & Baseline" maxWidth="max-w-3xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project Name" required>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Code">
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </Field>
          <Field label="Business Unit">
            <Select value={businessUnitId} onChange={(e) => setBusinessUnitId(e.target.value)}>
              <option value="">Company-wide</option>
              {businessUnits.map((bu) => (
                <option key={bu.id} value={bu.id}>
                  {bu.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Sector" help="Changing sector updates the adaptive intake schema.">
            <Select value={sector} onChange={(e) => setSector(e.target.value as Sector)}>
              {sectors?.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Stage">
            <Select value={stage} onChange={(e) => setStage(e.target.value as BusinessStage)}>
              {enums?.businessStage.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
              {enums?.projectStatus.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Start Date">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="End Date">
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>

        <Field label="Customer Models">
          <div className="flex flex-wrap gap-2">
            {(enums?.customerModels ?? ['B2B', 'B2C']).map((m) => {
              const active = customerModels.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    setCustomerModels((prev) =>
                      prev.includes(m) ? (prev.length > 1 ? prev.filter((x) => x !== m) : prev) : [...prev, m],
                    )
                  }
                  className={`rounded-lg border px-3 py-1 text-xs font-medium cursor-pointer ${
                    active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Objective" required>
          <Textarea required rows={2} value={objective} onChange={(e) => setObjective(e.target.value)} />
        </Field>
        <Field label="Scope">
          <Textarea rows={2} value={scope} onChange={(e) => setScope(e.target.value)} />
        </Field>

        <div className="space-y-2 rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">Baseline Metrics</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setBaseline([...baseline, { metric: '', value: '', unit: '', source: '' }])}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Metric
            </Button>
          </div>
          {baseline.map((b, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1.5fr_0.8fr_0.7fr_1.2fr_auto]">
              <Input
                value={b.metric}
                placeholder="Metric name"
                onChange={(e) => {
                  const next = [...baseline];
                  next[idx] = { ...b, metric: e.target.value };
                  setBaseline(next);
                }}
              />
              <Input
                value={b.value}
                placeholder="Value"
                onChange={(e) => {
                  const next = [...baseline];
                  next[idx] = { ...b, value: e.target.value };
                  setBaseline(next);
                }}
              />
              <Input
                value={b.unit ?? ''}
                placeholder="Unit"
                onChange={(e) => {
                  const next = [...baseline];
                  next[idx] = { ...b, unit: e.target.value };
                  setBaseline(next);
                }}
              />
              <Input
                value={b.source ?? ''}
                placeholder="Source (e.g. GA4)"
                onChange={(e) => {
                  const next = [...baseline];
                  next[idx] = { ...b, source: e.target.value };
                  setBaseline(next);
                }}
              />
              <button
                type="button"
                onClick={() => setBaseline(baseline.filter((_, i) => i !== idx))}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Saving…' : 'Save Project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// ADAPTIVE INTAKE TAB
// -----------------------------------------------------------------------------

export function ProjectIntakeTab({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['project', projectId, 'intake'],
    queryFn: () => projectsApi.getIntake(projectId),
  });

  const [answers, setAnswers] = useState<Record<string, Record<string, unknown>>>({});
  const [meta, setMeta] = useState<Record<string, IntakeFieldMeta>>({});
  const [dirty, setDirty] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<{ message: string; errors?: string[] } | null>(null);

  useEffect(() => {
    if (data && !dirty) {
      setAnswers(data.answers ?? {});
      setMeta(data.meta ?? {});
    }
  }, [data, dirty]);

  const saveMut = useMutation({
    mutationFn: () => projectsApi.saveIntake(projectId, answers, meta),
    onSuccess: (res) => {
      setAnswers(res.answers);
      setMeta(res.meta ?? {});
      setDirty(false);
      setSavedBanner(true);
      setError(null);
      qc.invalidateQueries({ queryKey: ['project', projectId, 'intake'] });
      qc.invalidateQueries({ queryKey: ['project', projectId, 'discovery'] });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
    },
    onError: (err) => {
      setSavedBanner(false);
      if (err instanceof ApiError) setError({ message: err.message, errors: err.errors });
      else setError({ message: 'Failed to save intake' });
    },
  });

  if (isLoading || !data) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading adaptive intake…</Card>;
  }

  const updateField = (sectionKey: string, fieldKey: string, val: unknown) => {
    setDirty(true);
    setSavedBanner(false);
    setAnswers((prev) => {
      const section = { ...(prev[sectionKey] ?? {}) };
      if (val === undefined || val === '') delete section[fieldKey];
      else section[fieldKey] = val;
      return { ...prev, [sectionKey]: section };
    });
  };

  const updateMeta = (key: string, classification: EvidenceClassification | '', sourceLabel?: string) => {
    setDirty(true);
    setSavedBanner(false);
    setMeta((prev) => {
      const next = { ...prev };
      if (!classification) {
        delete next[key];
      } else {
        next[key] = {
          classification,
          sourceLabel: sourceLabel !== undefined ? sourceLabel : prev[key]?.sourceLabel,
        };
      }
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Adaptive Intake — {data.sector.label}
              </h2>
              <Badge tone="blue">{data.customerModels.join(' + ')}</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {data.progress.requiredFilled} of {data.progress.requiredTotal} required fields completed ·{' '}
              {data.progress.answeredTotal} fields answered overall
            </p>
          </div>
          {data.canEdit && (
            <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              <Save className="h-4 w-4" />
              {saveMut.isPending ? 'Saving…' : dirty ? 'Save Intake Changes' : 'Save Intake'}
            </Button>
          )}
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-emerald-600 transition-all"
            style={{ width: `${data.progress.completion}%` }}
          />
        </div>

        {savedBanner && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            Intake saved and completion updated ({data.progress.completion}%).
          </div>
        )}

        <div className="mt-4">
          <ErrorBanner message={error?.message} errors={error?.errors} />
        </div>

        {data.progress.missing.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
              <AlertCircle className="h-4 w-4" />
              Missing Required Information ({data.progress.missing.length})
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.progress.missing.map((m) => (
                <a
                  key={`${m.sectionKey}.${m.fieldKey}`}
                  href={`#intake-${m.sectionKey}`}
                  className="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs text-amber-900 hover:bg-amber-100"
                >
                  {m.sectionTitle}: {m.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </Card>

      <div className="space-y-6">
        {data.schema.map((section) => (
          <Card key={section.key} className="p-6">
            <div id={`intake-${section.key}`} className="scroll-mt-20">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{section.title}</h3>
                  {section.description && <p className="mt-0.5 text-xs text-slate-500">{section.description}</p>}
                </div>
                <Badge
                  tone={
                    section.origin === 'sector'
                      ? 'purple'
                      : section.origin === 'customer-model'
                        ? 'blue'
                        : 'neutral'
                  }
                >
                  {section.origin === 'sector'
                    ? 'Sector-specific'
                    : section.origin === 'customer-model'
                      ? 'Customer model'
                      : 'Core'}
                </Badge>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {section.fields.map((field) => {
                  const fKey = `${section.key}.${field.key}`;
                  const fMeta = meta[fKey];
                  const clsMeta = fMeta ? CLASSIFICATION_META[fMeta.classification] : null;
                  return (
                    <div
                      key={field.key}
                      className={`space-y-2 ${field.type === 'textarea' || field.type === 'multiselect' || field.type === 'list' ? 'sm:col-span-2' : ''}`}
                    >
                      <IntakeFieldInput
                        field={field}
                        disabled={!data.canEdit}
                        value={(answers[section.key] ?? {})[field.key]}
                        onChange={(val) => updateField(section.key, field.key, val)}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {clsMeta && <Badge tone={clsMeta.tone}>{clsMeta.short}</Badge>}
                        {data.canEdit ? (
                          <>
                            <select
                              value={fMeta?.classification ?? ''}
                              onChange={(e) => updateMeta(fKey, e.target.value as EvidenceClassification | '')}
                              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600 focus:border-slate-400 focus:outline-none"
                            >
                              <option value="">Tag evidence source…</option>
                              <option value="CONFIRMED_CLIENT">Confirmed client data</option>
                              <option value="PUBLIC_RESEARCH">Public research</option>
                              <option value="TEAM_ASSUMPTION">Team assumption</option>
                              <option value="OPEN_QUESTION">Open question</option>
                            </select>
                            {fMeta?.classification && (
                              <input
                                type="text"
                                value={fMeta.sourceLabel ?? ''}
                                onChange={(e) => updateMeta(fKey, fMeta.classification, e.target.value)}
                                placeholder="Source / ref (optional)"
                                className="w-full sm:w-44 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                              />
                            )}
                          </>
                        ) : (
                          fMeta?.sourceLabel && <span className="text-slate-500">Source: {fMeta.sourceLabel}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {data.canEdit && (
        <div className="flex justify-end">
          <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            <Save className="h-4 w-4" />
            {saveMut.isPending ? 'Saving…' : 'Save Intake'}
          </Button>
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// OFFERINGS (PRODUCTS / SERVICES / OFFERS)
// -----------------------------------------------------------------------------

export function OfferingsTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const [modal, setModal] = useState<{ open: boolean; item?: Offering }>({ open: false });
  const [error, setError] = useState<string | null>(null);

  const { data: offerings, isLoading } = useQuery({
    queryKey: ['project', project.id, 'offerings'],
    queryFn: () => offeringsApi.list(project.id),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => offeringsApi.remove(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'offerings'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to delete offering'),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Products, services or offers marketed in this project — attributes adapt to {project.sectorInfo.label}.
        </p>
        {project.access.canEdit && (
          <Button onClick={() => setModal({ open: true })}>
            <Plus className="h-4 w-4" />
            Add Product / Offer
          </Button>
        )}
      </div>

      <ErrorBanner message={error} />

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading products & offers…</Card>
      ) : !offerings?.length ? (
        <EmptyState
          title="No products or offers yet"
          description="Add one or more products, services, programmes or offers being marketed in this project."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {offerings.map((o) => {
            const attrs = (o.attributes ?? {}) as Record<string, unknown>;
            return (
              <Card key={o.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                      <Package className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{o.name}</h3>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <Badge tone="blue">{formatEnum(o.type)}</Badge>
                        <Badge tone={statusTone(o.stage)}>{formatEnum(o.stage)}</Badge>
                        {o.priceAmount !== null && o.priceAmount !== undefined && (
                          <Badge tone="green">{formatMoney(o.priceAmount, o.currency)}</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  {project.access.canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setModal({ open: true, item: o })}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete "${o.name}"?`)) deleteMut.mutate(o.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                {o.valueProposition && (
                  <p className="text-xs leading-relaxed text-slate-700">{o.valueProposition}</p>
                )}

                {o.targetAudience && (
                  <div className="text-xs text-slate-600">
                    <span className="font-medium text-slate-500">Target audience: </span>
                    {o.targetAudience}
                  </div>
                )}

                {o.pricingNotes && (
                  <div className="text-xs text-slate-600">
                    <span className="font-medium text-slate-500">Pricing: </span>
                    {o.pricingNotes}
                  </div>
                )}

                {Object.keys(attrs).length > 0 && (
                  <div className="grid gap-1.5 rounded-lg bg-slate-50 p-3 text-xs">
                    {project.sectorInfo.offeringFields.map((f) => {
                      const val = attrs[f.key];
                      if (val === undefined || val === null || val === '') return null;
                      return (
                        <div key={f.key} className="flex items-baseline justify-between gap-2">
                          <span className="text-slate-500">{f.label}:</span>
                          <span className="font-medium text-slate-800 text-right">
                            {Array.isArray(val) ? val.join(', ') : typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  {o._count?.campaigns ?? 0} campaigns · {o._count?.tasks ?? 0} tasks
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <OfferingModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        project={project}
        initial={modal.item}
      />
    </div>
  );
}

function OfferingModal({
  open,
  onClose,
  project,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectDetail;
  initial?: Offering;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [name, setName] = useState('');
  const [type, setType] = useState<OfferingType>(project.sectorInfo.defaultOfferingType);
  const [stage, setStage] = useState<OfferingStage>('LIVE');
  const [priceAmount, setPriceAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [pricingNotes, setPricingNotes] = useState('');
  const [valueProposition, setValueProposition] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [description, setDescription] = useState('');
  const [attributes, setAttributes] = useState<Record<string, unknown>>({});
  const [error, setError] = useState<{ message: string; errors?: string[] } | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(initial?.name ?? '');
    setType(initial?.type ?? project.sectorInfo.defaultOfferingType);
    setStage(initial?.stage ?? 'LIVE');
    setPriceAmount(initial?.priceAmount !== null && initial?.priceAmount !== undefined ? String(initial.priceAmount) : '');
    setCurrency(initial?.currency ?? 'USD');
    setPricingNotes(initial?.pricingNotes ?? '');
    setValueProposition(initial?.valueProposition ?? '');
    setTargetAudience(initial?.targetAudience ?? '');
    setDescription(initial?.description ?? '');
    setAttributes(initial?.attributes ?? {});
  }, [open, initial, project.sectorInfo.defaultOfferingType]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        type,
        stage,
        priceAmount: priceAmount.trim() === '' ? null : Number(priceAmount),
        currency: priceAmount.trim() === '' ? null : currency.trim().toUpperCase() || 'USD',
        pricingNotes: pricingNotes.trim() || null,
        valueProposition: valueProposition.trim() || null,
        targetAudience: targetAudience.trim() || null,
        description: description.trim() || null,
        attributes,
      };
      return initial
        ? offeringsApi.update(project.id, initial.id, payload)
        : offeringsApi.create(project.id, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'offerings'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError) setError({ message: err.message, errors: err.errors });
      else setError({ message: 'Failed to save product/offer' });
    },
  });

  const allTypes = enums?.offeringType ?? [];
  const suggested = project.sectorInfo.suggestedOfferingTypes;
  const orderedTypes = [...suggested, ...allTypes.filter((t) => !suggested.includes(t))];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Product / Offer — ${initial.name}` : 'New Product, Service or Offer'}
      subtitle={`Includes attributes tailored to ${project.sectorInfo.label}.`}
      maxWidth="max-w-2xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error?.message} errors={error?.errors} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required>
            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pro Annual Plan" />
          </Field>
          <Field label="Type" required>
            <Select value={type} onChange={(e) => setType(e.target.value as OfferingType)}>
              {orderedTypes.map((t) => (
                <option key={t} value={t}>
                  {formatEnum(t)} {suggested.includes(t) ? '★' : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Stage">
            <Select value={stage} onChange={(e) => setStage(e.target.value as OfferingStage)}>
              {(enums?.offeringStage ?? ['CONCEPT', 'DEVELOPMENT', 'LAUNCHING', 'LIVE', 'IMPROVING', 'SUNSET']).map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_90px]">
            <Field label="Price">
              <Input
                type="number"
                step="0.01"
                min="0"
                value={priceAmount}
                onChange={(e) => setPriceAmount(e.target.value)}
                placeholder="Optional"
              />
            </Field>
            <Field label="Currency">
              <Input
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                placeholder="USD"
              />
            </Field>
          </div>
        </div>

        <Field label="Value Proposition">
          <Textarea rows={2} value={valueProposition} onChange={(e) => setValueProposition(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Target Audience">
            <Input value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} />
          </Field>
          <Field label="Pricing Notes">
            <Input value={pricingNotes} onChange={(e) => setPricingNotes(e.target.value)} placeholder="e.g. Per seat / monthly" />
          </Field>
        </div>

        {project.sectorInfo.offeringFields.length > 0 && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              {project.sectorInfo.label} Attributes
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {project.sectorInfo.offeringFields.map((field) => (
                <div key={field.key} className={field.type === 'list' ? 'sm:col-span-2' : ''}>
                  <IntakeFieldInput
                    field={field}
                    value={attributes[field.key]}
                    onChange={(v) =>
                      setAttributes((prev) => {
                        const next = { ...prev };
                        if (v === undefined || v === '') delete next[field.key];
                        else next[field.key] = v;
                        return next;
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Saving…' : initial ? 'Save Changes' : 'Create Product / Offer'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// CAMPAIGNS & CHANNELS
// -----------------------------------------------------------------------------

export function CampaignsTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const [modal, setModal] = useState<{ open: boolean; item?: Campaign }>({ open: false });
  const [error, setError] = useState<string | null>(null);

  const { data: campaigns, isLoading } = useQuery({
    queryKey: ['project', project.id, 'campaigns'],
    queryFn: () => campaignsApi.list(project.id),
  });
  const { data: offerings } = useQuery({
    queryKey: ['project', project.id, 'offerings'],
    queryFn: () => offeringsApi.list(project.id),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => campaignsApi.remove(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'campaigns'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to delete campaign'),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Campaigns and channel activities linked to this project&apos;s offers and goals.
        </p>
        {project.access.canEdit && (
          <Button onClick={() => setModal({ open: true })}>
            <Plus className="h-4 w-4" />
            New Campaign
          </Button>
        )}
      </div>

      <ErrorBanner message={error} />

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading campaigns…</Card>
      ) : !campaigns?.length ? (
        <EmptyState
          title="No campaigns yet"
          description="Plan a campaign across channels and optionally link it to a product or offer in this project."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {campaigns.map((c) => (
            <Card key={c.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{c.name}</h3>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone={statusTone(c.status)}>{formatEnum(c.status)}</Badge>
                      <Badge>{formatEnum(c.objective)}</Badge>
                      {c.budgetAmount !== null && c.budgetAmount !== undefined && (
                        <Badge tone="amber">{formatMoney(c.budgetAmount, c.currency)}</Badge>
                      )}
                    </div>
                  </div>
                </div>
                {project.access.canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setModal({ open: true, item: c })}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete campaign "${c.name}"?`)) deleteMut.mutate(c.id);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {c.offering && (
                <div className="text-xs text-slate-600">
                  <span className="font-medium text-slate-500">Product / Offer: </span>
                  {c.offering.name}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {c.channels.map((ch) => (
                  <Badge key={ch} tone="blue">
                    {ch}
                  </Badge>
                ))}
              </div>

              {c.keyMessage && <p className="text-xs text-slate-700">{c.keyMessage}</p>}

              {c.kpis && c.kpis.length > 0 && (
                <div className="text-xs text-slate-500">
                  <span className="font-medium">KPIs:</span> {c.kpis.join(' · ')}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                <span>
                  {c.startDate || c.endDate
                    ? `${formatDate(c.startDate)} → ${formatDate(c.endDate)}`
                    : 'Dates not scheduled'}
                </span>
                <span>{c._count?.tasks ?? 0} tasks</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <CampaignModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        project={project}
        offerings={offerings ?? []}
        initial={modal.item}
      />
    </div>
  );
}

function CampaignModal({
  open,
  onClose,
  project,
  offerings,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectDetail;
  offerings: Offering[];
  initial?: Campaign;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [name, setName] = useState('');
  const [offeringId, setOfferingId] = useState('');
  const [objective, setObjective] = useState<CampaignObjective>('AWARENESS');
  const [status, setStatus] = useState<CampaignStatus>('PLANNING');
  const [channels, setChannels] = useState<string[]>([]);
  const [customChannel, setCustomChannel] = useState('');
  const [audience, setAudience] = useState('');
  const [keyMessage, setKeyMessage] = useState('');
  const [kpis, setKpis] = useState<string[]>([]);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(initial?.name ?? '');
    setOfferingId(initial?.offeringId ?? '');
    setObjective(initial?.objective ?? 'AWARENESS');
    setStatus(initial?.status ?? 'PLANNING');
    setChannels(initial?.channels ?? project.sectorInfo.suggestedChannels.slice(0, 2));
    setCustomChannel('');
    setAudience(initial?.audience ?? '');
    setKeyMessage(initial?.keyMessage ?? '');
    setKpis(initial?.kpis ?? []);
    setBudgetAmount(initial?.budgetAmount !== null && initial?.budgetAmount !== undefined ? String(initial.budgetAmount) : '');
    setCurrency(initial?.currency ?? 'USD');
    setStartDate(toInputDate(initial?.startDate));
    setEndDate(toInputDate(initial?.endDate));
  }, [open, initial, project.sectorInfo.suggestedChannels]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        offeringId: offeringId || null,
        objective,
        status,
        channels,
        audience: audience.trim() || null,
        keyMessage: keyMessage.trim() || null,
        kpis,
        budgetAmount: budgetAmount.trim() === '' ? null : Number(budgetAmount),
        currency: budgetAmount.trim() === '' ? null : currency.trim().toUpperCase() || 'USD',
        startDate: startDate || null,
        endDate: endDate || null,
      };
      return initial
        ? campaignsApi.update(project.id, initial.id, payload)
        : campaignsApi.create(project.id, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'campaigns'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save campaign'),
  });

  const toggleChannel = (ch: string) => {
    setChannels((prev) => (prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch]));
  };

  const suggested = project.sectorInfo.suggestedChannels;
  const allChannels = [...new Set([...suggested, ...(enums?.channels ?? []), ...channels])];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Campaign — ${initial.name}` : 'New Campaign'}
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

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Campaign Name" required>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Linked Product / Offer">
            <Select value={offeringId} onChange={(e) => setOfferingId(e.target.value)}>
              <option value="">Project-wide (no single offer)</option>
              {offerings.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Objective">
            <Select value={objective} onChange={(e) => setObjective(e.target.value as CampaignObjective)}>
              {(enums?.campaignObjective ?? ['AWARENESS', 'LEADS', 'CONVERSIONS', 'LAUNCH']).map((o) => (
                <option key={o} value={o}>
                  {formatEnum(o)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as CampaignStatus)}>
              {(enums?.campaignStatus ?? ['PLANNING', 'READY', 'LIVE', 'PAUSED', 'COMPLETED']).map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">
            Channels <span className="text-rose-500">*</span>
            <span className="ml-2 font-normal text-slate-400">(★ suggested for {project.sectorInfo.label})</span>
          </label>
          <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2.5">
            {allChannels.map((ch) => {
              const active = channels.includes(ch);
              const isSuggested = suggested.includes(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => toggleChannel(ch)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : isSuggested
                        ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isSuggested ? '★ ' : ''}
                  {ch}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <Input
              value={customChannel}
              onChange={(e) => setCustomChannel(e.target.value)}
              placeholder="Add custom channel…"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                const c = customChannel.trim();
                if (c && !channels.includes(c)) setChannels([...channels, c]);
                setCustomChannel('');
              }}
            >
              Add
            </Button>
          </div>
        </div>

        <Field label="Target Audience">
          <Input value={audience} onChange={(e) => setAudience(e.target.value)} />
        </Field>
        <Field label="Key Message">
          <Textarea rows={2} value={keyMessage} onChange={(e) => setKeyMessage(e.target.value)} />
        </Field>
        <Field label="Planned KPIs">
          <StringListInput value={kpis} onChange={setKpis} placeholder="e.g. Qualified leads" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Budget">
            <Input type="number" step="0.01" min="0" value={budgetAmount} onChange={(e) => setBudgetAmount(e.target.value)} />
          </Field>
          <Field label="Currency">
            <Input maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
          </Field>
          <Field label="Start Date">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="End Date">
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending || channels.length === 0}>
            {mut.isPending ? 'Saving…' : initial ? 'Save Changes' : 'Create Campaign'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// TASKS & DELIVERABLES
// -----------------------------------------------------------------------------

export function TasksTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modal, setModal] = useState<{ open: boolean; item?: TaskItem }>({ open: false });
  const [error, setError] = useState<string | null>(null);

  const { data: tasks, isLoading } = useQuery({
    queryKey: ['project', project.id, 'tasks', statusFilter, typeFilter],
    queryFn: () =>
      tasksApi.listForProject(project.id, {
        status: statusFilter || undefined,
        type: typeFilter || undefined,
      }),
  });
  const { data: offerings } = useQuery({
    queryKey: ['project', project.id, 'offerings'],
    queryFn: () => offeringsApi.list(project.id),
  });
  const { data: campaigns } = useQuery({
    queryKey: ['project', project.id, 'campaigns'],
    queryFn: () => campaignsApi.list(project.id),
  });
  const { data: roadmap } = useQuery({
    queryKey: ['project', project.id, 'roadmap'],
    queryFn: () => roadmapApi.overview(project.id),
  });

  const quickStatusMut = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      tasksApi.update(project.id, taskId, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'tasks'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to update status'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => tasksApi.remove(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'tasks'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to delete task'),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full sm:w-40">
            <option value="">All statuses</option>
            {enums?.taskStatus.map((s) => (
              <option key={s} value={s}>
                {formatEnum(s)}
              </option>
            ))}
          </Select>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-full sm:w-40">
            <option value="">All types</option>
            {enums?.taskType.map((t) => (
              <option key={t} value={t}>
                {formatEnum(t)}
              </option>
            ))}
          </Select>
        </div>

        {project.access.canEdit && (
          <Button onClick={() => setModal({ open: true })}>
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
        )}
      </div>

      <ErrorBanner message={error} />

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading tasks…</Card>
      ) : !tasks?.length ? (
        <EmptyState
          title="No tasks matching filters"
          description="Create research, content, creative, decision, campaign or client approval tasks."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Task / Deliverable</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Due</th>
                  {project.access.canEdit && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{t.title}</div>
                      {(t.milestone || t.offering || t.campaign) && (
                        <div className="mt-0.5 text-xs text-slate-500">
                          {t.milestone ? `Milestone: ${t.milestone.title}` : ''}
                          {t.milestone && (t.offering || t.campaign) ? ' · ' : ''}
                          {t.offering ? `Offer: ${t.offering.name}` : ''}
                          {t.offering && t.campaign ? ' · ' : ''}
                          {t.campaign ? `Campaign: ${t.campaign.name}` : ''}
                        </div>
                      )}
                      {t.blockerNote && (
                        <div className="mt-0.5 text-xs text-rose-700">Blocker: {t.blockerNote}</div>
                      )}
                      {t.dependencies && t.dependencies.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {t.dependencies.map((d) => (
                            <Badge key={d.id} tone="amber">
                              Depends on: {d.dependsOnTask.title} ({formatEnum(d.dependsOnTask.status)})
                            </Badge>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge>{formatEnum(t.type)}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {project.access.canEdit ? (
                        <Select
                          value={t.status}
                          onChange={(e) => quickStatusMut.mutate({ taskId: t.id, status: e.target.value as TaskStatus })}
                          className="w-36 py-1 text-xs"
                        >
                          {enums?.taskStatus.map((s) => (
                            <option key={s} value={s}>
                              {formatEnum(s)}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Badge tone={statusTone(t.status)}>{formatEnum(t.status)}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(t.priority)}>{formatEnum(t.priority)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{t.assignee?.name ?? 'Unassigned'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(t.dueDate)}</td>
                    {project.access.canEdit && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setModal({ open: true, item: t })}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete task "${t.title}"?`)) deleteMut.mutate(t.id);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <TaskModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        project={project}
        offerings={offerings ?? []}
        campaigns={campaigns ?? []}
        milestones={roadmap?.milestones ?? []}
        allTasks={tasks ?? []}
        initial={modal.item}
      />
    </div>
  );
}

function TaskModal({
  open,
  onClose,
  project,
  offerings,
  campaigns,
  milestones,
  allTasks,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectDetail;
  offerings: Offering[];
  campaigns: Campaign[];
  milestones: { id: string; title: string }[];
  allTasks: TaskItem[];
  initial?: TaskItem;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const { data: projectMembers } = useQuery({
    queryKey: ['project', project.id, 'members'],
    queryFn: () => projectsApi.listMembers(project.id),
    enabled: open,
  });
  const { data: companyMembers } = useQuery({
    queryKey: ['company', project.companyId, 'members'],
    queryFn: () => companiesApi.listMembers(project.companyId),
    enabled: open,
  });

  // Eligible assignees: project members + company OWNER/MANAGERs
  const assigneeMap = new Map<string, { id: string; name: string }>();
  for (const m of projectMembers ?? []) assigneeMap.set(m.user.id, { id: m.user.id, name: m.user.name });
  for (const m of companyMembers ?? []) {
    if (m.role === 'OWNER' || m.role === 'MANAGER') assigneeMap.set(m.user.id, { id: m.user.id, name: m.user.name });
  }
  const assignees = [...assigneeMap.values()];

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [blockerNote, setBlockerNote] = useState('');
  const [type, setType] = useState<TaskType>('OTHER');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [milestoneId, setMilestoneId] = useState('');
  const [offeringId, setOfferingId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [depTaskId, setDepTaskId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setTitle(initial?.title ?? '');
    setDescription(initial?.description ?? '');
    setBlockerNote(initial?.blockerNote ?? '');
    setType(initial?.type ?? 'OTHER');
    setStatus(initial?.status ?? 'TODO');
    setPriority(initial?.priority ?? 'MEDIUM');
    setMilestoneId(initial?.milestoneId ?? '');
    setOfferingId(initial?.offeringId ?? '');
    setCampaignId(initial?.campaignId ?? '');
    setAssigneeId(initial?.assigneeId ?? '');
    setDueDate(toInputDate(initial?.dueDate));
    setDepTaskId('');
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        blockerNote: blockerNote.trim() || null,
        type,
        status,
        priority,
        milestoneId: milestoneId || null,
        offeringId: offeringId || null,
        campaignId: campaignId || null,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
      };
      return initial ? tasksApi.update(project.id, initial.id, payload) : tasksApi.create(project.id, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'tasks'] });
      qc.invalidateQueries({ queryKey: ['project', project.id, 'roadmap'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save task'),
  });

  const addDepMut = useMutation({
    mutationFn: (dependsOnTaskId: string) => tasksApi.addDependency(project.id, initial!.id, dependsOnTaskId),
    onSuccess: () => {
      setDepTaskId('');
      setError(null);
      qc.invalidateQueries({ queryKey: ['project', project.id, 'tasks'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to add dependency'),
  });

  const removeDepMut = useMutation({
    mutationFn: (dependsOnTaskId: string) => tasksApi.removeDependency(project.id, initial!.id, dependsOnTaskId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'tasks'] }),
  });

  const currentDeps = new Set((initial?.dependencies ?? []).map((d) => d.dependsOnTask.id));
  const candidateDeps = allTasks.filter((t) => t.id !== initial?.id && !currentDeps.has(t.id));

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Task' : 'New Task / Deliverable'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        <Field label="Title" required>
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Description">
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Type">
            <Select value={type} onChange={(e) => setType(e.target.value as TaskType)}>
              {enums?.taskType.map((t) => (
                <option key={t} value={t}>
                  {formatEnum(t)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
              {enums?.taskStatus.map((s) => (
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

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Roadmap Milestone">
            <Select value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)}>
              <option value="">None</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Campaign">
            <Select value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
              <option value="">None</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Product / Offer">
            <Select value={offeringId} onChange={(e) => setOfferingId(e.target.value)}>
              <option value="">None</option>
              {offerings.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assignee" help="Restricted to members with project access.">
            <Select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Unassigned</option>
              {assignees.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Due Date">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Blocker Note">
            <Input value={blockerNote} onChange={(e) => setBlockerNote(e.target.value)} placeholder="If blocked or waiting on client…" />
          </Field>
        </div>

        {initial && (
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <span className="text-xs font-semibold text-slate-700">Task Dependencies</span>
            <div className="flex gap-2">
              <Select value={depTaskId} onChange={(e) => setDepTaskId(e.target.value)} className="text-xs">
                <option value="">Select prerequisite task…</option>
                {candidateDeps.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({formatEnum(t.status)})
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={!depTaskId || addDepMut.isPending}
                onClick={() => depTaskId && addDepMut.mutate(depTaskId)}
              >
                Link
              </Button>
            </div>
            {(initial.dependencies ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {initial.dependencies!.map((d) => (
                  <Badge key={d.id} tone="amber">
                    {d.dependsOnTask.title}
                    <button
                      type="button"
                      onClick={() => removeDepMut.mutate(d.dependsOnTask.id)}
                      className="ml-1 hover:text-rose-700 cursor-pointer"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Saving…' : initial ? 'Save Task' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// TEAM & ACTIVITY
// -----------------------------------------------------------------------------

export function ProjectMembersTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const { data: members } = useQuery({
    queryKey: ['project', project.id, 'members'],
    queryFn: () => projectsApi.listMembers(project.id),
  });
  const { data: companyMembers } = useQuery({
    queryKey: ['company', project.companyId, 'members'],
    queryFn: () => companiesApi.listMembers(project.companyId),
  });

  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<ProjectRole>('CONTRIBUTOR');
  const [error, setError] = useState<string | null>(null);

  const addMut = useMutation({
    mutationFn: () => projectsApi.addMember(project.id, { userId, role }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'members'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      setUserId('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to add member'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, role }: { id: string; role: ProjectRole }) => projectsApi.updateMember(project.id, id, { role }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id, 'members'] }),
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to update role'),
  });

  const removeMut = useMutation({
    mutationFn: (id: string) => projectsApi.removeMember(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'members'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to remove member'),
  });

  const existingIds = new Set((members ?? []).map((m) => m.user.id));
  const candidates = (companyMembers ?? []).filter((cm) => !existingIds.has(cm.user.id));

  return (
    <div className="space-y-4">
      <Card className="border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
          <Shield className="h-4 w-4 text-emerald-600" />
          Project Membership & Effective Access
        </div>
        <p className="mt-1">
          Only members of <strong>{project.company.name}</strong> can be added here. Company{' '}
          <strong>VIEWER</strong>s remain read-only even if added to a project; company <strong>OWNER/MANAGER</strong>s
          automatically manage all projects in the company.
        </p>
      </Card>

      <ErrorBanner message={error} />

      {project.access.canManage && (
        <Card className="p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (userId) addMut.mutate();
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="w-full sm:min-w-[220px] sm:flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Add from {project.company.name} members
              </label>
              <Select value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">Select company member…</option>
                {candidates.map((cm) => (
                  <option key={cm.user.id} value={cm.user.id}>
                    {cm.user.name} ({cm.role})
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-full sm:w-40">
              <label className="mb-1 block text-xs font-medium text-slate-700">Project Role</label>
              <Select value={role} onChange={(e) => setRole(e.target.value as ProjectRole)}>
                {(enums?.projectRole ?? ['LEAD', 'CONTRIBUTOR', 'VIEWER']).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" disabled={!userId || addMut.isPending}>
              <UserPlus className="h-4 w-4" />
              Add to Project
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Company Role</th>
              <th className="px-4 py-3">Project Role</th>
              <th className="px-4 py-3">Effective Access</th>
              {project.access.canManage && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {members?.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{m.user.name}</div>
                  <div className="text-xs text-slate-500">{m.user.email}</div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{m.companyRole ?? 'ADMIN'}</td>
                <td className="px-4 py-3">
                  {project.access.canManage ? (
                    <Select
                      value={m.role}
                      onChange={(e) => updateMut.mutate({ id: m.id, role: e.target.value as ProjectRole })}
                      className="w-36 py-1 text-xs"
                    >
                      {(enums?.projectRole ?? ['LEAD', 'CONTRIBUTOR', 'VIEWER']).map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Badge>{m.role}</Badge>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={m.effectiveLevel === 'MANAGE' ? 'green' : m.effectiveLevel === 'EDIT' ? 'blue' : 'neutral'}>
                    {m.effectiveLevel}
                  </Badge>
                </td>
                {project.access.canManage && (
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => removeMut.mutate(m.id)}>
                      Remove
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          </table>
        </div>
      </Card>

      <CredentialsVaultPanel scope="PROJECT" targetId={project.id} canManage={project.access.canManage} />
    </div>
  );
}

export function ProjectActivityTab({ projectId }: { projectId: string }) {
  const { data: activity, isLoading } = useQuery({
    queryKey: ['project', projectId, 'activity'],
    queryFn: () => projectsApi.activity(projectId),
  });

  if (isLoading) return <Card className="p-8 text-center text-sm text-slate-500">Loading activity…</Card>;

  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-slate-900">Project Audit Trail</h2>
      <div className="mt-4 divide-y divide-slate-100">
        {!activity?.length ? (
          <p className="py-8 text-center text-xs text-slate-500">No activity recorded yet.</p>
        ) : (
          activity.map((a) => (
            <div key={a.id} className="flex flex-wrap items-start justify-between gap-2 py-3 sm:flex-nowrap sm:gap-4">
              <div className="min-w-0 flex-1">
                <div className="break-words text-sm font-medium text-slate-800">{a.summary || `${a.action} ${a.entityType}`}</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {a.actorName ?? 'System'} · {a.entityType} · {a.action}
                </div>
              </div>
              <div className="shrink-0 text-xs text-slate-400">{formatDateTime(a.createdAt)}</div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
