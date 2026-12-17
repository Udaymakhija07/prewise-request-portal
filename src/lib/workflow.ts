import { createHash } from 'node:crypto';
import type { AuditEvent, RequestStatus, Role } from './types';

export type TargetTransitionStatus = Exclude<RequestStatus, 'Draft'>;

export interface TransitionRule {
  action: AuditEvent['action'];
  allowedRoles: readonly Role[];
  requiresOwner: boolean;
  requiresRemarks: boolean;
  minRemarksLength?: number;
  label: string;
}

/**
 * Single source of truth for all controlled status transitions.
 * Draft -> Submitted (Creator, owner)
 * Draft | Submitted -> Cancelled (Creator, owner; never after Approval/Rejection)
 * Submitted -> Approved (Reviewer)
 * Submitted -> Rejected (Reviewer, with remarks)
 */
export const TRANSITION_RULES: Record<RequestStatus, Partial<Record<TargetTransitionStatus, TransitionRule>>> = {
  Draft: {
    Submitted: {
      action: 'SUBMITTED',
      allowedRoles: ['Creator'],
      requiresOwner: true,
      requiresRemarks: false,
      label: 'Submit for Review',
    },
    Cancelled: {
      action: 'CANCELLED',
      allowedRoles: ['Creator'],
      requiresOwner: true,
      requiresRemarks: false,
      label: 'Cancel Request',
    },
  },
  Submitted: {
    Approved: {
      action: 'APPROVED',
      allowedRoles: ['Reviewer'],
      requiresOwner: false,
      requiresRemarks: false,
      label: 'Approve Request',
    },
    Rejected: {
      action: 'REJECTED',
      allowedRoles: ['Reviewer'],
      requiresOwner: false,
      requiresRemarks: true,
      minRemarksLength: 10,
      label: 'Reject Request',
    },
    Cancelled: {
      action: 'CANCELLED',
      allowedRoles: ['Creator'],
      requiresOwner: true,
      requiresRemarks: false,
      label: 'Cancel Request',
    },
  },
  Approved: {},
  Rejected: {},
  Cancelled: {},
};

export interface TransitionContext {
  currentStatus: RequestStatus;
  targetStatus: TargetTransitionStatus;
  actorId: string;
  actorRole: Role;
  createdBy: string;
  remarks?: string;
}

export type TransitionResult =
  | { ok: true; rule: TransitionRule; normalizedRemarks: string | null }
  | {
      ok: false;
      httpStatus: 400 | 403 | 409;
      code:
        | 'INVALID_TRANSITION'
        | 'ALREADY_APPROVED'
        | 'TERMINAL_STATE'
        | 'FORBIDDEN_ROLE'
        | 'FORBIDDEN_OWNER'
        | 'REMARKS_REQUIRED';
      message: string;
      allowedTransitions: TargetTransitionStatus[];
    };

/**
 * Centralized status transition validation function (PRD §9).
 * Enforces state machine topology, RBAC role checks, ownership guards, and remark rules.
 */
export function validateTransition(ctx: TransitionContext): TransitionResult {
  const allowedFromCurrent = Object.keys(TRANSITION_RULES[ctx.currentStatus]) as TargetTransitionStatus[];
  const rule = TRANSITION_RULES[ctx.currentStatus]?.[ctx.targetStatus];

  if (!rule) {
    if (ctx.currentStatus === 'Approved' && ctx.targetStatus === 'Cancelled') {
      return {
        ok: false,
        httpStatus: 409,
        code: 'ALREADY_APPROVED',
        message: 'Approved requests cannot be cancelled.',
        allowedTransitions: allowedFromCurrent,
      };
    }
    if (ctx.currentStatus === 'Approved' || ctx.currentStatus === 'Rejected' || ctx.currentStatus === 'Cancelled') {
      return {
        ok: false,
        httpStatus: 409,
        code: 'TERMINAL_STATE',
        message: `Request is already in terminal state "${ctx.currentStatus}" and cannot transition to "${ctx.targetStatus}".`,
        allowedTransitions: allowedFromCurrent,
      };
    }
    return {
      ok: false,
      httpStatus: 409,
      code: 'INVALID_TRANSITION',
      message: `Transition from "${ctx.currentStatus}" to "${ctx.targetStatus}" is not permitted.`,
      allowedTransitions: allowedFromCurrent,
    };
  }

  if (!rule.allowedRoles.includes(ctx.actorRole)) {
    return {
      ok: false,
      httpStatus: 403,
      code: 'FORBIDDEN_ROLE',
      message: `Role "${ctx.actorRole}" cannot move a request from "${ctx.currentStatus}" to "${ctx.targetStatus}". Required role: ${rule.allowedRoles.join(' or ')}.`,
      allowedTransitions: allowedFromCurrent,
    };
  }

  if (rule.requiresOwner && ctx.actorId !== ctx.createdBy) {
    return {
      ok: false,
      httpStatus: 403,
      code: 'FORBIDDEN_OWNER',
      message: 'Only the original Creator of this request can perform this action.',
      allowedTransitions: allowedFromCurrent,
    };
  }

  const cleanRemarks = ctx.remarks?.trim() ?? '';
  if (rule.requiresRemarks) {
    const min = rule.minRemarksLength ?? 1;
    if (cleanRemarks.length < min) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'REMARKS_REQUIRED',
        message: `Remarks of at least ${min} characters are required when moving a request to "${ctx.targetStatus}".`,
        allowedTransitions: allowedFromCurrent,
      };
    }
  }

  return { ok: true, rule, normalizedRemarks: cleanRemarks || null };
}

/**
 * Returns UI/API-friendly available transitions for a given status + actor.
 */
export function getAvailableTransitions(
  currentStatus: RequestStatus,
  actorId: string,
  actorRole: Role,
  createdBy: string,
): { targetStatus: TargetTransitionStatus; label: string; requiresRemarks: boolean }[] {
  const rules = TRANSITION_RULES[currentStatus];
  const out: { targetStatus: TargetTransitionStatus; label: string; requiresRemarks: boolean }[] = [];
  for (const [targetStatus, rule] of Object.entries(rules) as [TargetTransitionStatus, TransitionRule][]) {
    if (!rule.allowedRoles.includes(actorRole)) continue;
    if (rule.requiresOwner && actorId !== createdBy) continue;
    out.push({ targetStatus, label: rule.label, requiresRemarks: rule.requiresRemarks });
  }
  return out;
}

// ------------------------------------------------------------------ tamper-evident audit chain
export const GENESIS_HASH = '0'.repeat(64);

export function computeAuditHash(fields: Omit<AuditEvent, 'hash'>): string {
  const canonical = JSON.stringify([
    fields.seq,
    fields.requestId,
    fields.action,
    fields.fromStatus,
    fields.toStatus,
    fields.actorId,
    fields.actorRole,
    fields.remarks,
    fields.at,
    fields.prevHash,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

export function verifyAuditChain(events: AuditEvent[]): { valid: boolean; brokenAtSeq: number | null } {
  const sorted = [...events].sort((a, b) => a.seq - b.seq);
  let prev = GENESIS_HASH;
  for (const ev of sorted) {
    const { hash, ...rest } = ev;
    if (ev.prevHash !== prev) return { valid: false, brokenAtSeq: ev.seq };
    if (computeAuditHash(rest) !== hash) return { valid: false, brokenAtSeq: ev.seq };
    prev = hash;
  }
  return { valid: true, brokenAtSeq: null };
}
