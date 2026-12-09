import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { getOwnedSession, withSessionLock } from '@/server/browser/sessionService';
import { getBrowserProvider } from '@/server/browser/providerRegistry';
import { mapBrowserErrorResponse } from '@/server/browser/httpError';

export const dynamic = 'force-dynamic';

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

  let body: { sessionId?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : null;
  const session = await getOwnedSession(supabase, auth.user.id, sessionId);
  if (!session) {
    return NextResponse.json(
      { error: 'Browser session not found', code: 'SESSION_NOT_FOUND' },
      { status: 404 },
    );
  }

  try {
    await withSessionLock(session.id, async () => {
      try {
        const provider = getBrowserProvider(session.provider);
        await provider.releaseSession(session.provider_session_id);
      } catch {
        // Still mark closed in DB even if provider session already expired
      }

      await supabase
        .from('browser_sessions')
        .update({ status: 'closed' })
        .eq('id', session.id)
        .eq('user_id', auth.user.id);

      await supabase.from('browser_actions').insert({
        session_id: session.id,
        action_name: 'close_session',
        action_arguments: {},
        execution_status: 'succeeded',
        result_summary: 'Closed remote browser session',
      });
    });

    return NextResponse.json({ closed: true, sessionId: session.id });
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to close browser session');
  }
}
