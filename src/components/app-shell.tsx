'use client';

import {
  Award,
  BadgeCheck,
  Bell,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  Clapperboard,
  ExternalLink,
  FilePlus2,
  GitBranch,
  Layers,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Network,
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
import { cx } from './ui';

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
  { href: '/workflow', label: 'State & Policies', icon: GitBranch },
  { href: '/audit', label: 'Audit Ledger', icon: ScrollText },
  { href: '/verify', label: 'Verify Report', icon: BadgeCheck },
];

const BREADCRUMB_MAP: Record<string, string> = {
  '/': 'Dashboard',
  '/my-work': 'My Workspace',
  '/requests': 'All Requests',
  '/requests/new': 'New Request',
  '/templates': 'Blueprints & Policies',
  '/cells': 'Operational Cells',
  '/cells/videos': 'Cell Video Briefings',
  '/cells/analytics': 'Cell Analytics',
  '/analytics': 'MIS Analytics',
  '/performance': 'Team & KPIs',
  '/hierarchy': 'Org Hierarchy',
  '/workflow': 'State & Policies',
  '/audit': 'Audit Ledger',
  '/verify': 'Verify Report',
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    actor,
    users,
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
    dataVersion,
  } = usePortal();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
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
          'flex items-center gap-[10px] rounded-[8px] px-[10px] py-[7px] text-[13px] font-medium leading-[18px] transition',
          active
            ? 'bg-primary-soft font-semibold text-primary'
            : 'text-muted hover:bg-surface-2 hover:text-ink',
        )}
      >
        <Icon className={cx('h-[16px] w-[16px] shrink-0', active ? 'text-primary' : 'text-muted')} />
        <span className="min-w-0 flex-1 whitespace-nowrap">{item.label}</span>
        {item.href === '/requests' && !!pendingBadge && (
          <span
            className={cx(
              'shrink-0 rounded-full px-[7px] py-[2px] text-[10px] font-bold leading-none tabular-nums',
              actor?.role === 'Reviewer' ? 'bg-gold-soft text-gold-ink' : 'bg-surface-2 text-ink',
            )}
          >
            {pendingBadge}
          </span>
        )}
        {item.href === '/my-work' && !!pendingBadge && (
          <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-gold" aria-hidden />
        )}
      </Link>
    );
  };

  /* All spacing inside sidebarBody uses explicit px so A-..A+ scaling never truncates nav labels */
  const sidebarBody = (
    <div className="flex h-full flex-col justify-between p-[14px]">
      <div className="space-y-[18px]">
        {/* Circular Prewise Digital Brand */}
        <div className="space-y-[6px] border-b border-line pb-[12px]">
          <Link href="/" className="flex items-center gap-[10px]">
            <img
              src="/prewise-logo.jpg"
              alt="Prewise Digital logo"
              className="h-[38px] w-[38px] shrink-0 rounded-full border border-line bg-white object-cover shadow-xs"
            />
            <div className="min-w-0">
              <div className="text-[14px] font-bold leading-[18px] text-ink">Prewise Digital</div>
              <div className="mt-[2px] text-[11px] leading-[14px] text-muted">Operations &amp; Approvals</div>
            </div>
          </Link>
          <a
            href="https://www.prewisedigital.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-[4px] pl-[48px] text-[11px] font-semibold leading-none text-accent hover:underline"
          >
            prewisedigital.com <ExternalLink className="h-[10px] w-[10px]" />
          </a>
        </div>

        {/* Nav groups */}
        <div className="space-y-[16px]">
          <div>
            <div className="px-[10px] pb-[4px] text-[10px] font-bold uppercase tracking-wider text-muted">Workspace</div>
            <div className="space-y-[2px]">
              {WORKSPACE_NAV.filter((i) => !i.creatorOnly || actor?.role === 'Creator').map(renderLink)}
            </div>
          </div>
          <div>
            <div className="px-[10px] pb-[4px] text-[10px] font-bold uppercase tracking-wider text-muted">Cells &amp; Video</div>
            <div className="space-y-[2px]">{CELLS_NAV.map(renderLink)}</div>
          </div>
          <div>
            <div className="px-[10px] pb-[4px] text-[10px] font-bold uppercase tracking-wider text-muted">Intelligence</div>
            <div className="space-y-[2px]">{INTELLIGENCE_NAV.map(renderLink)}</div>
          </div>
          <div>
            <div className="px-[10px] pb-[4px] text-[10px] font-bold uppercase tracking-wider text-muted">Governance</div>
            <div className="space-y-[2px]">{GOVERNANCE_NAV.map(renderLink)}</div>
          </div>
        </div>
      </div>

      {/* Clean Production Trust Footer inside Sidebar */}
      <div className="space-y-[8px] border-t border-line pt-[12px]">
        <div className="flex items-center justify-between rounded-[8px] border border-line bg-surface-2/60 px-[10px] py-[8px] text-[11px]">
          <span className="inline-flex items-center gap-[6px] font-semibold text-ink">
            <ShieldCheck className="h-[14px] w-[14px] text-ok" />
            {metrics?.auditIntegrity.valid ? 'Audit Verified' : 'Integrity Alert'}
          </span>
          <span className="font-mono text-[10px] text-muted">{metrics?.total ?? 0} active</span>
        </div>

        {/* Mobile Accessibility Controls */}
        <div className="flex items-center justify-between gap-[8px] sm:hidden">
          <div className="inline-flex items-center gap-[2px] rounded-[8px] border border-line bg-surface p-[2px]">
            <button
              type="button"
              onClick={() => stepTextScale(-10)}
              disabled={textScale <= 100}
              className="cursor-pointer rounded-[6px] px-[8px] py-[4px] text-[11px] font-bold text-ink hover:bg-surface-2 disabled:opacity-40"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setTextScale(140)}
              className={cx(
                'cursor-pointer rounded-[6px] px-[8px] py-[4px] text-[11px] font-bold',
                textScale === 140 ? 'bg-primary text-primary-fg' : 'text-accent',
              )}
            >
              {textScale === 140 ? 'A' : `${textScale}%`}
            </button>
            <button
              type="button"
              onClick={() => stepTextScale(10)}
              disabled={textScale >= 190}
              className="cursor-pointer rounded-[6px] px-[8px] py-[4px] text-[11px] font-bold text-ink hover:bg-surface-2 disabled:opacity-40"
            >
              A+
            </button>
          </div>
          <button
            type="button"
            onClick={() => setClassicMode(!classicMode)}
            className={cx(
              'cursor-pointer whitespace-nowrap rounded-[8px] border px-[8px] py-[4px] text-[11px] font-semibold',
              classicMode ? 'border-gold bg-gold-soft text-gold-ink' : 'border-line bg-surface text-muted',
            )}
          >
            Classic
          </button>
        </div>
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

      {/* Desktop Fixed Sidebar (256px px-locked chrome) */}
      <aside className="no-print chrome-safe hidden w-[256px] shrink-0 border-r border-line bg-surface md:block">
        <div className="sticky top-0 h-dvh overflow-y-auto">{sidebarBody}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print chrome-safe fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-950/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[264px] bg-surface shadow-xl">
            <div className="flex justify-end p-[8px]">
              <button type="button" onClick={() => setMobileOpen(false)} className="cursor-pointer rounded p-[4px] text-muted">
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Two-Tier Zero-Wrap Sticky Header */}
        <header className="no-print chrome-safe sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
          {/* Tier 1: Clean GIGW Display & Accessibility Strip */}
          <div className="chrome-safe-xs hidden border-b border-line/70 bg-surface-2/60 sm:block">
            <div className="mx-auto flex h-[32px] max-w-7xl items-center justify-between gap-[16px] px-[16px] sm:px-[24px]">
              <div className="flex items-center gap-[12px] whitespace-nowrap text-muted">
                <a href="#main" className="font-medium hover:text-ink">
                  Skip to main content
                </a>
                <span className="text-line">|</span>
                <a
                  href="https://www.prewisedigital.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-[4px] font-medium hover:text-ink"
                >
                  Prewise Digital <ExternalLink className="h-[10px] w-[10px]" />
                </a>
              </div>

              <div className="flex shrink-0 items-center gap-[8px] whitespace-nowrap">
                {/* Incremental A- / A / A+ Text Size Switcher (100%..190%, Default A = 140%) */}
                <div
                  role="group"
                  aria-label="Text size controls"
                  className="inline-flex items-center gap-[2px] rounded-[6px] border border-line bg-surface p-[2px]"
                >
                  <button
                    type="button"
                    title={`Decrease text size (${Math.max(100, textScale - 10)}%)`}
                    disabled={textScale <= 100}
                    onClick={() => stepTextScale(-10)}
                    className="cursor-pointer whitespace-nowrap rounded-[4px] px-[6px] py-[2px] font-bold leading-none text-ink transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    title="Default comfortable size (A)"
                    aria-pressed={textScale === 140}
                    onClick={() => setTextScale(140)}
                    className={cx(
                      'cursor-pointer whitespace-nowrap rounded-[4px] px-[6px] py-[2px] font-bold leading-none transition',
                      textScale === 140 ? 'bg-primary text-primary-fg' : 'text-accent hover:bg-surface-2',
                    )}
                  >
                    {textScale === 140 ? 'A' : `A · ${textScale}%`}
                  </button>
                  <button
                    type="button"
                    title={`Increase text size (${Math.min(190, textScale + 10)}%)`}
                    disabled={textScale >= 190}
                    onClick={() => stepTextScale(10)}
                    className="cursor-pointer whitespace-nowrap rounded-[4px] px-[6px] py-[2px] font-bold leading-none text-ink transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    A+
                  </button>
                </div>

                {/* Classic Sandstone & Navy Look Toggle */}
                <button
                  type="button"
                  aria-pressed={classicMode}
                  title="Toggle Classic Sandstone look"
                  onClick={() => setClassicMode(!classicMode)}
                  className={cx(
                    'inline-flex h-[24px] cursor-pointer items-center whitespace-nowrap rounded-[6px] border px-[8px] font-semibold leading-none transition',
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
                  className="inline-flex h-[24px] cursor-pointer items-center gap-[4px] whitespace-nowrap rounded-[6px] border border-line bg-surface px-[8px] font-semibold leading-none text-muted transition hover:bg-surface-2 hover:text-ink"
                >
                  {theme === 'light' ? (
                    <>
                      <Moon className="h-[12px] w-[12px]" /> Dark
                    </>
                  ) : (
                    <>
                      <Sun className="h-[12px] w-[12px] text-gold" /> Light
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Tier 2: Spacious Single-Line Workspace Bar */}
          <div className="mx-auto flex h-[54px] max-w-7xl items-center justify-between gap-[12px] px-[16px] sm:px-[24px]">
            <div className="flex min-w-0 items-center gap-[10px]">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-[32px] w-[32px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] border border-line text-ink hover:bg-surface-2 md:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-[16px] w-[16px]" />
              </button>
              <div className="flex min-w-0 items-center gap-[6px] whitespace-nowrap text-[12px] text-muted">
                <Link href="/" className="font-medium hover:text-ink">
                  Prewise
                </Link>
                <span>/</span>
                <span className="truncate font-semibold text-ink">{crumbLabel}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-[8px]">
              {/* Search Command Trigger */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="inline-flex h-[32px] shrink-0 cursor-pointer items-center gap-[8px] whitespace-nowrap rounded-[8px] border border-line bg-surface-2/60 px-[10px] text-[12px] text-muted transition hover:border-muted/40 hover:text-ink"
              >
                <Search className="h-[14px] w-[14px] shrink-0" />
                <span className="hidden md:inline">Search workspace…</span>
                <kbd className="hidden rounded border border-line bg-surface px-[6px] py-[2px] font-mono text-[10px] font-semibold text-ink sm:inline">
                  ⌘K
                </kbd>
              </button>

              {/* Notification Bell */}
              <div ref={bellRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setBellOpen(!bellOpen)}
                  className="relative inline-flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-[8px] border border-line bg-surface text-muted transition hover:bg-surface-2 hover:text-ink"
                >
                  <Bell className="h-[16px] w-[16px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-[4px] -right-[4px] flex h-[16px] w-[16px] items-center justify-center rounded-full bg-gold text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="modal-in absolute right-0 z-40 mt-[8px] w-[320px] rounded-[12px] border border-line bg-surface p-[12px] shadow-lg">
                    <div className="mb-[8px] flex items-center justify-between border-b border-line pb-[8px]">
                      <span className="text-[12px] font-bold text-ink">Notifications</span>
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
                      <p className="py-[20px] text-center text-[12px] text-muted">All caught up.</p>
                    ) : (
                      <ul className="max-h-[280px] space-y-[4px] overflow-y-auto">
                        {notifications.map((n) => (
                          <li key={n.id}>
                            <Link
                              href={n.href}
                              onClick={() => {
                                setBellOpen(false);
                                if (!n.read) void markNotificationsRead([n.id]);
                              }}
                              className={cx(
                                'block rounded-[8px] border px-[10px] py-[8px] text-[12px] transition hover:bg-surface-2',
                                n.read ? 'border-transparent opacity-70' : 'border-gold/30 bg-gold-soft/40',
                              )}
                            >
                              <div className="font-semibold text-ink">{n.title}</div>
                              <div className="mt-[2px] line-clamp-2 text-muted">{n.body}</div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Active User Switcher */}
              <div className="flex shrink-0 items-center gap-[8px] whitespace-nowrap rounded-[8px] border border-line bg-surface px-[8px] py-[4px]">
                {actor && <Avatar name={actor.name} size="xs" />}
                <select
                  aria-label="Active User"
                  value={actor?.id ?? ''}
                  onChange={(e) => void switchUser(e.target.value)}
                  className="max-w-[140px] cursor-pointer bg-transparent text-[12px] font-semibold text-ink focus:outline-none sm:max-w-none"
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
                  className="hidden h-[32px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-[8px] bg-primary px-[12px] text-[12px] font-semibold text-white transition hover:opacity-90 lg:inline-flex"
                >
                  <FilePlus2 className="h-[14px] w-[14px]" />
                  New Request
                </Link>
              )}
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>

        <footer className="no-print chrome-safe border-t border-line bg-surface/80 py-[12px] text-[12px] text-muted">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-[8px] px-[16px] sm:px-[24px]">
            <a
              href="https://www.prewisedigital.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-[8px] font-medium text-ink hover:text-accent"
            >
              <img
                src="/prewise-logo.jpg"
                alt="Prewise Digital"
                className="h-[20px] w-[20px] rounded-full border border-line bg-white object-cover"
              />
              <span>© 2026 Prewise Digital · Operations &amp; Approval Platform</span>
              <ExternalLink className="h-[12px] w-[12px] text-muted" />
            </a>
            <span className="text-[11px] text-muted">Enterprise Request Governance</span>
          </div>
        </footer>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
