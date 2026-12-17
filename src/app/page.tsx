'use client';

import { ArrowRight, CheckCircle2, Clock, DollarSign, FileEdit, FilePlus2, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { formatIso, formatUsd, PriorityBadge, StatusBadge } from '@/components/status-ui';
import { Alert, Badge, Button, Card, Empty, PageHeader, Spinner, StatCard, Table, Td, Th } from '@/components/ui';
import { CATEGORIES, REQUEST_STATUSES, type DashboardMetrics, type WorkflowRequest } from '@/lib/types';

export default function DashboardPage() {
  const { actor, dataVersion } = usePortal();
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch('/api/requests', { cache: 'no-store' });
        const json = (await res.json()) as { requests?: WorkflowRequest[]; metrics?: DashboardMetrics; error?: { message: string } };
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

  if (loading && !metrics) return <Spinner label="Loading workspace overview…" />;
  if (err) return <Alert title="Unable to load dashboard">{err}</Alert>;
  if (!metrics) return null;

  const isReviewer = actor?.role === 'Reviewer';
  const actionQueue = isReviewer
    ? requests.filter((r) => r.status === 'Submitted')
    : requests.filter((r) => r.createdBy === actor?.id && (r.status === 'Draft' || r.status === 'Submitted'));

  const maxCat = Math.max(1, ...CATEGORIES.map((c) => metrics.byCategory[c]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Governance Dashboard"
        description="Real-time request lifecycle overview, role-aware review queue, and tamper-evident audit status."
        actions={
          <>
            <Link href="/workflow">
              <Button variant="secondary" size="sm">
                Test RBAC & Transitions
              </Button>
            </Link>
            {actor?.role === 'Creator' && (
              <Link href="/requests/new">
                <Button size="sm">
                  <FilePlus2 className="size-4" /> Create Request
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Requests"
          value={metrics.total}
          sub={`${metrics.byStatus.Draft} Draft · ${metrics.byStatus.Cancelled} Cancelled`}
          tone="accent"
          icon={<FileEdit className="size-4" />}
        />
        <StatCard
          label="Awaiting Review"
          value={metrics.byStatus.Submitted}
          sub={isReviewer ? 'Ready for your Approve / Reject' : 'Pending Reviewer decision'}
          tone="gold"
          icon={<Clock className="size-4" />}
        />
        <StatCard
          label="Approval Rate"
          value={metrics.approvalRatePct !== null ? `${metrics.approvalRatePct}%` : '—'}
          sub={`${metrics.byStatus.Approved} Approved · ${metrics.byStatus.Rejected} Rejected`}
          tone="ok"
          icon={<CheckCircle2 className="size-4" />}
        />
        <StatCard
          label="Estimated Impact"
          value={formatUsd(metrics.totalEstimatedCostUsd)}
          sub={
            metrics.avgTurnaroundHours !== null
              ? `Avg decision: ${metrics.avgTurnaroundHours}h`
              : 'Across tracked requests'
          }
          tone="neutral"
          icon={<DollarSign className="size-4" />}
        />
      </div>

      {/* Role-aware Action Queue + Visual Distributions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">
                {isReviewer ? 'Pending Review Queue' : 'My Active Requests'}
              </h2>
              <p className="text-xs text-muted">
                {isReviewer
                  ? 'Submitted requests awaiting Reviewer approval or rejection.'
                  : 'Your Drafts and Submitted requests. Click any row to edit, submit, or cancel.'}
              </p>
            </div>
            <Link href="/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
              View all <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {actionQueue.length === 0 ? (
            <Empty title={isReviewer ? 'Review queue is clear' : 'No active drafts or submissions'}>
              {isReviewer
                ? 'Switch to a Creator persona in the header to create and submit a new request.'
                : 'Use "New Request + AI" to draft a structured request from scratch or raw notes.'}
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

        {/* Status & Category Breakdown */}
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 text-base font-bold text-ink">Status Pipeline</h2>
            <div className="space-y-2.5">
              {REQUEST_STATUSES.map((st) => {
                const count = metrics.byStatus[st];
                const pct = metrics.total ? Math.round((count / metrics.total) * 100) : 0;
                return (
                  <div key={st} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <StatusBadge status={st} />
                      <span className="font-semibold text-ink">
                        {count} <span className="font-normal text-muted">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-bold text-ink">By Category</h2>
            <div className="space-y-2">
              {CATEGORIES.map((cat) => {
                const count = metrics.byCategory[cat];
                const pct = Math.round((count / maxCat) * 100);
                return (
                  <div key={cat} className="text-xs">
                    <div className="mb-0.5 flex justify-between">
                      <span className="text-muted">{cat}</span>
                      <span className="font-semibold text-ink">{count}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="border-ok/30 bg-ok-soft/40">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-ok" />
              <div className="text-xs">
                <div className="font-bold text-ok">
                  Audit Chain {metrics.auditIntegrity.valid ? 'Verified' : 'Tamper Alert'}
                </div>
                <p className="mt-0.5 text-muted">
                  {metrics.auditIntegrity.totalEvents} immutable transition events verified with SHA-256 hash chaining.
                </p>
                <Link href="/audit" className="mt-1.5 inline-flex items-center gap-1 font-semibold text-accent hover:underline">
                  Inspect Audit Ledger <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Quick Feature Callout */}
      <Card className="border-dashed border-gold bg-gold-soft/30">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-gold" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-ink">Structured LLM Request Extraction</span>
                <Badge tone="gold">Zod Validated</Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Paste messy emails, Slack threads, or incident notes to extract clean Title, Category, Priority, Cost, Action Items, and Tags automatically.
              </p>
            </div>
          </div>
          <Link href="/requests/new">
            <Button size="sm" variant="secondary">
              Try AI Extractor <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
