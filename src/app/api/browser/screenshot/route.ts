import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { executeSessionControl, getOwnedSession } from '@/server/browser/sessionService';
import { listSignedScreenshots } from '@/server/browser/screenshotManager';
import { mapBrowserErrorResponse } from '@/server/browser/httpError';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const supabase = createSupabaseUserClient(auth.accessToken);
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable', code: 'SUPABASE_NOT_CONFIGURED' },
      { status: 503 },
    );
  }

  try {
    const url = new URL(request.url);
    const sessionId = url.searchParams.get('sessionId');
    const refresh = url.searchParams.get('refresh') === '1';
    const tabReference = url.searchParams.get('tabReference') ?? undefined;

    const session = await getOwnedSession(supabase, auth.user.id, sessionId);
    if (!session) {
      return NextResponse.json(
        { error: 'Browser session not found', code: 'SESSION_NOT_FOUND' },
        { status: 404 },
      );
    }

    if (refresh) {
      const result = await executeSessionControl({
        supabase,
        userId: auth.user.id,
        sessionId: session.id,
        actionName: 'take_screenshot',
        actionArgs: { tabReference },
        operation: { type: 'snapshot', tabReference },
      });
      return NextResponse.json(result);
    }

    const screenshots = await listSignedScreenshots({
      supabase,
      sessionId: session.id,
      limit: 12,
    });

    return NextResponse.json({
      session,
      screenshot: screenshots[0] ?? null,
      screenshots,
    });
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to capture live screenshot');
  }
}
