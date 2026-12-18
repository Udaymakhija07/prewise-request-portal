import type { Role, User, WorkflowRequest } from './types';

export interface UserPerformanceRow {
  userId: string;
  name: string;
  role: Role;
  designation: string;
  department: string;
  kpiScore: number; // 0..100 weighted composite
  handledCount: number;
  approvedCount: number;
  rejectedCount: number;
  pendingCount: number;
  checklistCompletionPct: number;
  onTimeSlaPct: number;
  avgTurnaroundHours: number | null;
  aiAssistedPct: number;
  totalValueUsd: number;
  breakdown: {
    label: string;
    weightPct: number;
    score: number;
    detail: string;
  }[];
  badges: string[];
}

export interface DepartmentPerformanceRow {
  department: string;
  totalRequests: number;
  approved: number;
  submitted: number;
  avgKpiScore: number;
  totalBudgetUsd: number;
  checklistReadinessPct: number;
}

export interface HallOfFameAward {
  id: string;
  title: string;
  subtitle: string;
  winnerName: string;
  winnerRole: Role;
  department: string;
  metricValue: string;
  tone: 'indigo' | 'emerald' | 'amber';
}

export interface PerformanceReport {
  generatedAt: string;
  formulaSummary: {
    creatorWeights: { metric: string; weightPct: number; rule: string }[];
    reviewerWeights: { metric: string; weightPct: number; rule: string }[];
  };
  leaderboard: UserPerformanceRow[];
  departments: DepartmentPerformanceRow[];
  hallOfFame: HallOfFameAward[];
}

function clamp100(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n * 10) / 10));
}

function isOnTime(req: WorkflowRequest): boolean {
  if (!req.dueDate) return true;
  const dueEnd = Date.parse(`${req.dueDate}T23:59:59Z`);
  if (Number.isNaN(dueEnd)) return true;
  if (req.decidedAt) return Date.parse(req.decidedAt) <= dueEnd;
  if (req.status === 'Approved' || req.status === 'Cancelled') return true;
  return Date.now() <= dueEnd;
}

export function computePerformanceReport(requests: WorkflowRequest[], users: User[]): PerformanceReport {
  const leaderboard: UserPerformanceRow[] = users.map((u) => {
    if (u.role === 'Creator') {
      const own = requests.filter((r) => r.createdBy === u.id);
      const decided = own.filter((r) => r.status === 'Approved' || r.status === 'Rejected');
      const approved = own.filter((r) => r.status === 'Approved').length;
      const rejected = own.filter((r) => r.status === 'Rejected').length;
      const pending = own.filter((r) => r.status === 'Draft' || r.status === 'Submitted').length;

      const approvalQuality = decided.length > 0 ? (approved / decided.length) * 100 : own.length > 0 ? 78 : 0;
      const volumeFactor = Math.min(100, own.length * 32);
      const throughputScore = clamp100(approvalQuality * 0.65 + volumeFactor * 0.35);

      const allChecklist = own.flatMap((r) => r.checklist);
      const checklistPct =
        allChecklist.length > 0
          ? clamp100((allChecklist.filter((c) => c.done).length / allChecklist.length) * 100)
          : own.length > 0
            ? 75
            : 0;

      const onTimeCount = own.filter(isOnTime).length;
      const onTimeSlaPct = own.length > 0 ? clamp100((onTimeCount / own.length) * 100) : 0;

      const aiCount = own.filter((r) => Boolean(r.extractedMeta)).length;
      const aiPct = own.length > 0 ? clamp100((aiCount / own.length) * 100) : 0;
      const metadataRichness =
        own.length > 0
          ? clamp100(
              (own.filter((r) => r.estimatedCostUsd !== null && r.dueDate !== null).length / own.length) * 50 + aiPct * 0.5,
            )
          : 0;

      const kpiScore = clamp100(throughputScore * 0.4 + checklistPct * 0.25 + onTimeSlaPct * 0.2 + metadataRichness * 0.15);

      const badges: string[] = [];
      if (approved > 0 && rejected === 0) badges.push('Zero-Rework Builder');
      if (checklistPct >= 90 && allChecklist.length >= 3) badges.push('Checklist Steward');
      if (aiPct >= 66) badges.push('AI-Native Intake');

      return {
        userId: u.id,
        name: u.name,
        role: u.role,
        designation: u.designation,
        department: u.department,
        kpiScore,
        handledCount: own.length,
        approvedCount: approved,
        rejectedCount: rejected,
        pendingCount: pending,
        checklistCompletionPct: checklistPct,
        onTimeSlaPct,
        avgTurnaroundHours: null,
        aiAssistedPct: aiPct,
        totalValueUsd: own.reduce((sum, r) => sum + (r.estimatedCostUsd ?? 0), 0),
        breakdown: [
          {
            label: 'Approval Yield & Throughput',
            weightPct: 40,
            score: throughputScore,
            detail: `${approved}/${Math.max(1, decided.length)} approved · ${own.length} total raised`,
          },
          {
            label: 'Checklist Execution',
            weightPct: 25,
            score: checklistPct,
            detail: `${allChecklist.filter((c) => c.done).length}/${allChecklist.length} checklist checks verified`,
          },
          {
            label: 'On-Time SLA Compliance',
            weightPct: 20,
            score: onTimeSlaPct,
            detail: `${onTimeCount}/${own.length} within due window`,
          },
          {
            label: 'AI & Scope Completeness',
            weightPct: 15,
            score: metadataRichness,
            detail: `${aiCount}/${own.length} AI-structured`,
          },
        ],
        badges,
      };
    }

    // Reviewer metrics
    const decided = requests.filter((r) => r.reviewedBy === u.id);
    const approved = decided.filter((r) => r.status === 'Approved').length;
    const rejected = decided.filter((r) => r.status === 'Rejected').length;
    const awaitingQueue = requests.filter((r) => r.status === 'Submitted').length;

    const hours = decided
      .map((r) => (r.submittedAt && r.decidedAt ? (Date.parse(r.decidedAt) - Date.parse(r.submittedAt)) / 3_600_000 : null))
      .filter((h): h is number => h !== null && h >= 0);
    const avgHrs = hours.length ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10 : null;

    // Faster turnaround (< 4h = 98, < 12h = 90, < 24h = 80, etc.)
    const speedScore = avgHrs === null ? 65 : clamp100(Math.max(55, 100 - avgHrs * 1.4));
    const throughputScore = clamp100(Math.min(100, decided.length * 28) * 0.5 + speedScore * 0.5);

    const remarksCount = decided.filter((r) => (r.reviewRemarks ?? '').trim().length >= 12).length;
    const rigorScore = decided.length > 0 ? clamp100((remarksCount / decided.length) * 100) : 70;

    const commentCount = requests.reduce((acc, r) => acc + r.comments.filter((c) => c.authorId === u.id).length, 0);
    const collabScore = clamp100(Math.min(100, 60 + commentCount * 18));

    const queuePressureScore = clamp100(Math.max(50, 100 - awaitingQueue * 10));

    const onTimeCount = decided.filter(isOnTime).length;
    const onTimeSlaPct = decided.length > 0 ? clamp100((onTimeCount / decided.length) * 100) : 100;

    const allChecklist = decided.flatMap((r) => r.checklist);
    const checklistPct =
      allChecklist.length > 0 ? clamp100((allChecklist.filter((c) => c.done).length / allChecklist.length) * 100) : 80;

    const kpiScore = clamp100(throughputScore * 0.45 + rigorScore * 0.25 + collabScore * 0.15 + queuePressureScore * 0.15);

    const badges: string[] = [];
    if (avgHrs !== null && avgHrs <= 6) badges.push('Rapid SLA Reviewer');
    if (rigorScore >= 90 && decided.length >= 1) badges.push('Governance Guardian');
    if (commentCount >= 1) badges.push('Active Mentor');

    return {
      userId: u.id,
      name: u.name,
      role: u.role,
      designation: u.designation,
      department: u.department,
      kpiScore,
      handledCount: decided.length,
      approvedCount: approved,
      rejectedCount: rejected,
      pendingCount: awaitingQueue,
      checklistCompletionPct: checklistPct,
      onTimeSlaPct,
      avgTurnaroundHours: avgHrs,
      aiAssistedPct: 100,
      totalValueUsd: decided.reduce((sum, r) => sum + (r.estimatedCostUsd ?? 0), 0),
      breakdown: [
        {
          label: 'Decision Velocity & Throughput',
          weightPct: 45,
          score: throughputScore,
          detail: `${decided.length} decided · ${avgHrs !== null ? `${avgHrs}h avg SLA` : 'No completed reviews yet'}`,
        },
        {
          label: 'Audit & Rationale Rigor',
          weightPct: 25,
          score: rigorScore,
          detail: `${remarksCount}/${Math.max(1, decided.length)} decisions include structured remarks`,
        },
        {
          label: 'Review Collaboration',
          weightPct: 15,
          score: collabScore,
          detail: `${commentCount} review comments logged`,
        },
        {
          label: 'Queue Hygiene',
          weightPct: 15,
          score: queuePressureScore,
          detail: `${awaitingQueue} submitted awaiting queue`,
        },
      ],
      badges,
    };
  });

  leaderboard.sort((a, b) => b.kpiScore - a.kpiScore || b.handledCount - a.handledCount);

  // Department rollups
  const deptMap = new Map<string, UserPerformanceRow[]>();
  for (const row of leaderboard) {
    const arr = deptMap.get(row.department) ?? [];
    arr.push(row);
    deptMap.set(row.department, arr);
  }

  const departments: DepartmentPerformanceRow[] = Array.from(deptMap.entries()).map(([department, members]) => {
    const memberIds = new Set(members.map((m) => m.userId));
    const deptRequests = requests.filter((r) => memberIds.has(r.createdBy) || (r.reviewedBy && memberIds.has(r.reviewedBy)));
    const allChk = deptRequests.flatMap((r) => r.checklist);
    return {
      department,
      totalRequests: deptRequests.length,
      approved: deptRequests.filter((r) => r.status === 'Approved').length,
      submitted: deptRequests.filter((r) => r.status === 'Submitted').length,
      avgKpiScore: clamp100(members.reduce((s, m) => s + m.kpiScore, 0) / Math.max(1, members.length)),
      totalBudgetUsd: deptRequests.reduce((s, r) => s + (r.estimatedCostUsd ?? 0), 0),
      checklistReadinessPct: allChk.length > 0 ? clamp100((allChk.filter((c) => c.done).length / allChk.length) * 100) : 100,
    };
  });
  departments.sort((a, b) => b.avgKpiScore - a.avgKpiScore);

  const topOverall = leaderboard[0];
  const topCreator = leaderboard.filter((r) => r.role === 'Creator').sort((a, b) => b.kpiScore - a.kpiScore)[0];
  const fastestReviewer = leaderboard
    .filter((r) => r.role === 'Reviewer' && r.avgTurnaroundHours !== null)
    .sort((a, b) => (a.avgTurnaroundHours ?? 999) - (b.avgTurnaroundHours ?? 999))[0];

  const hallOfFame: HallOfFameAward[] = [];
  if (topOverall) {
    hallOfFame.push({
      id: 'hof-overall',
      title: 'Governance Leader of the Cycle',
      subtitle: 'Highest weighted composite KPI across execution & audit hygiene',
      winnerName: topOverall.name,
      winnerRole: topOverall.role,
      department: topOverall.department,
      metricValue: `${topOverall.kpiScore}/100`,
      tone: 'indigo',
    });
  }
  if (topCreator) {
    hallOfFame.push({
      id: 'hof-creator',
      title: 'Precision Intake Architect',
      subtitle: 'Highest creator approval yield, checklist completion & AI structuring',
      winnerName: topCreator.name,
      winnerRole: topCreator.role,
      department: topCreator.department,
      metricValue: `${topCreator.checklistCompletionPct}% checklist`,
      tone: 'emerald',
    });
  }
  if (fastestReviewer) {
    hallOfFame.push({
      id: 'hof-reviewer',
      title: 'Fastest SLA Sign-Off',
      subtitle: 'Lowest median turnaround from submission to verified decision',
      winnerName: fastestReviewer.name,
      winnerRole: fastestReviewer.role,
      department: fastestReviewer.department,
      metricValue: `${fastestReviewer.avgTurnaroundHours}h avg SLA`,
      tone: 'amber',
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    formulaSummary: {
      creatorWeights: [
        { metric: 'Approval Yield & Throughput', weightPct: 40, rule: 'Approved ratio weighted with validated volume' },
        { metric: 'Checklist Execution', weightPct: 25, rule: 'Verified pre-submission checklist items completed' },
        { metric: 'On-Time SLA Compliance', weightPct: 20, rule: 'Requests decided or progressing within due dates' },
        { metric: 'AI & Scope Completeness', weightPct: 15, rule: 'Cost estimate, target date, and AI extraction metadata' },
      ],
      reviewerWeights: [
        { metric: 'Decision Velocity & Throughput', weightPct: 45, rule: 'Turnaround speed vs SLA window + reviewed volume' },
        { metric: 'Audit & Rationale Rigor', weightPct: 25, rule: 'Clear decision remarks attached to approvals & rejections' },
        { metric: 'Review Collaboration', weightPct: 15, rule: 'Constructive inline discussion comments logged' },
        { metric: 'Queue Hygiene', weightPct: 15, rule: 'Low backlog of unreviewed Submitted requests' },
      ],
    },
    leaderboard,
    departments,
    hallOfFame,
  };
}
