'use client';

import { BadgeCheck, Download, Printer } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { formatIso, formatUsd, StatusBadge } from '@/components/status-ui';
import { Alert, Badge, Button, Card, PageHeader, Spinner, StatCard, Table, Td, Th } from '@/components/ui';
import { PRIORITIES, REQUEST_STATUSES, type DashboardMetrics, type MisSnapshot, type RequestStatus, type WorkflowRequest } from '@/lib/types';

interface CreatorStat {
  userId: string;
  name: string;
  department: string;
  total: number;
  approved: number;
  submitted: number;
  draft: number;
}
interface ReviewerStat {
  userId: string;
  name: string;
  department: string;
  decided: number;
  approved: number;
  rejected: number;
}

const STATUS_COLORS: Record<RequestStatus, string> = {
  Draft: '#6b7280',
  Submitted: '#e8810c',
  Approved: '#1b7a3d',
  Rejected: '#b3261e',
  Cancelled: '#9ca3af',
};

export default function AnalyticsPage() {
  const { dataVersion, notify } = usePortal();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [byCreator, setByCreator] = useState<CreatorStat[]>([]);
  const [byReviewer, setByReviewer] = useState<ReviewerStat[]>([]);
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [snapshots, setSnapshots] = useState<MisSnapshot[]>([]);
  const [activeReport, setActiveReport] = useState<MisSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [issuing, setIssuing] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics', { cache: 'no-store' });
      const json = (await res.json()) as {
        metrics?: DashboardMetrics;
        byCreator?: CreatorStat[];
        byReviewer?: ReviewerStat[];
        requests?: WorkflowRequest[];
        snapshots?: MisSnapshot[];
        error?: { message: string };
      };
      if (!res.ok || !json.metrics) throw new Error(json.error?.message ?? 'Failed to load analytics.');
      setMetrics(json.metrics);
      setByCreator(json.byCreator ?? []);
      setByReviewer(json.byReviewer ?? []);
      setRequests(json.requests ?? []);
      setSnapshots(json.snapshots ?? []);
      if (!activeReport && json.snapshots?.length) setActiveReport(json.snapshots[0]);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  async function handleIssueAndPrint() {
    setIssuing(true);
    try {
      const res = await fetch('/api/analytics', { method: 'POST' });
      const json = (await res.json()) as { snapshot?: MisSnapshot; error?: { message: string } };
      if (!res.ok || !json.snapshot) throw new Error(json.error?.message ?? 'Failed to issue MIS report.');
      setActiveReport(json.snapshot);
      setSnapshots((prev) => [json.snapshot!, ...prev]);
      notify(`Issued verifiable report ${json.snapshot.refNo} (${json.snapshot.verificationCode}).`, 'ok');
      setTimeout(() => window.print(), 250);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to issue report.', 'danger');
    } finally {
      setIssuing(false);
    }
  }

  if (loading && !metrics) return <Spinner label="Computing MIS analytics…" />;
  if (err) return <Alert>{err}</Alert>;
  if (!metrics) return null;

  // Build SVG Donut segments
  const radius = 54;
  const circ = 2 * Math.PI * radius;
  let offset = 0;
  const segments = REQUEST_STATUSES.map((st) => {
    const val = metrics.byStatus[st];
    const len = metrics.total ? (val / metrics.total) * circ : 0;
    const seg = { status: st, val, len, offset, color: STATUS_COLORS[st] };
    offset += len;
    return seg;
  });

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="MIS Analytics & Governance Reports"
          description="Live workflow metrics, creator & reviewer throughput, CSV export, and cryptographically verifiable A4 MIS snapshots."
          actions={
            <>
              <a
                href="/api/analytics?format=csv"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-2 sm:text-sm"
              >
                <Download className="size-4" /> Export CSV
              </a>
              <Button size="sm" loading={issuing} onClick={() => void handleIssueAndPrint()}>
                <Printer className="size-4" /> Issue & Print Verifiable Report
              </Button>
            </>
          }
        />
      </div>

      {/* Top KPI Row */}
      <div className="no-print grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Requests" value={metrics.total} sub="Across all 5 workflow states" tone="accent" />
        <StatCard
          label="Approval Rate"
          value={metrics.approvalRatePct !== null ? `${metrics.approvalRatePct}%` : '—'}
          sub={`${metrics.byStatus.Approved} approved · ${metrics.byStatus.Rejected} rejected`}
          tone="ok"
        />
        <StatCard
          label="Avg Turnaround"
          value={metrics.avgTurnaroundHours !== null ? `${metrics.avgTurnaroundHours}h` : '—'}
          sub="Submission to decision"
          tone="gold"
        />
        <StatCard
          label="Tracked Budget"
          value={formatUsd(metrics.totalEstimatedCostUsd)}
          sub={`${metrics.auditIntegrity.totalEvents} SHA-256 events`}
          tone="neutral"
        />
      </div>

      {/* SVG Donut + Priority Bars */}
      <div className="no-print grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">Status Distribution</h2>
          <div className="flex flex-wrap items-center gap-6">
            <svg width="144" height="144" viewBox="0 0 144 144" className="shrink-0">
              <circle cx="72" cy="72" r={radius} fill="none" stroke="var(--surface-2)" strokeWidth="20" />
              {segments.map((s) =>
                s.len > 0 ? (
                  <circle
                    key={s.status}
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="20"
                    strokeDasharray={`${s.len} ${circ - s.len}`}
                    strokeDashoffset={-s.offset}
                    transform="rotate(-90 72 72)"
                  />
                ) : null,
              )}
              <text x="72" y="70" textAnchor="middle" className="fill-ink text-xl font-bold">
                {metrics.total}
              </text>
              <text x="72" y="86" textAnchor="middle" className="fill-muted text-[10px] font-semibold">
                TOTAL
              </text>
            </svg>
            <div className="flex-1 space-y-2 text-xs">
              {REQUEST_STATUSES.map((st) => (
                <div key={st} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="size-3 rounded-sm" style={{ backgroundColor: STATUS_COLORS[st] }} />
                    <StatusBadge status={st} />
                  </div>
                  <span className="font-bold text-ink">{metrics.byStatus[st]}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">Priority Mix</h2>
          <div className="space-y-3">
            {PRIORITIES.map((p) => {
              const count = metrics.byPriority[p];
              const pct = metrics.total ? Math.round((count / metrics.total) * 100) : 0;
              return (
                <div key={p} className="text-xs">
                  <div className="mb-1 flex justify-between">
                    <span className="font-semibold text-ink">{p}</span>
                    <span className="text-muted">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          p === 'Critical' ? 'var(--danger)' : p === 'High' ? 'var(--gold)' : p === 'Medium' ? 'var(--accent)' : 'var(--muted)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Creator & Reviewer Throughput Tables */}
      <div className="no-print grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-base font-bold text-ink">Creator Throughput</h2>
          <Table>
            <thead>
              <tr>
                <Th>Creator</Th>
                <Th>Total</Th>
                <Th>Approved</Th>
                <Th>Pending</Th>
              </tr>
            </thead>
            <tbody>
              {byCreator.map((c) => (
                <tr key={c.userId}>
                  <Td>
                    <div className="font-semibold text-ink">{c.name}</div>
                    <div className="text-xs text-muted">{c.department}</div>
                  </Td>
                  <Td className="font-bold">{c.total}</Td>
                  <Td className="text-ok font-semibold">{c.approved}</Td>
                  <Td className="text-gold-ink font-semibold">{c.submitted}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-bold text-ink">Reviewer Decisions</h2>
          <Table>
            <thead>
              <tr>
                <Th>Reviewer</Th>
                <Th>Decided</Th>
                <Th>Approved</Th>
                <Th>Rejected</Th>
              </tr>
            </thead>
            <tbody>
              {byReviewer.map((r) => (
                <tr key={r.userId}>
                  <Td>
                    <div className="font-semibold text-ink">{r.name}</div>
                    <div className="text-xs text-muted">{r.department}</div>
                  </Td>
                  <Td className="font-bold">{r.decided}</Td>
                  <Td className="text-ok font-semibold">{r.approved}</Td>
                  <Td className="text-danger font-semibold">{r.rejected}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>

      {/* Printable Verifiable A4 Governance Sheet (inspired by BBRD MIS Print Report) */}
      <Card className="print-sheet border-2 border-primary/40">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-gold pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-primary">Prewise Flow · Formal Governance MIS</div>
            <h2 className="mt-1 text-xl font-bold text-ink">Request & Approval Executive Summary</h2>
            <p className="text-xs text-muted">
              {activeReport
                ? `Ref: ${activeReport.refNo} · Issued by ${activeReport.issuedByName} (${activeReport.issuedByRole}) on ${formatIso(activeReport.issuedAt)}`
                : 'Click "Issue & Print Verifiable Report" above to generate a signed verification code.'}
            </p>
          </div>
          {activeReport && (
            <div className="rounded border border-ok/40 bg-ok-soft/40 px-3 py-2 text-right text-xs">
              <div className="font-bold text-ok">Verification Code</div>
              <div className="font-mono text-sm font-bold text-ink">{activeReport.verificationCode}</div>
              <Link href={`/verify?code=${activeReport.verificationCode}`} className="no-print text-[11px] font-semibold text-accent hover:underline">
                Verify publicly →
              </Link>
            </div>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface-2">
                <th className="px-3 py-2 font-bold">S.No</th>
                <th className="px-3 py-2 font-bold">Code</th>
                <th className="px-3 py-2 font-bold">Title</th>
                <th className="px-3 py-2 font-bold">Category</th>
                <th className="px-3 py-2 font-bold">Status</th>
                <th className="px-3 py-2 font-bold">Creator</th>
                <th className="px-3 py-2 font-bold">Reviewer</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r, i) => (
                <tr key={r.id} className="border-b border-line/60">
                  <td className="px-3 py-2">{i + 1}</td>
                  <td className="px-3 py-2 font-mono">{r.code}</td>
                  <td className="px-3 py-2 font-medium">{r.title}</td>
                  <td className="px-3 py-2">{r.category}</td>
                  <td className="px-3 py-2 font-semibold">{r.status}</td>
                  <td className="px-3 py-2">{r.createdByName}</td>
                  <td className="px-3 py-2">{r.reviewedByName ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {snapshots.length > 0 && (
          <div className="no-print mt-4 border-t border-line pt-3">
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Recently Issued Snapshots</div>
            <div className="flex flex-wrap gap-2">
              {snapshots.slice(0, 5).map((s) => (
                <Link
                  key={s.id}
                  href={`/verify?code=${s.verificationCode}`}
                  className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink hover:border-primary"
                >
                  <BadgeCheck className="size-3.5 text-ok" />
                  <span className="font-mono">{s.verificationCode}</span>
                  <Badge tone="neutral">{s.refNo}</Badge>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
