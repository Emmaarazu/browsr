import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/server/auth/requireAuth';
import { createSupabaseUserClient } from '@/server/db/supabase';
import { executeSessionControl } from '@/server/browser/sessionService';
import { mapBrowserErrorResponse } from '@/server/browser/httpError';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type SupportedManualAction =
  | 'back'
  | 'forward'
  | 'refresh'
  | 'new_tab'
  | 'switch_tab'
  | 'close_tab'
  | 'click_at'
  | 'scroll';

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
    sessionId?: unknown;
    action?: unknown;
    tabReference?: unknown;
    url?: unknown;
    xRatio?: unknown;
    yRatio?: unknown;
    direction?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'BAD_REQUEST' }, { status: 400 });
  }

  if (typeof body.sessionId !== 'string' || !body.sessionId) {
    return NextResponse.json(
      { error: 'sessionId is required', code: 'BAD_REQUEST' },
      { status: 400 },
    );
  }

  const action = typeof body.action === 'string' ? (body.action as SupportedManualAction) : null;
  const tabReference = typeof body.tabReference === 'string' ? body.tabReference : undefined;
  const url = typeof body.url === 'string' && body.url.trim() ? body.url.trim() : undefined;

  let operation: Parameters<typeof executeSessionControl>[0]['operation'];
  switch (action) {
    case 'back':
      operation = { type: 'back', tabReference };
      break;
    case 'forward':
      operation = { type: 'forward', tabReference };
      break;
    case 'refresh':
      operation = { type: 'refresh', tabReference };
      break;
    case 'new_tab':
      operation = { type: 'new_tab', url };
      break;
    case 'switch_tab':
      if (!tabReference) {
        return NextResponse.json(
          { error: 'tabReference is required for switch_tab', code: 'BAD_REQUEST' },
          { status: 400 },
        );
      }
      operation = { type: 'switch_tab', tabReference };
      break;
    case 'close_tab':
      if (!tabReference) {
        return NextResponse.json(
          { error: 'tabReference is required for close_tab', code: 'BAD_REQUEST' },
          { status: 400 },
        );
      }
      operation = { type: 'close_tab', tabReference };
      break;
    case 'click_at': {
      const xRatio = typeof body.xRatio === 'number' ? body.xRatio : NaN;
      const yRatio = typeof body.yRatio === 'number' ? body.yRatio : NaN;
      if (!Number.isFinite(xRatio) || !Number.isFinite(yRatio)) {
        return NextResponse.json(
          { error: 'xRatio and yRatio are required for click_at', code: 'BAD_REQUEST' },
          { status: 400 },
        );
      }
      operation = { type: 'click_at', xRatio, yRatio, tabReference };
      break;
    }
    case 'scroll': {
      const direction = body.direction === 'up' ? 'up' : 'down';
      operation = { type: 'scroll', direction, tabReference };
      break;
    }
    default:
      return NextResponse.json(
        {
          error:
            'Unsupported manual action. Allowed: back, forward, refresh, new_tab, switch_tab, close_tab, click_at, scroll',
          code: 'UNSUPPORTED_ACTION',
        },
        { status: 400 },
      );
  }

  try {
    const result = await executeSessionControl({
      supabase,
      userId: auth.user.id,
      sessionId: body.sessionId,
      actionName: action,
      actionArgs: { tabReference, url },
      operation,
    });

    return NextResponse.json(result);
  } catch (err) {
    return mapBrowserErrorResponse(err, 'Failed to execute browser action');
  }
}
