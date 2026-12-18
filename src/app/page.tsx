'use client';

import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Download,
  FileEdit,
  FilePlus2,
  Gauge,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { InteractiveDonutChart, VelocityBarChart } from '@/components/charts';
import { usePortal } from '@/components/portal-context';
import { RequestQuickDrawer } from '@/components/request-drawer';
import { Avatar, DueBadge, formatUsd, PriorityBadge, relativeTime, StatusBadge } from '@/components/status-ui';
import { Alert, Badge, Button, Card, Empty, PageHeader, Spinner, StatCard, Table, Td, Th } from '@/components/ui';
import { CATEGORIES, type AuditEvent, type DashboardMetrics, type WorkflowRequest } from '@/lib/types';

type FeedEvent = AuditEvent & { requestCode: string; requestTitle: string };

export default function DashboardPage() {
  const { actor, dataVersion } = usePortal();
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);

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
        if (!res.ok) throw new Error(json.error?.message ?? 'Failed to load dashboard.');
        if (active) {
          setRequests(json.requests ?? []);
          setMetrics(json.metrics ?? null);
          setErr(null);
        }
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : 'Failed to load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [dataVersion]);

  if (loading && !metrics) return <Spinner label="Loading workspace…" />;
  if (err) return <Alert title="Unable to load dashboard">{err}</Alert>;
  if (!metrics || !actor) return null;

  const isReviewer = actor.role === 'Reviewer';
  const actionQueue = isReviewer
    ? requests.filter((r) => r.status === 'Submitted')
    : requests.filter((r) => r.createdBy === actor.id && (r.status === 'Draft' || r.status === 'Submitted'));

  const recentFeed: FeedEvent[] = requests
    .flatMap((r) => r.events.map((ev) => ({ ...ev, requestCode: r.code, requestTitle: r.title })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  const maxCat = Math.max(1, ...CATEGORIES.map((c) => metrics.byCategory[c]));

  const donutSegments = [
    { label: 'Approved', value: metrics.byStatus.Approved, color: 'var(--ok)' },
    { label: 'Submitted', value: metrics.byStatus.Submitted, color: 'var(--warn)' },
    { label: 'Draft', value: metrics.byStatus.Draft, color: 'var(--primary)' },
    { label: 'Rejected', value: metrics.byStatus.Rejected, color: 'var(--danger)' },
    { label: 'Cancelled', value: metrics.byStatus.Cancelled, color: 'var(--muted)' },
  ];

  // Build daily intake velocity buckets from createdAt dates
  const dayBuckets = new Map<string, { label: string; count: number; costUsd: number }>();
  for (const r of requests) {
    const key = r.createdAt.slice(0, 10);
    const label = key.slice(5);
    const cur = dayBuckets.get(key) ?? { label, count: 0, costUsd: 0 };
    cur.count += 1;
    cur.costUsd += r.estimatedCostUsd ?? 0;
    dayBuckets.set(key, cur);
  }
  const velocityData = Array.from(dayBuckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-7)
    .map(([, v]) => v);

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
            <Link href="/templates">
              <Button variant="secondary" size="sm">
                <Layers className="size-3.5" /> Blueprints
              </Button>
            </Link>
            <a
              href="/api/analytics?format=csv"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition hover:bg-surface-2"
            >
              <Download className="size-3.5" /> Export CSV
            </a>
            {actor.role === 'Creator' && (
              <Link href="/requests/new">
                <Button size="sm">
                  <FilePlus2 className="size-4" /> New Request
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* 4 Precision KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Requests"
          value={metrics.total}
          sub={`${metrics.byStatus.Draft} draft · ${metrics.byStatus.Cancelled} cancelled`}
          tone="accent"
          icon={<FileEdit className="size-4" />}
        />
        <StatCard
          label="Awaiting Review"
          value={metrics.byStatus.Submitted}
          sub={isReviewer ? 'Ready for your decision' : 'In Reviewer queue'}
          tone="gold"
          icon={<Clock className="size-4" />}
        />
        <StatCard
          label="Approval Rate"
          value={metrics.approvalRatePct !== null ? `${metrics.approvalRatePct}%` : '—'}
          sub={`${metrics.byStatus.Approved} approved · ${metrics.byStatus.Rejected} rejected`}
          tone="ok"
          icon={<CheckCircle2 className="size-4" />}
        />
        <StatCard
          label="Avg Turnaround"
          value={metrics.avgTurnaroundHours !== null ? `${metrics.avgTurnaroundHours}h` : '—'}
          sub={`Budget tracked: ${formatUsd(metrics.totalEstimatedCostUsd)}`}
          tone="neutral"
          icon={<Gauge className="size-4" />}
        />
      </div>

      {/* Main Split: Role Queue + Live Activity Stream */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">
                {isReviewer ? 'Pending Review Queue' : 'My Active Requests'}
              </h2>
              <p className="text-xs text-muted">
                Click any item to inspect specifications and execute transitions in the slide-over drawer.
              </p>
            </div>
            <Link href="/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
              Board &amp; List <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {actionQueue.length === 0 ? (
            <Empty title={isReviewer ? 'Review queue is clear' : 'No active drafts or submissions'}>
              {isReviewer
                ? 'Switch to a Creator persona in the top-right to submit a new request.'
                : 'Click "New Request" to create a structured draft or extract one from raw notes.'}
            </Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Request</Th>
                  <Th>Priority</Th>
                  <Th>Status</Th>
                  <Th className="hidden sm:table-cell">Due</Th>
                  <Th className="hidden md:table-cell">Updated</Th>
                </tr>
              </thead>
              <tbody>
                {actionQueue.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setDrawerId(r.id)}
                    className="cursor-pointer transition hover:bg-surface-2/70"
                  >
                    <Td>
                      <div className="font-semibold text-ink">{r.title}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-muted">
                        <span>{r.code}</span>
                        <span>·</span>
                        <span>{r.createdByName}</span>
                      </div>
                    </Td>
                    <Td>
                      <PriorityBadge priority={r.priority} />
                    </Td>
                    <Td>
                      <StatusBadge status={r.status} />
                    </Td>
                    <Td className="hidden sm:table-cell">
                      <DueBadge dueDate={r.dueDate} status={r.status} />
                    </Td>
                    <Td className="hidden text-xs text-muted md:table-cell">{relativeTime(r.updatedAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        {/* Live Transition Activity Stream */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-ink">
              <Activity className="size-4 text-primary" /> Live Activity
            </h2>
            <Link href="/audit" className="text-xs font-semibold text-accent hover:underline">
              Ledger
            </Link>
          </div>
          <ol className="space-y-3">
            {recentFeed.map((ev) => (
              <li key={`${ev.requestId}-${ev.id}`} className="flex items-start gap-2.5 text-xs">
                <Avatar name={ev.actorName} size="xs" />
                <div className="min-w-0 flex-1">
                  <div className="leading-snug text-ink">
                    <span className="font-semibold">{ev.actorName}</span>{' '}
                    <span className="text-muted">{ev.action.toLowerCase()}</span>{' '}
                    <button
                      type="button"
                      onClick={() => setDrawerId(ev.requestId)}
                      className="cursor-pointer font-mono font-semibold text-accent hover:underline"
                    >
                      {ev.requestCode}
                    </button>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
                    <span>{ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}</span>
                    <span>·</span>
                    <span>{relativeTime(ev.at)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {/* Interactive Charts + Category & Governance Snapshot */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Lifecycle Donut</h2>
            <Badge tone="neutral">{metrics.total} total</Badge>
          </div>
          <InteractiveDonutChart
            segments={donutSegments}
            centerValue={metrics.approvalRatePct !== null ? `${metrics.approvalRatePct}%` : '—'}
            centerLabel="Approved"
          />
        </Card>

        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Intake Velocity &amp; Spend</h2>
            <Link href="/analytics" className="text-xs font-semibold text-accent hover:underline">
              Full MIS
            </Link>
          </div>
          <p className="text-xs text-muted">Hover bars to inspect daily request volume and budget scope.</p>
          <VelocityBarChart data={velocityData} />
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-5 text-ok" />
                <h2 className="text-sm font-bold text-ink">Governance &amp; KPIs</h2>
              </div>
              <Badge tone="ok">{metrics.auditIntegrity.totalEvents} events</Badge>
            </div>
            <div className="mt-3 space-y-2">
              {CATEGORIES.slice(0, 4).map((cat) => {
                const count = metrics.byCategory[cat];
                const pct = Math.round((count / maxCat) * 100);
                return (
                  <div key={cat} className="text-xs">
                    <div className="mb-1 flex justify-between">
                      <span className="text-muted">{cat}</span>
                      <span className="font-mono font-semibold text-ink">{count}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
            <Link href="/performance">
              <Button variant="secondary" size="sm">
                <Award className="size-3.5" /> Team KPIs
              </Button>
            </Link>
            <Link href="/workflow">
              <Button variant="secondary" size="sm">
                RBAC Lab
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      <RequestQuickDrawer requestId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
