'use client';

import { BadgeCheck, Search } from 'lucide-react';
import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { formatIso, formatUsd } from '@/components/status-ui';
import { Alert, Badge, Button, Card, Input, PageHeader, Spinner } from '@/components/ui';
import type { MisSnapshot } from '@/lib/types';

function VerifyContent() {
  const searchParams = useSearchParams();
  const initial = searchParams.get('code') ?? '';
  const [code, setCode] = useState(initial);
  const [snapshot, setSnapshot] = useState<MisSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const verify = useCallback(async (target: string) => {
    const clean = target.trim();
    if (!clean) return;
    setLoading(true);
    setErr(null);
    setSnapshot(null);
    try {
      const res = await fetch(`/api/verify/${encodeURIComponent(clean)}`, { cache: 'no-store' });
      const json = (await res.json()) as { snapshot?: MisSnapshot; error?: { message: string } };
      if (!res.ok || !json.snapshot) throw new Error(json.error?.message ?? 'Verification code not found.');
      setSnapshot(json.snapshot);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initial) void verify(initial);
  }, [initial, verify]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void verify(code);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Verify Printed MIS Report"
        description="Check the authenticity and SHA-256 snapshot digest of any printed governance report issued from MIS Analytics."
      />

      <Card>
        <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
          <Input
            aria-label="Verification code"
            placeholder="Enter verification code (e.g., PW-A1B2C3D4)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="max-w-sm font-mono"
          />
          <Button type="submit" loading={loading} disabled={!code.trim()}>
            <Search className="size-4" /> Verify Report
          </Button>
        </form>
        <p className="mt-2 text-xs text-muted">
          Tip: Go to <strong>MIS Analytics</strong> and click <strong>Issue &amp; Print Verifiable Report</strong> to generate a new verification code.
        </p>
      </Card>

      {loading && <Spinner label="Checking cryptographic record…" />}
      {err && <Alert title="Verification Failed">{err}</Alert>}

      {snapshot && (
        <Card className="border-ok/40 bg-ok-soft/20">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <BadgeCheck className="size-5 text-ok" />
              <h2 className="text-base font-bold text-ink">Authentic MIS Report Verified</h2>
            </div>
            <Badge tone="ok">{snapshot.verificationCode}</Badge>
          </div>
          <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-muted">Reference Number</dt>
              <dd className="font-mono font-bold text-ink">{snapshot.refNo}</dd>
            </div>
            <div>
              <dt className="text-muted">Issued By</dt>
              <dd className="font-semibold text-ink">
                {snapshot.issuedByName} ({snapshot.issuedByRole})
              </dd>
            </div>
            <div>
              <dt className="text-muted">Issued At</dt>
              <dd className="text-ink">{formatIso(snapshot.issuedAt)}</dd>
            </div>
            <div>
              <dt className="text-muted">Total Requests / Budget</dt>
              <dd className="font-semibold text-ink">
                {snapshot.metrics.total} requests · {formatUsd(snapshot.metrics.totalEstimatedCostUsd)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted">SHA-256 Digest</dt>
              <dd className="mt-0.5 break-all font-mono text-[11px] text-ink">{snapshot.digest}</dd>
            </div>
          </dl>
        </Card>
      )}
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <VerifyContent />
    </Suspense>
  );
}
