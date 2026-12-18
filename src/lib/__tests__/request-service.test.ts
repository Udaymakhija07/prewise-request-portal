import { describe, expect, it } from 'vitest';
import { createCellVideo, listCells, resetCellsRegistry, reviewCellVideo } from '../cells';
import { computePerformanceReport } from '../performance';
import { RequestService, ServiceError } from '../request-service';
import { SEED_USERS } from '../seed-data';
import { createIsolatedMemoryStore } from '../store';
import { verifyAuditChain } from '../workflow';

const creator1 = SEED_USERS.find((u) => u.id === 'usr-creator-1')!;
const creator2 = SEED_USERS.find((u) => u.id === 'usr-creator-2')!;
const reviewer1 = SEED_USERS.find((u) => u.id === 'usr-reviewer-1')!;

describe('RequestService End-to-End Lifecycle', () => {
  it('enforces Creator-only Draft creation and full Approval lifecycle', async () => {
    const service = new RequestService(createIsolatedMemoryStore());

    await expect(
      service.createDraft(
        { title: 'Should Fail', description: 'Reviewers cannot create drafts.', category: 'Operations', priority: 'Low' },
        reviewer1,
      ),
    ).rejects.toMatchObject({ httpStatus: 403, code: 'FORBIDDEN_ROLE' });

    const draft = await service.createDraft(
      {
        title: 'Deploy Production Telemetry Collector',
        description: 'Deploy OpenTelemetry collector sidecar with structured trace sampling.',
        category: 'Infrastructure',
        priority: 'High',
      },
      creator1,
    );
    expect(draft.status).toBe('Draft');
    expect(draft.createdBy).toBe(creator1.id);

    const edited = await service.updateDraft(draft.id, { priority: 'Critical' }, creator1);
    expect(edited.priority).toBe('Critical');

    // Creator 2 cannot submit Creator 1's draft
    await expect(service.transition(draft.id, { targetStatus: 'Submitted' }, creator2)).rejects.toBeInstanceOf(ServiceError);

    const submitted = await service.transition(draft.id, { targetStatus: 'Submitted' }, creator1);
    expect(submitted.status).toBe('Submitted');
    expect(submitted.submittedAt).toBeTruthy();

    // Draft edits blocked after submission
    await expect(service.updateDraft(draft.id, { title: 'Late Edit' }, creator1)).rejects.toMatchObject({
      httpStatus: 409,
      code: 'NOT_A_DRAFT',
    });

    const approved = await service.transition(
      draft.id,
      { targetStatus: 'Approved', remarks: 'Verified SLA targets.' },
      reviewer1,
    );
    expect(approved.status).toBe('Approved');
    expect(approved.reviewedBy).toBe(reviewer1.id);
    expect(verifyAuditChain(approved.events).valid).toBe(true);

    // Cannot cancel after approval
    await expect(service.transition(draft.id, { targetStatus: 'Cancelled' }, creator1)).rejects.toMatchObject({
      httpStatus: 409,
      code: 'ALREADY_APPROVED',
    });
  });

  it('supports checklists on Drafts (locked after submit), comments, notifications, and verifiable MIS snapshots', async () => {
    const store = createIsolatedMemoryStore();
    const service = new RequestService(store);

    const draft = await service.createDraft(
      {
        title: 'Security Policy Review Checklist Test',
        description: 'Verify checklist locking and notification generation across roles.',
        category: 'Access & Security',
        priority: 'High',
      },
      creator1,
    );

    const withItem = await service.addChecklistItem(draft.id, 'Peer review completed', creator1);
    expect(withItem.checklist).toHaveLength(1);

    const toggled = await service.toggleChecklistItem(draft.id, withItem.checklist[0].id, true, creator1);
    expect(toggled.checklist[0].done).toBe(true);

    const withComment = await service.addComment(draft.id, 'Please review SLA impact.', creator1);
    expect(withComment.comments).toHaveLength(1);

    await service.transition(draft.id, { targetStatus: 'Submitted' }, creator1);

    // Checklist locked once Submitted
    await expect(service.addChecklistItem(draft.id, 'Late item', creator1)).rejects.toMatchObject({
      httpStatus: 409,
      code: 'NOT_A_DRAFT',
    });

    // Reviewer sees unread notifications for Submitted request
    const notifs = await service.listNotifications(reviewer1);
    expect(notifs.unreadCount).toBeGreaterThan(0);
    await store.markNotificationsRead(
      reviewer1.id,
      notifs.items.map((n) => n.id),
    );
    const afterRead = await service.listNotifications(reviewer1);
    expect(afterRead.unreadCount).toBe(0);

    // Issue and verify MIS snapshot
    const snap = await service.issueMisSnapshot(reviewer1);
    const found = await store.findMisSnapshotByCode(snap.verificationCode);
    expect(found?.refNo).toBe(snap.refNo);
    expect(found?.digest).toBe(snap.digest);
  });

  it('computes accurate dashboard metrics and verifies audit integrity', async () => {
    const service = new RequestService(createIsolatedMemoryStore());
    const metrics = await service.computeMetrics();
    expect(metrics.total).toBe(9);
    expect(metrics.byStatus).toEqual({
      Draft: 2,
      Submitted: 2,
      Approved: 3,
      Rejected: 1,
      Cancelled: 1,
    });
    expect(metrics.approvalRatePct).toBe(75);
    expect(metrics.auditIntegrity.valid).toBe(true);
  });

  it('supports request cloning, RBAC-safe batch transitions, and performance leaderboard scoring', async () => {
    const store = createIsolatedMemoryStore();
    const service = new RequestService(store);

    // Clone rejected req-004 as Creator 1 into a clean Draft
    const cloned = await service.cloneRequest('req-004', creator1);
    expect(cloned.status).toBe('Draft');
    expect(cloned.createdBy).toBe(creator1.id);
    expect(cloned.title).toContain('(Revised)');

    // Batch approve mix of Submitted (req-002) and Draft (req-003) as Reviewer
    const batch = await service.batchTransition(['req-002', 'req-003'], 'Approved', 'Batch SLA verified.', reviewer1);
    expect(batch.succeeded.map((r) => r.id)).toEqual(['req-002']);
    expect(batch.failed).toHaveLength(1);
    expect(batch.failed[0].code).toBe('INVALID_TRANSITION');

    // Performance report ranks users and computes departments & Hall of Fame
    const [requests, users] = await Promise.all([store.listRequests(), store.listUsers()]);
    const perf = computePerformanceReport(requests, users);
    expect(perf.leaderboard).toHaveLength(4);
    expect(perf.departments.length).toBeGreaterThanOrEqual(4);
    expect(perf.hallOfFame.length).toBeGreaterThanOrEqual(3);
  });

  it('supports operational Cells directory and Reviewer-gated Cell video briefings', () => {
    resetCellsRegistry();
    expect(listCells('active')).toHaveLength(5);

    const created = createCellVideo(
      {
        cellId: 'cell-platform',
        month: '2026-12',
        title: 'API Gateway Telemetry Monthly Briefing',
        achieved: 'Completed OpenTelemetry collector rollout cleanly.',
        fellShort: 'Minor webhook cleanup delayed.',
        nextMonth: 'Launch automated burn-rate alerts.',
      },
      creator1,
    );
    expect(created.status).toBe('Pending Review');

    expect(() => reviewCellVideo(created.id, 'Approved', 'Looks great.', creator1)).toThrow(/FORBIDDEN_ROLE/);
    expect(() => reviewCellVideo(created.id, 'Needs Revision', 'no', reviewer1)).toThrow(/REMARKS_REQUIRED/);

    const approved = reviewCellVideo(created.id, 'Approved', 'Verified metrics and clarity.', reviewer1);
    expect(approved.status).toBe('Approved');
    expect(approved.reviewedByName).toBe(reviewer1.name);
  });
});
