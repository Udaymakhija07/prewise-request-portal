import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createCellVideo, incrementVideoViews, listCellVideos, reviewCellVideo } from '@/lib/cells';
import { handleApiError, parseJsonBody, requireActor } from '@/lib/http';

const CreateVideoSchema = z.object({
  action: z.literal('create').optional(),
  cellId: z.string().trim().min(1),
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be YYYY-MM.'),
  title: z.string().trim().min(5, 'Title must be at least 5 characters.').max(140),
  achieved: z.string().trim().min(8, 'Summarize achievements (min 8 characters).').max(600),
  fellShort: z.string().trim().min(5, 'Summarize gaps/blockers (min 5 characters).').max(600),
  nextMonth: z.string().trim().min(5, 'Summarize next cycle plan (min 5 characters).').max(600),
  durationSec: z.number().min(5).max(3600).optional(),
  mediaUrl: z.string().max(2000).nullable().optional(),
});

const ReviewVideoSchema = z.object({
  action: z.literal('review'),
  videoId: z.string().trim().min(1),
  decision: z.enum(['Approved', 'Needs Revision']),
  remarks: z.string().trim().max(500).optional(),
});

const ViewVideoSchema = z.object({
  action: z.literal('view'),
  videoId: z.string().trim().min(1),
});

export async function GET(req: NextRequest) {
  try {
    await requireActor(req);
    const sp = new URL(req.url).searchParams;
    const cellId = sp.get('cellId') || undefined;
    const statusParam = sp.get('status');
    const status =
      statusParam === 'Approved' || statusParam === 'Pending Review' || statusParam === 'Needs Revision'
        ? statusParam
        : undefined;
    const videos = listCellVideos({ cellId, status });
    return NextResponse.json({ videos });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireActor(req);
    const raw = (await parseJsonBody(req)) as Record<string, unknown>;

    if (raw.action === 'review') {
      const parsed = ReviewVideoSchema.parse(raw);
      try {
        const video = reviewCellVideo(parsed.videoId, parsed.decision, parsed.remarks, actor);
        return NextResponse.json({ video });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Review failed.';
        const status = msg.startsWith('FORBIDDEN_ROLE') ? 403 : msg.startsWith('REMARKS_REQUIRED') ? 400 : 404;
        return NextResponse.json({ error: { code: msg.split(':')[0], message: msg } }, { status });
      }
    }

    if (raw.action === 'view') {
      const parsed = ViewVideoSchema.parse(raw);
      const video = incrementVideoViews(parsed.videoId);
      if (!video) {
        return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'Video not found.' } }, { status: 404 });
      }
      return NextResponse.json({ video });
    }

    const parsed = CreateVideoSchema.parse(raw);
    const video = createCellVideo(parsed, actor);
    return NextResponse.json({ video }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
