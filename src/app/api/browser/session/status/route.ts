import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { getSessionHydrationState } from '@/server/browser/sessionService';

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

  const url = new URL(request.url);
  const sessionId = url.searchParams.get('sessionId');

  const state = await getSessionHydrationState({
    supabase,
    userId: auth.user.id,
    sessionId,
  });

  return NextResponse.json(state);
}
