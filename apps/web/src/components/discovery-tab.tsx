'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  ExternalLink,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { ApiError, companiesApi, discoveryApi, metaApi, projectsApi } from '@/lib/api';
import { CLASSIFICATION_META, formatDate, formatEnum, statusTone, toInputDate } from '@/lib/format';
import {
  ChecklistItemStatus,
  DiscoveryCategory,
  DiscoveryChecklistItem,
  DiscoveryEntry,
  DiscoveryEntryStatus,
  EvidenceClassification,
  EvidenceConfidence,
  ProjectDetail,
  TaskPriority,
} from '@/lib/types';

type SubView = 'board' | 'checklist';

const CLASSIFICATION_ORDER: EvidenceClassification[] = [
  'CONFIRMED_CLIENT',
  'PUBLIC_RESEARCH',
  'TEAM_ASSUMPTION',
  'OPEN_QUESTION',
];

export function DiscoveryTab({
  project,
  onNavigateTab,
}: {
  project: ProjectDetail;
  onNavigateTab: (tab: 'overview' | 'intake' | 'tasks') => void;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const { data, isLoading } = useQuery({
    queryKey: ['project', project.id, 'discovery'],
    queryFn: () => discoveryApi.overview(project.id),
  });

  const [view, setView] = useState<SubView>('board');
  const [classFilter, setClassFilter] = useState<EvidenceClassification | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [checklistStatusFilter, setChecklistStatusFilter] = useState('');
  const [entryModal, setEntryModal] = useState<{ open: boolean; item?: DiscoveryEntry; defaultClass?: EvidenceClassification }>({
    open: false,
  });
  const [promoteTarget, setPromoteTarget] = useState<DiscoveryEntry | null>(null);
  const [checklistModal, setChecklistModal] = useState<{ open: boolean; item?: DiscoveryChecklistItem }>({ open: false });
  const [error, setError] = useState<string | null>(null);
  const [taskCreatedTitle, setTaskCreatedTitle] = useState<string | null>(null);

  const syncMut = useMutation({
    mutationFn: () => discoveryApi.syncChecklist(project.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'discovery'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to sync checklist'),
  });

  const deleteEntryMut = useMutation({
    mutationFn: (id: string) => discoveryApi.deleteEntry(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'discovery'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to delete entry'),
  });

  const quickChecklistStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ChecklistItemStatus }) =>
      discoveryApi.updateChecklistItem(project.id, id, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'discovery'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to update checklist status'),
  });

  const deleteChecklistMut = useMutation({
    mutationFn: (id: string) => discoveryApi.deleteChecklistItem(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'discovery'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to delete checklist item'),
  });

  const createTaskMut = useMutation({
    mutationFn: (itemId: string) => discoveryApi.createTaskFromChecklistItem(project.id, itemId),
    onSuccess: (task) => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'discovery'] });
      qc.invalidateQueries({ queryKey: ['project', project.id, 'tasks'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      setTaskCreatedTitle(task.title);
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create task'),
  });

  if (isLoading || !data) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading setup & discovery…</Card>;
  }

  const filteredEntries = data.entries.filter((e) => {
    if (classFilter !== 'ALL' && e.classification !== classFilter) return false;
    if (categoryFilter && e.category !== categoryFilter) return false;
    return true;
  });

  const filteredChecklist = data.checklist.filter((i) => {
    if (checklistStatusFilter && i.status !== checklistStatusFilter) return false;
    if (categoryFilter && i.category !== categoryFilter) return false;
    return true;
  });

  const iconForClass = (c: EvidenceClassification) => {
    switch (c) {
      case 'CONFIRMED_CLIENT':
        return CheckCircle2;
      case 'PUBLIC_RESEARCH':
        return Search;
      case 'TEAM_ASSUMPTION':
        return Lightbulb;
      case 'OPEN_QUESTION':
        return HelpCircle;
    }
  };

  return (
    <div className="space-y-6">
      {/* Epistemic separation summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {CLASSIFICATION_ORDER.map((cls) => {
          const meta = CLASSIFICATION_META[cls];
          const Icon = iconForClass(cls);
          const active = view === 'board' && classFilter === cls;
          return (
            <button
              key={cls}
              type="button"
              onClick={() => {
                setView('board');
                setClassFilter(active ? 'ALL' : cls);
              }}
              className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {meta.short}
                </span>
                <Icon className={`h-4 w-4 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
              </div>
              <div className="mt-1.5 text-2xl font-semibold">{data.countsByClassification[cls]}</div>
              <div className={`mt-1 line-clamp-2 text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                {meta.hint}
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setView('checklist')}
          className={`rounded-xl border p-4 text-left transition cursor-pointer ${
            view === 'checklist'
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-medium ${view === 'checklist' ? 'text-slate-300' : 'text-slate-500'}`}>
              Discovery Checklist
            </span>
            <ClipboardCheck className={`h-4 w-4 ${view === 'checklist' ? 'text-emerald-300' : 'text-slate-400'}`} />
          </div>
          <div className="mt-1.5 text-2xl font-semibold">{data.checklistProgress.completion}%</div>
          <div className={`mt-1 text-[11px] ${view === 'checklist' ? 'text-slate-300' : 'text-slate-500'}`}>
            {data.checklistProgress.completed}/{data.checklistProgress.total} resolved · {data.checklistProgress.missing}{' '}
            missing
          </div>
        </button>
      </div>

      {/* Missing information detector */}
      {data.gaps.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Missing Information & Discovery Gaps ({data.gaps.length})
              </div>
              <p className="mt-0.5 text-xs text-amber-900">
                Automatically identified across onboarding intake, baseline metrics, brand context, account access, and
                open questions.
              </p>
            </div>
            {data.canEdit && (
              <Button size="sm" variant="secondary" onClick={() => syncMut.mutate()} disabled={syncMut.isPending}>
                <RefreshCw className={`h-3.5 w-3.5 ${syncMut.isPending ? 'animate-spin' : ''}`} />
                Sync Gaps to Checklist
              </Button>
            )}
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.gaps.slice(0, 8).map((g) => (
              <div
                key={g.key}
                className="flex items-start justify-between gap-3 rounded-lg border border-amber-200/80 bg-white px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">{g.title}</div>
                  <div className="mt-0.5 text-slate-600">{g.description}</div>
                </div>
                {g.targetArea === 'intake' && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('intake')}
                    className="shrink-0 font-medium text-amber-900 hover:underline cursor-pointer"
                  >
                    Intake →
                  </button>
                )}
                {g.targetArea === 'project' && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('overview')}
                    className="shrink-0 font-medium text-amber-900 hover:underline cursor-pointer"
                  >
                    Overview →
                  </button>
                )}
                {g.targetArea === 'company' && (
                  <Link
                    href={`/companies/${project.companyId}`}
                    className="shrink-0 font-medium text-amber-900 hover:underline"
                  >
                    Company →
                  </Link>
                )}
              </div>
            ))}
          </div>
          {data.gaps.length > 8 && (
            <p className="mt-2 text-xs text-amber-900">
              +{data.gaps.length - 8} more gaps — click <strong>Sync Gaps to Checklist</strong> to track every item.
            </p>
          )}
        </Card>
      )}

      <ErrorBanner message={error} />
      {taskCreatedTitle && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          <span>
            Created task <strong>{taskCreatedTitle}</strong> in the project Tasks tab.
          </span>
          <button
            type="button"
            onClick={() => onNavigateTab('tasks')}
            className="shrink-0 font-semibold underline cursor-pointer"
          >
            View Tasks →
          </button>
        </div>
      )}

      {/* Sub-navigation & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
          <div className="grid w-full grid-cols-2 rounded-lg border border-slate-200 bg-white p-1 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setView('board')}
              className={`rounded-md px-2.5 py-1.5 text-center text-xs font-medium cursor-pointer sm:px-3 ${
                view === 'board' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Evidence & Assumptions ({data.entries.length})
            </button>
            <button
              type="button"
              onClick={() => setView('checklist')}
              className={`rounded-md px-2.5 py-1.5 text-center text-xs font-medium cursor-pointer sm:px-3 ${
                view === 'checklist' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Discovery Checklist ({data.checklist.length})
            </button>
          </div>

          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-full sm:w-48">
            <option value="">All discovery pillars</option>
            {enums?.discoveryCategory.map((c) => (
              <option key={c} value={c}>
                {formatEnum(c)}
              </option>
            ))}
          </Select>

          {view === 'board' && classFilter !== 'ALL' && (
            <Button size="sm" variant="ghost" onClick={() => setClassFilter('ALL')}>
              Show all classifications
            </Button>
          )}
          {view === 'checklist' && (
            <Select
              value={checklistStatusFilter}
              onChange={(e) => setChecklistStatusFilter(e.target.value)}
              className="w-full sm:w-40"
            >
              <option value="">All statuses</option>
              {enums?.checklistItemStatus.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </Select>
          )}
        </div>

        {data.canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {view === 'board' ? (
              <>
                <Button size="sm" variant="secondary" onClick={() => setEntryModal({ open: true, defaultClass: 'OPEN_QUESTION' })}>
                  <HelpCircle className="h-3.5 w-3.5" />
                  Add Open Question
                </Button>
                <Button size="sm" onClick={() => setEntryModal({ open: true, defaultClass: 'CONFIRMED_CLIENT' })}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Discovery Entry
                </Button>
              </>
            ) : (
              <>
                <Button size="sm" variant="secondary" onClick={() => syncMut.mutate()} disabled={syncMut.isPending}>
                  <RefreshCw className={`h-3.5 w-3.5 ${syncMut.isPending ? 'animate-spin' : ''}`} />
                  Sync Missing Info
                </Button>
                <Button size="sm" onClick={() => setChecklistModal({ open: true })}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Checklist Item
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* VIEW A: EVIDENCE & ASSUMPTIONS BOARD */}
      {view === 'board' && (
        <>
          {filteredEntries.length === 0 ? (
            <EmptyState
              title="No discovery entries yet"
              description="Record confirmed client facts, public research findings (with sources), team assumptions, and open questions separately."
              action={
                data.canEdit ? (
                  <Button onClick={() => setEntryModal({ open: true, defaultClass: 'CONFIRMED_CLIENT' })}>
                    <Plus className="h-4 w-4" />
                    Record First Discovery Entry
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredEntries.map((entry) => {
                const cMeta = CLASSIFICATION_META[entry.classification];
                const canPromote =
                  data.canEdit &&
                  (entry.classification === 'OPEN_QUESTION' || entry.classification === 'TEAM_ASSUMPTION') &&
                  (entry.status === 'OPEN' || entry.status === 'ACTIVE');

                return (
                  <Card key={entry.id} className="flex flex-col justify-between p-5 space-y-3">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={cMeta.tone}>{cMeta.label}</Badge>
                          <Badge>{formatEnum(entry.category)}</Badge>
                          <Badge tone={statusTone(entry.status)}>{formatEnum(entry.status)}</Badge>
                          <Badge tone={statusTone(entry.confidence)}>{formatEnum(entry.confidence)}</Badge>
                        </div>
                        {data.canEdit && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEntryModal({ open: true, item: entry })}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Delete "${entry.title}"?`)) deleteEntryMut.mutate(entry.id);
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-slate-900">{entry.title}</h3>
                      <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">{entry.content}</p>

                      {entry.resolution && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                          <div className="font-semibold">Answer / Validation</div>
                          <div className="mt-0.5 whitespace-pre-line">{entry.resolution}</div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.sourceLabel && <span>Source: {entry.sourceLabel}</span>}
                        {entry.sourceUrl && (
                          <a
                            href={entry.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 hover:underline"
                          >
                            Link <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {entry.checkedAt && <span>· Checked {formatDate(entry.checkedAt)}</span>}
                        {entry.owner && <span>· Owner: {entry.owner.name}</span>}
                      </div>

                      {canPromote && (
                        <Button size="sm" variant="secondary" onClick={() => setPromoteTarget(entry)}>
                          <Sparkles className="h-3 w-3" />
                          {entry.classification === 'OPEN_QUESTION' ? 'Answer & Promote' : 'Validate & Promote'}
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* VIEW B: DISCOVERY CHECKLIST */}
      {view === 'checklist' && (
        <>
          {filteredChecklist.length === 0 ? (
            <EmptyState
              title="No checklist items match"
              description="Sync missing project information to generate a discovery checklist or add custom items."
              action={
                data.canEdit ? (
                  <Button onClick={() => syncMut.mutate()} disabled={syncMut.isPending}>
                    <RefreshCw className="h-4 w-4" />
                    Generate Discovery Checklist
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Checklist Item</th>
                      <th className="px-4 py-3">Pillar</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3">Due</th>
                      {data.canEdit && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredChecklist.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{item.title}</div>
                          {item.description && <div className="mt-0.5 text-xs text-slate-500">{item.description}</div>}
                          {(item.notes || item.evidenceUrl) && (
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                              {item.notes && <span>Note: {item.notes}</span>}
                              {item.evidenceUrl && (
                                <a
                                  href={item.evidenceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-sky-700 hover:underline"
                                >
                                  Evidence <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge>{formatEnum(item.category)}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          {data.canEdit ? (
                            <Select
                              value={item.status}
                              onChange={(e) =>
                                quickChecklistStatusMut.mutate({
                                  id: item.id,
                                  status: e.target.value as ChecklistItemStatus,
                                })
                              }
                              className="w-36 py-1 text-xs"
                            >
                              {enums?.checklistItemStatus.map((s) => (
                                <option key={s} value={s}>
                                  {formatEnum(s)}
                                </option>
                              ))}
                            </Select>
                          ) : (
                            <Badge tone={statusTone(item.status)}>{formatEnum(item.status)}</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={statusTone(item.priority)}>{formatEnum(item.priority)}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{item.owner?.name ?? 'Unassigned'}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{formatDate(item.dueDate)}</td>
                        {data.canEdit && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="secondary"
                                title="Create an execution task from this checklist item"
                                onClick={() => createTaskMut.mutate(item.id)}
                                disabled={createTaskMut.isPending}
                              >
                                <ListChecks className="h-3.5 w-3.5" />
                                Task
                              </Button>
                              <button
                                type="button"
                                onClick={() => setChecklistModal({ open: true, item })}
                                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`Delete "${item.title}"?`)) deleteChecklistMut.mutate(item.id);
                                }}
                                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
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
        </>
      )}

      <DiscoveryEntryModal
        open={entryModal.open}
        onClose={() => setEntryModal({ open: false })}
        project={project}
        initial={entryModal.item}
        defaultClassification={entryModal.defaultClass}
      />

      <PromoteEntryModal
        entry={promoteTarget}
        onClose={() => setPromoteTarget(null)}
        projectId={project.id}
      />

      <ChecklistItemModal
        open={checklistModal.open}
        onClose={() => setChecklistModal({ open: false })}
        project={project}
        initial={checklistModal.item}
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// MODALS
// -----------------------------------------------------------------------------

function useProjectAssignees(project: ProjectDetail, enabled: boolean) {
  const { data: projectMembers } = useQuery({
    queryKey: ['project', project.id, 'members'],
    queryFn: () => projectsApi.listMembers(project.id),
    enabled,
  });
  const { data: companyMembers } = useQuery({
    queryKey: ['company', project.companyId, 'members'],
    queryFn: () => companiesApi.listMembers(project.companyId),
    enabled,
  });
  const map = new Map<string, { id: string; name: string }>();
  for (const m of projectMembers ?? []) map.set(m.user.id, { id: m.user.id, name: m.user.name });
  for (const m of companyMembers ?? []) {
    if (m.role === 'OWNER' || m.role === 'MANAGER') map.set(m.user.id, { id: m.user.id, name: m.user.name });
  }
  return [...map.values()];
}

function DiscoveryEntryModal({
  open,
  onClose,
  project,
  initial,
  defaultClassification,
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectDetail;
  initial?: DiscoveryEntry;
  defaultClassification?: EvidenceClassification;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const assignees = useProjectAssignees(project, open);

  const [classification, setClassification] = useState<EvidenceClassification>('CONFIRMED_CLIENT');
  const [category, setCategory] = useState<DiscoveryCategory>('BACKGROUND');
  const [status, setStatus] = useState<DiscoveryEntryStatus>('ACTIVE');
  const [confidence, setConfidence] = useState<EvidenceConfidence>('HIGH');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [resolution, setResolution] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const cls = initial?.classification ?? defaultClassification ?? 'CONFIRMED_CLIENT';
    setClassification(cls);
    setCategory(initial?.category ?? (cls === 'OPEN_QUESTION' ? 'OPEN_QUESTIONS' : 'BACKGROUND'));
    setStatus(initial?.status ?? (cls === 'OPEN_QUESTION' ? 'OPEN' : 'ACTIVE'));
    setConfidence(
      initial?.confidence ?? (cls === 'CONFIRMED_CLIENT' ? 'HIGH' : cls === 'TEAM_ASSUMPTION' ? 'LOW' : 'MEDIUM'),
    );
    setTitle(initial?.title ?? '');
    setContent(initial?.content ?? '');
    setSourceLabel(initial?.sourceLabel ?? '');
    setSourceUrl(initial?.sourceUrl ?? '');
    setCheckedAt(toInputDate(initial?.checkedAt));
    setOwnerId(initial?.ownerId ?? '');
    setResolution(initial?.resolution ?? '');
  }, [open, initial, defaultClassification]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        classification,
        category,
        status,
        confidence,
        title: title.trim(),
        content: content.trim(),
        sourceLabel: sourceLabel.trim() || null,
        sourceUrl: sourceUrl.trim() || null,
        checkedAt: checkedAt || null,
        ownerId: ownerId || null,
        resolution: resolution.trim() || null,
      };
      return initial
        ? discoveryApi.updateEntry(project.id, initial.id, payload)
        : discoveryApi.createEntry(project.id, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'discovery'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save discovery entry'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Discovery Entry' : 'New Discovery Entry'}
      subtitle="Explicitly label whether information is Confirmed Client Data, Public Research, Team Assumption, or an Open Question."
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

        <div className="grid gap-2 sm:grid-cols-2">
          {CLASSIFICATION_ORDER.map((cls) => {
            const meta = CLASSIFICATION_META[cls];
            const selected = classification === cls;
            return (
              <button
                key={cls}
                type="button"
                onClick={() => {
                  setClassification(cls);
                  if (!initial) {
                    setStatus(cls === 'OPEN_QUESTION' ? 'OPEN' : 'ACTIVE');
                    setConfidence(cls === 'CONFIRMED_CLIENT' ? 'HIGH' : cls === 'TEAM_ASSUMPTION' ? 'LOW' : 'MEDIUM');
                    if (cls === 'OPEN_QUESTION') setCategory('OPEN_QUESTIONS');
                  }
                }}
                className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                  selected ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="text-xs font-semibold">{meta.label}</div>
                <div className={`mt-0.5 text-[11px] ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                  {meta.hint}
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Discovery Pillar">
            <Select value={category} onChange={(e) => setCategory(e.target.value as DiscoveryCategory)}>
              {enums?.discoveryCategory.map((c) => (
                <option key={c} value={c}>
                  {formatEnum(c)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as DiscoveryEntryStatus)}>
              {enums?.discoveryEntryStatus.map((s) => (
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

        <Field label="Headline / Question" required>
          <Input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Verified Q3 average order value from Shopify export"
          />
        </Field>

        <Field label="Details" required>
          <Textarea
            required
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Capture exact facts, observed data, assumption rationale, or question context…"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Source Label">
            <Input
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="e.g. Kickoff Call / G2 Reviews"
            />
          </Field>
          <Field label="Source URL">
            <Input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." />
          </Field>
          <Field label="Date Checked">
            <Input type="date" value={checkedAt} onChange={(e) => setCheckedAt(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Owner">
            <Select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
              <option value="">Unassigned</option>
              {assignees.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </Field>
          {(initial || status === 'ANSWERED' || status === 'VALIDATED' || status === 'DISPROVEN') && (
            <Field label="Resolution / Answer">
              <Input value={resolution} onChange={(e) => setResolution(e.target.value)} />
            </Field>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Saving…' : initial ? 'Save Changes' : 'Add Entry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PromoteEntryModal({
  entry,
  onClose,
  projectId,
}: {
  entry: DiscoveryEntry | null;
  onClose: () => void;
  projectId: string;
}) {
  const qc = useQueryClient();
  const [targetClassification, setTargetClassification] = useState<'CONFIRMED_CLIENT' | 'PUBLIC_RESEARCH'>(
    'CONFIRMED_CLIENT',
  );
  const [resolution, setResolution] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!entry) return;
    setError(null);
    setTargetClassification('CONFIRMED_CLIENT');
    setResolution('');
    setSourceLabel(entry.sourceLabel ?? '');
    setSourceUrl(entry.sourceUrl ?? '');
  }, [entry]);

  const mut = useMutation({
    mutationFn: () =>
      discoveryApi.promoteEntry(projectId, entry!.id, {
        targetClassification,
        resolution: resolution.trim(),
        sourceLabel: sourceLabel.trim() || undefined,
        sourceUrl: sourceUrl.trim() || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'discovery'] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to promote entry'),
  });

  return (
    <Modal
      open={!!entry}
      onClose={onClose}
      title={entry?.classification === 'OPEN_QUESTION' ? 'Answer & Promote Open Question' : 'Validate & Promote Assumption'}
      subtitle="Marks the original item resolved while recording a verified fact with source traceability."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        {entry && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <div className="font-semibold text-slate-900">{entry.title}</div>
            <div className="mt-0.5">{entry.content}</div>
          </div>
        )}
        <Field label="Promote As" required>
          <Select
            value={targetClassification}
            onChange={(e) => setTargetClassification(e.target.value as 'CONFIRMED_CLIENT' | 'PUBLIC_RESEARCH')}
          >
            <option value="CONFIRMED_CLIENT">Confirmed Client Data</option>
            <option value="PUBLIC_RESEARCH">Public Research (verified source)</option>
          </Select>
        </Field>
        <Field label="Verified Answer / Finding" required>
          <Textarea required rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Source Label">
            <Input value={sourceLabel} onChange={(e) => setSourceLabel(e.target.value)} placeholder="e.g. Client Email 28 Dec" />
          </Field>
          <Field label="Source URL">
            <Input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            <ArrowRight className="h-4 w-4" />
            {mut.isPending ? 'Saving…' : 'Resolve & Promote'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ChecklistItemModal({
  open,
  onClose,
  project,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectDetail;
  initial?: DiscoveryChecklistItem;
}) {
  const qc = useQueryClient();
  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });
  const assignees = useProjectAssignees(project, open);

  const [category, setCategory] = useState<DiscoveryCategory>('BACKGROUND');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ChecklistItemStatus>('MISSING');
  const [priority, setPriority] = useState<TaskPriority>('HIGH');
  const [sourceType, setSourceType] = useState('CLIENT_INPUT');
  const [ownerId, setOwnerId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCategory(initial?.category ?? 'BACKGROUND');
    setTitle(initial?.title ?? '');
    setDescription(initial?.description ?? '');
    setStatus(initial?.status ?? 'MISSING');
    setPriority(initial?.priority ?? 'HIGH');
    setSourceType(initial?.sourceType ?? 'CLIENT_INPUT');
    setOwnerId(initial?.ownerId ?? '');
    setDueDate(toInputDate(initial?.dueDate));
    setEvidenceUrl(initial?.evidenceUrl ?? '');
    setNotes(initial?.notes ?? '');
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        category,
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
        sourceType,
        ownerId: ownerId || null,
        dueDate: dueDate || null,
        evidenceUrl: evidenceUrl.trim() || null,
        notes: notes.trim() || null,
      };
      return initial
        ? discoveryApi.updateChecklistItem(project.id, initial.id, payload)
        : discoveryApi.createChecklistItem(project.id, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id, 'discovery'] });
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save checklist item'),
  });

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Checklist Item' : 'New Discovery Checklist Item'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        <Field label="Item Title" required>
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Description">
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Pillar">
            <Select value={category} onChange={(e) => setCategory(e.target.value as DiscoveryCategory)}>
              {enums?.discoveryCategory.map((c) => (
                <option key={c} value={c}>
                  {formatEnum(c)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as ChecklistItemStatus)}>
              {enums?.checklistItemStatus.map((s) => (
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
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Source Type">
            <Select value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
              <option value="CLIENT_INPUT">Client Input</option>
              <option value="ACCOUNT_ACCESS">Account Access</option>
              <option value="RESEARCH">Public Research</option>
              <option value="INTERNAL_SETUP">Internal Setup</option>
            </Select>
          </Field>
          <Field label="Owner">
            <Select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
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
        </div>
        <Field label="Evidence / Access Link">
          <Input type="url" value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} placeholder="https://..." />
        </Field>
        <Field label="Notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Saving…' : initial ? 'Save Item' : 'Add Item'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
