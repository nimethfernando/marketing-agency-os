'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Sparkles, Trash2 } from 'lucide-react';
import { StringListInput } from '@/components/intake-fields';
import { Badge, Button, ErrorBanner, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { ApiError, companiesApi, metaApi, projectsApi } from '@/lib/api';
import { formatEnum, toInputDate } from '@/lib/format';
import {
  AudienceItem,
  BusinessStage,
  BusinessUnit,
  BusinessUnitType,
  CompanyDetail,
  CompanyStatus,
  CompetitorItem,
  ProjectStatus,
  Sector,
} from '@/lib/types';

export function CompanyFormModal({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: CompanyDetail;
  onSaved?: (company: CompanyDetail) => void;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [headquarters, setHeadquarters] = useState('');
  const [status, setStatus] = useState<CompanyStatus>('ACTIVE');
  const [description, setDescription] = useState('');
  const [markets, setMarkets] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [audiences, setAudiences] = useState<AudienceItem[]>([]);
  const [competitors, setCompetitors] = useState<CompetitorItem[]>([]);
  const [voice, setVoice] = useState('');
  const [tone, setTone] = useState('');
  const [colors, setColors] = useState<string[]>([]);
  const [typography, setTypography] = useState('');
  const [dos, setDos] = useState<string[]>([]);
  const [donts, setDonts] = useState<string[]>([]);
  const [assetsUrl, setAssetsUrl] = useState('');
  const [brandNotes, setBrandNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(initial?.name ?? '');
    setLegalName(initial?.legalName ?? '');
    setWebsite(initial?.website ?? '');
    setIndustry(initial?.industry ?? '');
    setHeadquarters(initial?.headquarters ?? '');
    setStatus(initial?.status ?? 'ACTIVE');
    setDescription(initial?.description ?? '');
    setMarkets(initial?.markets ?? []);
    setLocations(initial?.locations ?? []);
    setGoals(initial?.goals ?? []);
    setAudiences(initial?.audiences ?? []);
    setCompetitors(initial?.competitors ?? []);
    setVoice(initial?.brandGuidelines?.voice ?? '');
    setTone(initial?.brandGuidelines?.tone ?? '');
    setColors(initial?.brandGuidelines?.colors ?? []);
    setTypography(initial?.brandGuidelines?.typography ?? '');
    setDos(initial?.brandGuidelines?.dos ?? []);
    setDonts(initial?.brandGuidelines?.donts ?? []);
    setAssetsUrl(initial?.brandGuidelines?.assetsUrl ?? '');
    setBrandNotes(initial?.brandGuidelines?.notes ?? '');
  }, [open, initial]);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        legalName: legalName.trim() || null,
        website: website.trim() || null,
        industry: industry.trim() || null,
        headquarters: headquarters.trim() || null,
        status,
        description: description.trim() || null,
        markets,
        locations,
        goals,
        audiences: audiences.filter((a) => a.name.trim()),
        competitors: competitors.filter((c) => c.name.trim()),
        brandGuidelines: {
          voice: voice.trim() || undefined,
          tone: tone.trim() || undefined,
          colors: colors.length ? colors : undefined,
          typography: typography.trim() || undefined,
          dos: dos.length ? dos : undefined,
          donts: donts.length ? donts : undefined,
          assetsUrl: assetsUrl.trim() || undefined,
          notes: brandNotes.trim() || undefined,
        },
      };
      return initial ? companiesApi.update(initial.id, payload) : companiesApi.create(payload);
    },
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['companies'] });
      if (initial) qc.invalidateQueries({ queryKey: ['company', initial.id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      onSaved?.(saved);
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save company'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Company — ${initial.name}` : 'New Client Company'}
      subtitle="Company-level background, markets, audiences, competitors and brand guidelines."
      maxWidth="max-w-3xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-5"
      >
        <ErrorBanner message={error} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company Name" required>
            <Input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Corp" />
          </Field>
          <Field label="Legal Name">
            <Input value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Acme Holdings Ltd." />
          </Field>
          <Field label="Website" help="Include https:// or http://">
            <Input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://example.com" />
          </Field>
          <Field label="Industry">
            <Input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="CleanTech Manufacturing" />
          </Field>
          <Field label="Headquarters">
            <Input value={headquarters} onChange={(e) => setHeadquarters(e.target.value)} placeholder="Munich, Germany" />
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as CompanyStatus)}>
              {(enums?.companyStatus ?? ['PROSPECT', 'ACTIVE', 'PAUSED', 'ARCHIVED']).map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Business Background">
          <Textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Overview of what the company does, history, positioning…"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Target Markets">
            <StringListInput value={markets} onChange={setMarkets} placeholder="e.g. DACH, UK" />
          </Field>
          <Field label="Locations / Sites">
            <StringListInput value={locations} onChange={setLocations} placeholder="e.g. Berlin HQ" />
          </Field>
          <Field label="Company Goals">
            <StringListInput value={goals} onChange={setGoals} placeholder="e.g. +30% B2B pipeline" />
          </Field>
        </div>

        {/* Audiences */}
        <div className="space-y-2 rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">Core Audiences</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setAudiences([...audiences, { name: '', description: '' }])}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Audience
            </Button>
          </div>
          {audiences.map((aud, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
              <Input
                value={aud.name}
                onChange={(e) => {
                  const next = [...audiences];
                  next[idx] = { ...aud, name: e.target.value };
                  setAudiences(next);
                }}
                placeholder="Segment name"
              />
              <Input
                value={aud.description ?? ''}
                onChange={(e) => {
                  const next = [...audiences];
                  next[idx] = { ...aud, description: e.target.value };
                  setAudiences(next);
                }}
                placeholder="Needs, role, buying behaviour…"
              />
              <button
                type="button"
                onClick={() => setAudiences(audiences.filter((_, i) => i !== idx))}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Competitors */}
        <div className="space-y-2 rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">Known Competitors</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setCompetitors([...competitors, { name: '', website: '', notes: '' }])}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Competitor
            </Button>
          </div>
          {competitors.map((comp, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_1.2fr_auto]">
              <Input
                value={comp.name}
                onChange={(e) => {
                  const next = [...competitors];
                  next[idx] = { ...comp, name: e.target.value };
                  setCompetitors(next);
                }}
                placeholder="Competitor"
              />
              <Input
                value={comp.website ?? ''}
                onChange={(e) => {
                  const next = [...competitors];
                  next[idx] = { ...comp, website: e.target.value };
                  setCompetitors(next);
                }}
                placeholder="Website"
              />
              <Input
                value={comp.notes ?? ''}
                onChange={(e) => {
                  const next = [...competitors];
                  next[idx] = { ...comp, notes: e.target.value };
                  setCompetitors(next);
                }}
                placeholder="Positioning / notes"
              />
              <button
                type="button"
                onClick={() => setCompetitors(competitors.filter((_, i) => i !== idx))}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Brand Guidelines */}
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">Brand Guidelines</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Brand Voice">
              <Input value={voice} onChange={(e) => setVoice(e.target.value)} placeholder="Clear, authoritative, practical" />
            </Field>
            <Field label="Tone">
              <Input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="Warm yet evidence-led" />
            </Field>
            <Field label="Typography">
              <Input value={typography} onChange={(e) => setTypography(e.target.value)} placeholder="Inter / Source Serif" />
            </Field>
            <Field label="Brand Assets URL">
              <Input value={assetsUrl} onChange={(e) => setAssetsUrl(e.target.value)} placeholder="https://drive.google.com/..." />
            </Field>
            <Field label="Brand Colors">
              <StringListInput value={colors} onChange={setColors} placeholder="e.g. #0F172A" />
            </Field>
            <Field label="Brand Do's">
              <StringListInput value={dos} onChange={setDos} placeholder="Add rule…" />
            </Field>
            <Field label="Brand Don'ts">
              <StringListInput value={donts} onChange={setDonts} placeholder="Add restriction…" />
            </Field>
            <Field label="Additional Brand Notes">
              <Input value={brandNotes} onChange={(e) => setBrandNotes(e.target.value)} />
            </Field>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : initial ? 'Save Changes' : 'Create Company'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function BusinessUnitModal({
  open,
  onClose,
  companyId,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  companyId: string;
  initial?: BusinessUnit;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const [name, setName] = useState('');
  const [type, setType] = useState<BusinessUnitType>('DIVISION');
  const [description, setDescription] = useState('');
  const [markets, setMarkets] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(initial?.name ?? '');
    setType(initial?.type ?? 'DIVISION');
    setDescription(initial?.description ?? '');
    setMarkets(initial?.markets ?? []);
    setIsActive(initial?.isActive ?? true);
  }, [open, initial]);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        type,
        description: description.trim() || undefined,
        markets,
        isActive,
      };
      return initial
        ? companiesApi.updateBusinessUnit(companyId, initial.id, payload)
        : companiesApi.createBusinessUnit(companyId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company', companyId] });
      qc.invalidateQueries({ queryKey: ['company', companyId, 'tree'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save business unit'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Business Unit — ${initial.name}` : 'New Business Unit / Brand'}
      subtitle="Optional divisions, sub-brands, regions or product lines under this company."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        <Field label="Name" required>
          <Input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. EMEA Retail Division" />
        </Field>
        <Field label="Unit Type">
          <Select value={type} onChange={(e) => setType(e.target.value as BusinessUnitType)}>
            {(enums?.businessUnitType ?? ['DIVISION', 'SUB_BRAND', 'REGION', 'PRODUCT_LINE', 'OTHER']).map((t) => (
              <option key={t} value={t}>
                {formatEnum(t)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Description">
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="Markets">
          <StringListInput value={markets} onChange={setMarkets} placeholder="e.g. UK, France" />
        </Field>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded" />
          Active business unit
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : initial ? 'Save Unit' : 'Create Unit'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function CreateProjectModal({
  open,
  onClose,
  companyId,
  businessUnits,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  companyId: string;
  businessUnits: BusinessUnit[];
  onCreated: (projectId: string) => void;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const { data: sectors } = useQuery({ queryKey: ['meta', 'sectors'], queryFn: metaApi.sectors });

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [businessUnitId, setBusinessUnitId] = useState('');
  const [sector, setSector] = useState<Sector>('ECOMMERCE');
  const [customerModels, setCustomerModels] = useState<string[]>(['B2C']);
  const [stage, setStage] = useState<BusinessStage>('LAUNCHED');
  const [status, setStatus] = useState<ProjectStatus>('DISCOVERY');
  const [objective, setObjective] = useState('');
  const [scope, setScope] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [seedStarterTasks, setSeedStarterTasks] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { data: sectorDetail } = useQuery({
    queryKey: ['meta', 'sector', sector, customerModels],
    queryFn: () => metaApi.sectorDetail(sector, customerModels),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName('');
    setCode('');
    setBusinessUnitId('');
    setSector('ECOMMERCE');
    setCustomerModels(['B2C']);
    setStage('LAUNCHED');
    setStatus('DISCOVERY');
    setObjective('');
    setScope('');
    setStartDate('');
    setEndDate('');
    setSeedStarterTasks(true);
  }, [open]);

  const mutation = useMutation({
    mutationFn: () =>
      projectsApi.create(companyId, {
        name: name.trim(),
        code: code.trim() || undefined,
        businessUnitId: businessUnitId || null,
        sector,
        customerModels,
        stage,
        status,
        objective: objective.trim(),
        scope: scope.trim() || undefined,
        startDate: startDate || null,
        endDate: endDate || null,
        seedStarterTasks,
      }),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['company', companyId] });
      qc.invalidateQueries({ queryKey: ['company', companyId, 'projects'] });
      qc.invalidateQueries({ queryKey: ['company', companyId, 'tree'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      onCreated(created.id);
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create project'),
  });

  const toggleModel = (model: string) => {
    setCustomerModels((prev) =>
      prev.includes(model) ? (prev.length > 1 ? prev.filter((m) => m !== model) : prev) : [...prev, model],
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Project with Adaptive Sector Intake"
      subtitle="Select the business sector and customer models — Nimeth adapts intake sections, offering fields and starter tasks automatically."
      maxWidth="max-w-3xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-5"
      >
        <ErrorBanner message={error} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project Name" required>
            <Input
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Q3 European Expansion"
            />
          </Field>
          <Field label="Project Code" help="Optional short ID (letters, numbers, - or _)">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. HEL-Q3"
              maxLength={32}
            />
          </Field>
          <Field label="Business Unit / Brand">
            <Select value={businessUnitId} onChange={(e) => setBusinessUnitId(e.target.value)}>
              <option value="">Company-wide (no specific unit)</option>
              {businessUnits.map((bu) => (
                <option key={bu.id} value={bu.id}>
                  {bu.name} ({formatEnum(bu.type)})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Business Stage">
            <Select value={stage} onChange={(e) => setStage(e.target.value as BusinessStage)}>
              {(enums?.businessStage ?? ['IDEA', 'PRE_LAUNCH', 'LAUNCHED', 'GROWTH', 'MATURE', 'TURNAROUND']).map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">
            Business Sector <span className="text-rose-500">*</span>
          </label>
          <div className="grid gap-2 sm:grid-cols-3">
            {sectors?.map((s) => {
              const selected = sector === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSector(s.key)}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="text-xs font-semibold">{s.label}</div>
                  <div className={`mt-1 line-clamp-2 text-[11px] ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                    {s.examples.join(', ')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">
            Customer Models <span className="text-rose-500">*</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {(enums?.customerModels ?? ['B2B', 'B2C', 'B2B2C', 'D2C', 'B2G', 'C2C']).map((m) => {
              const active = customerModels.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleModel(m)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>

        {sectorDetail && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Adaptive Intake Preview — {sectorDetail.label}
            </div>
            {sectorDetail.notices.length > 0 && (
              <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Sector Compliance & Guardrails
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {sectorDetail.notices.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Intake Sections ({sectorDetail.intakePreview.length})
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {sectorDetail.intakePreview.map((sec) => (
                  <Badge
                    key={sec.key}
                    tone={sec.origin === 'sector' ? 'purple' : sec.origin === 'customer-model' ? 'blue' : 'neutral'}
                  >
                    {sec.title}
                  </Badge>
                ))}
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={seedStarterTasks}
                onChange={(e) => setSeedStarterTasks(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Create {sectorDetail.starterTasks.length} sector-adapted starter discovery tasks automatically
            </label>
          </div>
        )}

        <Field label="Project Objective" required>
          <Textarea
            required
            minLength={5}
            rows={2}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="Clear outcome or business objective for this engagement…"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Initial Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
              {(enums?.projectStatus ?? ['DRAFT', 'DISCOVERY', 'ACTIVE', 'ON_HOLD']).map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Start Date">
            <Input type="date" value={toInputDate(startDate)} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Target End Date">
            <Input type="date" value={toInputDate(endDate)} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>

        <Field label="Scope Notes">
          <Textarea rows={2} value={scope} onChange={(e) => setScope(e.target.value)} placeholder="Deliverables, regions or channels in scope…" />
        </Field>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating…' : 'Create Project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
