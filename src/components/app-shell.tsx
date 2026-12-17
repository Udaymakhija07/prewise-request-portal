'use client';

import {
  Activity,
  Database,
  FilePlus2,
  GitBranch,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { usePortal } from './portal-context';
import { RoleBadge } from './status-ui';
import { cx } from './ui';

const NAV = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/requests', label: 'Requests', icon: ListChecks },
  { href: '/requests/new', label: 'New Request + AI', icon: FilePlus2 },
  { href: '/workflow', label: 'Workflow & RBAC Lab', icon: GitBranch },
  { href: '/audit', label: 'Audit Trail', icon: ShieldCheck },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { actor, users, storageMode, theme, setTheme, textScale, setTextScale, switchUser, notify, bumpData } = usePortal();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleReset() {
    setResetting(true);
    try {
      const res = await fetch('/api/demo/reset', { method: 'POST' });
      if (res.ok) {
        bumpData();
        notify('Demo requests reset to initial seed state.', 'ok');
      }
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      {/* Top accessibility & environment strip */}
      <div className="border-b border-line bg-utility px-4 py-1.5 text-xs text-muted">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <Database className="size-3.5 text-accent" />
              Storage: {storageMode === 'postgres' ? 'PostgreSQL / Supabase' : 'In-Memory (Zero-Infra Local)'}
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Activity className="size-3.5 text-ok" />
              Zod + State Machine Enforced
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center overflow-hidden rounded border border-line bg-surface">
              {([90, 100, 110] as const).map((s, i) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTextScale(s)}
                  className={cx(
                    'cursor-pointer px-2 py-0.5 text-[11px] font-medium transition',
                    textScale === s ? 'bg-primary text-primary-fg' : 'text-muted hover:bg-surface-2',
                  )}
                  title={`Font scale ${s}%`}
                >
                  {i === 0 ? 'A-' : i === 1 ? 'A' : 'A+'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 font-medium text-ink hover:bg-surface-2"
            >
              {theme === 'light' ? <Moon className="size-3" /> : <Sun className="size-3" />}
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={resetting}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 font-medium text-ink hover:bg-surface-2 disabled:opacity-50"
              title="Restore initial 5 seed requests"
            >
              <RotateCcw className={cx('size-3', resetting && 'animate-spin')} />
              Reset Demo
            </button>
          </div>
        </div>
      </div>

      {/* Primary formal header strip */}
      <header className="border-b-2 border-gold bg-bar text-bar-fg">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-white/20 md:hidden"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-gold text-sm font-bold text-white">
                PW
              </div>
              <div>
                <div className="text-base font-bold leading-tight">Prewise Flow</div>
                <div className="text-[11px] opacity-80">Request Governance & Approval Portal</div>
              </div>
            </Link>
          </div>

          {/* Persona / Role Switcher */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5">
              <UserCheck className="size-4 text-gold" />
              <span className="hidden text-xs opacity-80 sm:inline">Acting as:</span>
              <select
                aria-label="Active User Persona"
                value={actor?.id ?? ''}
                onChange={(e) => void switchUser(e.target.value)}
                className="cursor-pointer bg-transparent text-xs font-semibold text-white focus:outline-none sm:text-sm"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id} className="bg-surface text-ink">
                    {u.name} — {u.role} ({u.department})
                  </option>
                ))}
              </select>
              {actor && <RoleBadge role={actor.role} />}
            </div>
            {actor?.role === 'Creator' && (
              <Link
                href="/requests/new"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gold px-3 text-xs font-semibold text-white hover:opacity-90 sm:text-sm"
              >
                <FilePlus2 className="size-4" />
                New Request
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main layout: Sidebar + Workspace */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 md:grid-cols-[230px_minmax(0,1fr)]">
        <aside className={cx('space-y-4', mobileOpen ? 'block' : 'hidden md:block')}>
          <nav aria-label="Primary navigation" className="rounded-xl border border-line bg-surface p-2">
            <ul className="space-y-1">
              {NAV.map((item) => {
                const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cx(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                        active
                          ? 'border-l-4 border-gold bg-primary-soft font-semibold text-primary'
                          : 'text-muted hover:bg-surface-2 hover:text-ink',
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {actor && (
            <div className="rounded-xl border border-line bg-surface p-3.5 text-xs">
              <div className="font-semibold uppercase tracking-wide text-muted">Active Persona</div>
              <div className="mt-1.5 text-sm font-bold text-ink">{actor.name}</div>
              <div className="text-muted">{actor.designation}</div>
              <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
                <span className="text-muted">Permissions</span>
                <RoleBadge role={actor.role} />
              </div>
              <p className="mt-1.5 leading-relaxed text-muted">
                {actor.role === 'Creator'
                  ? 'Can create drafts, edit own drafts, submit for review, and cancel before approval.'
                  : 'Can review submitted requests and approve or reject them with audit remarks.'}
              </p>
            </div>
          )}
        </aside>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
