import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, jsonError, parseJsonBody, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { UpdateDraftSchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';
import { getAvailableTransitions, verifyAuditChain } from '@/lib/workflow';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor(req);
    const { id } = await context.params;
    const store = getStore();
    const request = await store.findRequestById(id);
    if (!request) {
      return jsonError(404, 'NOT_FOUND', `Request "${id}" was not found.`);
    }
    return NextResponse.json({
      request,
      availableTransitions: getAvailableTransitions(request.status, actor.id, actor.role, request.createdBy),
      canEdit: actor.role === 'Creator' && actor.id === request.createdBy && request.status === 'Draft',
      auditChain: verifyAuditChain(request.events),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor(req);
    const { id } = await context.params;
    const input = UpdateDraftSchema.parse(await parseJsonBody(req));
    const service = new RequestService(getStore());
    const updated = await service.updateDraft(id, input, actor);
    return NextResponse.json({ request: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
