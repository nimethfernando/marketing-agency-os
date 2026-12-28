'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Building2, ExternalLink, FolderKanban, Layers, Plus, Search } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { CompanyFormModal } from '@/components/company-modals';
import { useAuth } from '@/components/providers';
import { Badge, Button, Card, EmptyState, Input } from '@/components/ui';
import { companiesApi } from '@/lib/api';
import { formatEnum, statusTone } from '@/lib/format';

export default function CompaniesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const { data: companies, isLoading } = useQuery({
    queryKey: ['companies', includeArchived],
    queryFn: () => companiesApi.list(includeArchived),
  });

  const filtered = (companies ?? []).filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || (c.industry ?? '').toLowerCase().includes(q);
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Client Companies</h1>
            <p className="mt-1 text-sm text-slate-500">
              Each company workspace holds its own business units, projects, products, campaigns, tasks and permissions.
            </p>
          </div>
          {user?.platformRole === 'ADMIN' && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New Company
            </Button>
          )}
        </div>

        <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search companies or industries…"
              className="pl-9"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Show archived companies
          </label>
        </Card>

        {isLoading ? (
          <Card className="p-8 text-center text-sm text-slate-500">Loading companies…</Card>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No accessible companies"
            description={
              user?.platformRole === 'ADMIN'
                ? 'Create your first client company to set up business units, projects and intake workflows.'
                : 'You have not been assigned to any client companies yet. Ask an administrator or company owner for access.'
            }
            action={
              user?.platformRole === 'ADMIN' ? (
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Create Company
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((c) => (
              <Card key={c.id} className="flex flex-col justify-between p-5 transition hover:border-slate-300">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <Link href={`/companies/${c.id}`} className="text-base font-semibold text-slate-900 hover:underline">
                          {c.name}
                        </Link>
                        <p className="text-xs text-slate-500">{c.industry || 'Industry not set'}</p>
                      </div>
                    </div>
                    <Badge tone={statusTone(c.status)}>{formatEnum(c.status)}</Badge>
                  </div>

                  {c.website && (
                    <a
                      href={c.website}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
                    >
                      {c.website.replace(/^https?:\/\//, '')}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5 text-slate-400" />
                      {c.businessUnitCount} units
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                      {c.projectCount} projects
                    </span>
                  </div>
                  <Badge tone="neutral">{c.myRole ?? (user?.platformRole === 'ADMIN' ? 'ADMIN' : 'MEMBER')}</Badge>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <CompanyFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={(created) => router.push(`/companies/${created.id}`)}
      />
    </AppShell>
  );
}
