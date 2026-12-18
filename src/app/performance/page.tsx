'use client';

import { Award, Building2, Calculator, ChevronDown, ChevronUp, ShieldCheck, Trophy, Zap } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { Avatar, formatUsd, RoleBadge } from '@/components/status-ui';
import { Badge, Button, Card, PageHeader, Spinner, Table, Td, Th } from '@/components/ui';
import type { PerformanceReport } from '@/lib/performance';

export default function PerformancePage() {
  const { actor, dataVersion } = usePortal();
  const [report, setReport] = useState<PerformanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFormula, setShowFormula] = useState(false);
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'Creator' | 'Reviewer'>('ALL');
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch('/api/performance', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { report?: PerformanceReport }) => setReport(j.report ?? null))
      .finally(() => setLoading(false));
  }, [dataVersion]);

  const rows = (report?.leaderboard ?? []).filter((r) => (roleFilter === 'ALL' ? true : r.role === roleFilter));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Performance & SLA Index"
        description="Composite governance KPI scores derived transparently from approval velocity, checklist rigor, SLA adherence, and AI intake completeness."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setShowFormula((v) => !v)}>
            <Calculator className="size-3.5" />
            {showFormula ? 'Hide KPI Formula' : 'Inspect KPI Formula'}
          </Button>
        }
      />

      {loading || !report ? (
        <Spinner label="Computing performance KPIs…" />
      ) : (
        <>
          {showFormula && (
            <Card className="bg-surface-2/60">
              <div className="mb-3 flex items-center gap-2">
                <Calculator className="size-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">Transparent KPI Scoring Methodology (0–100 Scale)</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-line bg-surface p-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-accent">Creator KPI Weights</p>
                  <div className="space-y-2">
                    {report.formulaSummary.creatorWeights.map((w) => (
                      <div key={w.metric} className="flex items-start justify-between gap-3 text-xs">
                        <div>
                          <p className="font-semibold text-ink">{w.metric}</p>
                          <p className="text-muted">{w.rule}</p>
                        </div>
                        <Badge tone="accent">{w.weightPct}%</Badge>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-surface p-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-ink">Reviewer KPI Weights</p>
                  <div className="space-y-2">
                    {report.formulaSummary.reviewerWeights.map((w) => (
                      <div key={w.metric} className="flex items-start justify-between gap-3 text-xs">
                        <div>
                          <p className="font-semibold text-ink">{w.metric}</p>
                          <p className="text-muted">{w.rule}</p>
                        </div>
                        <Badge tone="gold">{w.weightPct}%</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Hall of Fame */}
          <section className="grid gap-4 md:grid-cols-3">
            {report.hallOfFame.map((award) => {
              const Icon = award.tone === 'indigo' ? Trophy : award.tone === 'emerald' ? ShieldCheck : Zap;
              const toneBorder =
                award.tone === 'indigo'
                  ? 'border-t-2 border-t-primary'
                  : award.tone === 'emerald'
                    ? 'border-t-2 border-t-ok'
                    : 'border-t-2 border-t-gold';
              return (
                <Card key={award.id} className={toneBorder}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                      <Icon className="size-4 text-accent" />
                      Hall of Fame
                    </div>
                    <Badge tone={award.tone === 'indigo' ? 'accent' : award.tone === 'emerald' ? 'ok' : 'gold'}>
                      {award.metricValue}
                    </Badge>
                  </div>
                  <h3 className="mt-2.5 text-sm font-semibold text-ink">{award.title}</h3>
                  <p className="mt-1 text-xs text-muted">{award.subtitle}</p>
                  <div className="mt-4 flex items-center gap-2.5 border-t border-line pt-3">
                    <Avatar name={award.winnerName} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{award.winnerName}</p>
                      <p className="truncate text-[11px] text-muted">
                        {award.winnerRole} · {award.department}
                      </p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </section>

          {/* Leaderboard */}
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Award className="size-4 text-accent" />
                <div>
                  <h2 className="text-sm font-semibold text-ink">Weighted Governance Leaderboard</h2>
                  <p className="text-xs text-muted">Click any row to inspect factor-by-factor KPI formula breakdown.</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {(['ALL', 'Creator', 'Reviewer'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      roleFilter === r ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted hover:text-ink'
                    }`}
                  >
                    {r === 'ALL' ? 'All Roles' : `${r}s`}
                  </button>
                ))}
              </div>
            </div>

            <Table>
              <thead>
                <tr>
                  <Th>Rank</Th>
                  <Th>Member</Th>
                  <Th>Role</Th>
                  <Th>Handled</Th>
                  <Th>SLA / Turnaround</Th>
                  <Th>Checklist</Th>
                  <Th>KPI Index</Th>
                  <Th>Badges</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => {
                  const isSelf = actor?.id === row.userId;
                  const isExpanded = expandedUser === row.userId;
                  return (
                    <Fragment key={row.userId}>
                      <tr
                        onClick={() => setExpandedUser(isExpanded ? null : row.userId)}
                        className={`cursor-pointer transition-colors hover:bg-surface-2 ${isSelf ? 'bg-accent-soft/40' : ''}`}
                      >
                        <Td className="font-mono font-semibold text-muted">#{idx + 1}</Td>
                        <Td>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={row.name} size="sm" />
                            <div>
                              <p className="font-semibold text-ink">
                                {row.name} {isSelf && <span className="text-[10px] text-accent">(You)</span>}
                              </p>
                              <p className="text-[11px] text-muted">{row.department}</p>
                            </div>
                          </div>
                        </Td>
                        <Td>
                          <RoleBadge role={row.role} />
                        </Td>
                        <Td className="text-xs tabular-nums">
                          <span className="font-semibold text-ink">{row.handledCount}</span>{' '}
                          <span className="text-muted">({row.approvedCount} ok)</span>
                        </Td>
                        <Td className="text-xs tabular-nums">
                          {row.avgTurnaroundHours !== null ? `${row.avgTurnaroundHours}h SLA` : `${row.onTimeSlaPct}% on-time`}
                        </Td>
                        <Td className="text-xs font-medium tabular-nums">{row.checklistCompletionPct}%</Td>
                        <Td>
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-surface-2">
                              <div className="h-full rounded-full bg-primary" style={{ width: `${row.kpiScore}%` }} />
                            </div>
                            <span className="font-mono text-xs font-bold text-ink">{row.kpiScore}</span>
                            {isExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                          </div>
                        </Td>
                        <Td>
                          <div className="flex flex-wrap gap-1">
                            {row.badges.map((b) => (
                              <Badge key={b} tone="ok">
                                {b}
                              </Badge>
                            ))}
                          </div>
                        </Td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-surface-2/50">
                          <td colSpan={8} className="border-b border-line px-4 py-4">
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                              {row.breakdown.map((b) => (
                                <div key={b.label} className="rounded-lg border border-line bg-surface p-3">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-ink">{b.label}</span>
                                    <Badge tone="neutral">{b.weightPct}% wt</Badge>
                                  </div>
                                  <p className="mt-1.5 text-lg font-bold tabular-nums text-accent">{b.score}/100</p>
                                  <p className="mt-0.5 text-[11px] text-muted">{b.detail}</p>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </Table>
          </Card>

          {/* Department Matrix */}
          <Card>
            <div className="mb-4 flex items-center gap-2">
              <Building2 className="size-4 text-accent" />
              <div>
                <h2 className="text-sm font-semibold text-ink">Department Throughput & Budget Rollup</h2>
                <p className="text-xs text-muted">Cross-functional governance velocity normalized by department scope.</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {report.departments.map((d) => (
                <div key={d.department} className="space-y-2 rounded-xl border border-line bg-surface-2/40 p-4">
                  <p className="text-xs font-semibold text-ink">{d.department}</p>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold tabular-nums text-accent">{d.avgKpiScore}</span>
                    <span className="text-[11px] text-muted">Avg KPI</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 border-t border-line pt-2 text-[11px]">
                    <div>
                      <span className="text-muted">Requests</span>
                      <p className="font-semibold text-ink">
                        {d.totalRequests} ({d.approved} ok)
                      </p>
                    </div>
                    <div>
                      <span className="text-muted">Budget Scope</span>
                      <p className="font-semibold text-ink">{formatUsd(d.totalBudgetUsd)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
