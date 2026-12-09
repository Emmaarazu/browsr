import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { assertSafePublicUrl } from '@/server/security/urlGuard';
import { extractSiteMetadata } from '@/server/widgets/metadata';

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
    .from('website_widgets')
    .select('id, user_id, title, url, favicon_url, display_order, created_at, updated_at')
    .eq('user_id', auth.user.id)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: 'Failed to load website widgets', code: 'WIDGETS_QUERY_ERROR' },
      { status: 500 },
    );
  }

  return NextResponse.json({ widgets: data ?? [] });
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

  let body: { url?: unknown; title?: unknown; favicon_url?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body', code: 'BAD_REQUEST' }, { status: 400 });
  }

  if (typeof body.url !== 'string' || !body.url.trim()) {
    return NextResponse.json({ error: 'A valid website URL is required', code: 'INVALID_URL' }, { status: 400 });
  }

  let safeUrl: URL;
  try {
    safeUrl = await assertSafePublicUrl(body.url);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Website URL is not allowed',
        code: 'INVALID_OR_BLOCKED_URL',
      },
      { status: 400 },
    );
  }

  let title = typeof body.title === 'string' ? body.title.trim() : '';
  let faviconUrl = typeof body.favicon_url === 'string' && body.favicon_url.trim()
    ? body.favicon_url.trim()
    : null;

  if (!title || !faviconUrl) {
    const meta = await extractSiteMetadata(safeUrl.toString());
    if (!title) title = meta.title;
    if (!faviconUrl) faviconUrl = meta.faviconUrl;
  }

  title = title.slice(0, 120);
  if (!title) {
    title = safeUrl.hostname.replace(/^www\./i, '');
  }

  if (faviconUrl && !/^https?:\/\//i.test(faviconUrl)) {
    faviconUrl = null;
  }

  // Ensure profile exists for pre-migration users
  await supabase
    .from('profiles')
    .upsert({ id: auth.user.id, email: auth.user.email ?? '' }, { onConflict: 'id' });

  const { data: existingWidgets } = await supabase
    .from('website_widgets')
    .select('display_order')
    .eq('user_id', auth.user.id)
    .order('display_order', { ascending: false })
    .limit(1);

  const nextOrder = existingWidgets && existingWidgets.length > 0
    ? (existingWidgets[0].display_order ?? 0) + 1
    : 0;

  const { data, error } = await supabase
    .from('website_widgets')
    .insert({
      user_id: auth.user.id,
      title,
      url: safeUrl.toString(),
      favicon_url: faviconUrl,
      display_order: nextOrder,
    })
    .select('id, user_id, title, url, favicon_url, display_order, created_at, updated_at')
    .single();

  if (error) {
    return NextResponse.json(
      { error: 'Failed to save website widget', code: 'WIDGET_INSERT_ERROR' },
      { status: 500 },
    );
  }

  return NextResponse.json({ widget: data }, { status: 201 });
}
