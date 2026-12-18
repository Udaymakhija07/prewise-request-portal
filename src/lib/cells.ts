import { randomUUID } from 'node:crypto';
import type { Category, User } from './types';

export interface CellGoal {
  id: string;
  title: string;
  target: string;
  progressPct: number;
  status: 'On Track' | 'At Risk' | 'Completed';
}

export interface GovernanceCell {
  id: string;
  code: string;
  name: string;
  mission: string;
  category: Category;
  headUserId: string;
  headName: string;
  sponsorName: string;
  fiscalYear: string;
  active: boolean;
  memberCount: number;
  budgetAllocatedUsd: number;
  goals: CellGoal[];
}

export interface VideoChapter {
  atSec: number;
  heading: string;
  bullet: string;
}

export interface CellVideoBriefing {
  id: string;
  cellId: string;
  cellCode: string;
  cellName: string;
  month: string;
  title: string;
  presenterId: string;
  presenterName: string;
  status: 'Pending Review' | 'Approved' | 'Needs Revision';
  reviewedByName: string | null;
  reviewRemarks: string | null;
  durationSec: number;
  views: number;
  achieved: string;
  fellShort: string;
  nextMonth: string;
  mediaUrl: string | null;
  chapters: VideoChapter[];
  createdAt: string;
}

const INITIAL_CELLS: GovernanceCell[] = [
  {
    id: 'cell-platform',
    code: 'CELL-PLT',
    name: 'Platform Core & API Gateway Cell',
    mission: 'Own state-machine correctness, zero-trust RBAC middleware, and sub-50ms core API latency.',
    category: 'Product & Engineering',
    headUserId: 'usr-creator-1',
    headName: 'Aarav Mehta',
    sponsorName: 'Rohan Sharma',
    fiscalYear: 'FY 2026-27',
    active: true,
    memberCount: 11,
    budgetAllocatedUsd: 24000,
    goals: [
      { id: 'cg-1', title: '100% centralized Zod & transition validation coverage', target: '100% routes', progressPct: 100, status: 'Completed' },
      { id: 'cg-2', title: 'OpenTelemetry tail-sampling across API edge', target: '100% traffic', progressPct: 82, status: 'On Track' },
      { id: 'cg-3', title: 'Reduce median request turnaround SLA under 6 hours', target: '< 6.0 hrs', progressPct: 90, status: 'On Track' },
    ],
  },
  {
    id: 'cell-infra',
    code: 'CELL-SRE',
    name: 'Cloud Infrastructure & SRE Cell',
    mission: 'Deliver multi-AZ PostgreSQL resilience, PgBouncer pooling, and quarterly game-day disaster recovery.',
    category: 'Infrastructure',
    headUserId: 'usr-creator-2',
    headName: 'Neha Kapoor',
    sponsorName: 'Rohan Sharma',
    fiscalYear: 'FY 2026-27',
    active: true,
    memberCount: 8,
    budgetAllocatedUsd: 42500,
    goals: [
      { id: 'cg-4', title: 'Provision production ap-south-1 read-replica failover', target: '< 120s RTO', progressPct: 100, status: 'Completed' },
      { id: 'cg-5', title: 'Q4 Multi-Region Failover Game-Day rehearsal', target: 'Dec 27, 2026', progressPct: 55, status: 'On Track' },
    ],
  },
  {
    id: 'cell-sec',
    code: 'CELL-SEC',
    name: 'Security, IAM & SOC2 Trust Cell',
    mission: 'Enforce KMS key rotation, conditional SSO device posture, and tamper-evident SHA-256 audit chains.',
    category: 'Access & Security',
    headUserId: 'usr-reviewer-2',
    headName: 'Priya Nair',
    sponsorName: 'Priya Nair',
    fiscalYear: 'FY 2026-27',
    active: true,
    memberCount: 6,
    budgetAllocatedUsd: 18000,
    goals: [
      { id: 'cg-6', title: 'Zero-Trust WireGuard bastion migration', target: '14 VPCs', progressPct: 74, status: 'At Risk' },
      { id: 'cg-7', title: 'Quarterly KMS JWT signing key rotation', target: 'Zero downtime', progressPct: 88, status: 'On Track' },
    ],
  },
  {
    id: 'cell-finops',
    code: 'CELL-FIN',
    name: 'Procurement & FinOps Governance Cell',
    mission: 'Standardize SaaS renewals, multi-quote vendor hygiene, and real-time budget envelope forecasting.',
    category: 'Budget & Procurement',
    headUserId: 'usr-reviewer-2',
    headName: 'Priya Nair',
    sponsorName: 'Rohan Sharma',
    fiscalYear: 'FY 2026-27',
    active: true,
    memberCount: 5,
    budgetAllocatedUsd: 68000,
    goals: [
      { id: 'cg-8', title: 'Achieve >= 15% negotiated savings on annual SaaS commits', target: '15% savings', progressPct: 94, status: 'On Track' },
      { id: 'cg-9', title: 'Mandatory dual-quote enforcement for spend >= $5k', target: '100% requests', progressPct: 78, status: 'On Track' },
    ],
  },
  {
    id: 'cell-ai',
    code: 'CELL-AI',
    name: 'Applied LLM & Automation Cell',
    mission: 'Turn raw email/Slack escalations into strict Zod-validated workflows with deterministic offline fallbacks.',
    category: 'Operations',
    headUserId: 'usr-creator-1',
    headName: 'Aarav Mehta',
    sponsorName: 'Rohan Sharma',
    fiscalYear: 'FY 2026-27',
    active: true,
    memberCount: 7,
    budgetAllocatedUsd: 15500,
    goals: [
      { id: 'cg-10', title: 'Zero hallucinated enum drops on LLM intake endpoint', target: '100% Zod pass', progressPct: 100, status: 'Completed' },
      { id: 'cg-11', title: 'Auto-derive compliance & risk flags on 100% drafts', target: '>= 85% conf.', progressPct: 86, status: 'On Track' },
    ],
  },
];

const INITIAL_VIDEOS: CellVideoBriefing[] = [
  {
    id: 'vid-dec-platform',
    cellId: 'cell-platform',
    cellCode: 'CELL-PLT',
    cellName: 'Platform Core & API Gateway Cell',
    month: '2026-12',
    title: 'December Architecture Briefing: Centralized RBAC & OTel Rollout',
    presenterId: 'usr-creator-1',
    presenterName: 'Aarav Mehta',
    status: 'Approved',
    reviewedByName: 'Rohan Sharma',
    reviewRemarks: 'Clear telemetry walkthrough; approved for organization-wide feed.',
    durationSec: 48,
    views: 42,
    achieved: 'Shipped centralized validateTransition() guardrails, batch transitions, and OpenTelemetry tail sampling with <1.2% CPU overhead.',
    fellShort: 'Two legacy staging webhooks remained un-migrated before freeze and were cleanly consolidated/cancelled.',
    nextMonth: 'Promote v2 distributed tracing alerts and bring median SLA turnaround below 4 hours.',
    mediaUrl: null,
    chapters: [
      { atSec: 0, heading: 'Executive Overview', bullet: 'CELL-PLT December governance health & API reliability summary' },
      { atSec: 12, heading: 'What We Achieved', bullet: 'Centralized RBAC state machine + OpenTelemetry 100% rollout' },
      { atSec: 24, heading: 'Gaps & Mitigations', bullet: 'Deprecated legacy webhook sandbox & eliminated duplicate seed IDs' },
      { atSec: 36, heading: 'Next Sprint Plan', bullet: 'P95 burn-rate SLO alerts + automated MIS snapshot digests' },
    ],
    createdAt: '2026-12-16T15:30:00.000Z',
  },
  {
    id: 'vid-dec-infra',
    cellId: 'cell-infra',
    cellCode: 'CELL-SRE',
    cellName: 'Cloud Infrastructure & SRE Cell',
    month: '2026-12',
    title: 'Read-Replica Failover Benchmarks & Multi-AZ PgBouncer Tuning',
    presenterId: 'usr-creator-2',
    presenterName: 'Neha Kapoor',
    status: 'Approved',
    reviewedByName: 'Rohan Sharma',
    reviewRemarks: 'Replica lag metrics verified under 120ms; approved for internal briefing library.',
    durationSec: 44,
    views: 31,
    achieved: 'Provisioned ap-south-1 analytical read-replica and isolated OLTP writes cleanly via PgBouncer transaction pooling.',
    fellShort: 'Multi-region Game-Day DR drill shifted by 5 days to finalize customer support advisory window.',
    nextMonth: 'Execute live Q4 cross-region failover drill targeting < 120s RTO with post-drill audit sign-off.',
    mediaUrl: null,
    chapters: [
      { atSec: 0, heading: 'Infra Readiness', bullet: 'PostgreSQL primary vs analytical read-replica isolation' },
      { atSec: 11, heading: 'Benchmark Results', bullet: 'Replica lag < 120ms under 5x synthetic MIS analytics bursts' },
      { atSec: 22, heading: 'Schedule Delta', bullet: 'Game-day DR window moved to Dec 27 to avoid Q4 freeze overlap' },
      { atSec: 33, heading: 'Next Actions', bullet: 'Automated DNS cutover verification & RTO audit report' },
    ],
    createdAt: '2026-12-16T18:10:00.000Z',
  },
  {
    id: 'vid-dec-sec',
    cellId: 'cell-sec',
    cellCode: 'CELL-SEC',
    cellName: 'Security, IAM & SOC2 Trust Cell',
    month: '2026-12',
    title: 'Q4 KMS Key Rotation & Zero-Trust WireGuard Bastion Cutover',
    presenterId: 'usr-creator-2',
    presenterName: 'Neha Kapoor',
    status: 'Pending Review',
    reviewedByName: null,
    reviewRemarks: null,
    durationSec: 52,
    views: 14,
    achieved: 'Validated Okta OIDC device-posture claims across 8 pilot engineers and staged dual-custody KMS keys.',
    fellShort: 'Waiting for final Reviewer SLA sign-off on REQ-2026-006 conditional access cutover.',
    nextMonth: 'Decommission static bastion SSH allowlists across all 14 production VPCs.',
    mediaUrl: null,
    chapters: [
      { atSec: 0, heading: 'Security Posture', bullet: 'Q4 KMS rotation + Zero-Trust tunnel status briefing' },
      { atSec: 13, heading: 'Pilot Outcomes', bullet: '8 pilot engineers cut over cleanly with Okta SSO posture checks' },
      { atSec: 26, heading: 'Pending Gate', bullet: 'REQ-2026-006 overdue SLA queued for Priya Nair / Rohan Sharma' },
      { atSec: 39, heading: 'Target Cutoff', bullet: 'Retire legacy IP allowlist security groups across 14 VPCs' },
    ],
    createdAt: '2026-12-17T11:45:00.000Z',
  },
  {
    id: 'vid-dec-ai',
    cellId: 'cell-ai',
    cellCode: 'CELL-AI',
    cellName: 'Applied LLM & Automation Cell',
    month: '2026-12',
    title: 'Zero-Failure Zod Intake Extractor & Compliance Risk Classifier Demo',
    presenterId: 'usr-creator-1',
    presenterName: 'Aarav Mehta',
    status: 'Approved',
    reviewedByName: 'Priya Nair',
    reviewRemarks: 'Great demonstration of deterministic heuristic fallback when API keys are absent.',
    durationSec: 40,
    views: 57,
    achieved: 'Built OpenAI/Gemini + offline heuristic extraction with Risk Tiering, Compliance Flags, and 1-click Checklist generation.',
    fellShort: 'Initial prompt lacked explicit multi-currency symbol normalization outside USD.',
    nextMonth: 'Add semantic duplicate-request detection across active drafts and blueprints.',
    mediaUrl: null,
    chapters: [
      { atSec: 0, heading: 'AI Intake Architecture', bullet: 'Raw notes -> LLM/Heuristic -> Zod Schema -> Draft Request' },
      { atSec: 10, heading: 'Risk & Compliance', bullet: 'Auto-flags SOC2, Prod Change, and >= $5k Finance gates' },
      { atSec: 20, heading: 'Zero-Infra Mode', bullet: 'Deterministic fallback guarantees 100% reliability offline' },
      { atSec: 30, heading: 'Roadmap', bullet: 'Duplicate RFC clustering and automated SLA escalation predictions' },
    ],
    createdAt: '2026-12-17T16:05:00.000Z',
  },
];

interface CellsRegistry {
  cells: GovernanceCell[];
  videos: CellVideoBriefing[];
}

const g = globalThis as typeof globalThis & { __prewiseCells?: CellsRegistry };

function registry(): CellsRegistry {
  if (!g.__prewiseCells) {
    g.__prewiseCells = {
      cells: structuredClone(INITIAL_CELLS),
      videos: structuredClone(INITIAL_VIDEOS),
    };
  }
  return g.__prewiseCells;
}

export function resetCellsRegistry() {
  g.__prewiseCells = {
    cells: structuredClone(INITIAL_CELLS),
    videos: structuredClone(INITIAL_VIDEOS),
  };
}

export function listCells(status: 'active' | 'inactive' | 'all' = 'active'): GovernanceCell[] {
  const all = registry().cells.map((c) => structuredClone(c));
  if (status === 'all') return all;
  return all.filter((c) => (status === 'active' ? c.active : !c.active));
}

export function listCellVideos(filters?: { cellId?: string; status?: CellVideoBriefing['status'] }): CellVideoBriefing[] {
  let list = registry().videos.map((v) => structuredClone(v));
  if (filters?.cellId) list = list.filter((v) => v.cellId === filters.cellId);
  if (filters?.status) list = list.filter((v) => v.status === filters.status);
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createCellVideo(
  input: {
    cellId: string;
    month: string;
    title: string;
    achieved: string;
    fellShort: string;
    nextMonth: string;
    durationSec?: number;
    mediaUrl?: string | null;
  },
  actor: User,
): CellVideoBriefing {
  const cell = registry().cells.find((c) => c.id === input.cellId);
  if (!cell) throw new Error('Selected Cell was not found.');

  const video: CellVideoBriefing = {
    id: `vid-${randomUUID().slice(0, 8)}`,
    cellId: cell.id,
    cellCode: cell.code,
    cellName: cell.name,
    month: input.month,
    title: input.title.trim(),
    presenterId: actor.id,
    presenterName: actor.name,
    status: actor.role === 'Reviewer' ? 'Approved' : 'Pending Review',
    reviewedByName: actor.role === 'Reviewer' ? actor.name : null,
    reviewRemarks: actor.role === 'Reviewer' ? 'Self-approved by Reviewer sponsor.' : null,
    durationSec: input.durationSec ?? 45,
    views: 1,
    achieved: input.achieved.trim(),
    fellShort: input.fellShort.trim(),
    nextMonth: input.nextMonth.trim(),
    mediaUrl: input.mediaUrl?.trim() || null,
    chapters: [
      { atSec: 0, heading: 'Briefing Opening', bullet: `${cell.code} · ${input.month} Operational Update` },
      { atSec: 12, heading: 'Achievements', bullet: input.achieved.trim().slice(0, 120) },
      { atSec: 24, heading: 'Gaps & Blockers', bullet: input.fellShort.trim().slice(0, 120) },
      { atSec: 36, heading: 'Next Cycle Focus', bullet: input.nextMonth.trim().slice(0, 120) },
    ],
    createdAt: new Date().toISOString(),
  };

  registry().videos.unshift(video);
  return structuredClone(video);
}

export function reviewCellVideo(
  videoId: string,
  decision: 'Approved' | 'Needs Revision',
  remarks: string | undefined,
  actor: User,
): CellVideoBriefing {
  if (actor.role !== 'Reviewer') {
    throw new Error('FORBIDDEN_ROLE: Only Reviewers can approve or reject Cell briefing videos.');
  }
  const vid = registry().videos.find((v) => v.id === videoId);
  if (!vid) throw new Error('Video briefing not found.');
  if (decision === 'Needs Revision' && (!remarks || remarks.trim().length < 8)) {
    throw new Error('REMARKS_REQUIRED: Provide at least 8 characters of feedback when requesting video revision.');
  }
  vid.status = decision;
  vid.reviewedByName = actor.name;
  vid.reviewRemarks = remarks?.trim() || (decision === 'Approved' ? 'Approved for organization briefing feed.' : null);
  return structuredClone(vid);
}

export function incrementVideoViews(videoId: string): CellVideoBriefing | null {
  const vid = registry().videos.find((v) => v.id === videoId);
  if (!vid) return null;
  vid.views += 1;
  return structuredClone(vid);
}
