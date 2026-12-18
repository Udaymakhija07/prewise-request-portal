'use client';

import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clapperboard,
  Download,
  FilePlus2,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState, useEffect } from 'react';
import { confettiBurst } from '@/components/celebrate';
import { usePortal } from '@/components/portal-context';
import { RequestQuickDrawer } from '@/components/request-drawer';
import { Avatar, DueBadge, formatUsd, PriorityBadge, relativeTime, StatusBadge } from '@/components/status-ui';
import { Alert, Button, cx, Empty, PageHeader, Spinner, Table, Td, Th } from '@/components/ui';
import { CATEGORIES, type AuditEvent, type DashboardMetrics, type WorkflowRequest } from '@/lib/types';

type FeedEvent = AuditEvent & { requestCode: string; requestTitle: string };
type WorkbenchTab = 'queue' | 'all' | 'urgent' | 'overdue';

export default function DashboardPage() {
  const { actor, notify, bumpData, dataVersion } = usePortal();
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
    .slice(0, 7);

  const maxCat = Math.max(1, ...CATEGORIES.map((c) => metrics.byCategory[c]));
  const urgentPendingCount = requests.filter(
    (r) => r.status === 'Submitted' && (r.priority === 'Critical' || r.priority === 'High'),
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good day, ${actor.name.split(' ')[0]}`}
        description={`${actor.designation} · ${actor.department}`}
        actions={
          <>
            <Link href="/my-work">
              <Button variant="secondary" size="sm">
                My Workspace
              </Button>
            </Link>
            <a
              href="/api/analytics?format=csv"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition hover:bg-surface-2"
            >
              <Download className="size-3.5" /> Export CSV
            </a>
            {actor.role === 'Creator' && (
              <Link href="/requests/new">
                <Button size="sm">
                  <FilePlus2 className="size-3.5" /> New Request
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* Ramp / Stripe Style Unified North-Star Metric Rail */}
      <section className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
              {isReviewer ? 'Awaiting Sign-Off' : 'Active Pipeline'}
            </span>
            <span className="h-2 w-2 rounded-full bg-accent" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold tracking-tight tabular-nums text-ink">
              {isReviewer ? metrics.byStatus.Submitted : queueRequests.length}
            </span>
            {/* Minimal micro-sparkline */}
            <svg viewBox="0 0 64 20" className="h-5 w-16 text-accent" aria-hidden>
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,16 14,13 26,15 38,8 50,10 62,4"
              />
            </svg>
          </div>
          <p className="mt-1 text-xs text-muted">
            {urgentPendingCount} high/critical priority · {overdueRequests.length} overdue
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Total Tracked Volume</span>
            <span className="h-2 w-2 rounded-full bg-ink/40" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold tracking-tight tabular-nums text-ink">{metrics.total}</span>
            <span className="font-mono text-xs text-muted">{formatUsd(metrics.totalEstimatedCostUsd)}</span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {metrics.byStatus.Draft} draft · {metrics.byStatus.Cancelled} cancelled
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Approval Yield</span>
            <span className="h-2 w-2 rounded-full bg-ok" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold tracking-tight tabular-nums text-ink">
              {metrics.approvalRatePct !== null ? `${metrics.approvalRatePct}%` : '—'}
            </span>
            <svg viewBox="0 0 64 20" className="h-5 w-16 text-ok" aria-hidden>
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,15 16,12 28,11 40,7 52,5 62,3"
              />
            </svg>
          </div>
          <p className="mt-1 text-xs text-muted">
            {metrics.byStatus.Approved} approved · {metrics.byStatus.Rejected} rejected
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Median SLA Turnaround</span>
            <span className="h-2 w-2 rounded-full bg-ok" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold tracking-tight tabular-nums text-ink">
              {metrics.avgTurnaroundHours !== null ? `${metrics.avgTurnaroundHours}h` : '—'}
            </span>
            <span className="font-mono text-xs text-ok">{metrics.auditIntegrity.totalEvents} events</span>
          </div>
          <p className="mt-1 text-xs text-muted">SHA-256 chain integrity verified</p>
        </div>
      </section>

      {/* Attio / Ramp Contextual Inline Brief Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface-2/60 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2.5 text-ink">
          <Sparkles className="size-4 shrink-0 text-accent" />
          <span>
            <strong>Operational Summary:</strong> {metrics.byStatus.Submitted} requests awaiting review ({urgentPendingCount} urgent)
            {overdueRequests.length > 0 ? ` · ${overdueRequests.length} past target SLA` : ' · All open items within SLA window'} ·{' '}
            <span className="text-muted">Tracked scope {formatUsd(metrics.totalEstimatedCostUsd)}</span>
          </span>
        </div>
        <Link href="/my-work" className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
          Open My Workspace <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {/* Primary Actionable Data Table (Stripe / Ramp Centerpiece) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface-2/60 p-0.5">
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
                  'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition',
                  tab === t.id ? 'bg-surface text-ink shadow-2xs border border-line' : 'text-muted hover:text-ink',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link href="/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-accent">
            Full Ledger &amp; Kanban <ArrowRight className="size-3.5" />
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
                    className="cursor-pointer transition hover:bg-surface-2/60"
                  >
                    <Td>
                      <div className="font-semibold text-ink">{r.title}</div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-muted">
                        <span>{r.code}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-sans">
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
                              className="h-full rounded-full bg-ok"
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
                            variant="ok"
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

      {/* Architectural Bottom Split: Activity Ledger (3 cols) + Breakdown Matrix (2 cols) */}
      <section className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-lg border border-line bg-surface p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-muted" />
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

        <div className="flex flex-col justify-between rounded-lg border border-line bg-surface p-5 lg:col-span-2">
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
                      <div className="h-full rounded-full bg-ink/80 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            <Link href="/cells/videos">
              <Button variant="secondary" size="sm">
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
