'use client';

import {
  Award,
  BadgeCheck,
  Bell,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  Clapperboard,
  Database,
  ExternalLink,
  FilePlus2,
  GitBranch,
  Layers,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Network,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  Sun,
  Video,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DashboardMetrics } from '@/lib/types';
import { CommandPalette } from './command-palette';
import { usePortal } from './portal-context';
import { Avatar, RoleBadge } from './status-ui';
import { Badge, cx } from './ui';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  creatorOnly?: boolean;
}

const WORKSPACE_NAV: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/my-work', label: 'My Workspace', icon: BriefcaseBusiness },
  { href: '/requests', label: 'All Requests', icon: ListChecks },
  { href: '/requests/new', label: 'New Request', icon: FilePlus2, creatorOnly: true },
  { href: '/templates', label: 'Blueprints', icon: Layers },
];

const CELLS_NAV: NavItem[] = [
  { href: '/cells', label: 'All Cells', icon: Building2 },
  { href: '/cells/videos', label: 'Cell Videos', icon: Clapperboard },
  { href: '/cells/analytics', label: 'Cell Analytics', icon: Video },
];

const INTELLIGENCE_NAV: NavItem[] = [
  { href: '/analytics', label: 'MIS Analytics', icon: ChartNoAxesCombined },
  { href: '/performance', label: 'Team & KPIs', icon: Award },
  { href: '/hierarchy', label: 'Org Hierarchy', icon: Network },
];

const GOVERNANCE_NAV: NavItem[] = [
  { href: '/workflow', label: 'State & RBAC Lab', icon: GitBranch },
  { href: '/audit', label: 'Audit Ledger', icon: ScrollText },
  { href: '/verify', label: 'Verify Report', icon: BadgeCheck },
];

const BREADCRUMB_MAP: Record<string, string> = {
  '/': 'Dashboard',
  '/my-work': 'My Workspace',
  '/requests': 'All Requests',
  '/requests/new': 'New Request',
  '/templates': 'Blueprints & Policy',
  '/cells': 'Operational Cells',
  '/cells/videos': 'Cell Video Briefings',
  '/cells/analytics': 'Cell Video & Goal Analytics',
  '/analytics': 'MIS Analytics',
  '/performance': 'Team & KPIs',
  '/hierarchy': 'Org Hierarchy & Escalations',
  '/workflow': 'State & RBAC Lab',
  '/audit': 'Audit Ledger',
  '/verify': 'Verify Report',
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    actor,
    users,
    storageMode,
    theme,
    setTheme,
    classicMode,
    setClassicMode,
    textScale,
    setTextScale,
    stepTextScale,
    switchUser,
    notifications,
    unreadCount,
    markNotificationsRead,
    notify,
    bumpData,
    dataVersion,
  } = usePortal();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [resetting, setResetting] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setBellOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    fetch('/api/requests', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { metrics?: DashboardMetrics }) => setMetrics(j.metrics ?? null))
      .catch(() => undefined);
  }, [dataVersion]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  async function handleReset() {
    setResetting(true);
    try {
      const res = await fetch('/api/demo/reset', { method: 'POST' });
      if (res.ok) {
        bumpData();
        notify('Workspace restored to initial seed state.', 'ok');
      }
    } finally {
      setResetting(false);
    }
  }

  const pendingBadge = actor?.role === 'Reviewer' ? metrics?.byStatus.Submitted : metrics?.byStatus.Draft;

  const renderLink = (item: NavItem) => {
    const all = [...WORKSPACE_NAV, ...CELLS_NAV, ...INTELLIGENCE_NAV, ...GOVERNANCE_NAV];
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
          'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition',
          active
            ? 'bg-primary-soft font-semibold text-primary'
            : 'text-muted hover:bg-surface-2 hover:text-ink',
        )}
      >
        <Icon className={cx('size-4 shrink-0', active ? 'text-primary' : 'text-muted')} />
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.href === '/requests' && !!pendingBadge && (
          <span
            className={cx(
              'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
              actor?.role === 'Reviewer' ? 'bg-gold-soft text-gold-ink' : 'bg-surface-2 text-ink',
            )}
          >
            {pendingBadge}
          </span>
        )}
        {item.href === '/my-work' && !!pendingBadge && (
          <span className="size-2 rounded-full bg-gold" aria-hidden />
        )}
      </Link>
    );
  };

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-5">
        {/* Brand with Circular Prewise Digital Logo */}
        <div className="space-y-1.5 px-1.5 py-1">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/prewise-logo.jpg"
              alt="Prewise Digital logo"
              className="size-10 shrink-0 rounded-full border border-line bg-white object-cover shadow-xs"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold leading-none text-ink">Prewise Digital</div>
              <div className="mt-1 truncate text-[11px] leading-none text-muted">Flow Governance Desk</div>
            </div>
          </Link>
          <a
            href="https://www.prewisedigital.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 pl-12 text-[10px] font-semibold text-primary hover:underline"
          >
            prewisedigital.com <ExternalLink className="size-2.5" />
          </a>
        </div>

        {/* Nav groups */}
        <div className="space-y-4">
          <div>
            <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Workspace</div>
            <div className="space-y-0.5">
              {WORKSPACE_NAV.filter((i) => !i.creatorOnly || actor?.role === 'Creator').map(renderLink)}
            </div>
          </div>
          <div>
            <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Cells &amp; Video</div>
            <div className="space-y-0.5">{CELLS_NAV.map(renderLink)}</div>
          </div>
          <div>
            <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Intelligence</div>
            <div className="space-y-0.5">{INTELLIGENCE_NAV.map(renderLink)}</div>
          </div>
          <div>
            <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Governance</div>
            <div className="space-y-0.5">{GOVERNANCE_NAV.map(renderLink)}</div>
          </div>
        </div>
      </div>

      {/* Bottom Environment + Shortcut Card */}
      <div className="space-y-2.5 border-t border-line pt-3 text-xs">
        <div className="rounded-lg border border-line bg-surface-2/60 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <Database className="size-3 text-accent" />
              {storageMode === 'postgres' ? 'PostgreSQL' : 'In-Memory'}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-ok">
              <ShieldCheck className="size-3" />
              {metrics?.auditIntegrity.valid ? 'Verified' : 'Alert'}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
            <span>Quick jump</span>
            <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink">
              ⌘K
            </kbd>
          </div>
        </div>

        {/* Mobile Accessibility Controls */}
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-surface p-0.5">
            <button
              type="button"
              onClick={() => stepTextScale(-10)}
              disabled={textScale <= 110}
              className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-bold text-ink hover:bg-surface-2 disabled:opacity-40"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setTextScale(150)}
              className={cx(
                'cursor-pointer rounded-md px-2 py-1 text-[11px] font-bold',
                textScale === 150 ? 'bg-primary text-primary-fg' : 'text-accent',
              )}
            >
              {textScale === 150 ? 'A' : `${textScale}%`}
            </button>
            <button
              type="button"
              onClick={() => stepTextScale(10)}
              disabled={textScale >= 200}
              className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-bold text-ink hover:bg-surface-2 disabled:opacity-40"
            >
              A+
            </button>
          </div>
          <button
            type="button"
            onClick={() => setClassicMode(!classicMode)}
            className={cx(
              'cursor-pointer whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-semibold',
              classicMode ? 'border-gold bg-gold-soft text-gold-ink' : 'border-line bg-surface text-muted',
            )}
          >
            Classic
          </button>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={resetting}
          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-50"
        >
          <RotateCcw className={cx('size-3.5', resetting && 'animate-spin')} />
          Reset Demo Data
        </button>
      </div>
    </div>
  );

  const crumbLabel = BREADCRUMB_MAP[pathname] ?? 'Request Detail';

  return (
    <div className="flex min-h-dvh bg-bg text-ink">
      {/* GIGW Accessibility Skip Link */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-white focus:shadow-md"
      >
        Skip to main content
      </a>

      {/* Desktop Fixed Sidebar (248px fixed px width + chrome-safe so zoom never squishes nav) */}
      <aside className="no-print chrome-safe hidden w-[248px] shrink-0 border-r border-line bg-surface md:block">
        <div className="sticky top-0 h-dvh overflow-y-auto">{sidebarBody}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-950/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-surface shadow-xl">
            <div className="flex justify-end p-2">
              <button type="button" onClick={() => setMobileOpen(false)} className="cursor-pointer rounded p-1 text-muted">
                <X className="size-5" />
              </button>
            </div>
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Two-Tier Zero-Wrap Sticky Header (GIGW Utility Strip + Sleek Workspace Bar) */}
        <header className="no-print chrome-safe sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
          {/* Tier 1: Clean GIGW Accessibility & Display Strip */}
          <div className="chrome-safe-xs hidden border-b border-line/70 bg-surface-2/60 sm:block">
            <div className="mx-auto flex h-8 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
              <div className="flex items-center gap-3 whitespace-nowrap text-muted">
                <a href="#main" className="font-medium hover:text-ink">
                  Skip to main content
                </a>
                <span className="text-line">|</span>
                <span className="font-medium text-muted">
                  Prewise Enterprise Workflow &amp; Cell Governance Portal
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                {/* Incremental A- / A / A+ Text Size Switcher (110%..200%, Base A = 150%) */}
                <div
                  role="group"
                  aria-label="Text size controls (110% to 200%, base 150%)"
                  className="inline-flex items-center gap-0.5 rounded-md border border-line bg-surface p-0.5"
                >
                  <button
                    type="button"
                    title={`Decrease text size (${Math.max(110, textScale - 10)}%)`}
                    disabled={textScale <= 110}
                    onClick={() => stepTextScale(-10)}
                    className="cursor-pointer whitespace-nowrap rounded px-1.5 py-0.5 font-bold leading-none text-ink transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    title="Default text size (A = 150%)"
                    aria-pressed={textScale === 150}
                    onClick={() => setTextScale(150)}
                    className={cx(
                      'cursor-pointer whitespace-nowrap rounded px-1.5 py-0.5 font-bold leading-none transition',
                      textScale === 150 ? 'bg-primary text-primary-fg' : 'text-accent hover:bg-surface-2',
                    )}
                  >
                    {textScale === 150 ? 'A' : `A · ${textScale}%`}
                  </button>
                  <button
                    type="button"
                    title={`Increase text size (${Math.min(200, textScale + 10)}%)`}
                    disabled={textScale >= 200}
                    onClick={() => stepTextScale(10)}
                    className="cursor-pointer whitespace-nowrap rounded px-1.5 py-0.5 font-bold leading-none text-ink transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    A+
                  </button>
                </div>

                {/* Classic Sandstone & Navy Look Toggle */}
                <button
                  type="button"
                  aria-pressed={classicMode}
                  title="Toggle Classic Sandstone & Navy look"
                  onClick={() => setClassicMode(!classicMode)}
                  className={cx(
                    'inline-flex h-6 cursor-pointer items-center whitespace-nowrap rounded-md border px-2 font-semibold leading-none transition',
                    classicMode
                      ? 'border-gold bg-gold-soft text-gold-ink'
                      : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink',
                  )}
                >
                  Classic look
                </button>

                {/* Light / Dark Theme Toggle */}
                <button
                  type="button"
                  aria-label="Toggle color theme"
                  onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                  className="inline-flex h-6 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-line bg-surface px-2 font-semibold leading-none text-muted transition hover:bg-surface-2 hover:text-ink"
                >
                  {theme === 'light' ? (
                    <>
                      <Moon className="size-3" /> Dark
                    </>
                  ) : (
                    <>
                      <Sun className="size-3 text-gold" /> Light
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Tier 2: Spacious Single-Line Workspace Bar */}
          <div className="mx-auto flex h-13 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line text-ink hover:bg-surface-2 md:hidden"
                aria-label="Open navigation"
              >
                <Menu className="size-4" />
              </button>
              <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-xs text-muted">
                <Link href="/" className="font-medium hover:text-ink">
                  Prewise
                </Link>
                <span>/</span>
                <span className="truncate font-semibold text-ink">{crumbLabel}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {/* ⌘K Command Trigger */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface-2/60 px-2.5 text-xs text-muted transition hover:border-muted/40 hover:text-ink"
              >
                <Search className="size-3.5 shrink-0" />
                <span className="hidden md:inline">Search or jump…</span>
                <kbd className="hidden rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink sm:inline">
                  ⌘K
                </kbd>
              </button>

              {/* Notification Bell */}
              <div ref={bellRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setBellOpen(!bellOpen)}
                  className="relative inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:bg-surface-2 hover:text-ink"
                >
                  <Bell className="size-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-gold text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="modal-in absolute right-0 z-40 mt-2 w-80 rounded-xl border border-line bg-surface p-3 shadow-lg">
                    <div className="mb-2 flex items-center justify-between border-b border-line pb-2">
                      <span className="text-xs font-bold text-ink">Notifications</span>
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
                      <p className="py-5 text-center text-xs text-muted">All caught up.</p>
                    ) : (
                      <ul className="max-h-72 space-y-1 overflow-y-auto">
                        {notifications.map((n) => (
                          <li key={n.id}>
                            <Link
                              href={n.href}
                              onClick={() => {
                                setBellOpen(false);
                                if (!n.read) void markNotificationsRead([n.id]);
                              }}
                              className={cx(
                                'block rounded-lg border px-2.5 py-2 text-xs transition hover:bg-surface-2',
                                n.read ? 'border-transparent opacity-70' : 'border-gold/30 bg-gold-soft/40',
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

              {/* Persona Switcher */}
              <div className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-1">
                {actor && <Avatar name={actor.name} size="xs" />}
                <select
                  aria-label="Acting Persona"
                  value={actor?.id ?? ''}
                  onChange={(e) => void switchUser(e.target.value)}
                  className="max-w-36 cursor-pointer bg-transparent text-xs font-semibold text-ink focus:outline-none sm:max-w-none"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id} className="bg-surface text-ink">
                      {u.name} · {u.role}
                    </option>
                  ))}
                </select>
                {actor && <RoleBadge role={actor.role} />}
              </div>

              {actor?.role === 'Creator' && (
                <Link
                  href="/requests/new"
                  className="hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-xs font-semibold text-white transition hover:opacity-90 lg:inline-flex"
                >
                  <FilePlus2 className="size-3.5" />
                  New
                </Link>
              )}
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>

        <footer className="no-print border-t border-line bg-surface/60 py-3 text-xs text-muted">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
            <a
              href="https://www.prewisedigital.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 font-medium text-ink hover:text-primary"
            >
              <img
                src="/prewise-logo.jpg"
                alt="Prewise Digital"
                className="size-5 rounded-full border border-line bg-white object-cover"
              />
              <span>Prewise Digital · Controlled Request Governance</span>
              <ExternalLink className="size-3 text-muted" />
            </a>
            <span className="inline-flex items-center gap-2">
              <Badge tone="neutral">RBAC Enforced</Badge>
              <Badge tone="neutral">Zod Validated</Badge>
            </span>
          </div>
        </footer>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
