import { randomUUID } from 'node:crypto';
import type { CreateRequestInput, TransitionRequestInput, UpdateDraftInput } from './schemas';
import type { RequestStore } from './store';
import { CATEGORIES, PRIORITIES, REQUEST_STATUSES, type AuditEvent, type DashboardMetrics, type User, type WorkflowRequest } from './types';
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
}
