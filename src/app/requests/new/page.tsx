'use client';

import { ArrowLeft, CheckSquare, Layers, Plus, Send, Sparkles, Trash2, Wand2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { usePortal } from '@/components/portal-context';
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Select, Textarea } from '@/components/ui';
import { getBlueprintById, REQUEST_BLUEPRINTS } from '@/lib/templates';
import { CATEGORIES, PRIORITIES, type Category, type ExtractedMetadata, type Priority } from '@/lib/types';

const SAMPLE_NOTES = [
  {
    label: 'Critical Security Incident',
    text: `Subject: Urgent IAM Role Audit & Token Signing Rotation
Hi team — we detected stale service tokens during Q4 compliance testing.
- Rotate JWT signing keys in production KMS by 2026-12-20
- Enforce strict RBAC role verification on all state-transition routes
- Estimated vendor/audit verification spend: $1,200
This is P0 / urgent before the year-end freeze.`,
  },
  {
    label: 'Supabase Database Upgrade',
    text: `Subject: Provision Read-Replica for Analytics Dashboard
Our reporting queries are competing with OLTP writes during peak hours.
- Upgrade PostgreSQL instance tier and enable PgBouncer pooling
- Estimated cost: $850/month
- Target completion: 2026-12-26`,
  },
];

export default function NewRequestPage() {
  const router = useRouter();
  const { actor, notify, bumpData } = usePortal();

  const [rawText, setRawText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractedMeta, setExtractedMeta] = useState<ExtractedMetadata | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('Operations');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [checklistItems, setChecklistItems] = useState<string[]>([]);
  const [newCheckLabel, setNewCheckLabel] = useState('');
  const [activeBlueprintName, setActiveBlueprintName] = useState<string | null>(null);
  const [submittingMode, setSubmittingMode] = useState<'draft' | 'submit' | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function applyBlueprint(bpId: string) {
    const bp = getBlueprintById(bpId);
    if (!bp) return;
    setTitle(bp.titleTemplate);
    setDescription(bp.descriptionTemplate);
    setCategory(bp.category);
    setPriority(bp.priority);
    setEstimatedCost(bp.estimatedCostUsd !== null ? String(bp.estimatedCostUsd) : '');
    const due = new Date(Date.now() + bp.defaultDueDays * 86_400_000).toISOString().slice(0, 10);
    setDueDate(due);
    setChecklistItems([...bp.checklist]);
    setActiveBlueprintName(`${bp.code} · ${bp.name}`);
    notify(`Applied blueprint: ${bp.name}`, 'ok');
  }

  useEffect(() => {
    const bpParam = new URLSearchParams(window.location.search).get('blueprint');
    if (bpParam) applyBlueprint(bpParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleExtract() {
    setErr(null);
    setExtracting(true);
    try {
      const res = await fetch('/api/requests/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText }),
      });
      const json = (await res.json()) as {
        extraction?: {
          title: string;
          description: string;
          estimatedCostUsd: number | null;
          dueDate: string | null;
          extractedMeta: ExtractedMetadata;
        };
        error?: { message: string; details?: { issues?: { path: string; message: string }[] } };
      };
      if (!res.ok || !json.extraction) {
        const detail = json.error?.details?.issues?.map((i) => `${i.path}: ${i.message}`).join(' ');
        throw new Error(detail || json.error?.message || 'Extraction failed.');
      }
      const ex = json.extraction;
      setTitle(ex.title);
      setDescription(ex.description);
      setCategory(ex.extractedMeta.suggestedCategory);
      setPriority(ex.extractedMeta.suggestedPriority);
      setEstimatedCost(ex.estimatedCostUsd !== null ? String(ex.estimatedCostUsd) : '');
      setDueDate(ex.dueDate ?? '');
      setExtractedMeta(ex.extractedMeta);
      if (checklistItems.length === 0 && ex.extractedMeta.actionItems.length > 0) {
        setChecklistItems(ex.extractedMeta.actionItems.slice(0, 5));
      }
      notify(`Extracted structured fields (${ex.extractedMeta.source} mode).`, 'ok');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Extraction failed.');
    } finally {
      setExtracting(false);
    }
  }

  async function handleSave(submitImmediately: boolean) {
    setErr(null);
    setSubmittingMode(submitImmediately ? 'submit' : 'draft');
    try {
      const createRes = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          priority,
          estimatedCostUsd: estimatedCost.trim() ? Number(estimatedCost) : null,
          dueDate: dueDate.trim() || null,
          extractedMeta,
          checklist: checklistItems.filter((c) => c.trim().length >= 2),
        }),
      });
      const createJson = (await createRes.json()) as {
        request?: { id: string; code: string };
        error?: { message: string; details?: { issues?: { path: string; message: string }[] } };
      };
      if (!createRes.ok || !createJson.request) {
        const detail = createJson.error?.details?.issues?.map((i) => `${i.path}: ${i.message}`).join(' · ');
        throw new Error(detail || createJson.error?.message || 'Failed to create request.');
      }

      if (submitImmediately) {
        const trRes = await fetch(`/api/requests/${createJson.request.id}/transition`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetStatus: 'Submitted' }),
        });
        const trJson = (await trRes.json()) as { error?: { message: string } };
        if (!trRes.ok) {
          throw new Error(trJson.error?.message ?? 'Draft created, but submission failed.');
        }
        notify(`Request ${createJson.request.code} created and submitted for review!`, 'ok');
      } else {
        notify(`Draft ${createJson.request.code} saved.`, 'ok');
      }

      bumpData();
      router.push(`/requests/${createJson.request.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save request.');
    } finally {
      setSubmittingMode(null);
    }
  }

  function onSubmitForm(e: FormEvent) {
    e.preventDefault();
    void handleSave(false);
  }

  if (actor && actor.role !== 'Creator') {
    return (
      <div className="space-y-4">
        <Link href="/requests" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          <ArrowLeft className="size-4" /> Back to Requests
        </Link>
        <Alert tone="warn" title="Creator Role Required">
          You are currently acting as <strong>{actor.name} ({actor.role})</strong>. Only <strong>Creator</strong> personas can create draft requests. Switch to a Creator in the top bar to continue.
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <Link href="/requests" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          <ArrowLeft className="size-4" /> Back to Requests
        </Link>
      </div>

      <PageHeader
        title="New Request"
        description="Start from a Governance Blueprint, paste unstructured notes for AI extraction, or configure scope manually."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Apply blueprint template"
              value=""
              onChange={(e) => {
                if (e.target.value) applyBlueprint(e.target.value);
              }}
              className="h-8 w-52 text-xs"
            >
              <option value="">Load Governance Blueprint…</option>
              {REQUEST_BLUEPRINTS.map((bp) => (
                <option key={bp.id} value={bp.id}>
                  {bp.code} · {bp.name}
                </option>
              ))}
            </Select>
            <Link href="/templates">
              <Button variant="secondary" size="sm">
                <Layers className="size-3.5" /> Catalogue
              </Button>
            </Link>
          </div>
        }
      />

      {activeBlueprintName && (
        <Alert tone="accent" title="Blueprint Loaded">
          Pre-populated from <strong>{activeBlueprintName}</strong>. Review fields and verification checklist items before saving.
        </Alert>
      )}

      {err && <Alert title="Validation / Workflow Error">{err}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Structured Request Form */}
        <Card>
          <form onSubmit={onSubmitForm} className="space-y-4" noValidate>
            <Field label="Request Title" hint="4 to 140 characters, action-oriented summary.">
              {(id) => (
                <Input
                  id={id}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Provision Read-Replica for Analytics Dashboard"
                  required
                />
              )}
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                {(id) => (
                  <Select id={id} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Priority">
                {(id) => (
                  <Select id={id} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>

            <Field label="Description & Justification" hint="Minimum 10 characters. Describe scope, business need, and acceptance criteria.">
              {(id) => (
                <Textarea
                  id={id}
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explain what needs to change, why, and expected operational impact…"
                  required
                />
              )}
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Estimated Cost (USD, optional)">
                {(id) => (
                  <Input
                    id={id}
                    type="number"
                    min="0"
                    step="1"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(e.target.value)}
                    placeholder="e.g., 1200"
                  />
                )}
              </Field>
              <Field label="Target Due Date (optional)">
                {(id) => <Input id={id} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />}
              </Field>
            </div>

            {/* Pre-submission Verification Checklist Builder */}
            <div className="rounded-xl border border-line bg-surface-2/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <CheckSquare className="size-4 text-accent" />
                  <span className="text-xs font-bold uppercase tracking-wide text-ink">Verification Checklist ({checklistItems.length})</span>
                </div>
                {extractedMeta && extractedMeta.actionItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setChecklistItems(extractedMeta.actionItems)}
                    className="cursor-pointer text-[11px] font-semibold text-accent hover:underline"
                  >
                    Import from AI Action Items
                  </button>
                )}
              </div>

              {checklistItems.length > 0 && (
                <ul className="space-y-1.5">
                  {checklistItems.map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs">
                      <span className="text-ink">{item}</span>
                      <button
                        type="button"
                        aria-label="Remove checklist item"
                        onClick={() => setChecklistItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="cursor-pointer text-muted hover:text-danger"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex gap-2">
                <Input
                  placeholder="Add verification gate (e.g., Load test validated in staging)…"
                  value={newCheckLabel}
                  onChange={(e) => setNewCheckLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const v = newCheckLabel.trim();
                      if (v.length >= 2) {
                        setChecklistItems((prev) => [...prev, v]);
                        setNewCheckLabel('');
                      }
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const v = newCheckLabel.trim();
                    if (v.length >= 2) {
                      setChecklistItems((prev) => [...prev, v]);
                      setNewCheckLabel('');
                    }
                  }}
                >
                  <Plus className="size-3.5" /> Add
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
              <Button type="submit" variant="secondary" loading={submittingMode === 'draft'} disabled={submittingMode !== null}>
                Save as Draft
              </Button>
              <Button
                type="button"
                loading={submittingMode === 'submit'}
                disabled={submittingMode !== null}
                onClick={() => void handleSave(true)}
              >
                <Send className="size-4" /> Save & Submit for Review
              </Button>
            </div>
          </form>
        </Card>

        {/* AI / Structured Extraction Panel */}
        <div className="space-y-4">
          <Card className="border-gold/50 bg-gold-soft/25">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-gold" />
                <h2 className="text-sm font-bold text-ink">Structured LLM Extractor</h2>
              </div>
              <Badge tone="gold">Zod Schema</Badge>
            </div>
            <p className="mb-3 text-xs text-muted">
              Paste raw email/Slack notes below. Uses OpenAI/Gemini when configured, or the built-in offline structured extractor.
            </p>

            <div className="mb-2 flex flex-wrap gap-1.5">
              {SAMPLE_NOTES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setRawText(s.text)}
                  className="cursor-pointer rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium text-accent hover:bg-accent-soft"
                >
                  Load: {s.label}
                </button>
              ))}
            </div>

            <Textarea
              aria-label="Raw unstructured notes"
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste unstructured request email, Slack thread, or notes here…"
            />

            <Button
              type="button"
              variant="primary"
              className="mt-3 w-full"
              loading={extracting}
              disabled={rawText.trim().length < 15}
              onClick={() => void handleExtract()}
            >
              <Wand2 className="size-4" /> Extract & Populate Form
            </Button>
          </Card>

          {extractedMeta && (
            <Card>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-muted">Extracted Insights</span>
                <div className="flex items-center gap-1.5">
                  {extractedMeta.riskLevel && (
                    <Badge tone={extractedMeta.riskLevel === 'High' ? 'danger' : extractedMeta.riskLevel === 'Medium' ? 'warn' : 'ok'}>
                      {extractedMeta.riskLevel} Risk
                    </Badge>
                  )}
                  <Badge tone="ok">{Math.round(extractedMeta.confidence * 100)}% conf.</Badge>
                </div>
              </div>
              <p className="text-xs text-ink">{extractedMeta.summary}</p>
              <p className="mt-2 text-xs text-muted">
                <strong>Impact:</strong> {extractedMeta.estimatedImpact}
              </p>
              {extractedMeta.complianceFlags && extractedMeta.complianceFlags.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {extractedMeta.complianceFlags.map((flag) => (
                    <Badge key={flag} tone="accent">
                      {flag}
                    </Badge>
                  ))}
                </div>
              )}
              {extractedMeta.actionItems.length > 0 && (
                <div className="mt-3">
                  <div className="text-[11px] font-semibold uppercase text-muted">Action Items</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink">
                    {extractedMeta.actionItems.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-1">
                {extractedMeta.tags.map((t) => (
                  <Badge key={t} tone="neutral">
                    #{t}
                  </Badge>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
