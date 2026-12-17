'use client';

import { ArrowUpRight, Ban, CheckCircle2, Send, ShieldCheck, X, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { WorkflowRequest } from '@/lib/types';
import { getAvailableTransitions, type TargetTransitionStatus } from '@/lib/workflow';
import { confettiBurst } from './celebrate';
import { usePortal } from './portal-context';
import { Avatar, DueBadge, formatUsd, PriorityBadge, relativeTime, RoleBadge, StatusBadge, WorkflowStepper } from './status-ui';
import { Alert, Badge, Button, Textarea } from './ui';

interface DrawerProps {
  requestId: string | null;
  onClose: () => void;
}

export function RequestQuickDrawer({ requestId, onClose }: DrawerProps) {
  const { actor, notify, bumpData, dataVersion } = usePortal();
  const [request, setRequest] = useState<WorkflowRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [acting, setActing] = useState<TargetTransitionStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!requestId) return;
    let active = true;
    setLoading(true);
    setErr(null);
    fetch(`/api/requests/${requestId}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { request?: WorkflowRequest }) => {
        if (active) setRequest(j.request ?? null);
      })
      .catch(() => {
        if (active) setErr('Failed to load request.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestId, dataVersion]);

  if (!requestId) return null;

  const transitions =
    request && actor ? getAvailableTransitions(request.status, actor.id, actor.role, request.createdBy) : [];

  async function runTransition(targetStatus: TargetTransitionStatus, x?: number, y?: number) {
    if (!request) return;
    setErr(null);
    setActing(targetStatus);
    try {
      const res = await fetch(`/api/requests/${request.id}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus, remarks: remarks.trim() || undefined }),
      });
      const json = (await res.json()) as { request?: WorkflowRequest; error?: { message: string } };
      if (!res.ok || !json.request) throw new Error(json.error?.message ?? 'Action rejected.');
      setRequest(json.request);
      setRemarks('');
      if (targetStatus === 'Approved' || targetStatus === 'Submitted') confettiBurst(x, y);
      notify(`${json.request.code} transitioned to ${targetStatus}.`, 'ok');
      bumpData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Transition failed.');
    } finally {
      setActing(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/35 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick inspect request"
    >
      <div
        className="drawer-in flex h-full w-full max-w-lg flex-col border-l border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-muted">{request?.code ?? 'Loading…'}</span>
            {request && <StatusBadge status={request.status} />}
          </div>
          <div className="flex items-center gap-2">
            {request && (
              <Link
                href={`/requests/${request.id}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-accent hover:bg-accent-soft"
              >
                Full View <ArrowUpRight className="size-3.5" />
              </Link>
            )}
            <button type="button" onClick={onClose} className="cursor-pointer rounded p-1 text-muted hover:bg-surface-2">
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading && !request ? (
            <p className="py-12 text-center text-xs text-muted">Loading request…</p>
          ) : !request ? (
            <Alert>{err ?? 'Request not found.'}</Alert>
          ) : (
            <>
              <div>
                <h2 className="text-lg font-bold leading-snug text-ink">{request.title}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <PriorityBadge priority={request.priority} />
                  <Badge tone="neutral">{request.category}</Badge>
                  <DueBadge dueDate={request.dueDate} status={request.status} />
                </div>
              </div>

              <WorkflowStepper status={request.status} />

              {err && <Alert title="Guardrail Blocked">{err}</Alert>}

              <div className="rounded-lg border border-line bg-surface-2/50 p-3.5 text-xs">
                <div className="mb-1.5 font-semibold text-muted">Specification</div>
                <p className="whitespace-pre-line leading-relaxed text-ink">{request.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg border border-line p-3.5 text-xs">
                <div>
                  <div className="text-muted">Creator</div>
                  <div className="mt-1 flex items-center gap-1.5 font-semibold text-ink">
                    <Avatar name={request.createdByName} size="xs" />
                    {request.createdByName}
                  </div>
                </div>
                <div>
                  <div className="text-muted">Estimated Cost</div>
                  <div className="mt-1 font-semibold text-ink">{formatUsd(request.estimatedCostUsd)}</div>
                </div>
                <div>
                  <div className="text-muted">Updated</div>
                  <div className="mt-1 font-medium text-ink">{relativeTime(request.updatedAt)}</div>
                </div>
                <div>
                  <div className="text-muted">Audit Trail</div>
                  <div className="mt-1 inline-flex items-center gap-1 font-semibold text-ok">
                    <ShieldCheck className="size-3.5" /> {request.events.length} events
                  </div>
                </div>
              </div>

              {transitions.length > 0 && (
                <div className="space-y-3 rounded-lg border border-gold/40 bg-gold-soft/20 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink">Quick Decision</span>
                    {actor && <RoleBadge role={actor.role} />}
                  </div>
                  <Textarea
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder={
                      transitions.some((t) => t.requiresRemarks)
                        ? 'Remarks (min 10 chars required to reject)…'
                        : 'Optional remarks…'
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    {transitions.map((t) => (
                      <Button
                        key={t.targetStatus}
                        size="sm"
                        variant={
                          t.targetStatus === 'Approved'
                            ? 'ok'
                            : t.targetStatus === 'Rejected'
                              ? 'danger'
                              : t.targetStatus === 'Cancelled'
                                ? 'secondary'
                                : 'primary'
                        }
                        loading={acting === t.targetStatus}
                        disabled={acting !== null || (t.requiresRemarks && remarks.trim().length < 10)}
                        onClick={(e) => void runTransition(t.targetStatus, e.clientX, e.clientY)}
                      >
                        {t.targetStatus === 'Submitted' && <Send className="size-3.5" />}
                        {t.targetStatus === 'Approved' && <CheckCircle2 className="size-3.5" />}
                        {t.targetStatus === 'Rejected' && <XCircle className="size-3.5" />}
                        {t.targetStatus === 'Cancelled' && <Ban className="size-3.5" />}
                        {t.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
