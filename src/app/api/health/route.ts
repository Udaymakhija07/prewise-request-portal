import { NextResponse } from 'next/server';
import { RequestService } from '@/lib/request-service';
import { getStore } from '@/lib/store';

export async function GET() {
  const store = getStore();
  const service = new RequestService(store);
  const metrics = await service.computeMetrics();
  return NextResponse.json({
    status: 'ok',
    storageMode: store.mode,
    auditIntegrity: metrics.auditIntegrity,
    totalRequests: metrics.total,
    time: new Date().toISOString(),
  });
}
