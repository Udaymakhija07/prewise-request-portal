'use client';

import { CalendarClock } from 'lucide-react';
import type { Priority, RequestStatus, Role } from '@/lib/types';
import { Badge, cx, type Tone } from './ui';

const STATUS_DOT: Record<RequestStatus, { tone: Tone; dot: string }> = {
  Draft: { tone: 'neutral', dot: 'bg-muted' },
  Submitted: { tone: 'gold', dot: 'bg-gold' },
  Approved: { tone: 'ok', dot: 'bg-ok' },
  Rejected: { tone: 'danger', dot: 'bg-danger' },
  Cancelled: { tone: 'neutral', dot: 'bg-muted/60' },
};

const PRIORITY_STYLE: Record<Priority, { tone: Tone; dot: string }> = {
  Low: { tone: 'neutral', dot: 'bg-muted' },
  Medium: { tone: 'accent', dot: 'bg-accent' },
  High: { tone: 'warn', dot: 'bg-gold' },
  Critical: { tone: 'danger', dot: 'bg-danger' },
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const meta = STATUS_DOT[status];
  return (
    <Badge tone={meta.tone}>
      <span className={cx('size-1.5 rounded-full', meta.dot)} />
      {status}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const meta = PRIORITY_STYLE[priority];
  return (
    <Badge tone={meta.tone}>
      <span className={cx('size-1.5 rounded-full', meta.dot)} />
      {priority}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={role === 'Reviewer' ? 'gold' : 'accent'}>{role}</Badge>;
}

const AVATAR_PHOTOS: Record<string, string> = {
  'aarav mehta': '/avatars/aarav.jpg',
  'neha kapoor': '/avatars/neha.jpg',
  'rohan sharma': '/avatars/rohan.jpg',
  'priya nair': '/avatars/priya.jpg',
};

const AVATAR_PALETTE = [
  'bg-primary text-white',
  'bg-ok text-white',
  'bg-gold text-white',
  'bg-accent text-white',
];

export function Avatar({ name, size = 'sm' }: { name: string; size?: 'xs' | 'sm' | 'md' }) {
  const photo = AVATAR_PHOTOS[name.trim().toLowerCase()];
  const sz =
    size === 'xs'
      ? 'h-[60px] w-[60px] text-sm'
      : size === 'md'
        ? 'h-[120px] w-[120px] text-xl'
        : 'h-[80px] w-[80px] text-base';
  if (photo) {
    return (
      <img
        src={photo}
        alt={name}
        title={name}
        className={cx('inline-block shrink-0 rounded-full border-2 border-[#eab308]/90 bg-zinc-900 object-cover object-top shadow-md', sz)}
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');
  const hash = name.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const bg = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
  return (
    <span
      title={name}
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-tight', bg, sz)}
    >
      {initials || '?'}
    </span>
  );
}

export function DueBadge({ dueDate, status }: { dueDate: string | null; status: RequestStatus }) {
  if (!dueDate) return null;
  const terminal = status === 'Approved' || status === 'Rejected' || status === 'Cancelled';
  const diffDays = Math.ceil((Date.parse(`${dueDate}T23:59:59Z`) - Date.now()) / 86_400_000);
  if (terminal) {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] text-muted">
        <CalendarClock className="size-3" /> {dueDate}
      </span>
    );
  }
  const urgent = diffDays <= 2;
  const overdue = diffDays < 0;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium',
        overdue ? 'bg-danger-soft text-danger' : urgent ? 'bg-warn-soft text-warn' : 'bg-surface-2 text-muted',
      )}
    >
      <CalendarClock className="size-3" />
      {overdue ? `Overdue ${Math.abs(diffDays)}d` : diffDays === 0 ? 'Due today' : `${diffDays}d left`}
    </span>
  );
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
            'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition',
            s.active && s.tone === 'ok' && 'border-ok/40 bg-ok-soft text-ok',
            s.active && s.tone === 'danger' && 'border-danger/40 bg-danger-soft text-danger',
            s.active && s.tone === 'neutral' && 'border-line bg-surface-2 text-muted',
            s.active && s.tone === 'primary' && 'border-gold/50 bg-gold-soft text-gold-ink',
            !s.active && s.done && 'border-ok/30 bg-ok-soft/60 text-ok',
            !s.active && !s.done && 'border-line bg-surface text-muted',
          )}
        >
          <span
            className={cx(
              'size-2 rounded-full',
              s.active && s.tone === 'ok'
                ? 'bg-ok'
                : s.active && s.tone === 'danger'
                  ? 'bg-danger'
                  : s.active && s.tone === 'primary'
                    ? 'bg-gold'
                    : s.done
                      ? 'bg-ok'
                      : 'bg-line',
            )}
          />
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

export function relativeTime(iso: string | null): string {
  if (!iso) return '—';
  const diffSec = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function formatUsd(amount: number | null): string {
  if (amount === null || amount === undefined) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}
