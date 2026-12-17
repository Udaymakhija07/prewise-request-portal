'use client';

import { Play, ShieldAlert, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePortal } from '@/components/portal-context';
import { RoleBadge, StatusBadge } from '@/components/status-ui';
import { Alert, Badge, Button, Card, Field, PageHeader, Select, Table, Td, Textarea, Th } from '@/components/ui';
import type { RequestStatus, WorkflowRequest } from '@/lib/types';

const MATRIX_ROWS: { from: RequestStatus; to: RequestStatus; role: 'Creator' | 'Reviewer'; rule: string }[] = [
  { from: 'Draft', to: 'Submitted', role: 'Creator', rule: 'Owning Creator submits draft for review' },
  { from: 'Draft', to: 'Cancelled', role: 'Creator', rule: 'Owning Creator cancels before submission' },
  { from: 'Submitted', to: 'Cancelled', role: 'Creator', rule: 'Owning Creator withdraws before Reviewer decision' },
  { from: 'Submitted', to: 'Approved', role: 'Reviewer', rule: 'Any Reviewer approves submitted request (terminal lock)' },
  { from: 'Submitted', to: 'Rejected', role: 'Reviewer', rule: 'Any Reviewer rejects with ≥10 char justification (terminal)' },
];

export default function WorkflowLabPage() {
  const { users, dataVersion, bumpData } = usePortal();
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [selectedReqId, setSelectedReqId] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [targetStatus, setTargetStatus] = useState<'Submitted' | 'Approved' | 'Rejected' | 'Cancelled'>('Approved');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ status: number; ok: boolean; body: unknown } | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch('/api/requests', { cache: 'no-store' });
      const json = (await res.json()) as { requests?: WorkflowRequest[] };
      const list = json.requests ?? [];
      setRequests(list);
      if (list.length && !selectedReqId) setSelectedReqId(list[0].id);
    }
    void load();
  }, [dataVersion, selectedReqId]);

  useEffect(() => {
    if (users.length && !selectedUserId) setSelectedUserId(users[0].id);
  }, [users, selectedUserId]);

  async function fireCall(override?: { reqId: string; userId: string; target: 'Submitted' | 'Approved' | 'Rejected' | 'Cancelled'; text?: string }) {
    const reqId = override?.reqId ?? selectedReqId;
    const userId = override?.userId ?? selectedUserId;
    const target = override?.target ?? targetStatus;
    const rem = override ? override.text : remarks.trim() || undefined;
    if (!reqId || !userId) return;

    setBusy(true);
    try {
      const res = await fetch(`/api/requests/${reqId}/transition`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({ targetStatus: target, remarks: rem }),
      });
      const body = await res.json();
      setResult({ status: res.status, ok: res.ok, body });
      if (res.ok) bumpData();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="State Machine & RBAC Lab"
        description="Visual workflow topology paired with a live backend guardrail tester against POST /api/requests/:id/transition."
      />

      {/* Interactive Visual SVG State Machine Diagram */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Controlled State Transition Graph</h2>
          <div className="flex items-center gap-2 text-xs">
            <Badge tone="accent">Creator Edge</Badge>
            <Badge tone="gold">Reviewer Edge</Badge>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-line bg-surface-2/40 p-4">
          <svg viewBox="0 0 820 260" className="mx-auto h-auto w-full max-w-4xl">
            <defs>
              <marker id="arrow-creator" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#1d4ed8" />
              </marker>
              <marker id="arrow-reviewer" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
              </marker>
            </defs>

            {/* Draft -> Submitted */}
            <path d="M 160 120 L 295 120" stroke="#1d4ed8" strokeWidth="2.2" fill="none" markerEnd="url(#arrow-creator)" />
            <text x="227" y="110" textAnchor="middle" className="fill-accent text-[11px] font-semibold">
              Submit (Creator)
            </text>

            {/* Draft -> Cancelled */}
            <path d="M 95 150 Q 95 225 585 225" stroke="#1d4ed8" strokeWidth="1.8" strokeDasharray="5 4" fill="none" markerEnd="url(#arrow-creator)" />
            <text x="330" y="242" textAnchor="middle" className="fill-accent text-[11px] font-semibold">
              Cancel before approval (Creator)
            </text>

            {/* Submitted -> Cancelled */}
            <path d="M 365 150 Q 390 212 585 215" stroke="#1d4ed8" strokeWidth="1.8" strokeDasharray="5 4" fill="none" markerEnd="url(#arrow-creator)" />

            {/* Submitted -> Approved */}
            <path d="M 435 105 Q 500 50 585 45" stroke="#d97706" strokeWidth="2.2" fill="none" markerEnd="url(#arrow-reviewer)" />
            <text x="505" y="58" textAnchor="middle" className="fill-gold-ink text-[11px] font-semibold">
              Approve (Reviewer)
            </text>

            {/* Submitted -> Rejected */}
            <path d="M 445 125 L 585 125" stroke="#d97706" strokeWidth="2.2" fill="none" markerEnd="url(#arrow-reviewer)" />
            <text x="515" y="115" textAnchor="middle" className="fill-gold-ink text-[11px] font-semibold">
              Reject + Remarks
            </text>

            {/* Nodes */}
            <g transform="translate(30,92)">
              <rect width="130" height="56" rx="10" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
              <text x="65" y="25" textAnchor="middle" className="fill-ink text-xs font-bold">
                1. Draft
              </text>
              <text x="65" y="42" textAnchor="middle" className="fill-muted text-[10px]">
                Editable by Owner
              </text>
            </g>

            <g transform="translate(300,92)">
              <rect width="145" height="56" rx="10" fill="var(--gold-soft)" stroke="#d97706" strokeWidth="2" />
              <text x="72" y="25" textAnchor="middle" className="fill-ink text-xs font-bold">
                2. Submitted
              </text>
              <text x="72" y="42" textAnchor="middle" className="fill-gold-ink text-[10px]">
                Awaiting Reviewer
              </text>
            </g>

            <g transform="translate(590,18)">
              <rect width="160" height="54" rx="10" fill="var(--ok-soft)" stroke="#059669" strokeWidth="2" />
              <text x="80" y="24" textAnchor="middle" className="fill-ok text-xs font-bold">
                3. Approved
              </text>
              <text x="80" y="40" textAnchor="middle" className="fill-muted text-[10px]">
                Terminal · Locked
              </text>
            </g>

            <g transform="translate(590,98)">
              <rect width="160" height="54" rx="10" fill="var(--danger-soft)" stroke="#dc2626" strokeWidth="2" />
              <text x="80" y="24" textAnchor="middle" className="fill-danger text-xs font-bold">
                4. Rejected
              </text>
              <text x="80" y="40" textAnchor="middle" className="fill-muted text-[10px]">
                Terminal · Remarks Stored
              </text>
            </g>

            <g transform="translate(590,185)">
              <rect width="160" height="54" rx="10" fill="var(--surface-2)" stroke="var(--line)" strokeWidth="2" />
              <text x="80" y="24" textAnchor="middle" className="fill-ink text-xs font-bold">
                5. Cancelled
              </text>
              <text x="80" y="40" textAnchor="middle" className="fill-muted text-[10px]">
                Terminal · Withdrawn
              </text>
            </g>
          </svg>
        </div>

        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <Th>From</Th>
                <Th>To</Th>
                <Th>Required Role</Th>
                <Th>Backend Policy</Th>
              </tr>
            </thead>
            <tbody>
              {MATRIX_ROWS.map((row) => (
                <tr key={`${row.from}-${row.to}`}>
                  <Td>
                    <StatusBadge status={row.from} />
                  </Td>
                  <Td>
                    <StatusBadge status={row.to} />
                  </Td>
                  <Td>
                    <RoleBadge role={row.role} />
                  </Td>
                  <Td className="text-xs text-muted">{row.rule}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </Card>

      {/* Interactive API / RBAC Tester */}
      <Card className="border-gold/40">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-gold" />
            <h2 className="text-base font-bold text-ink">Live Backend Guardrail Tester</h2>
          </div>
          <Badge tone="gold">x-user-id Enforcement</Badge>
        </div>

        {/* 1-Click Guardrail Attack Presets */}
        <div className="mb-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              const sub = requests.find((r) => r.status === 'Submitted');
              const c = users.find((u) => u.role === 'Creator');
              if (sub && c) void fireCall({ reqId: sub.id, userId: c.id, target: 'Approved' });
            }}
          >
            <Zap className="size-3.5 text-gold" /> Test: Creator tries Approve (403)
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              const app = requests.find((r) => r.status === 'Approved');
              if (app) void fireCall({ reqId: app.id, userId: app.createdBy, target: 'Cancelled' });
            }}
          >
            <Zap className="size-3.5 text-danger" /> Test: Cancel Approved (409)
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              const sub = requests.find((r) => r.status === 'Submitted');
              const rev = users.find((u) => u.role === 'Reviewer');
              if (sub && rev) void fireCall({ reqId: sub.id, userId: rev.id, target: 'Rejected', text: 'no' });
            }}
          >
            <Zap className="size-3.5 text-accent" /> Test: Reject without Remarks (400)
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Target Request">
            {(id) => (
              <Select id={id} value={selectedReqId} onChange={(e) => setSelectedReqId(e.target.value)}>
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} [{r.status}] — {r.title.slice(0, 34)}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Simulate Actor (x-user-id)">
            {(id) => (
              <Select id={id} value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Target Status">
            {(id) => (
              <Select
                id={id}
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value as 'Submitted' | 'Approved' | 'Rejected' | 'Cancelled')}
              >
                <option value="Submitted">Submitted</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Cancelled">Cancelled</option>
              </Select>
            )}
          </Field>
        </div>

        <div className="mt-4">
          <Field label="Remarks (optional, required for Rejected)">
            {(id) => <Textarea id={id} rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional transition remarks…" />}
          </Field>
        </div>

        <div className="mt-4 flex justify-end">
          <Button loading={busy} onClick={() => void fireCall()}>
            <Play className="size-4" /> Send API Transition Request
          </Button>
        </div>

        {result && (
          <div className="mt-4 space-y-2">
            <Alert tone={result.ok ? 'ok' : 'danger'} title={`HTTP ${result.status} ${result.ok ? 'Allowed' : 'Blocked by Backend'}`}>
              Response returned directly from <code>POST /api/requests/:id/transition</code>
            </Alert>
            <pre className="max-h-72 overflow-auto rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs text-ink">
              {JSON.stringify(result.body, null, 2)}
            </pre>
          </div>
        )}
      </Card>
    </div>
  );
}
