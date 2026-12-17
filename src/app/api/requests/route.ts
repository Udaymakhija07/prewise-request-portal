import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, parseJsonBody, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { CreateRequestSchema, ListRequestsQuerySchema } from '@/lib/schemas';
import { getStore } from '@/lib/store';

export async function GET(req: NextRequest) {
  try {
    const actor = await requireActor(req);
    const url = new URL(req.url);
    const query = ListRequestsQuerySchema.parse({
      status: url.searchParams.get('status') || undefined,
      priority: url.searchParams.get('priority') || undefined,
      category: url.searchParams.get('category') || undefined,
      search: url.searchParams.get('search') || undefined,
      mineOnly: url.searchParams.get('mineOnly') || undefined,
    });

    const store = getStore();
    const service = new RequestService(store);
    let requests = await store.listRequests();

    if (query.status) requests = requests.filter((r) => r.status === query.status);
    if (query.priority) requests = requests.filter((r) => r.priority === query.priority);
    if (query.category) requests = requests.filter((r) => r.category === query.category);
    if (query.mineOnly) requests = requests.filter((r) => r.createdBy === actor.id);
    if (query.search) {
      const q = query.search.toLowerCase();
      requests = requests.filter(
        (r) =>
          r.code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.createdByName.toLowerCase().includes(q),
      );
    }

    const metrics = await service.computeMetrics();
    return NextResponse.json({ requests, metrics, storageMode: store.mode });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireActor(req);
    const input = CreateRequestSchema.parse(await parseJsonBody(req));
    const service = new RequestService(getStore());
    const created = await service.createDraft(input, actor);
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
