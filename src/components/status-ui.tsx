'use client';

import { Ban, CheckCircle2, Clock, FileEdit, XCircle } from 'lucide-react';
import type { Priority, RequestStatus, Role } from '@/lib/types';
import { Badge, cx, type Tone } from './ui';

const STATUS_META: Record<RequestStatus, { tone: Tone; icon: typeof FileEdit }> = {
  Draft: { tone: 'neutral', icon: FileEdit },
  Submitted: { tone: 'gold', icon: Clock },
  Approved: { tone: 'ok', icon: CheckCircle2 },
  Rejected: { tone: 'danger', icon: XCircle },
  Cancelled: { tone: 'neutral', icon: Ban },
};

const PRIORITY_TONE: Record<Priority, Tone> = {
  Low: 'neutral',
  Medium: 'accent',
  High: 'warn',
  Critical: 'danger',
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const { tone, icon: Icon } = STATUS_META[status];
  return (
    <Badge tone={tone}>
      <Icon className="size-3" />
      {status}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge tone={PRIORITY_TONE[priority]}>{priority}</Badge>;
}

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={role === 'Reviewer' ? 'gold' : 'accent'}>{role}</Badge>;
}

export function WorkflowStepper({ status }: { status: RequestStatus }) {
  const terminalLabel = status === 'Rejected' ? 'Rejected' : status === 'Cancelled' ? 'Cancelled' : 'Approved';
  const step1Done = status !== 'Draft';
  const step2Done = status === 'Approved' || status === 'Rejected' || status === 'Cancelled';

  const steps: { label: string; active: boolean; done: boolean; tone: 'ok' | 'danger' | 'neutral' | 'primary' }[] = [
    { label: '1. Draft', active: status === 'Draft', done: step1Done, tone: 'primary' },
    { label: '2. Submitted', active: status === 'Submitted', done: step2Done, tone: 'primary' },
    {
      label: `3. ${terminalLabel}`,
      active: step2Done,
      done: step2Done,
      tone: status === 'Approved' ? 'ok' : status === 'Rejected' ? 'danger' : 'neutral',
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2">
      {steps.map((s) => (
        <div
          key={s.label}
          className={cx(
            'rounded-lg border px-3 py-2 text-xs font-semibold transition',
            s.active && s.tone === 'ok' && 'border-ok bg-ok-soft text-ok',
            s.active && s.tone === 'danger' && 'border-danger bg-danger-soft text-danger',
            s.active && s.tone === 'neutral' && 'border-line bg-surface-2 text-muted',
            s.active && s.tone === 'primary' && 'border-gold bg-gold-soft text-gold-ink',
            !s.active && s.done && 'border-ok/40 bg-ok-soft/60 text-ok',
            !s.active && !s.done && 'border-line bg-surface text-muted',
          )}
        >
          {s.label}
        </div>
      ))}
    </div>
  );
}

export function formatIso(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatUsd(amount: number | null): string {
  if (amount === null || amount === undefined) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}
