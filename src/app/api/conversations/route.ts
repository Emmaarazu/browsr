import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { mapBrowserErrorResponse } from '@/server/browser/httpError';

export const dynamic = 'force-dynamic';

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
    const { data, error } = await supabase
      .from('conversations')
      .select('id, user_id, title, created_at, updated_at')
      .eq('user_id', auth.user.id)
      .order('updated_at', { ascending: false })
      .limit(30);

    if (error) {
      throw new Error(`Failed to fetch conversations: ${error.message}`);
    }

    return NextResponse.json({ conversations: data ?? [] });
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to load conversations');
  }
}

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

  let body: { title?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 120)
      : 'New browser session';

  try {
    await supabase
      .from('profiles')
      .upsert({ id: auth.user.id, email: auth.user.email ?? '' }, { onConflict: 'id' });

    const { data, error } = await supabase
      .from('conversations')
      .insert({
        user_id: auth.user.id,
        title,
      })
      .select('id, user_id, title, created_at, updated_at')
      .single();

    if (error || !data) {
      throw new Error(`Failed to create conversation: ${error?.message || 'unknown error'}`);
    }

    return NextResponse.json({ conversation: data }, { status: 201 });
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to create conversation');
  }
}
