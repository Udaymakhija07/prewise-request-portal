'use client';

import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  CopyPlus,
  Download,
  ListChecks,
  Lock,
  MessageSquare,
  Pencil,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { confettiBurst } from '@/components/celebrate';
import { usePortal } from '@/components/portal-context';
import { formatIso, formatUsd, PriorityBadge, RoleBadge, StatusBadge, WorkflowStepper } from '@/components/status-ui';
import { Alert, Badge, Button, Card, cx, Field, Input, PageHeader, Select, Spinner, Textarea } from '@/components/ui';
import { CATEGORIES, PRIORITIES, type Category, type Priority, type WorkflowRequest } from '@/lib/types';
import type { TargetTransitionStatus } from '@/lib/workflow';

interface AvailableTransition {
  targetStatus: TargetTransitionStatus;
  label: string;
  requiresRemarks: boolean;
}

export default function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { actor, notify, bumpData, dataVersion } = usePortal();
  const [cloning, setCloning] = useState(false);

  const [request, setRequest] = useState<WorkflowRequest | null>(null);
  const [transitions, setTransitions] = useState<AvailableTransition[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [chainValid, setChainValid] = useState(true);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [remarks, setRemarks] = useState('');
  const [acting, setActing] = useState<TargetTransitionStatus | null>(null);
  const [newCheck, setNewCheck] = useState('');
  const [newComment, setNewComment] = useState('');
  const [busySubAction, setBusySubAction] = useState(false);

  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    category: 'Operations' as Category,
    priority: 'Medium' as Priority,
    estimatedCostUsd: '',
    dueDate: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/requests/${id}`, { cache: 'no-store' });
      const json = (await res.json()) as {
        request?: WorkflowRequest;
        availableTransitions?: AvailableTransition[];
        canEdit?: boolean;
        auditChain?: { valid: boolean };
        error?: { message: string };
      };
      if (!res.ok || !json.request) throw new Error(json.error?.message ?? 'Failed to load request.');
      setRequest(json.request);
      setTransitions(json.availableTransitions ?? []);
      setCanEdit(Boolean(json.canEdit));
      setChainValid(Boolean(json.auditChain?.valid));
      setEditForm({
        title: json.request.title,
        description: json.request.description,
        category: json.request.category,
        priority: json.request.priority,
        estimatedCostUsd: json.request.estimatedCostUsd !== null ? String(json.request.estimatedCostUsd) : '',
        dueDate: json.request.dueDate ?? '',
      });
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load request.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  async function handleTransition(targetStatus: TargetTransitionStatus, clientX?: number, clientY?: number) {
    setErr(null);
    setActing(targetStatus);
    try {
      const res = await fetch(`/api/requests/${id}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus, remarks: remarks.trim() || undefined }),
      });
      const json = (await res.json()) as { request?: WorkflowRequest; error?: { message: string } };
      if (!res.ok || !json.request) throw new Error(json.error?.message ?? 'Transition rejected by backend.');
      setRemarks('');
      if (targetStatus === 'Approved' || targetStatus === 'Submitted') {
        confettiBurst(clientX, clientY);
      }
      notify(`Request moved to ${targetStatus}.`, 'ok');
      bumpData();
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Transition failed.');
    } finally {
      setActing(null);
    }
  }

  async function handleSaveEdit() {
    setErr(null);
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editForm.title,
          description: editForm.description,
          category: editForm.category,
          priority: editForm.priority,
          estimatedCostUsd: editForm.estimatedCostUsd.trim() ? Number(editForm.estimatedCostUsd) : null,
          dueDate: editForm.dueDate.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        error?: { message: string; details?: { issues?: { path: string; message: string }[] } };
      };
      if (!res.ok) {
        const detail = json.error?.details?.issues?.map((i) => `${i.path}: ${i.message}`).join(' · ');
        throw new Error(detail || json.error?.message || 'Failed to save draft.');
      }
      setEditing(false);
      notify('Draft updated.', 'ok');
      bumpData();
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save draft.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleChecklist(method: 'POST' | 'PATCH' | 'DELETE', payload: Record<string, unknown>) {
    setErr(null);
    setBusySubAction(true);
    try {
      const res = await fetch(`/api/requests/${id}/checklist`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) throw new Error(json.error?.message ?? 'Checklist update failed.');
      if (method === 'POST') setNewCheck('');
      bumpData();
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Checklist action failed.');
    } finally {
      setBusySubAction(false);
    }
  }

  async function handleAddComment(e: FormEvent) {
    e.preventDefault();
    if (newComment.trim().length < 2) return;
    setErr(null);
    setBusySubAction(true);
    try {
      const res = await fetch(`/api/requests/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: newComment.trim() }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) throw new Error(json.error?.message ?? 'Failed to add comment.');
      setNewComment('');
      notify('Comment added to request log.', 'ok');
      bumpData();
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to post comment.');
    } finally {
      setBusySubAction(false);
    }
  }

  async function handleCloneRequest() {
    setCloning(true);
    try {
      const res = await fetch(`/api/requests/${id}/clone`, { method: 'POST' });
      const json = (await res.json()) as { request?: WorkflowRequest; error?: { message: string } };
      if (!res.ok || !json.request) throw new Error(json.error?.message ?? 'Clone failed.');
      notify(`Cloned as ${json.request.code} (Draft).`, 'ok');
      bumpData();
      router.push(`/requests/${json.request.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to clone request.');
    } finally {
      setCloning(false);
    }
  }

  function exportProofJson() {
    if (!request) return;
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), chainValid, request }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${request.code}-audit-dossier.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading && !request) return <Spinner label="Loading request details…" />;
  if (err && !request) {
    return (
      <div className="space-y-4">
        <Link href="/requests" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          <ArrowLeft className="size-4" /> Back to Requests
        </Link>
        <Alert>{err}</Alert>
      </div>
    );
  }
  if (!request) return null;

  const isTerminal = request.status === 'Approved' || request.status === 'Rejected' || request.status === 'Cancelled';
  const checklistTotal = request.checklist.length;
  const checklistDone = request.checklist.filter((c) => c.done).length;
  const checklistPct = checklistTotal ? Math.round((checklistDone / checklistTotal) * 100) : 0;

  return (
    <div className="space-y-5">
      <div>
        <Link href="/requests" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          <ArrowLeft className="size-4" /> Back to Requests
        </Link>
      </div>

      <PageHeader
        title={request.title}
        description={`${request.code} · Created by ${request.createdByName} on ${formatIso(request.createdAt)}`}
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <PriorityBadge priority={request.priority} />
            <StatusBadge status={request.status} />
            {actor?.role === 'Creator' && (
              <Button variant="secondary" size="sm" loading={cloning} onClick={() => void handleCloneRequest()}>
                <CopyPlus className="size-3.5" /> Clone Draft
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={exportProofJson}>
              <Download className="size-3.5" /> Proof JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="size-3.5" /> Print Dossier
            </Button>
            {canEdit && !editing && (
              <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="size-3.5" /> Edit Draft
              </Button>
            )}
          </div>
        }
      />

      {/* Governance Readiness Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Checklist Readiness</div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-lg font-bold tabular-nums text-ink">{checklistTotal ? `${checklistPct}%` : 'No Items'}</span>
            <Badge tone={checklistTotal === 0 || checklistPct === 100 ? 'ok' : 'warn'}>
              {checklistDone}/{checklistTotal} checked
            </Badge>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">AI Risk Posture</div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-sm font-bold text-ink">{request.extractedMeta?.riskLevel ?? 'Standard'} Risk</span>
            <Badge tone={request.extractedMeta?.riskLevel === 'High' ? 'danger' : request.extractedMeta?.riskLevel === 'Medium' ? 'warn' : 'ok'}>
              {request.extractedMeta?.complianceFlags?.[0] ?? 'Policy Checked'}
            </Badge>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">SHA-256 Chain Proof</div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-sm font-bold text-ink">{request.events.length} Sealed Events</span>
            <Badge tone={chainValid ? 'ok' : 'danger'}>{chainValid ? 'Chain Verified' : 'Integrity Alert'}</Badge>
          </div>
        </div>
      </div>

      <WorkflowStepper status={request.status} />

      {err && <Alert title="Backend Enforcement Response">{err}</Alert>}

      {request.status === 'Rejected' && request.reviewRemarks && (
        <Alert tone="danger" title={`Rejected by ${request.reviewedByName ?? 'Reviewer'}`}>
          {request.reviewRemarks}
        </Alert>
      )}
      {request.status === 'Approved' && (
        <Alert tone="ok" title={`Approved by ${request.reviewedByName ?? 'Reviewer'}`}>
          {request.reviewRemarks || 'Request approved and permanently locked against modification or cancellation.'}
        </Alert>
      )}
      {request.status === 'Cancelled' && (
        <Alert tone="warn" title="Request Cancelled">
          {request.cancellationReason || 'Cancelled by Creator before approval.'}
        </Alert>
      )}

      {/* Role-aware Transition Panel */}
      {!isTerminal && (
        <Card className="border-gold/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-ink">Workflow Actions</h2>
              <p className="text-xs text-muted">
                Acting as <strong>{actor?.name}</strong> ({actor?.role}). Enforced server-side via centralized state machine.
              </p>
            </div>
            {actor && <RoleBadge role={actor.role} />}
          </div>

          {transitions.length === 0 ? (
            <p className="mt-3 text-xs text-muted">
              {request.status === 'Draft' && actor?.role === 'Reviewer'
                ? 'Reviewers cannot submit or approve a Draft. Switch to the owning Creator to submit it first.'
                : request.status === 'Draft' && actor?.id !== request.createdBy
                  ? `Only the original Creator (${request.createdByName}) can submit or cancel this Draft.`
                  : request.status === 'Submitted' && actor?.role === 'Creator' && actor?.id !== request.createdBy
                    ? `Only the original Creator (${request.createdByName}) can cancel this submission, or a Reviewer can decide it.`
                    : 'No transitions are permitted for your current role.'}
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <Field
                label="Remarks / Justification"
                hint={
                  transitions.some((t) => t.requiresRemarks)
                    ? 'Required (min 10 characters) when rejecting a request; optional for approval or cancellation.'
                    : 'Optional audit note recorded in the transition log.'
                }
              >
                {(fid) => (
                  <Textarea
                    id={fid}
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add review notes, approval conditions, or cancellation reason…"
                  />
                )}
              </Field>
              <div className="flex flex-wrap gap-2">
                {transitions.map((t) => {
                  const isReject = t.targetStatus === 'Rejected';
                  const isCancel = t.targetStatus === 'Cancelled';
                  const isApprove = t.targetStatus === 'Approved';
                  const disabled = acting !== null || (t.requiresRemarks && remarks.trim().length < 10);
                  return (
                    <Button
                      key={t.targetStatus}
                      variant={isApprove ? 'ok' : isReject ? 'danger' : isCancel ? 'secondary' : 'primary'}
                      loading={acting === t.targetStatus}
                      disabled={disabled}
                      onClick={(e) => void handleTransition(t.targetStatus, e.clientX, e.clientY)}
                    >
                      {t.targetStatus === 'Submitted' && <Send className="size-4" />}
                      {isApprove && <CheckCircle2 className="size-4" />}
                      {isReject && <XCircle className="size-4" />}
                      {isCancel && <Ban className="size-4" />}
                      {t.label}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Request Spec / Inline Edit */}
          <Card>
            {editing ? (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-ink">Edit Draft Request</h2>
                <Field label="Title">
                  {(fid) => <Input id={fid} value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />}
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Category">
                    {(fid) => (
                      <Select id={fid} value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value as Category })}>
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Field label="Priority">
                    {(fid) => (
                      <Select id={fid} value={editForm.priority} onChange={(e) => setEditForm({ ...editForm, priority: e.target.value as Priority })}>
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
                <Field label="Description">
                  {(fid) => (
                    <Textarea
                      id={fid}
                      rows={5}
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    />
                  )}
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Estimated Cost (USD)">
                    {(fid) => (
                      <Input
                        id={fid}
                        type="number"
                        value={editForm.estimatedCostUsd}
                        onChange={(e) => setEditForm({ ...editForm, estimatedCostUsd: e.target.value })}
                      />
                    )}
                  </Field>
                  <Field label="Due Date">
                    {(fid) => <Input id={fid} type="date" value={editForm.dueDate} onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })} />}
                  </Field>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                  <Button loading={savingEdit} onClick={() => void handleSaveEdit()}>
                    Save Changes
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <h2 className="mb-2 text-base font-bold text-ink">Request Specification</h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{request.description}</p>

                {request.extractedMeta && (
                  <div className="mt-5 rounded-lg border border-gold/40 bg-gold-soft/20 p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gold-ink">
                        <Sparkles className="size-3.5" /> Structured Intake Summary ({request.extractedMeta.source})
                      </span>
                      <Badge tone="gold">{Math.round(request.extractedMeta.confidence * 100)}% confidence</Badge>
                    </div>
                    <p className="text-xs text-ink">{request.extractedMeta.summary}</p>
                    <p className="mt-1.5 text-xs text-muted">
                      <strong>Estimated Impact:</strong> {request.extractedMeta.estimatedImpact}
                    </p>
                    {request.extractedMeta.actionItems.length > 0 && (
                      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-ink">
                        {request.extractedMeta.actionItems.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {request.extractedMeta.tags.map((t) => (
                        <Badge key={t} tone="neutral">
                          #{t}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>

          {/* Readiness Checklist Card (inspired by BBRD Work Checklists) */}
          <Card>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="size-4 text-primary" />
                <h2 className="text-base font-bold text-ink">Readiness Checklist</h2>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted">
                {request.status !== 'Draft' && (
                  <Badge tone="neutral">
                    <Lock className="size-3" /> Locked
                  </Badge>
                )}
                <span className="font-semibold text-ink">
                  {checklistDone} / {checklistTotal} ({checklistPct}%)
                </span>
              </div>
            </div>
            {checklistTotal > 0 && (
              <div className="mb-3 h-2 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${checklistPct}%` }} />
              </div>
            )}
            {checklistTotal === 0 ? (
              <p className="text-xs text-muted">
                {canEdit ? 'Add verification items below before submitting this draft.' : 'No checklist items attached.'}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {request.checklist.map((item) => (
                  <li key={item.id} className="flex items-center gap-2.5 rounded-lg border border-line/70 px-3 py-2 text-xs">
                    <input
                      type="checkbox"
                      checked={item.done}
                      disabled={!canEdit || busySubAction}
                      onChange={(e) => void handleChecklist('PATCH', { itemId: item.id, done: e.target.checked })}
                      className="size-4 cursor-pointer accent-primary disabled:cursor-not-allowed"
                    />
                    <span className={cx('flex-1', item.done && 'text-muted line-through')}>{item.label}</span>
                    {item.doneByName && (
                      <span className="hidden text-[11px] text-muted sm:inline">by {item.doneByName}</span>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`Remove ${item.label}`}
                        disabled={busySubAction}
                        onClick={() => void handleChecklist('DELETE', { itemId: item.id })}
                        className="cursor-pointer rounded p-1 text-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newCheck.trim().length >= 2) void handleChecklist('POST', { label: newCheck.trim() });
                }}
                className="mt-3 flex gap-2"
              >
                <Input
                  placeholder="Add readiness item (e.g., Security team reviewed)…"
                  value={newCheck}
                  onChange={(e) => setNewCheck(e.target.value)}
                />
                <Button type="submit" variant="secondary" size="sm" disabled={newCheck.trim().length < 2 || busySubAction}>
                  Add
                </Button>
              </form>
            )}
          </Card>

          {/* Discussion Comments */}
          <Card>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="size-4 text-primary" />
                <h2 className="text-base font-bold text-ink">Discussion & Review Notes ({request.comments.length})</h2>
              </div>
            </div>
            {request.comments.length === 0 ? (
              <p className="text-xs text-muted">No discussion notes yet. Creators and Reviewers can collaborate here.</p>
            ) : (
              <ul className="space-y-2.5">
                {request.comments.map((c) => (
                  <li key={c.id} className="rounded-lg border border-line bg-surface-2/50 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-ink">{c.authorName}</span>
                        <RoleBadge role={c.authorRole} />
                      </div>
                      <span className="text-muted">{formatIso(c.at)}</span>
                    </div>
                    <p className="mt-1.5 text-ink">{c.body}</p>
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={(e) => void handleAddComment(e)} className="mt-3 flex gap-2">
              <Input
                placeholder={`Comment as ${actor?.name ?? 'User'} (${actor?.role ?? ''})…`}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
              />
              <Button type="submit" variant="secondary" size="sm" disabled={newComment.trim().length < 2 || busySubAction}>
                Post
              </Button>
            </form>
          </Card>

          {/* Tamper-evident Audit Timeline */}
          <Card>
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Audit & Transition History</h2>
              <Badge tone={chainValid ? 'ok' : 'danger'}>
                <ShieldCheck className="size-3" />
                {chainValid ? 'SHA-256 Chain Verified' : 'Chain Mismatch'}
              </Badge>
            </div>
            <ol className="space-y-3">
              {request.events.map((ev) => (
                <li key={`${request.id}-${ev.id}`} className="rounded-lg border border-line bg-surface-2/60 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="neutral">#{ev.seq}</Badge>
                      <span className="font-bold text-ink">{ev.action}</span>
                      <span className="text-muted">
                        {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : `Initial: ${ev.toStatus}`}
                      </span>
                    </div>
                    <span className="text-muted">{formatIso(ev.at)}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-muted">
                    <span>
                      Actor: <strong className="text-ink">{ev.actorName}</strong>
                    </span>
                    <RoleBadge role={ev.actorRole} />
                  </div>
                  {ev.remarks && <p className="mt-1.5 rounded bg-surface px-2.5 py-1.5 text-ink">{ev.remarks}</p>}
                  <div className="mt-2 truncate font-mono text-[10px] text-muted">hash: {ev.hash}</div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* Right col: Key-Value Metadata */}
        <Card className="h-fit space-y-3 text-sm">
          <h2 className="border-b border-line pb-2 text-base font-bold text-ink">Metadata</h2>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Reference Code</dt>
              <dd className="font-mono font-semibold text-ink">{request.code}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Category</dt>
              <dd className="font-medium text-ink">{request.category}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Estimated Cost</dt>
              <dd className="font-medium text-ink">{formatUsd(request.estimatedCostUsd)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Target Due Date</dt>
              <dd className="font-medium text-ink">{request.dueDate ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Created By</dt>
              <dd className="font-medium text-ink">{request.createdByName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Submitted At</dt>
              <dd className="font-medium text-ink">{formatIso(request.submittedAt)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Reviewed By</dt>
              <dd className="font-medium text-ink">{request.reviewedByName ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Decided At</dt>
              <dd className="font-medium text-ink">{formatIso(request.decidedAt)}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
