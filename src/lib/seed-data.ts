import type { AuditEvent, User, WorkflowRequest } from './types';
import { computeAuditHash, GENESIS_HASH } from './workflow';

export const SEED_USERS: User[] = [
  {
    id: 'usr-creator-1',
    name: 'Aarav Mehta',
    email: 'aarav.mehta@prewise.demo',
    role: 'Creator',
    designation: 'Senior Full Stack Engineer',
    department: 'Platform Engineering',
  },
  {
    id: 'usr-creator-2',
    name: 'Neha Kapoor',
    email: 'neha.kapoor@prewise.demo',
    role: 'Creator',
    designation: 'Cloud Operations Lead',
    department: 'Infrastructure & SRE',
  },
  {
    id: 'usr-reviewer-1',
    name: 'Rohan Sharma',
    email: 'rohan.sharma@prewise.demo',
    role: 'Reviewer',
    designation: 'Director of Engineering',
    department: 'Architecture & Governance',
  },
  {
    id: 'usr-reviewer-2',
    name: 'Priya Nair',
    email: 'priya.nair@prewise.demo',
    role: 'Reviewer',
    designation: 'Head of Security & Finance',
    department: 'Compliance & Risk',
  },
];

function buildEvent(
  prevHash: string,
  seq: number,
  partial: Omit<AuditEvent, 'id' | 'seq' | 'prevHash' | 'hash'>,
): AuditEvent {
  const base: Omit<AuditEvent, 'hash'> = {
    id: `evt-seed-${partial.requestId}-${seq}`,
    seq,
    prevHash,
    ...partial,
  };
  return { ...base, hash: computeAuditHash(base) };
}

export function createSeedRequests(): WorkflowRequest[] {
  const req1Events: AuditEvent[] = [];
  req1Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-001',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: 'Initial draft prepared from architecture RFC.',
      at: '2026-12-16T09:15:00.000Z',
    }),
  );
  req1Events.push(
    buildEvent(req1Events[0].hash, 2, {
      requestId: 'req-001',
      action: 'SUBMITTED',
      fromStatus: 'Draft',
      toStatus: 'Submitted',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: 'Ready for production cluster review.',
      at: '2026-12-16T10:30:00.000Z',
    }),
  );
  req1Events.push(
    buildEvent(req1Events[1].hash, 3, {
      requestId: 'req-001',
      action: 'APPROVED',
      fromStatus: 'Submitted',
      toStatus: 'Approved',
      actorId: 'usr-reviewer-1',
      actorName: 'Rohan Sharma',
      actorRole: 'Reviewer',
      remarks: 'Approved with read-replica failover verified.',
      at: '2026-12-16T14:20:00.000Z',
    }),
  );

  const req2Events: AuditEvent[] = [];
  req2Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-002',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-2',
      actorName: 'Neha Kapoor',
      actorRole: 'Creator',
      remarks: null,
      at: '2026-12-16T11:00:00.000Z',
    }),
  );
  req2Events.push(
    buildEvent(req2Events[0].hash, 2, {
      requestId: 'req-002',
      action: 'SUBMITTED',
      fromStatus: 'Draft',
      toStatus: 'Submitted',
      actorId: 'usr-creator-2',
      actorName: 'Neha Kapoor',
      actorRole: 'Creator',
      remarks: 'SOC2 quarterly key rotation window requested.',
      at: '2026-12-16T12:15:00.000Z',
    }),
  );

  const req3Events: AuditEvent[] = [];
  req3Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-003',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: null,
      at: '2026-12-17T04:30:00.000Z',
    }),
  );

  const req4Events: AuditEvent[] = [];
  req4Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-004',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-2',
      actorName: 'Neha Kapoor',
      actorRole: 'Creator',
      remarks: null,
      at: '2026-12-15T08:40:00.000Z',
    }),
  );
  req4Events.push(
    buildEvent(req4Events[0].hash, 2, {
      requestId: 'req-004',
      action: 'SUBMITTED',
      fromStatus: 'Draft',
      toStatus: 'Submitted',
      actorId: 'usr-creator-2',
      actorName: 'Neha Kapoor',
      actorRole: 'Creator',
      remarks: 'Submitted for Q1 budget sign-off.',
      at: '2026-12-15T09:10:00.000Z',
    }),
  );
  req4Events.push(
    buildEvent(req4Events[1].hash, 3, {
      requestId: 'req-004',
      action: 'REJECTED',
      fromStatus: 'Submitted',
      toStatus: 'Rejected',
      actorId: 'usr-reviewer-2',
      actorName: 'Priya Nair',
      actorRole: 'Reviewer',
      remarks: 'Missing comparative vendor quotes and cost-center breakdown.',
      at: '2026-12-15T16:45:00.000Z',
    }),
  );

  const req5Events: AuditEvent[] = [];
  req5Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-005',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: null,
      at: '2026-12-14T10:00:00.000Z',
    }),
  );
  req5Events.push(
    buildEvent(req5Events[0].hash, 2, {
      requestId: 'req-005',
      action: 'CANCELLED',
      fromStatus: 'Draft',
      toStatus: 'Cancelled',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: 'Consolidated into parent multi-region rollout RFC.',
      at: '2026-12-14T15:20:00.000Z',
    }),
  );

  // req-006: Submitted (Priority High, Overdue SLA for demo watchlist)
  const req6Events: AuditEvent[] = [];
  req6Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-006',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: 'Zero-trust VPN gateway migration draft initialized.',
      at: '2026-12-14T08:00:00.000Z',
    }),
  );
  req6Events.push(
    buildEvent(req6Events[0].hash, 2, {
      requestId: 'req-006',
      action: 'SUBMITTED',
      fromStatus: 'Draft',
      toStatus: 'Submitted',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: 'Awaiting security architecture approval prior to cutover.',
      at: '2026-12-15T10:00:00.000Z',
    }),
  );

  // req-007: Approved (Budget & Procurement, Priya Nair fast turnaround)
  const req7Events: AuditEvent[] = [];
  req7Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-007',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-2',
      actorName: 'Neha Kapoor',
      actorRole: 'Creator',
      remarks: 'CDN & Edge WAF annual commit budget request.',
      at: '2026-12-15T11:00:00.000Z',
    }),
  );
  req7Events.push(
    buildEvent(req7Events[0].hash, 2, {
      requestId: 'req-007',
      action: 'SUBMITTED',
      fromStatus: 'Draft',
      toStatus: 'Submitted',
      actorId: 'usr-creator-2',
      actorName: 'Neha Kapoor',
      actorRole: 'Creator',
      remarks: 'Two competitive quotes and finance cost-center attached.',
      at: '2026-12-15T11:30:00.000Z',
    }),
  );
  req7Events.push(
    buildEvent(req7Events[1].hash, 3, {
      requestId: 'req-007',
      action: 'APPROVED',
      fromStatus: 'Submitted',
      toStatus: 'Approved',
      actorId: 'usr-reviewer-2',
      actorName: 'Priya Nair',
      actorRole: 'Reviewer',
      remarks: 'Competitive 18% enterprise discount verified within Q4 budget envelope.',
      at: '2026-12-15T13:15:00.000Z',
    }),
  );

  // req-008: Approved (Product & Engineering, Rohan Sharma)
  const req8Events: AuditEvent[] = [];
  req8Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-008',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: 'OpenTelemetry distributed tracing rollout.',
      at: '2026-12-13T09:00:00.000Z',
    }),
  );
  req8Events.push(
    buildEvent(req8Events[0].hash, 2, {
      requestId: 'req-008',
      action: 'SUBMITTED',
      fromStatus: 'Draft',
      toStatus: 'Submitted',
      actorId: 'usr-creator-1',
      actorName: 'Aarav Mehta',
      actorRole: 'Creator',
      remarks: 'Overhead benchmarked at <1.2% CPU in staging.',
      at: '2026-12-13T10:10:00.000Z',
    }),
  );
  req8Events.push(
    buildEvent(req8Events[1].hash, 3, {
      requestId: 'req-008',
      action: 'APPROVED',
      fromStatus: 'Submitted',
      toStatus: 'Approved',
      actorId: 'usr-reviewer-1',
      actorName: 'Rohan Sharma',
      actorRole: 'Reviewer',
      remarks: 'Approved for gradual 10% -> 100% production tail sampling.',
      at: '2026-12-13T12:45:00.000Z',
    }),
  );

  // req-009: Draft (Operations, Neha Kapoor)
  const req9Events: AuditEvent[] = [];
  req9Events.push(
    buildEvent(GENESIS_HASH, 1, {
      requestId: 'req-009',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'Draft',
      actorId: 'usr-creator-2',
      actorName: 'Neha Kapoor',
      actorRole: 'Creator',
      remarks: 'Quarterly Multi-Region DR Failover Game-Day plan.',
      at: '2026-12-17T14:10:00.000Z',
    }),
  );

  return [
    {
      id: 'req-001',
      code: 'REQ-2026-001',
      title: 'Provision Supabase Read-Replica & Connection Pooling',
      description:
        'Enable PgBouncer transaction pooling and provision a dedicated read-replica in ap-south-1 to isolate analytical dashboard queries from OLTP writes.',
      category: 'Infrastructure',
      priority: 'High',
      status: 'Approved',
      createdBy: 'usr-creator-1',
      createdByName: 'Aarav Mehta',
      reviewedBy: 'usr-reviewer-1',
      reviewedByName: 'Rohan Sharma',
      reviewRemarks: 'Approved with read-replica failover verified.',
      cancellationReason: null,
      estimatedCostUsd: 1450,
      dueDate: '2026-12-22',
      extractedMeta: {
        summary: 'Add read-replica and PgBouncer pooling to isolate analytics load from primary DB.',
        suggestedCategory: 'Infrastructure',
        suggestedPriority: 'High',
        estimatedImpact: 'Reduces p95 API latency under reporting load.',
        actionItems: ['Provision replica instance', 'Enable transaction pooling', 'Verify failover healthcheck'],
        tags: ['database', 'supabase', 'infrastructure'],
        confidence: 0.92,
        source: 'heuristic',
      },
      checklist: [
        { id: 'chk-101', label: 'Benchmark current analytics query latency', done: true, doneByName: 'Aarav Mehta', doneAt: '2026-12-16T09:40:00.000Z' },
        { id: 'chk-102', label: 'Confirm PgBouncer transaction mode compatibility', done: true, doneByName: 'Aarav Mehta', doneAt: '2026-12-16T10:15:00.000Z' },
      ],
      comments: [
        {
          id: 'cmt-101',
          authorId: 'usr-creator-1',
          authorName: 'Aarav Mehta',
          authorRole: 'Creator',
          body: 'Replica lag stayed under 120ms during staging load test.',
          at: '2026-12-16T10:35:00.000Z',
        },
        {
          id: 'cmt-102',
          authorId: 'usr-reviewer-1',
          authorName: 'Rohan Sharma',
          authorRole: 'Reviewer',
          body: 'Great benchmark numbers. Proceeding with approval for production.',
          at: '2026-12-16T14:18:00.000Z',
        },
      ],
      createdAt: '2026-12-16T09:15:00.000Z',
      updatedAt: '2026-12-16T14:20:00.000Z',
      submittedAt: '2026-12-16T10:30:00.000Z',
      decidedAt: '2026-12-16T14:20:00.000Z',
      events: req1Events,
    },
    {
      id: 'req-002',
      code: 'REQ-2026-002',
      title: 'Rotate Production KMS Signing Keys & Audit RBAC Policies',
      description:
        'Execute Q4 rotation of API signing secrets and enforce strict role-based policy checks across all workflow mutation endpoints.',
      category: 'Access & Security',
      priority: 'Critical',
      status: 'Submitted',
      createdBy: 'usr-creator-2',
      createdByName: 'Neha Kapoor',
      reviewedBy: null,
      reviewedByName: null,
      reviewRemarks: null,
      cancellationReason: null,
      estimatedCostUsd: 0,
      dueDate: '2026-12-19',
      extractedMeta: {
        summary: 'Rotate KMS signing secrets and enforce RBAC audit checks before Q4 freeze.',
        suggestedCategory: 'Access & Security',
        suggestedPriority: 'Critical',
        estimatedImpact: 'Prevents stale credential exposure across production services.',
        actionItems: ['Stage dual-key verification', 'Rotate KMS key pair', 'Verify RBAC test suite'],
        tags: ['security', 'rbac', 'audit'],
        confidence: 0.95,
        source: 'heuristic',
      },
      checklist: [
        { id: 'chk-201', label: 'Stage secondary KMS key in key ring', done: true, doneByName: 'Neha Kapoor', doneAt: '2026-12-16T11:30:00.000Z' },
        { id: 'chk-202', label: 'Verify zero downtime on token verification', done: true, doneByName: 'Neha Kapoor', doneAt: '2026-12-16T12:00:00.000Z' },
      ],
      comments: [
        {
          id: 'cmt-201',
          authorId: 'usr-creator-2',
          authorName: 'Neha Kapoor',
          authorRole: 'Creator',
          body: 'Maintenance window scheduled for Saturday 02:00 IST. Ready for security review.',
          at: '2026-12-16T12:18:00.000Z',
        },
      ],
      createdAt: '2026-12-16T11:00:00.000Z',
      updatedAt: '2026-12-16T12:15:00.000Z',
      submittedAt: '2026-12-16T12:15:00.000Z',
      decidedAt: null,
      events: req2Events,
    },
    {
      id: 'req-003',
      code: 'REQ-2026-003',
      title: 'Structured LLM Intake Pipeline for Support Escalations',
      description:
        'Integrate Zod-validated JSON extraction on incoming customer escalation emails to auto-classify priority, cost impact, and suggested owner before review.',
      category: 'Product & Engineering',
      priority: 'Medium',
      status: 'Draft',
      createdBy: 'usr-creator-1',
      createdByName: 'Aarav Mehta',
      reviewedBy: null,
      reviewedByName: null,
      reviewRemarks: null,
      cancellationReason: null,
      estimatedCostUsd: 350,
      dueDate: '2026-12-28',
      extractedMeta: {
        summary: 'Auto-extract structured request metadata from escalation notes using Zod schemas.',
        suggestedCategory: 'Product & Engineering',
        suggestedPriority: 'Medium',
        estimatedImpact: 'Cuts manual triage time by ~40% for Creators.',
        actionItems: ['Add /api/requests/extract route', 'Validate LLM JSON with Zod', 'Provide offline heuristic fallback'],
        tags: ['llm', 'api', 'intake'],
        confidence: 0.89,
        source: 'heuristic',
      },
      checklist: [
        { id: 'chk-301', label: 'Define Zod output schema for extraction', done: true, doneByName: 'Aarav Mehta', doneAt: '2026-12-17T04:45:00.000Z' },
        { id: 'chk-302', label: 'Add deterministic offline heuristic fallback', done: false, doneByName: null, doneAt: null },
      ],
      comments: [],
      createdAt: '2026-12-17T04:30:00.000Z',
      updatedAt: '2026-12-17T04:30:00.000Z',
      submittedAt: null,
      decidedAt: null,
      events: req3Events,
    },
    {
      id: 'req-004',
      code: 'REQ-2026-004',
      title: 'Annual Observability & APM Vendor License Renewal',
      description:
        'Renew enterprise APM and log retention tier for 12 months covering 18 microservices and frontend RUM telemetry.',
      category: 'Budget & Procurement',
      priority: 'High',
      status: 'Rejected',
      createdBy: 'usr-creator-2',
      createdByName: 'Neha Kapoor',
      reviewedBy: 'usr-reviewer-2',
      reviewedByName: 'Priya Nair',
      reviewRemarks: 'Missing comparative vendor quotes and cost-center breakdown.',
      cancellationReason: null,
      estimatedCostUsd: 18500,
      dueDate: '2026-12-24',
      extractedMeta: null,
      checklist: [],
      comments: [
        {
          id: 'cmt-401',
          authorId: 'usr-reviewer-2',
          authorName: 'Priya Nair',
          authorRole: 'Reviewer',
          body: 'Please submit a new request with at least two competitive vendor quotes attached.',
          at: '2026-12-15T16:46:00.000Z',
        },
      ],
      createdAt: '2026-12-15T08:40:00.000Z',
      updatedAt: '2026-12-15T16:45:00.000Z',
      submittedAt: '2026-12-15T09:10:00.000Z',
      decidedAt: '2026-12-15T16:45:00.000Z',
      events: req4Events,
    },
    {
      id: 'req-005',
      code: 'REQ-2026-005',
      title: 'Temporary Staging Sandbox for Legacy Webhook Migration',
      description:
        'Spin up ephemeral staging environment for webhook v1 -> v2 migration tests.',
      category: 'Operations',
      priority: 'Low',
      status: 'Cancelled',
      createdBy: 'usr-creator-1',
      createdByName: 'Aarav Mehta',
      reviewedBy: null,
      reviewedByName: null,
      reviewRemarks: null,
      cancellationReason: 'Consolidated into parent multi-region rollout RFC.',
      estimatedCostUsd: 120,
      dueDate: '2026-12-20',
      extractedMeta: null,
      checklist: [],
      comments: [],
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T15:20:00.000Z',
      submittedAt: null,
      decidedAt: null,
      events: req5Events,
    },
    {
      id: 'req-006',
      code: 'REQ-2026-006',
      title: 'Zero-Trust WireGuard VPN & SSO Conditional Access Cutover',
      description:
        'Migrate engineering bastion access from legacy IP-allowlist VPN to device-posture verified WireGuard tunnels integrated with corporate Okta SSO.',
      category: 'Access & Security',
      priority: 'High',
      status: 'Submitted',
      createdBy: 'usr-creator-1',
      createdByName: 'Aarav Mehta',
      reviewedBy: null,
      reviewedByName: null,
      reviewRemarks: null,
      cancellationReason: null,
      estimatedCostUsd: 780,
      dueDate: '2026-12-17',
      extractedMeta: {
        summary: 'Enforce Zero-Trust device-posture SSO tunnels and retire static bastion IP allowlists.',
        suggestedCategory: 'Access & Security',
        suggestedPriority: 'High',
        estimatedImpact: 'Eliminates static SSH key exposure across 14 production VPCs.',
        actionItems: ['Verify Okta OIDC posture claims', 'Run split-tunnel DNS tests', 'Decommission legacy bastion SG'],
        tags: ['security', 'sso', 'zero-trust'],
        confidence: 0.94,
        source: 'heuristic',
        riskLevel: 'High',
        complianceFlags: ['SOC2 / Access Control Review', 'Production Change Governance'],
      },
      checklist: [
        { id: 'chk-601', label: 'Okta SSO OIDC posture claims validated in staging', done: true, doneByName: 'Aarav Mehta', doneAt: '2026-12-15T09:10:00.000Z' },
        { id: 'chk-602', label: 'Emergency break-glass recovery account tested', done: true, doneByName: 'Aarav Mehta', doneAt: '2026-12-15T09:40:00.000Z' },
      ],
      comments: [
        {
          id: 'cmt-601',
          authorId: 'usr-creator-1',
          authorName: 'Aarav Mehta',
          authorRole: 'Creator',
          body: 'Cutover playbook tested cleanly with 8 pilot engineers; SLA due window needs urgent review.',
          at: '2026-12-16T08:30:00.000Z',
        },
      ],
      createdAt: '2026-12-14T08:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
      submittedAt: '2026-12-15T10:00:00.000Z',
      decidedAt: null,
      events: req6Events,
    },
    {
      id: 'req-007',
      code: 'REQ-2026-007',
      title: 'Edge WAF & Global CDN Enterprise Commit Expansion',
      description:
        'Lock 12-month enterprise rate for managed WAF rulesets, DDoS L7 rate limiting, and Asia-Pacific PoP bandwidth burst allowance.',
      category: 'Budget & Procurement',
      priority: 'Medium',
      status: 'Approved',
      createdBy: 'usr-creator-2',
      createdByName: 'Neha Kapoor',
      reviewedBy: 'usr-reviewer-2',
      reviewedByName: 'Priya Nair',
      reviewRemarks: 'Competitive 18% enterprise discount verified within Q4 budget envelope.',
      cancellationReason: null,
      estimatedCostUsd: 6200,
      dueDate: '2026-12-23',
      extractedMeta: {
        summary: 'Approve annual Edge WAF & CDN commit with 18% negotiated enterprise discount.',
        suggestedCategory: 'Budget & Procurement',
        suggestedPriority: 'Medium',
        estimatedImpact: 'Reduces annual CDN overage spend by ~$4,100 and hardens L7 mitigation.',
        actionItems: ['Execute vendor addendum', 'Apply custom rate-limit rulesets', 'Attach invoice to Finance ledger'],
        tags: ['budget', 'cdn', 'waf'],
        confidence: 0.91,
        source: 'heuristic',
        riskLevel: 'High',
        complianceFlags: ['Finance Spend >= $5k Gate'],
      },
      checklist: [
        { id: 'chk-701', label: 'Two competitive vendor quotes attached', done: true, doneByName: 'Neha Kapoor', doneAt: '2026-12-15T11:15:00.000Z' },
        { id: 'chk-702', label: 'Cost-center INF-2026-Q4 verified', done: true, doneByName: 'Neha Kapoor', doneAt: '2026-12-15T11:25:00.000Z' },
      ],
      comments: [],
      createdAt: '2026-12-15T11:00:00.000Z',
      updatedAt: '2026-12-15T13:15:00.000Z',
      submittedAt: '2026-12-15T11:30:00.000Z',
      decidedAt: '2026-12-15T13:15:00.000Z',
      events: req7Events,
    },
    {
      id: 'req-008',
      code: 'REQ-2026-008',
      title: 'Distributed OpenTelemetry Collector & Tail-Sampling Rollout',
      description:
        'Deploy OpenTelemetry gateway collectors across Kubernetes ingress tiers with error-first tail sampling and SLO burn-rate dashboards.',
      category: 'Product & Engineering',
      priority: 'High',
      status: 'Approved',
      createdBy: 'usr-creator-1',
      createdByName: 'Aarav Mehta',
      reviewedBy: 'usr-reviewer-1',
      reviewedByName: 'Rohan Sharma',
      reviewRemarks: 'Approved for gradual 10% -> 100% production tail sampling.',
      cancellationReason: null,
      estimatedCostUsd: 540,
      dueDate: '2026-12-21',
      extractedMeta: {
        summary: 'Enable OTel distributed tracing with tail sampling for sub-second incident root-cause triage.',
        suggestedCategory: 'Product & Engineering',
        suggestedPriority: 'High',
        estimatedImpact: 'Cuts MTTR on distributed API bottlenecks by ~35%.',
        actionItems: ['Deploy daemonset collectors', 'Configure error tail-sampling rules', 'Publish SLO Grafana boards'],
        tags: ['telemetry', 'api', 'engineering'],
        confidence: 0.9,
        source: 'heuristic',
        riskLevel: 'Medium',
        complianceFlags: ['Production Change Governance'],
      },
      checklist: [
        { id: 'chk-801', label: 'Measure collector CPU & memory overhead in staging', done: true, doneByName: 'Aarav Mehta', doneAt: '2026-12-13T09:50:00.000Z' },
      ],
      comments: [],
      createdAt: '2026-12-13T09:00:00.000Z',
      updatedAt: '2026-12-13T12:45:00.000Z',
      submittedAt: '2026-12-13T10:10:00.000Z',
      decidedAt: '2026-12-13T12:45:00.000Z',
      events: req8Events,
    },
    {
      id: 'req-009',
      code: 'REQ-2026-009',
      title: 'Q4 Multi-Region Disaster Recovery Game-Day & Runbook Sign-off',
      description:
        'Execute scheduled regional failover rehearsal verifying automated DNS shift, database replica promotion < 120s, and on-call escalation matrix.',
      category: 'Operations',
      priority: 'Medium',
      status: 'Draft',
      createdBy: 'usr-creator-2',
      createdByName: 'Neha Kapoor',
      reviewedBy: null,
      reviewedByName: null,
      reviewRemarks: null,
      cancellationReason: null,
      estimatedCostUsd: 400,
      dueDate: '2026-12-27',
      extractedMeta: {
        summary: 'Rehearse multi-region DR failover under 120s RTO and update operational runbooks.',
        suggestedCategory: 'Operations',
        suggestedPriority: 'Medium',
        estimatedImpact: 'Validates Q4 business continuity posture ahead of SOC2 renewal.',
        actionItems: ['Publish maintenance advisory', 'Time DNS & DB promotion failover', 'Log post-drill runbook diffs'],
        tags: ['operations', 'dr', 'audit'],
        confidence: 0.88,
        source: 'heuristic',
        riskLevel: 'Low',
        complianceFlags: ['Standard Audit Trail'],
      },
      checklist: [
        { id: 'chk-901', label: 'Notify SRE & Customer Support of rehearsal slot', done: true, doneByName: 'Neha Kapoor', doneAt: '2026-12-17T14:25:00.000Z' },
        { id: 'chk-902', label: 'Dry-run replica promotion script in sandbox', done: false, doneByName: null, doneAt: null },
      ],
      comments: [],
      createdAt: '2026-12-17T14:10:00.000Z',
      updatedAt: '2026-12-17T14:10:00.000Z',
      submittedAt: null,
      decidedAt: null,
      events: req9Events,
    },
  ];
}
