import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, requireActor } from '@/lib/http';
import { RequestService } from '@/lib/request-service';
import { getStore } from '@/lib/store';

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: NextRequest) {
  try {
    await requireActor(req);
    const store = getStore();
    const service = new RequestService(store);
    const [requests, metrics, users, snapshots] = await Promise.all([
      store.listRequests(),
      service.computeMetrics(),
      store.listUsers(),
      store.listMisSnapshots(),
    ]);

    const format = new URL(req.url).searchParams.get('format');
    if (format === 'csv') {
      const header = ['Code', 'Title', 'Category', 'Priority', 'Status', 'Creator', 'Reviewer', 'EstimatedCostUSD', 'DueDate', 'CreatedAt', 'SubmittedAt', 'DecidedAt'];
      const rows = requests.map((r) =>
        [
          r.code,
          r.title,
          r.category,
          r.priority,
          r.status,
          r.createdByName,
          r.reviewedByName ?? '',
          r.estimatedCostUsd ?? '',
          r.dueDate ?? '',
          r.createdAt,
          r.submittedAt ?? '',
          r.decidedAt ?? '',
        ]
          .map(csvCell)
          .join(','),
      );
      const csv = [header.join(','), ...rows].join('\n') + '\n';
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="prewise-requests-mis.csv"',
        },
      });
    }

    const byCreator = users
      .filter((u) => u.role === 'Creator')
      .map((u) => {
        const own = requests.filter((r) => r.createdBy === u.id);
        return {
          userId: u.id,
          name: u.name,
          department: u.department,
          total: own.length,
          approved: own.filter((r) => r.status === 'Approved').length,
          submitted: own.filter((r) => r.status === 'Submitted').length,
          draft: own.filter((r) => r.status === 'Draft').length,
        };
      });

    const byReviewer = users
      .filter((u) => u.role === 'Reviewer')
      .map((u) => {
        const decided = requests.filter((r) => r.reviewedBy === u.id);
        return {
          userId: u.id,
          name: u.name,
          department: u.department,
          decided: decided.length,
          approved: decided.filter((r) => r.status === 'Approved').length,
          rejected: decided.filter((r) => r.status === 'Rejected').length,
        };
      });

    return NextResponse.json({ metrics, byCreator, byReviewer, requests, snapshots });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireActor(req);
    const snapshot = await new RequestService(getStore()).issueMisSnapshot(actor);
    return NextResponse.json({ snapshot }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
