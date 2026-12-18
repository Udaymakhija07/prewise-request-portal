import { NextResponse, type NextRequest } from 'next/server';
import { listCells, listCellVideos } from '@/lib/cells';
import { handleApiError, requireActor } from '@/lib/http';
import { getStore } from '@/lib/store';

export async function GET(req: NextRequest) {
  try {
    await requireActor(req);
    const statusParam = new URL(req.url).searchParams.get('status');
    const status = statusParam === 'inactive' || statusParam === 'all' ? statusParam : 'active';
    const cells = listCells(status);
    const videos = listCellVideos();
    const requests = await getStore().listRequests();

    const enriched = cells.map((cell) => {
      const cellRequests = requests.filter((r) => r.category === cell.category);
      const cellVideos = videos.filter((v) => v.cellId === cell.id);
      const approvedVideos = cellVideos.filter((v) => v.status === 'Approved').length;
      const avgGoalPct = cell.goals.length
        ? Math.round(cell.goals.reduce((s, g) => s + g.progressPct, 0) / cell.goals.length)
        : 0;
      return {
        ...cell,
        stats: {
          requestCount: cellRequests.length,
          approvedRequests: cellRequests.filter((r) => r.status === 'Approved').length,
          videoCount: cellVideos.length,
          approvedVideos,
          pendingVideos: cellVideos.filter((v) => v.status === 'Pending Review').length,
          totalVideoViews: cellVideos.reduce((s, v) => s + v.views, 0),
          avgGoalPct,
        },
      };
    });

    return NextResponse.json({ cells: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}
