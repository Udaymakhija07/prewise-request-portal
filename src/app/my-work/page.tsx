'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  CopyPlus,
  FilePlus2,
  Inbox,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { RequestQuickDrawer } from '@/components/request-drawer';
import { Avatar, DueBadge, formatUsd, PriorityBadge, relativeTime, StatusBadge } from '@/components/status-ui';
import { Badge, Button, Card, Empty, PageHeader, Spinner, StatCard } from '@/components/ui';
import type { WorkflowRequest } from '@/lib/types';

type Tab = 'action' | 'mine' | 'checklists';

const PRIORITY_RANK = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export default function MyWorkPage() {
  const router = useRouter();
  const { actor, notify, bumpData, dataVersion } = usePortal();
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('action');
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/requests', { cache: 'no-store' });
      const json = (await res.json()) as { requests?: WorkflowRequest[] };
      setRequests(json.requests ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  async function handleClone(id: string) {
    setCloningId(id);
    try {
      const res = await fetch(`/api/requests/${id}/clone`, { method: 'POST' });
      const json = (await res.json()) as { request?: WorkflowRequest; error?: { message: string } };
      if (!res.ok || !json.request) throw new Error(json.error?.message ?? 'Clone failed.');
      notify(`Cloned as ${json.request.code} (Draft) for revision.`, 'ok');
      bumpData();
      router.push(`/requests/${json.request.id}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Unable to clone request.', 'danger');
    } finally {
      setCloningId(null);
    }
  }

  const isReviewer = actor?.role === 'Reviewer';

  const actionQueue = useMemo(() => {
    if (!actor) return [];
    const list = isReviewer
      ? requests.filter((r) => r.status === 'Submitted')
      : requests.filter((r) => r.createdBy === actor.id && (r.status === 'Draft' || r.status === 'Rejected'));
    return [...list].sort((a, b) => {
      const pa = PRIORITY_RANK[a.priority];
      const pb = PRIORITY_RANK[b.priority];
      if (pa !== pb) return pa - pb;
      return (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31');
    });
  }, [actor, isReviewer, requests]);

  const myHistory = useMemo(() => {
    if (!actor) return [];
    return isReviewer
      ? requests.filter((r) => r.reviewedBy === actor.id || r.comments.some((c) => c.authorId === actor.id))
      : requests.filter((r) => r.createdBy === actor.id);
  }, [actor, isReviewer, requests]);

  const openChecklistEntries = useMemo(() => {
    const scope = isReviewer ? requests.filter((r) => r.status === 'Submitted') : requests.filter((r) => r.createdBy === actor?.id);
    return scope.flatMap((r) =>
      r.checklist.map((item) => ({
        request: r,
        item,
      })),
    );
  }, [actor?.id, isReviewer, requests]);

  const overdueCount = actionQueue.filter((r) => r.dueDate && Date.parse(`${r.dueDate}T23:59:59Z`) < Date.now()).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`My Workspace · ${actor?.name ?? 'User'}`}
        description={
          isReviewer
            ? 'Prioritized sign-off queue ordered by urgency, SLA countdown, and checklist readiness.'
            : 'Manage your active drafts, rework rejected items via 1-click clone, and verify checklist gates.'
        }
        actions={
          <>
            <Link href="/templates">
              <Button variant="secondary" size="sm">
                <Sparkles className="size-3.5" />
                Use Blueprint
              </Button>
            </Link>
            {actor?.role === 'Creator' && (
              <Link href="/requests/new">
                <Button size="sm">
                  <FilePlus2 className="size-3.5" />
                  New Request
                </Button>
              </Link>
            )}
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={isReviewer ? 'Awaiting My Review' : 'Actionable Drafts & Rework'}
          value={actionQueue.length}
          sub={isReviewer ? 'Sorted by Critical / SLA' : 'Drafts & Rejected revisions'}
          tone="gold"
          icon={<Inbox className="size-4" />}
        />
        <StatCard
          label="Overdue SLA Watch"
          value={overdueCount}
          sub="Past target due date"
          tone={overdueCount > 0 ? 'danger' : 'ok'}
          icon={<AlertTriangle className="size-4" />}
        />
        <StatCard
          label={isReviewer ? 'Decided By Me' : 'Total Raised By Me'}
          value={myHistory.length}
          sub={actor?.department ?? 'Department'}
          tone="accent"
          icon={<ShieldCheck className="size-4" />}
        />
        <StatCard
          label="Checklist Readiness"
          value={
            openChecklistEntries.length
              ? `${Math.round((openChecklistEntries.filter((e) => e.item.done).length / openChecklistEntries.length) * 100)}%`
              : '100%'
          }
          sub={`${openChecklistEntries.filter((e) => e.item.done).length}/${openChecklistEntries.length} checks verified`}
          tone="ok"
          icon={<CheckSquare className="size-4" />}
        />
      </section>

      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {(
          [
            { id: 'action', label: isReviewer ? `Approval Queue (${actionQueue.length})` : `Needs Attention (${actionQueue.length})` },
            { id: 'mine', label: isReviewer ? `My Decisions (${myHistory.length})` : `All My Requests (${myHistory.length})` },
            { id: 'checklists', label: `Verification Checklists (${openChecklistEntries.length})` },
          ] as { id: Tab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === t.id ? 'bg-primary text-primary-fg shadow-xs' : 'bg-surface-2 text-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Spinner label="Loading workspace queue…" />
      ) : tab === 'checklists' ? (
        <Card>
          {openChecklistEntries.length === 0 ? (
            <Empty title="No active checklist items">Checklist controls appear here for pending or draft requests.</Empty>
          ) : (
            <div className="divide-y divide-line">
              {openChecklistEntries.map(({ request, item }) => (
                <div key={`${request.id}-${item.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${
                        item.done ? 'border-ok bg-ok text-white' : 'border-line bg-surface'
                      }`}
                    >
                      {item.done && <CheckCircle2 className="size-3" />}
                    </span>
                    <div>
                      <p className={`text-sm font-medium ${item.done ? 'line-through text-muted' : 'text-ink'}`}>{item.label}</p>
                      <p className="text-xs text-muted">
                        <span className="font-mono">{request.code}</span> · {request.title}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={request.status} />
                    <Button size="sm" variant="ghost" onClick={() => setDrawerId(request.id)}>
                      Inspect
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {(tab === 'action' ? actionQueue : myHistory).length === 0 ? (
            <Empty title={tab === 'action' ? 'Queue is completely clear' : 'No matching requests yet'}>
              {tab === 'action'
                ? 'All urgent submissions and drafts for your persona have been handled.'
                : 'Create a new request or review an item to build your operational log.'}
            </Empty>
          ) : (
            (tab === 'action' ? actionQueue : myHistory).map((r) => {
              const chkDone = r.checklist.filter((c) => c.done).length;
              const chkPct = r.checklist.length > 0 ? Math.round((chkDone / r.checklist.length) * 100) : 100;
              return (
                <Card key={r.id} className="p-4 transition hover:border-primary/40 sm:p-5">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-accent">{r.code}</span>
                        <StatusBadge status={r.status} />
                        <PriorityBadge priority={r.priority} />
                        <Badge tone="neutral">{r.category}</Badge>
                        {r.extractedMeta?.riskLevel && (
                          <Badge tone={r.extractedMeta.riskLevel === 'High' ? 'danger' : r.extractedMeta.riskLevel === 'Medium' ? 'warn' : 'ok'}>
                            {r.extractedMeta.riskLevel} Risk
                          </Badge>
                        )}
                        <DueBadge dueDate={r.dueDate} status={r.status} />
                      </div>
                      <Link href={`/requests/${r.id}`} className="block text-base font-semibold text-ink hover:text-accent">
                        {r.title}
                      </Link>
                      <p className="line-clamp-2 text-xs text-muted">{r.description}</p>
                      <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar name={r.createdByName} size="sm" />
                          {r.createdByName}
                        </span>
                        <span className="font-medium tabular-nums text-ink">{formatUsd(r.estimatedCostUsd)}</span>
                        <span>
                          Checklist: <strong className="text-ink">{chkDone}/{r.checklist.length}</strong> ({chkPct}%)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="size-3.5" />
                          {r.comments.length}
                        </span>
                        <span>Updated {relativeTime(r.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {!isReviewer && (r.status === 'Rejected' || r.status === 'Approved' || r.status === 'Cancelled') && (
                        <Button size="sm" variant="secondary" disabled={cloningId === r.id} onClick={() => handleClone(r.id)}>
                          <CopyPlus className="size-3.5" />
                          {cloningId === r.id ? 'Cloning…' : 'Clone to Draft'}
                        </Button>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => setDrawerId(r.id)}>
                        Quick Review
                      </Button>
                      <Link href={`/requests/${r.id}`}>
                        <Button size="sm">
                          Open
                          <ArrowRight className="size-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      <RequestQuickDrawer requestId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
