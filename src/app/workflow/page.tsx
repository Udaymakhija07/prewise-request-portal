'use client';

import { Play, ShieldAlert } from 'lucide-react';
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

  async function fireCall() {
    if (!selectedReqId || !selectedUserId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/requests/${selectedReqId}/transition`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': selectedUserId,
        },
        body: JSON.stringify({ targetStatus, remarks: remarks.trim() || undefined }),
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
        title="Workflow & RBAC Lab"
        description="Inspect the centralized status transition matrix and fire live backend API requests to verify RBAC and invalid-transition guards."
      />

      {/* State Machine Matrix */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-ink">Centralized Transition Rules (`src/lib/workflow.ts`)</h2>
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
        <p className="mt-3 text-xs text-muted">
          <strong>Terminal States:</strong> <code>Approved</code>, <code>Rejected</code>, and <code>Cancelled</code> accept zero outbound transitions. Attempting to cancel an <code>Approved</code> request returns HTTP <code>409 Conflict</code> (<code>ALREADY_APPROVED</code>).
        </p>
      </Card>

      {/* Interactive API / RBAC Tester */}
      <Card className="border-gold/50">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="size-5 text-gold" />
          <h2 className="text-base font-bold text-ink">Live Backend Guardrail Tester</h2>
        </div>
        <p className="mb-4 text-xs text-muted">
          Test any role + transition combination directly against <code>POST /api/requests/:id/transition</code> using the <code>x-user-id</code> header — try having a Creator approve a request (403) or cancelling an Approved request (409).
        </p>

        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Target Request">
            {(id) => (
              <Select id={id} value={selectedReqId} onChange={(e) => setSelectedReqId(e.target.value)}>
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} [{r.status}] — {r.title.slice(0, 36)}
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
              <Badge tone={result.ok ? 'ok' : 'danger'}>{result.ok ? '200 OK' : `HTTP ${result.status}`}</Badge>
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
