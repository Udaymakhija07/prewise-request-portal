'use client';

import {
  BadgeCheck,
  Bell,
  ChartNoAxesCombined,
  Contrast,
  Database,
  FilePlus2,
  GitBranch,
  Home,
  LayoutDashboard,
  ListChecks,
  Menu,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DashboardMetrics, WorkflowRequest } from '@/lib/types';
import { usePortal } from './portal-context';
import { RoleBadge, StatusBadge } from './status-ui';
import { Badge, cx } from './ui';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  creatorOnly?: boolean;
}

const WORKSPACE_NAV: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/requests', label: 'Requests', icon: ListChecks },
  { href: '/requests/new', label: 'New Request + AI', icon: FilePlus2, creatorOnly: true },
];

const GOVERNANCE_NAV: NavItem[] = [
  { href: '/analytics', label: 'MIS Analytics', icon: ChartNoAxesCombined },
  { href: '/workflow', label: 'Workflow & RBAC Lab', icon: GitBranch },
  { href: '/audit', label: 'Audit Trail', icon: ScrollText },
  { href: '/verify', label: 'Verify MIS Report', icon: BadgeCheck },
];

const ROUTE_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/requests': 'Requests',
  '/requests/new': 'New Request',
  '/analytics': 'MIS Analytics',
  '/workflow': 'Workflow & RBAC Lab',
  '/audit': 'Audit Trail',
  '/verify': 'Verify Report',
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    actor,
    users,
    storageMode,
    theme,
    classicMode,
    textScale,
    setTheme,
    setClassicMode,
    setTextScale,
    switchUser,
    notifications,
    unreadCount,
    markNotificationsRead,
    notify,
    bumpData,
    dataVersion,
  } = usePortal();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [bellOpen, setBellOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<WorkflowRequest[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setBellOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    async function loadSummary() {
      const res = await fetch('/api/requests', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as { metrics?: DashboardMetrics };
        setMetrics(json.metrics ?? null);
      }
    }
    void loadSummary();
  }, [dataVersion]);

  useEffect(() => {
    const q = searchTerm.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/requests?search=${encodeURIComponent(q)}`, { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as { requests?: WorkflowRequest[] };
        setSearchResults((json.requests ?? []).slice(0, 6));
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  async function handleReset() {
    setResetting(true);
    try {
      const res = await fetch('/api/demo/reset', { method: 'POST' });
      if (res.ok) {
        bumpData();
        notify('Demo workspace reset to initial seed state.', 'ok');
      }
    } finally {
      setResetting(false);
    }
  }

  const pendingBadge = actor?.role === 'Reviewer' ? metrics?.byStatus.Submitted : metrics?.byStatus.Draft;

  const renderLink = (item: NavItem) => {
    const all = [...WORKSPACE_NAV, ...GOVERNANCE_NAV];
    const active =
      item.href === '/'
        ? pathname === '/'
        : pathname === item.href ||
          (pathname.startsWith(`${item.href}/`) &&
            !all.some((o) => o.href !== item.href && o.href.startsWith(`${item.href}/`) && pathname.startsWith(o.href)));
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cx(
          'flex items-center gap-2.5 border-l-[3px] py-2 pr-3 pl-3 text-sm transition',
          active
            ? 'border-gold bg-primary-soft font-semibold text-primary'
            : 'border-transparent text-ink hover:bg-surface-2 hover:text-primary',
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.href === '/requests' && !!pendingBadge && (
          <Badge tone={actor?.role === 'Reviewer' ? 'gold' : 'accent'}>{pendingBadge}</Badge>
        )}
      </Link>
    );
  };

  const navContent = (
    <nav aria-label="Main navigation" className="py-2">
      <div>
        <p className="px-3 pt-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-primary">Workspace</p>
        {WORKSPACE_NAV.filter((i) => !i.creatorOnly || actor?.role === 'Creator').map(renderLink)}
      </div>
      <div className="mt-2 border-t border-line pt-2">
        <p className="px-3 pt-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-primary">Governance & MIS</p>
        {GOVERNANCE_NAV.map(renderLink)}
      </div>
      {actor && (
        <div className="mx-3 mt-4 rounded-lg border border-line bg-surface-2/70 p-3 text-xs">
          <div className="font-bold uppercase tracking-wide text-muted">Role Guardrails</div>
          <div className="mt-1 font-semibold text-ink">{actor.name}</div>
          <div className="mt-1">
            <RoleBadge role={actor.role} />
          </div>
          <p className="mt-1.5 leading-relaxed text-muted">
            {actor.role === 'Creator'
              ? 'Create & edit own drafts, submit for review, and cancel before approval.'
              : 'Review submitted requests and approve or reject with audit remarks.'}
          </p>
        </div>
      )}
    </nav>
  );

  const todayFormatted = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      {/* Top Indigo-Gold-Emerald signature stripe */}
      <div aria-hidden className="no-print flex h-1 w-full">
        <span className="flex-1 bg-primary" />
        <span className="flex-1 bg-gold" />
        <span className="flex-1 bg-ok" />
      </div>

      {/* Utility bar (inspired by BBRD UtilityBar) */}
      <div className="no-print border-b border-line bg-utility text-xs">
        <div className="mx-auto flex min-h-8 max-w-screen-2xl flex-wrap items-center gap-3 px-3 py-1 sm:px-5">
          <div className="flex items-center gap-3 text-muted">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <Database className="size-3.5 text-accent" />
              {storageMode === 'postgres' ? 'PostgreSQL / Supabase' : 'In-Memory Local Store'}
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <ShieldCheck className="size-3.5 text-ok" />
              {metrics?.auditIntegrity.valid ? `Audit Chain OK (${metrics.auditIntegrity.totalEvents})` : 'Checking Audit…'}
            </span>
          </div>

          <div className="ml-auto flex flex-wrap items-center divide-x divide-line whitespace-nowrap">
            <a href="#main" className="hidden px-2 text-ink hover:underline sm:inline">
              Skip to content
            </a>
            <span className="flex items-center gap-0.5 px-2" role="group" aria-label="Text size">
              {([90, 100, 110] as const).map((s, i) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTextScale(s)}
                  className={cx(
                    'min-w-6 cursor-pointer rounded px-1 py-0.5 font-semibold',
                    textScale === s ? 'bg-primary text-primary-fg' : 'text-ink hover:bg-surface-2',
                  )}
                >
                  {i === 0 ? 'A-' : i === 1 ? 'A' : 'A+'}
                </button>
              ))}
            </span>
            <button
              type="button"
              onClick={() => setClassicMode(!classicMode)}
              className="flex cursor-pointer items-center gap-1 px-2 text-ink hover:underline"
              title="Toggle subtle animations and confetti celebrations"
            >
              <Sparkles className="size-3.5" />
              <span className="hidden md:inline">{classicMode ? 'Classic look: On' : 'Classic look'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="flex cursor-pointer items-center gap-1 px-2 text-ink hover:underline"
            >
              <Contrast className="size-3.5" />
              <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={resetting}
              className="flex cursor-pointer items-center gap-1 px-2 font-medium text-ink hover:underline disabled:opacity-50"
            >
              <RotateCcw className={cx('size-3', resetting && 'animate-spin')} />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Crisp White Brand Header (inspired by BBRD GovHeader) */}
      <header className="no-print border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-screen-2xl flex-wrap items-center gap-3 px-3 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded border border-line text-ink hover:bg-surface-2 md:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>

          <Link href="/" className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded border-2 border-gold bg-primary text-sm font-bold tracking-tight text-white">
              PF
            </div>
            <div>
              <div className="text-base font-bold leading-tight text-primary">Prewise Flow</div>
              <div className="text-xs text-muted">Enterprise Request Governance & Review Portal</div>
            </div>
          </Link>

          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            {/* Global Header Search */}
            <div ref={searchRef} className="relative hidden sm:block">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted" />
              <input
                type="search"
                aria-label="Quick search requests"
                value={searchTerm}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search REQ code, title…"
                className="h-9 w-52 rounded border border-line bg-surface-2/60 pr-3 pl-8 text-xs text-ink placeholder:text-muted focus:w-64 focus:border-accent focus:bg-surface focus:outline-none lg:w-64"
              />
              {searchOpen && searchTerm.trim().length >= 2 && (
                <div className="absolute right-0 z-40 mt-1 w-80 rounded-lg border border-line bg-surface p-1.5 shadow-md">
                  {searchResults.length === 0 ? (
                    <p className="px-2.5 py-2 text-xs text-muted">No matching requests for &ldquo;{searchTerm}&rdquo;.</p>
                  ) : (
                    searchResults.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchTerm('');
                          router.push(`/requests/${r.id}`);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-2 text-left text-xs hover:bg-surface-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{r.title}</div>
                          <div className="font-mono text-[11px] text-muted">{r.code}</div>
                        </div>
                        <StatusBadge status={r.status} />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div ref={bellRef} className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setBellOpen(!bellOpen)}
                className="relative inline-flex size-9 cursor-pointer items-center justify-center rounded border border-line bg-surface text-ink hover:bg-surface-2"
              >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-gold text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {bellOpen && (
                <div className="absolute right-0 z-40 mt-1.5 w-80 rounded-lg border border-line bg-surface p-3 shadow-md">
                  <div className="mb-2 flex items-center justify-between border-b border-line pb-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-ink">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markNotificationsRead(notifications.filter((n) => !n.read).map((n) => n.id))}
                        className="cursor-pointer text-[11px] font-semibold text-accent hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted">You are all caught up.</p>
                  ) : (
                    <ul className="max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.map((n) => (
                        <li key={n.id}>
                          <Link
                            href={n.href}
                            onClick={() => {
                              setBellOpen(false);
                              if (!n.read) void markNotificationsRead([n.id]);
                            }}
                            className={cx(
                              'block rounded border px-2.5 py-2 text-xs transition hover:bg-surface-2',
                              n.read ? 'border-transparent opacity-75' : 'border-gold/40 bg-gold-soft/30',
                            )}
                          >
                            <div className="font-semibold text-ink">{n.title}</div>
                            <div className="mt-0.5 line-clamp-2 text-muted">{n.body}</div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Persona / Role Switcher */}
            <div className="flex items-center gap-2 rounded border border-line bg-surface-2/60 px-2.5 py-1">
              <UserCheck className="size-4 shrink-0 text-primary" />
              <select
                aria-label="Acting User Persona"
                value={actor?.id ?? ''}
                onChange={(e) => void switchUser(e.target.value)}
                className="max-w-48 cursor-pointer bg-transparent text-xs font-semibold text-ink focus:outline-none sm:max-w-none"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id} className="bg-surface text-ink">
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
              {actor && <RoleBadge role={actor.role} />}
            </div>
          </div>
        </div>
      </header>

      {/* Navy Title Band */}
      <div className="no-print title-band">
        <div className="mx-auto flex h-10 max-w-screen-2xl items-center justify-between gap-3 px-3 sm:px-5">
          <p className="truncate text-xs font-semibold tracking-wide sm:text-sm">
            Controlled Workflow State Machine · Role-Based Access · Zod Validation · Structured LLM Extraction
          </p>
          <p className="hidden shrink-0 text-xs opacity-90 lg:block" suppressHydrationWarning>
            {todayFormatted}
          </p>
        </div>
      </div>

      {/* Main Layout */}
      <div className="mx-auto flex w-full max-w-screen-2xl flex-1">
        <aside className="no-print hidden w-60 shrink-0 border-r border-line bg-surface md:block">
          <div className="sticky top-0 max-h-dvh overflow-y-auto">{navContent}</div>
        </aside>

        {mobileOpen && (
          <div className="no-print fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto bg-surface shadow-xl">
              <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
                <span className="text-sm font-bold text-primary">Prewise Flow</span>
                <button type="button" onClick={() => setMobileOpen(false)} className="cursor-pointer rounded p-1 text-muted hover:bg-surface-2">
                  <X className="size-5" />
                </button>
              </div>
              {navContent}
            </aside>
          </div>
        )}

        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6">
          {pathname !== '/' && (
            <nav aria-label="Breadcrumb" className="no-print mb-4 flex items-center gap-1.5 text-xs text-muted">
              <Home className="size-3.5" />
              <Link href="/" className="text-accent hover:underline">
                Home
              </Link>
              <span>›</span>
              <span className="font-medium text-ink">{ROUTE_LABELS[pathname] ?? 'Request Details'}</span>
            </nav>
          )}
          {children}
        </main>
      </div>

      <footer className="no-print border-t border-line bg-surface py-3 text-xs text-muted">
        <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-2 px-4 sm:px-5">
          <span>Prewise Flow · Controlled Request Management & Governance System</span>
          <span>Next.js App Router · TypeScript · Zod · PostgreSQL / In-Memory</span>
        </div>
      </footer>
    </div>
  );
}
