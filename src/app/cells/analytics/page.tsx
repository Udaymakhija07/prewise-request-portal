'use client';

import { Building2, Clapperboard, Eye, Target } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { InteractiveDonutChart, VelocityBarChart } from '@/components/charts';
import { usePortal } from '@/components/portal-context';
import { formatUsd } from '@/components/status-ui';
import { Badge, Button, Card, PageHeader, Spinner, StatCard, Table, Td, Th } from '@/components/ui';
import type { CellVideoBriefing, GovernanceCell } from '@/lib/cells';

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

export default function CellAnalyticsPage() {
  const { dataVersion } = usePortal();
  const [cells, setCells] = useState<EnrichedCell[]>([]);
  const [videos, setVideos] = useState<CellVideoBriefing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/cells?status=all', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/cells/videos', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([cJ, vJ]: [{ cells?: EnrichedCell[] }, { videos?: CellVideoBriefing[] }]) => {
        setCells(cJ.cells ?? []);
        setVideos(vJ.videos ?? []);
      })
      .finally(() => setLoading(false));
  }, [dataVersion]);

  const totalViews = videos.reduce((s, v) => s + v.views, 0);
  const approvedVids = videos.filter((v) => v.status === 'Approved').length;
  const avgGoalOverall = cells.length
    ? Math.round(cells.reduce((s, c) => s + c.stats.avgGoalPct, 0) / cells.length)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cell Goal & Video Analytics"
        description="Cross-cell SMART goal attainment, briefing submission coverage, and internal video engagement telemetry."
        actions={
          <Link href="/cells/videos">
            <Button size="sm">
              <Clapperboard className="size-3.5" /> Open Video Feed
            </Button>
          </Link>
        }
      />

      {loading ? (
        <Spinner label="Loading cell analytics…" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Active Governance Cells" value={cells.length} sub="100% mapped to categories" tone="accent" icon={<Building2 className="size-4" />} />
            <StatCard label="Avg SMART Goal Attainment" value={`${avgGoalOverall}%`} sub="Across all cell objectives" tone="ok" icon={<Target className="size-4" />} />
            <StatCard label="Monthly Briefings" value={videos.length} sub={`${approvedVids} approved · ${videos.length - approvedVids} pending`} tone="gold" icon={<Clapperboard className="size-4" />} />
            <StatCard label="Total Briefing Views" value={totalViews} sub="Internal engineering & reviewer views" tone="neutral" icon={<Eye className="size-4" />} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 text-sm font-bold text-ink">Briefing Review Pipeline</h2>
              <InteractiveDonutChart
                segments={[
                  { label: 'Approved', value: approvedVids, color: 'var(--ok)' },
                  { label: 'Pending Review', value: videos.filter((v) => v.status === 'Pending Review').length, color: 'var(--warn)' },
                  { label: 'Needs Revision', value: videos.filter((v) => v.status === 'Needs Revision').length, color: 'var(--danger)' },
                ]}
                centerValue={`${videos.length}`}
                centerLabel="Briefings"
              />
            </Card>

            <Card>
              <h2 className="mb-1 text-sm font-bold text-ink">Cell Video Views &amp; Budget Allocation</h2>
              <p className="text-xs text-muted">Hover bars to inspect view count and FY budget allocation per cell.</p>
              <VelocityBarChart
                data={cells.map((c) => ({
                  label: c.code.replace('CELL-', ''),
                  count: c.stats.totalVideoViews,
                  costUsd: c.budgetAllocatedUsd,
                }))}
              />
            </Card>
          </div>

          <Card>
            <h2 className="mb-3 text-sm font-bold text-ink">Cell Governance Scorecard</h2>
            <Table>
              <thead>
                <tr>
                  <Th>Cell</Th>
                  <Th>Head</Th>
                  <Th>SMART Attainment</Th>
                  <Th>Videos</Th>
                  <Th>Views</Th>
                  <Th>FY Budget</Th>
                </tr>
              </thead>
              <tbody>
                {cells.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-2/60">
                    <Td>
                      <div className="font-semibold text-ink">{c.name}</div>
                      <div className="font-mono text-[11px] text-muted">{c.code} · {c.category}</div>
                    </Td>
                    <Td className="text-xs font-medium text-ink">{c.headName}</Td>
                    <Td>
                      <Badge tone={c.stats.avgGoalPct >= 85 ? 'ok' : 'accent'}>{c.stats.avgGoalPct}%</Badge>
                    </Td>
                    <Td className="text-xs tabular-nums">{c.stats.approvedVideos}/{c.stats.videoCount} approved</Td>
                    <Td className="font-mono text-xs tabular-nums">{c.stats.totalVideoViews}</Td>
                    <Td className="font-mono text-xs font-semibold tabular-nums">{formatUsd(c.budgetAllocatedUsd)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
