'use client';

import { ArrowRight, Building2, CheckCircle2, Clapperboard, Crown, Search, Target, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { Avatar, formatUsd } from '@/components/status-ui';
import { Badge, Button, Card, Empty, Input, PageHeader, Spinner } from '@/components/ui';
import type { GovernanceCell } from '@/lib/cells';

interface EnrichedCell extends GovernanceCell {
  stats: {
    requestCount: number;
    approvedRequests: number;
    videoCount: number;
    approvedVideos: number;
    pendingVideos: number;
    totalVideoViews: number;
    avgGoalPct: number;
  };
}

export default function CellsPage() {
  const { actor, dataVersion } = usePortal();
  const [cells, setCells] = useState<EnrichedCell[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setLoading(true);
    fetch('/api/cells?status=active', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { cells?: EnrichedCell[] }) => setCells(j.cells ?? []))
      .finally(() => setLoading(false));
  }, [dataVersion]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cells;
    return cells.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.headName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q),
    );
  }, [cells, query]);

  const myCells = filtered.filter((c) => c.headUserId === actor?.id);
  const otherCells = filtered.filter((c) => c.headUserId !== actor?.id);

  const renderCellCard = (cell: EnrichedCell) => (
    <Card key={cell.id} className="flex flex-col justify-between gap-4 transition hover:border-primary/40">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-semibold text-accent">{cell.code}</span>
            <h3 className="mt-0.5 text-base font-bold text-ink">{cell.name}</h3>
          </div>
          <Badge tone={cell.stats.avgGoalPct >= 85 ? 'ok' : cell.stats.avgGoalPct >= 65 ? 'accent' : 'warn'}>
            {cell.stats.avgGoalPct}% SMART Goals
          </Badge>
        </div>

        <p className="text-xs leading-relaxed text-muted">{cell.mission}</p>

        {/* SMART Goals Summary */}
        <div className="space-y-2 rounded-lg border border-line bg-surface-2/50 p-3">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted">
            <span className="inline-flex items-center gap-1">
              <Target className="size-3.5 text-accent" /> Active Goals ({cell.goals.length})
            </span>
            <span>{cell.fiscalYear}</span>
          </div>
          <div className="space-y-2">
            {cell.goals.map((g) => (
              <div key={g.id} className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="line-clamp-1 font-medium text-ink">{g.title}</span>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-ink">{g.progressPct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${g.progressPct}%`,
                      backgroundColor:
                        g.status === 'Completed' ? 'var(--ok)' : g.status === 'At Risk' ? 'var(--danger)' : 'var(--primary)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg border border-line bg-surface p-2">
            <div className="font-bold tabular-nums text-ink">{cell.stats.requestCount}</div>
            <div className="text-[10px] text-muted">Requests</div>
          </div>
          <div className="rounded-lg border border-line bg-surface p-2">
            <div className="font-bold tabular-nums text-ink">{cell.stats.approvedVideos}/{cell.stats.videoCount}</div>
            <div className="text-[10px] text-muted">Cell Videos</div>
          </div>
          <div className="rounded-lg border border-line bg-surface p-2">
            <div className="font-bold tabular-nums text-ink">{formatUsd(cell.budgetAllocatedUsd)}</div>
            <div className="text-[10px] text-muted">FY Allocation</div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div className="flex items-center gap-2 text-xs">
          <Avatar name={cell.headName} size="xs" />
          <div>
            <div className="font-semibold text-ink">{cell.headName}</div>
            <div className="text-[10px] text-muted inline-flex items-center gap-1">
              <Users className="size-3" /> {cell.memberCount} members · Sponsor: {cell.sponsorName}
            </div>
          </div>
        </div>
        <Link href={`/cells/videos?cellId=${cell.id}`}>
          <Button size="sm" variant="secondary">
            <Clapperboard className="size-3.5" /> Briefings
          </Button>
        </Link>
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Cells Directory"
        description="Cross-functional cells owning mission charters, SMART goals, request categories, and monthly executive video briefings."
        actions={
          <>
            <Link href="/cells/analytics">
              <Button variant="secondary" size="sm">
                Cell Analytics
              </Button>
            </Link>
            <Link href="/cells/videos">
              <Button size="sm">
                <Clapperboard className="size-3.5" /> Cell Video Feed
                <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-64 flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" />
          <Input
            aria-label="Search cells"
            placeholder="Search by cell name, code, head, or category…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <CheckCircle2 className="size-4 text-ok" />
          <span>{cells.length} Active Governance Cells</span>
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading operational cells…" />
      ) : filtered.length === 0 ? (
        <Empty title="No matching cells">Try clearing your search filter.</Empty>
      ) : (
        <div className="space-y-6">
          {myCells.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                <Crown className="size-4 text-gold" /> Cells You Head ({myCells.length})
              </h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{myCells.map(renderCellCard)}</div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
              <Building2 className="size-4 text-accent" /> {myCells.length > 0 ? 'Other Organizational Cells' : 'All Active Cells'}
            </h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{otherCells.map(renderCellCard)}</div>
          </section>
        </div>
      )}
    </div>
  );
}
