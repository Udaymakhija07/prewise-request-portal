'use client';

import {
  ArrowRight,
  ChartNoAxesCombined,
  Command,
  FilePlus2,
  GitBranch,
  LayoutDashboard,
  ListChecks,
  Moon,
  RotateCcw,
  ScrollText,
  Search,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { WorkflowRequest } from '@/lib/types';
import { usePortal } from './portal-context';
import { RoleBadge, StatusBadge } from './status-ui';
import { cx } from './ui';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const { users, actor, theme, setTheme, classicMode, setClassicMode, textScale, setTextScale, stepTextScale, switchUser, bumpData, notify } = usePortal();
  const [query, setQuery] = useState('');
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    setTimeout(() => inputRef.current?.focus(), 20);
    fetch('/api/requests', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { requests?: WorkflowRequest[] }) => setRequests(j.requests ?? []))
      .catch(() => undefined);
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: {
      id: string;
      group: string;
      label: string;
      sub?: string;
      badge?: React.ReactNode;
      run: () => void | Promise<void>;
    }[] = [];

    const matchedReqs = requests
      .filter(
        (r) =>
          !q ||
          r.code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.createdByName.toLowerCase().includes(q),
      )
      .slice(0, 5);

    for (const r of matchedReqs) {
      out.push({
        id: `req-${r.id}`,
        group: 'Requests',
        label: r.title,
        sub: `${r.code} · ${r.createdByName}`,
        badge: <StatusBadge status={r.status} />,
        run: () => {
          onClose();
          router.push(`/requests/${r.id}`);
        },
      });
    }

    const nav = [
      { id: 'nav-dash', label: 'Go to Dashboard', href: '/', icon: LayoutDashboard },
      { id: 'nav-mywork', label: 'Open My Workspace (Role Queue & Checklists)', href: '/my-work', icon: LayoutDashboard },
      { id: 'nav-req', label: 'Open All Requests (Table, Batch & Kanban)', href: '/requests', icon: ListChecks },
      { id: 'nav-new', label: 'Create New Request + AI Intake', href: '/requests/new', icon: FilePlus2 },
      { id: 'nav-tpl', label: 'Browse Governance Blueprints & Policies', href: '/templates', icon: GitBranch },
      { id: 'nav-cells', label: 'Open Operational Cells Directory', href: '/cells', icon: LayoutDashboard },
      { id: 'nav-videos', label: 'Watch & Record Cell Briefing Videos', href: '/cells/videos', icon: LayoutDashboard },
      { id: 'nav-cell-ana', label: 'Open Cell Goal & Video Analytics', href: '/cells/analytics', icon: ChartNoAxesCombined },
      { id: 'nav-analytics', label: 'Open MIS Analytics & Print Report', href: '/analytics', icon: ChartNoAxesCombined },
      { id: 'nav-perf', label: 'View Team Performance & KPI Leaderboard', href: '/performance', icon: UserCheck },
      { id: 'nav-hier', label: 'Inspect Org Hierarchy & Escalations', href: '/hierarchy', icon: UserCheck },
      { id: 'nav-workflow', label: 'Open State Machine & RBAC Lab', href: '/workflow', icon: GitBranch },
      { id: 'nav-audit', label: 'Inspect SHA-256 Audit Ledger', href: '/audit', icon: ScrollText },
    ];
    for (const n of nav) {
      if (!q || n.label.toLowerCase().includes(q)) {
        out.push({
          id: n.id,
          group: 'Navigation',
          label: n.label,
          run: () => {
            onClose();
            router.push(n.href);
          },
        });
      }
    }

    for (const u of users) {
      if (u.id === actor?.id) continue;
      const text = `Switch persona to ${u.name} (${u.role})`;
      if (!q || text.toLowerCase().includes(q) || u.role.toLowerCase().includes(q)) {
        out.push({
          id: `usr-${u.id}`,
          group: 'Switch Persona',
          label: `Act as ${u.name}`,
          sub: u.designation,
          badge: <RoleBadge role={u.role} />,
          run: async () => {
            await switchUser(u.id);
            onClose();
          },
        });
      }
    }

    if (!q || 'toggle dark light theme'.includes(q)) {
      out.push({
        id: 'act-theme',
        group: 'Preferences',
        label: theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode',
        badge: theme === 'light' ? <Moon className="size-3.5 text-muted" /> : <Sun className="size-3.5 text-gold" />,
        run: () => {
          setTheme(theme === 'light' ? 'dark' : 'light');
          onClose();
        },
      });
    }

    if (!q || 'classic sandstone look theme'.includes(q)) {
      out.push({
        id: 'act-classic',
        group: 'Preferences',
        label: classicMode ? 'Disable Classic Sandstone Look' : 'Enable Classic Sandstone Look',
        run: () => {
          setClassicMode(!classicMode);
          onClose();
        },
      });
    }

    if (!q || 'font size scale a+ a- larger smaller text zoom'.includes(q)) {
      out.push(
        {
          id: 'act-scale-up',
          group: 'Accessibility',
          label: `Increase Text Size (A+ · next ${Math.min(200, textScale + 10)}%)`,
          run: () => {
            stepTextScale(10);
            onClose();
          },
        },
        {
          id: 'act-scale-reset',
          group: 'Accessibility',
          label: 'Reset Text Size to Default (A · 150%)',
          run: () => {
            setTextScale(150);
            onClose();
          },
        },
        {
          id: 'act-scale-down',
          group: 'Accessibility',
          label: `Decrease Text Size (A- · next ${Math.max(110, textScale - 10)}%)`,
          run: () => {
            stepTextScale(-10);
            onClose();
          },
        },
      );
    }

    if (!q || 'reset demo'.includes(q)) {
      out.push({
        id: 'act-reset',
        group: 'Preferences',
        label: 'Reset Demo Workspace Data',
        badge: <RotateCcw className="size-3.5 text-muted" />,
        run: async () => {
          await fetch('/api/demo/reset', { method: 'POST' });
          bumpData();
          notify('Workspace restored to initial seed state.', 'ok');
          onClose();
        },
      });
    }

    return out;
  }, [actor?.id, bumpData, notify, onClose, query, requests, router, setTheme, switchUser, theme, users]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 px-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="modal-in w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIdx((i) => Math.min(items.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIdx((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter' && items[activeIdx]) {
            e.preventDefault();
            void items[activeIdx].run();
          }
        }}
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Search className="size-4 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, REQ code, title, or persona…"
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          />
          <button type="button" onClick={onClose} className="cursor-pointer rounded p-1 text-muted hover:bg-surface-2">
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">No matching commands or requests.</p>
          ) : (
            <ul className="space-y-0.5">
              {items.map((item, idx) => {
                const showGroup = idx === 0 || items[idx - 1].group !== item.group;
                return (
                  <li key={item.id}>
                    {showGroup && (
                      <div className="px-2.5 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                        {item.group}
                      </div>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => void item.run()}
                      className={cx(
                        'flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition',
                        idx === activeIdx ? 'bg-primary-soft text-primary' : 'text-ink hover:bg-surface-2',
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{item.label}</div>
                        {item.sub && <div className="truncate text-[11px] text-muted">{item.sub}</div>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {item.badge}
                        <ArrowRight className="size-3.5 text-muted" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-surface-2/60 px-4 py-2 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1">
            <Command className="size-3" /> Use ↑↓ to navigate, Enter to select, Esc to close
          </span>
          <span className="inline-flex items-center gap-1">
            <UserCheck className="size-3" /> {actor?.name}
          </span>
        </div>
      </div>
    </div>
  );
}
