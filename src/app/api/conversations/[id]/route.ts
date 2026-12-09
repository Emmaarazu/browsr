import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import {
  getConversationBrowserSession,
  getSessionHydrationState,
} from '@/server/browser/sessionService';
import { mapBrowserErrorResponse } from '@/server/browser/httpError';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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
    const { id } = await context.params;
    const { data: conversation, error: convErr } = await supabase
      .from('conversations')
      .select('id, user_id, title, created_at, updated_at')
      .eq('id', id)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (convErr) {
      throw new Error(`Failed to load conversation: ${convErr.message}`);
    }

    if (!conversation) {
      return NextResponse.json(
        { error: 'Conversation not found', code: 'NOT_FOUND' },
        { status: 404 },
      );
    }

    const [{ data: messagesData }, linkedSession] = await Promise.all([
      supabase
        .from('messages')
        .select('id, conversation_id, role, content, message_type, created_at')
        .eq('conversation_id', conversation.id)
        .order('created_at', { ascending: true })
        .limit(100),
      getConversationBrowserSession(supabase, auth.user.id, conversation.id),
    ]);

    const browserState = linkedSession
      ? await getSessionHydrationState({
          supabase,
          userId: auth.user.id,
          sessionId: linkedSession.id,
        })
      : { session: null, liveViewUrl: null, tabs: [], screenshots: [], actions: [] };

    return NextResponse.json({
      conversation,
      messages: messagesData ?? [],
      ...browserState,
    });
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to load conversation details');
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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
    const { id } = await context.params;
    const { error } = await supabase
      .from('conversations')
      .delete()
      .eq('id', id)
      .eq('user_id', auth.user.id);

    if (error) {
      throw new Error(`Failed to delete conversation: ${error.message}`);
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to delete conversation');
  }
}
