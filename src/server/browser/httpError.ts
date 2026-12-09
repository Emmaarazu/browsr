import { NextResponse } from 'next/server';

export function mapBrowserErrorResponse(err: unknown, fallbackMessage: string): NextResponse {
  const message = err instanceof Error ? err.message : fallbackMessage;
  const code = (err as Error & { code?: string }).code;

  if (
    code === 'BROWSER_PROVIDER_NOT_CONFIGURED' ||
    code === 'SUPABASE_NOT_CONFIGURED' ||
    code === 'AI_PROVIDER_NOT_CONFIGURED'
  ) {
    return NextResponse.json({ error: message, code }, { status: 503 });
  }
  if (code === 'SESSION_NOT_FOUND') {
    return NextResponse.json({ error: message, code }, { status: 404 });
  }
  if (
    code === 'SESSION_EXPIRED' ||
    code === 'SESSION_DISCONNECTED' ||
    code === 'SESSION_INACTIVE'
  ) {
    return NextResponse.json({ error: message, code }, { status: 409 });
  }
  if (
    message.includes('URL') ||
    message.includes('not permitted') ||
    message.includes('prohibited') ||
    message.includes('Invalid')
  ) {
    return NextResponse.json(
      { error: message, code: code || 'INVALID_OR_BLOCKED_URL' },
      { status: 400 },
    );
  }

  return NextResponse.json(
    { error: message, code: code || 'BROWSER_EXECUTION_ERROR' },
    { status: 502 },
  );
}
