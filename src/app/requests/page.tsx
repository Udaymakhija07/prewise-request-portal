'use client';

import { ArrowUpRight, CheckCircle2, Download, FilePlus2, Kanban, List, Search, Send, X, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { confettiBurst } from '@/components/celebrate';
import { usePortal } from '@/components/portal-context';
import { RequestQuickDrawer } from '@/components/request-drawer';
import { Avatar, DueBadge, formatUsd, PriorityBadge, relativeTime, StatusBadge } from '@/components/status-ui';
import { Alert, Badge, Button, cx, Empty, Input, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { CATEGORIES, PRIORITIES, REQUEST_STATUSES, type Category, type DashboardMetrics, type Priority, type RequestStatus, type WorkflowRequest } from '@/lib/types';
import type { TargetTransitionStatus } from '@/lib/workflow';

type TabStatus = 'All' | RequestStatus;
type ViewMode = 'list' | 'board';

export default function RequestsPage() {
  const { actor, notify, bumpData, dataVersion } = usePortal();
  const [view, setView] = useState<ViewMode>('list');
  const [tab, setTab] = useState<TabStatus>('All');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<'' | Priority>('');
  const [category, setCategory] = useState<'' | Category>('');
  const [mineOnly, setMineOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchRemarks, setBatchRemarks] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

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
        if (view === 'list' && tab !== 'All') params.set('status', tab);
        if (priority) params.set('priority', priority);
        if (category) params.set('category', category);
        if (search.trim()) params.set('search', search.trim());
        if (mineOnly) params.set('mineOnly', 'true');

        const res = await fetch(`/api/requests?${params.toString()}`, { cache: 'no-store' });
        const json = (await res.json()) as {
          requests?: WorkflowRequest[];
          metrics?: DashboardMetrics;
          error?: { message: string };
        };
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
  }, [view, tab, priority, category, search, mineOnly, dataVersion]);

  const visibleRequests = useMemo(() => {
    if (!overdueOnly) return requests;
    const now = Date.now();
    return requests.filter(
      (r) =>
        r.dueDate &&
        r.status !== 'Approved' &&
        r.status !== 'Cancelled' &&
        Date.parse(`${r.dueDate}T23:59:59Z`) < now,
    );
  }, [overdueOnly, requests]);

  function toggleOne(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    if (selectedIds.length === visibleRequests.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleRequests.map((r) => r.id));
    }
  }

  async function runBatch(targetStatus: TargetTransitionStatus) {
    if (!selectedIds.length) return;
    setBatchBusy(true);
    try {
      const res = await fetch('/api/requests/batch-transition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: selectedIds,
          targetStatus,
          remarks: batchRemarks.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        succeeded?: WorkflowRequest[];
        failed?: { id: string; code: string; message: string }[];
        error?: { message: string };
      };
      const okCount = json.succeeded?.length ?? 0;
      const failCount = json.failed?.length ?? 0;
      if (okCount > 0) {
        if (targetStatus === 'Approved') confettiBurst();
        notify(
          `Batch ${targetStatus}: ${okCount} succeeded${failCount ? `, ${failCount} blocked by RBAC/state policy` : ''}.`,
          failCount ? 'warn' : 'ok',
        );
        setSelectedIds([]);
        setBatchRemarks('');
        bumpData();
      } else {
        const reason = json.failed?.[0]?.message || json.error?.message || 'All selected items blocked by policy.';
        notify(reason, 'danger');
      }
    } finally {
      setBatchBusy(false);
    }
  }

  function exportSelectedCsv() {
    const picked = visibleRequests.filter((r) => selectedIds.includes(r.id));
    const header = ['Code', 'Title', 'Category', 'Priority', 'Status', 'Creator', 'EstimatedCostUSD', 'DueDate'];
    const lines = picked.map((r) =>
      [r.code, `"${r.title.replace(/"/g, '""')}"`, r.category, r.priority, r.status, r.createdByName, r.estimatedCostUsd ?? '', r.dueDate ?? ''].join(','),
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prewise-selected-${picked.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: TabStatus[] = ['All', ...REQUEST_STATUSES];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Requests"
        description="Inspect requests in List or Kanban Board view. Click any item to open the Quick-Inspect drawer."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* List vs Kanban Board segmented switch */}
            <div className="inline-flex rounded-lg border border-line bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setView('list')}
                className={cx(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition',
                  view === 'list' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink',
                )}
              >
                <List className="size-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setView('board')}
                className={cx(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition',
                  view === 'board' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink',
                )}
              >
                <Kanban className="size-3.5" /> Board
              </button>
            </div>

            {actor?.role === 'Creator' && (
              <Link href="/requests/new">
                <Button size="sm">
                  <FilePlus2 className="size-4" /> New Request
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {/* Status tabs (in List mode) */}
      {view === 'list' && (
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
                  'inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition sm:text-sm',
                  active ? 'border-gold font-semibold text-primary' : 'border-transparent text-muted hover:text-ink',
                )}
              >
                <span>{t}</span>
                {count !== undefined && <Badge tone={active ? 'gold' : 'neutral'}>{count}</Badge>}
              </button>
            );
          })}
        </div>
      )}

      {/* Filter Bar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_150px_190px_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" />
          <Input
            aria-label="Search requests"
            placeholder="Filter by code, title, description, or creator…"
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
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink">
          <input
            type="checkbox"
            checked={mineOnly}
            onChange={(e) => setMineOnly(e.target.checked)}
            className="size-4 accent-primary"
          />
          Created by me
        </label>
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.target.checked)}
            className="size-4 accent-danger"
          />
          Overdue SLA
        </label>
      </div>

      {/* Batch Triage Action Bar */}
      {view === 'list' && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary-soft/60 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <Badge tone="accent">{selectedIds.length} selected</Badge>
            <span>Batch RBAC Governance Actions</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Batch decision remarks"
              placeholder="Optional remarks (min 10 chars to reject)…"
              value={batchRemarks}
              onChange={(e) => setBatchRemarks(e.target.value)}
              className="h-8 w-56 text-xs"
            />
            {actor?.role === 'Reviewer' ? (
              <>
                <Button size="sm" variant="ok" loading={batchBusy} onClick={() => runBatch('Approved')}>
                  <CheckCircle2 className="size-3.5" /> Approve
                </Button>
                <Button size="sm" variant="danger" loading={batchBusy} onClick={() => runBatch('Rejected')}>
                  <XCircle className="size-3.5" /> Reject
                </Button>
              </>
            ) : (
              <Button size="sm" loading={batchBusy} onClick={() => runBatch('Submitted')}>
                <Send className="size-3.5" /> Submit Selected
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={exportSelectedCsv}>
              <Download className="size-3.5" /> CSV
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
              <X className="size-3.5" /> Clear
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <Spinner />
      ) : err ? (
        <Alert>{err}</Alert>
      ) : view === 'board' ? (
        /* 5-Column Kanban Workflow Board */
        <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-2 xl:grid-cols-5">
          {REQUEST_STATUSES.map((colStatus) => {
            const colItems = visibleRequests.filter((r) => r.status === colStatus);
            return (
              <div key={colStatus} className="flex min-w-[230px] flex-col rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="mb-3 flex items-center justify-between">
                  <StatusBadge status={colStatus} />
                  <span className="font-mono text-xs font-bold text-muted">{colItems.length}</span>
                </div>
                <div className="space-y-2.5">
                  {colItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-line bg-surface/50 px-3 py-6 text-center text-xs text-muted">
                      No {colStatus.toLowerCase()} items
                    </div>
                  ) : (
                    colItems.map((r) => {
                      const doneChk = r.checklist.filter((c) => c.done).length;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setDrawerId(r.id)}
                          className="card-elevated w-full cursor-pointer rounded-lg border border-line bg-surface p-3 text-left transition hover:border-primary/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-muted">{r.code}</span>
                            <PriorityBadge priority={r.priority} />
                          </div>
                          <div className="mt-1.5 line-clamp-2 text-xs font-bold leading-snug text-ink">{r.title}</div>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-muted">
                              {r.category}
                            </span>
                            {r.checklist.length > 0 && (
                              <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink">
                                ✓ {doneChk}/{r.checklist.length}
                              </span>
                            )}
                          </div>
                          <div className="mt-2.5 flex items-center justify-between border-t border-line/60 pt-2">
                            <div className="flex items-center gap-1.5">
                              <Avatar name={r.createdByName} size="xs" />
                              <span className="max-w-[90px] truncate text-[11px] text-muted">{r.createdByName}</span>
                            </div>
                            <DueBadge dueDate={r.dueDate} status={r.status} />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : visibleRequests.length === 0 ? (
        <Empty title="No matching requests">Adjust your filters or create a new request.</Empty>
      ) : (
        /* High-Density Table View */
        <Table>
          <thead>
            <tr>
              <Th className="w-9 pr-1">
                <input
                  type="checkbox"
                  aria-label="Select all visible requests"
                  checked={visibleRequests.length > 0 && selectedIds.length === visibleRequests.length}
                  onChange={toggleAll}
                  className="size-4 accent-primary cursor-pointer"
                />
              </Th>
              <Th>Request</Th>
              <Th className="hidden lg:table-cell">Category</Th>
              <Th>Priority</Th>
              <Th>Status</Th>
              <Th className="hidden md:table-cell">Creator</Th>
              <Th className="hidden xl:table-cell">Due / Cost</Th>
              <Th className="hidden sm:table-cell">Updated</Th>
              <Th className="text-right">View</Th>
            </tr>
          </thead>
          <tbody>
            {visibleRequests.map((r) => {
              const doneChk = r.checklist.filter((c) => c.done).length;
              const isSelected = selectedIds.includes(r.id);
              return (
                <tr
                  key={r.id}
                  onClick={() => setDrawerId(r.id)}
                  className={cx('cursor-pointer transition hover:bg-surface-2/70', isSelected && 'bg-accent-soft/40')}
                >
                  <Td className="w-9 pr-1" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.code}`}
                      checked={isSelected}
                      onChange={() => toggleOne(r.id)}
                      className="size-4 accent-primary cursor-pointer"
                    />
                  </Td>
                  <Td>
                    <div className="font-semibold text-ink">{r.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
                      <span>{r.code}</span>
                      {r.checklist.length > 0 && (
                        <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-ink">
                          Checklist {doneChk}/{r.checklist.length}
                        </span>
                      )}
                    </div>
                  </Td>
                  <Td className="hidden text-xs text-muted lg:table-cell">{r.category}</Td>
                  <Td>
                    <PriorityBadge priority={r.priority} />
                  </Td>
                  <Td>
                    <StatusBadge status={r.status} />
                  </Td>
                  <Td className="hidden text-xs md:table-cell">
                    <div className="flex items-center gap-2">
                      <Avatar name={r.createdByName} size="xs" />
                      <div>
                        <div className="font-medium text-ink">{r.createdByName}</div>
                        {r.reviewedByName && <div className="text-[11px] text-muted">Rev: {r.reviewedByName}</div>}
                      </div>
                    </div>
                  </Td>
                  <Td className="hidden text-xs xl:table-cell">
                    <div className="space-y-1">
                      <DueBadge dueDate={r.dueDate} status={r.status} />
                      <div className="font-mono text-[11px] text-muted">{formatUsd(r.estimatedCostUsd)}</div>
                    </div>
                  </Td>
                  <Td className="hidden text-xs text-muted sm:table-cell">{relativeTime(r.updatedAt)}</Td>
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
              );
            })}
          </tbody>
        </Table>
      )}

      <RequestQuickDrawer requestId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
