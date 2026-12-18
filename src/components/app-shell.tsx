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
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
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
  const [collapsed, setCollapsed] = useState(false);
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
      } else if (e.key === '[' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) {
        setCollapsed((v) => !v);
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

  const renderLink = (item: NavItem, isRail: boolean) => {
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
        title={isRail ? item.label : undefined}
        aria-current={active ? 'page' : undefined}
        className={cx(
          'flex items-center rounded-[7px] text-[14.5px] leading-[20px] transition',
          isRail ? 'justify-center p-[10px]' : 'gap-[11px] px-[10px] py-[8px]',
          active
            ? 'border border-line bg-surface font-semibold text-ink'
            : 'border border-transparent font-medium text-muted hover:bg-surface/65 hover:text-ink',
        )}
      >
        <Icon className={cx('h-[18px] w-[18px] shrink-0', active ? 'text-[#ca8a04]' : 'text-muted')} />
        {!isRail && (
          <>
            <span className="min-w-0 flex-1 whitespace-nowrap">{item.label}</span>
            {item.href === '/requests' && !!pendingBadge && (
              <span className="shrink-0 rounded-[5px] border border-line bg-surface-2 px-[6px] py-[2px] font-mono text-[11px] font-semibold leading-none text-ink tabular-nums">
                {pendingBadge}
              </span>
            )}
            {item.href === '/my-work' && !!pendingBadge && (
              <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-accent" aria-hidden />
            )}
          </>
        )}
      </Link>
    );
  };

  const renderSidebar = (isRail: boolean) => (
    <div className={cx('flex h-full flex-col justify-between', isRail ? 'p-[12px]' : 'p-[16px]')}>
      <div className="space-y-[20px]">
        {/* Circular Prewise Digital Brand */}
        <div className={cx('border-b border-line pb-[14px]', isRail ? 'flex justify-center' : 'space-y-[6px]')}>
          <Link href="/" className={cx('flex items-center', isRail ? 'justify-center' : 'gap-[12px]')}>
            <img
              src="/prewise-logo.jpg"
              alt="Prewise Digital logo"
              className={cx(
                'shrink-0 rounded-full border border-line bg-white object-cover',
                isRail ? 'h-[38px] w-[38px]' : 'h-[54px] w-[54px]',
              )}
            />
            {!isRail && (
              <div className="min-w-0">
                <div className="text-[16px] font-semibold tracking-tight leading-[20px] text-ink">Prewise Digital</div>
                <div className="mt-[2px] text-[12.5px] leading-[16px] text-muted">Operations Platform</div>
              </div>
            )}
          </Link>
          {!isRail && (
            <a
              href="https://www.prewisedigital.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-[4px] pl-[66px] text-[12px] font-medium leading-none text-muted hover:text-accent"
            >
              prewisedigital.com <ExternalLink className="h-[10px] w-[10px]" />
            </a>
          )}
        </div>

        {/* Clean Nav Groups */}
        <div className="space-y-[18px]">
          {[
            { title: 'Workspace', items: WORKSPACE_NAV.filter((i) => !i.creatorOnly || actor?.role === 'Creator') },
            { title: 'Cells & Video', items: CELLS_NAV },
            { title: 'Intelligence', items: INTELLIGENCE_NAV },
            { title: 'Governance', items: GOVERNANCE_NAV },
          ].map((grp) => (
            <div key={grp.title}>
              {!isRail && (
                <div className="px-[10px] pb-[5px] text-[11px] font-semibold uppercase tracking-wider text-muted/80">
                  {grp.title}
                </div>
              )}
              <div className="space-y-[2px]">{grp.items.map((item) => renderLink(item, isRail))}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Quiet Bottom Audit Line with clean spacing from corner */}
      {!isRail && (
        <div className="mb-[42px] border-t border-line pt-[12px]">
          <div className="flex items-center justify-between gap-[8px] whitespace-nowrap px-[6px] text-[12px] text-muted">
            <span className="inline-flex items-center gap-[6px]">
              <ShieldCheck className="h-[15px] w-[15px] shrink-0 text-ok" />
              {metrics?.auditIntegrity.valid ? 'Ledger Verified' : 'Integrity Check'}
            </span>
            <span className="font-mono text-[11px]">{metrics?.total ?? 0} records</span>
          </div>
        </div>
      )}
    </div>
  );

  const crumbLabel = BREADCRUMB_MAP[pathname] ?? 'Request Detail';

  return (
    <div className="flex min-h-dvh bg-bg text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-primary-fg"
      >
        Skip to main content
      </a>

      {/* Quiet Collapsible Left Rail (Linear / Vercel style) */}
      <aside
        className={cx(
          'no-print chrome-safe hidden shrink-0 border-r border-line bg-surface-2 transition-[width] duration-200 md:block',
          collapsed ? 'w-[68px]' : 'w-[288px]',
        )}
      >
        <div className="sticky top-0 h-dvh overflow-y-auto">{renderSidebar(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print chrome-safe fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[292px] border-r border-line bg-surface-2">
            <div className="flex justify-end p-[10px]">
              <button type="button" onClick={() => setMobileOpen(false)} className="cursor-pointer rounded p-[4px] text-muted">
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>
            {renderSidebar(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Full-Width Single-Row 80px Topbar */}
        <header className="no-print chrome-safe sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
          <div className="flex h-[80px] w-full items-center justify-between gap-[12px] px-[20px] sm:px-[28px]">
            <div className="flex min-w-0 items-center gap-[10px]">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-line text-ink hover:bg-surface-2 md:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-[17px] w-[17px]" />
              </button>
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                title="Toggle sidebar ([)"
                aria-label="Toggle sidebar"
                className="hidden h-[32px] w-[32px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-muted transition hover:bg-surface-2 hover:text-ink md:inline-flex"
              >
                {collapsed ? <PanelLeftOpen className="h-[17px] w-[17px]" /> : <PanelLeftClose className="h-[17px] w-[17px]" />}
              </button>
              <div className="flex min-w-0 items-center gap-[8px] whitespace-nowrap text-[14px]">
                <Link href="/" className="font-medium text-muted hover:text-ink">
                  Prewise Digital
                </Link>
                <span className="text-line">/</span>
                <span className="truncate font-semibold text-ink">{crumbLabel}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-[8px]">
              {/* Search Command Trigger */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="inline-flex h-[34px] shrink-0 cursor-pointer items-center gap-[8px] whitespace-nowrap rounded-[7px] border border-line bg-surface-2/70 px-[11px] text-[13px] text-muted transition hover:border-muted/50 hover:text-ink"
              >
                <Search className="h-[14px] w-[14px] shrink-0" />
                <span className="hidden lg:inline">Search</span>
                <kbd className="hidden rounded border border-line bg-surface px-[6px] py-[1px] font-mono text-[11px] font-medium text-ink sm:inline">
                  ⌘K
                </kbd>
              </button>

              {/* Compact A- / A / A+ Text Size Control */}
              <div
                role="group"
                aria-label="Text size controls"
                className="hidden items-center rounded-[7px] border border-line bg-surface-2/60 p-[2px] sm:inline-flex"
              >
                <button
                  type="button"
                  title={`Decrease text size (${Math.max(100, textScale - 10)}%)`}
                  disabled={textScale <= 100}
                  onClick={() => stepTextScale(-10)}
                  className="cursor-pointer whitespace-nowrap rounded-[5px] px-[6px] py-[4px] text-[12px] font-semibold leading-none text-muted transition hover:bg-surface hover:text-ink disabled:opacity-40"
                >
                  A-
                </button>
                <button
                  type="button"
                  title="Default readable size (A = 140%)"
                  aria-pressed={textScale === 140}
                  onClick={() => setTextScale(140)}
                  className={cx(
                    'cursor-pointer whitespace-nowrap rounded-[5px] px-[6px] py-[4px] text-[12px] font-semibold leading-none transition',
                    textScale === 140 ? 'bg-surface text-ink shadow-2xs' : 'text-accent hover:bg-surface',
                  )}
                >
                  {textScale === 140 ? 'A' : `${textScale}%`}
                </button>
                <button
                  type="button"
                  title={`Increase text size (${Math.min(200, textScale + 10)}%)`}
                  disabled={textScale >= 200}
                  onClick={() => stepTextScale(10)}
                  className="cursor-pointer whitespace-nowrap rounded-[5px] px-[6px] py-[4px] text-[12px] font-semibold leading-none text-muted transition hover:bg-surface hover:text-ink disabled:opacity-40"
                >
                  A+
                </button>
              </div>

              {/* Dark/Light Toggle */}
              <button
                type="button"
                aria-label="Toggle color theme"
                title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-line bg-surface text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {theme === 'light' ? <Moon className="h-[15px] w-[15px]" /> : <Sun className="h-[15px] w-[15px] text-amber-400" />}
              </button>

              {/* Notification Bell */}
              <div ref={bellRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setBellOpen(!bellOpen)}
                  className="relative inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-[7px] border border-line bg-surface text-muted transition hover:bg-surface-2 hover:text-ink"
                >
                  <Bell className="h-[15px] w-[15px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-[4px] -right-[4px] flex h-[16px] w-[16px] items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="modal-in absolute right-0 z-40 mt-[8px] w-[330px] rounded-[10px] border border-line bg-surface p-[12px] shadow-lg">
                    <div className="mb-[8px] flex items-center justify-between border-b border-line pb-[8px]">
                      <span className="text-[13px] font-semibold text-ink">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markNotificationsRead(notifications.filter((n) => !n.read).map((n) => n.id))}
                          className="cursor-pointer text-[12px] font-medium text-accent hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="py-[18px] text-center text-[12.5px] text-muted">All caught up.</p>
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
                                'block rounded-[7px] border px-[10px] py-[8px] text-[12.5px] transition hover:bg-surface-2',
                                n.read ? 'border-transparent opacity-70' : 'border-accent/25 bg-accent-soft/50',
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
              <div className="flex h-[68px] shrink-0 items-center gap-[10px] whitespace-nowrap rounded-full border border-line bg-surface py-[4px] pr-[16px] pl-[5px]">
                {actor && <Avatar name={actor.name} size="xs" />}
                <select
                  aria-label="Active User"
                  value={actor?.id ?? ''}
                  onChange={(e) => void switchUser(e.target.value)}
                  className="max-w-[140px] cursor-pointer bg-transparent text-[13px] font-medium text-ink focus:outline-none sm:max-w-none"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id} className="bg-surface text-ink">
                      {u.name}
                    </option>
                  ))}
                </select>
                {actor && <RoleBadge role={actor.role} />}
              </div>

              {actor?.role === 'Creator' && (
                <Link
                  href="/requests/new"
                  className="hidden h-[36px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-full bg-[#eab308] px-[16px] text-[13px] font-semibold text-[#09090b] transition hover:bg-[#facc15] lg:inline-flex"
                >
                  <FilePlus2 className="h-[14px] w-[14px]" />
                  New Request
                </Link>
              )}
            </div>
          </div>
        </header>

        <main id="main" className="w-full flex-1 px-5 py-6 sm:px-7">
          {children}
        </main>

        <footer className="no-print chrome-safe border-t border-line bg-surface py-[12px] text-[12.5px] text-muted">
          <div className="flex w-full flex-wrap items-center justify-between gap-[10px] px-[20px] sm:px-[28px]">
            <a
              href="https://www.prewisedigital.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-[8px] font-medium text-muted hover:text-ink"
            >
              <img
                src="/prewise-logo.jpg"
                alt="Prewise Digital"
                className="h-[20px] w-[20px] rounded-full border border-line bg-white object-cover"
              />
              <span>© 2026 Prewise Digital</span>
              <ExternalLink className="h-[11px] w-[11px]" />
            </a>
            <span className="text-[12px] text-muted">Press ⌘K for command palette · [ to toggle sidebar</span>
          </div>
        </footer>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
