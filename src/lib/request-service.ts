import { createHash, randomUUID } from 'node:crypto';
import type { CreateRequestInput, TransitionRequestInput, UpdateDraftInput } from './schemas';
import type { RequestStore } from './store';
import {
  CATEGORIES,
  PRIORITIES,
  REQUEST_STATUSES,
  type AuditEvent,
  type DashboardMetrics,
  type MisSnapshot,
  type NotificationItem,
  type User,
  type WorkflowRequest,
} from './types';
import { computeAuditHash, GENESIS_HASH, validateTransition, verifyAuditChain } from './workflow';

export class ServiceError extends Error {
  constructor(
    public readonly httpStatus: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

function appendEvent(
  req: WorkflowRequest,
  actor: User,
  action: AuditEvent['action'],
  fromStatus: WorkflowRequest['status'] | null,
  toStatus: WorkflowRequest['status'],
  remarks: string | null,
  at: string,
): AuditEvent {
  const last = req.events[req.events.length - 1];
  const prevHash = last?.hash ?? GENESIS_HASH;
  const seq = (last?.seq ?? 0) + 1;
  const base: Omit<AuditEvent, 'hash'> = {
    id: `evt-${randomUUID()}`,
    seq,
    requestId: req.id,
    action,
    fromStatus,
    toStatus,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    remarks,
    at,
    prevHash,
  };
  const ev: AuditEvent = { ...base, hash: computeAuditHash(base) };
  req.events.push(ev);
  return ev;
}

export class RequestService {
  constructor(private readonly store: RequestStore) {}

  async createDraft(input: CreateRequestInput, actor: User): Promise<WorkflowRequest> {
    if (actor.role !== 'Creator') {
      throw new ServiceError(403, 'FORBIDDEN_ROLE', `Role "${actor.role}" cannot create requests. Only Creators can create draft requests.`);
    }

    const now = new Date().toISOString();
    const checklist = (input.checklist ?? []).map((label) => ({
      id: `chk-${randomUUID().slice(0, 8)}`,
      label,
      done: false,
      doneByName: null,
      doneAt: null,
    }));

    const req: WorkflowRequest = {
      id: `req-${randomUUID()}`,
      code: await this.store.nextCode(),
      title: input.title,
      description: input.description,
      category: input.category,
      priority: input.priority,
      status: 'Draft',
      createdBy: actor.id,
      createdByName: actor.name,
      reviewedBy: null,
      reviewedByName: null,
      reviewRemarks: null,
      cancellationReason: null,
      estimatedCostUsd: input.estimatedCostUsd ?? null,
      dueDate: input.dueDate ?? null,
      extractedMeta: input.extractedMeta ?? null,
      checklist,
      comments: [],
      createdAt: now,
      updatedAt: now,
      submittedAt: null,
      decidedAt: null,
      events: [],
    };
    appendEvent(req, actor, 'CREATED', null, 'Draft', 'Draft request created.', now);
    await this.store.saveRequest(req);
    return req;
  }

  async updateDraft(id: string, input: UpdateDraftInput, actor: User): Promise<WorkflowRequest> {
    const req = await this.requireEditableDraft(id, actor);
    const now = new Date().toISOString();
    if (input.title !== undefined) req.title = input.title;
    if (input.description !== undefined) req.description = input.description;
    if (input.category !== undefined) req.category = input.category;
    if (input.priority !== undefined) req.priority = input.priority;
    if (input.estimatedCostUsd !== undefined) req.estimatedCostUsd = input.estimatedCostUsd;
    if (input.dueDate !== undefined) req.dueDate = input.dueDate;
    req.updatedAt = now;

    appendEvent(req, actor, 'UPDATED', 'Draft', 'Draft', 'Draft details updated.', now);
    await this.store.saveRequest(req);
    return req;
  }

  async addChecklistItem(id: string, label: string, actor: User): Promise<WorkflowRequest> {
    const req = await this.requireEditableDraft(id, actor);
    const now = new Date().toISOString();
    req.checklist.push({
      id: `chk-${randomUUID().slice(0, 8)}`,
      label,
      done: false,
      doneByName: null,
      doneAt: null,
    });
    req.updatedAt = now;
    appendEvent(req, actor, 'CHECKLIST', 'Draft', 'Draft', `Added checklist item: ${label}`, now);
    await this.store.saveRequest(req);
    return req;
  }

  async toggleChecklistItem(id: string, itemId: string, done: boolean, actor: User): Promise<WorkflowRequest> {
    const req = await this.requireEditableDraft(id, actor);
    const item = req.checklist.find((c) => c.id === itemId);
    if (!item) throw new ServiceError(404, 'CHECKLIST_NOT_FOUND', 'Checklist item not found.');
    const now = new Date().toISOString();
    item.done = done;
    item.doneByName = done ? actor.name : null;
    item.doneAt = done ? now : null;
    req.updatedAt = now;
    appendEvent(req, actor, 'CHECKLIST', 'Draft', 'Draft', `${done ? 'Completed' : 'Reopened'} checklist item: ${item.label}`, now);
    await this.store.saveRequest(req);
    return req;
  }

  async removeChecklistItem(id: string, itemId: string, actor: User): Promise<WorkflowRequest> {
    const req = await this.requireEditableDraft(id, actor);
    const idx = req.checklist.findIndex((c) => c.id === itemId);
    if (idx < 0) throw new ServiceError(404, 'CHECKLIST_NOT_FOUND', 'Checklist item not found.');
    const [removed] = req.checklist.splice(idx, 1);
    const now = new Date().toISOString();
    req.updatedAt = now;
    appendEvent(req, actor, 'CHECKLIST', 'Draft', 'Draft', `Removed checklist item: ${removed.label}`, now);
    await this.store.saveRequest(req);
    return req;
  }

  async addComment(id: string, body: string, actor: User): Promise<WorkflowRequest> {
    const req = await this.store.findRequestById(id);
    if (!req) throw new ServiceError(404, 'NOT_FOUND', `Request "${id}" was not found.`);
    const now = new Date().toISOString();
    req.comments.push({
      id: `cmt-${randomUUID().slice(0, 8)}`,
      authorId: actor.id,
      authorName: actor.name,
      authorRole: actor.role,
      body,
      at: now,
    });
    req.updatedAt = now;
    appendEvent(req, actor, 'COMMENTED', req.status, req.status, body.slice(0, 140), now);
    await this.store.saveRequest(req);
    return req;
  }

  async transition(id: string, input: TransitionRequestInput, actor: User): Promise<WorkflowRequest> {
    const req = await this.store.findRequestById(id);
    if (!req) throw new ServiceError(404, 'NOT_FOUND', `Request "${id}" was not found.`);

    const verdict = validateTransition({
      currentStatus: req.status,
      targetStatus: input.targetStatus,
      actorId: actor.id,
      actorRole: actor.role,
      createdBy: req.createdBy,
      remarks: input.remarks,
    });

    if (!verdict.ok) {
      throw new ServiceError(verdict.httpStatus, verdict.code, verdict.message, {
        currentStatus: req.status,
        targetStatus: input.targetStatus,
        allowedTransitions: verdict.allowedTransitions,
      });
    }

    const fromStatus = req.status;
    const now = new Date().toISOString();
    req.status = input.targetStatus;
    req.updatedAt = now;

    if (input.targetStatus === 'Submitted') {
      req.submittedAt = now;
    } else if (input.targetStatus === 'Approved' || input.targetStatus === 'Rejected') {
      req.reviewedBy = actor.id;
      req.reviewedByName = actor.name;
      req.reviewRemarks = verdict.normalizedRemarks;
      req.decidedAt = now;
    } else if (input.targetStatus === 'Cancelled') {
      req.cancellationReason = verdict.normalizedRemarks;
    }

    appendEvent(req, actor, verdict.rule.action, fromStatus, input.targetStatus, verdict.normalizedRemarks, now);
    await this.store.saveRequest(req);
    return req;
  }

  async batchTransition(
    ids: string[],
    targetStatus: TransitionRequestInput['targetStatus'],
    remarks: string | undefined,
    actor: User,
  ): Promise<{
    succeeded: WorkflowRequest[];
    failed: { id: string; code: string; message: string }[];
  }> {
    const succeeded: WorkflowRequest[] = [];
    const failed: { id: string; code: string; message: string }[] = [];
    for (const id of ids) {
      try {
        const updated = await this.transition(id, { targetStatus, remarks }, actor);
        succeeded.push(updated);
      } catch (err) {
        if (err instanceof ServiceError) {
          failed.push({ id, code: err.code, message: err.message });
        } else {
          failed.push({ id, code: 'INTERNAL_ERROR', message: 'Unexpected transition error.' });
        }
      }
    }
    return { succeeded, failed };
  }

  async cloneRequest(id: string, actor: User): Promise<WorkflowRequest> {
    if (actor.role !== 'Creator') {
      throw new ServiceError(403, 'FORBIDDEN_ROLE', `Role "${actor.role}" cannot clone requests. Switch to a Creator persona.`);
    }
    const source = await this.store.findRequestById(id);
    if (!source) throw new ServiceError(404, 'NOT_FOUND', `Request "${id}" was not found.`);

    const now = new Date().toISOString();
    const cloned: WorkflowRequest = {
      id: `req-${randomUUID()}`,
      code: await this.store.nextCode(),
      title: `${source.title} (Revised)`.slice(0, 140),
      description: source.description,
      category: source.category,
      priority: source.priority,
      status: 'Draft',
      createdBy: actor.id,
      createdByName: actor.name,
      reviewedBy: null,
      reviewedByName: null,
      reviewRemarks: null,
      cancellationReason: null,
      estimatedCostUsd: source.estimatedCostUsd,
      dueDate: source.dueDate,
      extractedMeta: source.extractedMeta,
      checklist: source.checklist.map((c) => ({
        id: `chk-${randomUUID().slice(0, 8)}`,
        label: c.label,
        done: false,
        doneByName: null,
        doneAt: null,
      })),
      comments: [],
      createdAt: now,
      updatedAt: now,
      submittedAt: null,
      decidedAt: null,
      events: [],
    };
    appendEvent(cloned, actor, 'CREATED', null, 'Draft', `Cloned from ${source.code} for revision.`, now);
    await this.store.saveRequest(cloned);
    return cloned;
  }

  async listNotifications(actor: User): Promise<{ items: NotificationItem[]; unreadCount: number }> {
    const all = await this.store.listRequests();
    const readIds = await this.store.getReadNotificationIds(actor.id);
    const items: NotificationItem[] = [];

    for (const r of all) {
      if (actor.role === 'Reviewer' && r.status === 'Submitted') {
        const id = `notif-review-${r.id}-${r.submittedAt ?? r.updatedAt}`;
        items.push({
          id,
          title: `Review awaited: ${r.code}`,
          body: `${r.createdByName} submitted "${r.title}" (${r.priority}).`,
          href: `/requests/${r.id}`,
          tone: r.priority === 'Critical' ? 'danger' : 'warn',
          at: r.submittedAt ?? r.updatedAt,
          read: readIds.has(id),
        });
      }
      if (actor.role === 'Creator' && r.createdBy === actor.id && (r.status === 'Approved' || r.status === 'Rejected')) {
        const id = `notif-decision-${r.id}-${r.decidedAt ?? r.updatedAt}`;
        items.push({
          id,
          title: `${r.code} ${r.status}`,
          body: r.reviewRemarks || `${r.reviewedByName ?? 'Reviewer'} marked your request ${r.status}.`,
          href: `/requests/${r.id}`,
          tone: r.status === 'Approved' ? 'ok' : 'danger',
          at: r.decidedAt ?? r.updatedAt,
          read: readIds.has(id),
        });
      }
      const lastComment = r.comments[r.comments.length - 1];
      if (lastComment && lastComment.authorId !== actor.id && (actor.role === 'Reviewer' || r.createdBy === actor.id)) {
        const id = `notif-comment-${lastComment.id}`;
        items.push({
          id,
          title: `New comment on ${r.code}`,
          body: `${lastComment.authorName}: "${lastComment.body.slice(0, 90)}"`,
          href: `/requests/${r.id}`,
          tone: 'accent',
          at: lastComment.at,
          read: readIds.has(id),
        });
      }
    }

    items.sort((a, b) => b.at.localeCompare(a.at));
    return { items: items.slice(0, 20), unreadCount: items.filter((i) => !i.read).length };
  }

  async issueMisSnapshot(actor: User): Promise<MisSnapshot> {
    const metrics = await this.computeMetrics();
    const issuedAt = new Date().toISOString();
    const existing = await this.store.listMisSnapshots();
    const seq = existing.length + 1;
    const refNo = `MIS-2026-${String(seq).padStart(4, '0')}`;
    const digest = createHash('sha256').update(JSON.stringify({ refNo, issuedAt, metrics })).digest('hex');
    const verificationCode = `PW-${digest.slice(0, 8).toUpperCase()}`;
    const snap: MisSnapshot = {
      id: `mis-${randomUUID()}`,
      refNo,
      verificationCode,
      title: 'Prewise Flow · Request & Approval Governance MIS Report',
      issuedByName: actor.name,
      issuedByRole: actor.role,
      issuedAt,
      digest,
      metrics,
    };
    await this.store.saveMisSnapshot(snap);
    return snap;
  }

  async computeMetrics(): Promise<DashboardMetrics> {
    const all = await this.store.listRequests();
    const byStatus = Object.fromEntries(REQUEST_STATUSES.map((s) => [s, 0])) as DashboardMetrics['byStatus'];
    const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0])) as DashboardMetrics['byPriority'];
    const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as DashboardMetrics['byCategory'];

    let totalCost = 0;
    let totalEvents = 0;
    let auditOk = true;
    const turnaroundHours: number[] = [];

    for (const r of all) {
      byStatus[r.status] += 1;
      byPriority[r.priority] += 1;
      byCategory[r.category] += 1;
      if (r.estimatedCostUsd) totalCost += r.estimatedCostUsd;
      totalEvents += r.events.length;
      if (!verifyAuditChain(r.events).valid) auditOk = false;
      if (r.submittedAt && r.decidedAt) {
        const hrs = (Date.parse(r.decidedAt) - Date.parse(r.submittedAt)) / 3_600_000;
        if (hrs >= 0) turnaroundHours.push(hrs);
      }
    }

    const decided = byStatus.Approved + byStatus.Rejected;
    const approvalRatePct = decided > 0 ? Math.round((byStatus.Approved / decided) * 1000) / 10 : null;
    const avgTurnaroundHours = turnaroundHours.length
      ? Math.round((turnaroundHours.reduce((a, b) => a + b, 0) / turnaroundHours.length) * 10) / 10
      : null;

    return {
      total: all.length,
      byStatus,
      byPriority,
      byCategory,
      approvalRatePct,
      avgTurnaroundHours,
      totalEstimatedCostUsd: totalCost,
      auditIntegrity: { valid: auditOk, totalEvents },
    };
  }

  private async requireEditableDraft(id: string, actor: User): Promise<WorkflowRequest> {
    const req = await this.store.findRequestById(id);
    if (!req) throw new ServiceError(404, 'NOT_FOUND', `Request "${id}" was not found.`);
    if (actor.role !== 'Creator') {
      throw new ServiceError(403, 'FORBIDDEN_ROLE', 'Only Creators can edit draft requests.');
    }
    if (req.createdBy !== actor.id) {
      throw new ServiceError(403, 'FORBIDDEN_OWNER', 'Only the original Creator can edit this draft.');
    }
    if (req.status !== 'Draft') {
      throw new ServiceError(409, 'NOT_A_DRAFT', `Requests in "${req.status}" status are locked and cannot be edited.`);
    }
    return req;
  }
}
