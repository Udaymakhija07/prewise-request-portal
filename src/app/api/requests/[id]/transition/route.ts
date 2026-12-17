import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, parseJsonBody, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { TransitionRequestSchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor(req);
    const { id } = await context.params;
    const input = TransitionRequestSchema.parse(await parseJsonBody(req));
    const service = new RequestService(getStore());
    const updated = await service.transition(id, input, actor);
    return NextResponse.json({ request: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
