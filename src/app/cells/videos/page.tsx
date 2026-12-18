'use client';

import {
  CheckCircle2,
  Clapperboard,
  Eye,
  Film,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Square,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { confettiBurst } from '@/components/celebrate';
import { usePortal } from '@/components/portal-context';
import { Avatar } from '@/components/status-ui';
import { Alert, Badge, Button, Card, Empty, Field, Input, PageHeader, Select, Spinner, Textarea } from '@/components/ui';
import type { CellVideoBriefing, GovernanceCell } from '@/lib/cells';

export default function CellVideosPage() {
  const { actor, notify, bumpData, dataVersion } = usePortal();
  const [cells, setCells] = useState<GovernanceCell[]>([]);
  const [videos, setVideos] = useState<CellVideoBriefing[]>([]);
  const [loading, setLoading] = useState(true);
  const [cellFilter, setCellFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CellVideoBriefing['status']>('ALL');

  // Active Video Player Modal
  const [activeVideo, setActiveVideo] = useState<CellVideoBriefing | null>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const [reviewRemarks, setReviewRemarks] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Create / Record Briefing Modal
  const [showCreate, setShowCreate] = useState(false);
  const [formCellId, setFormCellId] = useState('cell-platform');
  const [formMonth, setFormMonth] = useState('2026-12');
  const [formTitle, setFormTitle] = useState('');
  const [formAchieved, setFormAchieved] = useState('');
  const [formFellShort, setFormFellShort] = useState('');
  const [formNextMonth, setFormNextMonth] = useState('');
  const [formMediaUrl, setFormMediaUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Browser Screen Recorder state
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, vRes] = await Promise.all([
        fetch('/api/cells?status=all', { cache: 'no-store' }),
        fetch('/api/cells/videos', { cache: 'no-store' }),
      ]);
      const cJson = (await cRes.json()) as { cells?: GovernanceCell[] };
      const vJson = (await vRes.json()) as { videos?: CellVideoBriefing[] };
      setCells(cJson.cells ?? []);
      setVideos(vJson.videos ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search).get('cellId');
    if (sp) setCellFilter(sp);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll, dataVersion]);

  // Animated briefing playback timer when playing structured slide-reel
  useEffect(() => {
    if (!activeVideo || activeVideo.mediaUrl || !playing) return;
    const iv = setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + speed;
        if (next >= activeVideo.durationSec) {
          setPlaying(false);
          return activeVideo.durationSec;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [activeVideo, playing, speed]);

  const visibleVideos = useMemo(() => {
    return videos.filter((v) => {
      if (cellFilter && v.cellId !== cellFilter) return false;
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      return true;
    });
  }, [cellFilter, statusFilter, videos]);

  async function openPlayer(v: CellVideoBriefing) {
    setActiveVideo(v);
    setElapsedSec(0);
    setPlaying(true);
    setReviewRemarks('');
    const res = await fetch('/api/cells/videos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'view', videoId: v.id }),
    });
    if (res.ok) {
      const json = (await res.json()) as { video?: CellVideoBriefing };
      if (json.video) {
        setActiveVideo(json.video);
        setVideos((prev) => prev.map((x) => (x.id === json.video!.id ? json.video! : x)));
      }
    }
  }

  async function handleReview(decision: 'Approved' | 'Needs Revision') {
    if (!activeVideo) return;
    setReviewBusy(true);
    try {
      const res = await fetch('/api/cells/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'review',
          videoId: activeVideo.id,
          decision,
          remarks: reviewRemarks.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { video?: CellVideoBriefing; error?: { message: string } };
      if (!res.ok || !json.video) throw new Error(json.error?.message ?? 'Review failed.');
      if (decision === 'Approved') confettiBurst();
      notify(`Video "${json.video.title}" marked ${decision}.`, decision === 'Approved' ? 'ok' : 'warn');
      setActiveVideo(json.video);
      bumpData();
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Unable to review video.', 'danger');
    } finally {
      setReviewBusy(false);
    }
  }

  async function startScreenRecording() {
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        notify('Screen recording is unavailable in this browser context.', 'warn');
        return;
      }
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      streamRef.current = stream;
      const chunks: BlobPart[] = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        setFormMediaUrl(url);
        setRecording(false);
        stream.getTracks().forEach((t) => t.stop());
        notify('Screen walkthrough recorded and attached!', 'ok');
      };
      rec.start();
      setRecording(true);
    } catch {
      notify('Screen recording cancelled or blocked.', 'warn');
    }
  }

  function stopScreenRecording() {
    recorderRef.current?.stop();
  }

  function handleLocalFile(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setRecordedUrl(url);
    setFormMediaUrl(url);
    notify(`Attached video file: ${file.name}`, 'ok');
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/cells/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cellId: formCellId,
          month: formMonth,
          title: formTitle,
          achieved: formAchieved,
          fellShort: formFellShort,
          nextMonth: formNextMonth,
          mediaUrl: formMediaUrl.trim() || null,
        }),
      });
      const json = (await res.json()) as { video?: CellVideoBriefing; error?: { message: string } };
      if (!res.ok || !json.video) throw new Error(json.error?.message ?? 'Failed to publish briefing.');
      notify(`Submitted briefing "${json.video.title}".`, 'ok');
      setShowCreate(false);
      setFormTitle('');
      setFormAchieved('');
      setFormFellShort('');
      setFormNextMonth('');
      setFormMediaUrl('');
      setRecordedUrl(null);
      bumpData();
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Unable to submit briefing.', 'danger');
    } finally {
      setSubmitting(false);
    }
  }

  const currentChapter = useMemo(() => {
    if (!activeVideo) return null;
    const matched = [...activeVideo.chapters].reverse().find((ch) => elapsedSec >= ch.atSec);
    return matched ?? activeVideo.chapters[0];
  }, [activeVideo, elapsedSec]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cell Video Briefings & Screen Demo Hub"
        description="Monthly e-Video style executive briefings: what each cell achieved, where they fell short, and what comes next — with built-in screen recorder & Reviewer approval."
        actions={
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="size-3.5" /> Record / Upload Briefing
          </Button>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'Approved', 'Pending Review', 'Needs Revision'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === st ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted hover:text-ink'
              }`}
            >
              {st === 'ALL' ? `All Briefings (${videos.length})` : st}
            </button>
          ))}
        </div>

        <Select aria-label="Filter by Cell" value={cellFilter} onChange={(e) => setCellFilter(e.target.value)} className="w-64">
          <option value="">All Governance Cells</option>
          {cells.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} · {c.name}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <Spinner label="Loading cell video briefings…" />
      ) : visibleVideos.length === 0 ? (
        <Empty title="No briefing videos match these filters">Submit or record a new Cell Video briefing to get started.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleVideos.map((v) => (
            <Card key={v.id} className="flex flex-col justify-between gap-4 overflow-hidden p-0">
              {/* Video Poster Stage */}
              <button
                type="button"
                onClick={() => void openPlayer(v)}
                className="group relative flex h-44 w-full cursor-pointer flex-col justify-between bg-gradient-to-br from-[#1d2419] via-[#2a3322] to-[#121510] p-4 text-left text-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider">
                    {v.cellCode} · {v.month}
                  </span>
                  <Badge
                    tone={v.status === 'Approved' ? 'ok' : v.status === 'Pending Review' ? 'warn' : 'danger'}
                  >
                    {v.status}
                  </Badge>
                </div>

                <div className="flex items-center justify-center">
                  <span className="flex size-12 items-center justify-center rounded-full bg-white/20 backdrop-blur transition group-hover:scale-110 group-hover:bg-gold">
                    <Play className="ml-0.5 size-5 fill-white text-white" />
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-white/80">
                  <span className="inline-flex items-center gap-1">
                    <Film className="size-3.5" /> {v.mediaUrl ? 'Recorded Clip' : 'Interactive Briefing'}
                  </span>
                  <span className="inline-flex items-center gap-2 font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="size-3" /> {v.views}
                    </span>
                    <span>0:{String(v.durationSec).padStart(2, '0')}</span>
                  </span>
                </div>
              </button>

              {/* 3-Part Executive Summary */}
              <div className="space-y-3 px-4 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-ink">{v.title}</h3>
                  <p className="mt-0.5 text-xs text-muted">{v.cellName}</p>
                </div>

                <div className="space-y-2 rounded-lg border border-line bg-surface-2/40 p-3 text-xs">
                  <div>
                    <span className="font-semibold text-ok">Achieved: </span>
                    <span className="text-ink">{v.achieved}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-warn">Fell short: </span>
                    <span className="text-muted">{v.fellShort}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-accent">Next cycle: </span>
                    <span className="text-ink">{v.nextMonth}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-line pt-3 text-xs">
                  <span className="inline-flex items-center gap-2">
                    <Avatar name={v.presenterName} size="xs" />
                    <span className="font-medium text-ink">{v.presenterName}</span>
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => void openPlayer(v)}>
                    <Play className="size-3" /> Watch &amp; Review
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Interactive Briefing Player + Reviewer Approval Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
          <div className="modal-in max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <span className="font-mono text-[11px] font-semibold text-accent">
                  {activeVideo.cellCode} · {activeVideo.month}
                </span>
                <h2 className="text-base font-bold text-ink">{activeVideo.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setActiveVideo(null);
                }}
                className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {/* Video Viewport */}
              {activeVideo.mediaUrl ? (
                <video
                  src={activeVideo.mediaUrl}
                  controls
                  autoPlay
                  className="aspect-video w-full rounded-xl bg-black"
                />
              ) : (
                <div className="rounded-xl border border-line bg-gradient-to-br from-[#1d2419] via-[#2a3322] to-[#121510] p-6 text-white">
                  <div className="flex items-center justify-between text-xs text-white/75">
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <Radio className={`size-3.5 ${playing ? 'animate-pulse text-emerald-400' : 'text-white/50'}`} />
                      {playing ? 'PLAYING INTERACTIVE BRIEFING' : 'PAUSED'}
                    </span>
                    <span className="font-mono">
                      0:{String(Math.floor(elapsedSec)).padStart(2, '0')} / 0:{String(activeVideo.durationSec).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="my-8 space-y-3 text-center">
                    <span className="inline-block rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      {currentChapter?.heading}
                    </span>
                    <p className="mx-auto max-w-xl text-lg font-bold leading-snug sm:text-xl">
                      {currentChapter?.bullet}
                    </p>
                    <p className="text-xs text-white/70">
                      Presenter: {activeVideo.presenterName} · {activeVideo.cellName}
                    </p>
                  </div>

                  {/* Chapter Scrub Bar */}
                  <div className="space-y-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${Math.min(100, (elapsedSec / activeVideo.durationSec) * 100)}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setPlaying(!playing)}>
                          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                          {playing ? 'Pause' : 'Play'}
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => { setElapsedSec(0); setPlaying(true); }}>
                          <RotateCcw className="size-3.5" /> Restart
                        </Button>
                        <button
                          type="button"
                          onClick={() => setSpeed(speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1)}
                          className="cursor-pointer rounded-md border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-xs font-semibold hover:bg-white/20"
                        >
                          {speed}x
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeVideo.chapters.map((ch) => (
                          <button
                            key={ch.heading}
                            type="button"
                            onClick={() => setElapsedSec(ch.atSec)}
                            className={`cursor-pointer rounded px-2 py-1 text-[10px] font-medium transition ${
                              currentChapter?.heading === ch.heading
                                ? 'bg-amber-400 text-slate-950 font-bold'
                                : 'bg-white/10 text-white/80 hover:bg-white/20'
                            }`}
                          >
                            0:{String(ch.atSec).padStart(2, '0')} {ch.heading}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Reviewer Approval Box */}
              <div className="rounded-xl border border-line bg-surface-2/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                    <span>Review Status:</span>
                    <Badge tone={activeVideo.status === 'Approved' ? 'ok' : activeVideo.status === 'Pending Review' ? 'warn' : 'danger'}>
                      {activeVideo.status}
                    </Badge>
                    {activeVideo.reviewedByName && (
                      <span className="text-muted">by {activeVideo.reviewedByName}</span>
                    )}
                  </div>
                  <span className="text-xs text-muted">
                    Acting as: <strong className="text-ink">{actor?.name} ({actor?.role})</strong>
                  </span>
                </div>

                {activeVideo.reviewRemarks && (
                  <p className="text-xs text-muted">Remarks: &ldquo;{activeVideo.reviewRemarks}&rdquo;</p>
                )}

                {actor?.role === 'Reviewer' ? (
                  <div className="space-y-2 pt-1">
                    <Input
                      placeholder="Review remarks (min 8 chars if requesting revision)…"
                      value={reviewRemarks}
                      onChange={(e) => setReviewRemarks(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="ok" loading={reviewBusy} onClick={() => void handleReview('Approved')}>
                        <CheckCircle2 className="size-3.5" /> Approve Briefing
                      </Button>
                      <Button size="sm" variant="danger" loading={reviewBusy} onClick={() => void handleReview('Needs Revision')}>
                        <XCircle className="size-3.5" /> Needs Revision
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Alert tone="accent">
                    Switch to a <strong>Reviewer</strong> persona (Rohan Sharma or Priya Nair) in the top bar to Approve or Request Revision on this briefing.
                  </Alert>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Submit / Record New Cell Briefing Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
          <form
            onSubmit={handleCreate}
            className="modal-in max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Clapperboard className="size-4 text-accent" />
                <h2 className="text-base font-bold text-ink">Submit Cell Monthly Video Briefing</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="cursor-pointer rounded-lg p-1 text-muted hover:bg-surface-2"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Cell">
                {(id) => (
                  <Select id={id} value={formCellId} onChange={(e) => setFormCellId(e.target.value)}>
                    {cells.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Cycle Month">
                {(id) => <Input id={id} type="month" value={formMonth} onChange={(e) => setFormMonth(e.target.value)} required />}
              </Field>
            </div>

            <Field label="Briefing Title">
              {(id) => (
                <Input
                  id={id}
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., December SRE Reliability & Failover Walkthrough"
                />
              )}
            </Field>

            {/* Screen Recorder OR Local Upload OR URL */}
            <div className="rounded-xl border border-line bg-surface-2/50 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-ink">Video Recording / Attachment (Optional)</span>
                <div className="flex flex-wrap gap-2">
                  {!recording ? (
                    <Button type="button" size="sm" variant="secondary" onClick={() => void startScreenRecording()}>
                      <Radio className="size-3.5 text-danger" /> Record Screen
                    </Button>
                  ) : (
                    <Button type="button" size="sm" variant="danger" onClick={stopScreenRecording}>
                      <Square className="size-3.5" /> Stop Recording
                    </Button>
                  )}
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-surface-2">
                    <Upload className="size-3.5" /> Upload MP4/WebM
                    <input
                      type="file"
                      accept="video/*"
                      className="sr-only"
                      onChange={(e) => handleLocalFile(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
              <Input
                placeholder="Or leave empty for interactive auto-chapter briefing / paste MP4 URL…"
                value={formMediaUrl}
                onChange={(e) => setFormMediaUrl(e.target.value)}
              />
              {recordedUrl && <video src={recordedUrl} controls className="max-h-40 w-full rounded-lg bg-black" />}
            </div>

            <Field label="1. What We Achieved">
              {(id) => (
                <Textarea
                  id={id}
                  required
                  rows={2}
                  value={formAchieved}
                  onChange={(e) => setFormAchieved(e.target.value)}
                  placeholder="Key milestones shipped and measurable SLA improvements…"
                />
              )}
            </Field>
            <Field label="2. Where We Fell Short">
              {(id) => (
                <Textarea
                  id={id}
                  required
                  rows={2}
                  value={formFellShort}
                  onChange={(e) => setFormFellShort(e.target.value)}
                  placeholder="Blockers, delayed items, or incidents encountered…"
                />
              )}
            </Field>
            <Field label="3. What Comes Next">
              {(id) => (
                <Textarea
                  id={id}
                  required
                  rows={2}
                  value={formNextMonth}
                  onChange={(e) => setFormNextMonth(e.target.value)}
                  placeholder="Next cycle priorities and governance dependencies…"
                />
              )}
            </Field>

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button type="button" variant="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Publish Briefing
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
