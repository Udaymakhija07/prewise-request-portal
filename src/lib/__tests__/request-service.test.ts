import { describe, expect, it } from 'vitest';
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

  it('computes accurate dashboard metrics and verifies audit integrity', async () => {
    const service = new RequestService(createIsolatedMemoryStore());
    const metrics = await service.computeMetrics();
    expect(metrics.total).toBe(5);
    expect(metrics.byStatus).toEqual({
      Draft: 1,
      Submitted: 1,
      Approved: 1,
      Rejected: 1,
      Cancelled: 1,
    });
    expect(metrics.approvalRatePct).toBe(50);
    expect(metrics.auditIntegrity.valid).toBe(true);
  });
});
