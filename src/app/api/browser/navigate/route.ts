import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { executeSessionControl } from '@/server/browser/sessionService';
import { mapBrowserErrorResponse } from '@/server/browser/httpError';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const supabase = createSupabaseUserClient(auth.accessToken);
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable', code: 'SUPABASE_NOT_CONFIGURED' },
      { status: 503 },
    );
  }

  let body: { sessionId?: unknown; url?: unknown; tabReference?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'BAD_REQUEST' }, { status: 400 });
  }

  if (typeof body.sessionId !== 'string' || !body.sessionId) {
    return NextResponse.json(
      { error: 'sessionId is required', code: 'BAD_REQUEST' },
      { status: 400 },
    );
  }
  if (typeof body.url !== 'string' || !body.url.trim()) {
    return NextResponse.json({ error: 'url is required', code: 'INVALID_URL' }, { status: 400 });
  }

  const tabReference = typeof body.tabReference === 'string' ? body.tabReference : undefined;

  try {
    const result = await executeSessionControl({
      supabase,
      userId: auth.user.id,
      sessionId: body.sessionId,
      actionName: 'navigate',
      actionArgs: { url: body.url.trim(), tabReference },
      operation: {
        type: 'navigate',
        url: body.url.trim(),
        tabReference,
      },
    });

    return NextResponse.json(result);
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to navigate to URL');
  }
}
