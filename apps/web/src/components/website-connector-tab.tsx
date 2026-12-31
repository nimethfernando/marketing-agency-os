'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { ApiError, aiApi, connectorsApi, credentialsApi } from '@/lib/api';
import { formatDateTime, formatEnum, statusTone } from '@/lib/format';
import {
  PlatformPreset,
  ProjectDetail,
  ProjectWebsiteConnectionItem,
  WebsitePlatformType,
} from '@/lib/types';

export function WebsiteConnectorTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['project', project.id, 'connectors'],
    queryFn: () => connectorsApi.listForProject(project.id),
  });

  const { data: presetsData } = useQuery({
    queryKey: ['connectors', 'presets'],
    queryFn: connectorsApi.presets,
  });

  const { data: projectCreds } = useQuery({
    queryKey: ['credentials', 'PROJECT', project.id],
    queryFn: () => credentialsApi.listProject(project.id),
  });

  const { data: companyCreds } = useQuery({
    queryKey: ['credentials', 'COMPANY', project.companyId],
    queryFn: () => credentialsApi.listCompany(project.companyId),
  });

  const scopedCredentials = [...(projectCreds ?? []), ...(companyCreds ?? [])];

  const [formModal, setFormModal] = useState<{ open: boolean; item?: ProjectWebsiteConnectionItem }>({ open: false });
  const [publishModal, setPublishModal] = useState<{ open: boolean; conn?: ProjectWebsiteConnectionItem }>({ open: false });
  const [bookModal, setBookModal] = useState<{ open: boolean; conn?: ProjectWebsiteConnectionItem }>({ open: false });
  const [recordAuditFindings, setRecordAuditFindings] = useState(true);
  const [expandedConn, setExpandedConn] = useState<Record<string, 'benchmark' | 'content' | 'links'>>({});
  const [actionBanner, setActionBanner] = useState<{ ok: boolean; msg: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['project', project.id, 'connectors'] });
    qc.invalidateQueries({ queryKey: ['project', project.id] });
    qc.invalidateQueries({ queryKey: ['connectors', 'all'] });
  };

  const testMut = useMutation({
    mutationFn: (id: string) => connectorsApi.test(project.id, id),
    onSuccess: (res, id) => {
      setError(null);
      setActionBanner({
        ok: res.connection.status === 'CONNECTED',
        msg: `${res.connection.name}: ${res.connection.status}${res.connection.lastError ? ` — ${res.connection.lastError}` : ''}`,
      });
      setExpandedConn((p) => ({ ...p, [id]: p[id] ?? 'benchmark' }));
      invalidate();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Connection test failed'),
  });

  const syncMut = useMutation({
    mutationFn: (id: string) => connectorsApi.syncContent(project.id, id),
    onSuccess: (res, id) => {
      setError(null);
      setActionBanner({
        ok: res.errors.length === 0,
        msg: `Synced ${res.syncedCount} post(s)/story item(s)${res.pulledAdmin ? ' (including admin drafts)' : ''}${res.errors.length ? ` — Notes: ${res.errors.join('; ')}` : ''}`,
      });
      setExpandedConn((p) => ({ ...p, [id]: 'content' }));
      invalidate();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Content sync failed'),
  });

  const verifyMut = useMutation({
    mutationFn: (id: string) => connectorsApi.verifyLinks(project.id, id, { recordAuditFindings, maxPostsToCheck: 15 }),
    onSuccess: (res, id) => {
      setError(null);
      setActionBanner({
        ok: res.issueCount === 0 && res.brokenCount === 0,
        msg: `Verified ${res.totalChecked} URL(s): ${res.issueCount} mismatch/issue(s), ${res.brokenCount} broken.${recordAuditFindings && res.issueCount > 0 ? ' Issues logged to Health Audit.' : ''}`,
      });
      setExpandedConn((p) => ({ ...p, [id]: 'links' }));
      invalidate();
      if (recordAuditFindings) qc.invalidateQueries({ queryKey: ['project', project.id, 'audit'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Link verification failed'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => connectorsApi.remove(project.id, id),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Delete failed'),
  });

  if (isLoading || !data) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading website connections…</Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Globe className="h-4 w-4 text-slate-700" />
            Connected Websites, CMS &amp; Blog Workflows
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Connect this project’s live website and CMS/blog API using strictly scoped credentials from this workspace’s
            Vault, verify <code className="rounded bg-slate-100 px-1">/blog</code> slugs and sitemaps, and benchmark
            against Avora Bank’s standard.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.canEdit && (
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={recordAuditFindings}
                onChange={(e) => setRecordAuditFindings(e.target.checked)}
                className="h-3.5 w-3.5 rounded"
              />
              Log slug issues to Health Audit
            </label>
          )}
          {data.canManage && (
            <Button size="sm" onClick={() => setFormModal({ open: true })}>
              <Plus className="h-3.5 w-3.5" />
              Connect Website
            </Button>
          )}
        </div>
      </div>

      <ErrorBanner message={error} />
      {actionBanner && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            actionBanner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {actionBanner.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span className="break-words">{actionBanner.msg}</span>
          </div>
          <button type="button" onClick={() => setActionBanner(null)} className="shrink-0 text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {!data.connections.length ? (
        <EmptyState
          title="No website connected to this project yet"
          description="Add a website connection (Avora Bank, Avora Innovations, Ditya Group, GBN Circle, Avora Library, or custom REST) to sync blogs, verify slugs/links, and push AI posts."
          action={
            data.canManage && (
              <Button size="sm" onClick={() => setFormModal({ open: true })}>
                <Plus className="h-3.5 w-3.5" />
                Add Website Connection
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-6">
          {data.connections.map((conn) => {
            const view = expandedConn[conn.id] ?? 'benchmark';
            const issueLinks = conn.linkChecks.filter((l) => l.isBroken || l.isMismatched);

            return (
              <Card key={conn.id} className="p-5 space-y-4">
                {/* Connection Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{conn.name}</h3>
                      {conn.isBenchmark && (
                        <Badge tone="amber">
                          <Award className="h-3 w-3" />
                          Benchmark Standard
                        </Badge>
                      )}
                      <Badge tone={statusTone(conn.status)}>{formatEnum(conn.status)}</Badge>
                      <Badge tone="blue">{conn.preset.label}</Badge>
                      {conn.benchmarkScore !== null && (
                        <Badge tone={conn.benchmarkScore >= 85 ? 'green' : conn.benchmarkScore >= 60 ? 'amber' : 'red'}>
                          Benchmark Parity: {conn.benchmarkScore}/100
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <a
                        href={conn.siteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline"
                      >
                        {conn.siteUrl}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <span>
                        Blog path: <strong>{conn.blogBasePath}</strong>
                        {conn.trailingSlash ? '/ (trailing slash)' : ' (no trailing slash)'}
                      </span>
                      <span>
                        Auth: <strong>{conn.authType}</strong>
                        {conn.authCookieName ? ` (${conn.authCookieName})` : ''}
                      </span>
                      {conn.credential ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <KeyRound className="h-3 w-3" />
                          Vault: {conn.credential.label} ({conn.credential.secretHint})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <ShieldCheck className="h-3 w-3" />
                          No Vault credential linked
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {data.canEdit && (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => testMut.mutate(conn.id)}
                          disabled={testMut.isPending}
                        >
                          <Activity className="h-3.5 w-3.5" />
                          Test
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => syncMut.mutate(conn.id)}
                          disabled={syncMut.isPending}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Sync Content ({conn._count.blogPosts})
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => verifyMut.mutate(conn.id)}
                          disabled={verifyMut.isPending}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          Verify /blog Slugs
                        </Button>
                        <Button size="sm" onClick={() => setPublishModal({ open: true, conn })}>
                          <Send className="h-3.5 w-3.5" />
                          Publish Blog
                        </Button>
                        {conn.platformType === 'AVORA_LIBRARY' && (
                          <Button size="sm" variant="secondary" onClick={() => setBookModal({ open: true, conn })}>
                            <BookOpen className="h-3.5 w-3.5" />
                            Book Studio
                          </Button>
                        )}
                      </>
                    )}
                    {data.canManage && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setFormModal({ open: true, item: conn })}
                          title="Edit connection settings"
                        >
                          <Settings className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (confirm(`Remove website connection "${conn.name}"?`)) deleteMut.mutate(conn.id);
                          }}
                          title="Remove connection"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* Git Tracking & Endpoint Meta Strip */}
                <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs md:grid-cols-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <GitBranch className="h-3.5 w-3.5 text-slate-600" />
                      Source Repo: {conn.preset.gitInfo.repoFolder} ({conn.preset.gitInfo.branch})
                    </div>
                    <p className="text-slate-600">{conn.preset.gitInfo.aheadBehindNote}</p>
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="font-semibold text-slate-800">Connected CMS / AI Endpoints</div>
                    <div className="break-words text-slate-600">
                      Public: <code className="break-all">{conn.preset.endpoints.publicBlogs}</code> · Admin Create:{' '}
                      <code className="break-all">{conn.preset.endpoints.adminBlogCreate}</code> · AI Auto-Publish:{' '}
                      <code className="break-all">{conn.preset.endpoints.aiAutoPublish}</code>
                      {conn.preset.endpoints.phpFallback ? (
                        <>
                          {' '}
                          · PHP Fallback: <code className="break-all">{conn.preset.endpoints.phpFallback}</code>
                        </>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Last tested: {formatDateTime(conn.lastCheckedAt)} · Last synced: {formatDateTime(conn.lastSyncedAt)}
                    </div>
                  </div>
                </div>

                {/* Section Switcher */}
                <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-200">
                  {[
                    { key: 'benchmark' as const, label: `Avora Bank Benchmark (${conn.preset.benchmarkChecks.length})` },
                    { key: 'content' as const, label: `Synced Blogs & Stories (${conn.blogPosts.length})` },
                    {
                      key: 'links' as const,
                      label: `Slug & Link Verifier (${conn.linkChecks.length}${issueLinks.length ? ` · ${issueLinks.length} issues` : ''})`,
                    },
                  ].map((tabItem) => (
                    <button
                      key={tabItem.key}
                      type="button"
                      onClick={() => setExpandedConn((p) => ({ ...p, [conn.id]: tabItem.key }))}
                      className={`shrink-0 border-b-2 px-3 py-2 text-xs font-medium transition cursor-pointer ${
                        view === tabItem.key
                          ? 'border-slate-900 text-slate-900'
                          : 'border-transparent text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {tabItem.label}
                    </button>
                  ))}
                </div>

                {/* Benchmark Panel */}
                {view === 'benchmark' && (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {conn.preset.benchmarkChecks.length === 0 ? (
                      <p className="text-xs text-slate-500">Custom connector — add findings manually in Health Audit.</p>
                    ) : (
                      conn.preset.benchmarkChecks.map((chk) => (
                        <div key={chk.criterionKey} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">{chk.label}</span>
                            <Badge tone={statusTone(chk.status)}>{chk.status}</Badge>
                          </div>
                          <p className="text-slate-600">{chk.note}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Synced Blogs / Stories Panel */}
                {view === 'content' && (
                  <div>
                    {conn.blogPosts.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                        No posts synced yet. Click <strong>Sync Content</strong> above to fetch live articles
                        {conn.platformType === 'AVORA_LIBRARY' ? ' and serialized stories' : ''}.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {conn.blogPosts.map((post) => (
                          <div key={post.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge tone={post.sourceKind === 'STORY' ? 'purple' : 'blue'}>{post.sourceKind}</Badge>
                                <Badge tone={post.isPublished ? 'green' : 'amber'}>
                                  {post.isPublished ? 'Published' : 'Draft'}
                                </Badge>
                                {post.category && <Badge>{post.category}</Badge>}
                                {post.urlCheckOk !== null && (
                                  <Badge tone={post.urlCheckOk ? 'green' : 'red'}>
                                    {post.urlCheckOk ? `OK (${post.urlCheckStatus ?? 200})` : post.urlCheckError ?? 'Issue'}
                                  </Badge>
                                )}
                              </div>
                              <div className="font-semibold text-slate-900 truncate">{post.title}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                Slug: <code>{post.slug}</code> · URL:{' '}
                                <a href={post.publicUrl} target="_blank" rel="noreferrer" className="text-sky-700 hover:underline">
                                  {post.publicUrl}
                                </a>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Link & Sitemap Verifier Panel */}
                {view === 'links' && (
                  <div>
                    {conn.linkChecks.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                        Click <strong>Verify /blog Slugs</strong> to check route reachability,{' '}
                        <code>sitemap.xml</code> integrity, trailing slashes, and canonical URL alignment.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {conn.linkChecks.map((chk, idx) => (
                          <div key={chk.id ?? idx} className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-xs">
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge>{chk.sourceType}</Badge>
                                <Badge tone={chk.isBroken ? 'red' : chk.isMismatched ? 'amber' : 'green'}>
                                  {chk.isBroken ? 'Broken' : chk.isMismatched ? 'Mismatch' : 'Verified OK'}
                                </Badge>
                                {chk.httpStatus !== null && <Badge>HTTP {chk.httpStatus}</Badge>}
                                {chk.isRedirected && <Badge tone="amber">Redirected</Badge>}
                              </div>
                              <div className="font-medium text-slate-900 break-all">{chk.testedUrl}</div>
                              {chk.issueDetail && <p className="text-rose-700">{chk.issueDetail}</p>}
                              {chk.finalUrl && chk.finalUrl !== chk.testedUrl && (
                                <p className="text-[11px] text-slate-500 break-all">Final URL: {chk.finalUrl}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Connection Modal */}
      <ConnectionFormModal
        open={formModal.open}
        onClose={() => setFormModal({ open: false })}
        projectId={project.id}
        initial={formModal.item}
        presets={presetsData?.platforms ?? []}
        credentials={scopedCredentials}
      />

      {/* Publish Blog Modal */}
      {publishModal.conn && (
        <PublishBlogModal
          open={publishModal.open}
          onClose={() => setPublishModal({ open: false })}
          projectId={project.id}
          conn={publishModal.conn}
          onPublished={(msg) => {
            setActionBanner({ ok: true, msg });
            invalidate();
          }}
        />
      )}

      {/* Avora Library AI Book Studio Modal */}
      {bookModal.conn && (
        <BookStudioModal
          open={bookModal.open}
          onClose={() => setBookModal({ open: false })}
          projectId={project.id}
          conn={bookModal.conn}
          onDone={(msg) => {
            setActionBanner({ ok: true, msg });
            invalidate();
          }}
        />
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Modal: Create / Edit Website Connection
// -----------------------------------------------------------------------------

function ConnectionFormModal({
  open,
  onClose,
  projectId,
  initial,
  presets,
  credentials,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  initial?: ProjectWebsiteConnectionItem;
  presets: PlatformPreset[];
  credentials: { id: string; scope: string; provider: string; label: string; secretHint: string }[];
}) {
  const qc = useQueryClient();
  const [platformType, setPlatformType] = useState<WebsitePlatformType>('AVORA_INNOVATIONS');
  const [name, setName] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [blogBasePath, setBlogBasePath] = useState('/blog');
  const [trailingSlash, setTrailingSlash] = useState(false);
  const [authType, setAuthType] = useState<'BEARER_JWT' | 'COOKIE_LOGIN' | 'API_KEY' | 'NONE'>('COOKIE_LOGIN');
  const [loginPath, setLoginPath] = useState('/api/admin/login');
  const [authCookieName, setAuthCookieName] = useState('');
  const [credentialId, setCredentialId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (pType: WebsitePlatformType) => {
    const p = presets.find((x) => x.platformType === pType);
    if (!p) return;
    setName(p.label);
    setSiteUrl(p.defaultSiteUrl);
    setApiBaseUrl(p.defaultApiBaseUrl);
    setBlogBasePath(p.defaultBlogBasePath);
    setTrailingSlash(p.trailingSlash);
    setAuthType(p.authType);
    setLoginPath(p.loginPath ?? '');
    setAuthCookieName(p.authCookieName ?? '');
  };

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initial) {
      setPlatformType(initial.platformType);
      setName(initial.name);
      setSiteUrl(initial.siteUrl);
      setApiBaseUrl(initial.apiBaseUrl);
      setBlogBasePath(initial.blogBasePath);
      setTrailingSlash(initial.trailingSlash);
      setAuthType(initial.authType);
      setLoginPath(initial.loginPath ?? '');
      setAuthCookieName(initial.authCookieName ?? '');
      setCredentialId(initial.credentialId ?? '');
    } else {
      setPlatformType('AVORA_INNOVATIONS');
      applyPreset('AVORA_INNOVATIONS');
      setCredentialId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        platformType,
        siteUrl: siteUrl.trim(),
        apiBaseUrl: apiBaseUrl.trim() || siteUrl.trim(),
        blogBasePath: blogBasePath.trim() || '/blog',
        trailingSlash,
        authType,
        loginPath: loginPath.trim() || null,
        authCookieName: authCookieName.trim() || null,
        credentialId: credentialId || null,
      };
      return initial
        ? connectorsApi.update(projectId, initial.id, payload)
        : connectorsApi.create(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId, 'connectors'] });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save website connection'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit ${initial.name}` : 'Connect Website & CMS API'}
      subtitle="Only Vault credentials owned by this project or its parent company can be linked here."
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
          <Field label="Platform Type">
            <Select
              value={platformType}
              onChange={(e) => {
                const next = e.target.value as WebsitePlatformType;
                setPlatformType(next);
                if (!initial) applyPreset(next);
              }}
            >
              {(presets.length
                ? presets
                : [
                    { platformType: 'AVORA_BANK', label: 'Avora Bank (Benchmark)' },
                    { platformType: 'AVORA_INNOVATIONS', label: 'Avora Innovations' },
                    { platformType: 'DITYA_GROUP', label: 'Ditya Group' },
                    { platformType: 'GBN_CIRCLE', label: 'GBN Circle' },
                    { platformType: 'AVORA_LIBRARY', label: 'Avora Library (Wattpad)' },
                    { platformType: 'GENERIC_REST', label: 'Custom REST / Webhook' },
                  ]
              ).map((p) => (
                <option key={p.platformType} value={p.platformType}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Display Name" required>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Website Origin URL" required>
            <Input type="url" required value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} placeholder="https://example.com" />
          </Field>
          <Field label="API Base URL" required>
            <Input type="url" required value={apiBaseUrl} onChange={(e) => setApiBaseUrl(e.target.value)} placeholder="https://api.example.com" />
          </Field>
          <Field label="Blog Path Prefix">
            <Input value={blogBasePath} onChange={(e) => setBlogBasePath(e.target.value)} placeholder="/blog or /blogs" />
          </Field>
          <Field label="Auth Mechanism">
            <Select value={authType} onChange={(e) => setAuthType(e.target.value as typeof authType)}>
              <option value="BEARER_JWT">Bearer JWT Login</option>
              <option value="COOKIE_LOGIN">Session Cookie Login</option>
              <option value="API_KEY">Header API Key</option>
              <option value="NONE">Open / No Auth</option>
            </Select>
          </Field>
          <Field label="Login Path (if auto-login)">
            <Input value={loginPath} onChange={(e) => setLoginPath(e.target.value)} placeholder="/api/admin/login" />
          </Field>
          <Field label="Session Cookie Name (optional)">
            <Input value={authCookieName} onChange={(e) => setAuthCookieName(e.target.value)} placeholder="e.g. gbn_admin_session" />
          </Field>
        </div>

        <Field
          label="Isolated Vault Credential"
          help="Store email in Vault Account ID and password/token in Vault Secret under Team & Vault."
        >
          <Select value={credentialId} onChange={(e) => setCredentialId(e.target.value)}>
            <option value="">None linked yet (public sync &amp; link audit still work)</option>
            {credentials.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.scope}] {c.provider} — {c.label} ({c.secretHint})
              </option>
            ))}
          </Select>
        </Field>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={trailingSlash}
            onChange={(e) => setTrailingSlash(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          Site expects trailing slashes on blog URLs (Hostinger static export)
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Saving…' : 'Save Connection'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// Modal: Publish / AI Push Blog to Connected Website
// -----------------------------------------------------------------------------

function PublishBlogModal({
  open,
  onClose,
  projectId,
  conn,
  onPublished,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  conn: ProjectWebsiteConnectionItem;
  onPublished: (msg: string) => void;
}) {
  const { data: providers } = useQuery({ queryKey: ['ai', 'providers'], queryFn: aiApi.listProviders });
  const [mode, setMode] = useState<'platform_ai' | 'avora_ai_then_push' | 'manual'>('platform_ai');
  const [topic, setTopic] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [providerId, setProviderId] = useState('');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [category, setCategory] = useState('');
  const [content, setContent] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () =>
      connectorsApi.publishBlog(projectId, conn.id, {
        mode,
        topic: topic.trim() || undefined,
        customPrompt: customPrompt.trim() || undefined,
        providerId: providerId || undefined,
        title: title.trim() || undefined,
        slug: slug.trim() || undefined,
        excerpt: excerpt.trim() || undefined,
        category: category.trim() || undefined,
        content: content.trim() || undefined,
        isPublished,
      }),
    onSuccess: (res) => {
      onPublished(`Published to ${conn.name} via ${res.endpoint}`);
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Publishing failed'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Publish Blog to ${conn.name}`}
      subtitle={`Uses ${conn.siteUrl}'s native CMS API contract${conn.isBenchmark ? ' (Benchmark standard)' : ''}.`}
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

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[
            { key: 'platform_ai' as const, label: 'Platform Native AI' },
            { key: 'avora_ai_then_push' as const, label: 'Avora AI → Push' },
            { key: 'manual' as const, label: 'Manual CMS Post' },
          ].map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMode(m.key)}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                mode === m.key ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode !== 'manual' ? (
          <>
            <Field label="Article Topic" required>
              <Input
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Digital treasury risk controls for cross-border teams"
              />
            </Field>
            {mode === 'avora_ai_then_push' && (
              <Field label="Avora AI Provider">
                <Select value={providerId} onChange={(e) => setProviderId(e.target.value)}>
                  <option value="">Auto-route by priority</option>
                  {providers?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.defaultModel})
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Category (optional)">
              <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Auto or specify category" />
            </Field>
            <Field label="Additional Instructions (optional)">
              <Textarea rows={3} value={customPrompt} onChange={(e) => setCustomPrompt(e.target.value)} />
            </Field>
          </>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title" required>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label="Slug (optional auto-slug)">
                <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="custom-url-slug" />
              </Field>
            </div>
            <Field label="Category">
              <Input value={category} onChange={(e) => setCategory(e.target.value)} />
            </Field>
            <Field label="Excerpt / Summary">
              <Input value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
            </Field>
            <Field label="HTML / Prose Content" required>
              <Textarea required rows={6} value={content} onChange={(e) => setContent(e.target.value)} />
            </Field>
          </>
        )}

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          Publish live immediately (unchecked saves as draft where supported)
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            <Sparkles className="h-3.5 w-3.5" />
            {mut.isPending ? 'Publishing…' : 'Send to Website'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// Modal: Avora Library AI Book Studio
// -----------------------------------------------------------------------------

function BookStudioModal({
  open,
  onClose,
  projectId,
  conn,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  conn: ProjectWebsiteConnectionItem;
  onDone: (msg: string) => void;
}) {
  const [action, setAction] = useState<'outline' | 'write-batch' | 'generate-image' | 'publish'>('outline');
  const [prompt, setPrompt] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [genre, setGenre] = useState('Fantasy');
  const [bookFormat, setBookFormat] = useState<'novel' | 'picture_book'>('novel');
  const [ageRating, setAgeRating] = useState('13+');
  const [draftId, setDraftId] = useState('');
  const [startPage, setStartPage] = useState('1');
  const [batchSize, setBatchSize] = useState('4');
  const [error, setError] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () =>
      connectorsApi.runBookStudio(projectId, conn.id, {
        action,
        prompt: prompt.trim() || undefined,
        customTitle: customTitle.trim() || undefined,
        genre,
        bookFormat,
        ageRating,
        draftId: draftId.trim() || undefined,
        startPage: Number(startPage) || 1,
        batchSize: Number(batchSize) || 4,
      }),
    onSuccess: (res) => {
      onDone(`Avora Library Book Studio (${res.action}) completed.`);
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Book Studio action failed'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Avora Library AI Book Studio (${conn.siteUrl})`}
      subtitle="Calls /api/ai-books/generate & /api/ai-books/drafts/[id]/publish with Avora Library age policies."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="space-y-4"
      >
        <ErrorBanner message={error} />
        <Field label="Studio Action">
          <Select value={action} onChange={(e) => setAction(e.target.value as typeof action)}>
            <option value="outline">Generate New Book Outline (outline)</option>
            <option value="write-batch">Write Chapter Batch (write-batch)</option>
            <option value="generate-image">Generate Cover Artwork (generate-image)</option>
            <option value="publish">Publish Draft to Serialized Catalog (publish)</option>
          </Select>
        </Field>

        {action === 'outline' ? (
          <>
            <Field label="Book Premise / Prompt" required>
              <Textarea required rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Custom Title (optional)">
                <Input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} />
              </Field>
              <Field label="Genre">
                <Input value={genre} onChange={(e) => setGenre(e.target.value)} />
              </Field>
              <Field label="Format">
                <Select value={bookFormat} onChange={(e) => setBookFormat(e.target.value as typeof bookFormat)}>
                  <option value="novel">Novel</option>
                  <option value="picture_book">Picture Book</option>
                </Select>
              </Field>
              <Field label="Age Rating">
                <Select value={ageRating} onChange={(e) => setAgeRating(e.target.value)}>
                  <option value="3+">3+ (Kids)</option>
                  <option value="7+">7+ (Kids)</option>
                  <option value="13+">13+ (Teen)</option>
                  <option value="16+">16+ (YA)</option>
                </Select>
              </Field>
            </div>
          </>
        ) : (
          <>
            <Field label="Existing Book Draft ID" required>
              <Input required value={draftId} onChange={(e) => setDraftId(e.target.value)} placeholder="Draft ID from outline step" />
            </Field>
            {action === 'write-batch' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Start Chapter / Page">
                  <Input type="number" min="1" value={startPage} onChange={(e) => setStartPage(e.target.value)} />
                </Field>
                <Field label="Batch Size (1–8)">
                  <Input type="number" min="1" max="8" value={batchSize} onChange={(e) => setBatchSize(e.target.value)} />
                </Field>
              </div>
            )}
          </>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Running…' : 'Execute Studio Action'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
