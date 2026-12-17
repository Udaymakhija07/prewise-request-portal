import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { handleApiError, parseJsonBody, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { getStore } from '@/lib/store';

const MarkReadSchema = z.object({
  ids: z.array(z.string().trim().min(1)).max(50),
});

export async function GET(req: NextRequest) {
  try {
    const actor = await requireActor(req);
    const data = await new RequestService(getStore()).listNotifications(actor);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireActor(req);
    const { ids } = MarkReadSchema.parse(await parseJsonBody(req));
    await getStore().markNotificationsRead(actor.id, ids);
    const data = await new RequestService(getStore()).listNotifications(actor);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
