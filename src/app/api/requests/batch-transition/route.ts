import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, parseJsonBody, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { BatchTransitionSchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';

export async function POST(req: NextRequest) {
  try {
    const actor = await requireActor(req);
    const input = BatchTransitionSchema.parse(await parseJsonBody(req));
    const service = new RequestService(getStore());
    const result = await service.batchTransition(input.ids, input.targetStatus, input.remarks, actor);
    const status = result.succeeded.length > 0 ? 200 : 400;
    return NextResponse.json(result, { status });
  } catch (err) {
    return handleApiError(err);
  }
}
