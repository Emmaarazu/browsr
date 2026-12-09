import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { createSupabaseAnonClient } from '../db/supabase';

export interface AuthResult {
  user: User;
  accessToken: string;
}

export async function authenticateRequest(
  request: Request,
): Promise<{ auth: AuthResult; errorResponse?: never } | { auth?: never; errorResponse: NextResponse }> {
  const supabase = createSupabaseAnonClient();
  if (!supabase) {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Authentication service not configured',
          code: 'SUPABASE_NOT_CONFIGURED',
        },
        { status: 503 },
      ),
    };
  }

  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Authentication required',
          code: 'UNAUTHORIZED',
        },
        { status: 401 },
      ),
    };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Missing access token',
          code: 'UNAUTHORIZED',
        },
        { status: 401 },
      ),
    };
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      return {
        errorResponse: NextResponse.json(
          {
            error: 'Invalid or expired session',
            code: 'INVALID_SESSION',
          },
          { status: 401 },
        ),
      };
    }

    return {
      auth: {
        user: data.user,
        accessToken: token,
      },
    };
  } catch {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Failed to verify authentication session',
          code: 'AUTH_VERIFICATION_FAILED',
        },
        { status: 500 },
      ),
    };
  }
}

export function stagePlaceholderResponse(stage: string, feature: string): NextResponse {
  return NextResponse.json(
    {
      error: `${feature} is scheduled for ${stage}`,
      code: 'STAGE_NOT_IMPLEMENTED',
      stage,
    },
    { status: 501 },
  );
}
