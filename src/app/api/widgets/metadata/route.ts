import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { extractSiteMetadata } from '@/server/widgets/metadata';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const { errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  let body: { url?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'BAD_REQUEST' }, { status: 400 });
  }

  if (typeof body.url !== 'string' || !body.url.trim()) {
    return NextResponse.json({ error: 'Website URL is required', code: 'INVALID_URL' }, { status: 400 });
  }

  try {
    const metadata = await extractSiteMetadata(body.url);
    return NextResponse.json(metadata);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Unable to fetch website metadata',
        code: 'INVALID_OR_BLOCKED_URL',
      },
      { status: 400 },
    );
  }
}
