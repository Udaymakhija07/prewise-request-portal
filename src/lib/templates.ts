import type { Category, Priority } from './types';

export interface RequestBlueprint {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  category: Category;
  priority: Priority;
  slaTargetHours: number;
  defaultDueDays: number;
  estimatedCostUsd: number | null;
  riskTier: 'Low' | 'Medium' | 'High';
  titleTemplate: string;
  descriptionTemplate: string;
  checklist: string[];
  tags: string[];
  policyNote: string;
}

export interface GovernancePolicyRule {
  id: string;
  title: string;
  scope: string;
  rule: string;
  enforcement: 'Hard API Block' | 'Review Gate' | 'SLA Watch';
  httpCode?: string;
}

export const REQUEST_BLUEPRINTS: RequestBlueprint[] = [
  {
    id: 'bp-soc2-access',
    code: 'SEC-IAM-01',
    name: 'Production Privileged Access & KMS Rotation',
    subtitle: 'Time-bound elevation, key rotation, or SOC2 identity audit remediation.',
    category: 'Access & Security',
    priority: 'Critical',
    slaTargetHours: 12,
    defaultDueDays: 2,
    estimatedCostUsd: 1200,
    riskTier: 'High',
    titleTemplate: 'Production IAM Role & KMS Signing Key Rotation',
    descriptionTemplate:
      'Execute time-bound privileged access review and rotate production KMS/JWT signing keys with dual-control verification. Ensure zero service downtime via staggered key-set rollout.',
    checklist: [
      'Verify dual-custody KMS key policy and backup key escrow',
      'Audit active service tokens and revoke stale credentials',
      'Run staging Canary verification after signing-key rotation',
      'Attach post-rotation SHA-256 verification summary',
    ],
    tags: ['security', 'iam', 'soc2', 'kms'],
    policyNote: 'Critical security changes require Reviewer sign-off and complete checklist readiness.',
  },
  {
    id: 'bp-pg-replica',
    code: 'INF-DB-02',
    name: 'Database Scale-Up & Read-Replica Provisioning',
    subtitle: 'PostgreSQL / Supabase compute upgrade, PgBouncer tuning, or HA failover.',
    category: 'Infrastructure',
    priority: 'High',
    slaTargetHours: 24,
    defaultDueDays: 5,
    estimatedCostUsd: 950,
    riskTier: 'Medium',
    titleTemplate: 'Provision Multi-AZ PostgreSQL Read-Replica & PgBouncer Pool',
    descriptionTemplate:
      'Isolate analytical and MIS reporting workloads from primary OLTP writes by provisioning a dedicated read-replica with PgBouncer transaction pooling and automated failover alerts.',
    checklist: [
      'Benchmark primary IOPS and replication lag under synthetic load',
      'Configure PgBouncer max_client_conn and idle transaction timeouts',
      'Validate automated snapshot restore in isolated staging environment',
    ],
    tags: ['database', 'postgres', 'infrastructure', 'ha'],
    policyNote: 'Monthly recurring infra cost above $500 requires explicit capacity justification.',
  },
  {
    id: 'bp-saas-vendor',
    code: 'FIN-PROC-03',
    name: 'Annual SaaS / Enterprise Vendor Procurement',
    subtitle: 'New software license renewal, seat expansion, or security vendor contract.',
    category: 'Budget & Procurement',
    priority: 'Medium',
    slaTargetHours: 48,
    defaultDueDays: 10,
    estimatedCostUsd: 8400,
    riskTier: 'Medium',
    titleTemplate: 'Annual Enterprise Observability & APM Seat Renewal',
    descriptionTemplate:
      'Renew annual enterprise license bundle covering production APM tracing, synthetic uptime probes, and log retention for 45 engineering seats with negotiated 14% multi-year discount.',
    checklist: [
      'Attach competitive vendor quote comparison (minimum 2 quotes)',
      'Confirm DPA & SOC2 Type II report validity with Legal/Compliance',
      'Verify FY budget cost-center code and seat utilization >= 85%',
    ],
    tags: ['budget', 'procurement', 'vendor', 'finance'],
    policyNote: 'Spend >= $5,000 must include vendor comparison and Finance Reviewer approval.',
  },
  {
    id: 'bp-llm-gateway',
    code: 'ENG-AI-04',
    name: 'LLM Extraction Pipeline & Quota Expansion',
    subtitle: 'Model rollout, structured-output schema update, or rate-limit increase.',
    category: 'Product & Engineering',
    priority: 'High',
    slaTargetHours: 24,
    defaultDueDays: 4,
    estimatedCostUsd: 650,
    riskTier: 'Low',
    titleTemplate: 'Deploy Zod-Validated Structured LLM Intake Gateway v2',
    descriptionTemplate:
      'Promote the structured extraction microservice with strict JSON schema validation, deterministic offline fallback, latency telemetry, and per-tenant token budget caps.',
    checklist: [
      'Confirm 100% Zod schema validation coverage on malformed LLM payloads',
      'Verify graceful fallback to deterministic extractor when quota expires',
      'Enable P95 latency and token-spend alerts in observability dashboard',
    ],
    tags: ['llm', 'api', 'engineering', 'schema'],
    policyNote: 'Production AI endpoints must enforce schema validation and cost ceilings.',
  },
  {
    id: 'bp-dr-drill',
    code: 'OPS-DR-05',
    name: 'Quarterly Disaster Recovery & Failover Drill',
    subtitle: 'Cross-region recovery rehearsal, RTO/RPO audit, and runbook sign-off.',
    category: 'Operations',
    priority: 'Medium',
    slaTargetHours: 36,
    defaultDueDays: 7,
    estimatedCostUsd: 400,
    riskTier: 'Low',
    titleTemplate: 'Q4 Cross-Region Failover Rehearsal & Runbook Audit',
    descriptionTemplate:
      'Conduct scheduled game-day failover exercise validating database promotion under 120 seconds, DNS propagation, and incident commander escalation SLAs.',
    checklist: [
      'Publish maintenance window advisory to internal stakeholders',
      'Record actual RTO and RPO timestamps during region failover',
      'Update post-drill corrective action items in Operations ledger',
    ],
    tags: ['operations', 'audit', 'dr', 'sla'],
    policyNote: 'Operational drills require pre-approved maintenance window before execution.',
  },
  {
    id: 'bp-emergency-patch',
    code: 'SEC-PAT-06',
    name: 'Zero-Day Dependency Patch & Emergency Hotfix',
    subtitle: 'Fast-track security advisory patch across core runtime dependencies.',
    category: 'Access & Security',
    priority: 'Critical',
    slaTargetHours: 6,
    defaultDueDays: 1,
    estimatedCostUsd: 0,
    riskTier: 'High',
    titleTemplate: 'Emergency CVE Security Patch Rollout Across API Gateway',
    descriptionTemplate:
      'Apply upstream security advisory patches for authentication middleware and container base images, backed by automated regression suite verification.',
    checklist: [
      'Verify CVE remediation with container vulnerability scanner',
      'Pass full Vitest RBAC & state-machine regression suite',
      'Confirm zero error spike in canary rollout for 30 minutes',
    ],
    tags: ['security', 'urgent', 'deployment', 'cve'],
    policyNote: 'Fast-track SLA: 6-hour target review window with mandatory regression proof.',
  },
];

export const GOVERNANCE_POLICIES: GovernancePolicyRule[] = [
  {
    id: 'pol-rbac-split',
    title: 'Strict Creator / Reviewer Separation of Duties',
    scope: 'All lifecycle transitions',
    rule: 'Only the owning Creator can edit, submit, or cancel their request. Only Reviewers can Approve or Reject Submitted requests.',
    enforcement: 'Hard API Block',
    httpCode: '403 FORBIDDEN_ROLE / FORBIDDEN_OWNER',
  },
  {
    id: 'pol-state-machine',
    title: 'Centralized State-Machine Integrity',
    scope: 'Draft -> Submitted -> Approved | Rejected',
    rule: 'Drafts cannot skip directly to Approved/Rejected. Approved requests are immutable and cannot be Cancelled or modified.',
    enforcement: 'Hard API Block',
    httpCode: '409 INVALID_TRANSITION / ALREADY_APPROVED',
  },
  {
    id: 'pol-rejection-reason',
    title: 'Mandatory Structured Rejection Rationale',
    scope: 'Submitted -> Rejected',
    rule: 'Reviewers must supply at least 10 characters of actionable remarks when rejecting a request so the Creator can clone and remediate.',
    enforcement: 'Hard API Block',
    httpCode: '400 REMARKS_REQUIRED',
  },
  {
    id: 'pol-checklist-lock',
    title: 'Post-Submission Scope & Checklist Freeze',
    scope: 'Submitted, Approved, Rejected, Cancelled',
    rule: 'Once submitted, core request attributes and verification checklist items lock to preserve review integrity; collaboration continues via comments.',
    enforcement: 'Review Gate',
    httpCode: '409 NOT_A_DRAFT',
  },
  {
    id: 'pol-sla-watch',
    title: 'Priority-Tiered Review SLA Targets',
    scope: 'Submitted queue',
    rule: 'Critical: 12h target | High: 24h target | Medium: 48h target | Low: 72h target. Overdue items escalate to top of My Workspace & MIS KPIs.',
    enforcement: 'SLA Watch',
  },
];

export function getBlueprintById(id: string | null | undefined): RequestBlueprint | undefined {
  if (!id) return undefined;
  return REQUEST_BLUEPRINTS.find((b) => b.id === id || b.code === id);
}
