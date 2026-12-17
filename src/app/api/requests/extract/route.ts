import { NextResponse, type NextRequest } from 'next/server';
import { extractStructuredRequest } from '@/lib/extractor';
import { handleApiError, parseJsonBody, requireActor } from '@/lib/http';
import { ExtractRawTextSchema } from '@/lib/schemas';

export async function POST(req: NextRequest) {
  try {
    await requireActor(req);
    const { rawText } = ExtractRawTextSchema.parse(await parseJsonBody(req));
    const result = await extractStructuredRequest(rawText);
    return NextResponse.json({ extraction: result });
  } catch (err) {
    return handleApiError(err);
  }
}
