'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bot,
  Building2,
  CheckSquare,
  Globe,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from './providers';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: '/', label: 'Overview', icon: LayoutDashboard, match: (p: string) => p === '/' },
    {
      href: '/companies',
      label: 'Companies & Projects',
      icon: Building2,
      match: (p: string) => p.startsWith('/companies') || p.startsWith('/projects'),
    },
    {
      href: '/websites',
      label: 'Websites & CMS',
      icon: Globe,
      match: (p: string) => p.startsWith('/websites'),
    },
    { href: '/tasks', label: 'My Tasks', icon: CheckSquare, match: (p: string) => p.startsWith('/tasks') },
    { href: '/ai', label: 'AI Workspace', icon: Bot, match: (p: string) => p.startsWith('/ai') },
    ...(user?.platformRole === 'ADMIN'
      ? [
          { href: '/admin/users', label: 'Agency Team', icon: Users, match: (p: string) => p.startsWith('/admin/users') },
          {
            href: '/admin/security',
            label: 'AI & Security Vault',
            icon: KeyRound,
            match: (p: string) => p.startsWith('/admin/security'),
          },
        ]
      : []),
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-950 text-slate-100">
      <div>
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400 text-sm font-bold text-slate-950">
              N
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-white">Nimeth</div>
              <div className="text-[11px] text-slate-400">Internal Agency OS</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3 py-4">
          <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mx-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400">
          <div className="flex items-center gap-1.5 font-medium text-slate-200">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Strict Isolation Active
          </div>
          <p className="mt-1 leading-relaxed">
            Client companies, business units, projects, offers, campaigns and tasks are scoped by membership.
          </p>
        </div>
      </div>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3">
          <div className="truncate text-sm font-medium text-white">{user?.name}</div>
          <div className="truncate text-xs text-slate-400">{user?.email}</div>
          <div className="mt-1 inline-block rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
            {user?.platformRole === 'ADMIN' ? 'Agency Admin' : 'Team Member'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/settings"
            onClick={() => setMobileOpen(false)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-900 hover:text-white"
          >
            <Settings className="h-3.5 w-3.5" />
            Account
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-900 hover:text-rose-300 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-64 shrink-0">{SidebarContent}</div>
          <div className="flex-1 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-700"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-900">Nimeth Agency OS</span>
          <span className="w-8" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
