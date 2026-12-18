import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, requireActor } from '@/lib/http';
import { computePerformanceReport } from '@/lib/performance';
import { getStore } from '@/lib/store';

export async function GET(req: NextRequest) {
  try {
    await requireActor(req);
    const store = getStore();
    const [requests, users] = await Promise.all([store.listRequests(), store.listUsers()]);
    const report = computePerformanceReport(requests, users);
    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}
