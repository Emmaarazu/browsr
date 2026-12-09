import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { assertSafePublicUrl } from '@/server/security/urlGuard';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: 'Invalid widget ID', code: 'BAD_REQUEST' }, { status: 400 });
  }

  const supabase = createSupabaseUserClient(auth.accessToken);
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable', code: 'SUPABASE_NOT_CONFIGURED' },
      { status: 503 },
    );
  }

  let body: { title?: unknown; url?: unknown; favicon_url?: unknown; display_order?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'BAD_REQUEST' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};

  if (typeof body.title === 'string') {
    const cleanTitle = body.title.trim().slice(0, 120);
    if (!cleanTitle) {
      return NextResponse.json({ error: 'Widget title cannot be empty', code: 'INVALID_TITLE' }, { status: 400 });
    }
    updates.title = cleanTitle;
  }

  if (typeof body.url === 'string') {
    try {
      const safeUrl = await assertSafePublicUrl(body.url);
      updates.url = safeUrl.toString();
    } catch (err) {
      return NextResponse.json(
        {
          error: err instanceof Error ? err.message : 'Website URL is not allowed',
          code: 'INVALID_OR_BLOCKED_URL',
        },
        { status: 400 },
      );
    }
  }

  if (body.favicon_url === null) {
    updates.favicon_url = null;
  } else if (typeof body.favicon_url === 'string' && body.favicon_url.trim()) {
    const fav = body.favicon_url.trim();
    if (!/^https?:\/\//i.test(fav)) {
      return NextResponse.json({ error: 'Invalid favicon URL', code: 'INVALID_FAVICON' }, { status: 400 });
    }
    updates.favicon_url = fav;
  }

  if (typeof body.display_order === 'number' && Number.isInteger(body.display_order)) {
    updates.display_order = body.display_order;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid fields provided for update', code: 'BAD_REQUEST' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('website_widgets')
    .update(updates)
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .select('id, user_id, title, url, favicon_url, display_order, created_at, updated_at')
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Failed to update website widget', code: 'WIDGET_UPDATE_ERROR' },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json({ error: 'Widget not found', code: 'NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json({ widget: data });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: 'Invalid widget ID', code: 'BAD_REQUEST' }, { status: 400 });
  }

  const supabase = createSupabaseUserClient(auth.accessToken);
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable', code: 'SUPABASE_NOT_CONFIGURED' },
      { status: 503 },
    );
  }

  const { data, error } = await supabase
    .from('website_widgets')
    .delete()
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .select('id')
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Failed to remove website widget', code: 'WIDGET_DELETE_ERROR' },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json({ error: 'Widget not found', code: 'NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id: data.id });
}
