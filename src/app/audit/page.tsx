'use client';

import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { formatIso, RoleBadge } from '@/components/status-ui';
import { Alert, Badge, Card, Empty, PageHeader, Spinner, Table, Td, Th } from '@/components/ui';
import type { AuditEvent, DashboardMetrics, WorkflowRequest } from '@/lib/types';

type FlattenedEvent = AuditEvent & { requestCode: string; requestTitle: string };

export default function AuditTrailPage() {
  const { dataVersion } = usePortal();
  const [events, setEvents] = useState<FlattenedEvent[]>([]);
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
        if (!res.ok) throw new Error(json.error?.message ?? 'Failed to load audit log.');
        const flat: FlattenedEvent[] = [];
        for (const r of json.requests ?? []) {
          for (const ev of r.events) {
            flat.push({ ...ev, requestCode: r.code, requestTitle: r.title });
          }
        }
        flat.sort((a, b) => b.at.localeCompare(a.at));
        if (active) {
          setEvents(flat);
          setMetrics(json.metrics ?? null);
          setErr(null);
        }
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : 'Unable to load audit log.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [dataVersion]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit & Compliance Ledger"
        description="Immutable, SHA-256 hash-chained log of every request creation, draft edit, submission, approval, rejection, and cancellation."
      />

      {metrics && (
        <Card className={metrics.auditIntegrity.valid ? 'border-ok/40 bg-ok-soft/30' : 'border-danger bg-danger-soft/40'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-5 text-ok" />
              <div>
                <div className="text-sm font-bold text-ink">
                  Integrity Status: {metrics.auditIntegrity.valid ? 'All Hash Chains Verified' : 'Chain Verification Failed'}
                </div>
                <div className="text-xs text-muted">
                  Every event computes SHA-256 over sequence number, action, transition, actor, timestamp, and previous event hash.
                </div>
              </div>
            </div>
            <Badge tone={metrics.auditIntegrity.valid ? 'ok' : 'danger'}>
              {metrics.auditIntegrity.totalEvents} Verified Events
            </Badge>
          </div>
        </Card>
      )}

      {loading ? (
        <Spinner />
      ) : err ? (
        <Alert>{err}</Alert>
      ) : events.length === 0 ? (
        <Empty>No audit events recorded yet.</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Time</Th>
              <Th>Request</Th>
              <Th>Action & Transition</Th>
              <Th>Actor</Th>
              <Th className="hidden lg:table-cell">Remarks</Th>
              <Th className="hidden xl:table-cell">SHA-256 Digest</Th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev) => (
              <tr key={`${ev.requestId}-${ev.id}`} className="hover:bg-surface-2">
                <Td className="whitespace-nowrap text-xs text-muted">{formatIso(ev.at)}</Td>
                <Td>
                  <Link href={`/requests/${ev.requestId}`} className="font-semibold text-accent hover:underline">
                    {ev.requestCode}
                  </Link>
                  <div className="max-w-xs truncate text-xs text-muted">{ev.requestTitle}</div>
                </Td>
                <Td className="text-xs">
                  <div className="font-bold text-ink">{ev.action}</div>
                  <div className="text-muted">
                    {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : `→ ${ev.toStatus}`}
                  </div>
                </Td>
                <Td className="text-xs">
                  <div className="font-medium text-ink">{ev.actorName}</div>
                  <div className="mt-0.5">
                    <RoleBadge role={ev.actorRole} />
                  </div>
                </Td>
                <Td className="hidden max-w-xs text-xs text-muted lg:table-cell">{ev.remarks ?? '—'}</Td>
                <Td className="hidden max-w-[180px] truncate font-mono text-[11px] text-muted xl:table-cell" title={ev.hash}>
                  {ev.hash}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
