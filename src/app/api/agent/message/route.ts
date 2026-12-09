import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { runAgentConversationTurn } from '@/server/agent/orchestrator';
import { mapBrowserErrorResponse } from '@/server/browser/httpError';
import type { ExecutionMode } from '@/types/browsr';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ALLOWED_MODES = new Set<ExecutionMode>(['assisted', 'task', 'autonomous']);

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

  let body: {
    conversationId?: unknown;
    sessionId?: unknown;
    message?: unknown;
    mode?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'BAD_REQUEST' }, { status: 400 });
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    return NextResponse.json(
      { error: 'Instruction message is required', code: 'BAD_REQUEST' },
      { status: 400 },
    );
  }
  if (message.length > 4000) {
    return NextResponse.json(
      { error: 'Instruction message exceeds 4000 characters', code: 'BAD_REQUEST' },
      { status: 400 },
    );
  }

  const conversationId =
    typeof body.conversationId === 'string' && body.conversationId ? body.conversationId : null;
  const sessionId =
    typeof body.sessionId === 'string' && body.sessionId ? body.sessionId : null;
  const mode: ExecutionMode =
    typeof body.mode === 'string' && ALLOWED_MODES.has(body.mode as ExecutionMode)
      ? (body.mode as ExecutionMode)
      : 'assisted';

  try {
    const result = await runAgentConversationTurn({
      supabase,
      userId: auth.user.id,
      userEmail: auth.user.email ?? '',
      conversationId,
      sessionId,
      message,
      mode,
    });

    return NextResponse.json(result);
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to execute browser agent instruction');
  }
}
