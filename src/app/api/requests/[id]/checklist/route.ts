import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, parseJsonBody, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { AddChecklistSchema, DeleteChecklistSchema, ToggleChecklistSchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor(req);
    const { id } = await context.params;
    const { label } = AddChecklistSchema.parse(await parseJsonBody(req));
    const request = await new RequestService(getStore()).addChecklistItem(id, label, actor);
    return NextResponse.json({ request }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor(req);
    const { id } = await context.params;
    const { itemId, done } = ToggleChecklistSchema.parse(await parseJsonBody(req));
    const request = await new RequestService(getStore()).toggleChecklistItem(id, itemId, done, actor);
    return NextResponse.json({ request });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor(req);
    const { id } = await context.params;
    const { itemId } = DeleteChecklistSchema.parse(await parseJsonBody(req));
    const request = await new RequestService(getStore()).removeChecklistItem(id, itemId, actor);
    return NextResponse.json({ request });
  } catch (err) {
    return handleApiError(err);
  }
}
