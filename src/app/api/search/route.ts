import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { performWebSearch } from '@/server/search/searchProvider';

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

  const { data, error } = await supabase
    .from('search_history')
    .select('id, query, provider, created_at')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) {
    return NextResponse.json(
      { error: 'Failed to load search history', code: 'SEARCH_HISTORY_ERROR' },
      { status: 500 },
    );
  }

  return NextResponse.json({ history: data ?? [] });
}

export async function POST(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  let body: { query?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'BAD_REQUEST' }, { status: 400 });
  }

  const query = typeof body.query === 'string' ? body.query.trim() : '';
  if (!query || query.length > 500) {
    return NextResponse.json(
      { error: 'Search query must be between 1 and 500 characters', code: 'INVALID_QUERY' },
      { status: 400 },
    );
  }

  try {
    const searchResponse = await performWebSearch(query);

    const supabase = createSupabaseUserClient(auth.accessToken);
    if (supabase) {
      await supabase
        .from('profiles')
        .upsert({ id: auth.user.id, email: auth.user.email ?? '' }, { onConflict: 'id' });

      await supabase.from('search_history').insert({
        user_id: auth.user.id,
        query,
        provider: searchResponse.provider,
      });
    }

    return NextResponse.json(searchResponse);
  } catch (err) {
    const code = (err as Error & { code?: string }).code;
    if (code === 'SEARCH_PROVIDER_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: err instanceof Error ? err.message : 'Search provider is not configured',
          code,
        },
        { status: 503 },
      );
    }

    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Search request failed',
        code: 'SEARCH_PROVIDER_ERROR',
      },
      { status: 502 },
    );
  }
}
