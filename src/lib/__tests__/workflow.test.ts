import { describe, expect, it } from 'vitest';
import { heuristicExtract } from '../extractor';
import { CreateRequestSchema, ExtractRawTextSchema, TransitionRequestSchema } from '../schemas';
import { computeAuditHash, GENESIS_HASH, getAvailableTransitions, validateTransition, verifyAuditChain } from '../workflow';

describe('Centralized Workflow State Machine (validateTransition)', () => {
  it('allows owning Creator to submit a Draft', () => {
    const res = validateTransition({
      currentStatus: 'Draft',
      targetStatus: 'Submitted',
      actorId: 'usr-creator-1',
      actorRole: 'Creator',
      createdBy: 'usr-creator-1',
    });
    expect(res.ok).toBe(true);
  });

  it('blocks Reviewer from submitting a Draft (403 FORBIDDEN_ROLE)', () => {
    const res = validateTransition({
      currentStatus: 'Draft',
      targetStatus: 'Submitted',
      actorId: 'usr-reviewer-1',
      actorRole: 'Reviewer',
      createdBy: 'usr-creator-1',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.httpStatus).toBe(403);
      expect(res.code).toBe('FORBIDDEN_ROLE');
    }
  });

  it('blocks a different Creator from submitting another Creator Draft (403 FORBIDDEN_OWNER)', () => {
    const res = validateTransition({
      currentStatus: 'Draft',
      targetStatus: 'Submitted',
      actorId: 'usr-creator-2',
      actorRole: 'Creator',
      createdBy: 'usr-creator-1',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.httpStatus).toBe(403);
      expect(res.code).toBe('FORBIDDEN_OWNER');
    }
  });

  it('blocks skipping Draft -> Approved directly (409 INVALID_TRANSITION)', () => {
    const res = validateTransition({
      currentStatus: 'Draft',
      targetStatus: 'Approved',
      actorId: 'usr-reviewer-1',
      actorRole: 'Reviewer',
      createdBy: 'usr-creator-1',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.httpStatus).toBe(409);
      expect(res.code).toBe('INVALID_TRANSITION');
    }
  });

  it('allows Reviewer to approve Submitted, and blocks Creator from approving', () => {
    const okRes = validateTransition({
      currentStatus: 'Submitted',
      targetStatus: 'Approved',
      actorId: 'usr-reviewer-1',
      actorRole: 'Reviewer',
      createdBy: 'usr-creator-1',
    });
    expect(okRes.ok).toBe(true);

    const badRes = validateTransition({
      currentStatus: 'Submitted',
      targetStatus: 'Approved',
      actorId: 'usr-creator-1',
      actorRole: 'Creator',
      createdBy: 'usr-creator-1',
    });
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) expect(badRes.httpStatus).toBe(403);
  });

  it('requires >= 10 character remarks when Reviewer rejects Submitted', () => {
    const noRemarks = validateTransition({
      currentStatus: 'Submitted',
      targetStatus: 'Rejected',
      actorId: 'usr-reviewer-1',
      actorRole: 'Reviewer',
      createdBy: 'usr-creator-1',
      remarks: 'short',
    });
    expect(noRemarks.ok).toBe(false);
    if (!noRemarks.ok) {
      expect(noRemarks.httpStatus).toBe(400);
      expect(noRemarks.code).toBe('REMARKS_REQUIRED');
    }

    const valid = validateTransition({
      currentStatus: 'Submitted',
      targetStatus: 'Rejected',
      actorId: 'usr-reviewer-1',
      actorRole: 'Reviewer',
      createdBy: 'usr-creator-1',
      remarks: 'Missing cost-center breakdown and vendor quotes.',
    });
    expect(valid.ok).toBe(true);
  });

  it('allows owning Creator to cancel Draft or Submitted, but blocks cancelling Approved (409 ALREADY_APPROVED)', () => {
    expect(
      validateTransition({
        currentStatus: 'Draft',
        targetStatus: 'Cancelled',
        actorId: 'usr-creator-1',
        actorRole: 'Creator',
        createdBy: 'usr-creator-1',
      }).ok,
    ).toBe(true);

    expect(
      validateTransition({
        currentStatus: 'Submitted',
        targetStatus: 'Cancelled',
        actorId: 'usr-creator-1',
        actorRole: 'Creator',
        createdBy: 'usr-creator-1',
      }).ok,
    ).toBe(true);

    const afterApprove = validateTransition({
      currentStatus: 'Approved',
      targetStatus: 'Cancelled',
      actorId: 'usr-creator-1',
      actorRole: 'Creator',
      createdBy: 'usr-creator-1',
    });
    expect(afterApprove.ok).toBe(false);
    if (!afterApprove.ok) {
      expect(afterApprove.httpStatus).toBe(409);
      expect(afterApprove.code).toBe('ALREADY_APPROVED');
    }
  });

  it('lists accurate available transitions for UI rendering', () => {
    expect(getAvailableTransitions('Submitted', 'usr-reviewer-1', 'Reviewer', 'usr-creator-1').map((t) => t.targetStatus)).toEqual([
      'Approved',
      'Rejected',
    ]);
    expect(getAvailableTransitions('Submitted', 'usr-creator-1', 'Creator', 'usr-creator-1').map((t) => t.targetStatus)).toEqual([
      'Cancelled',
    ]);
    expect(getAvailableTransitions('Approved', 'usr-creator-1', 'Creator', 'usr-creator-1')).toEqual([]);
  });
});

describe('SHA-256 Audit Chain Verification', () => {
  it('validates intact chains and detects tampering', () => {
    const base1 = {
      id: 'e1',
      seq: 1,
      requestId: 'r1',
      action: 'CREATED' as const,
      fromStatus: null,
      toStatus: 'Draft' as const,
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator' as const,
      remarks: null,
      at: '2026-12-17T00:00:00.000Z',
      prevHash: GENESIS_HASH,
    };
    const ev1 = { ...base1, hash: computeAuditHash(base1) };
    const base2 = {
      id: 'e2',
      seq: 2,
      requestId: 'r1',
      action: 'SUBMITTED' as const,
      fromStatus: 'Draft' as const,
      toStatus: 'Submitted' as const,
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator' as const,
      remarks: 'Ready',
      at: '2026-12-17T00:05:00.000Z',
      prevHash: ev1.hash,
    };
    const ev2 = { ...base2, hash: computeAuditHash(base2) };

    expect(verifyAuditChain([ev1, ev2])).toEqual({ valid: true, brokenAtSeq: null });
    expect(verifyAuditChain([ev1, { ...ev2, remarks: 'Tampered' }])).toEqual({ valid: false, brokenAtSeq: 2 });
  });
});

describe('Zod Schemas & Offline Structured Extractor', () => {
  it('rejects invalid request creation payloads', () => {
    expect(CreateRequestSchema.safeParse({ title: 'ab', description: 'too short' }).success).toBe(false);
    expect(
      CreateRequestSchema.safeParse({
        title: 'Valid Request Title',
        description: 'Detailed description exceeding ten characters.',
      }).success,
    ).toBe(true);
    expect(TransitionRequestSchema.safeParse({ targetStatus: 'InvalidState' }).success).toBe(false);
    expect(ExtractRawTextSchema.safeParse({ rawText: 'short' }).success).toBe(false);
  });

  it('deterministically extracts structured fields from unstructured incident notes', () => {
    const out = heuristicExtract(
      `Subject: Urgent IAM Role Audit & Token Signing Rotation\n- Rotate JWT keys by 2026-12-20\n- Spend: $1,200\nThis is urgent and critical for security.`,
    );
    expect(out.title).toContain('Urgent IAM Role Audit');
    expect(out.extractedMeta.suggestedCategory).toBe('Access & Security');
    expect(out.extractedMeta.suggestedPriority).toBe('Critical');
    expect(out.estimatedCostUsd).toBe(1200);
    expect(out.dueDate).toBe('2026-12-20');
    expect(out.extractedMeta.actionItems.length).toBeGreaterThanOrEqual(2);
  });
});
