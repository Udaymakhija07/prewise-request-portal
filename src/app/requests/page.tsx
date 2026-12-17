'use client';

import { ArrowUpRight, FilePlus2, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { formatIso, formatUsd, PriorityBadge, StatusBadge } from '@/components/status-ui';
import { Alert, Badge, Button, cx, Empty, Input, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { CATEGORIES, PRIORITIES, REQUEST_STATUSES, type Category, type DashboardMetrics, type Priority, type RequestStatus, type WorkflowRequest } from '@/lib/types';

type TabStatus = 'All' | RequestStatus;

export default function RequestsPage() {
  const router = useRouter();
  const { actor, dataVersion } = usePortal();
  const [tab, setTab] = useState<TabStatus>('All');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<'' | Priority>('');
  const [category, setCategory] = useState<'' | Category>('');
  const [mineOnly, setMineOnly] = useState(false);

  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (tab !== 'All') params.set('status', tab);
        if (priority) params.set('priority', priority);
        if (category) params.set('category', category);
        if (search.trim()) params.set('search', search.trim());
        if (mineOnly) params.set('mineOnly', 'true');

        const res = await fetch(`/api/requests?${params.toString()}`, { cache: 'no-store' });
        const json = (await res.json()) as { requests?: WorkflowRequest[]; metrics?: DashboardMetrics; error?: { message: string } };
        if (!res.ok) throw new Error(json.error?.message ?? 'Failed to fetch requests.');
        if (active) {
          setRequests(json.requests ?? []);
          setMetrics(json.metrics ?? null);
          setErr(null);
        }
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : 'Failed to load requests.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [tab, priority, category, search, mineOnly, dataVersion]);

  const tabs: TabStatus[] = ['All', ...REQUEST_STATUSES];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Requests"
        description="Browse, filter, and review requests across their controlled lifecycle. Click any row to open details."
        actions={
          actor?.role === 'Creator' && (
            <Link href="/requests/new">
              <Button size="sm">
                <FilePlus2 className="size-4" /> New Request
              </Button>
            </Link>
          )
        }
      />

      {/* Status tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((t) => {
          const count = t === 'All' ? metrics?.total : metrics?.byStatus[t];
          const active = tab === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cx(
                'inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition',
                active ? 'border-gold text-primary font-semibold' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              <span>{t}</span>
              {count !== undefined && <Badge tone={active ? 'gold' : 'neutral'}>{count}</Badge>}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_170px_210px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted" />
          <Input
            aria-label="Search requests"
            placeholder="Search by code, title, description, or creator…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select aria-label="Filter by priority" value={priority} onChange={(e) => setPriority(e.target.value as '' | Priority)}>
          <option value="">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
        <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value as '' | Category)}>
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={mineOnly}
            onChange={(e) => setMineOnly(e.target.checked)}
            className="size-4 accent-primary"
          />
          Created by me
        </label>
      </div>

      {loading ? (
        <Spinner />
      ) : err ? (
        <Alert>{err}</Alert>
      ) : requests.length === 0 ? (
        <Empty title="No matching requests">
          Adjust your filters or create a new request using the button above.
        </Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Request</Th>
              <Th className="hidden lg:table-cell">Category</Th>
              <Th>Priority</Th>
              <Th>Status</Th>
              <Th className="hidden md:table-cell">Creator</Th>
              <Th className="hidden xl:table-cell">Cost</Th>
              <Th className="hidden sm:table-cell">Updated</Th>
              <Th className="text-right">Action</Th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr
                key={r.id}
                onClick={() => router.push(`/requests/${r.id}`)}
                className="cursor-pointer transition hover:bg-surface-2"
              >
                <Td>
                  <div className="font-semibold text-ink">{r.title}</div>
                  <div className="font-mono text-xs text-muted">{r.code}</div>
                </Td>
                <Td className="hidden text-xs text-muted lg:table-cell">{r.category}</Td>
                <Td>
                  <PriorityBadge priority={r.priority} />
                </Td>
                <Td>
                  <StatusBadge status={r.status} />
                </Td>
                <Td className="hidden text-xs md:table-cell">
                  <div className="font-medium text-ink">{r.createdByName}</div>
                  {r.reviewedByName && <div className="text-muted">Reviewer: {r.reviewedByName}</div>}
                </Td>
                <Td className="hidden text-xs text-muted xl:table-cell">{formatUsd(r.estimatedCostUsd)}</Td>
                <Td className="hidden text-xs text-muted sm:table-cell">{formatIso(r.updatedAt)}</Td>
                <Td className="text-right">
                  <Link
                    href={`/requests/${r.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-accent hover:bg-accent-soft"
                  >
                    Open <ArrowUpRight className="size-3.5" />
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
