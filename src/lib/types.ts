export type Role = 'Creator' | 'Reviewer';

export const REQUEST_STATUSES = ['Draft', 'Submitted', 'Approved', 'Rejected', 'Cancelled'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CATEGORIES = [
  'Access & Security',
  'Infrastructure',
  'Budget & Procurement',
  'Product & Engineering',
  'Operations',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  designation: string;
  department: string;
}

export interface ExtractedMetadata {
  summary: string;
  suggestedCategory: Category;
  suggestedPriority: Priority;
  estimatedImpact: string;
  actionItems: string[];
  tags: string[];
  confidence: number;
  source: 'openai' | 'gemini' | 'heuristic';
  riskLevel?: 'Low' | 'Medium' | 'High';
  complianceFlags?: string[];
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
  doneByName: string | null;
  doneAt: string | null;
}

export interface RequestComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  body: string;
  at: string;
}

export interface AuditEvent {
  id: string;
  seq: number;
  requestId: string;
  action: 'CREATED' | 'UPDATED' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMMENTED' | 'CHECKLIST';
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  actorId: string;
  actorName: string;
  actorRole: Role;
  remarks: string | null;
  at: string;
  prevHash: string;
  hash: string;
}

export interface WorkflowRequest {
  id: string;
  code: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  status: RequestStatus;
  createdBy: string;
  createdByName: string;
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewRemarks: string | null;
  cancellationReason: string | null;
  estimatedCostUsd: number | null;
  dueDate: string | null;
  extractedMeta: ExtractedMetadata | null;
  checklist: ChecklistItem[];
  comments: RequestComment[];
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  decidedAt: string | null;
  events: AuditEvent[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  href: string;
  tone: 'accent' | 'ok' | 'warn' | 'danger';
  at: string;
  read: boolean;
}

export interface MisSnapshot {
  id: string;
  refNo: string;
  verificationCode: string;
  title: string;
  issuedByName: string;
  issuedByRole: Role;
  issuedAt: string;
  digest: string;
  metrics: DashboardMetrics;
}

export interface DashboardMetrics {
  total: number;
  byStatus: Record<RequestStatus, number>;
  byPriority: Record<Priority, number>;
  byCategory: Record<Category, number>;
  approvalRatePct: number | null;
  avgTurnaroundHours: number | null;
  totalEstimatedCostUsd: number;
  auditIntegrity: { valid: boolean; totalEvents: number };
}
