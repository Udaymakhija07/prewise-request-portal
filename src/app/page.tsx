'use client';

import {
  ArrowRight,
  ChartNoAxesCombined,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  Gauge,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { formatIso, formatUsd, PriorityBadge, RoleBadge, StatusBadge } from '@/components/status-ui';
import { Alert, Badge, Button, Card, cx, Empty, PageHeader, Spinner, Table, Td, Th } from '@/components/ui';
import { CATEGORIES, REQUEST_STATUSES, type DashboardMetrics, type WorkflowRequest } from '@/lib/types';

export default function DashboardPage() {
  const { actor, classicMode, dataVersion } = usePortal();
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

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

  if (loading && !metrics) return <Spinner label="Loading governance dashboard…" />;
  if (err) return <Alert title="Unable to load dashboard">{err}</Alert>;
  if (!metrics || !actor) return null;

  const isReviewer = actor.role === 'Reviewer';
  const myDrafts = requests.filter((r) => r.createdBy === actor.id && r.status === 'Draft');
  const mySubmitted = requests.filter((r) => r.createdBy === actor.id && r.status === 'Submitted');
  const actionQueue = isReviewer
    ? requests.filter((r) => r.status === 'Submitted')
    : requests.filter((r) => r.createdBy === actor.id && (r.status === 'Draft' || r.status === 'Submitted'));

  const maxCat = Math.max(1, ...CATEGORIES.map((c) => metrics.byCategory[c]));

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Welcome, ${actor.name}`}
        description={`${actor.designation} · ${actor.department}`}
        actions={
          <>
            <Link href="/analytics">
              <Button variant="secondary" size="sm">
                <ChartNoAxesCombined className="size-4" /> MIS Analytics
              </Button>
            </Link>
            {actor.role === 'Creator' && (
              <Link href="/requests/new">
                <Button size="sm">
                  <FilePlus2 className="size-4" /> Raise Request
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* Governance Banner (inspired by BBRD OccasionBanner) */}
      {!classicMode && !bannerDismissed && (
        <div className="occasion-banner flex items-start justify-between gap-3 rounded-lg border border-gold/40 bg-gold-soft/50 px-4 py-3 text-sm">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-gold" />
            <div>
              <span className="font-bold text-ink">Q4 Governance & Controlled Workflow Active</span>
              <p className="mt-0.5 text-xs text-muted">
                All transitions are backend-enforced via a centralized state machine, Zod schemas, and SHA-256 hash chaining. Switch personas in the header to test Creator vs Reviewer permissions.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss banner"
            onClick={() => setBannerDismissed(true)}
            className="cursor-pointer rounded p-1 text-muted hover:bg-surface"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* BBRD-style 3-column Top Overview Grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Card 1: Approval Governance Metric */}
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
              <Gauge className="size-4" /> Approval Throughput
            </h2>
            <Link href="/analytics" className="text-xs font-semibold text-accent hover:underline">
              MIS View
            </Link>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-bold tabular-nums text-primary">
              {metrics.approvalRatePct !== null ? `${metrics.approvalRatePct}%` : '—'}
            </span>
            <Badge tone={metrics.approvalRatePct && metrics.approvalRatePct >= 50 ? 'ok' : 'gold'}>
              {metrics.byStatus.Approved} Approved / {metrics.byStatus.Approved + metrics.byStatus.Rejected} Decided
            </Badge>
          </div>
          <p className="mt-3 text-xs text-muted">
            {metrics.avgTurnaroundHours !== null
              ? `Average Reviewer turnaround time: ${metrics.avgTurnaroundHours} hours`
              : 'No decided requests yet'}
          </p>
          <div className="mt-2 border-t border-line pt-2 text-xs text-muted">
            Estimated tracked value: <strong className="text-ink">{formatUsd(metrics.totalEstimatedCostUsd)}</strong>
          </div>
        </Card>

        {/* Card 2: Role Action Summary */}
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
              <ClipboardList className="size-4" /> {isReviewer ? 'Review Readiness' : 'My Submission Readiness'}
            </h2>
            <Link href="/requests" className="text-xs font-semibold text-accent hover:underline">
              Open List
            </Link>
          </div>
          {isReviewer ? (
            <div className="space-y-2">
              <div className="text-3xl font-bold tabular-nums text-gold-ink">{metrics.byStatus.Submitted}</div>
              <p className="text-xs text-muted">
                {metrics.byStatus.Submitted === 0
                  ? 'All submitted requests have been reviewed.'
                  : 'Submitted request(s) waiting for Reviewer Approve or Reject decision.'}
              </p>
              <Link href="/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                Review queue <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-baseline gap-4">
                <div>
                  <div className="text-3xl font-bold tabular-nums text-primary">{myDrafts.length}</div>
                  <div className="text-xs text-muted">Drafts</div>
                </div>
                <div>
                  <div className="text-3xl font-bold tabular-nums text-gold-ink">{mySubmitted.length}</div>
                  <div className="text-xs text-muted">Submitted</div>
                </div>
              </div>
              <p className="text-xs text-muted">Use AI Intake to draft requests quickly from emails or notes.</p>
            </div>
          )}
        </Card>

        {/* Card 3: Persona Profile (BBRD Profile Card style) */}
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
              <UserCheck className="size-4" /> Active Profile
            </h2>
            <RoleBadge role={actor.role} />
          </div>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">User ID</dt>
              <dd className="font-mono font-semibold text-ink">{actor.id}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Email</dt>
              <dd className="truncate text-ink">{actor.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Department</dt>
              <dd className="text-right text-ink">{actor.department}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-line pt-2">
              <dt className="text-muted">Audit Integrity</dt>
              <dd className="inline-flex items-center gap-1 font-semibold text-ok">
                <CheckCircle2 className="size-3.5" />
                {metrics.auditIntegrity.valid ? 'Verified' : 'Alert'}
              </dd>
            </div>
          </dl>
        </Card>

        {/* Full-width "Waiting on you / Lifecycle Breakdown" Stat Tiles (BBRD style) */}
        <Card className="lg:col-span-3">
          <h2 className="mb-3 text-sm font-bold text-primary">Workflow Status Overview</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {REQUEST_STATUSES.map((st) => {
              const val = metrics.byStatus[st];
              const toneStyle =
                st === 'Submitted' && val > 0
                  ? 'border-gold/50 bg-gold-soft/40'
                  : st === 'Approved'
                    ? 'border-ok/30 bg-ok-soft/30'
                    : st === 'Rejected' && val > 0
                      ? 'border-danger/30 bg-danger-soft/30'
                      : 'border-line bg-surface-2/60';
              return (
                <Link key={st} href="/requests" className={cx('rounded-lg border p-3 transition hover:border-primary', toneStyle)}>
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={st} />
                    <ArrowRight className="size-3.5 text-muted" />
                  </div>
                  <div className="mt-2 text-2xl font-bold tabular-nums text-ink">{val}</div>
                  <div className="text-[11px] text-muted">
                    {metrics.total ? `${Math.round((val / metrics.total) * 100)}% of total` : '0%'}
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Action Queue + Category Breakdown */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">
                {isReviewer ? 'Pending Review Queue' : 'My Active Requests'}
              </h2>
              <p className="text-xs text-muted">
                {isReviewer
                  ? 'Submitted requests awaiting Reviewer Approve / Reject decision.'
                  : 'Your Draft and Submitted requests. Click any row to edit, manage checklist, submit, or cancel.'}
              </p>
            </div>
            <Link href="/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
              All Requests <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {actionQueue.length === 0 ? (
            <Empty title={isReviewer ? 'Review queue is clear' : 'No active drafts or submissions'}>
              {isReviewer
                ? 'Switch to a Creator persona in the header to raise and submit a new request.'
                : 'Use "Raise Request" to draft a request manually or with the AI extractor.'}
            </Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Request</Th>
                  <Th>Priority</Th>
                  <Th>Status</Th>
                  <Th className="hidden sm:table-cell">Updated</Th>
                </tr>
              </thead>
              <tbody>
                {actionQueue.slice(0, 6).map((r) => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <Td>
                      <Link href={`/requests/${r.id}`} className="block font-semibold text-ink hover:text-accent hover:underline">
                        {r.title}
                      </Link>
                      <span className="font-mono text-xs text-muted">
                        {r.code} · {r.createdByName}
                      </span>
                    </Td>
                    <Td>
                      <PriorityBadge priority={r.priority} />
                    </Td>
                    <Td>
                      <StatusBadge status={r.status} />
                    </Td>
                    <Td className="hidden text-xs text-muted sm:table-cell">{formatIso(r.updatedAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 text-base font-bold text-ink">Distribution by Category</h2>
            <div className="space-y-2.5">
              {CATEGORIES.map((cat) => {
                const count = metrics.byCategory[cat];
                const pct = Math.round((count / maxCat) * 100);
                return (
                  <div key={cat} className="text-xs">
                    <div className="mb-1 flex justify-between">
                      <span className="text-muted">{cat}</span>
                      <span className="font-semibold text-ink">{count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="border-ok/30 bg-ok-soft/30">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-ok" />
              <div className="text-xs">
                <div className="font-bold text-ok">
                  Tamper-Evident Audit Chain {metrics.auditIntegrity.valid ? 'Verified' : 'Alert'}
                </div>
                <p className="mt-1 text-muted">
                  {metrics.auditIntegrity.totalEvents} SHA-256 chained events recorded across all requests.
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <Link href="/audit" className="font-semibold text-accent hover:underline">
                    Audit Ledger →
                  </Link>
                  <Link href="/workflow" className="font-semibold text-accent hover:underline">
                    RBAC Lab →
                  </Link>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
