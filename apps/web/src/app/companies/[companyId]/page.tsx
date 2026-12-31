'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  ChevronRight,
  Edit3,
  FolderKanban,
  GitBranch,
  Globe,
  Layers,
  Megaphone,
  Package,
  Plus,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { CredentialsVaultPanel } from '@/components/ai-security-panels';
import { AppShell } from '@/components/app-shell';
import { BusinessUnitModal, CompanyFormModal, CreateProjectModal } from '@/components/company-modals';
import { Badge, Button, Card, EmptyState, ErrorBanner, Select } from '@/components/ui';
import { ApiError, companiesApi, metaApi, projectsApi, usersApi } from '@/lib/api';
import { formatDateTime, formatEnum, statusTone } from '@/lib/format';
import { BusinessUnit, CompanyRole, CompanyTreeProject } from '@/lib/types';

type Tab = 'overview' | 'tree' | 'units' | 'projects' | 'members' | 'activity';

export default function CompanyDetailPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <Card className="p-8 text-center text-sm text-slate-500">Loading company workspace…</Card>
        </AppShell>
      }
    >
      <CompanyDetailContent />
    </Suspense>
  );
}

function CompanyDetailContent() {
  const { companyId } = useParams<{ companyId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const tab = (searchParams.get('tab') as Tab) || 'overview';
  const setTab = (next: Tab) => router.replace(`/companies/${companyId}?tab=${next}`);

  const [editOpen, setEditOpen] = useState(false);
  const [buModal, setBuModal] = useState<{ open: boolean; unit?: BusinessUnit }>({ open: false });
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [buFilter, setBuFilter] = useState('');
  const [memberUserId, setMemberUserId] = useState('');
  const [memberRole, setMemberRole] = useState<CompanyRole>('CONTRIBUTOR');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: company, isLoading, error } = useQuery({
    queryKey: ['company', companyId],
    queryFn: () => companiesApi.get(companyId),
  });

  const { data: projects } = useQuery({
    queryKey: ['company', companyId, 'projects', buFilter],
    queryFn: () => projectsApi.listForCompany(companyId, buFilter ? { businessUnitId: buFilter } : undefined),
    enabled: !!company && (tab === 'projects' || tab === 'overview'),
  });

  const { data: tree } = useQuery({
    queryKey: ['company', companyId, 'tree'],
    queryFn: () => companiesApi.tree(companyId),
    enabled: !!company && tab === 'tree',
  });

  const { data: members } = useQuery({
    queryKey: ['company', companyId, 'members'],
    queryFn: () => companiesApi.listMembers(companyId),
    enabled: !!company && tab === 'members',
  });

  const { data: directory } = useQuery({
    queryKey: ['users', 'directory'],
    queryFn: usersApi.directory,
    enabled: !!company && tab === 'members' && company.access.canManageMembers,
  });

  const { data: activity } = useQuery({
    queryKey: ['company', companyId, 'activity'],
    queryFn: () => companiesApi.activity(companyId),
    enabled: !!company && tab === 'activity',
  });

  const { data: enums } = useQuery({ queryKey: ['meta', 'enums'], queryFn: metaApi.enums });

  const deleteBuMut = useMutation({
    mutationFn: (buId: string) => companiesApi.removeBusinessUnit(companyId, buId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company', companyId] });
      qc.invalidateQueries({ queryKey: ['company', companyId, 'tree'] });
      setActionError(null);
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Failed to remove business unit'),
  });

  const addMemberMut = useMutation({
    mutationFn: () => companiesApi.addMember(companyId, { userId: memberUserId, role: memberRole }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company', companyId, 'members'] });
      setMemberUserId('');
      setActionError(null);
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Failed to add member'),
  });

  const updateMemberMut = useMutation({
    mutationFn: ({ id, role }: { id: string; role: CompanyRole }) => companiesApi.updateMember(companyId, id, { role }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company', companyId, 'members'] });
      setActionError(null);
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Failed to update role'),
  });

  const removeMemberMut = useMutation({
    mutationFn: (id: string) => companiesApi.removeMember(companyId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company', companyId, 'members'] });
      setActionError(null);
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Failed to remove member'),
  });

  if (isLoading) {
    return (
      <AppShell>
        <Card className="p-8 text-center text-sm text-slate-500">Loading company workspace…</Card>
      </AppShell>
    );
  }

  if (error || !company) {
    return (
      <AppShell>
        <Card className="p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">Company not found or access denied</h2>
          <p className="mt-1 text-xs text-slate-500">
            Client companies are strictly isolated by workspace membership.
          </p>
          <Link href="/companies" className="mt-4 inline-block text-sm font-medium text-slate-900 underline">
            Back to Companies
          </Link>
        </Card>
      </AppShell>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview & Brand' },
    { key: 'tree', label: 'Hierarchy Tree' },
    { key: 'projects', label: `Projects (${company.projectCount})` },
    { key: 'units', label: `Business Units (${company.businessUnits.length})` },
    { key: 'members', label: 'Team & Isolation' },
    { key: 'activity', label: 'Activity' },
  ];

  const existingMemberUserIds = new Set((members ?? []).map((m) => m.user.id));
  const availableUsers = (directory ?? []).filter((u) => !existingMemberUserIds.has(u.id));

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Link href="/companies" className="hover:text-slate-900">
            Companies
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-slate-900">{company.name}</span>
        </div>

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{company.name}</h1>
                <Badge tone={statusTone(company.status)}>{formatEnum(company.status)}</Badge>
                <Badge tone="neutral">Access: {company.access.level}</Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                {company.industry && <span>{company.industry}</span>}
                {company.headquarters && <span>· {company.headquarters}</span>}
                {company.website && (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-slate-700 hover:underline"
                  >
                    <Globe className="h-3 w-3" />
                    {company.website.replace(/^https?:\/\//, '')}
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {company.access.canEdit && (
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Edit3 className="h-4 w-4" />
                Edit Profile
              </Button>
            )}
            {company.access.canCreateProjects && (
              <Button onClick={() => setCreateProjectOpen(true)}>
                <Plus className="h-4 w-4" />
                New Project
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-200">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                tab === t.key
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <ErrorBanner message={actionError} />

        {/* TAB: OVERVIEW */}
        {tab === 'overview' && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card className="p-5 space-y-4">
                <h2 className="text-sm font-semibold text-slate-900">Business Background & Scope</h2>
                <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                  {company.description || 'No company background added yet.'}
                </p>
                <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                  <TagBlock title="Markets" items={company.markets} />
                  <TagBlock title="Locations" items={company.locations} />
                  <TagBlock title="Company Goals" items={company.goals} />
                </div>
              </Card>

              <div className="grid gap-6 sm:grid-cols-2">
                <Card className="p-5">
                  <h2 className="text-sm font-semibold text-slate-900">Audiences</h2>
                  <div className="mt-3 space-y-3">
                    {!company.audiences?.length ? (
                      <p className="text-xs text-slate-400">No audiences defined.</p>
                    ) : (
                      company.audiences.map((a, i) => (
                        <div key={i} className="rounded-lg bg-slate-50 p-3">
                          <div className="text-xs font-semibold text-slate-900">{a.name}</div>
                          {a.description && <div className="mt-1 text-xs text-slate-600">{a.description}</div>}
                        </div>
                      ))
                    )}
                  </div>
                </Card>

                <Card className="p-5">
                  <h2 className="text-sm font-semibold text-slate-900">Competitors</h2>
                  <div className="mt-3 space-y-3">
                    {!company.competitors?.length ? (
                      <p className="text-xs text-slate-400">No competitors listed.</p>
                    ) : (
                      company.competitors.map((c, i) => (
                        <div key={i} className="rounded-lg bg-slate-50 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">{c.name}</span>
                            {c.website && (
                              <a href={c.website} target="_blank" rel="noreferrer" className="text-[11px] text-sky-700 hover:underline">
                                Link
                              </a>
                            )}
                          </div>
                          {c.notes && <div className="mt-1 text-xs text-slate-600">{c.notes}</div>}
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              </div>
            </div>

            <div className="space-y-6">
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Brand Guidelines</h2>
                <dl className="space-y-2.5 text-xs">
                  <div>
                    <dt className="font-medium text-slate-500">Voice</dt>
                    <dd className="mt-0.5 text-slate-800">{company.brandGuidelines?.voice || '—'}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-500">Tone</dt>
                    <dd className="mt-0.5 text-slate-800">{company.brandGuidelines?.tone || '—'}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-500">Typography</dt>
                    <dd className="mt-0.5 text-slate-800">{company.brandGuidelines?.typography || '—'}</dd>
                  </div>
                  {company.brandGuidelines?.colors && company.brandGuidelines.colors.length > 0 && (
                    <div>
                      <dt className="font-medium text-slate-500">Colors</dt>
                      <dd className="mt-1 flex flex-wrap gap-1.5">
                        {company.brandGuidelines.colors.map((c) => (
                          <span key={c} className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5">
                            <span className="h-2.5 w-2.5 rounded-full border border-slate-300" style={{ backgroundColor: c }} />
                            {c}
                          </span>
                        ))}
                      </dd>
                    </div>
                  )}
                  <TagBlock title="Do's" items={company.brandGuidelines?.dos} />
                  <TagBlock title="Don'ts" items={company.brandGuidelines?.donts} />
                  {company.brandGuidelines?.assetsUrl && (
                    <div>
                      <dt className="font-medium text-slate-500">Assets Folder</dt>
                      <dd className="mt-0.5">
                        <a
                          href={company.brandGuidelines.assetsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-700 hover:underline break-all"
                        >
                          {company.brandGuidelines.assetsUrl}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Accessible Projects</h2>
                  <button type="button" onClick={() => setTab('projects')} className="text-xs text-slate-600 hover:text-slate-900 cursor-pointer">
                    View all →
                  </button>
                </div>
                <div className="mt-3 space-y-2">
                  {!projects?.length ? (
                    <p className="text-xs text-slate-400">No projects visible to your account.</p>
                  ) : (
                    projects.slice(0, 5).map((p) => (
                      <Link
                        key={p.id}
                        href={`/projects/${p.id}`}
                        className="block rounded-lg border border-slate-200 p-3 hover:border-slate-400"
                      >
                        <div className="text-xs font-semibold text-slate-900">{p.name}</div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{p.sectorLabel}</span>
                          <span>Intake {p.intakeCompletion}%</span>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* TAB: HIERARCHY TREE */}
        {tab === 'tree' && (
          <Card className="p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <GitBranch className="h-4 w-4 text-slate-500" />
              Company → Business Unit → Project → Product/Offer → Campaign → Tasks
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Only projects you have permission to view appear in this hierarchy.
            </p>
            {!tree ? (
              <p className="mt-6 text-sm text-slate-500">Loading hierarchy…</p>
            ) : (
              <div className="mt-6 space-y-5">
                {tree.businessUnits.map((bu) => (
                  <div key={bu.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Layers className="h-4 w-4 text-slate-600" />
                        <span className="font-semibold text-slate-900">{bu.name}</span>
                        <Badge>{formatEnum(bu.type)}</Badge>
                        {!bu.isActive && <Badge tone="amber">Inactive</Badge>}
                      </div>
                      <span className="text-xs text-slate-500">{bu.projects.length} projects</span>
                    </div>
                    <div className="mt-3 space-y-3 border-l-2 border-slate-200 pl-4">
                      {bu.projects.length === 0 ? (
                        <p className="text-xs text-slate-400">No accessible projects in this business unit.</p>
                      ) : (
                        bu.projects.map((p) => <TreeProjectNode key={p.id} project={p} />)
                      )}
                    </div>
                  </div>
                ))}

                {tree.unassignedProjects.length > 0 && (
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2 font-semibold text-slate-800">
                      <FolderKanban className="h-4 w-4 text-slate-500" />
                      Company-wide Projects (No Business Unit)
                    </div>
                    <div className="mt-3 space-y-3 border-l-2 border-slate-200 pl-4">
                      {tree.unassignedProjects.map((p) => (
                        <TreeProjectNode key={p.id} project={p} />
                      ))}
                    </div>
                  </div>
                )}

                {tree.businessUnits.length === 0 && tree.unassignedProjects.length === 0 && (
                  <EmptyState
                    title="Empty hierarchy"
                    description="Create business units or projects to populate this company structure."
                  />
                )}
              </div>
            )}
          </Card>
        )}

        {/* TAB: PROJECTS */}
        {tab === 'projects' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="w-full sm:w-64">
                <Select value={buFilter} onChange={(e) => setBuFilter(e.target.value)}>
                  <option value="">All business units</option>
                  <option value="none">Company-wide (no unit)</option>
                  {company.businessUnits.map((bu) => (
                    <option key={bu.id} value={bu.id}>
                      {bu.name}
                    </option>
                  ))}
                </Select>
              </div>
              {company.access.canCreateProjects && (
                <Button onClick={() => setCreateProjectOpen(true)}>
                  <Plus className="h-4 w-4" />
                  New Project
                </Button>
              )}
            </div>

            {!projects?.length ? (
              <EmptyState
                title="No projects here yet"
                description="Create a project and select its business sector to launch an adaptive intake workspace."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {projects.map((p) => (
                  <Link
                    key={p.id}
                    href={`/projects/${p.id}`}
                    className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-400"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-slate-500">
                          {p.businessUnit ? p.businessUnit.name : 'Company-wide'}
                          {p.code ? ` · ${p.code}` : ''}
                        </div>
                        <h3 className="mt-0.5 text-base font-semibold text-slate-900">{p.name}</h3>
                      </div>
                      <Badge tone={statusTone(p.status)}>{formatEnum(p.status)}</Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Badge tone={statusTone(p.sector)}>{p.sectorLabel}</Badge>
                      {p.customerModels.map((m) => (
                        <Badge key={m}>{m}</Badge>
                      ))}
                      <Badge>{formatEnum(p.stage)}</Badge>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span>
                        {p._count.offerings} offers · {p._count.campaigns} campaigns · {p._count.tasks} tasks
                      </span>
                      <span className="font-medium text-slate-700">Intake {p.intakeCompletion}%</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: BUSINESS UNITS */}
        {tab === 'units' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Optional divisions, sub-brands, regions or product lines under {company.name}.
              </p>
              {company.access.canEdit && (
                <Button onClick={() => setBuModal({ open: true })}>
                  <Plus className="h-4 w-4" />
                  Add Business Unit
                </Button>
              )}
            </div>

            {!company.businessUnits.length ? (
              <EmptyState
                title="No business units yet"
                description="Add optional divisions, sub-brands, regions or product lines to organize multi-brand clients."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {company.businessUnits.map((bu) => (
                  <Card key={bu.id} className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-semibold text-slate-900">{bu.name}</h3>
                          <Badge>{formatEnum(bu.type)}</Badge>
                          {!bu.isActive && <Badge tone="amber">Inactive</Badge>}
                        </div>
                        {bu.description && <p className="mt-1.5 text-xs text-slate-600">{bu.description}</p>}
                      </div>
                      {company.access.canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setBuModal({ open: true, unit: bu })}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete business unit "${bu.name}"? Projects remain under the company.`)) {
                                deleteBuMut.mutate(bu.id);
                              }
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                    {bu.markets && bu.markets.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {bu.markets.map((m) => (
                          <Badge key={m}>{m}</Badge>
                        ))}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: TEAM & ISOLATION */}
        {tab === 'members' && (
          <div className="space-y-4">
            <Card className="border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <Shield className="h-4 w-4 text-emerald-600" />
                Company & Project Isolation Model
              </div>
              <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                <li><strong>OWNER / MANAGER:</strong> Can view & manage all business units and projects in this company.</li>
                <li><strong>CONTRIBUTOR / VIEWER:</strong> Sees company profile, plus <em>only</em> the specific projects they are added to.</li>
                <li>Removing a user from the company immediately revokes all their project access inside it.</li>
              </ul>
            </Card>

            {company.access.canManageMembers && (
              <Card className="p-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (memberUserId) addMemberMut.mutate();
                  }}
                  className="flex flex-wrap items-end gap-3"
                >
                  <div className="w-full sm:min-w-[220px] sm:flex-1">
                    <label className="mb-1 block text-xs font-medium text-slate-700">Add Team Member</label>
                    <Select value={memberUserId} onChange={(e) => setMemberUserId(e.target.value)}>
                      <option value="">Select user…</option>
                      {availableUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.email})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="w-full sm:w-44">
                    <label className="mb-1 block text-xs font-medium text-slate-700">Company Role</label>
                    <Select value={memberRole} onChange={(e) => setMemberRole(e.target.value as CompanyRole)}>
                      {(enums?.companyRole ?? ['OWNER', 'MANAGER', 'CONTRIBUTOR', 'VIEWER']).map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button type="submit" disabled={!memberUserId || addMemberMut.isPending}>
                    <UserPlus className="h-4 w-4" />
                    Grant Access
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
                    <th className="px-4 py-3">Project Visibility</th>
                    {company.access.canManageMembers && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members?.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{m.user.name}</div>
                        <div className="text-xs text-slate-500">{m.user.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        {company.access.canManageMembers ? (
                          <Select
                            value={m.role}
                            onChange={(e) => updateMemberMut.mutate({ id: m.id, role: e.target.value as CompanyRole })}
                            className="w-40 py-1 text-xs"
                          >
                            {(enums?.companyRole ?? ['OWNER', 'MANAGER', 'CONTRIBUTOR', 'VIEWER']).map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <Badge>{m.role}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {m.role === 'OWNER' || m.role === 'MANAGER'
                          ? 'All projects in this company'
                          : 'Assigned projects only'}
                      </td>
                      {company.access.canManageMembers && (
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (confirm(`Remove ${m.user.name} from ${company.name}?`)) removeMemberMut.mutate(m.id);
                            }}
                          >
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

            <CredentialsVaultPanel scope="COMPANY" targetId={companyId} canManage={company.access.canManageMembers} />
          </div>
        )}

        {/* TAB: ACTIVITY */}
        {tab === 'activity' && (
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Company Audit Trail</h2>
            <div className="mt-4 divide-y divide-slate-100">
              {!activity?.length ? (
                <p className="py-8 text-center text-xs text-slate-500">No activity recorded yet.</p>
              ) : (
                activity.map((a) => (
                  <div key={a.id} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <div className="text-sm font-medium text-slate-800">{a.summary || `${a.action} ${a.entityType}`}</div>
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
        )}
      </div>

      <CompanyFormModal open={editOpen} onClose={() => setEditOpen(false)} initial={company} />
      <BusinessUnitModal
        open={buModal.open}
        onClose={() => setBuModal({ open: false })}
        companyId={companyId}
        initial={buModal.unit}
      />
      <CreateProjectModal
        open={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
        companyId={companyId}
        businessUnits={company.businessUnits}
        onCreated={(pid) => router.push(`/projects/${pid}?tab=intake`)}
      />
    </AppShell>
  );
}

function TagBlock({ title, items }: { title: string; items?: string[] | null }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{title}</dt>
      <dd className="mt-1 flex flex-wrap gap-1.5">
        {!items?.length ? (
          <span className="text-xs text-slate-400">—</span>
        ) : (
          items.map((x) => <Badge key={x}>{x}</Badge>)
        )}
      </dd>
    </div>
  );
}

function TreeProjectNode({ project }: { project: CompanyTreeProject }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/projects/${project.id}`} className="font-medium text-sm text-slate-900 hover:underline">
          {project.name}
        </Link>
        <div className="flex items-center gap-1.5">
          <Badge tone={statusTone(project.sector)}>{formatEnum(project.sector)}</Badge>
          <Badge tone={statusTone(project.status)}>{formatEnum(project.status)}</Badge>
          <Badge>Tasks: {project.taskCount}</Badge>
        </div>
      </div>

      {(project.offerings.length > 0 || project.campaigns.length > 0) && (
        <div className="mt-2.5 grid gap-2 border-t border-slate-200/70 pt-2.5 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <Package className="h-3 w-3" />
              Products / Offers ({project.offerings.length})
            </div>
            <div className="space-y-1">
              {project.offerings.length === 0 ? (
                <span className="text-xs text-slate-400">None</span>
              ) : (
                project.offerings.map((o) => (
                  <Link
                    key={o.id}
                    href={`/projects/${project.id}?tab=offerings`}
                    className="block truncate text-xs text-slate-700 hover:underline"
                  >
                    • {o.name} ({formatEnum(o.type)})
                  </Link>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <Megaphone className="h-3 w-3" />
              Campaigns ({project.campaigns.length})
            </div>
            <div className="space-y-1">
              {project.campaigns.length === 0 ? (
                <span className="text-xs text-slate-400">None</span>
              ) : (
                project.campaigns.map((c) => (
                  <Link
                    key={c.id}
                    href={`/projects/${project.id}?tab=campaigns`}
                    className="block truncate text-xs text-slate-700 hover:underline"
                  >
                    • {c.name} ({formatEnum(c.status)})
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
