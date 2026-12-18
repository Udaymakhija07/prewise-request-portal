import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { getStore } from '@/lib/store';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor(req);
    const { id } = await context.params;
    const service = new RequestService(getStore());
    const request = await service.cloneRequest(id, actor);
    return NextResponse.json({ request }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
