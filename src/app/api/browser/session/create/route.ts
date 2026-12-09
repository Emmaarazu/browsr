import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { createOrReuseBrowserSession } from '@/server/browser/sessionService';
import { mapBrowserErrorResponse } from '@/server/browser/httpError';
import { assertSafePublicUrl } from '@/server/security/urlGuard';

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

  let body: {
    initialUrl?: unknown;
    viewport?: { width?: unknown; height?: unknown };
    usePersistentProfile?: unknown;
  } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  let safeInitialUrl: string | undefined;
  if (typeof body.initialUrl === 'string' && body.initialUrl.trim()) {
    try {
      const parsed = await assertSafePublicUrl(body.initialUrl);
      safeInitialUrl = parsed.toString();
    } catch (err) {
      return mapBrowserErrorResponse(err, 'Invalid initial URL');
    }
  }

  const width =
    typeof body.viewport?.width === 'number' &&
    body.viewport.width >= 320 &&
    body.viewport.width <= 1920
      ? Math.round(body.viewport.width)
      : 1280;
  const height =
    typeof body.viewport?.height === 'number' &&
    body.viewport.height >= 480 &&
    body.viewport.height <= 1200
      ? Math.round(body.viewport.height)
      : 800;

  try {
    const result = await createOrReuseBrowserSession({
      supabase,
      userId: auth.user.id,
      userEmail: auth.user.email ?? '',
      initialUrl: safeInitialUrl,
      viewport: { width, height },
      usePersistentProfile: Boolean(body.usePersistentProfile),
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to create remote browser session');
  }
}
