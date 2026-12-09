import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const supabase = createSupabaseUserClient(auth.accessToken);
  if (!supabase) {
    return NextResponse.json(
      {
        error: 'Supabase client unavailable',
        code: 'SUPABASE_NOT_CONFIGURED',
      },
      { status: 503 },
    );
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, created_at')
      .eq('id', auth.user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          error: 'Unable to load profile',
          code: 'PROFILE_QUERY_ERROR',
        },
        { status: 500 },
      );
    }

    if (!data) {
      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: auth.user.id,
            email: auth.user.email ?? '',
          },
          { onConflict: 'id' },
        )
        .select('id, email, created_at')
        .single();

      if (insertError) {
        return NextResponse.json({
          profile: {
            id: auth.user.id,
            email: auth.user.email ?? '',
            created_at: auth.user.created_at,
          },
        });
      }

      return NextResponse.json({ profile: inserted });
    }

    return NextResponse.json({ profile: data });
  } catch {
    return NextResponse.json(
      {
        error: 'Unexpected error loading profile',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 },
    );
  }
}
