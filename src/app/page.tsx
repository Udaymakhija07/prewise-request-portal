'use client';

import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clapperboard,
  Clock3,
  Download,
  FilePlus2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { confettiBurst } from '@/components/celebrate';
import { usePortal } from '@/components/portal-context';
import { RequestQuickDrawer } from '@/components/request-drawer';
import { Avatar, DueBadge, formatUsd, PriorityBadge, relativeTime, StatusBadge } from '@/components/status-ui';
import { Alert, Button, cx, Empty, Spinner, Table, Td, Th } from '@/components/ui';
import { CATEGORIES, type AuditEvent, type DashboardMetrics, type WorkflowRequest } from '@/lib/types';

type FeedEvent = AuditEvent & { requestCode: string; requestTitle: string };
type WorkbenchTab = 'queue' | 'all' | 'urgent' | 'overdue';

export default function DashboardPage() {
  const { actor, users, switchUser, notify, bumpData, dataVersion } = usePortal();
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [tab, setTab] = useState<WorkbenchTab>('queue');
  const [approvingId, setApprovingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch('/api/requests', { cache: 'no-store' });
        const json = (await res.json()) as {
          requests?: WorkflowRequest[];
          metrics?: DashboardMetrics;
          error?: { message: string };
        };
        if (!res.ok) throw new Error(json.error?.message ?? 'Failed to load workspace.');
        if (active) {
          setRequests(json.requests ?? []);
          setMetrics(json.metrics ?? null);
          setErr(null);
        }
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : 'Failed to load workspace.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [dataVersion]);

  async function quickApprove(req: WorkflowRequest) {
    setApprovingId(req.id);
    try {
      const res = await fetch(`/api/requests/${req.id}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus: 'Approved', remarks: 'Approved from Executive Workbench.' }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) throw new Error(json.error?.message ?? 'Approval failed.');
      confettiBurst();
      notify(`${req.code} approved cleanly.`, 'ok');
      bumpData();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Approval blocked.', 'danger');
    } finally {
      setApprovingId(null);
    }
  }

  const isReviewer = actor?.role === 'Reviewer';

  const overdueRequests = useMemo(() => {
    const now = Date.now();
    return requests.filter(
      (r) => r.dueDate && r.status !== 'Approved' && r.status !== 'Cancelled' && Date.parse(`${r.dueDate}T23:59:59Z`) < now,
    );
  }, [requests]);

  const queueRequests = useMemo(() => {
    if (!actor) return [];
    return isReviewer
      ? requests.filter((r) => r.status === 'Submitted')
      : requests.filter((r) => r.createdBy === actor.id && (r.status === 'Draft' || r.status === 'Submitted' || r.status === 'Rejected'));
  }, [actor, isReviewer, requests]);

  const tableRows = useMemo(() => {
    if (tab === 'queue') return queueRequests;
    if (tab === 'urgent') return requests.filter((r) => r.priority === 'Critical' || r.priority === 'High');
    if (tab === 'overdue') return overdueRequests;
    return requests.slice(0, 8);
  }, [overdueRequests, queueRequests, requests, tab]);

  if (loading && !metrics) return <Spinner label="Loading workspace…" />;
  if (err) return <Alert title="Unable to load workspace">{err}</Alert>;
  if (!metrics || !actor) return null;

  const recentFeed: FeedEvent[] = requests
    .flatMap((r) => r.events.map((ev) => ({ ...ev, requestCode: r.code, requestTitle: r.title })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  const maxCat = Math.max(1, ...CATEGORIES.map((c) => metrics.byCategory[c]));
  const urgentPendingCount = requests.filter(
    (r) => r.status === 'Submitted' && (r.priority === 'Critical' || r.priority === 'High'),
  ).length;

  return (
    <div className="space-y-6">
      {/* Editorial Obsidian & Gold Split Hero Banner (full-bleed edge-to-edge) */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-[#0d0d10] text-white">
        <div className="grid items-center gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:px-10 lg:py-9">
          {/* Left Copy Column */}
          <div className="space-y-4 lg:col-span-7 xl:col-span-8">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 py-1 pr-3.5 pl-1.5 text-xs font-medium tracking-wide text-zinc-300">
              <Avatar name={actor.name} size="xs" />
              <span>
                {actor.name} · {actor.designation} ({actor.department})
              </span>
            </div>

            <h1 className="font-editorial text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl xl:text-[2.3rem]">
              Structured Request Intake &amp; Approval Governance
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">
              Convert unstructured notes into validated operational requests, enforce Creator/Reviewer lifecycle approvals, track SLA performance, and verify every transition on a tamper-evident SHA-256 ledger.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {actor.role === 'Creator' ? (
                <Link
                  href="/requests/new"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#eab308] px-5 text-xs font-bold text-[#09090b] transition hover:bg-[#facc15]"
                >
                  <FilePlus2 className="size-4" />
                  Create Request
                </Link>
              ) : (
                <Link
                  href="/my-work"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#eab308] px-5 text-xs font-bold text-[#09090b] transition hover:bg-[#facc15]"
                >
                  Review Queue ({metrics.byStatus.Submitted})
                </Link>
              )}

              <Link
                href="/my-work"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/30 bg-transparent px-5 text-xs font-semibold text-white transition hover:border-white/60 hover:bg-white/10"
              >
                My Workspace
              </Link>

              <a
                href="/api/analytics?format=csv"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/20 px-4 text-xs font-medium text-zinc-300 transition hover:text-white"
              >
                <Download className="size-3.5" /> Export CSV
              </a>
            </div>

            {/* Interactive Team & Signatories Portrait Strip */}
            {users.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">Team</span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {users.map((u) => {
                    const isActive = actor.id === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => void switchUser(u.id)}
                        title={`Switch to ${u.name} (${u.role})`}
                        className={cx(
                          'flex cursor-pointer items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-left transition',
                          isActive
                            ? 'border-[#eab308] bg-white/10 text-white'
                            : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/30 hover:text-white',
                        )}
                      >
                        <Avatar name={u.name} size="xs" />
                        <div className="leading-tight">
                          <div className="text-[11px] font-semibold">{u.name.split(' ')[0]}</div>
                          <div className="text-[10px] text-zinc-400">{u.role}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Signature Gold-Circle Telemetry Emblem (aspect-square prevents oval squish) */}
          <div className="relative flex items-center justify-center lg:col-span-5 xl:col-span-4">
            <div className="relative flex aspect-square h-[220px] w-[220px] shrink-0 items-center justify-center sm:h-[248px] sm:w-[248px]">
              {/* Signature Warm Gold Circular Backdrop */}
              <div className="absolute inset-0 rounded-full bg-[#eab308]/90" />
              {/* Monochrome Architectural Telemetry Overlay Card */}
              <div className="relative z-10 w-[94%] rounded-xl border border-zinc-700/80 bg-[#141417]/95 p-4 text-white shadow-xl backdrop-blur">
                <div className="flex items-center justify-between border-b border-white/10 pb-2 text-[11px] font-medium text-zinc-400">
                  <span>LIVE GOVERNANCE PULSE</span>
                  <span className="font-mono text-[#eab308]">{metrics.total} TOTAL</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">Approval Yield</div>
                    <div className="mt-0.5 font-mono text-2xl font-bold text-white">
                      {metrics.approvalRatePct !== null ? `${metrics.approvalRatePct}%` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">Median SLA</div>
                    <div className="mt-0.5 font-mono text-2xl font-bold text-[#eab308]">
                      {metrics.avgTurnaroundHours !== null ? `${metrics.avgTurnaroundHours}h` : '—'}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-zinc-300">
                  <span>Scope: {formatUsd(metrics.totalEstimatedCostUsd)}</span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <ShieldCheck className="size-3.5" /> {metrics.auditIntegrity.totalEvents} sealed
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Crisp 3-Column Feature / KPI Strip (directly below Hero, ZOE layout) */}
      <section className="grid gap-4 rounded-xl border border-line bg-surface p-2 sm:grid-cols-3 sm:divide-x sm:divide-line">
        <div className="flex flex-col items-center px-5 py-4 text-center">
          <div className="mb-2.5 flex size-10 items-center justify-center rounded-full bg-gold-soft text-[#a16207]">
            <Clock3 className="size-5" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-ink">
            {isReviewer ? metrics.byStatus.Submitted : queueRequests.length}
          </div>
          <h2 className="mt-1 text-sm font-semibold text-ink">
            {isReviewer ? 'Requests Awaiting Decision' : 'Active Pipeline Items'}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {urgentPendingCount} high/critical priority · {overdueRequests.length} overdue SLA
          </p>
        </div>

        <div className="flex flex-col items-center px-5 py-4 text-center">
          <div className="mb-2.5 flex size-10 items-center justify-center rounded-full bg-gold-soft text-[#a16207]">
            <TrendingUp className="size-5" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-ink">
            {formatUsd(metrics.totalEstimatedCostUsd)}
          </div>
          <h2 className="mt-1 text-sm font-semibold text-ink">Managed Scope &amp; Throughput</h2>
          <p className="mt-1 text-xs text-muted">
            {metrics.byStatus.Approved} approved · {metrics.byStatus.Draft} active drafts
          </p>
        </div>

        <div className="flex flex-col items-center px-5 py-4 text-center">
          <div className="mb-2.5 flex size-10 items-center justify-center rounded-full bg-gold-soft text-[#a16207]">
            <ShieldCheck className="size-5" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-ink">
            {metrics.auditIntegrity.valid ? '100% Verified' : 'Alert'}
          </div>
          <h2 className="mt-1 text-sm font-semibold text-ink">Cryptographic Audit Integrity</h2>
          <p className="mt-1 text-xs text-muted">
            {metrics.auditIntegrity.totalEvents} tamper-evident SHA-256 chain events
          </p>
        </div>
      </section>

      {/* Primary Actionable Ledger Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-full border border-line bg-surface-2 p-1">
            {(
              [
                { id: 'queue', label: isReviewer ? `Review Queue (${queueRequests.length})` : `My Active (${queueRequests.length})` },
                { id: 'all', label: `All Recent (${Math.min(8, requests.length)})` },
                { id: 'urgent', label: `High & Critical` },
                { id: 'overdue', label: `Overdue SLA (${overdueRequests.length})` },
              ] as { id: WorkbenchTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cx(
                  'cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition',
                  tab === t.id ? 'bg-[#0a0a0c] text-white dark:bg-[#eab308] dark:text-[#09090b]' : 'text-muted hover:text-ink',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link href="/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-accent">
            Full Table &amp; Kanban <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {tableRows.length === 0 ? (
          <Empty title="No matching requests in this view">Switch tabs or create a new request to populate this queue.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Request</Th>
                <Th className="hidden lg:table-cell">Category</Th>
                <Th>Priority</Th>
                <Th>Status</Th>
                <Th className="hidden md:table-cell">Checklist</Th>
                <Th className="hidden sm:table-cell">SLA / Cost</Th>
                <Th className="text-right">Action</Th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => {
                const chkDone = r.checklist.filter((c) => c.done).length;
                const chkTotal = r.checklist.length;
                const canInlineApprove = isReviewer && r.status === 'Submitted';
                return (
                  <tr
                    key={r.id}
                    onClick={() => setDrawerId(r.id)}
                    className="cursor-pointer transition hover:bg-surface-2/70"
                  >
                    <Td>
                      <div className="font-semibold text-ink">{r.title}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
                        <span className="whitespace-nowrap">{r.code}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap font-sans">
                          <Avatar name={r.createdByName} size="xs" />
                          {r.createdByName}
                        </span>
                      </div>
                    </Td>
                    <Td className="hidden text-xs text-muted lg:table-cell">{r.category}</Td>
                    <Td>
                      <PriorityBadge priority={r.priority} />
                    </Td>
                    <Td>
                      <StatusBadge status={r.status} />
                    </Td>
                    <Td className="hidden md:table-cell">
                      {chkTotal > 0 ? (
                        <div className="flex items-center gap-2 text-xs">
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-2">
                            <div
                              className="h-full rounded-full bg-[#eab308]"
                              style={{ width: `${Math.round((chkDone / chkTotal) * 100)}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-muted">
                            {chkDone}/{chkTotal}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </Td>
                    <Td className="hidden sm:table-cell">
                      <div className="flex flex-col gap-1">
                        <DueBadge dueDate={r.dueDate} status={r.status} />
                        <span className="font-mono text-[11px] text-muted">{formatUsd(r.estimatedCostUsd)}</span>
                      </div>
                    </Td>
                    <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        {canInlineApprove && (
                          <Button
                            size="sm"
                            variant="gold"
                            loading={approvingId === r.id}
                            onClick={() => void quickApprove(r)}
                          >
                            <CheckCircle2 className="size-3.5" /> Approve
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" onClick={() => setDrawerId(r.id)}>
                          Inspect
                        </Button>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </section>

      {/* Bottom Split: Live Event Stream + Category Distribution */}
      <section className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-[#ca8a04]" />
              <h2 className="text-sm font-semibold text-ink">Transition Event Stream</h2>
            </div>
            <Link href="/audit" className="text-xs font-medium text-muted hover:text-ink">
              Full Audit Ledger →
            </Link>
          </div>
          <ol className="divide-y divide-line">
            {recentFeed.map((ev) => (
              <li key={`${ev.requestId}-${ev.id}`} className="flex items-center justify-between gap-3 py-2.5 text-xs first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={ev.actorName} size="xs" />
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-ink">{ev.actorName}</span>{' '}
                    <span className="text-muted">{ev.action.toLowerCase()}</span>{' '}
                    <button
                      type="button"
                      onClick={() => setDrawerId(ev.requestId)}
                      className="cursor-pointer font-mono font-semibold text-accent hover:underline"
                    >
                      {ev.requestCode}
                    </button>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-muted">
                  <span className="hidden sm:inline">{ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}</span>
                  <span>{relativeTime(ev.at)}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5 lg:col-span-2">
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-sm font-semibold text-ink">Category Allocation</h2>
              <Link href="/analytics" className="text-xs font-medium text-muted hover:text-ink">
                MIS Report →
              </Link>
            </div>
            <div className="space-y-3">
              {CATEGORIES.map((cat) => {
                const count = metrics.byCategory[cat];
                const pct = Math.round((count / maxCat) * 100);
                return (
                  <div key={cat} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted">{cat}</span>
                      <span className="font-mono font-semibold text-ink">{count}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-[#eab308] transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            <Link href="/cells/videos">
              <Button variant="gold" size="sm">
                <Clapperboard className="size-3.5" /> Cell Briefings
              </Button>
            </Link>
            <Link href="/performance">
              <Button variant="secondary" size="sm">
                Team KPIs
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <RequestQuickDrawer requestId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
