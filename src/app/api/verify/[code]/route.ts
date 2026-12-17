import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, jsonError } from '@/lib/http';
import { getStore } from '@/lib/store';

export async function GET(_req: NextRequest, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const snapshot = await getStore().findMisSnapshotByCode(code);
    if (!snapshot) {
      return jsonError(404, 'VERIFICATION_NOT_FOUND', `No MIS report matches verification code "${code}".`);
    }
    return NextResponse.json({ snapshot });
  } catch (err) {
    return handleApiError(err);
  }
}
