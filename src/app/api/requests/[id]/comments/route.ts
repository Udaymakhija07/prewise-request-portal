import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, parseJsonBody, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { AddCommentSchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor(req);
    const { id } = await context.params;
    const { body } = AddCommentSchema.parse(await parseJsonBody(req));
    const request = await new RequestService(getStore()).addComment(id, body, actor);
    return NextResponse.json({ request }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
