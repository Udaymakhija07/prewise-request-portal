'use client';

import { ArrowDown, Clock3, Network, ShieldCheck, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { Avatar, RoleBadge } from '@/components/status-ui';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import type { GovernanceCell } from '@/lib/cells';

export default function HierarchyPage() {
  const { users, actor, switchUser } = usePortal();
  const [cells, setCells] = useState<GovernanceCell[]>([]);

  useEffect(() => {
    fetch('/api/cells?status=active', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { cells?: GovernanceCell[] }) => setCells(j.cells ?? []))
      .catch(() => undefined);
  }, []);

  const reviewers = users.filter((u) => u.role === 'Reviewer');
  const creators = users.filter((u) => u.role === 'Creator');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Hierarchy & Escalation Matrix"
        description="Reporting structure across Approving Reviewers, Cell Heads, and Request Creators — enforcing dual-control RBAC separation of duties."
      />

      {/* Tier 1: Governance Apex (Reviewers) */}
      <Card className="border-t-2 border-t-primary">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            <div>
              <h2 className="text-sm font-bold text-ink">Level 1 · Approving Authorities (Reviewers)</h2>
              <p className="text-xs text-muted">Final decision sign-off on Submitted requests, MIS snapshots, and Cell briefing videos.</p>
            </div>
          </div>
          <Badge tone="gold">Escalation Apex</Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {reviewers.map((u) => {
            const sponsored = cells.filter((c) => c.sponsorName === u.name || c.headUserId === u.id);
            const active = actor?.id === u.id;
            return (
              <div
                key={u.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${
                  active ? 'border-primary bg-primary-soft/35' : 'border-line bg-surface-2/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} size="md" />
                    <div>
                      <div className="font-bold text-ink">{u.name}</div>
                      <div className="text-xs text-muted">{u.designation}</div>
                      <div className="text-[11px] text-muted">{u.department}</div>
                    </div>
                  </div>
                  <RoleBadge role={u.role} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
                  <span className="text-muted">
                    Sponsors <strong className="text-ink">{sponsored.length}</strong> governance cells
                  </span>
                  {!active && (
                    <Button size="sm" variant="secondary" onClick={() => void switchUser(u.id)}>
                      <UserCheck className="size-3.5" /> Act as {u.name.split(' ')[0]}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="flex justify-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-muted">
          <ArrowDown className="size-3.5 text-accent" />
          Delegates Execution · Approves Requests &amp; Videos
        </div>
      </div>

      {/* Tier 2: Creators & Cell Heads */}
      <Card>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="size-4 text-accent" />
            <div>
              <h2 className="text-sm font-bold text-ink">Level 2 · Cell Heads &amp; Request Architects (Creators)</h2>
              <p className="text-xs text-muted">Own AI intake drafts, checklists, cell SMART goals, and monthly video briefings.</p>
            </div>
          </div>
          <Badge tone="accent">Execution Layer</Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {creators.map((u) => {
            const ownedCells = cells.filter((c) => c.headUserId === u.id);
            const active = actor?.id === u.id;
            return (
              <div
                key={u.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${
                  active ? 'border-primary bg-primary-soft/35' : 'border-line bg-surface-2/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} size="md" />
                    <div>
                      <div className="font-bold text-ink">{u.name}</div>
                      <div className="text-xs text-muted">{u.designation}</div>
                      <div className="text-[11px] text-muted">{u.department}</div>
                    </div>
                  </div>
                  <RoleBadge role={u.role} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ownedCells.map((c) => (
                    <Badge key={c.id} tone="neutral">
                      Heads {c.code}
                    </Badge>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-line pt-3 text-xs">
                  <span className="text-muted">Reports to Architecture / Risk Reviewers</span>
                  {!active && (
                    <Button size="sm" variant="secondary" onClick={() => void switchUser(u.id)}>
                      <UserCheck className="size-3.5" /> Act as {u.name.split(' ')[0]}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Priority SLA Escalation Tiers */}
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <Clock3 className="size-4 text-gold" />
          <h2 className="text-sm font-bold text-ink">Automated SLA Escalation Policy</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { tier: 'Critical', window: '6–12 Hours', route: 'Direct Head of Security & Architecture escalation', tone: 'danger' as const },
            { tier: 'High', window: '24 Hours', route: 'Prioritized at top of Reviewer My Workspace queue', tone: 'warn' as const },
            { tier: 'Medium', window: '48 Hours', route: 'Standard departmental review cycle', tone: 'accent' as const },
            { tier: 'Low', window: '72 Hours', route: 'Batch triage window supported', tone: 'neutral' as const },
          ].map((s) => (
            <div key={s.tier} className="rounded-xl border border-line bg-surface-2/40 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <Badge tone={s.tone}>{s.tier}</Badge>
                <span className="font-mono text-xs font-bold text-ink">{s.window}</span>
              </div>
              <p className="text-xs text-muted">{s.route}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
