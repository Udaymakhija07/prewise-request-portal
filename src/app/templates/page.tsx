'use client';

import { ArrowRight, CheckCircle2, Clock3, Layers, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { formatUsd, PriorityBadge } from '@/components/status-ui';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import { GOVERNANCE_POLICIES, REQUEST_BLUEPRINTS } from '@/lib/templates';
import { CATEGORIES, type Category } from '@/lib/types';

export default function TemplatesPage() {
  const { actor } = usePortal();
  const [catFilter, setCatFilter] = useState<Category | 'ALL'>('ALL');

  const blueprints = useMemo(
    () => REQUEST_BLUEPRINTS.filter((b) => (catFilter === 'ALL' ? true : b.category === catFilter)),
    [catFilter],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Governance Blueprints & Policy Guardrails"
        description="Pre-vetted enterprise request templates with SLA targets, mandatory verification checklists, and live API enforcement policies."
        actions={
          actor?.role === 'Creator' ? (
            <Link href="/requests/new">
              <Button size="sm">
                <Sparkles className="size-3.5" />
                Custom AI Intake
              </Button>
            </Link>
          ) : null
        }
      />

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCatFilter('ALL')}
          className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
            catFilter === 'ALL' ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted hover:text-ink'
          }`}
        >
          All Blueprints ({REQUEST_BLUEPRINTS.length})
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              catFilter === c ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted hover:text-ink'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Blueprint Grid */}
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {blueprints.map((bp) => (
          <Card key={bp.id} className="flex flex-col justify-between gap-4 transition hover:border-primary/40">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-accent">{bp.code}</span>
                <div className="flex items-center gap-1.5">
                  <PriorityBadge priority={bp.priority} />
                  <Badge tone={bp.riskTier === 'High' ? 'danger' : bp.riskTier === 'Medium' ? 'warn' : 'ok'}>
                    {bp.riskTier} Risk
                  </Badge>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-ink">{bp.name}</h3>
                <p className="mt-1 text-xs text-muted">{bp.subtitle}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-surface-2/60 p-2.5 text-xs">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-muted">Review SLA</span>
                  <p className="inline-flex w-full items-center gap-1 font-semibold text-ink">
                    <Clock3 className="size-3 text-accent" /> {bp.slaTargetHours}h target
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-muted">Est. Budget</span>
                  <p className="font-semibold text-ink">{formatUsd(bp.estimatedCostUsd)}</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Pre-seeded Checklist ({bp.checklist.length})
                </p>
                <ul className="space-y-1">
                  {bp.checklist.slice(0, 3).map((item) => (
                    <li key={item} className="flex items-start gap-1.5 text-xs text-muted">
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-ok" />
                      <span className="line-clamp-1">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
              <Badge tone="neutral">{bp.category}</Badge>
              <Link href={`/requests/new?blueprint=${bp.id}`}>
                <Button size="sm">
                  Use Blueprint
                  <ArrowRight className="size-3.5" />
                </Button>
              </Link>
            </div>
          </Card>
        ))}
      </section>

      {/* Enforced Policy Rules */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="size-4 text-accent" />
          <div>
            <h2 className="text-sm font-semibold text-ink">Enforced Workflow & RBAC Policy Rules</h2>
            <p className="text-xs text-muted">Policies validated centrally on both API endpoints and client state machine transitions.</p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {GOVERNANCE_POLICIES.map((pol) => (
            <div key={pol.id} className="space-y-1.5 rounded-lg border border-line bg-surface-2/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                  {pol.enforcement === 'Hard API Block' ? (
                    <ShieldAlert className="size-3.5 text-danger" />
                  ) : (
                    <Layers className="size-3.5 text-accent" />
                  )}
                  {pol.title}
                </span>
                <Badge tone={pol.enforcement === 'Hard API Block' ? 'danger' : pol.enforcement === 'Review Gate' ? 'warn' : 'accent'}>
                  {pol.enforcement}
                </Badge>
              </div>
              <p className="text-xs text-muted">{pol.rule}</p>
              <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-muted">
                <span>Scope: {pol.scope}</span>
                {pol.httpCode && <span className="text-ink">{pol.httpCode}</span>}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
